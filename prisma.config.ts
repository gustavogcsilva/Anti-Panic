import 'dotenv/config';
import {
  defineConfig as ormConfig,
  postgres16,
  postgresDriver,
  prisma7Schema,
} from '@prisma/orm-postgres/config';
import { definePrismaConfig } from 'prisma/config';

export default definePrismaConfig({
  orm: ormConfig({
    contract: prisma7Schema('./backend/prisma/schema.prisma', {
      requiredCapabilities: [...postgres16, ...postgresDriver],
    }),
    output: './backend/prisma',
    db: {
      connection: process.env['DATABASE_URL'] ?? '',
    },
  }),
});
