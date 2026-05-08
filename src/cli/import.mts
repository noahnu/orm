import { CLICommand, CLIOption } from './base.mjs'
import { Client } from '#core/client'
import { RemoteSchemaDetector } from '#core/schema/detector'
import { LocalSchema } from '#core/schema/local'
import fs from 'node:fs'
import path from 'node:path'
import { SchemaMigrator } from '#core/schema/migration'
import { PostgresBuiltinSchema } from '#core/schema/postgres.schema'

const ImportCommandArgs = {
  connectionString: new CLIOption({ flag: 'connection-string', type: 'string' as const }),
  schema: new CLIOption({ flag: 'schema', type: 'string' as const }),
} satisfies Record<string, CLIOption<any>>

export class ImportCommand extends CLICommand<typeof ImportCommandArgs> {
  $config = {
    name: 'import',
    description: 'Import a live database schema to a schema JSON file.',
  }

  $args = ImportCommandArgs

  async run() {
    this.logger.info('Importing database schema...')
    this.logger.info('Connection string: %s', this.args.connectionString)
    this.logger.info('Schema file: %s', this.args.schema)

    const schemaFilename = path.resolve(process.cwd(), this.args.schema)
    await fs.promises.mkdir(path.dirname(schemaFilename), { recursive: true })

    const client = new Client<PostgresBuiltinSchema>({
      connectionString: this.args.connectionString,
    })

    // Fetch the schema from the database
    const remoteSchemaDetector = new RemoteSchemaDetector({ client })
    const remoteSchema = await remoteSchemaDetector.detect()

    // Fetch the local schema definitions
    const localSchema = new LocalSchema({ schemaFilename })
    const localSchemaData = await localSchema.detect()

    // Migrate the local schema to the remote
    const migrator = new SchemaMigrator()
    const migrationPlan = await migrator.plan({ target: remoteSchema, source: localSchemaData })

    // Write back the migration result into the local schema file.
    await localSchema.write({ schema: migrationPlan.output })

    this.logger.info('Schema written to %s', schemaFilename)

    return 0
  }
}
