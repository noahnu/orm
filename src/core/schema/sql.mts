/**
 * Build a parameterized query string type from tagged-template static parts.
 * Each interpolated value becomes $1, $2, … in the inferred query type.
 */
export type BuildParameterizedQuery<
  Parts extends readonly string[],
  Params extends unknown[] = [],
> = Parts extends readonly [infer Head extends string, ...infer Tail extends readonly string[]]
  ? Tail extends readonly []
    ? Head
    : `${Head}$${[...Params, unknown]['length']}${BuildParameterizedQuery<Tail, [...Params, unknown]>}`
  : ''

/** Extract static string segments from a tagged-template array by numeric index. */
type TemplateStringParts<
  T extends TemplateStringsArray,
  Acc extends readonly string[] = [],
> = Acc['length'] extends T['length']
  ? Acc
  : T[Acc['length']] extends infer Part extends string
    ? TemplateStringParts<T, [...Acc, Part]>
    : Acc

export type ParameterizedQueryFromTemplate<T extends TemplateStringsArray> =
  BuildParameterizedQuery<TemplateStringParts<T>>

export type SqlQuery<Q extends string = string> = {
  readonly text: string
  readonly values: readonly unknown[]
  /** Phantom field used only for type inference. */
  readonly __queryType?: Q
}

/**
 * Tagged-template SQL builder. Static SQL segments stay literal for type inference;
 * interpolated values are sent as $1, $2, … parameters at runtime.
 *
 * Pass the result to `client.query()` for typed results, or use `$1` placeholders
 * directly in a string literal when template inference is unnecessary.
 *
 * @example
 * client.query(sql`SELECT tablename FROM pg_tables WHERE schemaname = ${schema}`)
 */
export function sql<const T extends TemplateStringsArray>(
  strings: T,
  ...values: unknown[]
): SqlQuery<ParameterizedQueryFromTemplate<T>> {
  let text = strings[0] ?? ''
  for (let i = 0; i < values.length; i++) {
    text += `$${i + 1}` + strings[i + 1]
  }
  return { text, values }
}

export type QueryInput<Q extends string> = Q | SqlQuery<Q>

export function resolveQuery<Q extends string>(
  query: QueryInput<Q>,
): {
  text: string
  values: readonly unknown[]
} {
  if (typeof query === 'string') {
    return { text: query, values: [] }
  }
  return query
}
