import { CLI } from './cli/base.mjs'
import { ImportCommand } from './cli/import.mjs'
import { IntrospectCommand } from './cli/introspect.mjs'
import { MigrateCommand } from './cli/migrate.mjs'

const cli = new CLI()

cli.register(ImportCommand)
cli.register(IntrospectCommand)
cli.register(MigrateCommand)

await cli.run(process.argv.slice(2))
