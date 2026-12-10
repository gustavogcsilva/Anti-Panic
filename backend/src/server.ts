import { app } from './app';
import { ensureDatabaseSchema } from './config/ensureSchema';
import { env } from './config/env';
import { prisma } from './config/prisma';

void ensureDatabaseSchema(prisma)
  .then(() => {
    console.log('✅ Schema PostgreSQL/Neon verificado e sincronizado com sucesso.');
  })
  .catch((err) => {
    console.warn('⚠️ Aviso na verificação inicial de schema:', err);
  });

const server = app.listen(env.PORT, env.HOST, () => {
  console.log(
    `🚀 Backend Respira PWA rodando em http://${env.HOST}:${env.PORT} (NODE_ENV=${env.NODE_ENV}) — modo check-in 100% In-App`
  );
});

async function gracefulShutdown(signal: string): Promise<void> {
  console.log(`\n${signal} recebido. Encerrando servidor com segurança...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
