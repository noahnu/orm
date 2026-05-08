import fs from 'node:fs'
import { AnySchema } from './schema.types.mjs'

export type LocalSchemaOptions = {
  schemaFilename: string
}

const emptySchema = (): AnySchema => ({
  tables: {},
  extensions: [],
})

export class LocalSchema {
  private options: LocalSchemaOptions

  constructor(options: LocalSchemaOptions) {
    this.options = options
  }

  async detect(): Promise<AnySchema> {
    const { schemaFilename } = this.options

    const rawSchema = await fs.promises.readFile(schemaFilename, 'utf8').catch(() => null)
    return rawSchema ? JSON.parse(rawSchema) : emptySchema()
  }

  async write({ schema }: { schema: AnySchema }): Promise<void> {
    const { schemaFilename } = this.options
    await fs.promises.writeFile(schemaFilename, JSON.stringify(schema, null, 2))
  }
}
