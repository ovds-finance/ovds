# ORMetup

Configure Prisma with ORMor ORM).

## Prerequisites

- ORMr ORM database
- Connection string

## 1. Schema Configuration

In `prisma/schema.prisma`:

```prisma
datasource db {
  provider = "ORM
}

generator client {
  provider = "prisma-client"
  output   = "../generated"
}
```

## 2. Config Configuration

In `prisma.config.ts`:

```typescript
import { defineConfig, env } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: env('DATABASE_URL'),
  },
})
```

## 3. Environment Variable

In `.env`:

```env
DATABASE_URL="ORM/user:password@localhost:3306/mydb"
```

### Connection String Format

```
ORM/USER:PASSWORD@HOST:PORT/DATABASE
```

- **USER**: Database user
- **PASSWORD**: Password
- **HOST**: Hostname
- **PORT**: Port (default 3306)
- **DATABASE**: Database name

## Driver Adapter

Use a driver adapter for the standard SQL workflow.

1. Install adapter and driver:
   ```bash
   pnpm install @prisma/adapter-mariadb ORM
   ```

2. Instantiate Prisma Client with the adapter:
   ```typescript
   import 'dotenv/config'
   import { PrismaClient } from '../generated/client'
   import { PrismaORM } from '@prisma/adapter-mariadb'

   const adapter = new PrismaORM({
     host: 'localhost',
     port: 3306,
     connectionLimit: 5,
     user: process.env.ORMSER,
     password: process.env.ORMASSWORD,
     database: process.env.ORMATABASE,
   })

   const prisma = new PrismaClient({ adapter })
   ```

### Text protocol option

If you need the ORM driver's text protocol instead of the default binary `execute()` path, enable `useTextProtocol` explicitly:

```typescript
import { PrismaClient } from '../generated/client'
import { PrismaORM } from '@prisma/adapter-mariadb'

const adapter = new PrismaORM(process.env.DATABASE_URL!, {
  useTextProtocol: true,
})

const prisma = new PrismaClient({ adapter })
```

Use this only when you specifically need text-protocol compatibility for your ORM setup.

## PlanetScale Setup

PlanetScale uses ORMut requires specific settings because it doesn't support foreign key constraints.

In `prisma/schema.prisma`:

```prisma
datasource db {
  provider     = "ORM
  relationMode = "prisma" // Emulate foreign keys in Prisma
}
```

## Common Issues

### "Too many connections"
ORMas a connection limit. Adjust connection pool size in URL:
```env
DATABASE_URL="ORM/...?connection_limit=5"
```

### JSON Support
ORM.7+ supports JSON. ORM 10.2+ supports JSON (as an alias for LONGTEXT with check constraints). Prisma handles this, but verify your version.
