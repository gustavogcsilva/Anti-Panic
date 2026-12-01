export interface ChatLockConfig {
  enabled: boolean;
  passwordHash: string | null;
  updatedAt: string;
}

const LOCK_STORAGE_PREFIX = 'respira_chat_lock_v1_';
const SESSION_UNLOCK_PREFIX = 'respira_chat_unlocked_v1_';

function fallbackHash(input: string): string {
  // Fallback determinístico caso crypto.subtle não esteja disponível (ex.: HTTP local não-localhost)
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `fb_${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16)}`;
}

async function hashPassword(userId: string, password: string): Promise<string> {
  const payload = `respira:${userId}:${password}`;
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const data = new TextEncoder().encode(payload);
      const digest = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Usa fallback abaixo
  }
  return fallbackHash(payload);
}

export function getChatLockConfig(userId: string): ChatLockConfig {
  try {
    const raw = window.localStorage.getItem(`${LOCK_STORAGE_PREFIX}${userId}`);
    if (!raw) {
      return { enabled: false, passwordHash: null, updatedAt: '' };
    }
    const parsed = JSON.parse(raw) as Partial<ChatLockConfig>;
    return {
      enabled: Boolean(parsed.enabled && parsed.passwordHash),
      passwordHash: typeof parsed.passwordHash === 'string' ? parsed.passwordHash : null,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return { enabled: false, passwordHash: null, updatedAt: '' };
  }
}

export async function enableOrUpdateChatLock(
  userId: string,
  newPassword: string
): Promise<ChatLockConfig> {
  const passwordHash = await hashPassword(userId, newPassword);
  const config: ChatLockConfig = {
    enabled: true,
    passwordHash,
    updatedAt: new Date().toISOString(),
  };
  window.localStorage.setItem(
    `${LOCK_STORAGE_PREFIX}${userId}`,
    JSON.stringify(config)
  );
  return config;
}

export function disableChatLock(userId: string): ChatLockConfig {
  const config: ChatLockConfig = {
    enabled: false,
    passwordHash: null,
    updatedAt: new Date().toISOString(),
  };
  window.localStorage.setItem(
    `${LOCK_STORAGE_PREFIX}${userId}`,
    JSON.stringify(config)
  );
  window.sessionStorage.removeItem(`${SESSION_UNLOCK_PREFIX}${userId}`);
  return config;
}

export async function verifyChatLockPassword(
  userId: string,
  candidatePassword: string
): Promise<boolean> {
  const config = getChatLockConfig(userId);
  if (!config.enabled || !config.passwordHash) return true;
  const candidateHash = await hashPassword(userId, candidatePassword);
  return candidateHash === config.passwordHash;
}

export function isChatSessionUnlocked(userId: string): boolean {
  const config = getChatLockConfig(userId);
  if (!config.enabled) return true;
  try {
    return window.sessionStorage.getItem(`${SESSION_UNLOCK_PREFIX}${userId}`) === '1';
  } catch {
    return false;
  }
}

export function setChatSessionUnlocked(userId: string, unlocked: boolean): void {
  try {
    if (unlocked) {
      window.sessionStorage.setItem(`${SESSION_UNLOCK_PREFIX}${userId}`, '1');
    } else {
      window.sessionStorage.removeItem(`${SESSION_UNLOCK_PREFIX}${userId}`);
    }
  } catch {
    // Ignora
  }
}
