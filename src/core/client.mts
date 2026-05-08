import { AsyncLocalStorage } from 'node:async_hooks'
import { randomBytes } from 'node:crypto'
import pg from 'pg'
import { TransactionTimeoutError } from './errors.mjs'
import { AllTables, AnySchema } from './schema/schema.types.mjs'
import { QueryResultRow, QueryStatement } from './schema/query.types.mjs'
import { QueryInput, resolveQuery, SqlQuery } from './schema/sql.mjs'

export type ClientOptions<TSchema extends AnySchema> = {
  connectionString: string
  schema?: TSchema
  /** Milliseconds to wait when establishing a connection. */
  connectionTimeout?: number
  /** Default transaction timeout in milliseconds. Defaults to 5 minutes. */
  transactionTimeout?: number
}

export type TransactionOptions = {
  /** Transaction timeout in milliseconds. Defaults to the client `transactionTimeout` or 5 minutes. */
  timeout?: number
}

const DEFAULT_TRANSACTION_TIMEOUT = 5 * 60 * 1000

type TransactionContext = {
  client: Client<AnySchema>
  pgClient: pg.Client
  depth: number
  namespace: string
}

const transactionStorage = new AsyncLocalStorage<TransactionContext>()

function savepointName(namespace: string, depth: number): string {
  return `orm_sp_${namespace}_${depth}`
}

export class Client<TSchema extends AnySchema> {
  #options: ClientOptions<TSchema>
  #client: pg.Client | null = null
  #connectTask: Promise<void> | null = null

  constructor(options: ClientOptions<TSchema>) {
    this.#options = options
  }

  get schemaNamespace(): string {
    const connectionStringUrl = new URL(this.#options.connectionString)
    return connectionStringUrl.searchParams.get('schema') ?? 'public'
  }

  async connect(): Promise<AsyncDisposable> {
    if (!this.#client) {
      this.#connectTask ??= this.#openConnection()
      await this.#connectTask
    }

    return {
      [Symbol.asyncDispose]: async () => {
        await this.disconnect()
      },
    }
  }

  async disconnect() {
    await this.#client?.end()
    this.#client = null
    this.#connectTask = null
  }

  async #openConnection(): Promise<void> {
    try {
      const client = new pg.Client({
        connectionString: this.#options.connectionString,
        connectionTimeoutMillis: this.#options.connectionTimeout,
      })
      await client.connect()
      this.#client = client
    } finally {
      this.#connectTask = null
    }
  }

  async #withTransactionTimeout<TReturn>(
    timeoutMs: number,
    callback: () => Promise<TReturn>,
    savepoint?: string,
  ): Promise<TReturn> {
    let timeoutId: ReturnType<typeof setTimeout> | undefined

    try {
      return await Promise.race([
        callback(),
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => {
            reject(new TransactionTimeoutError({ timeoutMs, savepoint }))
          }, timeoutMs)
        }),
      ])
    } finally {
      clearTimeout(timeoutId)
    }
  }

  #resolveTransactionTimeout(options?: TransactionOptions): number {
    return options?.timeout ?? this.#options.transactionTimeout ?? DEFAULT_TRANSACTION_TIMEOUT
  }

  /**
   * Unsafe and untyped query. Mostly used for low-level querying within the client itself.
   */
  async unsafe__query<TReturn>(query: string, ...args: unknown[]): Promise<TReturn[]> {
    if (!this.#client) {
      await this.connect()
    }

    const result = await this.#client!.query(query, args)
    return result.rows
  }

  async query<Query extends QueryStatement<AllTables<TSchema>>>(
    query: Query,
    ...values: unknown[]
  ): Promise<QueryResultRow<AllTables<TSchema>, Query>[]>
  async query<Query extends QueryStatement<AllTables<TSchema>>>(
    query: SqlQuery<Query>,
  ): Promise<QueryResultRow<AllTables<TSchema>, Query>[]>
  async query<Query extends QueryStatement<AllTables<TSchema>>>(
    query: QueryInput<Query>,
    ...values: unknown[]
  ): Promise<QueryResultRow<AllTables<TSchema>, Query>[]> {
    const { text, values: params } = resolveQuery(query)
    return this.unsafe__query(text, ...(params.length > 0 ? params : values))
  }

  async transaction<TReturn>(
    callback: () => Promise<TReturn>,
    options?: TransactionOptions,
  ): Promise<TReturn> {
    if (!this.#client) {
      await this.connect()
    }

    const pgClient = this.#client!
    const self = this as unknown as Client<AnySchema>
    const parent = transactionStorage.getStore()
    const timeoutMs = this.#resolveTransactionTimeout(options)

    if (parent?.pgClient === pgClient) {
      const depth = parent.depth + 1
      const savepoint = savepointName(parent.namespace, depth)
      await pgClient.query(`SAVEPOINT ${savepoint}`)
      return transactionStorage.run(
        { client: self, pgClient, depth, namespace: parent.namespace },
        async () => {
          try {
            const result = await this.#withTransactionTimeout(timeoutMs, callback, savepoint)
            await pgClient.query(`RELEASE SAVEPOINT ${savepoint}`)
            return result
          } catch (error) {
            await pgClient.query(`ROLLBACK TO SAVEPOINT ${savepoint}`)
            throw error
          }
        },
      )
    }

    await pgClient.query('BEGIN')
    const namespace = randomBytes(4).toString('hex')
    try {
      const result = await transactionStorage.run(
        { client: self, pgClient, depth: 0, namespace },
        () => this.#withTransactionTimeout(timeoutMs, callback),
      )
      await pgClient.query('COMMIT')
      return result
    } catch (error) {
      await pgClient.query('ROLLBACK')
      throw error
    }
  }
}
