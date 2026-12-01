import {
  AlertCircle,
  MessageCircle,
  MessageSquareText,
  PhoneCall,
  PlusCircle,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { TrustedContact } from '../../types';
import {
  buildWhatsAppDirectUrl,
  normalizeBrazilianPhoneForWhatsApp,
} from '../../utils/phoneWhatsApp';

const DEFAULT_SUPPORT_MESSAGE =
  'Oi, estou passando por um momento de ansiedade agora. Você pode conversar comigo ou me ligar um minutinho?';

function buildSmsHref(phone: string, message: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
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
  const [waErrorById, setWaErrorById] = useState<Record<string, string>>({});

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
          Preferências (ou sincronize da agenda do celular) para acionar Ligação, SMS ou
          WhatsApp direto com 1 toque.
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
          const phoneInfo = normalizeBrazilianPhoneForWhatsApp(contact.telefone);
          const waResult = buildWhatsAppDirectUrl(contact.telefone, effectiveMessage);
          const inlineWaError = waErrorById[contact.id];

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
                    {phoneInfo.display || contact.telefone}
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

                {waResult.url ? (
                  <a
                    href={waResult.url}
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
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setWaErrorById((prev) => ({
                        ...prev,
                        [contact.id]:
                          waResult.error ||
                          'Número incompleto para WhatsApp. Edite o contato em Preferências informando o DDD.',
                      }))
                    }
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                      isCrisis
                        ? 'bg-amber-500/30 text-amber-100 hover:bg-amber-500/45'
                        : 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>WhatsApp</span>
                  </button>
                )}
              </div>

              {(inlineWaError || !phoneInfo.isValid) && (
                <p
                  role="alert"
                  className={`mt-2 flex items-start gap-1.5 text-[11px] leading-snug ${
                    isCrisis ? 'text-amber-200' : 'text-amber-700'
                  }`}
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {inlineWaError ||
                      `${phoneInfo.error} Edite o número em Preferências para abrir o WhatsApp direto.`}
                  </span>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
