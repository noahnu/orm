import { AnySchema, SchemaChanges } from './schema.types.mjs'

export type MigrationPlan = {
  output: AnySchema
  changes: SchemaChanges
}

export class SchemaMigrator {
  constructor() {}

  async plan({ target, source }: { target: AnySchema; source: AnySchema }): Promise<MigrationPlan> {
    const output = structuredClone(target)

    for (const [tableKey, table] of Object.entries(output.tables)) {
      const sourceTable = source.tables[tableKey]
      if (!sourceTable) continue

      const sourceModelName =
        typeof sourceTable.name === 'object' ? sourceTable.name.model_name : undefined
      if (sourceModelName) {
        const tableName = typeof table.name === 'string' ? table.name : table.name.table_name
        table.name = { table_name: tableName, model_name: sourceModelName }
      }

      for (const [columnKey, column] of Object.entries(table.columns)) {
        const sourceColumn = sourceTable.columns[columnKey]
        if (sourceColumn?.alias) {
          column.alias = sourceColumn.alias
        }
      }
    }

    return {
      output,
      changes: { changes: [] },
    }
  }
}
