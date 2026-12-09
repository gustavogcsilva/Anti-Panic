import { app } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { NeuralService } from './services/neural.service';

const neuralService = new NeuralService(prisma);

const server = app.listen(env.PORT, env.HOST, () => {
  console.log(
    `🚀 Backend Respira PWA rodando em http://${env.HOST}:${env.PORT} (NODE_ENV=${env.NODE_ENV})`
  );
});

// Worker persistido em banco para processar check-ins agendados (2h/3h e pós-chegada)
// Sobrevive a reinicializações/cold starts na nuvem (Render + Neon)
let isWorkerRunning = false;
async function runScheduledCheckinsTick(): Promise<void> {
  if (isWorkerRunning) return;
  isWorkerRunning = true;
  try {
    const result = await neuralService.processDueScheduledCheckins();
    if (result.processedCount > 0) {
      console.log(
        `📬 Worker de check-ins: ${result.sentIds.length}/${result.processedCount} agendamento(s) processado(s).`
      );
    }
  } catch (err) {
    console.warn(
      '[ScheduledCheckinWorker] Falha transitória ao verificar agendamentos:',
      err instanceof Error ? err.message : err
    );
  } finally {
    isWorkerRunning = false;
  }
}

const bootTimer = setTimeout(() => void runScheduledCheckinsTick(), 5_000);
bootTimer.unref();

const workerInterval = setInterval(
  () => void runScheduledCheckinsTick(),
  env.FOLLOWUP_WORKER_INTERVAL_MS
);
workerInterval.unref();

async function gracefulShutdown(signal: string): Promise<void> {
  console.log(`\n${signal} recebido. Encerrando servidor com segurança...`);
  clearTimeout(bootTimer);
  clearInterval(workerInterval);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
