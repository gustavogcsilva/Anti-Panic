export interface NormalizedWhatsAppPhone {
  /** Apenas dígitos no padrão internacional (ex.: 5581984630516) */
  normalized: string;
  /** Formato legível para exibição (ex.: (81) 98463-0516) */
  display: string;
  /** Indica se o número tem tamanho válido para abrir conversa direta no WhatsApp */
  isValid: boolean;
  /** Mensagem clara quando o número estiver incompleto ou inválido */
  error?: string;
}

/**
 * Normaliza um telefone brasileiro para o padrão internacional do WhatsApp:
 * 55 + DDD (2 dígitos) + número (8 ou 9 dígitos), sem espaços, parênteses, traços ou "+".
 *
 * Também remove prefixos comuns vindos da agenda do celular:
 * - "00" internacional (ex.: 005581984630516 -> 5581984630516)
 * - "0" antes do DDD (ex.: 081984630516 -> 5581984630516)
 * - Código de operadora "0XX" + DDD + número (ex.: 01581984630516 -> 5581984630516)
 */
export function normalizeBrazilianPhoneForWhatsApp(raw: string): NormalizedWhatsAppPhone {
  let digits = (raw || '').replace(/\D/g, '');

  if (!digits) {
    return {
      normalized: '',
      display: '',
      isValid: false,
      error: 'Informe um número de telefone com DDD (ex.: (81) 98463-0516).',
    };
  }

  // Remove prefixo internacional "00" (ex.: 0055...)
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // Remove código de operadora brasileiro (0 + 2 dígitos da operadora + 10 ou 11 dígitos)
  if (digits.startsWith('0') && (digits.length === 13 || digits.length === 14)) {
    digits = digits.slice(3);
  }

  // Remove zero à esquerda antes do DDD (ex.: 081984630516 -> 81984630516)
  if (digits.startsWith('0') && (digits.length === 11 || digits.length === 12)) {
    digits = digits.slice(1);
  }

  // Se estiver no formato nacional (DDD + 8 ou 9 dígitos) e não começar com 55, prefixa 55
  if ((digits.length === 10 || digits.length === 11) && !digits.startsWith('55')) {
    digits = `55${digits}`;
  }

  // Validação para padrão brasileiro (55 + DDD + 8/9 dígitos = 12 ou 13 dígitos)
  if (digits.startsWith('55')) {
    const localDigits = digits.slice(2);
    if (localDigits.length < 10) {
      return {
        normalized: digits,
        display: formatBrazilianPhoneInput(raw),
        isValid: false,
        error:
          'Número incompleto: inclua o DDD (2 dígitos) + número (8 ou 9 dígitos), ex.: (81) 98463-0516.',
      };
    }
    if (localDigits.length > 11) {
      return {
        normalized: digits,
        display: formatBrazilianPhoneInput(raw),
        isValid: false,
        error:
          'Número com dígitos em excesso. Verifique o DDD e o número (ex.: (81) 98463-0516).',
      };
    }

    const ddd = Number(localDigits.slice(0, 2));
    if (Number.isNaN(ddd) || ddd < 11 || ddd > 99) {
      return {
        normalized: digits,
        display: formatBrazilianPhoneInput(raw),
        isValid: false,
        error: 'DDD inválido. Informe um DDD brasileiro válido (ex.: 11, 21, 81).',
      };
    }

    return {
      normalized: digits,
      display: formatBrazilianPhoneInput(localDigits),
      isValid: true,
    };
  }

  // Fallback para números internacionais já com DDI (11 a 15 dígitos)
  if (digits.length < 10) {
    return {
      normalized: digits,
      display: formatBrazilianPhoneInput(raw),
      isValid: false,
      error:
        'Número incompleto: informe o DDD + telefone (ex.: (81) 98463-0516) para abrir direto no WhatsApp.',
    };
  }

  if (digits.length > 15) {
    return {
      normalized: digits,
      display: formatBrazilianPhoneInput(raw),
      isValid: false,
      error: 'Número muito longo. Confira os dígitos informados.',
    };
  }

  return {
    normalized: digits,
    display: `+${digits}`,
    isValid: true,
  };
}

/**
 * Formata automaticamente a digitação manual do telefone brasileiro:
 * Ex.: "81984630516" -> "(81) 98463-0516"
 */
export function formatBrazilianPhoneInput(raw: string): string {
  let digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';

  // Se o usuário colou com 55 + 10 ou 11 dígitos, exibe o formato nacional limpo
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    digits = digits.slice(2);
  }

  if (digits.length <= 2) {
    return `(${digits}`;
  }
  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  }
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

/**
 * Monta o link direto do WhatsApp (https://wa.me/55DDDNUMERO?text=...)
 * apenas se o telefone estiver válido e normalizado.
 */
export function buildWhatsAppDirectUrl(
  phone: string,
  message: string
): { url: string | null; normalized: string; error?: string } {
  const result = normalizeBrazilianPhoneForWhatsApp(phone);
  if (!result.isValid || !result.normalized) {
    return {
      url: null,
      normalized: result.normalized,
      error: result.error,
    };
  }

  return {
    url: `https://wa.me/${result.normalized}?text=${encodeURIComponent(message)}`,
    normalized: result.normalized,
  };
}

interface DeviceContactRecord {
  name?: string[];
  tel?: string[];
}

interface NavigatorWithContacts extends Navigator {
  contacts?: {
    select: (
      properties: Array<'name' | 'tel'>,
      options?: { multiple?: boolean }
    ) => Promise<DeviceContactRecord[]>;
  };
}

export function isContactPickerSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'contacts' in navigator &&
    'ContactsManager' in window
  );
}

/**
 * Abre a agenda nativa do celular via Contact Picker API (Android Chrome / PWA)
 * e devolve nome + telefone já normalizados para o WhatsApp.
 */
export async function pickContactFromDevice(): Promise<
  | {
      status: 'selected';
      nome: string;
      telefoneDisplay: string;
      telefoneNormalized: string;
      isValid: boolean;
      warning?: string;
    }
  | { status: 'cancelled' }
  | { status: 'unsupported'; message: string }
  | { status: 'error'; message: string }
> {
  if (!isContactPickerSupported()) {
    return {
      status: 'unsupported',
      message:
        'A sincronização direta com a agenda (Contact Picker API) está disponível apenas em navegadores móveis compatíveis (como Chrome no Android). Preencha o nome e o telefone com DDD manualmente abaixo — formatamos automaticamente para o WhatsApp.',
    };
  }

  try {
    const nav = navigator as NavigatorWithContacts;
    const selected = await nav.contacts?.select(['name', 'tel'], { multiple: false });

    if (!selected || selected.length === 0) {
      return { status: 'cancelled' };
    }

    const first = selected[0];
    const nome = (first.name?.[0] || '').trim();
    const rawTel = (first.tel?.[0] || '').trim();

    if (!rawTel) {
      return {
        status: 'error',
        message: 'O contato escolhido na agenda não possui um número de telefone salvo.',
      };
    }

    const normalized = normalizeBrazilianPhoneForWhatsApp(rawTel);
    return {
      status: 'selected',
      nome,
      telefoneDisplay: normalized.display || formatBrazilianPhoneInput(rawTel),
      telefoneNormalized: normalized.normalized,
      isValid: normalized.isValid,
      warning: normalized.error,
    };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'AbortError') {
      return { status: 'cancelled' };
    }
    return {
      status: 'error',
      message:
        'Não foi possível acessar a agenda do celular agora. Você pode digitar o número com DDD manualmente.',
    };
  }
}
