import { app } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';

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
