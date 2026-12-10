import { neonConfig, Pool } from '@neondatabase/serverless';
import dotenv from 'dotenv';
import ws from 'ws';

dotenv.config();
neonConfig.webSocketConstructor = ws;

const ddl = `
CREATE SCHEMA IF NOT EXISTS "public";

CREATE TABLE IF NOT EXISTS "users" (
    "id" UUID NOT NULL,
    "nome" VARCHAR(120) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "senha_hash" TEXT NOT NULL,
    "data_nascimento" DATE NOT NULL,
    "endereco" VARCHAR(220),
    "foto_perfil" TEXT,
    "reset_token" VARCHAR(128),
    "reset_token_expires" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "users"
    ADD COLUMN IF NOT EXISTS "endereco" VARCHAR(220);

ALTER TABLE "users"
    ADD COLUMN IF NOT EXISTS "foto_perfil" TEXT;

CREATE TABLE IF NOT EXISTS "user_preferences" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "nome_amigo" VARCHAR(60) NOT NULL DEFAULT 'Amigo',
    "generos_musicais" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "artistas_preferidos" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "modo_aleatorio" BOOLEAN NOT NULL DEFAULT false,
    "contato_emergencia_nome" VARCHAR(120),
    "contato_emergencia_telefone" VARCHAR(32),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "user_preferences"
    ADD COLUMN IF NOT EXISTS "nome_amigo" VARCHAR(60) NOT NULL DEFAULT 'Amigo';

ALTER TABLE "user_preferences"
    ADD COLUMN IF NOT EXISTS "estilo_agente" VARCHAR(32) NOT NULL DEFAULT 'acolhedor';

ALTER TABLE "user_preferences"
    ADD COLUMN IF NOT EXISTS "tema_noturno" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "user_preferences"
    ADD COLUMN IF NOT EXISTS "contatos_confianca" JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS "panic_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "triggered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "track_id" VARCHAR(100),
    "track_title" VARCHAR(255) NOT NULL,
    "track_artist" VARCHAR(255),
    "track_url" TEXT,
    "was_offline" BOOLEAN NOT NULL DEFAULT false,
    "duration_seconds" INTEGER,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "panic_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "chat_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "titulo" VARCHAR(180),
    "crise_relacionada" BOOLEAN NOT NULL DEFAULT false,
    "resumo_gatilhos" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "chat_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "chat_messages" (
    "id" UUID NOT NULL,
    "session_id" UUID,
    "user_id" UUID NOT NULL,
    "remetente" VARCHAR(16) NOT NULL,
    "tipo" VARCHAR(16) NOT NULL DEFAULT 'TEXT',
    "conteudo_texto" TEXT NOT NULL,
    "audio_url" TEXT,
    "audio_duration" INTEGER,
    "crise_relacionada" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "users_email_key" ON "users"("email");
CREATE INDEX IF NOT EXISTS "users_reset_token_idx" ON "users"("reset_token");
CREATE UNIQUE INDEX IF NOT EXISTS "user_preferences_user_id_key" ON "user_preferences"("user_id");
CREATE INDEX IF NOT EXISTS "panic_logs_user_id_triggered_at_idx" ON "panic_logs"("user_id", "triggered_at" DESC);
CREATE INDEX IF NOT EXISTS "chat_sessions_user_id_criado_em_idx" ON "chat_sessions"("user_id", "criado_em" DESC);
CREATE INDEX IF NOT EXISTS "chat_messages_user_id_criado_em_idx" ON "chat_messages"("user_id", "criado_em" ASC);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'user_preferences_user_id_fkey'
    ) THEN
        ALTER TABLE "user_preferences"
            ADD CONSTRAINT "user_preferences_user_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'panic_logs_user_id_fkey'
    ) THEN
        ALTER TABLE "panic_logs"
            ADD CONSTRAINT "panic_logs_user_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chat_sessions_user_id_fkey'
    ) THEN
        ALTER TABLE "chat_sessions"
            ADD CONSTRAINT "chat_sessions_user_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chat_messages_user_id_fkey'
    ) THEN
        ALTER TABLE "chat_messages"
            ADD CONSTRAINT "chat_messages_user_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chat_messages_session_id_fkey'
    ) THEN
        ALTER TABLE "chat_messages"
            ADD CONSTRAINT "chat_messages_session_id_fkey"
            FOREIGN KEY ("session_id") REFERENCES "chat_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

-- Fase 1: Perfil de Onboarding e Rede Neural de Bem-Estar
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'NeuralNodeType') THEN
        CREATE TYPE "NeuralNodeType" AS ENUM ('HABIT', 'TRIGGER', 'CRISIS', 'SOLUTION', 'MOOD_CHECK');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'NeuralRelationType') THEN
        CREATE TYPE "NeuralRelationType" AS ENUM ('CAUSED_BY', 'PREVENTED_BY', 'RESOLVED_WITH', 'CORRELATED_WITH');
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "user_profiles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "hobbies_and_interests" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "current_moment" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "current_moment_note" VARCHAR(500),
    "scheduled_activities" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "location_permission_enabled" BOOLEAN NOT NULL DEFAULT false,
    "saved_locations" JSONB NOT NULL DEFAULT '[]'::jsonb,
    "onboarding_completed" BOOLEAN NOT NULL DEFAULT false,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "user_profiles"
    ADD COLUMN IF NOT EXISTS "location_permission_enabled" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "user_profiles"
    ADD COLUMN IF NOT EXISTS "saved_locations" JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE "user_profiles"
    ADD COLUMN IF NOT EXISTS "whatsapp_phone" VARCHAR(32);

ALTER TABLE "user_profiles"
    ADD COLUMN IF NOT EXISTS "presence_state" JSONB NOT NULL DEFAULT '{}'::jsonb;

DO $$
DECLARE
    has_created_at BOOLEAN;
    row_count INTEGER;
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'neural_nodes') THEN
        SELECT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'neural_nodes' AND column_name = 'created_at'
        ) INTO has_created_at;

        IF NOT has_created_at THEN
            EXECUTE 'SELECT COUNT(*) FROM "neural_nodes"' INTO row_count;
            IF row_count = 0 THEN
                DROP TABLE "neural_nodes";
            END IF;
        END IF;
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "neural_nodes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "NeuralNodeType" NOT NULL,
    "label" VARCHAR(160) NOT NULL,
    "description" VARCHAR(500),
    "intensity" INTEGER NOT NULL DEFAULT 5,
    "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "neural_nodes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "neural_edges" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "source_node_id" UUID NOT NULL,
    "target_node_id" UUID NOT NULL,
    "relation_type" "NeuralRelationType" NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "neural_edges_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "user_profiles_user_id_key" ON "user_profiles"("user_id");
CREATE INDEX IF NOT EXISTS "neural_nodes_user_id_created_at_idx" ON "neural_nodes"("user_id", "created_at" ASC);
CREATE INDEX IF NOT EXISTS "neural_nodes_user_id_type_idx" ON "neural_nodes"("user_id", "type");
CREATE UNIQUE INDEX IF NOT EXISTS "neural_edges_user_id_source_node_id_target_node_id_relation_type_key"
    ON "neural_edges"("user_id", "source_node_id", "target_node_id", "relation_type");
CREATE INDEX IF NOT EXISTS "neural_edges_user_id_created_at_idx" ON "neural_edges"("user_id", "created_at" ASC);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'user_profiles_user_id_fkey'
    ) THEN
        ALTER TABLE "user_profiles"
            ADD CONSTRAINT "user_profiles_user_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'neural_nodes_user_id_fkey'
    ) THEN
        ALTER TABLE "neural_nodes"
            ADD CONSTRAINT "neural_nodes_user_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'neural_edges_user_id_fkey'
    ) THEN
        ALTER TABLE "neural_edges"
            ADD CONSTRAINT "neural_edges_user_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'neural_edges_source_node_id_fkey'
    ) THEN
        ALTER TABLE "neural_edges"
            ADD CONSTRAINT "neural_edges_source_node_id_fkey"
            FOREIGN KEY ("source_node_id") REFERENCES "neural_nodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'neural_edges_target_node_id_fkey'
    ) THEN
        ALTER TABLE "neural_edges"
            ADD CONSTRAINT "neural_edges_target_node_id_fkey"
            FOREIGN KEY ("target_node_id") REFERENCES "neural_nodes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- Persistência de Agendamentos Proativos na Nuvem (2h/3h e Pós-Retorno)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ScheduledCheckinKind') THEN
        CREATE TYPE "ScheduledCheckinKind" AS ENUM ('POST_ARRIVAL_HOME', 'ADAPTIVE_FOLLOWUP');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ScheduledCheckinStatus') THEN
        CREATE TYPE "ScheduledCheckinStatus" AS ENUM ('PENDING', 'SENT', 'CANCELLED', 'FAILED');
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS "scheduled_checkins" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "ScheduledCheckinKind" NOT NULL,
    "status" "ScheduledCheckinStatus" NOT NULL DEFAULT 'PENDING',
    "scheduled_for" TIMESTAMP(3) NOT NULL,
    "sent_at" TIMESTAMP(3),
    "delay_minutes" INTEGER NOT NULL,
    "intensity" INTEGER,
    "message_text" VARCHAR(500) NOT NULL,
    "context_label" VARCHAR(160),
    "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "scheduled_checkins_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "scheduled_checkins_status_scheduled_for_idx"
    ON "scheduled_checkins"("status", "scheduled_for");
CREATE INDEX IF NOT EXISTS "scheduled_checkins_user_id_created_at_idx"
    ON "scheduled_checkins"("user_id", "created_at");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'scheduled_checkins_user_id_fkey'
    ) THEN
        ALTER TABLE "scheduled_checkins"
            ADD CONSTRAINT "scheduled_checkins_user_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- Rotinas Programadas e Confirmações na Hora
CREATE TABLE IF NOT EXISTS "routines" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "titulo" VARCHAR(120) NOT NULL,
    "categoria" VARCHAR(40) NOT NULL DEFAULT 'outro',
    "frequencia" VARCHAR(20) NOT NULL DEFAULT 'daily',
    "horario" VARCHAR(5) NOT NULL,
    "janela_minutos" INTEGER NOT NULL DEFAULT 30,
    "dias_semana" INTEGER[] DEFAULT ARRAY[0,1,2,3,4,5,6]::INTEGER[],
    "dias_mes" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "lembrar_ate" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "routines_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "routines" ADD COLUMN IF NOT EXISTS "frequencia" VARCHAR(20) NOT NULL DEFAULT 'daily';
ALTER TABLE "routines" ADD COLUMN IF NOT EXISTS "dias_mes" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

CREATE TABLE IF NOT EXISTS "routine_confirmations" (
    "id" UUID NOT NULL,
    "routine_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" VARCHAR(20) NOT NULL,
    "data_referencia" VARCHAR(10) NOT NULL,
    "confirmado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nota" VARCHAR(240),
    CONSTRAINT "routine_confirmations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "routines_user_id_ativa_idx" ON "routines"("user_id", "ativa");
CREATE INDEX IF NOT EXISTS "routine_confirmations_user_id_confirmado_em_idx" ON "routine_confirmations"("user_id", "confirmado_em" DESC);
CREATE INDEX IF NOT EXISTS "routine_confirmations_routine_id_data_referencia_idx" ON "routine_confirmations"("routine_id", "data_referencia");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'routines_user_id_fkey'
    ) THEN
        ALTER TABLE "routines"
            ADD CONSTRAINT "routines_user_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'routine_confirmations_routine_id_fkey'
    ) THEN
        ALTER TABLE "routine_confirmations"
            ADD CONSTRAINT "routine_confirmations_routine_id_fkey"
            FOREIGN KEY ("routine_id") REFERENCES "routines"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'routine_confirmations_user_id_fkey'
    ) THEN
        ALTER TABLE "routine_confirmations"
            ADD CONSTRAINT "routine_confirmations_user_id_fkey"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
`;

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL não definida no .env');
  }

  console.log('🌐 Conectando ao Neon PostgreSQL via WebSockets (porta 443)...');
  const pool = new Pool({ connectionString });

  try {
    await pool.query(ddl);
    const { rows } = await pool.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;`
    );
    console.log(
      '✅ Schema sincronizado com sucesso no Neon! Tabelas ativas:',
      rows.map((r) => r.tablename).join(', ')
    );
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('❌ Erro ao aplicar schema no Neon:', err);
  process.exit(1);
});
