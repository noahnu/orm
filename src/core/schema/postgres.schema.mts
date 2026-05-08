import { Schema, SimpleColumnSchema, TableSchema } from './schema.types.mjs'

export type PostgresExtensionColumns = TableSchema<
  'pg_extension',
  'pg_extension',
  {
    extname: SimpleColumnSchema<'extname', 'character varying'>
    extversion: SimpleColumnSchema<'extversion', 'character varying'>
  }
>

export type PostgresTablesColumns = TableSchema<
  'pg_tables',
  'pg_tables',
  {
    schemaname: SimpleColumnSchema<'schemaname', 'name'>
    tablename: SimpleColumnSchema<'tablename', 'name'>
    tableowner: SimpleColumnSchema<'tableowner', 'name'>
    tablespace: SimpleColumnSchema<'tablespace', 'name'>
    hasindexes: SimpleColumnSchema<'hasindexes', 'boolean'>
    hasrules: SimpleColumnSchema<'hasrules', 'boolean'>
    hastriggers: SimpleColumnSchema<'hastriggers', 'boolean'>
    rowsecurity: SimpleColumnSchema<'rowsecurity', 'boolean'>
  }
>

export type InformationSchemaColumns = TableSchema<
  'information_schema.columns',
  'information_schema_columns',
  {
    column_name: SimpleColumnSchema<'column_name', 'character varying'>
    column_default: SimpleColumnSchema<'column_default', 'character varying'>
    is_nullable: SimpleColumnSchema<'is_nullable', 'character varying'>
    data_type: SimpleColumnSchema<'data_type', 'character varying'>
    character_maximum_length: SimpleColumnSchema<'character_maximum_length', 'integer'>
    character_octet_length: SimpleColumnSchema<'character_octet_length', 'integer'>
    numeric_precision: SimpleColumnSchema<'numeric_precision', 'integer'>
    numeric_precision_radix: SimpleColumnSchema<'numeric_precision_radix', 'integer'>
    numeric_scale: SimpleColumnSchema<'numeric_scale', 'integer'>
    datetime_precision: SimpleColumnSchema<'datetime_precision', 'integer'>
    interval_type: SimpleColumnSchema<'interval_type', 'character varying'>
    interval_precision: SimpleColumnSchema<'interval_precision', 'integer'>
  }
>

export type PostgresBuiltinSchema = Schema<{
  pg_extension: PostgresExtensionColumns
  pg_tables: PostgresTablesColumns
  information_schema_columns: InformationSchemaColumns
}>
