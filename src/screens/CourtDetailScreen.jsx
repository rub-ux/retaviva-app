import { useEffect, useRef, useState } from 'react';
import { CHECK_IN_RADIUS_METERS } from '../utils/geo.js';
import {
  getAttributeIcon,
  getStatusMeta,
  getDirectionsUrl,
} from '../utils/uiIcons.js';

const LIVE_STATUS_OPTIONS = [
  'Se arma reta',
  'Hay fila de equipos',
  'Piso mojado',
  'Sin luz',
];

function getShortName(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || 'Jugador';
  return `${parts[0]} ${parts[1][0]}.`;
}

export default function CourtDetailScreen({
  court,
  session,
  currentUser,
  friendIds = [],
  inviteFrom = null,
  onBack,
  onToggleAttendance,
  onUpdateStatus,
  onCheckIn,
  onCreateHere,
  onApproveCourt,
  onOpenFriends,
  onReport,
  onOpenReport,
  onRequireAuth,
  onTestAsGuest,
}) {
  const [shareMsg, setShareMsg] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [isUpdatingAttendance, setIsUpdatingAttendance] = useState(false);
  const [geoFeedback, setGeoFeedback] = useState(null);
  const shareTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
    };
  }, []);

  const isGuest = !currentUser;
  const canModerate =
    currentUser?.role === 'admin' || currentUser?.role === 'owner';
  const isBasket = court.sport === 'basket';
  const isBoth = court.sport === 'ambos';
  const attendees = Array.isArray(session?.attendees) ? session.attendees : [];
  const attendeeCount = session
    ? (session.attendeeCount ?? attendees.length)
    : 0;
  const myEntry =
    currentUser && session
      ? attendees.find((person) => person.id === currentUser.id)
      : null;
  const isJoined = Boolean(session?.myJoined || myEntry);
  const isCheckedIn = Boolean(session?.myCheckedIn || myEntry?.checkedIn);
  const isFull = session ? attendeeCount >= session.maxPlayers : false;
  const progressPercent =
    session && session.maxPlayers > 0
      ? Math.min(100, Math.round((attendeeCount / session.maxPlayers) * 100))
      : 0;
  const attributes = Array.isArray(court.attributes) ? court.attributes : [];

  function handleReportClick() {
    if (isGuest) {
      onRequireAuth?.(session?.id || null);
      return;
    }
    if (onReport) {
      onReport(court);
    } else {
      onOpenReport?.(court.id);
    }
  }

  async function handleShare() {
    const countText = session
      ? ` (${attendeeCount}/${session.maxPlayers} confirmados)`
      : '';
    const invParam = currentUser
      ? `&inv=${encodeURIComponent(getShortName(currentUser.name))}`
      : '';
    const inviteUrl = session
      ? `${window.location.origin}/?reta=${encodeURIComponent(session.id)}${invParam}`
      : window.location.origin;
    const text = `Reta en ${court.name}${countText} — RetaViva ${inviteUrl}`;

    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        setShareMsg('Enlace copiado para WhatsApp');
      } catch {
        setShareMsg('No se pudo copiar automáticamente');
      }
    } else {
      setShareMsg('No se pudo copiar en este navegador');
    }

    if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
    shareTimerRef.current = setTimeout(() => setShareMsg(''), 2500);
  }

  async function handleAttendanceClick() {
    if (isGuest) {
      onRequireAuth?.(session?.id || null);
      return;
    }
    if (!session || isUpdatingAttendance) return;

    setIsUpdatingAttendance(true);
    try {
      await onToggleAttendance(session.id);
    } finally {
      setIsUpdatingAttendance(false);
    }
  }

  function handleRealGpsCheckIn() {
    if (isGuest || !session || isLocating) return;

    if (!navigator.geolocation) {
      setGeoFeedback({
        type: 'warn',
        text: 'Tu navegador no soporta geolocalización.',
      });
      return;
    }

    setIsLocating(true);
    setGeoFeedback(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const result = await onCheckIn(
            court.id,
            session.id,
            position.coords.latitude,
            position.coords.longitude
          );

          if (result?.error || result?.ok === false) {
            const dist = result.distanceMeters ?? result.distance_meters;
            setGeoFeedback({
              type: 'warn',
              text:
                result.message ||
                result.error ||
                (typeof dist === 'number'
                  ? `Estás a ${Math.round(dist)} m de la cancha (el check-in pide ${CHECK_IN_RADIUS_METERS} m o menos).`
                  : 'No se pudo validar tu ubicación en la cancha.'),
            });
            return;
          }

          const alreadyCheckedIn = Boolean(
            result?.alreadyCheckedIn ?? result?.already_checked_in
          );
          const isNewCourt = Boolean(
            result?.isNewCourt ?? result?.is_new_court
          );
          const dist = result?.distanceMeters ?? result?.distance_meters;
          const baseText =
            typeof dist === 'number'
              ? `Ubicación confirmada a ${Math.round(dist)} m.`
              : 'Ubicación confirmada.';

          if (alreadyCheckedIn) {
            setGeoFeedback({
              type: 'success',
              text: 'Tu asistencia ya estaba verificada.',
            });
          } else if (isNewCourt) {
            setGeoFeedback({
              type: 'success',
              text: `${baseText} ¡Nueva cancha descubierta en tu Pasaporte!`,
            });
          } else {
            setGeoFeedback({
              type: 'success',
              text: `${baseText} Asistencia verificada.`,
            });
          }
        } catch (err) {
          setGeoFeedback({
            type: 'warn',
            text:
              err?.message ||
              'No pudimos validar tu check-in en el servidor. Intenta de nuevo.',
          });
        } finally {
          setIsLocating(false);
        }
      },
      () => {
        setIsLocating(false);
        setGeoFeedback({
          type: 'warn',
          text: 'No pudimos leer tu GPS. Revisa los permisos de ubicación e intenta de nuevo.',
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-surface-subtle">
      {/* Cabecera */}
      <div
        className={`relative shrink-0 overflow-hidden px-4 pb-5 pt-4 text-white ${
          isBoth
            ? 'bg-gradient-to-br from-emerald-soccer via-ink to-orange-basket'
            : isBasket
            ? 'bg-gradient-to-br from-orange-basket via-orange-600 to-ink'
            : 'bg-gradient-to-br from-emerald-soccer via-emerald-600 to-ink'
        }`}
      >
        {court.photoUrl && (
          <img
            src={court.photoUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-luminosity"
          />
        )}

        <div className="relative z-10 flex items-center justify-between gap-2">
          <button
            onClick={onBack}
            aria-label="Regresar"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur transition active:scale-95"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </button>

          <div className="flex items-center gap-1.5">
            <a
              href={getDirectionsUrl(court.lat, court.lng)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 rounded-full bg-white/20 px-3 py-2 text-xs font-bold text-white backdrop-blur transition active:scale-95"
            >
              <span className="material-symbols-outlined text-[16px]">near_me</span>
              Ruta
            </a>
            <button
              onClick={handleShare}
              aria-label="Compartir reta"
              className="flex items-center gap-1 rounded-full bg-white/20 px-3 py-2 text-xs font-bold text-white backdrop-blur transition active:scale-95"
            >
              <span className="material-symbols-outlined text-[16px]">share</span>
              Compartir
            </button>
            {(onReport || onOpenReport || isGuest) && (
              <button
                type="button"
                onClick={handleReportClick}
                aria-label="Reportar cancha o reta"
                title="Reportar problema"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur transition active:scale-95"
              >
                <span className="material-symbols-outlined text-[17px]">flag</span>
              </button>
            )}
          </div>
        </div>

        <div className="relative z-10 mt-5 flex items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide backdrop-blur">
                <span className="material-symbols-outlined text-[13px]">
                  {isBoth ? 'stadium' : isBasket ? 'sports_basketball' : 'sports_soccer'}
                </span>
                {isBoth ? 'Fútbol y Basket' : isBasket ? 'Basket' : 'Fútbol'}
              </span>
              {court.verified ? (
                <span className="flex items-center gap-1 text-[11px] font-semibold text-white/95">
                  <span className="material-symbols-outlined filled text-[14px]">verified</span>
                  Cancha verificada
                </span>
              ) : (
                <span className="flex items-center gap-1 rounded-full bg-amber-300/25 px-2 py-0.5 text-[11px] font-semibold text-amber-100 backdrop-blur">
                  <span className="material-symbols-outlined text-[14px]">hourglass_top</span>
                  En revisión
                </span>
              )}
            </div>

            <h1 className="mt-2 font-display text-2xl font-extrabold leading-tight">
              {court.name}
            </h1>
            <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-white/90">
              <span className="material-symbols-outlined text-[15px]">location_on</span>
              {court.neighborhood} • {court.distance}
            </p>
          </div>

          <span className="material-symbols-outlined text-5xl text-white/25">
            {isBoth ? 'stadium' : isBasket ? 'sports_basketball' : 'sports_soccer'}
          </span>
        </div>

        {shareMsg && (
          <div className="relative z-10 mt-3 rounded-full bg-ink/75 px-3 py-1.5 text-center text-xs font-semibold text-white">
            {shareMsg}
          </div>
        )}
      </div>

      {/* Contenido desplazable */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4 pb-28">
        {isGuest && inviteFrom && (
          <div className="flex items-center gap-2 rounded-card border border-emerald-soccer/40 bg-emerald-tint px-3.5 py-2.5 text-xs font-bold text-emerald-deep shadow-soft">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-soccer" />
            Te invitó {inviteFrom} a esta reta. Toca &quot;Confirmar asistencia&quot; para registrarte y apartar tu lugar.
          </div>
        )}

        {/* Estado de revisión (botón de aprobar solo para Admin o Dueño) */}
        {!court.verified && court.reviewStatus === 'pending' && (
          <div className="rounded-card border border-amber-200 bg-amber-50 p-3.5 shadow-soft">
            <div className="flex items-start gap-2.5">
              <span className="material-symbols-outlined mt-0.5 text-[20px] text-amber-700">
                hourglass_top
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-xs font-bold text-amber-900">
                  Cancha pendiente de aprobación
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-amber-800">
                  {canModerate
                    ? 'Como administrador puedes aprobar esta propuesta ahora o revisarla en el Panel de Administración.'
                    : 'Un administrador verificará pronto esta ubicación para darle la insignia de cancha verificada.'}
                </p>
                {canModerate && onApproveCourt && (
                  <button
                    type="button"
                    onClick={() => onApproveCourt(court.id)}
                    className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-amber-900 px-3.5 py-1.5 text-xs font-bold text-white transition active:scale-95"
                  >
                    <span className="material-symbols-outlined text-[15px]">verified</span>
                    Aprobar cancha ahora
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Atributos con íconos */}
        {attributes.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {attributes.map((attr) => (
              <span
                key={attr}
                className="inline-flex items-center gap-1.5 rounded-full border border-outline-soft bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted shadow-soft"
              >
                <span
                  className={`material-symbols-outlined text-[15px] ${
                    isBoth
                      ? 'text-ink'
                      : isBasket
                      ? 'text-orange-basket'
                      : 'text-emerald-soccer'
                  }`}
                >
                  {getAttributeIcon(attr)}
                </span>
                {attr}
              </span>
            ))}
          </div>
        )}

        {/* Estado en vivo con íconos */}
        <div className="rounded-card border border-outline-soft bg-surface p-4 shadow-soft">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-ink">
              ¿Cómo está la cancha ahorita?
            </h2>
            <span className="text-[11px] font-medium text-ink-muted">
              {court.liveStatusUpdated}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {LIVE_STATUS_OPTIONS.map((option) => {
              const active = court.liveStatus === option;
              const meta = getStatusMeta(option);
              const activeClass =
                meta.tone === 'warn'
                  ? 'bg-amber-50 text-amber-900 ring-1 ring-amber-300'
                  : isBasket
                  ? 'bg-orange-tint text-orange-deep ring-1 ring-orange-basket'
                  : 'bg-emerald-tint text-emerald-deep ring-1 ring-emerald-soccer';

              return (
                <button
                  key={option}
                  onClick={() =>
                    isGuest
                      ? onRequireAuth?.(session?.id || null)
                      : onUpdateStatus(court.id, option)
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    active ? activeClass : 'bg-surface-container text-ink-muted hover:text-ink'
                  }`}
                >
                  <span className={`material-symbols-outlined text-[15px] ${active ? 'filled' : ''}`}>
                    {meta.icon}
                  </span>
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        {/* Check-in presencial (validado en Supabase con PostGIS) */}
        {session && isJoined && (
          <div className="rounded-card border border-outline-soft bg-surface p-4 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                <span className="material-symbols-outlined text-[18px] text-emerald-soccer">
                  my_location
                </span>
                Check-in presencial
              </h2>
              <span className="font-mono text-[11px] font-bold text-ink-muted">
                Radio ≤ {CHECK_IN_RADIUS_METERS} m
              </span>
            </div>

            {isCheckedIn ? (
              <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-tint px-3.5 py-2.5 text-xs font-bold text-emerald-deep">
                <span className="material-symbols-outlined filled text-[18px]">
                  check_circle
                </span>
                ¡Check-in verificado! Sello guardado en tu Pasaporte.
              </div>
            ) : (
              <>
                <p className="mt-1.5 text-xs text-ink-muted">
                  Al llegar a la cancha verifica tu asistencia con GPS para sumar a tus estadísticas y desbloquear su sello.
                </p>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={handleRealGpsCheckIn}
                    disabled={isLocating}
                    className="flex w-full items-center justify-center gap-1.5 rounded-full bg-ink py-2.5 text-xs font-bold text-white transition active:scale-[0.98] disabled:opacity-60"
                  >
                    <span
                      className={`material-symbols-outlined text-[16px] ${
                        isLocating ? 'animate-pulse' : ''
                      }`}
                    >
                      my_location
                    </span>
                    {isLocating ? 'Validando tu ubicación...' : 'Validar asistencia con GPS'}
                  </button>
                </div>
              </>
            )}

            {geoFeedback && (
              <p
                className={`mt-2.5 rounded-xl px-3 py-2 text-xs font-semibold ${
                  geoFeedback.type === 'success'
                    ? 'bg-emerald-tint text-emerald-deep'
                    : 'bg-amber-50 text-amber-900 ring-1 ring-amber-200'
                }`}
              >
                {geoFeedback.text}
              </p>
            )}
          </div>
        )}

        {/* Tarjeta de próxima reta */}
        {session ? (
          <div className="rounded-card border border-outline-soft bg-surface p-4 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
                <span className="material-symbols-outlined text-[18px] text-emerald-soccer">
                  schedule
                </span>
                {session.dayLabel} • {session.time} hrs
              </div>
              <span className="rounded-full bg-surface-container px-2.5 py-0.5 font-mono text-xs font-bold text-ink">
                {attendeeCount}/{session.maxPlayers}
              </span>
            </div>

            {session.note && (
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">{session.note}</p>
            )}

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-container">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isBasket ? 'bg-orange-basket' : 'bg-emerald-soccer'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wide text-ink-muted">
                  <span className="material-symbols-outlined text-[16px]">group</span>
                  Confirmados ({attendeeCount})
                </h3>

                {onOpenFriends && (
                  <button
                    type="button"
                    onClick={() =>
                      isGuest
                        ? onRequireAuth?.(session.id)
                        : onOpenFriends(session.id)
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-tint px-2.5 py-1 text-[11px] font-bold text-emerald-deep transition active:scale-95"
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      person_add
                    </span>
                    Invitar amigos
                  </button>
                )}
              </div>

              {isGuest ? (
                <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-surface-container p-4 text-center">
                  <span className="material-symbols-outlined text-[24px] text-ink-muted">
                    lock
                  </span>
                  <p className="mt-1 font-display text-xs font-bold text-ink">
                    Lista protegida ({attendeeCount} jugadores confirmados)
                  </p>
                  <p className="mt-1 text-[11px] leading-snug text-ink-muted">
                    Solo usuarios registrados pueden ver quién asiste a esta reta.
                  </p>
                  <button
                    type="button"
                    onClick={() => onRequireAuth?.(session.id)}
                    className="mt-3 inline-flex items-center gap-1 rounded-full bg-ink px-3.5 py-1.5 text-[11px] font-bold text-white transition active:scale-95"
                  >
                    <span className="material-symbols-outlined text-[14px]">login</span>
                    Entrar para ver asistentes
                  </button>
                </div>
              ) : attendees.length === 0 && attendeeCount > 0 ? (
                <p className="mt-3 rounded-xl bg-surface-container px-3 py-3 text-center text-xs font-medium text-ink-muted">
                  Cargando lista de asistentes...
                </p>
              ) : attendees.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-outline-soft bg-surface-subtle px-3 py-3 text-center text-xs text-ink-muted">
                  Aún nadie se ha apuntado. ¡Sé el primero!
                </p>
              ) : (
                <ul className="mt-2.5 divide-y divide-outline-soft">
                  {attendees.map((person) => {
                    const isMe = person.id === currentUser.id;
                    const isHiddenMe = isMe && !currentUser.publicProfileInRetas;
                    const isHiddenOther = !isMe && Boolean(person.isPrivate);
                    const isHidden = isHiddenMe || isHiddenOther;
                    const isFriend =
                      !isMe && !isHiddenOther && friendIds.includes(person.id);
                    const checkInCount = isMe
                      ? currentUser.verifiedCheckIns ?? 0
                      : person.verifiedCheckIns ?? 0;

                    return (
                      <li key={person.id} className="flex items-center gap-3 py-2.5">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-display text-xs font-extrabold ${
                            isMe
                              ? 'bg-ink text-white'
                              : isHiddenOther
                              ? 'bg-surface-container text-ink-muted'
                              : isBasket
                              ? 'bg-orange-tint text-orange-deep'
                              : 'bg-emerald-tint text-emerald-deep'
                          }`}
                        >
                          {isHidden ? (
                            <span className="material-symbols-outlined text-[18px]">
                              visibility_off
                            </span>
                          ) : (
                            person.initials
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-bold text-ink">
                              {isHiddenMe
                                ? 'Perfil oculto (Tú)'
                                : isHiddenOther
                                ? person.name || 'Perfil oculto'
                                : `${person.name}${isMe ? ' (Tú)' : ''}`}
                            </p>
                            {isFriend && (
                              <span className="rounded-full bg-emerald-tint px-2 py-0.5 text-[10px] font-bold text-emerald-deep">
                                Amigo
                              </span>
                            )}
                            {person.checkedIn && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-surface-container px-2 py-0.5 text-[10px] font-bold text-emerald-deep">
                                <span className="material-symbols-outlined filled text-[11px] text-emerald-soccer">
                                  check_circle
                                </span>
                                En cancha
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-ink-muted">
                            {isHiddenMe
                              ? 'Cuentas como +1 anónimo en el total'
                              : isHiddenOther
                              ? 'Asistencia confirmada (perfil privado)'
                              : `${person.team ? `${person.team} • ` : ''}${checkInCount} ${
                                  checkInCount === 1
                                    ? 'asistencia verificada'
                                    : 'asistencias verificadas'
                                }`}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {!isGuest && onTestAsGuest && (
                <div className="mt-3 border-t border-outline-soft pt-3">
                  <button
                    type="button"
                    onClick={() =>
                      onTestAsGuest(session.id, getShortName(currentUser.name))
                    }
                    className="flex w-full items-center justify-center gap-1.5 rounded-full border border-outline-soft bg-surface-container py-2 text-[11px] font-bold text-ink-muted transition hover:text-ink active:scale-[0.98]"
                  >
                    <span className="material-symbols-outlined text-[15px]">
                      no_accounts
                    </span>
                    Probar como invitado sin cuenta (solo pruebas)
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-card border border-dashed border-slate-300 bg-surface p-6 text-center">
            <span className="material-symbols-outlined text-3xl text-ink-muted">event_busy</span>
            <p className="mt-2 font-display text-sm font-bold text-ink">
              Aún no hay retas programadas aquí
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Abre la primera reta para que otros jugadores cercanos se apunten.
            </p>
            <button
              onClick={() =>
                isGuest ? onRequireAuth?.(null) : onCreateHere(court.id)
              }
              className="mt-4 inline-flex items-center gap-1 rounded-full bg-emerald-soccer px-4 py-2.5 text-xs font-extrabold text-ink transition active:scale-95"
            >
              <span className="material-symbols-outlined text-[17px]">add</span>
              Armar reta aquí
            </button>
          </div>
        )}
      </div>

      {/* Barra fija inferior */}
      {session && (
        <div className="absolute inset-x-0 bottom-0 border-t border-outline-soft bg-surface/95 p-4 backdrop-blur">
          {isJoined ? (
            <div className="flex items-center gap-2.5">
              <div className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-tint py-3 text-sm font-extrabold text-emerald-deep">
                <span className="material-symbols-outlined filled text-[18px]">check_circle</span>
                {isCheckedIn ? 'Asistencia verificada' : 'Lugar apartado'}
              </div>
              {!isCheckedIn && (
                <button
                  type="button"
                  disabled={isUpdatingAttendance}
                  onClick={handleAttendanceClick}
                  className="rounded-full border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-red-700 transition active:scale-95 disabled:opacity-60"
                >
                  Cancelar
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={handleAttendanceClick}
              disabled={isFull || isUpdatingAttendance}
              className={`w-full rounded-full py-3 text-sm font-extrabold transition active:scale-[0.98] ${
                isFull
                  ? 'cursor-not-allowed bg-slate-200 text-ink-muted'
                  : 'bg-emerald-soccer text-ink disabled:opacity-60'
              }`}
            >
              {isFull
                ? 'Cupo lleno'
                : isUpdatingAttendance
                ? 'Guardando...'
                : 'Confirmar asistencia'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}