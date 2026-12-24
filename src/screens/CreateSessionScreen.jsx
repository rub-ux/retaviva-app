import { useState } from 'react';

const DAY_OPTIONS = ['Hoy', 'Mañana', 'Este sábado'];
const PLAYER_PRESETS = [6, 8, 10, 14];

export default function CreateSessionScreen({
  courts,
  sessions,
  onClose,
  onCreate,
}) {
  // Sugiere primero una cancha que aún no tenga reta activa (ej. Deportivo Juárez)
  const firstEmptyCourt = courts.find(
    (court) => !sessions.some((s) => s.courtId === court.id && s.status === 'upcoming')
  );

  // Inputs controlados: cada campo del formulario vive en un useState
  const [courtId, setCourtId] = useState(firstEmptyCourt?.id || courts[0]?.id || '');
  const [dayLabel, setDayLabel] = useState('Hoy');
  const [time, setTime] = useState('19:30');
  const [maxPlayers, setMaxPlayers] = useState(10);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const selectedCourt = courts.find((c) => c.id === courtId);
  const isBasket = selectedCourt?.sport === 'basket';

  function handleSubmit(e) {
    // Evita que el navegador recargue la página y borre el estado de React
    e.preventDefault();

    if (!courtId) {
      setError('Selecciona una cancha.');
      return;
    }
    if (!time) {
      setError('Elige una hora para la reta.');
      return;
    }

    setError('');
    onCreate({
      courtId,
      dayLabel,
      time,
      maxPlayers,
      note: note.trim(),
    });
  }

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-surface-subtle">
      {/* Cabecera */}
      <div className="flex shrink-0 items-center gap-3 border-b border-outline-soft bg-surface px-4 py-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar formulario"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container text-ink transition active:scale-95"
        >
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </button>
        <div>
          <h1 className="font-display text-lg font-extrabold text-ink">
            Armar reta
          </h1>
          <p className="text-[11px] font-medium text-ink-muted">
            Publica un partido abierto y quedarás apuntado automáticamente
          </p>
        </div>
      </div>

      {/* Formulario */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-1 flex-col overflow-hidden"
      >
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Selección de cancha */}
          <div>
            <label
              htmlFor="court-select"
              className="block font-display text-xs font-bold uppercase tracking-wide text-ink-muted"
            >
              Cancha
            </label>
            <select
              id="court-select"
              value={courtId}
              onChange={(e) => setCourtId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-outline-soft bg-surface px-3.5 py-3 text-sm font-semibold text-ink outline-none focus:border-emerald-soccer"
            >
              {courts.map((court) => {
                const hasActive = sessions.some(
                  (s) => s.courtId === court.id && s.status === 'upcoming'
                );
                return (
                  <option key={court.id} value={court.id}>
                    {court.name} ({court.sport === 'basket' ? 'Basket' : 'Fútbol'})
                    {hasActive ? '' : ' — Sin reta activa'}
                  </option>
                );
              })}
            </select>

            {selectedCourt && (
              <p
                className={`mt-1.5 text-xs font-semibold ${
                  isBasket ? 'text-orange-deep' : 'text-emerald-deep'
                }`}
              >
                {selectedCourt.neighborhood} • {selectedCourt.distance}
              </p>
            )}
          </div>

          {/* Día */}
          <div>
            <span className="block font-display text-xs font-bold uppercase tracking-wide text-ink-muted">
              ¿Qué día?
            </span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {DAY_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setDayLabel(option)}
                  className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${
                    dayLabel === option
                      ? 'bg-ink text-white'
                      : 'border border-outline-soft bg-surface text-ink'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          {/* Hora */}
          <div>
            <label
              htmlFor="time-input"
              className="block font-display text-xs font-bold uppercase tracking-wide text-ink-muted"
            >
              Hora
            </label>
            <input
              id="time-input"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-outline-soft bg-surface px-3.5 py-3 font-mono text-sm font-bold text-ink outline-none focus:border-emerald-soccer"
            />
          </div>

          {/* Cupo máximo */}
          <div>
            <span className="block font-display text-xs font-bold uppercase tracking-wide text-ink-muted">
              Cupo de jugadores
            </span>

            <div className="mt-1.5 flex items-center justify-between rounded-xl border border-outline-soft bg-surface p-2">
              <button
                type="button"
                onClick={() => setMaxPlayers((n) => Math.max(4, n - 1))}
                aria-label="Reducir jugadores"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container text-lg font-bold text-ink"
              >
                -
              </button>
              <span className="font-mono text-base font-bold text-ink">
                {maxPlayers} jugadores
              </span>
              <button
                type="button"
                onClick={() => setMaxPlayers((n) => Math.min(22, n + 1))}
                aria-label="Aumentar jugadores"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container text-lg font-bold text-ink"
              >
                +
              </button>
            </div>

            <div className="mt-2 flex gap-2">
              {PLAYER_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setMaxPlayers(preset)}
                  className={`flex-1 rounded-full py-1.5 font-mono text-xs font-bold transition ${
                    maxPlayers === preset
                      ? isBasket
                        ? 'bg-orange-tint text-orange-deep ring-1 ring-orange-basket'
                        : 'bg-emerald-tint text-emerald-deep ring-1 ring-emerald-soccer'
                      : 'border border-outline-soft bg-surface text-ink-muted'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Nota opcional */}
          <div>
            <label
              htmlFor="note-input"
              className="block font-display text-xs font-bold uppercase tracking-wide text-ink-muted"
            >
              Nota opcional
            </label>
            <textarea
              id="note-input"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ej. 5 vs 5 amistoso, traigan playera blanca u oscura."
              className="mt-1.5 w-full resize-none rounded-xl border border-outline-soft bg-surface px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-emerald-soccer"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
              {error}
            </p>
          )}
        </div>

        {/* Botón de envío */}
        <div className="shrink-0 border-t border-outline-soft bg-surface p-4">
          <button
            type="submit"
            className="w-full rounded-full bg-emerald-soccer py-3 text-sm font-extrabold text-ink transition active:scale-[0.98]"
          >
            Publicar reta
          </button>
        </div>
      </form>
    </div>
  );
}