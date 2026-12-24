import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { findNearbyCourts } from '../services/retavivaApi.js';
import { getAttributeIcon } from '../utils/uiIcons.js';

const DEFAULT_CENTER = [19.2845, -98.4375];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const DUPLICATE_RADIUS_METERS = 150;

const SPORT_OPTIONS = [
  { id: 'futbol', label: 'Fútbol', icon: 'sports_soccer' },
  { id: 'basket', label: 'Basket', icon: 'sports_basketball' },
  { id: 'ambos', label: 'Ambos', icon: 'stadium' },
];

const DETAIL_OPTIONS = [
  'Piso de cemento',
  'Pasto sintético',
  'Con alumbrado',
  'Aros con red',
  'Porterías con red',
  'Acceso libre',
];

function formatFileSize(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AddCourtScreen({ onClose, onSubmit }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const fileInputRef = useRef(null);

  const [coords, setCoords] = useState({
    lat: DEFAULT_CENTER[0],
    lng: DEFAULT_CENTER[1],
  });
  const [name, setName] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [sport, setSport] = useState('futbol');
  const [selectedAttrs, setSelectedAttrs] = useState([
    'Piso de cemento',
    'Con alumbrado',
    'Acceso libre',
  ]);
  const [isLocating, setIsLocating] = useState(false);
  const [gpsMsg, setGpsMsg] = useState('');

  const [nearbyCourts, setNearbyCourts] = useState([]);
  const [isCheckingNearby, setIsCheckingNearby] = useState(false);
  const [confirmDistinct, setConfirmDistinct] = useState(false);

  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
  const [photoError, setPhotoError] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Monta el mini-mapa de Leaflet y actualiza las coordenadas cuando mueves el mapa
  useEffect(() => {
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 15,
      zoomControl: false,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
      referrerPolicy: 'strict-origin-when-cross-origin',
    }).addTo(map);

    const handleMoveEnd = () => {
      const center = map.getCenter();
      setCoords({ lat: center.lat, lng: center.lng });
    };

    map.on('moveend', handleMoveEnd);
    mapInstanceRef.current = map;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(resizeTimer);
      map.off('moveend', handleMoveEnd);
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Revisa posibles canchas duplicadas en un radio de 150 m con PostGIS
  useEffect(() => {
    let cancelled = false;
    setConfirmDistinct(false);

    const timer = setTimeout(async () => {
      setIsCheckingNearby(true);
      try {
        const matches = await findNearbyCourts(
          coords.lat,
          coords.lng,
          DUPLICATE_RADIUS_METERS
        );
        if (!cancelled) {
          setNearbyCourts(Array.isArray(matches) ? matches : []);
        }
      } catch (err) {
        console.warn('No se pudo validar cercanía de canchas:', err);
        if (!cancelled) setNearbyCourts([]);
      } finally {
        if (!cancelled) setIsCheckingNearby(false);
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [coords.lat, coords.lng]);

  // Genera y libera la vista previa local de la foto seleccionada
  useEffect(() => {
    if (!photoFile) {
      setPhotoPreviewUrl('');
      return;
    }
    const objectUrl = URL.createObjectURL(photoFile);
    setPhotoPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photoFile]);

  function handleUseMyGps() {
    if (!navigator.geolocation) {
      setGpsMsg('Tu navegador no soporta GPS.');
      return;
    }

    setIsLocating(true);
    setGpsMsg('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const { latitude, longitude } = position.coords;
        setCoords({ lat: latitude, lng: longitude });
        mapInstanceRef.current?.flyTo([latitude, longitude], 16, { duration: 0.7 });
      },
      () => {
        setIsLocating(false);
        setGpsMsg('No pudimos leer tu GPS. Mueve el mapa manualmente.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function handleToggleAttr(attr) {
    setSelectedAttrs((prev) =>
      prev.includes(attr) ? prev.filter((item) => item !== attr) : [...prev, attr]
    );
  }

  function handlePhotoChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type || !file.type.startsWith('image/')) {
      setPhotoError('Selecciona solo una foto (JPG, PNG o WebP).');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError('La foto rebasa 5 MB. Elige una imagen más ligera.');
      return;
    }

    setPhotoError('');
    setPhotoFile(file);
  }

  function handleRemovePhoto() {
    setPhotoFile(null);
    setPhotoError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanName = name.trim();
    const cleanNeighborhood = neighborhood.trim();

    if (cleanName.length < 3) {
      setError('Escribe un nombre claro para la cancha (mín. 3 letras).');
      return;
    }
    if (cleanNeighborhood.length < 2) {
      setError('Escribe la colonia donde se encuentra la cancha.');
      return;
    }
    if (nearbyCourts.length > 0 && !confirmDistinct) {
      setError(
        'Hay una cancha muy cerca de este pin. Mueve la ubicación o confirma que es una cancha distinta.'
      );
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      await onSubmit({
        name: cleanName,
        neighborhood: cleanNeighborhood,
        sport, // 'futbol' | 'basket' | 'ambos'
        lat: Number(coords.lat.toFixed(6)),
        lng: Number(coords.lng.toFixed(6)),
        attributes: selectedAttrs,
        photoFile,
      });
    } catch (err) {
      setError(
        err?.message || 'No pudimos enviar la cancha a revisión. Intenta de nuevo.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const pinBgClass =
    sport === 'basket'
      ? 'bg-orange-basket text-ink'
      : sport === 'ambos'
      ? 'bg-ink text-white'
      : 'bg-emerald-soccer text-ink';

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-surface-subtle">
      {/* Cabecera */}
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
          Registrar cancha
        </h1>

        <span className="w-10" aria-hidden="true" />
      </header>

      {/* Formulario */}
      <form
        onSubmit={handleSubmit}
        className="flex flex-1 flex-col overflow-hidden"
      >
        <div className="flex-1 space-y-5 overflow-y-auto px-4 pb-6 pt-4">
          {/* 1. Mini-mapa con pin fijo al centro */}
          <section className="space-y-2" aria-label="Ubicación de la cancha">
            <div className="relative h-48 w-full overflow-hidden rounded-card border border-outline-soft bg-surface shadow-soft">
              <div ref={mapContainerRef} className="relative z-0 h-full w-full" />

              {/* Pin fijo central */}
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                <div className="-mt-6 flex flex-col items-center">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-full border-2 border-surface shadow-lg transition-colors ${pinBgClass}`}
                  >
                    <span className="material-symbols-outlined filled text-[20px]">
                      location_on
                    </span>
                  </div>
                  <span className="mt-0.5 h-1.5 w-3 rounded-full bg-ink/35" />
                </div>
              </div>

              {/* Coordenadas vivas */}
              <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 rounded-full bg-surface/90 px-2.5 py-1 font-mono text-[10px] font-bold text-ink shadow-soft backdrop-blur">
                {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
              </div>

              {/* Botón Usar mi GPS */}
              <button
                type="button"
                onClick={handleUseMyGps}
                disabled={isLocating}
                className="absolute bottom-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-full border border-outline-soft bg-surface px-3 py-1.5 text-xs font-bold text-ink shadow-float transition active:scale-95 disabled:opacity-60"
              >
                <span
                  className={`material-symbols-outlined text-[16px] text-emerald-soccer ${
                    isLocating ? 'animate-pulse' : ''
                  }`}
                >
                  my_location
                </span>
                {isLocating ? 'Ubicando...' : 'Usar mi GPS'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-muted">
                Mueve el mapa para ubicar la cancha exacta.
              </p>
              {isCheckingNearby && (
                <span className="text-[11px] font-semibold text-ink-muted">
                  Revisando cercanía...
                </span>
              )}
            </div>

            {gpsMsg && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">
                {gpsMsg}
              </p>
            )}

            {/* Alerta de posibles duplicados */}
            {nearbyCourts.length > 0 && (
              <div className="rounded-card border border-amber-200 bg-amber-50 p-3 shadow-soft">
                <div className="flex items-start gap-2">
                  <span className="material-symbols-outlined mt-0.5 shrink-0 text-[19px] text-amber-700">
                    warning
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="font-display text-xs font-bold text-amber-900">
                      Ya {nearbyCourts.length === 1 ? 'hay 1 cancha registrada' : `hay ${nearbyCourts.length} canchas registradas`} a menos de {DUPLICATE_RADIUS_METERS} m
                    </p>
                    <ul className="space-y-0.5 text-[11px] font-medium text-amber-800">
                      {nearbyCourts.slice(0, 3).map((item, idx) => {
                        const dist = item.distance_meters ?? item.distance;
                        return (
                          <li key={item.id || idx} className="truncate">
                            • {item.name || 'Cancha cercana'}
                            {typeof dist === 'number' ? ` (${Math.round(dist)} m)` : ''}
                          </li>
                        );
                      })}
                    </ul>
                    <label className="mt-1 flex cursor-pointer items-center gap-2 pt-1 text-[11px] font-bold text-amber-900">
                      <input
                        type="checkbox"
                        checked={confirmDistinct}
                        onChange={(e) => setConfirmDistinct(e.target.checked)}
                        className="h-4 w-4 rounded border-amber-400 accent-amber-900"
                      />
                      Confirmo que es una cancha distinta
                    </label>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 2. Datos básicos y selector de deporte */}
          <section className="space-y-3.5">
            <div>
              <label
                htmlFor="court-name-input"
                className="block font-display text-xs font-bold text-ink"
              >
                Nombre de la cancha o parque
              </label>
              <input
                id="court-name-input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Unidad Deportiva Norte - Cancha 1"
                className="mt-1.5 w-full rounded-card border border-outline-soft bg-surface px-4 py-3 text-sm font-medium text-ink shadow-soft outline-none placeholder:text-ink-muted focus:border-ink"
              />
            </div>

            <div>
              <label
                htmlFor="court-colonia-input"
                className="block font-display text-xs font-bold text-ink"
              >
                Colonia
              </label>
              <input
                id="court-colonia-input"
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                placeholder="Ej. San Damián"
                className="mt-1.5 w-full rounded-card border border-outline-soft bg-surface px-4 py-3 text-sm font-medium text-ink shadow-soft outline-none placeholder:text-ink-muted focus:border-ink"
              />
            </div>

            <div>
              <span className="block font-display text-xs font-bold text-ink">
                Deporte
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-2" role="radiogroup">
                {SPORT_OPTIONS.map((option) => {
                  const active = sport === option.id;
                  const activeClass =
                    option.id === 'basket'
                      ? 'bg-orange-basket text-ink border-transparent'
                      : option.id === 'ambos'
                      ? 'bg-ink text-white border-transparent'
                      : 'bg-emerald-soccer text-ink border-transparent';

                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSport(option.id)}
                      className={`inline-flex items-center justify-center gap-1 rounded-full border px-2 py-2.5 text-xs font-bold shadow-soft transition ${
                        active
                          ? activeClass
                          : 'border-outline-soft bg-surface text-ink hover:bg-surface-container'
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-[17px] ${
                          !active && option.id === 'basket'
                            ? 'text-orange-basket'
                            : !active && option.id === 'futbol'
                            ? 'text-emerald-soccer'
                            : ''
                        }`}
                      >
                        {option.icon}
                      </span>
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 3. Detalles útiles */}
          <section className="space-y-2">
            <h2 className="font-display text-xs font-bold text-ink">
              Detalles útiles
            </h2>
            <div className="flex flex-wrap gap-2">
              {DETAIL_OPTIONS.map((attr) => {
                const active = selectedAttrs.includes(attr);
                return (
                  <button
                    key={attr}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleAttr(attr)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-bold shadow-soft transition ${
                      active
                        ? 'border-ink bg-ink text-white'
                        : 'border-outline-soft bg-surface text-ink hover:bg-surface-container'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[16px] ${
                        active ? 'text-white' : 'text-ink-muted'
                      }`}
                    >
                      {getAttributeIcon(attr)}
                    </span>
                    {attr}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Foto de la cancha (se sube a Supabase Storage al enviar) */}
          <section className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="sr-only"
            />

            {photoFile && photoPreviewUrl ? (
              <div className="overflow-hidden rounded-card border border-outline-soft bg-surface shadow-soft">
                <div className="relative h-40 w-full bg-surface-container">
                  <img
                    src={photoPreviewUrl}
                    alt="Vista previa de la cancha"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-ink">
                      {photoFile.name}
                    </p>
                    <p className="font-mono text-[11px] text-ink-muted">
                      {formatFileSize(photoFile.size)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-full bg-surface-container px-3 py-1.5 text-[11px] font-bold text-ink transition active:scale-95"
                    >
                      Cambiar
                    </button>
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      aria-label="Quitar foto"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red-700 transition active:scale-95"
                    >
                      <span className="material-symbols-outlined text-[17px]">
                        delete
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-outline-soft bg-surface p-5 text-center transition hover:bg-surface-container"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-container text-ink">
                  <span className="material-symbols-outlined text-[24px]">
                    photo_camera
                  </span>
                </span>
                <span className="font-display text-xs font-bold text-ink">
                  Subir foto de la cancha (opcional, máx. 5 MB)
                </span>
              </button>
            )}

            <p className="text-center text-[11px] font-medium text-ink-muted">
              Evita incluir rostros o menores de edad.
            </p>

            {photoError && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                {photoError}
              </p>
            )}
          </section>

          {error && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
              {error}
            </p>
          )}
        </div>

        {/* Botón fijo inferior */}
        <footer className="shrink-0 border-t border-outline-soft bg-surface px-4 py-3">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-emerald-soccer py-3 text-sm font-extrabold text-ink shadow-soft transition active:scale-[0.98] disabled:opacity-60"
          >
            {isSubmitting ? 'Enviando a revisión...' : 'Enviar a revisión'}
          </button>
        </footer>
      </form>
    </div>
  );
}