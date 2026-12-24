import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';

const DEFAULT_CENTER = [19.2845, -98.4375];

export default function LiveMap({
  courts,
  selectedCourtId,
  onSelectCourt,
  controlsBottomClass = 'bottom-[258px]',
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const toastTimerRef = useRef(null);

  const [isLocating, setIsLocating] = useState(false);
  const [mapNotice, setMapNotice] = useState('');

  function showNotice(message) {
    setMapNotice(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setMapNotice(''), 2800);
  }

  useEffect(() => {
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: DEFAULT_CENTER,
      zoom: 15,
      zoomControl: false,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
      referrerPolicy: 'strict-origin-when-cross-origin',
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      map.remove();
      mapInstanceRef.current = null;
      userMarkerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;

    layer.clearLayers();

    courts.forEach((court) => {
      const isSoccer = court.sport === 'futbol';
      const isBoth = court.sport === 'ambos';
      const isSelected = court.id === selectedCourtId;
      const bg = isBoth ? '#0F172A' : isSoccer ? '#10B981' : '#F97316';
      const iconColor = isBoth ? '#FFFFFF' : '#0F172A';
      const pulseBg = isBoth
        ? 'rgba(15, 23, 42, 0.35)'
        : isSoccer
        ? 'rgba(16, 185, 129, 0.45)'
        : 'rgba(249, 115, 22, 0.45)';
      const iconName = isBoth
        ? 'stadium'
        : isSoccer
        ? 'sports_soccer'
        : 'sports_basketball';
      const count = court.activePlayers || 0;
      const hasGame = Boolean(court.hasActiveGame);
      const pinSize = isSelected ? 44 : 36;

      const marker = L.marker([court.lat, court.lng], {
        zIndexOffset: isSelected ? 1000 : hasGame ? 500 : 0,
        icon: L.divIcon({
          className: '',
          html: `
            <div style="position:relative;width:52px;height:52px;display:flex;align-items:center;justify-content:center;">
              ${
                hasGame
                  ? `<span class="rv-pin-pulse" style="
                      position:absolute;
                      width:${pinSize}px;height:${pinSize}px;
                      border-radius:9999px;
                      background:${pulseBg};
                    "></span>`
                  : ''
              }
              <div style="
                position:relative;
                display:flex;align-items:center;justify-content:center;
                width:${pinSize}px;height:${pinSize}px;
                border-radius:9999px;background:${bg};color:${iconColor};
                border:3px solid #FFFFFF;
                box-shadow:${isSelected ? '0 0 0 2px #0F172A, 0 8px 18px rgba(15,23,42,0.28)' : '0 6px 16px rgba(15,23,42,0.24)'};
                transition:all 150ms ease;
              ">
                <span class="material-symbols-outlined" style="font-size:${isSelected ? '22px' : '19px'};">${iconName}</span>
                ${
                  count > 0
                    ? `<span style="
                        position:absolute;top:-5px;right:-6px;
                        display:flex;align-items:center;justify-content:center;
                        min-width:19px;height:19px;padding:0 4px;
                        border-radius:9999px;background:#0F172A;color:#FFFFFF;
                        border:2px solid #FFFFFF;
                        font-family:'Spline Sans Mono', monospace;
                        font-size:10px;font-weight:700;line-height:1;
                      ">${count}</span>`
                    : ''
                }
              </div>
            </div>
          `,
          iconSize: [52, 52],
          iconAnchor: [26, 26],
        }),
      });

      marker.on('click', () => onSelectCourt(court.id));
      marker.addTo(layer);
    });
  }, [courts, selectedCourtId, onSelectCourt]);

  function handleZoomIn() {
    mapInstanceRef.current?.zoomIn();
  }

  function handleZoomOut() {
    mapInstanceRef.current?.zoomOut();
  }

  function handleRecenterCourts() {
    mapInstanceRef.current?.flyTo(DEFAULT_CENTER, 15, { duration: 0.7 });
  }

  function handleLocateUser() {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!navigator.geolocation) {
      showNotice('Tu navegador no soporta GPS');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const { latitude, longitude } = position.coords;

        if (userMarkerRef.current) {
          userMarkerRef.current.setLatLng([latitude, longitude]);
        } else {
          userMarkerRef.current = L.circleMarker([latitude, longitude], {
            radius: 8,
            fillColor: '#2563EB',
            color: '#FFFFFF',
            weight: 3,
            fillOpacity: 1,
          }).addTo(map);
        }

        map.flyTo([latitude, longitude], 16, { duration: 0.8 });
        showNotice('Mostrando tu ubicación actual');
      },
      () => {
        setIsLocating(false);
        showNotice('No se pudo leer tu ubicación');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  return (
    <div className="relative h-full w-full">
      <div ref={mapContainerRef} className="relative z-0 h-full w-full" />

      {/* Aviso breve de estado del mapa */}
      {mapNotice && (
        <div className="pointer-events-none absolute inset-x-0 top-[150px] z-20 flex justify-center px-4">
          <span className="rounded-full bg-ink/85 px-3.5 py-1.5 text-xs font-semibold text-white shadow-float backdrop-blur">
            {mapNotice}
          </span>
        </div>
      )}

      {/* Botones flotantes del mapa */}
      <div className={`absolute right-3 z-20 flex flex-col gap-2 ${controlsBottomClass}`}>
        <div className="flex flex-col overflow-hidden rounded-full border border-outline-soft bg-surface shadow-float">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Acercar mapa"
            className="flex h-9 w-9 items-center justify-center border-b border-outline-soft text-ink transition hover:bg-surface-container active:scale-95"
          >
            <span className="material-symbols-outlined text-[19px]">add</span>
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Alejar mapa"
            className="flex h-9 w-9 items-center justify-center text-ink transition hover:bg-surface-container active:scale-95"
          >
            <span className="material-symbols-outlined text-[19px]">remove</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleRecenterCourts}
          aria-label="Centrar en las canchas"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-outline-soft bg-surface text-ink shadow-float transition hover:bg-surface-container active:scale-95"
        >
          <span className="material-symbols-outlined text-[19px]">explore</span>
        </button>

        <button
          type="button"
          onClick={handleLocateUser}
          disabled={isLocating}
          aria-label="Centrar en mi ubicación"
          className={`flex h-9 w-9 items-center justify-center rounded-full border border-outline-soft bg-surface shadow-float transition active:scale-95 ${
            isLocating ? 'animate-pulse text-emerald-soccer' : 'text-ink hover:bg-surface-container'
          }`}
        >
          <span className="material-symbols-outlined text-[19px]">my_location</span>
        </button>
      </div>
    </div>
  );
}