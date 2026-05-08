import {
  AnyColumnSchema,
  AnyTableSchema,
  ColumnBinaryDataType,
  ColumnBooleanDataType,
  ColumnDataType,
  ColumnDateTimeDataType,
  ColumnNumericDataType,
  ColumnSchema,
  ColumnStringDataType,
  TableName,
  TableSchema,
} from './schema.types.mjs'

// ---------------------------------------------------------------------------
// String utilities
// ---------------------------------------------------------------------------

type TrimLeft<S extends string> = S extends ` ${infer Rest}` ? TrimLeft<Rest> : S
type TrimRight<S extends string> = S extends `${infer Rest} ` ? TrimRight<Rest> : S
type Trim<S extends string> = TrimLeft<TrimRight<S>>

/** Strip optional double quotes from a SQL identifier. */
type StripQuotes<S extends string> = S extends `"${infer Inner}"` ? Inner : S

type Simplify<T> = { [K in keyof T]: T[K] } & {}

// ---------------------------------------------------------------------------
// Column schema helpers
// ---------------------------------------------------------------------------

export type ColumnName<Column extends AnyColumnSchema> =
  Column extends ColumnSchema<infer Name, any, any, any, any> ? Name : never

type ColumnsOf<Table extends AnyTableSchema> =
  Table extends TableSchema<any, any, infer Columns> ? Columns : never

type SelectColumnReference<Table extends AnyTableSchema> = keyof ColumnsOf<Table> & string

type ColumnSchemaFor<
  Table extends AnyTableSchema,
  Col extends SelectColumnReference<Table>,
> = ColumnsOf<Table>[Col]

type ColumnDataTypeToTs<DT extends ColumnDataType> = DT extends ColumnStringDataType
  ? string
  : DT extends ColumnNumericDataType
    ? number
    : DT extends ColumnBooleanDataType
      ? boolean
      : DT extends ColumnBinaryDataType
        ? Buffer
        : DT extends ColumnDateTimeDataType
          ? Date
          : unknown

type ApplyNullability<T, Nullable extends boolean> = boolean extends Nullable
  ? T
  : Nullable extends true
    ? T | null
    : T

export type ColumnValueType<Column extends AnyColumnSchema> =
  Column extends ColumnSchema<any, any, infer DT, any, infer Nullable>
    ? ApplyNullability<ColumnDataTypeToTs<DT>, Nullable>
    : never

// ---------------------------------------------------------------------------
// SELECT parsing
// ---------------------------------------------------------------------------

type SelectItem<Col extends string, Key extends string, Table extends AnyTableSchema> = {
  column: StripQuotes<Col> extends SelectColumnReference<Table> ? StripQuotes<Col> : never
  key: StripQuotes<Key>
}

type ParseSelectItem<Item extends string, Table extends AnyTableSchema> =
  Trim<Item> extends `${infer Col} AS ${infer Alias}`
    ? SelectItem<Trim<Col>, Trim<Alias>, Table>
    : Trim<Item> extends `${infer Col} as ${infer Alias}`
      ? SelectItem<Trim<Col>, Trim<Alias>, Table>
      : SelectItem<Trim<Item>, Trim<Item>, Table>

type SplitSelectList<
  S extends string,
  Table extends AnyTableSchema,
  Acc extends readonly SelectItem<string, string, Table>[] = [],
> =
  Trim<S> extends infer T extends string
    ? T extends `${infer Head},${infer Tail}`
      ? SplitSelectList<Tail, Table, [...Acc, ParseSelectItem<Trim<Head>, Table>]>
      : [...Acc, ParseSelectItem<T, Table>]
    : Acc

type SelectItemRow<Col extends string, Key extends string, Table extends AnyTableSchema> =
  Col extends SelectColumnReference<Table>
    ? Key extends string
      ? Record<Key, ColumnValueType<ColumnSchemaFor<Table, Col>>>
      : {}
    : {}

type TupleToResultRow<
  Items extends readonly SelectItem<string, string, any>[],
  Table extends AnyTableSchema,
  Acc = {},
> = Items extends readonly [
  infer Head extends SelectItem<string, string, Table>,
  ...infer Tail extends readonly SelectItem<string, string, Table>[],
]
  ? Head['column'] extends SelectColumnReference<Table>
    ? Head['key'] extends string
      ? TupleToResultRow<Tail, Table, Acc & SelectItemRow<Head['column'], Head['key'], Table>>
      : TupleToResultRow<Tail, Table, Acc>
    : TupleToResultRow<Tail, Table, Acc>
  : Simplify<Acc>

type SelectListItem<Table extends AnyTableSchema> =
  | SelectColumnReference<Table>
  | `"${SelectColumnReference<Table>}"`
  | `${SelectColumnReference<Table>} AS ${string}`
  | `${SelectColumnReference<Table>} as ${string}`
  | `"${SelectColumnReference<Table>}" AS ${string}`
  | `"${SelectColumnReference<Table>}" as ${string}`

/** Comma-separated column references with optional `AS` / `as` aliases. */
export type SelectListExpression<Table extends AnyTableSchema> =
  | SelectListItem<Table>
  | `${SelectListItem<Table>}, ${string}`

/** Trailing clauses supported after the FROM target. JOIN clauses will extend this later. */
export type QueryStatement_SELECT_Suffix =
  | ''
  | ` WHERE ${string}`
  | ` ORDER BY ${string}`
  | ` WHERE ${string} ORDER BY ${string}`

/** FROM target for a single-table SELECT. JOIN support will extend this later. */
export type QueryStatement_SELECT_From<Table extends AnyTableSchema> =
  | TableName<Table>
  | `"${TableName<Table>}"`

type MatchFromTable<FromRest extends string, Table extends AnyTableSchema> =
  StripQuotes<Trim<FromRest>> extends `${TableName<Table>}${QueryStatement_SELECT_Suffix}`
    ? true
    : false

export type QueryStatement_SELECT<Table extends AnyTableSchema> =
  `SELECT ${SelectListExpression<Table>} FROM ${QueryStatement_SELECT_From<Table>}${QueryStatement_SELECT_Suffix}`

type SelectResultRow<
  Query extends string,
  Table extends AnyTableSchema,
> = Query extends `SELECT ${infer SelectList} FROM ${infer FromRest}`
  ? MatchFromTable<FromRest, Table> extends true
    ? TupleToResultRow<SplitSelectList<SelectList, Table>, Table>
    : never
  : never

type MatchTableForQuery<
  Query extends string,
  Tables extends AnyTableSchema,
> = Tables extends infer Table extends AnyTableSchema
  ? Query extends `SELECT ${string} FROM ${infer FromRest}`
    ? MatchFromTable<FromRest, Table> extends true
      ? Table
      : never
    : never
  : never

// ---------------------------------------------------------------------------
// Query statement union (extend with INSERT, UPDATE, etc.)
// ---------------------------------------------------------------------------

export type QueryStatement<Table extends AnyTableSchema> = Table extends AnyTableSchema
  ? QueryStatement_SELECT<Table>
  : never

export type QueryResultRow<
  Tables extends AnyTableSchema,
  Query extends QueryStatement<Tables>,
> = SelectResultRow<Query, MatchTableForQuery<Query, Tables>>
