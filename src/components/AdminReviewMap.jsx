import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function getSportIconName(sport) {
  if (sport === 'ambos') return 'stadium';
  if (sport === 'basket') return 'sports_basketball';
  return 'sports_soccer';
}

function makeApprovedIcon(sport) {
  const bg =
    sport === 'ambos' ? '#0F172A' : sport === 'basket' ? '#F97316' : '#10B981';
  const color = sport === 'ambos' ? '#FFFFFF' : '#0F172A';
  return L.divIcon({
    className: '',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:${bg};border:2px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,23,42,.22);display:flex;align-items:center;justify-content:center;">
      <span class="material-symbols-outlined" style="font-size:14px;color:${color};line-height:1;">${getSportIconName(sport)}</span>
    </div>`,
  });
}

function makePendingIcon(selected) {
  const size = selected ? 36 : 30;
  const ring = selected
    ? `<span style="position:absolute;inset:-6px;border-radius:9999px;background:rgba(249,115,22,0.32);" class="animate-ping"></span>`
    : '';
  const bg = selected ? '#F97316' : '#FFEDE6';
  const border = selected ? '#FFFFFF' : '#F97316';
  const iconColor = selected ? '#0F172A' : '#9A3412';

  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
      ${ring}
      <div style="position:relative;width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2.5px solid ${border};box-shadow:0 4px 12px rgba(15,23,42,.28);display:flex;align-items:center;justify-content:center;">
        <span class="material-symbols-outlined" style="font-size:${selected ? 19 : 16}px;color:${iconColor};line-height:1;">schedule</span>
      </div>
    </div>`,
  });
}

export function AdminReviewMap({
  approvedCourts = [],
  pendingCourts = [],
  selectedCourtId = null,
  onSelectPending,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersLayerRef = useRef(null);
  const hasFittedRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const first = pendingCourts[0] || approvedCourts[0];
    const center = first ? [first.lat, first.lng] : [19.2826, -98.4383];

    const map = L.map(containerRef.current, {
      center,
      zoom: 14,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer(TILE_URL, {
      attribution: TILE_ATTR,
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = setTimeout(() => map.invalidateSize(), 120);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      hasFittedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const bounds = [];

    approvedCourts.forEach((court) => {
      if (typeof court.lat !== 'number' || typeof court.lng !== 'number') return;
      bounds.push([court.lat, court.lng]);
      L.marker([court.lat, court.lng], {
        icon: makeApprovedIcon(court.sport),
        zIndexOffset: 100,
      })
        .bindTooltip(court.name, { direction: 'top', offset: [0, -10] })
        .addTo(layer);
    });

    pendingCourts.forEach((court) => {
      if (typeof court.lat !== 'number' || typeof court.lng !== 'number') return;
      const isSelected = court.id === selectedCourtId;
      bounds.push([court.lat, court.lng]);
      const marker = L.marker([court.lat, court.lng], {
        icon: makePendingIcon(isSelected),
        zIndexOffset: isSelected ? 1000 : 500,
      });
      marker.on('click', () => onSelectPending?.(court.id));
      marker.addTo(layer);
    });

    if (!hasFittedRef.current && bounds.length > 0) {
      hasFittedRef.current = true;
      if (bounds.length === 1) {
        map.setView(bounds[0], 15);
      } else {
        map.fitBounds(bounds, { padding: [32, 32], maxZoom: 16 });
      }
    }
  }, [approvedCourts, pendingCourts, selectedCourtId, onSelectPending]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedCourtId) return;
    const target = pendingCourts.find((c) => c.id === selectedCourtId);
    if (target) {
      map.setView([target.lat, target.lng], Math.max(map.getZoom(), 15), {
        animate: true,
      });
    }
  }, [selectedCourtId, pendingCourts]);

  return (
    <div className="relative h-56 w-full overflow-hidden rounded-2xl border border-outline-soft bg-surface shadow-soft">
      <div ref={containerRef} className="h-full w-full z-0" />

      {/* Leyenda mínima superior izquierda */}
      <div className="pointer-events-none absolute left-2.5 top-2.5 z-[400] inline-flex items-center gap-3 rounded-full border border-outline-soft bg-surface/95 px-3 py-1 shadow-soft backdrop-blur">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink">
          <span className="h-2.5 w-2.5 rounded-full bg-orange-basket" />
          Pendiente
        </span>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-soccer" />
          Aprobada
        </span>
      </div>
    </div>
  );
}

export function AdminPinPickerMap({
  resetKey,
  lat,
  lng,
  sport = 'futbol',
  onChange,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 16,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer(TILE_URL, {
      attribution: TILE_ATTR,
      maxZoom: 19,
    }).addTo(map);

    map.on('moveend', () => {
      const center = map.getCenter();
      onChangeRef.current?.({
        lat: Number(center.lat.toFixed(6)),
        lng: Number(center.lng.toFixed(6)),
      });
    });

    mapRef.current = map;
    const timer = setTimeout(() => map.invalidateSize(), 120);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  const pinBg =
    sport === 'ambos'
      ? 'bg-ink text-white'
      : sport === 'basket'
      ? 'bg-orange-basket text-ink'
      : 'bg-emerald-soccer text-ink';

  return (
    <div className="space-y-1.5">
      <div className="relative h-36 w-full overflow-hidden rounded-card border border-outline-soft bg-surface-container">
        <div ref={containerRef} className="h-full w-full z-0" />
        {/* Pin fijo al centro mientras arrastras el mapa */}
        <div className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center">
          <div
            className={`-translate-y-2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white shadow-float ${pinBg}`}
          >
            <span className="material-symbols-outlined filled text-[20px]">
              location_on
            </span>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-ink-muted">
        <span>Arrastra el mapa para corregir el pin exacto</span>
        <span className="font-mono text-[10px] font-bold">
          {Number(lat).toFixed(4)}, {Number(lng).toFixed(4)}
        </span>
      </div>
    </div>
  );
}