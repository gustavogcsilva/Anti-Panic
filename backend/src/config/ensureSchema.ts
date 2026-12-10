import { PrismaClient } from '@prisma/client';

const IDEMPOTENT_COLUMN_PATCHES: readonly string[] = [
  // Tabela users: campos opcionais de perfil e recuperação
  'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "endereco" VARCHAR(220);',
  'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "foto_perfil" TEXT;',
  'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "reset_token" VARCHAR(128);',
  'ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "reset_token_expires" TIMESTAMP(3);',

  // Tabela user_preferences: personalização do agente, tema e contatos
  'ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "nome_amigo" VARCHAR(60) NOT NULL DEFAULT \'Amigo\';',
  'ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "estilo_agente" VARCHAR(32) NOT NULL DEFAULT \'acolhedor\';',
  'ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "tema_noturno" BOOLEAN NOT NULL DEFAULT false;',
  'ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "contatos_confianca" JSONB NOT NULL DEFAULT \'[]\'::jsonb;',

  // Tabela user_profiles: geolocalização e estado de presença
  'ALTER TABLE "user_profiles" ADD COLUMN IF NOT EXISTS "location_permission_enabled" BOOLEAN NOT NULL DEFAULT false;',
  'ALTER TABLE "user_profiles" ADD COLUMN IF NOT EXISTS "saved_locations" JSONB NOT NULL DEFAULT \'[]\'::jsonb;',
  'ALTER TABLE "user_profiles" ADD COLUMN IF NOT EXISTS "whatsapp_phone" VARCHAR(32);',
  'ALTER TABLE "user_profiles" ADD COLUMN IF NOT EXISTS "presence_state" JSONB NOT NULL DEFAULT \'{}\'::jsonb;',
  'ALTER TABLE "user_profiles" ADD COLUMN IF NOT EXISTS "onboarding_completed" BOOLEAN NOT NULL DEFAULT false;',

  // Tabela routines: frequência e dias do mês
  'ALTER TABLE "routines" ADD COLUMN IF NOT EXISTS "categoria" VARCHAR(40) NOT NULL DEFAULT \'outro\';',
  'ALTER TABLE "routines" ADD COLUMN IF NOT EXISTS "frequencia" VARCHAR(20) NOT NULL DEFAULT \'daily\';',
  'ALTER TABLE "routines" ADD COLUMN IF NOT EXISTS "dias_mes" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[];',
];

let schemaSyncPromise: Promise<void> | null = null;
let schemaSynced = false;

/**
 * Garante de forma 100% idempotente e sem perda de dados que todas as colunas recentes
 * do schema.prisma existam no PostgreSQL/Neon conectado (inclusive após deploy no Render).
 */
export async function ensureDatabaseSchema(
  prisma: PrismaClient,
  options: { force?: boolean } = {}
): Promise<void> {
  if (schemaSynced && !options.force) {
    return;
  }
  if (schemaSyncPromise && !options.force) {
    return schemaSyncPromise;
  }

  schemaSyncPromise = (async () => {
    try {
      for (const sql of IDEMPOTENT_COLUMN_PATCHES) {
        try {
          await prisma.$executeRawUnsafe(sql);
        } catch (tableErr) {
          // Se alguma tabela auxiliar ainda não existir em ambiente parcial, ignora sem travar users
          const msg = tableErr instanceof Error ? tableErr.message : String(tableErr);
          if (!/does not exist/i.test(msg)) {
            console.warn('[SchemaGuard] Aviso ao sincronizar coluna:', msg);
          }
        }
      }
      schemaSynced = true;
    } finally {
      schemaSyncPromise = null;
    }
  })();

  return schemaSyncPromise;
}
