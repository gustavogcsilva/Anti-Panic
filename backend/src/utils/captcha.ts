import crypto from 'crypto';
import { env } from '../config/env';

const CAPTCHA_TTL_MS = 10 * 60 * 1000; // 10 minutos

interface CaptchaChallengePayload {
  nonce: string;
  mode: 'checkbox' | 'legacy_math';
  expectedAnswer?: number;
  issuedAt: number;
  expiresAt: number;
}

export interface CaptchaChallengeResponse {
  mode: 'checkbox';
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
 * Gera um desafio moderno de verificação humana ("Não sou um robô") assinado por HMAC no servidor.
 * Formato do token retornado pelo cliente após marcar o checkbox:
 *   "<encodedPayload>.<signature>:human:<interactionMs>"
 */
export function createCaptchaChallenge(): CaptchaChallengeResponse {
  const issuedAt = Date.now();
  const expiresAt = issuedAt + CAPTCHA_TTL_MS;

  const payload: CaptchaChallengePayload = {
    nonce: crypto.randomBytes(16).toString('hex'),
    mode: 'checkbox',
    issuedAt,
    expiresAt,
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(encodedPayload);

  return {
    mode: 'checkbox',
    question: 'Confirme que você não é um robô',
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

    // Modo moderno: checkbox "Não sou um robô"
    if (payload.mode === 'checkbox') {
      const [marker, rawMs] = proofSegment.split(':');
      if (marker !== 'human') {
        return false;
      }
      const interactionMs = Number(rawMs ?? '0');
      return Number.isFinite(interactionMs) && interactionMs >= 0 && interactionMs <= CAPTCHA_TTL_MS;
    }

    // Retrocompatibilidade para desafios legados assinados
    const parsedAnswer = Number(proofSegment);
    return Number.isInteger(parsedAnswer) && payload.expectedAnswer === parsedAnswer;
  } catch {
    return false;
  }
}
