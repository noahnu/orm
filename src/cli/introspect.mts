import path from 'node:path'
import { CLICommand, CLIOption } from './base.mjs'
import { Client } from '#core/client'
import { RemoteSchemaDetector } from '#core/schema/detector'
import { formatMigrationPlan, formatSchema } from '#core/schema/format'
import { LocalSchema } from '#core/schema/local'
import { SchemaMigrator } from '#core/schema/migration'
import { PostgresBuiltinSchema } from '#core/schema/postgres.schema'

type IntrospectMode = 'local' | 'remote' | 'diff'

const IntrospectCommandArgs = {
  connectionString: new CLIOption({
    flag: 'connection-string',
    type: 'string' as const,
    required: false,
  }),
  schema: new CLIOption({ flag: 'schema', type: 'string' as const }),
  mode: new CLIOption({ flag: 'mode', type: 'string' as const, required: false }),
} satisfies Record<string, CLIOption<any>>

export class IntrospectCommand extends CLICommand<typeof IntrospectCommandArgs> {
  $config = {
    name: 'introspect',
    description: 'Inspect and print a formatted schema or migration plan.',
  }

  $args = IntrospectCommandArgs

  async run() {
    const mode = (this.args.mode ?? 'local') as IntrospectMode
    if (mode !== 'local' && mode !== 'remote' && mode !== 'diff') {
      this.error(`Invalid --mode value: "${this.args.mode}". Expected local, remote, or diff.`)
      return 1
    }

    if ((mode === 'remote' || mode === 'diff') && !this.args.connectionString) {
      this.error(
        'Missing required option: --connection-string (required for --mode=remote and --mode=diff)',
      )
      return 1
    }

    const schemaFilename = path.resolve(process.cwd(), this.args.schema)

    if (mode === 'local') {
      const localSchema = new LocalSchema({ schemaFilename })
      const localSchemaData = await localSchema.detect()
      console.log(formatSchema(localSchemaData))
      return 0
    }

    const client = new Client<PostgresBuiltinSchema>({
      connectionString: this.args.connectionString!,
    })
    const remoteSchemaDetector = new RemoteSchemaDetector({ client })
    const remoteSchema = await remoteSchemaDetector.detect()

    if (mode === 'remote') {
      console.log(formatSchema(remoteSchema))
      return 0
    }

    const localSchema = new LocalSchema({ schemaFilename })
    const localSchemaData = await localSchema.detect()
    const migrator = new SchemaMigrator()
    const migrationPlan = await migrator.plan({ target: remoteSchema, source: localSchemaData })
    console.log(formatMigrationPlan(migrationPlan))

    return 0
  }
}
