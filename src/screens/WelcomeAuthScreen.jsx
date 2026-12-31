import { useState } from 'react';
import { signInWithMagicLink } from '../services/retavivaApi.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PENDING_SESSION_KEY = 'retaviva_pending_session';

export default function WelcomeAuthScreen({
  onContinueGoogle,
  onContinueApple,
  onExploreAsGuest,
}) {
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [email, setEmail] = useState('');
  const [magicLinkSentTo, setMagicLinkSentTo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [legalDoc, setLegalDoc] = useState(null); // null | 'terminos' | 'privacidad'

  async function handleEmailSubmit(e) {
    e.preventDefault();
    const clean = email.trim();
    if (!EMAIL_REGEX.test(clean)) {
      setError('Escribe un correo electrónico válido para continuar.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      sessionStorage.removeItem(PENDING_SESSION_KEY);
      await signInWithMagicLink(clean);
      setMagicLinkSentTo(clean);
    } catch (err) {
      console.error('Error enviando enlace mágico:', err);
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('rate limit') || msg.includes('seconds')) {
        setError(
          'Límite temporal de correos alcanzado (Supabase permite 2/hora en modo prueba). Espera un momento e intenta de nuevo.'
        );
      } else {
        setError(
          'No pudimos enviar el enlace a ese correo. Revisa la dirección e intenta de nuevo.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="absolute inset-0 z-[55] flex flex-col justify-between overflow-y-auto bg-surface-subtle">
      {/* 1. Mitad superior: Hero compacto con mapa urbano sutil */}
      <header className="relative flex flex-col items-center px-4 pb-5 pt-10 text-center">
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          <svg
            className="h-full w-full object-cover opacity-85"
            viewBox="0 0 390 360"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect width="390" height="360" fill="#F8FAFC" />
            <rect x="18" y="22" width="118" height="86" rx="16" fill="#E6F7F0" />
            <rect
              x="250"
              y="28"
              width="122"
              height="78"
              rx="16"
              fill="#FFEDE6"
              opacity="0.7"
            />
            <rect x="152" y="24" width="82" height="62" rx="12" fill="#F1F5F9" />
            <rect x="24" y="130" width="94" height="78" rx="12" fill="#F1F5F9" />
            <rect
              x="134"
              y="112"
              width="126"
              height="92"
              rx="16"
              fill="#E6F7F0"
              opacity="0.75"
            />
            <rect x="276" y="126" width="96" height="84" rx="12" fill="#F1F5F9" />
            <path d="M0 116 H390" stroke="#FFFFFF" strokeWidth="8" />
            <path d="M144 0 V260" stroke="#FFFFFF" strokeWidth="8" />
            <path d="M264 0 V260" stroke="#FFFFFF" strokeWidth="7" />
            <path
              d="M-10 228 L400 162"
              stroke="#FFFFFF"
              strokeWidth="10"
              strokeLinecap="round"
            />

            <circle cx="76" cy="64" r="18" fill="#10B981" opacity="0.2" />
            <circle cx="76" cy="64" r="9" fill="#10B981" opacity="0.75" />
            <circle cx="76" cy="64" r="3.5" fill="#FFFFFF" />

            <circle cx="312" cy="68" r="18" fill="#F97316" opacity="0.2" />
            <circle cx="312" cy="68" r="9" fill="#F97316" opacity="0.75" />
            <circle cx="312" cy="68" r="3.5" fill="#FFFFFF" />

            <circle cx="326" cy="170" r="15" fill="#10B981" opacity="0.16" />
            <circle cx="326" cy="170" r="7" fill="#10B981" opacity="0.55" />

            <circle cx="62" cy="168" r="15" fill="#F97316" opacity="0.16" />
            <circle cx="62" cy="168" r="7" fill="#F97316" opacity="0.55" />
          </svg>
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent to-surface-subtle" />
        </div>

        <div className="relative z-10 mt-4 flex flex-col items-center gap-3">
          <div className="flex h-16 w-16 items-center justify-center rounded-[20px] border border-white/20 bg-ink shadow-float">
            <span className="material-symbols-outlined filled text-[34px] text-emerald-soccer">
              sports_soccer
            </span>
          </div>

          <div className="max-w-xs space-y-1.5">
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">
              RetaViva
            </h1>
            <p className="text-sm font-medium leading-relaxed text-ink-muted">
              Encuentra canchas vivas, arma tu reta y lleva tu pasaporte deportivo.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-outline-soft bg-surface px-2.5 py-1 text-[11px] font-bold text-ink shadow-soft">
              <span className="material-symbols-outlined text-[14px] text-emerald-soccer">
                map
              </span>
              Mapa en vivo
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-outline-soft bg-surface px-2.5 py-1 text-[11px] font-bold text-ink shadow-soft">
              <span className="material-symbols-outlined text-[14px] text-emerald-soccer">
                my_location
              </span>
              Check-in real
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-outline-soft bg-surface px-2.5 py-1 text-[11px] font-bold text-ink shadow-soft">
              <span className="material-symbols-outlined text-[14px] text-orange-basket">
                group
              </span>
              Tu red de amigos
            </span>
          </div>
        </div>
      </header>

      {/* 2. Bloque inferior de acceso (zona del pulgar) */}
      <main className="relative z-10 flex flex-col gap-4 px-4 pb-3 pt-4">
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onContinueGoogle}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-soccer px-5 py-3.5 text-sm font-extrabold text-ink shadow-soft transition active:scale-[0.98] disabled:opacity-60"
          >
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#0F172A"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            Continuar con Google
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onContinueApple}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-3.5 text-sm font-extrabold text-white shadow-soft transition active:scale-[0.98] disabled:opacity-60"
          >
            <svg
              className="h-5 w-5 shrink-0"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
            </svg>
            Continuar con Apple
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              if (magicLinkSentTo) return;
              setShowEmailForm((prev) => !prev);
              setError('');
            }}
            aria-expanded={showEmailForm || Boolean(magicLinkSentTo)}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-full border px-5 py-3 text-xs font-bold shadow-soft transition active:scale-[0.98] disabled:opacity-60 ${
              showEmailForm || magicLinkSentTo
                ? 'border-ink bg-surface-container text-ink'
                : 'border-outline-soft bg-surface text-ink hover:bg-surface-container'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">mail</span>
            Entrar con correo electrónico
          </button>
        </div>

        {magicLinkSentTo ? (
          <div className="space-y-3 rounded-card border border-emerald-soccer/40 bg-emerald-tint p-4 shadow-soft">
            <div className="flex items-start gap-2.5">
              <span className="material-symbols-outlined filled mt-0.5 text-[22px] text-emerald-soccer">
                mark_email_read
              </span>
              <div className="space-y-1">
                <h2 className="font-display text-sm font-extrabold text-emerald-deep">
                  ¡Revisa tu correo!
                </h2>
                <p className="text-xs font-medium leading-relaxed text-emerald-deep/90">
                  Enviamos un enlace de acceso a{' '}
                  <span className="font-extrabold">{magicLinkSentTo}</span>.
                  Ábrelo en este mismo navegador para entrar directo.
                </p>
                <p className="text-[11px] text-emerald-deep/80">
                  Si no aparece en un minuto, revisa tu carpeta de spam o
                  promociones.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMagicLinkSentTo('');
                setError('');
                setShowEmailForm(true);
              }}
              className="inline-flex w-full items-center justify-center rounded-full border border-emerald-deep/20 bg-surface py-2.5 text-xs font-bold text-ink transition active:scale-[0.98]"
            >
              Usar otro correo
            </button>
          </div>
        ) : (
          showEmailForm && (
            <form
              onSubmit={handleEmailSubmit}
              className="space-y-3 rounded-card border border-outline-soft bg-surface p-3.5 shadow-soft"
            >
              <div>
                <label
                  htmlFor="welcome-email-input"
                  className="block font-display text-xs font-bold text-ink"
                >
                  Correo electrónico
                </label>
                <input
                  id="welcome-email-input"
                  type="email"
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tucorreo@ejemplo.com"
                  className="mt-1.5 w-full rounded-card border border-outline-soft bg-surface-subtle px-3.5 py-2.5 text-sm font-medium text-ink outline-none placeholder:text-ink-muted focus:border-ink"
                />
                <p className="mt-1 text-[11px] leading-snug text-ink-muted">
                  Te enviaremos un enlace mágico de un solo toque. No necesitas
                  recordar contraseña.
                </p>
              </div>

              {error && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-ink py-2.5 text-xs font-extrabold text-white transition active:scale-[0.98] disabled:opacity-60"
              >
                {isSubmitting ? 'Enviando enlace...' : 'Enviar enlace mágico'}
                <span className="material-symbols-outlined text-[16px]">
                  arrow_forward
                </span>
              </button>
            </form>
          )
        )}

        {/* Separador */}
        <div className="flex items-center gap-3" aria-hidden="true">
          <div className="h-px flex-1 bg-outline-soft" />
          <span className="text-xs font-semibold text-ink-muted">o</span>
          <div className="h-px flex-1 bg-outline-soft" />
        </div>

        {/* Explorar mapa sin cuenta */}
        <div className="flex flex-col items-center gap-1 text-center">
          <button
            type="button"
            onClick={onExploreAsGuest}
            className="rounded-full px-4 py-1.5 text-xs font-extrabold text-ink transition hover:bg-surface-container active:scale-95"
          >
            Explorar mapa sin cuenta
          </button>
          <p className="max-w-xs text-[11px] leading-snug text-ink-muted">
            Podrás ver canchas y cupos, pero necesitas cuenta para apartar lugar
          </p>
        </div>
      </main>

      {/* 3. Pie legal */}
      <footer className="px-4 pb-5 pt-2 text-center">
        <p className="text-[11px] text-ink-muted">
          Al continuar aceptas los{' '}
          <button
            type="button"
            onClick={() => setLegalDoc('terminos')}
            className="font-bold text-ink underline"
          >
            Términos
          </button>{' '}
          y el{' '}
          <button
            type="button"
            onClick={() => setLegalDoc('privacidad')}
            className="font-bold text-ink underline"
          >
            Aviso de Privacidad
          </button>
        </p>
      </footer>

      {/* Modal legal con enlace al documento completo */}
      {legalDoc && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLegalDoc(null)}
          className="absolute inset-0 z-[60] flex items-center justify-center bg-ink/50 p-5 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[320px] space-y-3 rounded-card border border-outline-soft bg-surface p-5 shadow-float"
          >
            <h2 className="font-display text-base font-bold text-ink">
              {legalDoc === 'terminos' ? 'Términos de uso' : 'Aviso de Privacidad'}
            </h2>
            <p className="text-xs leading-relaxed text-ink-muted">
              {legalDoc === 'terminos'
                ? 'RetaViva es una plataforma comunitaria para ubicar canchas públicas y organizar retas. Respeta a los demás jugadores, evita ubicaciones o fotos falsas y reporta cualquier dato incorrecto.'
                : 'Usamos tu cuenta, perfil y ubicación GPS puntual únicamente para operar el mapa, las retas y el check-in presencial. Puedes ocultar tu perfil o eliminar tu cuenta cuando quieras desde tu Pasaporte.'}
            </p>
            <a
              href={`${import.meta.env.BASE_URL}${
                legalDoc === 'terminos' ? 'terminos.html' : 'privacidad.html'
              }`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-1 rounded-full border border-outline-soft bg-surface-container py-2 text-xs font-bold text-ink transition active:scale-95"
            >
              Leer documento completo
              <span className="material-symbols-outlined text-[15px]">
                open_in_new
              </span>
            </a>
            <button
              type="button"
              onClick={() => setLegalDoc(null)}
              className="w-full rounded-full bg-ink py-2.5 text-xs font-bold text-white transition active:scale-95"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}