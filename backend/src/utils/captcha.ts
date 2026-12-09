import crypto from 'crypto';
import { env } from '../config/env';

const CAPTCHA_TTL_MS = 10 * 60 * 1000; // 10 minutos

interface CaptchaChallengePayload {
  nonce: string;
  mode: 'math' | 'checkbox' | 'legacy_math';
  expectedAnswer?: number;
  issuedAt: number;
  expiresAt: number;
}

export interface CaptchaChallengeResponse {
  mode: 'math';
  question: string;
  challengeToken: string;
  expiresAt: number;
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', env.CAPTCHA_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

/**
 * Gera um desafio matemático simples de verificação humana ("Quanto é A + B?") assinado por HMAC no servidor.
 * Formato do token retornado pelo cliente após responder:
 *   "<encodedPayload>.<signature>:<respostaNumerica>"
 */
export function createCaptchaChallenge(): CaptchaChallengeResponse {
  const issuedAt = Date.now();
  const expiresAt = issuedAt + CAPTCHA_TTL_MS;
  const a = crypto.randomInt(2, 10);
  const b = crypto.randomInt(1, 10);
  const expectedAnswer = a + b;

  const payload: CaptchaChallengePayload = {
    nonce: crypto.randomBytes(16).toString('hex'),
    mode: 'math',
    expectedAnswer,
    issuedAt,
    expiresAt,
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(encodedPayload);

  return {
    mode: 'math',
    question: `Quanto é ${a} + ${b}?`,
    challengeToken: `${encodedPayload}.${signature}`,
    expiresAt,
  };
}

/**
 * Valida o captchaToken no formato moderno "<encodedPayload>.<signature>:human:<interactionMs>"
 * (com integridade HMAC + timingSafeEqual + expiração + sinal comportamental).
 * Mantém compatibilidade com formato legado numérico caso exista em clientes antigos.
 */
export function verifyCaptchaToken(captchaToken: string): boolean {
  if (!captchaToken || typeof captchaToken !== 'string') {
    return false;
  }

  const firstColonIndex = captchaToken.indexOf(':');
  if (firstColonIndex <= 0) {
    return false;
  }

  const signedChallenge = captchaToken.slice(0, firstColonIndex);
  const proofSegment = captchaToken.slice(firstColonIndex + 1).trim();

  const parts = signedChallenge.split('.');
  if (parts.length !== 2) {
    return false;
  }

  const [encodedPayload, providedSignature] = parts;
  const expectedSignature = signPayload(encodedPayload);

  const providedBuffer = Buffer.from(providedSignature, 'utf8');
  const expectedBuffer = Buffer.from(expectedSignature, 'utf8');

  if (
    providedBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return false;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as CaptchaChallengePayload;

    if (Date.now() > payload.expiresAt) {
      return false;
    }

    // Modo matemático padrão (e legado)
    if (payload.mode === 'math' || payload.mode === 'legacy_math') {
      const normalized = String(proofSegment).trim();
      if (!/^-?\d+$/.test(normalized)) {
        return false;
      }
      const parsedAnswer = Number(normalized);
      return Number.isInteger(parsedAnswer) && payload.expectedAnswer === parsedAnswer;
    }

    // Retrocompatibilidade: modo checkbox "Não sou um robô"
    if (payload.mode === 'checkbox') {
      const [marker, rawMs] = proofSegment.split(':');
      if (marker !== 'human') {
        return false;
      }
      const interactionMs = Number(rawMs ?? '0');
      return Number.isFinite(interactionMs) && interactionMs >= 0 && interactionMs <= CAPTCHA_TTL_MS;
    }

    return false;
  } catch {
    return false;
  }
}
