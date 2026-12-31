import { supabase } from '../lib/supabase.js';

const TZ_MX = 'America/Mexico_City';

const COURT_COLUMNS = [
  'id',
  'name',
  'neighborhood',
  'sport',
  'lat',
  'lng',
  'attributes',
  'photo_url',
  'live_status',
  'live_status_updated_at',
  'review_status',
  'verified',
  'reject_reason',
  'reject_note',
  'proposed_by',
  'created_at',
  'updated_at',
].join(', ');

// ---------------------------------------------------------------------------
// UTILIDADES DE FORMATO Y NORMALIZACION
// ---------------------------------------------------------------------------

export function formatRelativeTime(isoString) {
  if (!isoString) return 'Sin reportes';
  const ts = new Date(isoString).getTime();
  if (Number.isNaN(ts)) return 'Sin reportes';

  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Ahora mismo';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ayer';
  return `Hace ${diffDays} días`;
}

function getDateKeyInMx(date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ_MX,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function formatSessionDateParts(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return { dayLabel: 'Próximamente', time: '--:--' };
  }

  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const targetKey = getDateKeyInMx(date);

  let dayLabel;
  if (targetKey === getDateKeyInMx(now)) {
    dayLabel = 'Hoy';
  } else if (targetKey === getDateKeyInMx(tomorrow)) {
    dayLabel = 'Mañana';
  } else {
    dayLabel = new Intl.DateTimeFormat('es-MX', {
      timeZone: TZ_MX,
      day: '2-digit',
      month: 'short',
    }).format(date);
  }

  const time = new Intl.DateTimeFormat('es-MX', {
    timeZone: TZ_MX,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return { dayLabel, time };
}

export function formatShortDate(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: TZ_MX,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function buildStartsAtIso(dayLabel, timeStr = '18:00') {
  const now = new Date();
  const cleanLabel = String(dayLabel || 'Hoy').trim().toLowerCase();
  const offsetDays = cleanLabel.includes('mañana') || cleanLabel.includes('manana') ? 1 : 0;

  let datePart = getDateKeyInMx(new Date(now.getTime() + offsetDays * 24 * 60 * 60 * 1000));
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(dayLabel || '').trim())) {
    datePart = String(dayLabel).trim();
  }

  const timeMatch = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})$/);
  const hh = timeMatch ? timeMatch[1].padStart(2, '0') : '18';
  const mm = timeMatch ? timeMatch[2] : '00';

  // America/Mexico_City usa UTC-6 todo el año desde la eliminación del horario de verano.
  return new Date(`${datePart}T${hh}:${mm}:00-06:00`).toISOString();
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function formatDistanceLabel(courtLat, courtLng, userLocation = null) {
  if (
    !userLocation ||
    typeof userLocation.lat !== 'number' ||
    typeof userLocation.lng !== 'number'
  ) {
    return 'En tu zona';
  }
  const meters = haversineMeters(userLocation.lat, userLocation.lng, courtLat, courtLng);
  if (meters < 1000) return `A ${meters} m`;
  return `A ${(meters / 1000).toFixed(1)} km`;
}

export function normalizeHandle(rawHandle, fallbackId = 'rv') {
  let slug = String(rawHandle || '')
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (slug.length < 2) {
    const suffix = String(fallbackId).replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 4) || '01';
    slug = `jugador_${suffix}`;
  }

  return `@${slug.slice(0, 32)}`;
}

// ---------------------------------------------------------------------------
// MAPEADORES DB (snake_case) -> UI (camelCase)
// ---------------------------------------------------------------------------

export function mapProfileRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    handle: row.handle,
    initials: row.initials,
    team: row.team || null,
    avatarUrl: row.avatar_url || null,
    role: row.role || 'user',
    isSuspended: Boolean(row.is_suspended),
    publicProfileInRetas: Boolean(row.public_profile_in_retas),
    wantToPlayToday: Boolean(row.want_to_play_today),
    onboardingCompleted: Boolean(row.onboarding_completed),
    verifiedCheckIns: row.verified_check_ins ?? 0,
    matchesPlayed: row.matches_played ?? 0,
    pointsBalance: Number(row.points_balance ?? 0),
    avatarConfig: row.avatar_config || null,
  };
}

export function mapCourtRow(row, stampMap = new Map(), userLocation = null) {
  const discoveredAt = stampMap.get(row.id) || null;
  return {
    id: row.id,
    name: row.name,
    neighborhood: row.neighborhood || '',
    sport: row.sport,
    lat: row.lat,
    lng: row.lng,
    distance: formatDistanceLabel(row.lat, row.lng, userLocation),
    verified: Boolean(row.verified),
    reviewStatus: row.review_status,
    rejectReason: row.reject_reason || null,
    rejectNote: row.reject_note || null,
    attributes: Array.isArray(row.attributes) ? row.attributes : [],
    photoUrl: row.photo_url || null,
    liveStatus: row.live_status || 'Disponible',
    liveStatusUpdated: formatRelativeTime(row.live_status_updated_at),
    proposedBy: row.proposed_by || null,
    createdAt: formatRelativeTime(row.created_at),
    discovered: Boolean(discoveredAt),
    discoveredDate: discoveredAt ? formatShortDate(discoveredAt) : null,
  };
}

function mapSessionRow(row, attendeeCount = 0, attendees = [], myAttendance = null) {
  const { dayLabel, time } = formatSessionDateParts(row.starts_at);
  return {
    id: row.id,
    courtId: row.court_id,
    createdBy: row.created_by || null,
    startsAt: row.starts_at,
    dayLabel,
    time,
    maxPlayers: row.max_players,
    note: row.note || '',
    status: row.status,
    attendeeCount,
    myJoined: Boolean(myAttendance),
    myCheckedIn: Boolean(myAttendance?.checked_in),
    attendees,
  };
}

// ---------------------------------------------------------------------------
// AUTENTICACION
// ---------------------------------------------------------------------------

export async function getCurrentAuthSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

export function onAuthStateChange(callback) {
  const { data } = supabase.auth.onAuthStateChange(callback);
  return () => data.subscription.unsubscribe();
}

export async function signInWithOAuth(provider) {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}`,
    },
  });
  if (error) throw error;
  return data;
}

export async function signInWithMagicLink(email) {
  const { data, error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: {
      emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}`,
    },
  });
  if (error) throw error;
  return data;
}


export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function deleteMyAccount() {
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// PERFILES
// ---------------------------------------------------------------------------

export async function fetchProfileById(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  if (error) throw error;
  return mapProfileRow(data);
}

export async function completeOnboardingProfile(
  userId,
  { displayName, handle, initials, team, publicProfileInRetas }
) {
  const cleanName = String(displayName || '').trim().slice(0, 80);
  const cleanInitials = String(initials || cleanName.slice(0, 2) || 'RV')
    .trim()
    .toUpperCase()
    .slice(0, 3);
  const cleanTeam =
    team && String(team).trim() && String(team).trim() !== 'Sin equipo'
      ? String(team).trim().slice(0, 60)
      : null;

  const { data, error } = await supabase
    .from('profiles')
    .update({
      name: cleanName,
      handle: normalizeHandle(handle, userId),
      initials: cleanInitials || 'RV',
      team: cleanTeam,
      public_profile_in_retas: Boolean(publicProfileInRetas),
      onboarding_completed: true,
    })
    .eq('id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return mapProfileRow(data);
}

export async function updateMyProfile(userId, updates) {
  const payload = {};
  if (typeof updates.name === 'string') payload.name = updates.name.trim().slice(0, 80);
  if (typeof updates.initials === 'string') payload.initials = updates.initials.trim().toUpperCase().slice(0, 3);
  if ('team' in updates) {
    payload.team =
      updates.team && updates.team.trim() && updates.team.trim() !== 'Sin equipo'
        ? updates.team.trim().slice(0, 60)
        : null;
  }
  if ('avatarUrl' in updates) payload.avatar_url = updates.avatarUrl || null;
  if (typeof updates.publicProfileInRetas === 'boolean') {
    payload.public_profile_in_retas = updates.publicProfileInRetas;
  }
  if (typeof updates.wantToPlayToday === 'boolean') {
    payload.want_to_play_today = updates.wantToPlayToday;
  }

  const { data, error } = await supabase
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return mapProfileRow(data);
}

// ---------------------------------------------------------------------------
// CANCHAS, RETAS, ASISTENCIAS Y CHECK-IN GPS (POSTGIS)
// ---------------------------------------------------------------------------

export async function fetchPublicCourtsAndSessions({ userId = null, userLocation = null } = {}) {
  const [courtsRes, sessionsRes, countsRes] = await Promise.all([
    supabase.from('courts').select(COURT_COLUMNS).order('created_at', { ascending: true }),
    supabase.from('sessions').select('*').order('starts_at', { ascending: true }),
    supabase.rpc('get_session_attendee_counts'),
  ]);

  if (courtsRes.error) throw courtsRes.error;
  if (sessionsRes.error) throw sessionsRes.error;
  if (countsRes.error) throw countsRes.error;

  const countMap = new Map(
    (countsRes.data || []).map((row) => [row.session_id, Number(row.attendee_count || 0)])
  );

  const stampMap = new Map();
  const myAttendanceMap = new Map();

  if (userId) {
    const [stampsRes, attendancesRes] = await Promise.all([
      supabase.from('court_stamps').select('court_id, discovered_at').eq('user_id', userId),
      supabase.from('attendances').select('session_id, checked_in').eq('user_id', userId),
    ]);
    if (stampsRes.error) throw stampsRes.error;
    if (attendancesRes.error) throw attendancesRes.error;

    (stampsRes.data || []).forEach((s) => stampMap.set(s.court_id, s.discovered_at));
    (attendancesRes.data || []).forEach((a) => myAttendanceMap.set(a.session_id, a));
  }

  const courts = (courtsRes.data || []).map((row) => mapCourtRow(row, stampMap, userLocation));
  const sessions = (sessionsRes.data || []).map((row) =>
    mapSessionRow(row, countMap.get(row.id) || 0, [], myAttendanceMap.get(row.id) || null)
  );

  return { courts, sessions };
}

export async function fetchSessionRoster(sessionId) {
  const { data, error } = await supabase.rpc('get_session_roster', {
    p_session_id: sessionId,
  });
  if (error) throw error;

  const rows = data || [];
  const publicIds = rows
    .filter((r) => !r.is_private && r.user_id)
    .map((r) => r.user_id);

  let avatarMap = new Map();
  if (publicIds.length > 0) {
    const { data: avatarRows } = await supabase.rpc('get_public_avatar_configs', {
      p_user_ids: publicIds,
    });
    avatarMap = new Map(
      (avatarRows || []).map((a) => [a.user_id, a.avatar_config])
    );
  }

  return rows.map((row, idx) => ({
    id: row.user_id || `private-${sessionId}-${idx}`,
    name: row.display_name,
    handle: row.handle || null,
    initials: row.initials || '?',
    team: row.team || null,
    verifiedCheckIns: row.verified_check_ins ?? 0,
    checkedIn: Boolean(row.checked_in),
    isPrivate: Boolean(row.is_private),
    avatarConfig: !row.is_private ? avatarMap.get(row.user_id) || null : null,
  }));
}

export async function joinSession(sessionId) {
  const { data, error } = await supabase.rpc('join_session', {
    p_session_id: sessionId,
  });
  if (error) throw error;
  return data;
}

export async function leaveSession(sessionId, userId) {
  const { error } = await supabase
    .from('attendances')
    .delete()
    .eq('session_id', sessionId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function checkInGps(sessionId, lat, lng) {
  const { data, error } = await supabase.rpc('check_in_gps', {
    p_session_id: sessionId,
    p_lat: lat,
    p_lng: lng,
  });
  if (error) throw error;
  return data;
}

export async function updateCourtLiveStatus(courtId, status) {
  const { error } = await supabase.rpc('update_court_live_status', {
    p_court_id: courtId,
    p_status: status,
  });
  if (error) throw error;
}

export async function findNearbyCourts(lat, lng, radiusMeters = 150) {
  const { data, error } = await supabase.rpc('find_nearby_courts', {
    p_lat: lat,
    p_lng: lng,
    p_radius_meters: radiusMeters,
  });
  if (error) throw error;
  return data || [];
}

export async function createCourt({
  name,
  neighborhood,
  sport,
  lat,
  lng,
  attributes = [],
  photoUrl = null,
  proposedBy,
}) {
  const { data, error } = await supabase
    .from('courts')
    .insert({
      name: String(name || '').trim(),
      neighborhood: String(neighborhood || '').trim(),
      sport,
      lat,
      lng,
      attributes,
      photo_url: photoUrl,
      review_status: 'pending',
      verified: false,
      proposed_by: proposedBy,
    })
    .select(COURT_COLUMNS)
    .single();

  if (error) throw error;
  return mapCourtRow(data);
}

export async function createSession({ courtId, createdBy, dayLabel, time, maxPlayers, note = '' }) {
  const startsAt = buildStartsAtIso(dayLabel, time);

  const { data, error } = await supabase
    .from('sessions')
    .insert({
      court_id: courtId,
      created_by: createdBy,
      starts_at: startsAt,
      max_players: Number(maxPlayers),
      note: String(note || '').trim(),
      status: 'upcoming',
    })
    .select('*')
    .single();

  if (error) throw error;

  // Une automáticamente al creador usando la RPC transaccional.
  await joinSession(data.id);

  return mapSessionRow(data, 1, [], { session_id: data.id, checked_in: false });
}

// ---------------------------------------------------------------------------
// REPORTES DE CANCHAS
// ---------------------------------------------------------------------------

export async function submitCourtReport({ courtId, reportedBy, reason, details = '' }) {
  const { data, error } = await supabase
    .from('court_reports')
    .insert({
      court_id: courtId,
      reported_by: reportedBy,
      reason,
      details: String(details || '').trim(),
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------------------
// AMIGOS E INVITACIONES
// ---------------------------------------------------------------------------

export async function fetchFriendData(userId) {
  const [friendshipsRes, profilesRes, invitesRes] = await Promise.all([
    supabase
      .from('friendships')
      .select('*')
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`),
    supabase.from('profiles').select('*').eq('is_suspended', false),
    supabase
      .from('session_invites')
      .select('*')
      .or(`inviter_id.eq.${userId},invitee_id.eq.${userId}`),
  ]);

  if (friendshipsRes.error) throw friendshipsRes.error;
  if (profilesRes.error) throw profilesRes.error;
  if (invitesRes.error) throw invitesRes.error;

  const profileMap = new Map(
    (profilesRes.data || []).map((row) => [row.id, mapProfileRow(row)])
  );

  const friends = [];
  const incomingRequests = [];
  const sentRequestIds = [];
  const relatedIds = new Set([userId]);

  (friendshipsRes.data || []).forEach((f) => {
    const otherId = f.requester_id === userId ? f.addressee_id : f.requester_id;
    relatedIds.add(otherId);
    const otherProfile = profileMap.get(otherId);
    if (!otherProfile) return;

    const item = { ...otherProfile, friendshipId: f.id };
    if (f.status === 'accepted') {
      friends.push(item);
    } else if (f.addressee_id === userId) {
      incomingRequests.push(item);
    } else {
      sentRequestIds.push(otherId);
    }
  });

  const suggestedUsers = Array.from(profileMap.values()).filter(
    (p) => !relatedIds.has(p.id)
  );

  const invitedBySession = {};
  (invitesRes.data || []).forEach((inv) => {
    if (inv.inviter_id !== userId) return;
    if (!invitedBySession[inv.session_id]) invitedBySession[inv.session_id] = [];
    invitedBySession[inv.session_id].push(inv.invitee_id);
  });

  return { friends, incomingRequests, sentRequestIds, suggestedUsers, invitedBySession };
}

export async function sendFriendRequest(requesterId, addresseeId) {
  const { data, error } = await supabase
    .from('friendships')
    .insert({ requester_id: requesterId, addressee_id: addresseeId, status: 'pending' })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function acceptFriendRequest(friendshipId) {
  const { data, error } = await supabase
    .from('friendships')
    .update({ status: 'accepted' })
    .eq('id', friendshipId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function removeFriendship(friendshipId) {
  const { error } = await supabase.from('friendships').delete().eq('id', friendshipId);
  if (error) throw error;
}

export async function toggleSessionInvite(sessionId, inviterId, inviteeId, currentlyInvited) {
  if (currentlyInvited) {
    const { error } = await supabase
      .from('session_invites')
      .delete()
      .eq('session_id', sessionId)
      .eq('invitee_id', inviteeId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase.from('session_invites').insert({
    session_id: sessionId,
    inviter_id: inviterId,
    invitee_id: inviteeId,
  });
  if (error) throw error;
  return true;
}

// ---------------------------------------------------------------------------
// STORAGE (FOTOS DE CANCHAS Y AVATARES)
// ---------------------------------------------------------------------------

export async function uploadMedia(bucket, userId, file) {
  if (bucket !== 'court-photos' && bucket !== 'avatars') {
    throw new Error('Bucket inválido.');
  }
  const ext = (file.name?.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${userId}/${crypto.randomUUID()}.${ext || 'jpg'}`;

  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    upsert: bucket === 'avatars',
    contentType: file.type || 'image/jpeg',
  });
  if (error) throw error;

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

// ---------------------------------------------------------------------------
// PANEL DE ADMINISTRACION (PROBAR CON ROL admin / owner)
// ---------------------------------------------------------------------------

export async function fetchAdminData() {
  const [usersRes, reportsRes, logsRes] = await Promise.all([
    supabase.from('profiles').select('*').order('created_at', { ascending: true }),
    supabase.from('court_reports').select('*').order('created_at', { ascending: false }),
    supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  if (usersRes.error) throw usersRes.error;
  if (reportsRes.error) throw reportsRes.error;
  if (logsRes.error) throw logsRes.error;

  const handleById = new Map((usersRes.data || []).map((u) => [u.id, u.handle]));

  return {
    managedUsers: (usersRes.data || []).map(mapProfileRow),
    reports: (reportsRes.data || []).map((r) => ({
      id: r.id,
      courtId: r.court_id,
      reason: r.reason,
      details: r.details || '',
      reportedBy: handleById.get(r.reported_by) || '@usuario',
      createdAt: formatRelativeTime(r.created_at),
      resolved: Boolean(r.resolved),
    })),
    auditLogs: (logsRes.data || []).map((log) => ({
      id: log.id,
      actor: log.actor_handle,
      action: log.action_text,
      when: formatRelativeTime(log.created_at),
    })),
  };
}

export async function adminReviewCourt(courtId, action, reason = null, note = null) {
  const { error } = await supabase.rpc('admin_review_court', {
    p_court_id: courtId,
    p_action: action,
    p_reason: reason,
    p_note: note,
  });
  if (error) throw error;
}

export async function adminUpdateCourt(courtId, updates) {
  const payload = {};
  if (typeof updates.name === 'string') payload.name = updates.name.trim();
  if (typeof updates.neighborhood === 'string') payload.neighborhood = updates.neighborhood.trim();
  if (typeof updates.sport === 'string') payload.sport = updates.sport;
  if (typeof updates.lat === 'number') payload.lat = updates.lat;
  if (typeof updates.lng === 'number') payload.lng = updates.lng;
  if (Array.isArray(updates.attributes)) payload.attributes = updates.attributes;
  if ('photoUrl' in updates) payload.photo_url = updates.photoUrl || null;

  const { data, error } = await supabase
    .from('courts')
    .update(payload)
    .eq('id', courtId)
    .select(COURT_COLUMNS)
    .single();
  if (error) throw error;
  return mapCourtRow(data);
}

export async function adminDeleteCourt(courtId) {
  const { error } = await supabase.from('courts').delete().eq('id', courtId);
  if (error) throw error;
}

export async function adminResolveCourtReports(courtId) {
  const { error } = await supabase.rpc('admin_resolve_court_reports', {
    p_court_id: courtId,
  });
  if (error) throw error;
}

export async function adminSetUserRole(targetUserId, nextRole) {
  const { error } = await supabase.rpc('admin_set_user_role', {
    p_target_user_id: targetUserId,
    p_new_role: nextRole,
  });
  if (error) throw error;
}

export async function adminToggleSuspendUser(targetUserId, suspend) {
  const { error } = await supabase.rpc('admin_toggle_suspend', {
    p_target_user_id: targetUserId,
    p_suspend: suspend,
  });
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// REALTIME (CAMBIOS EN VIVO)
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// AVATARES SVG Y TIENDA DE PUNTOS
// ---------------------------------------------------------------------------

export async function fetchAvatarShopData(userId) {
  const [itemsRes, ownedRes, profileRes] = await Promise.all([
    supabase
      .from('avatar_items')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase
      .from('user_avatar_items')
      .select('item_id')
      .eq('user_id', userId),
    supabase
      .from('profiles')
      .select('points_balance, avatar_config')
      .eq('id', userId)
      .single(),
  ]);

  if (itemsRes.error) throw itemsRes.error;
  if (ownedRes.error) throw ownedRes.error;
  if (profileRes.error) throw profileRes.error;

  return {
    items: (itemsRes.data || []).map((row) => ({
      id: row.id,
      category: row.category,
      name: row.name,
      price: Number(row.price ?? 0),
      isDefault: Boolean(row.is_default),
      unlockBadge: row.unlock_badge || null,
      style: row.style || {},
      sortOrder: row.sort_order ?? 0,
    })),
    ownedIds: (ownedRes.data || []).map((r) => r.item_id),
    pointsBalance: Number(profileRes.data?.points_balance ?? 0),
    avatarConfig: profileRes.data?.avatar_config || null,
  };
}

export async function purchaseAvatarItem(itemId) {
  const { data, error } = await supabase.rpc('purchase_avatar_item', {
    p_item_id: itemId,
  });
  if (error) throw error;
  return data;
}

export async function equipAvatarConfig(config) {
  const { data, error } = await supabase.rpc('equip_avatar_config', {
    p_config: config,
  });
  if (error) throw error;
  return data;
}

export async function fetchPointTransactions(userId, limit = 30) {
  const { data, error } = await supabase
    .from('point_transactions')
    .select('id, amount, reason, description, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data || []).map((row) => ({
    id: row.id,
    amount: Number(row.amount ?? 0),
    reason: row.reason,
    description: row.description || '',
    createdAt: row.created_at,
  }));
}
export function subscribeToRetavivaChanges(onChange) {
  const channel = supabase
    .channel('retaviva-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'courts' }, () => onChange('courts'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions' }, () => onChange('sessions'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'attendances' }, () => onChange('attendances'))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, () => onChange('friendships'))
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };



  
}
