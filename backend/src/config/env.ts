import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

// Carrega primeiro backend/.env e, como fallback (sem sobrescrever), o .env da raiz do monorepo
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const envSchema = z.object({
  PORT: z.coerce.number().default(3000),
  HOST: z.string().default('0.0.0.0'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatória'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET deve ter pelo menos 16 caracteres'),
  JWT_EXPIRES_IN: z.string().default('30d'),
  CAPTCHA_SECRET: z
    .string()
    .min(16)
    .default('dev-captcha-secret-alterar-em-producao-32-chars'),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  RESEND_API_KEY: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('Respira PWA <onboarding@resend.dev>'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  DAILY_CHAT_TOKEN_LIMIT: z.coerce.number().int().min(500).default(12000),
  WHATSAPP_PROVIDER: z.enum(['meta', 'webhook', 'simulator']).default('simulator'),
  WHATSAPP_VERIFY_TOKEN: z.string().optional().default(''),
  WHATSAPP_TOKEN: z.string().optional().default(''),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(''),
  WHATSAPP_GRAPH_VERSION: z.string().default('v21.0'),
  WHATSAPP_API_URL: z.string().optional().default(''),
  WHATSAPP_API_TOKEN: z.string().optional().default(''),
  FOLLOWUP_WORKER_INTERVAL_MS: z.coerce.number().int().min(10000).default(60000),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Variáveis de ambiente inválidas:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
