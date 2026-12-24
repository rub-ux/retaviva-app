import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';

function matchesQuery(person, rawQuery) {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  return (
    (person.name || '').toLowerCase().includes(q) ||
    (person.handle || '').toLowerCase().includes(q)
  );
}

function getAvatarTone(sport, active) {
  if (sport === 'basket') return 'bg-orange-tint text-orange-deep';
  if (active) return 'bg-emerald-tint text-emerald-deep';
  return 'bg-surface-container text-ink';
}

function getSessionCount(session) {
  if (!session) return 0;
  return session.attendeeCount ?? session.attendees?.length ?? 0;
}

function formatProfileSubtitle(person) {
  const parts = [];
  if (person.sport === 'basket') parts.push('Basket');
  else if (person.sport === 'futbol') parts.push('Fútbol');
  else if (person.sport === 'ambos') parts.push('Fútbol y Basket');
  if (person.team) parts.push(person.team);
  if (person.favoriteCourt) parts.push(person.favoriteCourt);

  if (parts.length === 0) {
    const checkIns = person.verifiedCheckIns ?? 0;
    return checkIns > 0
      ? `${checkIns} ${checkIns === 1 ? 'asistencia verificada' : 'asistencias verificadas'}`
      : 'Jugador en RetaViva';
  }
  return parts.join(' • ');
}

function PersonAvatar({ person, active = false, sizeClass = 'h-11 w-11 text-sm' }) {
  if (person.avatarUrl) {
    return (
      <img
        src={person.avatarUrl}
        alt={person.name}
        className={`${sizeClass} shrink-0 rounded-full border border-outline-soft object-cover`}
      />
    );
  }
  return (
    <div
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full border border-outline-soft font-display font-extrabold ${getAvatarTone(
        person.sport,
        active
      )}`}
    >
      {person.initials || 'RV'}
    </div>
  );
}

export default function FriendsScreen({
  currentUser,
  courts,
  sessions,
  initialSessionId = null,
  friends = [],
  friendRequests = [],
  suggestedUsers = [],
  sentRequestIds = [],
  invitedBySession = {},
  onClose,
  onAcceptRequest,
  onRejectRequest,
  onSendRequest,
  onToggleInvite,
}) {
  const [search, setSearch] = useState('');
  const [isQrOpen, setIsQrOpen] = useState(false);
  const [copyMsg, setCopyMsg] = useState('');
  const [busyKey, setBusyKey] = useState(null);

  const upcomingSessions = sessions.filter((s) => s.status === 'upcoming');
  const myUpcoming = upcomingSessions.find(
    (s) =>
      s.myJoined || s.attendees?.some((a) => a.id === currentUser.id)
  );

  const [selectedSessionId, setSelectedSessionId] = useState(
    initialSessionId || myUpcoming?.id || upcomingSessions[0]?.id || null
  );

  const cleanHandle = (currentUser.handle || '').replace(/^@/, '');
  const qrInviteUrl = `${window.location.origin}/?add=${encodeURIComponent(
    cleanHandle
  )}`;

  useEffect(() => {
    if (!copyMsg) return;
    const timer = setTimeout(() => setCopyMsg(''), 2400);
    return () => clearTimeout(timer);
  }, [copyMsg]);

  useEffect(() => {
    if (!isQrOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsQrOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isQrOpen]);

  async function runAction(key, fn) {
    if (busyKey) return;
    setBusyKey(key);
    try {
      await fn();
    } finally {
      setBusyKey(null);
    }
  }

  const activeSession =
    upcomingSessions.find((s) => s.id === selectedSessionId) ||
    myUpcoming ||
    upcomingSessions[0] ||
    null;
  const activeCourt = activeSession
    ? courts.find((c) => c.id === activeSession.courtId)
    : null;
  const invitedForActive = activeSession
    ? invitedBySession[activeSession.id] || []
    : [];

  const availableTodayCount = friends.filter((f) => f.wantToPlayToday).length;
  const filteredFriends = friends.filter((f) => matchesQuery(f, search));

  const discoverableUsers = suggestedUsers.filter(
    (u) =>
      u.id !== currentUser.id &&
      !friends.some((f) => f.id === u.id) &&
      !friendRequests.some((r) => r.id === u.id) &&
      matchesQuery(u, search)
  );

  async function handleCopyInviteLink() {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(qrInviteUrl);
        setCopyMsg('Enlace de invitación copiado');
      } catch {
        setCopyMsg('No se pudo copiar automáticamente');
      }
    } else {
      setCopyMsg('Tu navegador no permite copiar automáticamente');
    }
  }

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-surface-subtle">
      {/* Cabecera contextual */}
      <header className="flex shrink-0 items-center justify-between border-b border-outline-soft bg-surface px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Regresar"
          className="flex h-10 w-10 items-center justify-center rounded-full text-ink transition hover:bg-surface-container active:scale-95"
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>

        <h1 className="font-display text-lg font-bold text-ink">
          Amigos y red deportiva
        </h1>

        <button
          type="button"
          onClick={() => {
            setCopyMsg('');
            setIsQrOpen(true);
          }}
          aria-label="Mostrar mi código QR"
          className="flex h-10 w-10 items-center justify-center rounded-full text-ink transition hover:bg-surface-container active:scale-95"
        >
          <span className="material-symbols-outlined">qr_code_2</span>
        </button>
      </header>

      {/* Contenido desplazable */}
      <div className="flex-1 space-y-6 overflow-y-auto px-4 pb-8 pt-4">
        {/* 1. Buscador por nombre o @usuario */}
        <div className="flex items-center gap-2 rounded-full border border-outline-soft bg-surface px-4 py-2.5 shadow-soft focus-within:border-ink">
          <span className="material-symbols-outlined text-[20px] text-ink-muted">
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre o @usuario"
            className="w-full bg-transparent text-sm font-medium text-ink outline-none placeholder:text-ink-muted"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpiar búsqueda"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-container text-ink-muted hover:text-ink"
            >
              <span className="material-symbols-outlined text-[15px]">close</span>
            </button>
          )}
        </div>

        {/* 2. Solicitudes pendientes */}
        {!search.trim() && friendRequests.length > 0 && (
          <section className="space-y-2.5" aria-labelledby="heading-solicitudes">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="heading-solicitudes"
                className="font-display text-base font-bold text-ink"
              >
                Solicitudes pendientes
              </h2>
              <span className="inline-flex items-center justify-center rounded-full bg-orange-tint px-2.5 py-0.5 font-mono text-xs font-bold text-orange-deep">
                {friendRequests.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {friendRequests.map((req) => {
                const reqTargetId = req.friendshipId ?? req.id;
                const isBusy =
                  busyKey === `accept-${reqTargetId}` ||
                  busyKey === `reject-${reqTargetId}`;

                return (
                  <article
                    key={reqTargetId}
                    className="space-y-3 rounded-card border border-outline-soft bg-surface p-3.5 shadow-soft"
                  >
                    <div className="flex items-center gap-3">
                      <PersonAvatar person={req} active />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-1.5">
                          <h3 className="font-display text-sm font-bold text-ink">
                            {req.name}
                          </h3>
                          <span className="font-mono text-[11px] font-bold text-ink-muted">
                            {req.handle}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-ink-muted">
                          {formatProfileSubtitle(req)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          runAction(`accept-${reqTargetId}`, () =>
                            onAcceptRequest(reqTargetId)
                          )
                        }
                        className="inline-flex items-center justify-center gap-1 rounded-full bg-emerald-soccer py-2 text-xs font-extrabold text-ink shadow-soft transition active:scale-95 disabled:opacity-60"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          check
                        </span>
                        Aceptar
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          runAction(`reject-${reqTargetId}`, () =>
                            onRejectRequest(reqTargetId)
                          )
                        }
                        className="inline-flex items-center justify-center gap-1 rounded-full border border-outline-soft bg-surface py-2 text-xs font-bold text-ink-muted transition hover:bg-surface-container active:scale-95 disabled:opacity-60"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          close
                        </span>
                        Rechazar
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* 3. Tus amigos */}
        <section className="space-y-3" aria-labelledby="heading-amigos">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="heading-amigos"
              className="font-display text-base font-bold text-ink"
            >
              Tus amigos ({friends.length})
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-tint px-2.5 py-1 text-[11px] font-bold text-emerald-deep">
              <span className="h-2 w-2 rounded-full bg-emerald-soccer" />
              {availableTodayCount} disponibles hoy
            </span>
          </div>

          {/* Banner de reta activa para invitar */}
          {activeSession && activeCourt ? (
            <div className="space-y-2 rounded-card border border-outline-soft bg-surface-container p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`material-symbols-outlined shrink-0 text-[18px] ${
                      activeCourt.sport === 'ambos'
                        ? 'text-ink'
                        : activeCourt.sport === 'basket'
                        ? 'text-orange-basket'
                        : 'text-emerald-soccer'
                    }`}
                  >
                    {activeCourt.sport === 'ambos'
                      ? 'stadium'
                      : activeCourt.sport === 'basket'
                      ? 'sports_basketball'
                      : 'sports_soccer'}
                  </span>
                  <span className="truncate text-xs font-semibold text-ink">
                    Reta activa: {activeCourt.name} • {activeSession.time} hrs
                  </span>
                </div>
                <span className="shrink-0 font-mono text-xs font-bold text-emerald-deep">
                  {getSessionCount(activeSession)}/{activeSession.maxPlayers}
                </span>
              </div>

              {upcomingSessions.length > 1 && (
                <select
                  aria-label="Cambiar reta para invitar"
                  value={activeSession.id}
                  onChange={(e) => setSelectedSessionId(e.target.value)}
                  className="w-full rounded-xl border border-outline-soft bg-surface px-3 py-1.5 text-xs font-semibold text-ink outline-none"
                >
                  {upcomingSessions.map((s) => {
                    const c = courts.find((court) => court.id === s.courtId);
                    return (
                      <option key={s.id} value={s.id}>
                        {c ? c.name : 'Cancha'} — {s.dayLabel} {s.time} hrs (
                        {getSessionCount(s)}/{s.maxPlayers})
                      </option>
                    );
                  })}
                </select>
              )}
            </div>
          ) : (
            <div className="rounded-card border border-dashed border-slate-300 bg-surface p-3 text-center text-xs text-ink-muted">
              No hay retas activas todavía para enviar invitaciones.
            </div>
          )}

          {/* Lista de amigos */}
          {filteredFriends.length > 0 ? (
            <div className="space-y-2.5">
              {filteredFriends.map((friend) => {
                const isAlreadyGoing = Boolean(
                  activeSession?.attendees?.some((a) => a.id === friend.id)
                );
                const isInvited = invitedForActive.includes(friend.id);
                const isBusy = busyKey === `invite-${friend.id}`;

                return (
                  <article
                    key={friend.id}
                    className="flex items-center justify-between gap-3 rounded-card border border-outline-soft bg-surface p-3.5 shadow-soft"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <PersonAvatar
                        person={friend}
                        active={Boolean(friend.wantToPlayToday)}
                      />

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-1.5">
                          <h3 className="truncate font-display text-sm font-bold text-ink">
                            {friend.name}
                          </h3>
                          <span className="font-mono text-[11px] font-bold text-ink-muted">
                            {friend.handle}
                          </span>
                        </div>

                        {friend.wantToPlayToday ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-tint px-2 py-0.5 text-[10px] font-bold text-emerald-deep">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-soccer" />
                            Hoy quiero jugar
                          </span>
                        ) : (
                          <p className="truncate text-[11px] text-ink-muted">
                            {friend.lastActivity || formatProfileSubtitle(friend)}
                          </p>
                        )}
                      </div>
                    </div>

                    {activeSession &&
                      (isAlreadyGoing ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-container px-3 py-1.5 text-[11px] font-bold text-emerald-deep">
                          <span className="material-symbols-outlined filled text-[14px] text-emerald-soccer">
                            check_circle
                          </span>
                          Ya va
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          aria-pressed={isInvited}
                          onClick={() =>
                            runAction(`invite-${friend.id}`, () =>
                              onToggleInvite(activeSession.id, friend.id)
                            )
                          }
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-2 text-xs font-bold transition active:scale-95 disabled:opacity-60 ${
                            isInvited
                              ? 'bg-emerald-tint text-emerald-deep'
                              : friend.wantToPlayToday
                              ? 'bg-emerald-soccer text-ink shadow-soft'
                              : 'border border-outline-soft bg-surface text-ink hover:bg-surface-container'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            {isInvited ? 'check' : 'send'}
                          </span>
                          {isInvited ? 'Invitado' : 'Invitar'}
                        </button>
                      ))}
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="rounded-card border border-dashed border-slate-300 bg-surface p-4 text-center text-xs font-medium text-ink-muted">
              {search.trim()
                ? `No tienes amigos que coincidan con "${search}".`
                : 'Aún no tienes amigos agregados. Agrega jugadores abajo o comparte tu código QR.'}
            </p>
          )}
        </section>

        {/* 4. Agregar nuevas personas */}
        {discoverableUsers.length > 0 && (
          <section className="space-y-2.5" aria-labelledby="heading-agregar">
            <h2
              id="heading-agregar"
              className="font-display text-sm font-bold text-ink"
            >
              {search.trim() ? 'Resultados en RetaViva' : 'Sugeridos para agregar'}
            </h2>

            <div className="space-y-2">
              {discoverableUsers.map((person) => {
                const isSent = sentRequestIds.includes(person.id);
                const isBusy = busyKey === `send-${person.id}`;

                return (
                  <article
                    key={person.id}
                    className="flex items-center justify-between gap-3 rounded-card border border-outline-soft bg-surface p-3 shadow-soft"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <PersonAvatar
                        person={person}
                        sizeClass="h-10 w-10 text-xs"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-1.5">
                          <h3 className="truncate font-display text-sm font-bold text-ink">
                            {person.name}
                          </h3>
                          <span className="font-mono text-[11px] font-bold text-ink-muted">
                            {person.handle}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-ink-muted">
                          {formatProfileSubtitle(person)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isSent || isBusy}
                      onClick={() =>
                        runAction(`send-${person.id}`, () =>
                          onSendRequest(person.id)
                        )
                      }
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                        isSent
                          ? 'bg-surface-container text-ink-muted'
                          : 'border border-outline-soft bg-surface text-ink hover:bg-surface-container active:scale-95 disabled:opacity-60'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        {isSent ? 'schedule' : 'person_add'}
                      </span>
                      {isSent ? 'Enviada' : 'Agregar'}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Modal con mi código QR */}
      {isQrOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="qr-modal-title"
          onClick={() => setIsQrOpen(false)}
          className="absolute inset-0 z-[60] flex items-center justify-center bg-ink/60 p-5 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[320px] rounded-card border border-outline-soft bg-surface p-5 text-center shadow-float"
          >
            <button
              type="button"
              onClick={() => setIsQrOpen(false)}
              aria-label="Cerrar código QR"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-container hover:text-ink"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>

            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ink font-display text-sm font-extrabold text-emerald-soccer">
              {currentUser.initials || 'RV'}
            </div>

            <h2
              id="qr-modal-title"
              className="mt-2.5 font-display text-lg font-extrabold text-ink"
            >
              {currentUser.name}
            </h2>
            <p className="font-mono text-xs font-bold text-ink-muted">
              {currentUser.handle}
            </p>

            <div className="mx-auto mt-4 inline-flex rounded-2xl border border-outline-soft bg-white p-4 shadow-soft">
              <QRCodeSVG
                value={qrInviteUrl}
                size={196}
                level="M"
                marginSize={2}
                bgColor="#FFFFFF"
                fgColor="#0F172A"
                title={`Código QR para agregar a ${currentUser.name}`}
              />
            </div>

            <p className="mt-3 text-xs leading-relaxed text-ink-muted">
              Pídele a tu amigo que escanee este código con la cámara de su celular para agregarte sin escribir tu usuario.
            </p>

            <button
              type="button"
              onClick={handleCopyInviteLink}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full bg-emerald-soccer py-2.5 text-xs font-extrabold text-ink shadow-soft transition active:scale-95"
            >
              <span className="material-symbols-outlined text-[16px]">link</span>
              Copiar enlace de invitación
            </button>

            {copyMsg && (
              <p className="mt-2 text-[11px] font-bold text-emerald-deep">
                {copyMsg}
              </p>
            )}

            <button
              type="button"
              onClick={() => setIsQrOpen(false)}
              className="mt-2 w-full rounded-full border border-outline-soft bg-surface py-2 text-xs font-bold text-ink-muted transition hover:bg-surface-container active:scale-95"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}