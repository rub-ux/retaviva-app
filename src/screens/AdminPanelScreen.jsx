import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getDistanceMeters } from '../utils/geo.js';

const DUPLICATE_RADIUS_METERS = 150;

const REJECT_REASONS = [
  'Duplicada',
  'No existe / cerrada',
  'Ubicación incorrecta',
  'Datos falsos o inapropiados',
];

const COURT_ATTRIBUTE_OPTIONS = [
  'Iluminación',
  'Techada',
  'Gratis',
  'Porterías',
  'Tableros',
  'Baños',
  'Estacionamiento',
  'Pasto sintético',
];

const ROLE_LABELS = {
  owner: 'Dueño',
  admin: 'Admin',
  user: 'Usuario',
};

function getSportMeta(sport) {
  if (sport === 'basket') {
    return {
      label: 'Basket',
      icon: 'sports_basketball',
      tone: 'bg-orange-tint text-orange-deep',
    };
  }
  if (sport === 'ambos') {
    return {
      label: 'Fútbol y Basket',
      icon: 'stadium',
      tone: 'bg-surface-container text-ink',
    };
  }
  return {
    label: 'Fútbol',
    icon: 'sports_soccer',
    tone: 'bg-emerald-tint text-emerald-deep',
  };
}

function createPendingPinIcon(isSelected) {
  const size = isSelected ? 36 : 30;
  const ring = isSelected
    ? `<span style="position:absolute;inset:-6px;border-radius:9999px;background:rgba(249,115,22,0.28);animation:ping 1.5s cubic-bezier(0,0,0.2,1) infinite;"></span>`
    : '';
  const bg = isSelected ? '#F97316' : '#FFEDE6';
  const border = isSelected ? '#FFFFFF' : '#F97316';
  const fg = isSelected ? '#0F172A' : '#341100';

  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
        ${ring}
        <div style="position:relative;width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2.5px solid ${border};box-shadow:0 6px 16px rgba(15,23,42,0.24);display:flex;align-items:center;justify-content:center;color:${fg};">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"></circle>
            <polyline points="12 7 12 12 15.5 14"></polyline>
          </svg>
        </div>
      </div>
    `,
  });
}

/* Mapa real de verificación para la pestaña "En revisión" */
function AdminReviewMap({
  approvedCourts,
  pendingCourts,
  selectedPendingId,
  onSelectPending,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const didFitRef = useRef(false);
  const onSelectRef = useRef(onSelectPending);
  onSelectRef.current = onSelectPending;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const first = pendingCourts[0] || approvedCourts[0] || {
      lat: 19.2826,
      lng: -98.4368,
    };

    const map = L.map(containerRef.current, {
      center: [first.lat, first.lng],
      zoom: 15,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
      referrerPolicy: 'strict-origin-when-cross-origin',
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = setTimeout(() => map.invalidateSize(), 160);
    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      didFitRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    const boundsPoints = [];

    approvedCourts.forEach((court) => {
      if (typeof court.lat !== 'number' || typeof court.lng !== 'number') return;
      L.marker([court.lat, court.lng], {
        icon: L.divIcon({
          className: '',
          iconSize: [16, 16],
          iconAnchor: [8, 8],
          html: '<div style="width:16px;height:16px;border-radius:9999px;background:#10B981;border:2.5px solid #FFFFFF;box-shadow:0 2px 6px rgba(15,23,42,.28);"></div>',
        }),
        zIndexOffset: 100,
      })
        .bindTooltip(`${court.name} • Aprobada`, {
          direction: 'top',
          offset: [0, -8],
        })
        .addTo(layer);
      boundsPoints.push([court.lat, court.lng]);
    });

    pendingCourts.forEach((court) => {
      if (typeof court.lat !== 'number' || typeof court.lng !== 'number') return;
      const isSelected = court.id === selectedPendingId;
      const marker = L.marker([court.lat, court.lng], {
        icon: createPendingPinIcon(isSelected),
        zIndexOffset: isSelected ? 600 : 400,
      })
        .bindTooltip(`Pendiente: ${court.name}`, {
          direction: 'top',
          offset: [0, -14],
        })
        .on('click', () => onSelectRef.current(court.id))
        .addTo(layer);

      if (isSelected) {
        marker.setZIndexOffset(700);
      }
      boundsPoints.push([court.lat, court.lng]);
    });

    if (!didFitRef.current && boundsPoints.length > 0) {
      map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 16 });
      didFitRef.current = true;
    }
  }, [approvedCourts, pendingCourts, selectedPendingId]);

  return <div ref={containerRef} className="relative z-0 h-full w-full" />;
}

/* Mini-mapa interactivo con pin central fijo para corregir coordenadas */
function AdminEditPinMap({ lat, lng, onChangeCoords }) {
  const containerRef = useRef(null);
  const onChangeRef = useRef(onChangeCoords);
  onChangeRef.current = onChangeCoords;

  useEffect(() => {
    if (!containerRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 17,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
      referrerPolicy: 'strict-origin-when-cross-origin',
    }).addTo(map);

    map.on('moveend', () => {
      const center = map.getCenter();
      onChangeRef.current(
        Number(center.lat.toFixed(6)),
        Number(center.lng.toFixed(6))
      );
    });

    const timer = setTimeout(() => map.invalidateSize(), 180);
    return () => {
      clearTimeout(timer);
      map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative h-36 w-full overflow-hidden rounded-card border border-outline-soft bg-surface-container">
      <div ref={containerRef} className="relative z-0 h-full w-full" />
      <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
        <div className="-mt-4 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-emerald-soccer text-ink shadow-float">
          <span className="material-symbols-outlined filled text-[20px]">
            location_on
          </span>
        </div>
      </div>
    </div>
  );
}

export default function AdminPanelScreen({
  currentUser,
  courts = [],
  managedUsers = [],
  reports = [],
  auditLogs = [],
  onClose,
  onApproveCourt,
  onRejectCourt,
  onUpdateCourt,
  onDeleteCourt,
  onResolveCourtReports,
  onChangeUserRole,
  onToggleSuspendUser,
}) {
  const isOwner = currentUser?.role === 'owner';

  const [tab, setTab] = useState('revision');
  const [courtSearch, setCourtSearch] = useState('');
  const [courtFilter, setCourtFilter] = useState('todas');
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState('todos');
  const [openMenuCourtId, setOpenMenuCourtId] = useState(null);

  const handleById = useMemo(() => {
    const map = new Map();
    managedUsers.forEach((u) => {
      if (u?.id && u?.handle) map.set(u.id, u.handle);
    });
    return map;
  }, [managedUsers]);

  function getProposerHandle(court) {
    if (!court.proposedBy) return '@comunidad';
    if (String(court.proposedBy).startsWith('@')) return court.proposedBy;
    return handleById.get(court.proposedBy) || '@comunidad';
  }

  const pendingCourts = useMemo(
    () =>
      courts.filter(
        (c) =>
          c.reviewStatus === 'pending' ||
          (!c.verified && c.reviewStatus !== 'rejected')
      ),
    [courts]
  );

  const approvedCourts = useMemo(
    () => courts.filter((c) => c.verified && c.reviewStatus !== 'rejected'),
    [courts]
  );

  const [selectedPendingId, setSelectedPendingId] = useState(
    pendingCourts[0]?.id || null
  );

  useEffect(() => {
    if (
      pendingCourts.length > 0 &&
      !pendingCourts.some((c) => c.id === selectedPendingId)
    ) {
      setSelectedPendingId(pendingCourts[0].id);
    }
    if (pendingCourts.length === 0) {
      setSelectedPendingId(null);
    }
  }, [pendingCourts, selectedPendingId]);

  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState(REJECT_REASONS[0]);
  const [rejectNote, setRejectNote] = useState('');

  const [editingCourt, setEditingCourt] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  function openEditSheet(court) {
    setOpenMenuCourtId(null);
    setConfirmDeleteId(null);
    setEditingCourt(court);
    setEditDraft({
      name: court.name,
      neighborhood: court.neighborhood || '',
      sport: court.sport || 'futbol',
      attributes: [...(court.attributes || [])],
      lat: court.lat,
      lng: court.lng,
    });
  }

  function closeEditSheet() {
    setEditingCourt(null);
    setEditDraft(null);
    setConfirmDeleteId(null);
  }

  function handleToggleEditAttr(attr) {
    setEditDraft((prev) => {
      if (!prev) return prev;
      const exists = prev.attributes.includes(attr);
      return {
        ...prev,
        attributes: exists
          ? prev.attributes.filter((a) => a !== attr)
          : [...prev.attributes, attr],
      };
    });
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingCourt || !editDraft) return;
    const cleanName = editDraft.name.trim();
    if (!cleanName) return;

    await onUpdateCourt(editingCourt.id, {
      name: cleanName,
      neighborhood: editDraft.neighborhood.trim() || 'Sin colonia',
      sport: editDraft.sport,
      attributes: editDraft.attributes,
      lat: editDraft.lat,
      lng: editDraft.lng,
    });
    closeEditSheet();
  }

  function handleSelectPendingPin(courtId) {
    setSelectedPendingId(courtId);
    const cardEl = document.getElementById(`admin-proposal-${courtId}`);
    if (cardEl) {
      cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function findClosestApproved(pendingCourt) {
    let best = null;
    approvedCourts.forEach((approved) => {
      if (approved.id === pendingCourt.id) return;
      const distance = getDistanceMeters(
        pendingCourt.lat,
        pendingCourt.lng,
        approved.lat,
        approved.lng
      );
      if (distance <= DUPLICATE_RADIUS_METERS && (!best || distance < best.distance)) {
        best = { name: approved.name, distance };
      }
    });
    return best;
  }

  function getOpenReportsForCourt(courtId) {
    return reports.filter((r) => r.courtId === courtId && !r.resolved);
  }

  const filteredCourts = courts.filter((court) => {
    const q = courtSearch.trim().toLowerCase();
    const matchesText =
      !q ||
      court.name.toLowerCase().includes(q) ||
      (court.neighborhood || '').toLowerCase().includes(q);
    if (!matchesText) return false;

    if (courtFilter === 'verificadas') {
      return court.verified && court.reviewStatus !== 'rejected';
    }
    if (courtFilter === 'revision') {
      return (
        court.reviewStatus === 'pending' ||
        (!court.verified && court.reviewStatus !== 'rejected')
      );
    }
    if (courtFilter === 'rechazadas') {
      return court.reviewStatus === 'rejected';
    }
    if (courtFilter === 'reportes') {
      return getOpenReportsForCourt(court.id).length > 0;
    }
    return true;
  });

  const userCounts = useMemo(() => {
    const total = managedUsers.length;
    const admins = managedUsers.filter(
      (u) => u.role === 'admin' && !u.isSuspended
    ).length;
    const suspended = managedUsers.filter((u) => u.isSuspended).length;
    return { total, admins, suspended };
  }, [managedUsers]);

  const filteredUsers = managedUsers.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    const matchesText =
      !q ||
      u.name.toLowerCase().includes(q) ||
      u.handle.toLowerCase().includes(q);
    if (!matchesText) return false;

    if (userFilter === 'owner') return u.role === 'owner';
    if (userFilter === 'admins') return u.role === 'admin';
    if (userFilter === 'usuarios') return u.role === 'user' && !u.isSuspended;
    if (userFilter === 'suspendidos') return u.isSuspended;
    return true;
  });

  async function handleConfirmReject(e) {
    e.preventDefault();
    if (!rejectTarget) return;
    await onRejectCourt(rejectTarget.id, rejectReason, rejectNote.trim());
    setRejectTarget(null);
    setRejectReason(REJECT_REASONS[0]);
    setRejectNote('');
  }

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-surface-subtle">
      {/* Cabecera fija */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-outline-soft bg-surface px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Regresar"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink transition hover:bg-surface-container active:scale-95"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <h1 className="truncate font-display text-base font-bold text-ink">
            Panel de Administración
          </h1>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-soft ${
            isOwner
              ? 'bg-ink text-emerald-soccer'
              : 'bg-orange-tint text-orange-deep'
          }`}
        >
          <span className="material-symbols-outlined filled text-[14px]">
            shield
          </span>
          {ROLE_LABELS[currentUser?.role] || 'Admin'}
        </span>
      </header>

      {/* Selector de 3 pestañas */}
      <div className="shrink-0 px-4 pb-2 pt-3">
        <div
          role="tablist"
          aria-label="Secciones de administración"
          className="grid grid-cols-3 rounded-full border border-outline-soft bg-surface-container p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'revision'}
            onClick={() => setTab('revision')}
            className={`inline-flex items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-bold transition ${
              tab === 'revision'
                ? 'bg-surface text-ink shadow-soft'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <span>En revisión</span>
            {pendingCourts.length > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-orange-basket px-1 font-mono text-[10px] font-bold text-ink">
                {pendingCourts.length}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'canchas'}
            onClick={() => setTab('canchas')}
            className={`inline-flex items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-bold transition ${
              tab === 'canchas'
                ? 'bg-surface text-ink shadow-soft'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Canchas
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'usuarios'}
            onClick={() => setTab('usuarios')}
            className={`inline-flex items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-bold transition ${
              tab === 'usuarios'
                ? 'bg-surface text-ink shadow-soft'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <span className="material-symbols-outlined text-[13px]">lock</span>
            <span>Usuarios</span>
          </button>
        </div>
      </div>

      {/* Contenido desplazable por pestaña */}
      <main className="flex-1 space-y-4 overflow-y-auto px-4 pb-8 pt-2">
        {/* PESTAÑA 1: EN REVISIÓN */}
        {tab === 'revision' && (
          <>
            <section
              aria-label="Mapa de verificación de canchas"
              className="relative h-60 w-full overflow-hidden rounded-[20px] border border-outline-soft bg-surface shadow-soft"
            >
              <AdminReviewMap
                approvedCourts={approvedCourts}
                pendingCourts={pendingCourts}
                selectedPendingId={selectedPendingId}
                onSelectPending={handleSelectPendingPin}
              />

              <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 inline-flex items-center gap-3 rounded-full border border-outline-soft bg-surface/95 px-3 py-1 shadow-soft backdrop-blur">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ink">
                  <span className="h-2.5 w-2.5 rounded-full bg-orange-basket" />
                  Pendiente
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ink">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-soccer" />
                  Aprobada
                </span>
              </div>
            </section>

            <section className="space-y-3" aria-label="Propuestas pendientes">
              {pendingCourts.length === 0 ? (
                <div className="rounded-card border border-dashed border-slate-300 bg-surface p-6 text-center">
                  <span className="material-symbols-outlined filled text-3xl text-emerald-soccer">
                    check_circle
                  </span>
                  <p className="mt-2 font-display text-sm font-bold text-ink">
                    ¡Todo al día!
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    No quedan canchas pendientes de revisión por ahora.
                  </p>
                </div>
              ) : (
                pendingCourts.map((court) => {
                  const isSelected = court.id === selectedPendingId;
                  const meta = getSportMeta(court.sport);
                  const duplicate = findClosestApproved(court);

                  return (
                    <article
                      key={court.id}
                      id={`admin-proposal-${court.id}`}
                      onClick={() => setSelectedPendingId(court.id)}
                      className={`space-y-3 rounded-card bg-surface p-3.5 shadow-soft transition ${
                        isSelected
                          ? 'border-2 border-orange-basket'
                          : 'border border-outline-soft'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.tone}`}
                          >
                            <span className="material-symbols-outlined text-[21px]">
                              {meta.icon}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <h2 className="truncate font-display text-sm font-bold text-ink">
                              {court.name}
                            </h2>
                            <p className="truncate text-[11px] font-medium text-ink-muted">
                              {court.neighborhood || 'Sin colonia'} •{' '}
                              {court.distance || 'En tu zona'}
                            </p>
                          </div>
                        </div>

                        <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-900 ring-1 ring-amber-200">
                          En revisión
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-[11px] text-ink-muted">
                          Propuesta por{' '}
                          <span className="font-mono font-bold text-ink">
                            {getProposerHandle(court)}
                          </span>{' '}
                          • {court.createdAt || 'reciente'}
                        </p>

                        {court.attributes?.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {court.attributes.map((attr) => (
                              <span
                                key={attr}
                                className="rounded-full bg-surface-container px-2 py-0.5 text-[10px] font-semibold text-ink"
                              >
                                {attr}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {duplicate && (
                        <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900 ring-1 ring-amber-200">
                          <span className="material-symbols-outlined shrink-0 text-[17px] text-amber-700">
                            warning
                          </span>
                          <span>
                            Posible duplicado: &quot;{duplicate.name}&quot; está a{' '}
                            <span className="font-mono font-bold">
                              {duplicate.distance} m
                            </span>
                          </span>
                        </div>
                      )}

                      <div
                        className="grid grid-cols-3 gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onApproveCourt(court.id)}
                          className="inline-flex items-center justify-center gap-1 rounded-full bg-emerald-soccer py-2 text-[11px] font-extrabold text-ink shadow-soft transition active:scale-95"
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            check
                          </span>
                          Aprobar
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditSheet(court)}
                          className="inline-flex items-center justify-center gap-1 rounded-full border border-outline-soft bg-surface py-2 text-[11px] font-bold text-ink transition hover:bg-surface-container active:scale-95"
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            edit_location_alt
                          </span>
                          Editar / Pin
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setRejectTarget(court);
                            setRejectReason(
                              duplicate ? 'Duplicada' : REJECT_REASONS[0]
                            );
                            setRejectNote(
                              duplicate
                                ? `Ya existe "${duplicate.name}" a ${duplicate.distance} m.`
                                : ''
                            );
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-full border border-red-200 bg-surface py-2 text-[11px] font-bold text-red-700 transition hover:bg-red-50 active:scale-95"
                        >
                          <span className="material-symbols-outlined text-[15px]">
                            close
                          </span>
                          Rechazar
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </section>
          </>
        )}

        {/* PESTAÑA 2: CANCHAS */}
        {tab === 'canchas' && (
          <>
            <div className="flex items-center gap-2 rounded-full border border-outline-soft bg-surface px-4 py-2.5 shadow-soft focus-within:border-ink">
              <span className="material-symbols-outlined text-[20px] text-ink-muted">
                search
              </span>
              <input
                type="search"
                value={courtSearch}
                onChange={(e) => setCourtSearch(e.target.value)}
                placeholder="Buscar cancha por nombre o colonia"
                className="w-full bg-transparent text-sm font-medium text-ink outline-none placeholder:text-ink-muted"
              />
              {courtSearch && (
                <button
                  type="button"
                  onClick={() => setCourtSearch('')}
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-container text-ink-muted"
                >
                  <span className="material-symbols-outlined text-[15px]">
                    close
                  </span>
                </button>
              )}
            </div>

            <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
              {[
                { id: 'todas', label: 'Todas' },
                { id: 'verificadas', label: 'Verificadas' },
                { id: 'revision', label: 'En revisión' },
                { id: 'rechazadas', label: 'Rechazadas' },
                { id: 'reportes', label: 'Con reportes' },
              ].map((chip) => {
                const active = courtFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setCourtFilter(chip.id)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? 'bg-ink text-white'
                        : 'border border-outline-soft bg-surface text-ink hover:bg-surface-container'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            <section className="space-y-2.5" aria-label="Lista de canchas">
              {filteredCourts.length === 0 ? (
                <p className="rounded-card border border-dashed border-slate-300 bg-surface p-5 text-center text-xs font-medium text-ink-muted">
                  No hay canchas que coincidan con este filtro.
                </p>
              ) : (
                filteredCourts.map((court) => {
                  const meta = getSportMeta(court.sport);
                  const openReports = getOpenReportsForCourt(court.id);
                  const isRejected = court.reviewStatus === 'rejected';
                  const isVerified = court.verified && !isRejected;
                  const menuOpen = openMenuCourtId === court.id;
                  const rejectReasonText = court.rejectReason || court.rejectionReason;
                  const rejectNoteText = court.rejectNote || court.rejectionNote;

                  return (
                    <article
                      key={court.id}
                      className="relative space-y-2.5 rounded-card border border-outline-soft bg-surface p-3.5 shadow-soft"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.tone}`}
                          >
                            <span className="material-symbols-outlined text-[19px]">
                              {meta.icon}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <h2 className="truncate font-display text-sm font-bold text-ink">
                              {court.name}
                            </h2>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] text-ink-muted">
                                {meta.label}
                              </span>
                              {isRejected ? (
                                <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
                                  Rechazada
                                </span>
                              ) : isVerified ? (
                                <span className="rounded-full bg-emerald-tint px-2 py-0.5 text-[10px] font-bold text-emerald-deep">
                                  Verificada
                                </span>
                              ) : (
                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900 ring-1 ring-amber-200">
                                  En revisión
                                </span>
                              )}

                              {openReports.length > 0 ? (
                                <span className="rounded-full bg-red-50 px-2 py-0.5 font-mono text-[10px] font-bold text-red-700">
                                  {openReports.length}{' '}
                                  {openReports.length === 1
                                    ? 'reporte'
                                    : 'reportes'}
                                </span>
                              ) : (
                                <span className="font-mono text-[10px] font-semibold text-ink-muted">
                                  0 reportes
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditSheet(court)}
                            className="rounded-full border border-outline-soft bg-surface px-3 py-1 text-[11px] font-bold text-ink transition hover:bg-surface-container active:scale-95"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenuCourtId(menuOpen ? null : court.id)
                            }
                            aria-label="Más opciones"
                            className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:bg-surface-container hover:text-ink"
                          >
                            <span className="material-symbols-outlined text-[19px]">
                              more_vert
                            </span>
                          </button>
                        </div>
                      </div>

                      {openReports.length > 0 && (
                        <div className="space-y-1.5 rounded-xl bg-red-50 p-2.5 text-[11px] text-red-900">
                          {openReports.map((rep) => (
                            <p key={rep.id} className="leading-snug">
                              <span className="font-bold">{rep.reason}</span>
                              {rep.details ? ` — ${rep.details}` : ''} (
                              <span className="font-mono">{rep.reportedBy}</span>)
                            </p>
                          ))}
                          <button
                            type="button"
                            onClick={() => onResolveCourtReports(court.id)}
                            className="mt-1 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-red-800 shadow-sm ring-1 ring-red-200 transition active:scale-95"
                          >
                            <span className="material-symbols-outlined text-[13px]">
                              done_all
                            </span>
                            Marcar reportes resueltos
                          </button>
                        </div>
                      )}

                      {isRejected && rejectReasonText && (
                        <p className="rounded-xl bg-surface-container px-2.5 py-1.5 text-[11px] text-ink-muted">
                          Motivo: <strong className="text-ink">{rejectReasonText}</strong>
                          {rejectNoteText ? ` — ${rejectNoteText}` : ''}
                        </p>
                      )}

                      {menuOpen && (
                        <div className="flex flex-wrap gap-1.5 border-t border-outline-soft pt-2">
                          {!isVerified && (
                            <button
                              type="button"
                              onClick={() => {
                                onApproveCourt(court.id);
                                setOpenMenuCourtId(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-soccer px-3 py-1 text-[11px] font-bold text-ink"
                            >
                              <span className="material-symbols-outlined text-[14px]">
                                verified
                              </span>
                              {isRejected ? 'Re-aprobar' : 'Aprobar'}
                            </button>
                          )}
                          {openReports.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                onResolveCourtReports(court.id);
                                setOpenMenuCourtId(null);
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-outline-soft bg-surface-container px-3 py-1 text-[11px] font-bold text-ink"
                            >
                              Resolver reportes
                            </button>
                          )}
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => {
                                openEditSheet(court);
                                setConfirmDeleteId(court.id);
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-[11px] font-bold text-red-700"
                            >
                              <span className="material-symbols-outlined text-[14px]">
                                delete
                              </span>
                              Eliminar
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </section>
          </>
        )}

        {/* PESTAÑA 3: USUARIOS (EXCLUSIVO DUEÑO) */}
        {tab === 'usuarios' &&
          (!isOwner ? (
            <div className="rounded-card border border-dashed border-slate-300 bg-surface p-6 text-center shadow-soft">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ink text-emerald-soccer">
                <span className="material-symbols-outlined text-[24px]">
                  lock
                </span>
              </div>
              <h2 className="mt-3 font-display text-base font-bold text-ink">
                Acceso exclusivo del Dueño
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                Como <strong>Admin</strong> puedes aprobar, editar y revisar
                canchas y reportes. Solo el <strong>Dueño</strong> puede cambiar
                roles o suspender usuarios.
              </p>
            </div>
          ) : (
            <>
              <section
                className="grid grid-cols-3 gap-2"
                aria-label="Resumen de usuarios"
              >
                <div className="flex flex-col items-center rounded-card border border-outline-soft bg-surface p-3 shadow-soft">
                  <span className="font-mono text-lg font-bold text-ink">
                    {userCounts.total}
                  </span>
                  <span className="text-[11px] font-medium text-ink-muted">
                    Usuarios
                  </span>
                </div>
                <div className="flex flex-col items-center rounded-card border border-outline-soft bg-surface p-3 shadow-soft">
                  <span className="font-mono text-lg font-bold text-orange-deep">
                    {userCounts.admins}
                  </span>
                  <span className="text-[11px] font-medium text-ink-muted">
                    Admins
                  </span>
                </div>
                <div className="flex flex-col items-center rounded-card border border-outline-soft bg-surface p-3 shadow-soft">
                  <span className="font-mono text-lg font-bold text-red-700">
                    {userCounts.suspended}
                  </span>
                  <span className="text-[11px] font-medium text-ink-muted">
                    Suspendidos
                  </span>
                </div>
              </section>

              <div className="flex items-center gap-2 rounded-full border border-outline-soft bg-surface px-4 py-2.5 shadow-soft focus-within:border-ink">
                <span className="material-symbols-outlined text-[20px] text-ink-muted">
                  search
                </span>
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Buscar por nombre o @usuario"
                  className="w-full bg-transparent text-sm font-medium text-ink outline-none placeholder:text-ink-muted"
                />
              </div>

              <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
                {[
                  { id: 'todos', label: 'Todos' },
                  { id: 'owner', label: 'Dueño' },
                  { id: 'admins', label: 'Admins' },
                  { id: 'usuarios', label: 'Usuarios' },
                  { id: 'suspendidos', label: 'Suspendidos' },
                ].map((chip) => {
                  const active = userFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setUserFilter(chip.id)}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                        active
                          ? 'bg-ink text-white'
                          : 'border border-outline-soft bg-surface text-ink hover:bg-surface-container'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              <section className="space-y-2.5" aria-label="Lista de usuarios">
                {filteredUsers.map((user) => {
                  const isProtectedOwner = user.role === 'owner';

                  return (
                    <article
                      key={user.id}
                      className={`space-y-2.5 rounded-card border border-outline-soft p-3.5 shadow-soft ${
                        user.isSuspended
                          ? 'bg-surface-subtle opacity-85'
                          : 'bg-surface'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-sm font-extrabold ${
                              isProtectedOwner
                                ? 'bg-ink text-white'
                                : user.role === 'admin'
                                ? 'border border-outline-soft bg-orange-tint text-orange-deep'
                                : 'border border-outline-soft bg-surface-container text-ink'
                            }`}
                          >
                            {user.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-1.5">
                              <h2 className="truncate font-display text-sm font-bold text-ink">
                                {user.name}
                              </h2>
                              <span className="font-mono text-[11px] font-bold text-ink-muted">
                                {user.handle}
                              </span>
                            </div>
                            <p className="text-[11px] text-ink-muted">
                              <span className="font-mono font-bold text-ink">
                                {user.verifiedCheckIns}
                              </span>{' '}
                              check-ins
                            </p>
                          </div>
                        </div>

                        {isProtectedOwner ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-[10px] font-bold text-white">
                            <span className="material-symbols-outlined text-[12px] text-emerald-soccer">
                              lock
                            </span>
                            Dueño
                          </span>
                        ) : user.isSuspended ? (
                          <span className="shrink-0 rounded-full bg-red-50 px-2.5 py-0.5 text-[10px] font-bold text-red-700">
                            Suspendido
                          </span>
                        ) : user.role === 'admin' ? (
                          <span className="shrink-0 rounded-full bg-orange-tint px-2.5 py-0.5 text-[10px] font-bold text-orange-deep">
                            Admin
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-full bg-surface-container px-2.5 py-0.5 text-[10px] font-bold text-ink-muted">
                            Usuario
                          </span>
                        )}
                      </div>

                      {isProtectedOwner ? (
                        <p className="text-[11px] font-medium text-ink-muted">
                          Cuenta principal protegida
                        </p>
                      ) : user.isSuspended ? (
                        <div className="flex justify-end border-t border-outline-soft pt-2">
                          <button
                            type="button"
                            onClick={() => onToggleSuspendUser(user.id)}
                            className="rounded-full bg-emerald-tint px-3.5 py-1.5 text-[11px] font-bold text-emerald-deep transition active:scale-95"
                          >
                            Reactivar
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 border-t border-outline-soft pt-2">
                          <select
                            aria-label={`Cambiar rol de ${user.name}`}
                            value={user.role}
                            onChange={(e) =>
                              onChangeUserRole(user.id, e.target.value)
                            }
                            className="rounded-full border border-outline-soft bg-surface-subtle px-3 py-1.5 text-[11px] font-bold text-ink outline-none focus:border-ink"
                          >
                            <option value="user">Usuario</option>
                            <option value="admin">Admin</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => onToggleSuspendUser(user.id)}
                            className="rounded-full border border-red-200 bg-surface px-3 py-1.5 text-[11px] font-bold text-red-700 transition hover:bg-red-50 active:scale-95"
                          >
                            Suspender
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>

              <section
                aria-labelledby="heading-auditoria"
                className="space-y-2.5 rounded-card border border-outline-soft bg-surface p-3.5 shadow-soft"
              >
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[18px] text-ink-muted">
                    history
                  </span>
                  <h2
                    id="heading-auditoria"
                    className="font-display text-sm font-bold text-ink"
                  >
                    Actividad reciente (Auditoría)
                  </h2>
                </div>

                {auditLogs.length === 0 ? (
                  <p className="text-[11px] text-ink-muted">
                    Aún no hay movimientos registrados.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {auditLogs.slice(0, 10).map((entry) => (
                      <li
                        key={entry.id}
                        className="text-[11px] leading-snug text-ink-muted"
                      >
                        <span className="font-mono font-bold text-ink">
                          {entry.actor}
                        </span>{' '}
                        {entry.action} • {entry.when}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ))}
      </main>

      {/* BOTTOM SHEET: EDITAR CANCHA + CORREGIR PIN */}
      {editingCourt && editDraft && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-sheet-title"
          onClick={closeEditSheet}
          className="absolute inset-0 z-[60] flex flex-col justify-end bg-ink/45 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90%] space-y-3.5 overflow-y-auto rounded-t-[20px] border-t border-outline-soft bg-surface px-4 pb-6 pt-3 shadow-2xl"
          >
            <div className="flex justify-center" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-outline-soft" />
            </div>

            <div className="flex items-center justify-between">
              <h2
                id="edit-sheet-title"
                className="font-display text-base font-bold text-ink"
              >
                Editar cancha
              </h2>
              <button
                type="button"
                onClick={closeEditSheet}
                aria-label="Cerrar editor"
                className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-container hover:text-ink"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <div className="space-y-1">
              <AdminEditPinMap
                key={editingCourt.id}
                lat={editDraft.lat}
                lng={editDraft.lng}
                onChangeCoords={(lat, lng) =>
                  setEditDraft((prev) => (prev ? { ...prev, lat, lng } : prev))
                }
              />
              <div className="flex items-center justify-between text-[11px] text-ink-muted">
                <span>Arrastra el mapa para corregir el pin exacto</span>
                <span className="font-mono font-bold">
                  {editDraft.lat.toFixed(4)}, {editDraft.lng.toFixed(4)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="edit-court-name"
                  className="block text-[11px] font-bold text-ink"
                >
                  Nombre
                </label>
                <input
                  id="edit-court-name"
                  type="text"
                  required
                  value={editDraft.name}
                  onChange={(e) =>
                    setEditDraft((prev) =>
                      prev ? { ...prev, name: e.target.value } : prev
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-outline-soft bg-surface-subtle px-3 py-2 text-xs font-medium text-ink outline-none focus:border-ink"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-court-colonia"
                  className="block text-[11px] font-bold text-ink"
                >
                  Colonia
                </label>
                <input
                  id="edit-court-colonia"
                  type="text"
                  value={editDraft.neighborhood}
                  onChange={(e) =>
                    setEditDraft((prev) =>
                      prev ? { ...prev, neighborhood: e.target.value } : prev
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-outline-soft bg-surface-subtle px-3 py-2 text-xs font-medium text-ink outline-none focus:border-ink"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold text-ink">
                Deporte
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'futbol', label: 'Fútbol' },
                  { id: 'basket', label: 'Basket' },
                  { id: 'ambos', label: 'Ambos' },
                ].map((opt) => {
                  const active = editDraft.sport === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setEditDraft((prev) =>
                          prev ? { ...prev, sport: opt.id } : prev
                        )
                      }
                      className={`rounded-full py-1.5 text-[11px] font-bold transition ${
                        active
                          ? 'bg-emerald-soccer text-ink'
                          : 'border border-outline-soft bg-surface text-ink hover:bg-surface-container'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-bold text-ink">
                Atributos
              </span>
              <div className="flex flex-wrap gap-1.5">
                {COURT_ATTRIBUTE_OPTIONS.map((attr) => {
                  const active = editDraft.attributes.includes(attr);
                  return (
                    <button
                      key={attr}
                      type="button"
                      onClick={() => handleToggleEditAttr(attr)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                        active
                          ? 'bg-ink text-white'
                          : 'border border-outline-soft bg-surface text-ink hover:bg-surface-container'
                      }`}
                    >
                      {attr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="submit"
                className="w-full rounded-full bg-emerald-soccer py-3 text-sm font-extrabold text-ink shadow-soft transition active:scale-[0.98]"
              >
                Guardar cambios
              </button>

              {isOwner ? (
                confirmDeleteId === editingCourt.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteCourt(editingCourt.id);
                        closeEditSheet();
                      }}
                      className="flex-1 rounded-full bg-red-600 py-2 text-xs font-bold text-white transition active:scale-95"
                    >
                      Confirmar eliminación
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-full border border-outline-soft px-3.5 py-2 text-xs font-bold text-ink-muted"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(editingCourt.id)}
                    className="flex w-full items-center justify-center gap-1 rounded-full py-2 text-xs font-bold text-red-700 transition hover:bg-red-50"
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      delete
                    </span>
                    Eliminar cancha
                  </button>
                )
              ) : (
                <div className="flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-semibold text-ink-muted">
                  <span className="material-symbols-outlined text-[14px]">
                    lock
                  </span>
                  Eliminar cancha (Solo Dueño)
                </div>
              )}
            </div>
          </form>
        </div>
      )}

      {/* MODAL: MOTIVO DE RECHAZO */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-modal-title"
          onClick={() => setRejectTarget(null)}
          className="absolute inset-0 z-[65] flex flex-col justify-end bg-ink/45 backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleConfirmReject}
            onClick={(e) => e.stopPropagation()}
            className="w-full space-y-4 rounded-t-[20px] border-t border-outline-soft bg-surface px-4 pb-7 pt-3 shadow-2xl"
          >
            <div className="flex justify-center" aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-outline-soft" />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <h2
                  id="reject-modal-title"
                  className="font-display text-base font-bold text-ink"
                >
                  Motivo de rechazo
                </h2>
                <p className="text-[11px] text-ink-muted">{rejectTarget.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                aria-label="Cerrar"
                className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-container"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {REJECT_REASONS.map((r) => {
                const active = rejectReason === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRejectReason(r)}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'bg-ink text-white'
                        : 'border border-outline-soft bg-surface text-ink hover:bg-surface-container'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>

            <div>
              <label
                htmlFor="reject-note-input"
                className="block text-[11px] font-bold text-ink-muted"
              >
                Nota opcional para el usuario
              </label>
              <input
                id="reject-note-input"
                type="text"
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                placeholder="Ej. Ya existe esta cancha registrada a 45 m"
                className="mt-1 w-full rounded-card border border-outline-soft bg-surface-subtle px-3.5 py-2.5 text-xs font-medium text-ink outline-none placeholder:text-ink-muted focus:border-ink"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-full bg-red-600 py-3 text-sm font-extrabold text-white shadow-soft transition active:scale-[0.98]"
            >
              Confirmar rechazo
            </button>
          </form>
        </div>
      )}
    </div>
  );
}