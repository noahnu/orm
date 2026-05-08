export type ColumnNumericDataType =
  | 'smallint'
  | 'integer'
  | 'bigint'
  | 'decimal'
  | 'numeric'
  | 'real'
  | 'double precision'
  | 'smallserial'
  | 'serial'
  | 'bigserial'

export type ColumnStringDataType =
  | 'character varying'
  | 'varchar'
  | 'character'
  | 'char'
  | 'bpchar'
  | 'text'
  | 'name'

export type ColumnBinaryDataType = 'bytea'

export type ColumnDateTimeDataType = 'timestamp'

export type ColumnBooleanDataType = 'boolean'

export type UnknownColumnDataType = `unknown(${string})`

export type ColumnDataType =
  | ColumnNumericDataType
  | ColumnStringDataType
  | ColumnBinaryDataType
  | ColumnBooleanDataType
  | UnknownColumnDataType

export type AnyColumnSchema = ColumnSchema<
  string,
  string | undefined,
  ColumnDataType,
  string | null,
  boolean
>

export type SimpleColumnSchema<
  ColumnName extends string,
  DataType extends ColumnDataType,
> = ColumnSchema<ColumnName, undefined, DataType, string | null, boolean>

export type ColumnSchema<
  ColumnName extends string,
  ColumnNameAlias extends string | undefined,
  DataType extends ColumnDataType,
  Default extends string | null,
  Nullable extends boolean,
> = {
  name: ColumnName
  alias?: ColumnNameAlias

  default: Default
  nullable: Nullable
  data_type: DataType

  character_maximum_length?: number | null
  character_octet_length?: number | null
  numeric_precision?: number | null
  numeric_precision_radix?: number | null
  numeric_scale?: number | null
  datetime_precision?: number | null
  interval_type?: string | null
  interval_precision?: number | null
}

export type TableSchema<
  TableName extends string,
  ModelName extends string,
  Columns extends Record<
    string,
    ColumnSchema<string, string | undefined, ColumnDataType, string | null, boolean>
  >,
> = {
  /**
   * The name of the table in the database.
   */
  name:
    | TableName
    | {
        table_name: TableName
        model_name: ModelName
      }

  columns: Columns
}

export type ExtensionDefinition = {
  name: string
  version: string
}

export type AnyTableSchema = TableSchema<string, string, Record<string, AnyColumnSchema>>

export type Schema<Tables extends Record<string, AnyTableSchema>> = {
  tables: Tables
  extensions: ExtensionDefinition[]
}

export type AnySchema = Schema<Record<string, AnyTableSchema>>

export type SchemaChange =
  | {
      type: 'add_column'
      data: AnyColumnSchema
    }
  | {
      type: 'remove_column'
      data: Pick<AnyColumnSchema, 'name'>
    }
  | {
      type: 'update_column'
      data: Pick<AnyColumnSchema, 'name'> & Partial<AnyColumnSchema>
    }
  | {
      type: 'add_table'
      data: TableSchema<string, string, Record<string, AnyColumnSchema>>
    }
  | {
      type: 'remove_table'
      data: Pick<TableSchema<string, string, Record<string, AnyColumnSchema>>, 'name'>
    }
  | {
      type: 'add_extension'
      data: ExtensionDefinition
    }
  | {
      type: 'remove_extension'
      data: Pick<ExtensionDefinition, 'name'>
    }

/** Ordered changes to apply to a schema. */
export type SchemaChanges = { changes: SchemaChange[] }

export type AllTables<TSchema extends Schema<any>> =
  TSchema extends Schema<infer Tables> ? Tables[keyof Tables] : never

export type TableName<Table extends AnyTableSchema> =
  Table extends TableSchema<infer TableName, any, any> ? TableName : never
