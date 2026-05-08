export type CLIOptionType = 'string' | 'number' | 'boolean' | `${'string' | 'number' | 'boolean'}[]`

type CLIOptionInput<Type extends CLIOptionType> = {
  flag: string
  type: Type
  required?: boolean
}

type InferType<Type extends CLIOptionType> = Type extends `${infer Primitive}[]`
  ? Primitive extends CLIOptionType
    ? InferType<Primitive>[]
    : never
  : Type extends 'string'
    ? string
    : Type extends 'number'
      ? number
      : Type extends 'boolean'
        ? boolean
        : never

export type InferParsedArgs<T extends Record<string, CLIOption<any>>> = {
  [K in keyof T]: T[K] extends CLIOption<infer Opt> ? InferType<Opt> : never
}

type CLIOptionConfig<Type extends CLIOptionType> = {
  flag: string
  type: Type
  isRequired?: boolean
  isArray?: boolean
}

export class CLIOption<Type extends CLIOptionType> {
  config: Readonly<CLIOptionConfig<Type>>

  constructor(config: CLIOptionInput<Type>) {
    this.config = {
      flag: config.flag,
      type: config.type,
      isArray: config.type.endsWith('[]'),
      isRequired: config.required ?? true,
    }
  }
}

function scalarOptionType(type: CLIOptionType): CLIOptionType | undefined {
  if (type === 'string' || type === 'number' || type === 'boolean') {
    return type
  }
  if (type.endsWith('[]')) {
    const inner = type.slice(0, -2)
    return inner === 'string' || inner === 'number' || inner === 'boolean'
      ? (inner as CLIOptionType)
      : undefined
  }
  return undefined
}

function parseScalar(type: CLIOptionType, raw: string | undefined): unknown {
  const scalar = scalarOptionType(type)
  if (!scalar) {
    return undefined
  }
  if (scalar === 'string') {
    return raw
  }
  if (scalar === 'number') {
    if (raw === undefined) {
      return undefined
    }
    return Number(raw)
  }
  if (raw === undefined) {
    return false
  }
  const r = raw.toLowerCase()
  return !(r === 'false' || r === '0' || r === 'no')
}

function parseArgv(
  argv: string[],
  schema: Record<string, CLIOption<any>>,
): Record<string, unknown> {
  const keyByFlag = new Map<string, string>()
  for (const [key, opt] of Object.entries(schema)) {
    keyByFlag.set(opt.config.flag, key)
  }

  const out: Record<string, unknown> = {}
  for (const [key, opt] of Object.entries(schema)) {
    out[key] = opt.config.isArray ? [] : undefined
  }

  let i = 0
  while (i < argv.length) {
    const tok = argv[i]!
    if (!tok.startsWith('--')) {
      i += 1
      continue
    }

    const eq = tok.indexOf('=')
    const flag = eq >= 0 ? tok.slice(2, eq) : tok.slice(2)
    const schemaKey = keyByFlag.get(flag)
    if (!schemaKey) {
      i += 1
      continue
    }

    const opt = schema[schemaKey]!
    const type = opt.config.type
    let raw: string | undefined

    if (eq >= 0) {
      raw = tok.slice(eq + 1)
      i += 1
    } else if (scalarOptionType(type) === 'boolean') {
      const next = argv[i + 1]
      if (
        next !== undefined &&
        !next.startsWith('--') &&
        (next === 'true' ||
          next === 'false' ||
          next === '0' ||
          next === '1' ||
          next === 'yes' ||
          next === 'no')
      ) {
        raw = next
        i += 2
      } else {
        raw = 'true'
        i += 1
      }
    } else {
      const next = argv[i + 1]
      if (next === undefined || next.startsWith('--')) {
        i += 1
      } else {
        raw = next
        i += 2
      }
    }

    if (opt.config.isArray) {
      const list = out[schemaKey] as unknown[]
      const inner = type.slice(0, -2) as CLIOptionType
      list.push(parseScalar(inner, raw))
    } else {
      out[schemaKey] = parseScalar(type, raw)
    }
  }

  return out
}

export type CLICommandConfig = {
  name: string
  description: string
}

type Logger = {
  info(...args: unknown[]): void
  error(...args: unknown[]): void
}

export type CLICommandContext = {
  logger: Logger
}

/**
 * `TArgs` should be `typeof yourArgsObject` so `this.args` matches `$args` without duplicating
 * field definitions. Commands with no options can use the default (`Record<string, never>`).
 */
export abstract class CLICommand<
  out TArgs extends Record<string, CLIOption<any>> = Record<string, never>,
> {
  abstract $config: CLICommandConfig
  abstract $args: TArgs

  /** Parsed values for {@link $args}; populated by {@link $run} before {@link run}. */
  args!: InferParsedArgs<TArgs>

  logger: Logger

  constructor(context: CLICommandContext) {
    this.logger = context.logger
  }

  abstract run(): Promise<number>

  async $run({ args }: { args: string[] }) {
    const parsed = parseArgv(args, this.$args)
    for (const [key, opt] of Object.entries(this.$args)) {
      const value = parsed[key]
      if (!opt.config.isRequired) {
        continue
      }
      if (value === undefined) {
        this.error(`Missing required option: --${opt.config.flag}`)
        return 1
      }
      if (opt.config.isArray && Array.isArray(value) && value.length === 0) {
        this.error(`Missing required option: --${opt.config.flag}`)
        return 1
      }
    }
    this.args = parsed as InferParsedArgs<TArgs>
    return this.run()
  }

  error(message: string): void
  error(error: unknown, message: string): void
  error(...args: [message: string] | [error: unknown, message: string]): void {
    process.exitCode ??= 1

    if (args.length === 1) {
      this.logger.error(args[0])
    } else {
      this.logger.error(args[0], args[1])
    }
  }
}

export type CLICommandClass = new (context: CLICommandContext) => CLICommand<any>

export class CLI {
  private commands: Record<string, CLICommand<any>> = {}
  private logger: Logger

  constructor() {
    this.logger = console
  }

  register(command: CLICommandClass) {
    const instance = new command({ logger: this.logger })
    this.commands[instance.$config.name] = instance
  }

  async run(args: string[]) {
    const commandName = args[0]
    if (!commandName || !Object.hasOwn(this.commands, commandName)) {
      this.logger.error(commandName ? `Unknown command: "${commandName}".` : 'No command provided.')
      this.logger.error('Available commands: ' + Object.keys(this.commands).join(', '))
      return 1
    }

    const command = this.commands[commandName]
    return command.$run({ args: args.slice(1) })
  }
}
