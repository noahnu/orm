# orm

Simple Postgres/NodeJS ORM

```sh
yarn add @noahnu/orm
```

## Getting Started

### Importing a Schema (Postgres)

```sh
yarn orm import --connection-string "postgresql://user:password@localhost:5432/database" --schema "./orm/schema.json"
```

This writes the schema JSON file at the path you provide. Re-running import merges the live database schema with your local customizations (model names and column aliases).

### Using the Client

After importing, create an `orm.mts` file in your codebase:

```ts
import { Client } from '@noahnu/orm'
import schema from './orm/schema.json'

export const client = new Client({ connectionString: '...', schema })
```

## Contributing

Run the dev version of the CLI with the following command:

```sh
yarn dev:cli <command> <args>
```
