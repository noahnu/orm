import { Client } from '#core/client'
import { PostgresBuiltinSchema } from './postgres.schema.mjs'
import { AnySchema, ColumnDataType } from './schema.types.mjs'

export type RemoteSchemaDetectorOptions = {
  client: Client<PostgresBuiltinSchema>
}

export class RemoteSchemaDetector {
  private options: RemoteSchemaDetectorOptions

  constructor(options: RemoteSchemaDetectorOptions) {
    this.options = options
  }

  async detect(): Promise<AnySchema> {
    const { client } = this.options

    const schema: AnySchema = {
      tables: {},
      extensions: [],
    }

    await using _ = await client.connect()

    // Gather information about extensions first
    const extensions = await client.query(
      'SELECT extname, extversion FROM pg_extension ORDER BY extname ASC',
    )
    schema.extensions = extensions.map(({ extname, extversion }) => ({
      name: extname,
      version: extversion,
    }))

    // Gather information about tables. We'll start by gathering table names.
    const tables = await client.query(
      'SELECT tablename FROM pg_tables WHERE schemaname = $1 ORDER BY tablename ASC',
      client.schemaNamespace,
    )
    for (const { tablename } of tables) {
      schema.tables[tablename] = {
        name: tablename,
        columns: {},
      }
    }

    // Gather information about columns for each table.
    for (const [tableName, tableSchema] of Object.entries(schema.tables)) {
      const columns = await client.query(
        'SELECT column_name, column_default, is_nullable, data_type, character_maximum_length, character_octet_length, numeric_precision, numeric_precision_radix, numeric_scale, datetime_precision, interval_type, interval_precision FROM information_schema.columns WHERE table_name = $1 ORDER BY column_name ASC',
        tableName,
      )
      for (const column of columns) {
        // TODO: Trim "defaults" (the nulls) from the column schema (to make json more compact)
        tableSchema.columns[column.column_name] = {
          name: column.column_name,
          default: column.column_default ?? null,
          nullable: column.is_nullable === 'YES',
          data_type: column.data_type as ColumnDataType,
          character_maximum_length: column.character_maximum_length,
          character_octet_length: column.character_octet_length,
          numeric_precision: column.numeric_precision,
          numeric_precision_radix: column.numeric_precision_radix,
          numeric_scale: column.numeric_scale,
          datetime_precision: column.datetime_precision,
          interval_type: column.interval_type,
          interval_precision: column.interval_precision,
        }
      }
    }

    // Gather information about foreign keys for each table.

    // Gather information about indexes for each table.

    // Gather information about table constraints for each table.

    // Gather information about table checks for each table.

    // TODO: Gather information about triggers for each table. (Not supported)

    // TODO: Gather information about views. (Not supported)

    // TODO: Gather information about sequences for each table. (Not supported)

    return schema
  }
}
