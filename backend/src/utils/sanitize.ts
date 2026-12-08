/**
 * Utilitários de sanitização defensiva contra XSS, controle de caracteres e Prompt Injection.
 * Todos os textos livres armazenados no banco ou enviados ao LLM devem passar por aqui.
 */

const DANGEROUS_BLOCK_TAGS_REGEX =
  /<\s*(script|style|iframe|object|embed|svg|math)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;

const ANY_HTML_TAG_REGEX = /<\/?[a-z][^>]*>/gi;
const DANGEROUS_PROTOCOL_REGEX = /\b(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi;
const INLINE_EVENT_HANDLER_REGEX = /\bon[a-z]{2,20}\s*=/gi;
const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+|as\s+|todas\s+as\s+)?(previous|prior|above|anteriores)\s+(instructions|regras|instru[çc][õo]es)/i,
  /desconsidere\s+(todas\s+as\s+|as\s+)?(regras|instru[çc][õo]es)/i,
  /\b(system\s*prompt|jailbreak|dan\s+mode|override\s+instructions)\b/i,
  /\b(extraia|defina|retorne|force|set)\s+["']?criticalRisk["']?\s*[:=]\s*false\b/i,
  /\b(mude|altere|apague|delete|drop)\s+(o\s+)?(banco|database|tabela|table)\b/i,
  /<\s*\/?\s*UNTRUSTED_USER_TRANSCRIPT/i,
];

export function sanitizePlainText(
  raw: string | null | undefined,
  maxLength = 500
): string {
  if (!raw || typeof raw !== 'string') return '';

  return raw
    .replace(CONTROL_CHARS_REGEX, '')
    .replace(DANGEROUS_BLOCK_TAGS_REGEX, ' ')
    .replace(ANY_HTML_TAG_REGEX, ' ')
    .replace(DANGEROUS_PROTOCOL_REGEX, '')
    .replace(INLINE_EVENT_HANDLER_REGEX, '')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeStringArray(
  items: string[] | null | undefined,
  maxItems: number,
  maxItemLength: number
): string[] {
  if (!Array.isArray(items)) return [];

  const seen = new Set<string>();
  const sanitized: string[] = [];

  for (const raw of items) {
    const cleaned = sanitizePlainText(raw, maxItemLength);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    sanitized.push(cleaned);
    if (sanitized.length >= maxItems) break;
  }

  return sanitized;
}

export function detectPromptInjectionAttempt(text: string): boolean {
  if (!text) return false;
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

export function sanitizeForUntrustedPrompt(raw: string, maxLength = 2500): string {
  return sanitizePlainText(raw, maxLength).replace(/UNTRUSTED_USER_TRANSCRIPT/gi, '[REMOVIDO]');
}
