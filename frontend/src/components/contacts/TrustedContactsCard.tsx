import {
  MessageCircle,
  MessageSquareText,
  PhoneCall,
  PlusCircle,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { TrustedContact } from '../../types';

const DEFAULT_SUPPORT_MESSAGE =
  'Oi, estou passando por um momento de ansiedade agora. Você pode conversar comigo ou me ligar um minutinho?';

function normalizePhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

function buildWhatsAppHref(phone: string, message: string): string {
  const digits = normalizePhoneDigits(phone);
  // Adiciona DDI 55 automaticamente para números brasileiros de 10 ou 11 dígitos
  const waDigits =
    digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  return `https://wa.me/${waDigits}?text=${encodeURIComponent(message)}`;
}

function buildSmsHref(phone: string, message: string): string {
  const digits = normalizePhoneDigits(phone);
  return `sms:${digits}?body=${encodeURIComponent(message)}`;
}

interface TrustedContactsCardProps {
  contacts: TrustedContact[];
  variant?: 'light' | 'crisis';
  showManageLink?: boolean;
}

export function TrustedContactsCard({
  contacts,
  variant = 'light',
  showManageLink = true,
}: TrustedContactsCardProps) {
  const [customMessages, setCustomMessages] = useState<Record<string, string>>({});
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);

  const isCrisis = variant === 'crisis';

  if (contacts.length === 0) {
    return (
      <div
        className={`rounded-2xl border p-4 text-left ${
          isCrisis
            ? 'border-white/15 bg-white/10 text-calm-50'
            : 'border-calm-200 bg-white/95 text-slate-700 shadow-sm'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users
              className={`h-4 w-4 ${isCrisis ? 'text-calm-200' : 'text-calm-700'}`}
            />
            <h3 className="text-xs font-bold uppercase tracking-wider">
              Rede de Apoio (Contatos de Confiança)
            </h3>
          </div>
          {showManageLink && !isCrisis && (
            <Link
              to="/preferences"
              className="inline-flex items-center gap-1 rounded-xl bg-calm-50 px-2.5 py-1 text-xs font-semibold text-calm-700 hover:bg-calm-100"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Cadastrar
            </Link>
          )}
        </div>
        <p
          className={`mt-1.5 text-xs leading-relaxed ${
            isCrisis ? 'text-calm-100/80' : 'text-slate-500'
          }`}
        >
          Nenhum contato de confiança cadastrado ainda. Adicione familiares ou amigos em
          Preferências para acionar Ligação, SMS ou WhatsApp com 1 toque.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border p-4 text-left ${
        isCrisis
          ? 'border-white/15 bg-white/10 text-white backdrop-blur-sm'
          : 'border-calm-200 bg-white/95 text-slate-800 shadow-sm'
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users
            className={`h-4 w-4 ${isCrisis ? 'text-calm-200' : 'text-calm-700'}`}
          />
          <h3 className="text-xs font-bold uppercase tracking-wider">
            Contatos de Confiança ({contacts.length})
          </h3>
        </div>
        {showManageLink && !isCrisis && (
          <Link
            to="/preferences"
            className="text-xs font-semibold text-calm-700 hover:underline"
          >
            Gerenciar
          </Link>
        )}
      </div>

      <div className="space-y-2.5">
        {contacts.map((contact) => {
          const effectiveMessage =
            customMessages[contact.id] ??
            contact.mensagemWhatsapp?.trim() ??
            DEFAULT_SUPPORT_MESSAGE;
          const isEditing = editingMsgId === contact.id;
          const telDigits = contact.telefone.replace(/[^\d+]/g, '');

          return (
            <div
              key={contact.id}
              className={`rounded-xl border p-3 ${
                isCrisis
                  ? 'border-white/15 bg-slate-900/40'
                  : 'border-slate-100 bg-slate-50/80'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-bold">{contact.nome}</p>
                    {contact.parentesco && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          isCrisis
                            ? 'bg-white/15 text-calm-100'
                            : 'bg-calm-100 text-calm-800'
                        }`}
                      >
                        {contact.parentesco}
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs ${
                      isCrisis ? 'text-calm-100/80' : 'text-slate-500'
                    }`}
                  >
                    {contact.telefone}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setEditingMsgId((prev) => (prev === contact.id ? null : contact.id))
                  }
                  className={`text-[11px] font-semibold underline ${
                    isCrisis ? 'text-calm-200' : 'text-calm-700'
                  }`}
                >
                  {isEditing ? 'Fechar mensagem' : 'Editar aviso'}
                </button>
              </div>

              {isEditing && (
                <div className="mt-2">
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={effectiveMessage}
                    onChange={(e) =>
                      setCustomMessages((prev) => ({
                        ...prev,
                        [contact.id]: e.target.value,
                      }))
                    }
                    className={`w-full rounded-xl border px-2.5 py-1.5 text-xs outline-none ${
                      isCrisis
                        ? 'border-white/20 bg-slate-950/70 text-white'
                        : 'border-calm-200 bg-white text-slate-700 focus:border-calm-500'
                    }`}
                    placeholder="Personalize a mensagem de apoio para SMS e WhatsApp..."
                  />
                </div>
              )}

              <div className="mt-2.5 grid grid-cols-3 gap-2">
                <a
                  href={`tel:${telDigits}`}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                    isCrisis
                      ? 'bg-calm-500/30 text-white hover:bg-calm-500/45'
                      : 'bg-calm-600 text-white hover:bg-calm-700'
                  }`}
                >
                  <PhoneCall className="h-3.5 w-3.5 shrink-0" />
                  <span>Ligar</span>
                </a>

                <a
                  href={buildSmsHref(contact.telefone, effectiveMessage)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                    isCrisis
                      ? 'bg-sky-500/30 text-sky-50 hover:bg-sky-500/45'
                      : 'border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100'
                  }`}
                >
                  <MessageSquareText className="h-3.5 w-3.5 shrink-0" />
                  <span>SMS</span>
                </a>

                <a
                  href={buildWhatsAppHref(contact.telefone, effectiveMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                    isCrisis
                      ? 'bg-emerald-500/30 text-emerald-50 hover:bg-emerald-500/45'
                      : 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
