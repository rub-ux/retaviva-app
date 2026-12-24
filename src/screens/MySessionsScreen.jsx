import { useState } from 'react';

export default function MySessionsScreen({
  courts,
  sessions,
  currentUser,
  onOpenCourtDetail,
  onOpenCreate,
  onGoToMap,
  onToggleAttendance,
}) {
  // Estado local solo para alternar entre "Próximas" e "Historial"
  const [section, setSection] = useState('proximas'); // 'proximas' | 'historial'
  const [busySessionId, setBusySessionId] = useState(null);

  const isAttending = (session) =>
    Boolean(
      session.myJoined ||
        session.attendees?.some((person) => person.id === currentUser?.id)
    );

  const upcomingSessions = sessions.filter(
    (s) => s.status === 'upcoming' && isAttending(s)
  );
  const pastSessions = sessions.filter(
    (s) => s.status === 'completed' && isAttending(s)
  );

  const displayedSessions =
    section === 'proximas' ? upcomingSessions : pastSessions;

  async function handleCancelClick(sessionId) {
    if (busySessionId) return;
    setBusySessionId(sessionId);
    try {
      await onToggleAttendance(sessionId);
    } finally {
      setBusySessionId(null);
    }
  }

  return (
    <div className="flex h-full flex-col bg-surface-subtle">
      {/* Cabecera */}
      <div className="shrink-0 px-5 pb-3 pt-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-ink">
              Mis Retas
            </h1>
            <p className="text-xs font-medium text-ink-muted">
              Tus partidos confirmados e historial
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCreate}
            className="flex items-center gap-1 rounded-full bg-emerald-soccer px-3.5 py-2 text-xs font-extrabold text-ink shadow-soft transition active:scale-95"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            Armar reta
          </button>
        </div>

        {/* Pestañas internas: Próximas / Historial */}
        <div className="mt-4 flex gap-1 rounded-full border border-outline-soft bg-surface p-1">
          <button
            type="button"
            onClick={() => setSection('proximas')}
            className={`flex-1 rounded-full py-2 text-xs font-bold transition ${
              section === 'proximas'
                ? 'bg-ink text-white'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Próximas ({upcomingSessions.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('historial')}
            className={`flex-1 rounded-full py-2 text-xs font-bold transition ${
              section === 'historial'
                ? 'bg-ink text-white'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Historial ({pastSessions.length})
          </button>
        </div>
      </div>

      {/* Lista de tarjetas o estado vacío */}
      <div className="flex-1 space-y-3 overflow-y-auto px-5 pb-24 pt-1">
        {displayedSessions.length > 0 ? (
          displayedSessions.map((session) => {
            const court = courts.find((c) => c.id === session.courtId);
            if (!court) return null;

            const isBasket = court.sport === 'basket';
            const isBoth = court.sport === 'ambos';
            const isUpcoming = session.status === 'upcoming';
            const attendeeCount =
              session.attendeeCount ?? session.attendees?.length ?? 0;
            const myEntry = session.attendees?.find(
              (person) => person.id === currentUser?.id
            );
            const isCheckedIn = Boolean(session.myCheckedIn || myEntry?.checkedIn);

            return (
              <div
                key={session.id}
                className="rounded-card border border-outline-soft bg-surface p-4 shadow-soft"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        isBoth
                          ? 'bg-surface-container text-ink'
                          : isBasket
                          ? 'bg-orange-tint text-orange-deep'
                          : 'bg-emerald-tint text-emerald-deep'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[13px]">
                        {isBoth
                          ? 'stadium'
                          : isBasket
                          ? 'sports_basketball'
                          : 'sports_soccer'}
                      </span>
                      {isBoth ? 'Fútbol y Basket' : isBasket ? 'Basket' : 'Fútbol'}
                    </span>

                    <h2 className="mt-2 truncate font-display text-base font-bold text-ink">
                      {court.name}
                    </h2>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted">
                      <span className="material-symbols-outlined text-[14px]">
                        schedule
                      </span>
                      {session.dayLabel} • {session.time} hrs
                    </p>
                  </div>

                  <span className="shrink-0 rounded-full bg-surface-container px-2.5 py-1 font-mono text-[11px] font-bold text-ink">
                    {attendeeCount}/{session.maxPlayers}
                  </span>
                </div>

                {session.note && (
                  <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">
                    {session.note}
                  </p>
                )}

                {/* Fila de acciones (sin anidar botones dentro de botones) */}
                <div className="mt-3.5 flex items-center gap-2 border-t border-outline-soft pt-3">
                  {isUpcoming ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenCourtDetail(court.id)}
                        className="flex-1 rounded-full bg-surface-container py-2 text-xs font-bold text-ink transition active:scale-95"
                      >
                        Ver cancha
                      </button>
                      {isCheckedIn ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-tint px-3 py-2 text-xs font-bold text-emerald-deep">
                          <span className="material-symbols-outlined filled text-[15px] text-emerald-soccer">
                            check_circle
                          </span>
                          En cancha
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={busySessionId === session.id}
                          onClick={() => handleCancelClick(session.id)}
                          className="rounded-full border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 transition active:scale-95 disabled:opacity-60"
                        >
                          {busySessionId === session.id ? 'Cancelando...' : 'Cancelar'}
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <span
                        className={`flex flex-1 items-center gap-1 text-xs font-semibold ${
                          isCheckedIn ? 'text-emerald-deep' : 'text-ink-muted'
                        }`}
                      >
                        <span
                          className={`material-symbols-outlined text-[16px] ${
                            isCheckedIn
                              ? 'filled text-emerald-soccer'
                              : 'text-ink-muted'
                          }`}
                        >
                          {isCheckedIn ? 'check_circle' : 'event_available'}
                        </span>
                        {isCheckedIn
                          ? 'Asistencia verificada'
                          : 'Reta finalizada'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenCourtDetail(court.id)}
                        className="rounded-full bg-surface-container px-3.5 py-1.5 text-xs font-bold text-ink transition active:scale-95"
                      >
                        Ver cancha
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="mt-6 rounded-card border border-dashed border-slate-300 bg-surface p-6 text-center">
            <span className="material-symbols-outlined text-4xl text-ink-muted">
              {section === 'proximas' ? 'event_busy' : 'history'}
            </span>
            <p className="mt-2 font-display text-sm font-bold text-ink">
              {section === 'proximas'
                ? 'Aún no tienes retas confirmadas'
                : 'Todavía no tienes historial'}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {section === 'proximas'
                ? 'Explora el mapa para unirte a una o abre tu propia reta.'
                : 'Cuando completes una asistencia aparecerá aquí.'}
            </p>

            {section === 'proximas' && (
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={onGoToMap}
                  className="flex-1 rounded-full bg-surface-container py-2.5 text-xs font-bold text-ink"
                >
                  Ir al mapa
                </button>
                <button
                  type="button"
                  onClick={onOpenCreate}
                  className="flex-1 rounded-full bg-emerald-soccer py-2.5 text-xs font-extrabold text-ink"
                >
                  + Armar reta
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}