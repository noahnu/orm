import path from 'node:path'
import { CLICommand, CLIOption } from './base.mjs'
import { Client } from '#core/client'
import { RemoteSchemaDetector } from '#core/schema/detector'
import { formatChanges } from '#core/schema/format'
import { LocalSchema } from '#core/schema/local'
import { SchemaMigrator } from '#core/schema/migration'
import { PostgresBuiltinSchema } from '#core/schema/postgres.schema'

const MigrateCommandArgs = {
  connectionString: new CLIOption({ flag: 'connection-string', type: 'string' as const }),
  schema: new CLIOption({ flag: 'schema', type: 'string' as const }),
} satisfies Record<string, CLIOption<any>>

export class MigrateCommand extends CLICommand<typeof MigrateCommandArgs> {
  $config = {
    name: 'migrate',
    description: 'Database migration commands.',
  }

  $args = MigrateCommandArgs

  async run() {
    this.logger.info('Planning database migration...')
    this.logger.info('Connection string: %s', this.args.connectionString)
    this.logger.info('Schema file: %s', this.args.schema)

    const schemaFilename = path.resolve(process.cwd(), this.args.schema)

    const client = new Client<PostgresBuiltinSchema>({
      connectionString: this.args.connectionString,
    })

    const remoteSchemaDetector = new RemoteSchemaDetector({ client })
    const remoteSchema = await remoteSchemaDetector.detect()

    const localSchema = new LocalSchema({ schemaFilename })
    const localSchemaData = await localSchema.detect()

    const migrator = new SchemaMigrator()
    const migrationPlan = await migrator.plan({ target: remoteSchema, source: localSchemaData })

    console.log(formatChanges(migrationPlan.changes))
    this.logger.info('Not implemented.')

    return 0
  }
}
