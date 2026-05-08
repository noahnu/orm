import {
  AnyColumnSchema,
  AnySchema,
  AnyTableSchema,
  SchemaChange,
  SchemaChanges,
} from './schema.types.mjs'
import { MigrationPlan } from './migration.mjs'

function tableLabel(table: AnyTableSchema): string {
  if (typeof table.name === 'string') {
    return table.name
  }
  return `${table.name.table_name} (${table.name.model_name})`
}

function formatColumnType(column: AnyColumnSchema): string {
  let type: string = column.data_type
  if (column.character_maximum_length != null) {
    type = `${type}(${column.character_maximum_length})`
  } else if (column.numeric_precision != null && column.numeric_scale != null) {
    type = `${type}(${column.numeric_precision},${column.numeric_scale})`
  }

  const parts = [type]
  if (!column.nullable) {
    parts.push('NOT NULL')
  }
  if (column.default != null) {
    parts.push(`DEFAULT ${column.default}`)
  }
  return parts.join(' ')
}

function formatColumn(name: string, column: AnyColumnSchema): string {
  const label = column.alias ? `${column.alias} -> ${column.name}` : name
  return `    ${label}: ${formatColumnType(column)}`
}

function formatTable(tableKey: string, table: AnyTableSchema): string[] {
  const lines = [`Table: ${tableLabel(table)}`]
  if (tableKey !== tableLabel(table)) {
    lines.push(`  key: ${tableKey}`)
  }

  const columnNames = Object.keys(table.columns).sort()
  if (columnNames.length === 0) {
    lines.push('  (no columns)')
    return lines
  }

  lines.push('  Columns:')
  for (const columnName of columnNames) {
    lines.push(formatColumn(columnName, table.columns[columnName]!))
  }
  return lines
}

export function formatSchema(schema: AnySchema): string {
  const lines: string[] = []

  if (schema.extensions.length > 0) {
    lines.push('Extensions:')
    for (const extension of schema.extensions) {
      lines.push(`  ${extension.name}@${extension.version}`)
    }
    lines.push('')
  }

  const tableNames = Object.keys(schema.tables).sort()
  for (const tableName of tableNames) {
    lines.push(...formatTable(tableName, schema.tables[tableName]!))
    lines.push('')
  }

  if (lines.length === 0) {
    return '(empty schema)'
  }

  return lines.join('\n').trimEnd()
}

function formatSchemaChange(change: SchemaChange): string {
  switch (change.type) {
    case 'add_column':
      return `+ column ${change.data.name}: ${formatColumnType(change.data)}`
    case 'remove_column':
      return `- column ${change.data.name}`
    case 'update_column':
      return `~ column ${change.data.name}`
    case 'add_table':
      return `+ table ${tableLabel(change.data)}`
    case 'remove_table':
      return `- table ${typeof change.data.name === 'string' ? change.data.name : change.data.name.table_name}`
    case 'add_extension':
      return `+ extension ${change.data.name}@${change.data.version}`
    case 'remove_extension':
      return `- extension ${change.data.name}`
  }
}

export function formatChanges(changes: SchemaChanges): string {
  if (changes.changes.length === 0) {
    return 'No changes.'
  }

  return changes.changes.map(formatSchemaChange).join('\n')
}

export function formatMigrationPlan(plan: MigrationPlan): string {
  const sections = [
    `Changes:\n${formatChanges(plan.changes)}`,
    `Output:\n${formatSchema(plan.output)}`,
  ]
  return sections.join('\n\n')
}
