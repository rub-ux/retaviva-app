import { useEffect, useState } from 'react';
import {
  signInWithMagicLink,
  signInWithOAuth,
} from '../services/retavivaApi.js';

const PENDING_SESSION_KEY = 'retaviva_pending_session';

function buildInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'RV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function buildHandle(name) {
  const slug = String(name || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  return `@${slug || 'jugador'}`;
}

export default function InviteJoinScreen({
  court,
  session,
  inviterName,
  initialShowEmail = false,
  initialStep = 'auth',
  authenticatedEmail = '',
  onComplete,
  onChangeAccount,
  onBack,
  onSkipToMap,
}) {
  const [step, setStep] = useState(
    initialStep === 'profile' ? 'profile' : 'auth'
  );
  const [showEmailForm, setShowEmailForm] = useState(Boolean(initialShowEmail));
  const [email, setEmail] = useState(authenticatedEmail || '');
  const [magicLinkSentTo, setMagicLinkSentTo] = useState('');

  const [displayName, setDisplayName] = useState('');
  const [team, setTeam] = useState('');
  const [publicProfile, setPublicProfile] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setStep(initialStep === 'profile' ? 'profile' : 'auth');
  }, [initialStep]);

  useEffect(() => {
    if (initialShowEmail) setShowEmailForm(true);
  }, [initialShowEmail]);

  const hasSession = Boolean(court && session);
  const takenSpots = session
    ? session.attendeeCount ?? session.attendees?.length ?? 0
    : 0;
  const spotsLeft = hasSession
    ? Math.max(0, session.maxPlayers - takenSpots)
    : 0;
  const isFull = hasSession && spotsLeft === 0;

  const providerLabel = authenticatedEmail
    ? `Verificado: ${authenticatedEmail}`
    : 'Cuenta verificada';

  function rememberPendingSession() {
    if (session?.id) {
      sessionStorage.setItem(PENDING_SESSION_KEY, session.id);
    } else {
      sessionStorage.removeItem(PENDING_SESSION_KEY);
    }
  }

  async function handleContinueProvider(provider) {
    setError('');
    setIsSubmitting(true);
    try {
      rememberPendingSession();
      await signInWithOAuth(provider);
    } catch (err) {
      console.error('Error iniciando OAuth:', err);
      setError(
        provider === 'google'
          ? 'Google OAuth aún no está habilitado en Supabase. Usa correo electrónico por ahora.'
          : 'Este proveedor aún no está habilitado. Usa correo electrónico por ahora.'
      );
      setIsSubmitting(false);
    }
  }

  function handleToggleEmailForm() {
    setShowEmailForm((prev) => !prev);
    setError('');
  }

  async function handleEmailContinue(e) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Escribe un correo electrónico válido.');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      rememberPendingSession();
      await signInWithMagicLink(cleanEmail);
      setMagicLinkSentTo(cleanEmail);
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

  function handleBackToAuth() {
    setError('');
    if (initialStep === 'profile' && onChangeAccount) {
      onChangeAccount();
      return;
    }
    setStep('auth');
  }

  async function handleProfileSubmit(e) {
    e.preventDefault();
    const cleanName = displayName.trim();
    if (cleanName.length < 2) {
      setError('Escribe tu nombre o apodo (mínimo 2 letras).');
      return;
    }

    setError('');
    setIsSubmitting(true);
    try {
      await onComplete({
        displayName: cleanName,
        initials: buildInitials(cleanName),
        handle: buildHandle(cleanName),
        team: team.trim() || 'Sin equipo',
        publicProfileInRetas: publicProfile,
      });
    } catch (err) {
      console.error('Error guardando perfil:', err);
      setError(
        'No pudimos guardar tu perfil en este momento. Intenta de nuevo.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const sessionCard = hasSession ? (
    <div className="rounded-card border border-outline-soft bg-surface p-3.5 shadow-soft">
      {inviterName && (
        <p className="mb-1 text-[11px] font-extrabold uppercase tracking-wide text-emerald-deep">
          Te invitó {inviterName}
        </p>
      )}
      <p className="font-display text-sm font-extrabold text-ink">
        {court.name}
      </p>
      <p className="mt-0.5 text-xs font-medium text-ink-muted">
        {session.dayLabel} • {session.time} • {takenSpots}/{session.maxPlayers}{' '}
        jugadores
      </p>
    </div>
  ) : null;

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-surface-subtle">
      <div className="flex flex-1 flex-col justify-between overflow-y-auto px-5 pb-7 pt-5">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            {step === 'profile' ? (
              <button
                type="button"
                onClick={handleBackToAuth}
                aria-label="Cambiar cuenta"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-outline-soft bg-surface text-ink shadow-soft transition active:scale-95"
              >
                <span className="material-symbols-outlined text-[20px]">
                  arrow_back
                </span>
              </button>
            ) : onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label="Regresar"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-outline-soft bg-surface text-ink shadow-soft transition active:scale-95"
              >
                <span className="material-symbols-outlined text-[20px]">
                  arrow_back
                </span>
              </button>
            ) : (
              <div className="h-9 w-9" aria-hidden="true" />
            )}

            <span className="font-display text-xs font-bold text-ink-muted">
              {step === 'auth' ? 'Paso 1 de 2' : 'Paso 2 de 2'}
            </span>

            <div className="h-9 w-9" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-2 gap-1.5" aria-hidden="true">
            <div className="h-1.5 rounded-full bg-emerald-soccer" />
            <div
              className={`h-1.5 rounded-full transition-colors ${
                step === 'profile' ? 'bg-emerald-soccer' : 'bg-outline-soft'
              }`}
            />
          </div>

          {sessionCard}

          {step === 'auth' && (
            <section className="space-y-4" aria-labelledby="auth-heading">
              <div className="space-y-1">
                <h1
                  id="auth-heading"
                  className="font-display text-2xl font-extrabold leading-tight text-ink"
                >
                  {hasSession ? 'Entra para apartar tu lugar' : 'Entra a RetaViva'}
                </h1>
                <p className="text-sm font-medium text-ink-muted">
                  Solo usuarios registrados pueden ver quién asiste, confirmar
                  lugar y guardar su pasaporte.
                </p>
              </div>

              {hasSession && isFull && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                  Esta reta ya alcanzó su cupo máximo, pero puedes crear tu
                  cuenta para ver los detalles y apuntarte a otras.
                </p>
              )}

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
                    }}
                    className="inline-flex w-full items-center justify-center rounded-full border border-emerald-deep/20 bg-surface py-2.5 text-xs font-bold text-ink transition active:scale-[0.98]"
                  >
                    Usar otro correo
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleContinueProvider('google')}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-soccer px-5 py-3.5 text-sm font-extrabold text-ink shadow-soft transition active:scale-[0.98] disabled:opacity-60"
                    >
                      <svg
                        className="h-5 w-5 shrink-0"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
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
                      onClick={() => handleContinueProvider('apple')}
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
                      onClick={handleToggleEmailForm}
                      aria-expanded={showEmailForm}
                      className={`inline-flex w-full items-center justify-center gap-2 rounded-full border px-5 py-3 text-xs font-bold shadow-soft transition active:scale-[0.98] ${
                        showEmailForm
                          ? 'border-ink bg-surface-container text-ink'
                          : 'border-outline-soft bg-surface text-ink hover:bg-surface-container'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        mail
                      </span>
                      Entrar con correo electrónico
                    </button>
                  </div>

                  {error && !showEmailForm && (
                    <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                      {error}
                    </p>
                  )}

                  {showEmailForm && (
                    <form
                      onSubmit={handleEmailContinue}
                      className="space-y-3 rounded-card border border-outline-soft bg-surface p-4 shadow-soft"
                    >
                      <div>
                        <label
                          htmlFor="invite-email-input"
                          className="block font-display text-xs font-bold text-ink"
                        >
                          Correo electrónico
                        </label>
                        <input
                          id="invite-email-input"
                          type="email"
                          autoFocus
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="tucorreo@ejemplo.com"
                          className="mt-1.5 w-full rounded-card border border-outline-soft bg-surface-subtle px-4 py-3 text-sm font-medium text-ink outline-none placeholder:text-ink-muted focus:border-ink"
                        />
                        <p className="mt-1.5 text-[11px] leading-snug text-ink-muted">
                          Te enviaremos un enlace mágico de un solo toque. No
                          necesitas recordar contraseña.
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
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-ink py-3 text-xs font-extrabold text-white transition active:scale-[0.98] disabled:opacity-60"
                      >
                        {isSubmitting
                          ? 'Enviando enlace...'
                          : 'Enviar enlace mágico'}
                        <span className="material-symbols-outlined text-[16px]">
                          arrow_forward
                        </span>
                      </button>
                    </form>
                  )}
                </>
              )}

              <p className="pt-1 text-center text-[11px] leading-relaxed text-ink-muted">
                Si ya tienes cuenta, entrarás directo sin volver a configurar tu
                perfil.
              </p>
            </section>
          )}

          {step === 'profile' && (
            <form
              onSubmit={handleProfileSubmit}
              className="flex flex-1 flex-col gap-5"
              aria-labelledby="profile-heading"
            >
              <div className="flex items-center justify-between gap-2 rounded-card border border-emerald-soccer/40 bg-emerald-tint px-3.5 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="material-symbols-outlined filled shrink-0 text-[18px] text-emerald-soccer">
                    check_circle
                  </span>
                  <p className="truncate text-xs font-bold text-emerald-deep">
                    {providerLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleBackToAuth}
                  className="shrink-0 text-[11px] font-bold text-emerald-deep underline"
                >
                  Cambiar
                </button>
              </div>

              <div className="space-y-1">
                <h1
                  id="profile-heading"
                  className="font-display text-2xl font-extrabold leading-tight text-ink"
                >
                  Configuración rápida
                </h1>
                <p className="text-sm font-medium text-ink-muted">
                  Solo te lo pedimos la primera vez para elegir cómo te verán en
                  la cancha.
                </p>
              </div>

              <section
                className="space-y-3.5"
                aria-label="Datos visibles del perfil"
              >
                <div>
                  <label
                    htmlFor="display-name-input"
                    className="block font-display text-xs font-bold text-ink"
                  >
                    Nombre o apodo visible
                  </label>
                  <input
                    id="display-name-input"
                    type="text"
                    autoFocus
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ej. Alex M."
                    className="mt-1.5 w-full rounded-card border border-outline-soft bg-surface px-4 py-3 text-sm font-medium text-ink shadow-soft outline-none placeholder:text-ink-muted focus:border-ink"
                  />
                </div>

                <div>
                  <label
                    htmlFor="team-input"
                    className="block font-display text-xs font-bold text-ink"
                  >
                    Tu equipo (si juegas en uno)
                  </label>
                  <input
                    id="team-input"
                    type="text"
                    value={team}
                    onChange={(e) => setTeam(e.target.value)}
                    placeholder="Opcional • Ej. Halcones del Sur"
                    className="mt-1.5 w-full rounded-card border border-outline-soft bg-surface px-4 py-3 text-sm font-medium text-ink shadow-soft outline-none placeholder:text-ink-muted focus:border-ink"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 rounded-card border border-outline-soft bg-surface p-3.5 shadow-soft">
                  <span
                    id="profile-visibility-desc"
                    className="text-xs font-medium leading-snug text-ink"
                  >
                    Mostrar mi perfil a jugadores registrados en las retas donde
                    me apunte
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={publicProfile}
                    aria-describedby="profile-visibility-desc"
                    onClick={() => setPublicProfile((prev) => !prev)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      publicProfile ? 'bg-emerald-soccer' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
                        publicProfile ? 'left-[22px]' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>
              </section>

              {error && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-soccer py-3.5 text-sm font-extrabold text-ink shadow-soft transition active:scale-[0.98] disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[19px]">
                  check_circle
                </span>
                {isSubmitting
                  ? 'Guardando perfil...'
                  : hasSession
                  ? isFull
                    ? 'Crear perfil y ver cancha'
                    : 'Apartar mi lugar'
                  : 'Crear perfil y entrar'}
              </button>
            </form>
          )}
        </div>

        {step === 'auth' && (
          <footer className="flex justify-center pt-1">
            <button
              type="button"
              onClick={onSkipToMap}
              className="rounded-full px-4 py-2 text-xs font-bold text-ink-muted transition hover:bg-surface-container hover:text-ink"
            >
              Seguir mirando el mapa sin cuenta
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}