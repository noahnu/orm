export const ORMErrorCodes = {
  /** Transaction timed out. */
  TransactionTimeout: 'TRANSACTION_TIMEOUT',
} as const

export type ORMErrorCode = (typeof ORMErrorCodes)[keyof typeof ORMErrorCodes]

export class ORMError extends Error {
  readonly code: ORMErrorCode

  constructor({
    code,
    message,
    ...options
  }: {
    code: ORMErrorCode
    message: string
  } & ErrorOptions) {
    super(message, options)
    this.name = new.target.name
    this.code = code
  }
}

export class TransactionTimeoutError extends ORMError {
  readonly timeoutMs: number
  readonly savepoint?: string

  constructor({ timeoutMs, savepoint }: { timeoutMs: number; savepoint?: string }) {
    super({
      code: ORMErrorCodes.TransactionTimeout,
      message: savepoint
        ? `Transaction timed out after ${timeoutMs}ms at savepoint ${savepoint}`
        : `Transaction timed out after ${timeoutMs}ms`,
    })
    this.timeoutMs = timeoutMs
    this.savepoint = savepoint
  }
}
