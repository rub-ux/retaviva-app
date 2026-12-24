import { useEffect, useState } from 'react';
const REPORT_REASONS = [
  'Datos o ubicación incorrectos',
  'Cancha duplicada',
  'Ya no existe / cerrada',
  'Contenido o comportamiento inapropiado',
];

export default function ReportSheet({ targetName, onClose, onSubmit }) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit({
      reason,
      details: details.trim(),
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-sheet-title"
      onClick={onClose}
      className="absolute inset-0 z-[65] flex flex-col justify-end bg-ink/45 backdrop-blur-[2px]"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full space-y-4 rounded-t-[20px] border-t border-outline-soft bg-surface px-4 pb-7 pt-3 shadow-2xl"
      >
        {/* Drag handle */}
        <div className="flex justify-center" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-outline-soft" />
        </div>

        {/* Cabecera */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-tint text-orange-deep">
              <span className="material-symbols-outlined text-[19px]">flag</span>
            </span>
            <div className="min-w-0">
              <h2
                id="report-sheet-title"
                className="font-display text-base font-bold text-ink"
              >
                Reportar cancha o reta
              </h2>
              {targetName && (
                <p className="truncate text-[11px] font-medium text-ink-muted">
                  {targetName}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar reporte"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-container hover:text-ink"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Opciones tipo radio */}
        <div className="space-y-2" role="radiogroup" aria-label="Motivo del reporte">
          {REPORT_REASONS.map((option) => {
            const active = reason === option;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setReason(option)}
                className={`flex w-full items-center justify-between gap-2 rounded-card px-3.5 py-3 text-left text-xs font-bold transition ${
                  active
                    ? 'bg-ink text-white shadow-soft'
                    : 'border border-outline-soft bg-surface text-ink hover:bg-surface-container'
                }`}
              >
                <span>{option}</span>
                <span
                  className={`material-symbols-outlined text-[18px] ${
                    active ? 'filled text-emerald-soccer' : 'text-ink-muted'
                  }`}
                >
                  {active ? 'radio_button_checked' : 'radio_button_unchecked'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Detalles opcionales */}
        <div className="space-y-1.5">
          <label
            htmlFor="report-details-input"
            className="block text-xs font-bold text-ink-muted"
          >
            Detalles adicionales (opcional)
          </label>
          <textarea
            id="report-details-input"
            rows={2}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Cuéntanos brevemente qué pasa"
            className="w-full rounded-card border border-outline-soft bg-surface-subtle px-3.5 py-2.5 text-sm font-medium text-ink outline-none placeholder:text-ink-muted focus:border-ink"
          />
        </div>

        {/* CTA principal */}
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-1.5 rounded-full bg-ink py-3.5 text-sm font-extrabold text-white shadow-soft transition active:scale-[0.98]"
        >
          Enviar reporte
        </button>
      </form>
    </div>
  );
}