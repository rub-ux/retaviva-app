import { useState } from 'react';
import PlayerAvatar from '../components/PlayerAvatar.jsx';

const ROLE_LABELS = {
  owner: 'Dueño',
  admin: 'Admin',
  user: 'Usuario',
};

function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'RV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function PassportScreen({
  currentUser,
  courts,
  wantToPlayToday,
  friendsCount = 0,
  pendingRequestsCount = 0,
  pendingAdminCount = 0,
  onToggleWantToPlay,
  onTogglePrivacy,
  onOpenCourtDetail,
  onOpenFriends,
  onOpenAdmin = null,
  onOpenAvatarShop = null,
  onChangeDemoRole = null,
  onGoToMap,
  onSignOut = null,
  onDeleteAccount = null,
  onUpdateProfile = null,
}) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editInitials, setEditInitials] = useState('');
  const [initialsEdited, setInitialsEdited] = useState(false);
  const [editTeam, setEditTeam] = useState('');
  const [editPublicProfile, setEditPublicProfile] = useState(true);
  const [editError, setEditError] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const canAccessAdmin =
    currentUser.role === 'owner' || currentUser.role === 'admin';
  const discoveredCount = courts.filter((c) => c.discovered).length;
  const totalCourts = courts.length;
  const discoveryPercent =
    totalCourts > 0 ? Math.round((discoveredCount / totalCourts) * 100) : 0;
  const pointsBalance = Number(currentUser.pointsBalance ?? 0);

  const badges = [
    {
      id: 'b-1',
      label: 'Primer Check-in',
      hint: '1 asistencia verificada',
      icon: 'check_circle',
      unlocked: currentUser.verifiedCheckIns >= 1,
    },
    {
      id: 'b-2',
      label: 'Explorador Local',
      hint: 'Descubre 2 canchas',
      icon: 'explore',
      unlocked: discoveredCount >= 2,
    },
    {
      id: 'b-3',
      label: 'Racha de Barrio',
      hint: '15 check-ins verificados',
      icon: 'local_fire_department',
      unlocked: currentUser.verifiedCheckIns >= 15,
    },
    {
      id: 'b-4',
      label: 'Conquistador',
      hint: `Descubre ${totalCourts}/${totalCourts} canchas`,
      icon: 'emoji_events',
      unlocked: totalCourts > 0 && discoveredCount === totalCourts,
    },
  ];

  function openEditProfile() {
    const autoInitials = getInitials(currentUser.name || '');
    const storedInitials = (currentUser.initials || '').trim().toUpperCase();

    setEditName(currentUser.name || '');
    setEditInitials(storedInitials || autoInitials);
    setInitialsEdited(Boolean(storedInitials && storedInitials !== autoInitials));
    setEditTeam(
      currentUser.team && currentUser.team !== 'Sin equipo'
        ? currentUser.team
        : ''
    );
    setEditPublicProfile(Boolean(currentUser.publicProfileInRetas));
    setEditError('');
    setEditProfileOpen(true);
  }

  function closeEditProfile() {
    if (isSavingProfile) return;
    setEditProfileOpen(false);
    setEditError('');
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (!onUpdateProfile || isSavingProfile) return;

    const cleanName = editName.trim().slice(0, 80);
    if (cleanName.length < 2) {
      setEditError('Escribe un nombre o apodo visible (mínimo 2 letras).');
      return;
    }

    const cleanInitials =
      editInitials.replace(/\s+/g, '').toUpperCase().slice(0, 3) ||
      getInitials(cleanName);

    setEditError('');
    setIsSavingProfile(true);
    try {
      await onUpdateProfile({
        name: cleanName,
        initials: cleanInitials,
        team: editTeam.trim().slice(0, 60),
        publicProfileInRetas: editPublicProfile,
      });
      setEditProfileOpen(false);
    } catch (err) {
      console.error('Error guardando perfil:', err);
      setEditError(
        err?.message || 'No pudimos guardar tus cambios. Intenta de nuevo.'
      );
    } finally {
      setIsSavingProfile(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto bg-surface-subtle p-5 pb-24">
      {/* Cabecera de perfil */}
      <div className="flex items-center gap-3.5">
        {onOpenAvatarShop ? (
          <button
            type="button"
            onClick={onOpenAvatarShop}
            aria-label="Personalizar avatar y abrir tienda"
            className="relative h-16 w-16 shrink-0 rounded-full transition active:scale-95"
          >
            <PlayerAvatar
              config={currentUser.avatarConfig}
              size={64}
              className="rounded-full shadow-soft"
              label={`Avatar de ${currentUser.name}`}
            />
            <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-surface-subtle bg-emerald-soccer text-ink">
              <span className="material-symbols-outlined filled text-[14px]">
                verified
              </span>
            </span>
          </button>
        ) : (
          <div className="relative h-16 w-16 shrink-0 rounded-full">
            <PlayerAvatar
              config={currentUser.avatarConfig}
              size={64}
              className="rounded-full shadow-soft"
              label={`Avatar de ${currentUser.name}`}
            />
            <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-surface-subtle bg-emerald-soccer text-ink">
              <span className="material-symbols-outlined filled text-[14px]">
                verified
              </span>
            </span>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h1 className="truncate font-display text-2xl font-extrabold text-ink">
              {currentUser.name}
            </h1>
            {canAccessAdmin && (
              <span
                className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  currentUser.role === 'owner'
                    ? 'bg-ink text-emerald-soccer'
                    : 'bg-orange-tint text-orange-deep'
                }`}
              >
                <span className="material-symbols-outlined filled text-[11px]">
                  shield
                </span>
                {ROLE_LABELS[currentUser.role]}
              </span>
            )}
          </div>
          <p className="flex flex-wrap items-center gap-x-1.5 text-xs font-semibold text-ink-muted">
            <span className="font-mono text-[11px] font-bold text-ink">
              {currentUser.handle}
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-0.5">
              <span className="material-symbols-outlined text-[15px] text-emerald-soccer">
                shield
              </span>
              {currentUser.team || 'Sin equipo'}
            </span>
          </p>
        </div>

        {onUpdateProfile && (
          <button
            type="button"
            onClick={openEditProfile}
            aria-label="Editar perfil"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-outline-soft bg-surface px-3 py-1.5 text-xs font-bold text-ink shadow-soft transition hover:bg-surface-container active:scale-95"
          >
            <span className="material-symbols-outlined text-[15px]">edit</span>
            Editar
          </button>
        )}
      </div>

      {/* Acceso destacado a Panel de Administración (solo Dueño o Admin) */}
      {canAccessAdmin && onOpenAdmin && (
        <button
          type="button"
          onClick={onOpenAdmin}
          className="mt-4 flex w-full items-center justify-between gap-3 rounded-card border border-outline-soft bg-surface p-3.5 text-left shadow-soft transition hover:bg-surface-container active:scale-[0.99]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-ink text-emerald-soccer shadow-soft">
              <span className="material-symbols-outlined filled text-[22px]">
                admin_panel_settings
              </span>
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-ink">
                Panel de Administración
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                {currentUser.role === 'owner'
                  ? 'Revisar canchas, editar mapa y gestionar roles'
                  : 'Revisar canchas propuestas y editar mapa'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {pendingAdminCount > 0 && (
              <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-orange-basket px-1.5 font-mono text-[11px] font-bold text-ink">
                {pendingAdminCount}
              </span>
            )}
            <span className="material-symbols-outlined text-[20px] text-ink-muted">
              chevron_right
            </span>
          </div>
        </button>
      )}

      {/* Estadísticas rápidas */}
      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-card border border-outline-soft bg-surface p-3 text-center shadow-soft">
          <span className="material-symbols-outlined filled text-[18px] text-emerald-soccer">
            verified
          </span>
          <p className="mt-0.5 font-mono text-xl font-bold text-ink">
            {currentUser.verifiedCheckIns}
          </p>
          <p className="text-[11px] font-semibold text-ink-muted">Check-ins</p>
        </div>
        <div className="rounded-card border border-outline-soft bg-surface p-3 text-center shadow-soft">
          <span className="material-symbols-outlined text-[18px] text-orange-basket">
            sports_score
          </span>
          <p className="mt-0.5 font-mono text-xl font-bold text-ink">
            {currentUser.matchesPlayed}
          </p>
          <p className="text-[11px] font-semibold text-ink-muted">Partidos</p>
        </div>
        <div className="rounded-card border border-outline-soft bg-surface p-3 text-center shadow-soft">
          <span className="material-symbols-outlined text-[18px] text-emerald-deep">
            explore
          </span>
          <p className="mt-0.5 font-mono text-xl font-bold text-emerald-deep">
            {discoveredCount}/{totalCourts}
          </p>
          <p className="text-[11px] font-semibold text-ink-muted">Canchas</p>
        </div>
      </div>

      {/* Acceso a Avatar y Tienda */}
      {onOpenAvatarShop && (
        <button
          type="button"
          onClick={onOpenAvatarShop}
          className="mt-4 flex w-full items-center gap-3 rounded-card border border-outline-soft bg-surface p-3.5 text-left shadow-soft transition hover:bg-surface-container active:scale-[0.99]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <span className="material-symbols-outlined filled text-[22px]">
              checkroom
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-sm font-bold text-ink">
              Avatar y Tienda
            </p>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Personaliza jersey, fondo y accesorios con tus puntos
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-amber-900">
            <span className="material-symbols-outlined filled text-[12px] text-amber-600">
              stars
            </span>
            {pointsBalance} pts
          </span>
          <span className="material-symbols-outlined text-[20px] text-ink-muted">
            chevron_right
          </span>
        </button>
      )}

      {/* Acceso a Amigos y red deportiva */}
      <button
        type="button"
        onClick={onOpenFriends}
        className="mt-3 flex w-full items-center gap-3 rounded-card border border-outline-soft bg-surface p-3.5 text-left shadow-soft transition active:scale-[0.99]"
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-tint text-emerald-deep">
          <span className="material-symbols-outlined text-[22px]">group</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-bold text-ink">
            Amigos y red deportiva
          </p>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            {friendsCount} amigos • Busca por @usuario o invita a jugar
          </p>
        </div>
        {pendingRequestsCount > 0 && (
          <span className="shrink-0 rounded-full bg-orange-tint px-2.5 py-0.5 font-mono text-[11px] font-bold text-orange-deep">
            {pendingRequestsCount}
          </span>
        )}
        <span className="material-symbols-outlined text-[20px] text-ink-muted">
          chevron_right
        </span>
      </button>

      {/* Disponibilidad y privacidad */}
      <div className="mt-4 rounded-card border border-outline-soft bg-surface p-4 shadow-soft">
        <h2 className="font-display text-sm font-bold text-ink">
          Disponibilidad y privacidad
        </h2>

        <div className="mt-3.5 space-y-3.5 divide-y divide-outline-soft">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span
                className={`material-symbols-outlined mt-0.5 text-[19px] ${
                  wantToPlayToday ? 'filled text-emerald-soccer' : 'text-ink-muted'
                }`}
              >
                bolt
              </span>
              <div>
                <p className="text-sm font-bold text-ink">Hoy quiero jugar</p>
                <p className="text-[11px] text-ink-muted">
                  Sincronizado con el interruptor del mapa
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleWantToPlay}
              aria-label="Activar modo Hoy quiero jugar"
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                wantToPlayToday ? 'bg-emerald-soccer' : 'bg-slate-300'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
                  wantToPlayToday ? 'left-[22px]' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3.5">
            <div className="flex items-start gap-2.5">
              <span className="material-symbols-outlined mt-0.5 text-[19px] text-ink-muted">
                {currentUser.publicProfileInRetas ? 'visibility' : 'visibility_off'}
              </span>
              <div>
                <p className="text-sm font-bold text-ink">
                  Perfil visible en listas de retas
                </p>
                <p className="text-[11px] leading-snug text-ink-muted">
                  El conteo numérico siempre es público; si lo apagas, ocultas tu
                  nombre y equipo en la lista.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onTogglePrivacy}
              aria-label="Cambiar visibilidad de perfil en retas"
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                currentUser.publicProfileInRetas
                  ? 'bg-emerald-soccer'
                  : 'bg-slate-300'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
                  currentUser.publicProfileInRetas ? 'left-[22px]' : 'left-0.5'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Selector temporal para probar permisos RBAC antes de Supabase */}
      {onChangeDemoRole && (
        <div className="mt-4 rounded-card border border-dashed border-slate-300 bg-surface p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-ink-muted">
              Simular rol (solo pruebas locales)
            </p>
            <span className="font-mono text-[10px] font-bold text-ink">
              {ROLE_LABELS[currentUser.role] || 'Usuario'}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {['owner', 'admin', 'user'].map((roleKey) => {
              const active = currentUser.role === roleKey;
              return (
                <button
                  key={roleKey}
                  type="button"
                  onClick={() => onChangeDemoRole(roleKey)}
                  className={`rounded-full py-1.5 text-[11px] font-bold transition ${
                    active
                      ? 'bg-ink text-white'
                      : 'border border-outline-soft bg-surface-subtle text-ink hover:bg-surface-container'
                  }`}
                >
                  {ROLE_LABELS[roleKey]}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Insignias y logros */}
      <div className="mt-5">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
            <span className="material-symbols-outlined text-[18px] text-orange-basket">
              military_tech
            </span>
            Insignias y logros
          </h2>
          <span className="font-mono text-xs font-bold text-ink-muted">
            {badges.filter((b) => b.unlocked).length}/{badges.length}
          </span>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`flex items-center gap-2.5 rounded-card border p-3 ${
                badge.unlocked
                  ? 'border-outline-soft bg-surface shadow-soft'
                  : 'border-dashed border-slate-300 bg-surface/60 opacity-70'
              }`}
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                  badge.unlocked
                    ? badge.id === 'b-4'
                      ? 'bg-orange-tint text-orange-deep'
                      : 'bg-emerald-tint text-emerald-deep'
                    : 'bg-surface-container text-ink-muted'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[19px] ${
                    badge.unlocked ? 'filled' : ''
                  }`}
                >
                  {badge.unlocked ? badge.icon : 'lock'}
                </span>
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-xs font-bold text-ink">
                  {badge.label}
                </p>
                <p className="truncate text-[10px] text-ink-muted">
                  {badge.unlocked ? 'Desbloqueada' : badge.hint}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sellos de canchas descubiertas */}
      <div className="mt-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-bold text-ink">
            Canchas descubiertas
          </h2>
          <span className="font-mono text-xs font-bold text-ink-muted">
            {discoveryPercent}%
          </span>
        </div>

        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-container">
          <div
            className="h-full rounded-full bg-emerald-soccer transition-all duration-300"
            style={{ width: `${discoveryPercent}%` }}
          />
        </div>

        <div className="mt-3 space-y-2.5">
          {courts.map((court) => {
            const isBasket = court.sport === 'basket';
            const isBoth = court.sport === 'ambos';
            return (
              <button
                key={court.id}
                type="button"
                onClick={() => onOpenCourtDetail(court.id)}
                className={`flex w-full items-center gap-3 rounded-card border p-3.5 text-left transition active:scale-[0.99] ${
                  court.discovered
                    ? 'border-outline-soft bg-surface shadow-soft'
                    : 'border-dashed border-slate-300 bg-surface/60'
                }`}
              >
                <div
                  className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                    court.discovered
                      ? isBoth
                        ? 'bg-ink text-white'
                        : isBasket
                        ? 'bg-orange-tint text-orange-deep'
                        : 'bg-emerald-tint text-emerald-deep'
                      : 'bg-surface-container text-ink-muted'
                  }`}
                >
                  <span className="material-symbols-outlined text-[22px]">
                    {court.discovered
                      ? isBoth
                        ? 'stadium'
                        : isBasket
                        ? 'sports_basketball'
                        : 'sports_soccer'
                      : 'lock'}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-bold text-ink">
                    {court.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    {court.discovered
                      ? `Sello desbloqueado • ${court.discoveredDate}`
                      : 'Haz check-in aquí para desbloquear el sello'}
                  </p>
                </div>

                <span className="material-symbols-outlined text-[20px] text-ink-muted">
                  chevron_right
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onGoToMap}
          className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full border border-outline-soft bg-surface py-2.5 text-xs font-bold text-ink shadow-soft transition active:scale-[0.98]"
        >
          <span className="material-symbols-outlined text-[17px] text-emerald-soccer">
            map
          </span>
          Explorar canchas en el mapa
        </button>
      </div>

      {/* Cuenta y privacidad (Google Play / App Store) */}
      {(onSignOut || onDeleteAccount) && (
        <section
          className="mt-6 space-y-2"
          aria-labelledby="heading-cuenta-privacidad"
        >
          <h2
            id="heading-cuenta-privacidad"
            className="px-1 font-display text-xs font-bold text-ink-muted"
          >
            Cuenta y privacidad
          </h2>

          <div className="divide-y divide-outline-soft overflow-hidden rounded-card border border-outline-soft bg-surface shadow-soft">
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-ink transition hover:bg-surface-container"
              >
                <span className="inline-flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-[19px] text-ink-muted">
                    logout
                  </span>
                  Cerrar sesión
                </span>
                <span className="material-symbols-outlined text-[19px] text-ink-muted">
                  chevron_right
                </span>
              </button>
            )}

            {onDeleteAccount && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-sm font-medium text-red-700 transition hover:bg-red-50/70"
              >
                <span className="inline-flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-[19px]">
                    delete_forever
                  </span>
                  Eliminar mi cuenta y datos
                </span>
                <span className="material-symbols-outlined text-[19px] text-red-400">
                  chevron_right
                </span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* Modal: Editar perfil */}
      {editProfileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="heading-editar-perfil"
          onClick={closeEditProfile}
          className="absolute inset-0 z-[65] flex items-center justify-center bg-ink/55 p-5 backdrop-blur-sm"
        >
          <form
            onSubmit={handleSaveProfile}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] space-y-4 rounded-card border border-outline-soft bg-surface p-5 shadow-float"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="heading-editar-perfil"
                className="font-display text-base font-extrabold text-ink"
              >
                Editar perfil
              </h2>
              <button
                type="button"
                onClick={closeEditProfile}
                disabled={isSavingProfile}
                aria-label="Cerrar edición"
                className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-container hover:text-ink disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            {/* Vista previa */}
            <div className="flex items-center gap-3 rounded-xl border border-outline-soft bg-surface-subtle p-3">
              <PlayerAvatar
                config={currentUser.avatarConfig}
                size={48}
                label="Vista previa de avatar"
              />
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-ink">
                  {editName.trim() || 'Tu nombre'}
                </p>
                <p className="truncate text-[11px] font-semibold text-ink-muted">
                  <span className="font-mono text-ink">{currentUser.handle}</span>
                  {' • '}
                  {editTeam.trim() || 'Sin equipo'}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-bold text-ink">
                  Nombre o apodo visible
                </span>
                <input
                  type="text"
                  value={editName}
                  maxLength={80}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setEditName(nextName);
                    if (!initialsEdited) {
                      setEditInitials(getInitials(nextName));
                    }
                    if (editError) setEditError('');
                  }}
                  placeholder="Ej. Axel Ramírez"
                  className="mt-1 w-full rounded-xl border border-outline-soft bg-surface-subtle px-3 py-2 text-sm font-medium text-ink outline-none transition focus:border-emerald-soccer"
                />
              </label>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="col-span-1 block">
                  <span className="text-xs font-bold text-ink">Iniciales</span>
                  <input
                    type="text"
                    value={editInitials}
                    maxLength={3}
                    onChange={(e) => {
                      const val = e.target.value
                        .replace(/\s+/g, '')
                        .toUpperCase()
                        .slice(0, 3);
                      setEditInitials(val);
                      setInitialsEdited(val.length > 0);
                    }}
                    placeholder={getInitials(editName)}
                    className="mt-1 w-full rounded-xl border border-outline-soft bg-surface-subtle px-2.5 py-2 text-center font-mono text-sm font-bold uppercase text-ink outline-none transition focus:border-emerald-soccer"
                  />
                </label>

                <label className="col-span-2 block">
                  <span className="text-xs font-bold text-ink">
                    Equipo (opcional)
                  </span>
                  <input
                    type="text"
                    value={editTeam}
                    maxLength={60}
                    onChange={(e) => setEditTeam(e.target.value)}
                    placeholder="Ej. Skywolves"
                    className="mt-1 w-full rounded-xl border border-outline-soft bg-surface-subtle px-3 py-2 text-sm font-medium text-ink outline-none transition focus:border-emerald-soccer"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-outline-soft bg-surface-subtle px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink">
                    Visible en listas de retas
                  </p>
                  <p className="text-[10px] leading-snug text-ink-muted">
                    Tu @usuario ({currentUser.handle}) es fijo por ahora.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditPublicProfile((prev) => !prev)}
                  aria-label="Cambiar visibilidad de perfil en retas"
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                    editPublicProfile ? 'bg-emerald-soccer' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
                      editPublicProfile ? 'left-[22px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            </div>

            {editError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-700">
                {editError}
              </p>
            )}

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="submit"
                disabled={isSavingProfile}
                className="w-full rounded-full bg-emerald-soccer py-2.5 text-xs font-extrabold text-ink transition active:scale-95 disabled:opacity-60"
              >
                {isSavingProfile ? 'Guardando...' : 'Guardar cambios'}
              </button>
              <button
                type="button"
                onClick={closeEditProfile}
                disabled={isSavingProfile}
                className="w-full rounded-full border border-outline-soft bg-surface py-2.5 text-xs font-bold text-ink transition hover:bg-surface-container disabled:opacity-60"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal de confirmación para eliminar cuenta */}
      {confirmDeleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmDeleteOpen(false)}
          className="absolute inset-0 z-[65] flex items-center justify-center bg-ink/55 p-5 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[320px] space-y-3 rounded-card border border-outline-soft bg-surface p-5 shadow-float"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-700">
              <span className="material-symbols-outlined text-[24px]">
                delete_forever
              </span>
            </div>
            <h2 className="font-display text-base font-extrabold text-ink">
              ¿Eliminar tu cuenta?
            </h2>
            <p className="text-xs leading-relaxed text-ink-muted">
              Se borrará tu perfil, tus lugares apartados y tus datos asociados.
              Esta acción es permanente y no se puede deshacer.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  onDeleteAccount?.();
                }}
                className="w-full rounded-full bg-red-600 py-2.5 text-xs font-extrabold text-white transition active:scale-95"
              >
                Sí, eliminar cuenta y datos
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="w-full rounded-full border border-outline-soft bg-surface py-2.5 text-xs font-bold text-ink transition hover:bg-surface-container"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}