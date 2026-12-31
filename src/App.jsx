import { useCallback, useEffect, useRef, useState } from 'react';
import {
  acceptFriendRequest,
  adminDeleteCourt,
  adminResolveCourtReports,
  adminReviewCourt,
  adminSetUserRole,
  adminToggleSuspendUser,
  adminUpdateCourt,
  checkInGps,
  completeOnboardingProfile,
  createCourt,
  createSession,
  deleteMyAccount,
  fetchAdminData,
  fetchFriendData,
  fetchProfileById,
  fetchPublicCourtsAndSessions,
  fetchSessionRoster,
  getCurrentAuthSession,
  joinSession,
  leaveSession,
  onAuthStateChange,
  removeFriendship,
  sendFriendRequest,
  signInWithOAuth,
  signOut,
  submitCourtReport,
  subscribeToRetavivaChanges,
  toggleSessionInvite,
  updateCourtLiveStatus,
  updateMyProfile,
  uploadMedia,
} from './services/retavivaApi.js';
import {
  getAttributeIcon,
  getStatusMeta,
  getDirectionsUrl,
} from './utils/uiIcons.js';
import LiveMap from './components/LiveMap.jsx';
import BottomNav from './components/BottomNav.jsx';
import ReportSheet from './components/ReportSheet.jsx';
import CourtDetailScreen from './screens/CourtDetailScreen.jsx';
import MySessionsScreen from './screens/MySessionsScreen.jsx';
import CreateSessionScreen from './screens/CreateSessionScreen.jsx';
import PassportScreen from './screens/PassportScreen.jsx';
import AddCourtScreen from './screens/AddCourtScreen.jsx';
import FriendsScreen from './screens/FriendsScreen.jsx';
import InviteJoinScreen from './screens/InviteJoinScreen.jsx';
import WelcomeAuthScreen from './screens/WelcomeAuthScreen.jsx';
import AdminPanelScreen from './screens/AdminPanelScreen.jsx';
import AvatarShopScreen from './screens/AvatarShopScreen.jsx';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PENDING_SESSION_KEY = 'retaviva_pending_session';
const FILTER_CHIPS = [
  { id: 'todos', label: 'Todos', icon: 'explore' },
  { id: 'futbol', label: 'Fútbol', icon: 'sports_soccer' },
  { id: 'basket', label: 'Basket', icon: 'sports_basketball' },
  { id: 'activo', label: 'Con partido', icon: 'local_fire_department' },
];

function getCourtReviewStatus(court) {
  if (court.reviewStatus) return court.reviewStatus;
  return court.verified ? 'approved' : 'pending';
}

export default function App() {
  const [courts, setCourts] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [dataError, setDataError] = useState('');
  const [userLocation, setUserLocation] = useState(null);

  const [managedUsers, setManagedUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const [currentUser, setCurrentUser] = useState(null);
  const [showWelcome, setShowWelcome] = useState(true);

  const [friends, setFriends] = useState([]);
  const [friendRequests, setFriendRequests] = useState([]);
  const [sentRequestIds, setSentRequestIds] = useState([]);
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [invitedBySession, setInvitedBySession] = useState({});

  const [activeTab, setActiveTab] = useState('mapa');
  const [selectedCourtId, setSelectedCourtId] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('todos');
  const [wantToPlayToday, setWantToPlayToday] = useState(false);
  const [detailCourtId, setDetailCourtId] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createCourtId, setCreateCourtId] = useState(null);
  const [isAddCourtOpen, setIsAddCourtOpen] = useState(false);
  const [isFriendsOpen, setIsFriendsOpen] = useState(false);
  const [friendsSessionId, setFriendsSessionId] = useState(null);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isAvatarShopOpen, setIsAvatarShopOpen] = useState(false);
  const [reportTargetCourt, setReportTargetCourt] = useState(null);

  const [inviteContext, setInviteContext] = useState(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authSessionId, setAuthSessionId] = useState(null);
  const [authInitialShowEmail, setAuthInitialShowEmail] = useState(false);
  const [authFromWelcome, setAuthFromWelcome] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authForceProfileStep, setAuthForceProfileStep] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [toastMsg, setToastMsg] = useState('');

  const hasHandledQueryRef = useRef(false);
  const activeDetailSessionIdRef = useRef(null);

  const authUserId =
    currentUser?.id && UUID_RE.test(currentUser.id) ? currentUser.id : null;
  const isAdminOrOwner =
    currentUser?.role === 'owner' || currentUser?.role === 'admin';

  const resetUserScopedState = useCallback(() => {
    setCurrentUser(null);
    setAuthEmail('');
    setAuthForceProfileStep(false);
    setWantToPlayToday(false);
    setFriends([]);
    setFriendRequests([]);
    setSentRequestIds([]);
    setSuggestedUsers([]);
    setInvitedBySession({});
    setManagedUsers([]);
    setReports([]);
    setAuditLogs([]);
    setDetailCourtId(null);
    setIsFriendsOpen(false);
    setFriendsSessionId(null);
    setIsCreateOpen(false);
    setCreateCourtId(null);
    setIsAddCourtOpen(false);
    setIsAdminOpen(false);
    setIsAvatarShopOpen(false);
    setReportTargetCourt(null);
    setInviteContext(null);
    setIsAuthModalOpen(false);
    setAuthSessionId(null);
    setAuthInitialShowEmail(false);
    setAuthFromWelcome(false);
    setActiveTab('mapa');
    setShowWelcome(true);
  }, []);

  // Restaurar y escuchar sesión real de Supabase Auth
  useEffect(() => {
    let active = true;

    async function loadProfileWithRetry(userId) {
      try {
        return await fetchProfileById(userId);
      } catch {
        await new Promise((r) => setTimeout(r, 600));
        return await fetchProfileById(userId);
      }
    }

    async function syncAuthSession(session) {
      if (!active) return;

      if (!session?.user) {
        setAuthEmail('');
        setAuthForceProfileStep(false);
        setIsCheckingAuth(false);
        return;
      }

      try {
        const profile = await loadProfileWithRetry(session.user.id);
        if (!active) return;

        setAuthEmail(session.user.email || '');
        setCurrentUser(profile);
        setWantToPlayToday(Boolean(profile.wantToPlayToday));
        setShowWelcome(false);

        const pendingSid = sessionStorage.getItem(PENDING_SESSION_KEY);

        if (!profile.onboardingCompleted) {
          if (pendingSid) setAuthSessionId(pendingSid);
          setAuthForceProfileStep(true);
          setIsAuthModalOpen(true);
        } else {
          setAuthForceProfileStep(false);
          setIsAuthModalOpen(false);
          if (pendingSid) {
            sessionStorage.removeItem(PENDING_SESSION_KEY);
            if (UUID_RE.test(pendingSid)) {
              await joinSession(pendingSid).catch(() => {});
            }
          }
        }
      } catch (err) {
        console.error('Error cargando perfil autenticado:', err);
        setToastMsg('No pudimos cargar tu perfil. Recarga la página.');
      } finally {
        if (active) setIsCheckingAuth(false);
      }
    }

    getCurrentAuthSession()
      .then((session) => syncAuthSession(session))
      .catch((err) => {
        console.error('Error leyendo sesión:', err);
        if (active) setIsCheckingAuth(false);
      });

    const unsubscribe = onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        resetUserScopedState();
        return;
      }
      if (session?.user) {
        syncAuthSession(session);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [resetUserScopedState]);

  const loadPublicData = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setIsLoadingData(true);
        setDataError('');
      }
      try {
        const { courts: nextCourts, sessions: nextSessions } =
          await fetchPublicCourtsAndSessions({
            userId: authUserId,
            userLocation,
          });

        setCourts(nextCourts);
        setSessions((prev) => {
          const prevById = new Map(prev.map((s) => [s.id, s]));
          return nextSessions.map((s) => {
            const old = prevById.get(s.id);
            return old?.attendees?.length ? { ...s, attendees: old.attendees } : s;
          });
        });
        setSelectedCourtId((prev) =>
          prev && nextCourts.some((c) => c.id === prev)
            ? prev
            : nextCourts[0]?.id || null
        );
        setDataError('');
      } catch (err) {
        console.error('Error cargando datos de Supabase:', err);
        if (!silent) {
          setDataError('No pudimos cargar las canchas en este momento.');
        }
      } finally {
        if (!silent) setIsLoadingData(false);
      }
    },
    [authUserId, userLocation]
  );

  const refreshSessionRoster = useCallback(
    async (sessionId) => {
      if (!sessionId || !UUID_RE.test(sessionId) || !authUserId) return;
      try {
        const roster = await fetchSessionRoster(sessionId);
        setSessions((prev) =>
          prev.map((s) =>
            s.id === sessionId
              ? { ...s, attendees: roster, attendeeCount: roster.length }
              : s
          )
        );
      } catch (err) {
        console.error('Error actualizando lista:', err);
      }
    },
    [authUserId]
  );

  const loadFriendData = useCallback(async () => {
    if (!authUserId) {
      setFriends([]);
      setFriendRequests([]);
      setSentRequestIds([]);
      setSuggestedUsers([]);
      setInvitedBySession({});
      return null;
    }

    try {
      const data = await fetchFriendData(authUserId);
      setFriends(data.friends || []);
      setFriendRequests(data.incomingRequests || []);
      setSentRequestIds(data.sentRequestIds || []);
      setSuggestedUsers(data.suggestedUsers || []);
      setInvitedBySession(data.invitedBySession || {});
      return data;
    } catch (err) {
      console.error('Error cargando amigos:', err);
      return null;
    }
  }, [authUserId]);

  const loadAdminData = useCallback(async () => {
    if (!authUserId || !isAdminOrOwner) {
      setManagedUsers([]);
      setReports([]);
      setAuditLogs([]);
      return null;
    }

    try {
      const data = await fetchAdminData();
      setManagedUsers(data.managedUsers || []);
      setReports(data.reports || []);
      setAuditLogs(data.auditLogs || []);
      return data;
    } catch (err) {
      console.error('Error cargando datos de administración:', err);
      setToastMsg('No pudimos cargar los datos del panel admin');
      return null;
    }
  }, [authUserId, isAdminOrOwner]);

  useEffect(() => {
    loadPublicData({ silent: false });
  }, [loadPublicData]);

  useEffect(() => {
    loadFriendData();
  }, [loadFriendData]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  useEffect(() => {
    if (isAdminOpen && isAdminOrOwner) {
      loadAdminData();
    }
  }, [isAdminOpen, isAdminOrOwner, loadAdminData]);

  // Ubicación opcional para mostrar distancias reales
  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {},
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 300000 }
    );
  }, []);

  // Realtime: actualiza canchas, retas, cupos y amistades en vivo
  useEffect(() => {
    let timer = null;

    const unsubscribe = subscribeToRetavivaChanges((table) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (table === 'friendships') {
          if (authUserId) loadFriendData();
          return;
        }

        loadPublicData({ silent: true });

        const openSessionId = activeDetailSessionIdRef.current;
        if (
          (table === 'attendances' || table === 'sessions') &&
          openSessionId &&
          UUID_RE.test(openSessionId) &&
          authUserId
        ) {
          refreshSessionRoster(openSessionId);
        }
      }, 250);
    });

    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [loadPublicData, loadFriendData, refreshSessionRoster, authUserId]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = setTimeout(() => setToastMsg(''), 3200);
    return () => clearTimeout(timer);
  }, [toastMsg]);

  // Lee ?reta=...&inv=... o ?add=... al abrir un enlace compartido o un QR
  useEffect(() => {
    if (isCheckingAuth || isLoadingData || dataError || hasHandledQueryRef.current) {
      return;
    }
    hasHandledQueryRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const retaParam = params.get('reta');
    const invParam = params.get('inv');
    const addParam = params.get('add');

    if (retaParam) {
      const targetSession = sessions.find((s) => s.id === retaParam);
      setShowWelcome(false);
      if (targetSession) {
        setInviteContext({
          sessionId: targetSession.id,
          inviterName: invParam ? invParam.trim() : null,
        });
        setSelectedCourtId(targetSession.courtId);
        setDetailCourtId(targetSession.courtId);
        if (!authUserId) {
          setToastMsg('Toca "Confirmar asistencia" para registrarte');
        }
      } else {
        setToastMsg('Ese enlace de invitación ya no está disponible');
      }
      return;
    }

    if (addParam) {
      const clean = addParam.trim().replace(/^@/, '').toLowerCase();
      setShowWelcome(false);
      window.history.replaceState({}, '', window.location.pathname);

      if (!authUserId || !currentUser) {
        setToastMsg(`Inicia sesión para agregar a @${clean}`);
        handleRequireAuth(null, false);
        return;
      }

      const ownClean = (currentUser.handle || '').replace(/^@/, '').toLowerCase();
      if (clean === ownClean) {
        setToastMsg(`Ese es tu propio código QR (${currentUser.handle})`);
        setIsFriendsOpen(true);
        return;
      }

      (async () => {
        const data = await loadFriendData();
        if (!data) return;

        const alreadyFriend = data.friends.find(
          (f) => f.handle.replace(/^@/, '').toLowerCase() === clean
        );
        const pendingReq = data.incomingRequests.find(
          (r) => r.handle.replace(/^@/, '').toLowerCase() === clean
        );
        const suggested = data.suggestedUsers.find(
          (u) => u.handle.replace(/^@/, '').toLowerCase() === clean
        );

        if (alreadyFriend) {
          setToastMsg(`${alreadyFriend.name} ya está en tus amigos`);
        } else if (pendingReq) {
          setToastMsg(`Tienes una solicitud pendiente de ${pendingReq.name}`);
        } else if (suggested) {
          if (data.sentRequestIds.includes(suggested.id)) {
            setToastMsg(`Ya enviaste solicitud a ${suggested.name}`);
          } else {
            await sendFriendRequest(authUserId, suggested.id);
            await loadFriendData();
            setToastMsg(`Solicitud enviada a ${suggested.name}`);
          }
        } else {
          setToastMsg(`No encontramos al usuario @${clean}`);
        }
        setIsFriendsOpen(true);
      })().catch((err) => {
        console.error('Error procesando QR de amigo:', err);
        setToastMsg('No pudimos procesar ese código QR');
      });
    }
  }, [
    isCheckingAuth,
    isLoadingData,
    dataError,
    sessions,
    authUserId,
    currentUser,
    loadFriendData,
  ]);

  function clearUrlQuery() {
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }

  function getNextSession(courtId) {
    return (
      sessions.find((s) => s.courtId === courtId && s.status === 'upcoming') || null
    );
  }

  function handleRequireAuth(sessionId = null, openEmail = false, fromWelcome = false) {
    if (sessionId && UUID_RE.test(sessionId)) {
      sessionStorage.setItem(PENDING_SESSION_KEY, sessionId);
    }
    setAuthSessionId(sessionId);
    setAuthInitialShowEmail(openEmail);
    setAuthFromWelcome(fromWelcome);
    setIsAuthModalOpen(true);
  }

  async function handleWelcomeAuth(method) {
    if (method === 'email') {
      setShowWelcome(false);
      handleRequireAuth(null, true, true);
      return;
    }

    try {
      await signInWithOAuth(method);
    } catch (err) {
      console.error('Error OAuth desde bienvenida:', err);
      const label = method === 'apple' ? 'Apple' : 'Google';
      setToastMsg(`Usa "Entrar con correo" mientras activamos ${label} OAuth`);
    }
  }

  async function handleToggleAttendance(sessionId) {
    if (!currentUser || !authUserId) {
      handleRequireAuth(sessionId);
      return;
    }

    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return;

    const alreadyJoined = Boolean(
      session.myJoined || session.attendees.some((a) => a.id === authUserId)
    );

    try {
      if (alreadyJoined) {
        await leaveSession(sessionId, authUserId);
        setToastMsg('Cancelaste tu asistencia');
      } else {
        await joinSession(sessionId);
        setToastMsg('¡Lugar apartado!');
      }

      await Promise.all([
        loadPublicData({ silent: true }),
        refreshSessionRoster(sessionId),
      ]);
    } catch (err) {
      console.error('Error cambiando asistencia:', err);
      setToastMsg(err?.message || 'No pudimos actualizar tu asistencia');
    }
  }

  async function handleUpdateCourtStatus(courtId, newStatus) {
    if (!currentUser || !authUserId) {
      handleRequireAuth(getNextSession(courtId)?.id || null);
      return;
    }

    const previousStatus = courts.find((c) => c.id === courtId)?.liveStatus;
    setCourts((prevCourts) =>
      prevCourts.map((court) =>
        court.id === courtId
          ? { ...court, liveStatus: newStatus, liveStatusUpdated: 'Ahora mismo' }
          : court
      )
    );

    try {
      await updateCourtLiveStatus(courtId, newStatus);
      setToastMsg(`Estado actualizado: ${newStatus}`);
    } catch (err) {
      console.error('Error actualizando estado en vivo:', err);
      if (previousStatus) {
        setCourts((prevCourts) =>
          prevCourts.map((court) =>
            court.id === courtId ? { ...court, liveStatus: previousStatus } : court
          )
        );
      }
      setToastMsg('No pudimos actualizar el estado de la cancha');
    }
  }

  async function handleAddCourt(newCourt) {
    if (!currentUser || !authUserId) {
      handleRequireAuth(null);
      return;
    }

    try {
      let photoUrl = newCourt.photoUrl || null;
      if (newCourt.photoFile) {
        photoUrl = await uploadMedia('court-photos', authUserId, newCourt.photoFile);
      }

      const created = await createCourt({
        name: newCourt.name,
        neighborhood: newCourt.neighborhood,
        sport: newCourt.sport,
        lat: newCourt.lat,
        lng: newCourt.lng,
        attributes: newCourt.attributes || [],
        photoUrl,
        proposedBy: authUserId,
      });

      await loadPublicData({ silent: true });
      setSelectedCourtId(created.id);
      setFilter('todos');
      setSearch('');
      setIsAddCourtOpen(false);
      setActiveTab('mapa');
      setToastMsg(`"${created.name}" enviada a revisión`);
    } catch (err) {
      console.error('Error creando cancha:', err);
      setToastMsg(err?.message || 'No pudimos registrar la cancha');
      throw err;
    }
  }

  // Acciones administrativas reales en Supabase (RLS + RPCs protegidas)
  async function handleApproveCourt(courtId) {
    if (!isAdminOrOwner) return;
    const target = courts.find((c) => c.id === courtId);
    try {
      await adminReviewCourt(courtId, 'approve');
      await Promise.all([loadPublicData({ silent: true }), loadAdminData()]);
      setToastMsg(
        target ? `"${target.name}" aprobada y verificada` : 'Cancha aprobada'
      );
    } catch (err) {
      console.error('Error aprobando cancha:', err);
      setToastMsg(err?.message || 'No pudimos aprobar la cancha');
    }
  }

  async function handleRejectCourt(courtId, reason, note) {
    if (!isAdminOrOwner) return;
    const target = courts.find((c) => c.id === courtId);
    try {
      await adminReviewCourt(courtId, 'reject', reason || null, note || null);
      await Promise.all([loadPublicData({ silent: true }), loadAdminData()]);
      setToastMsg(
        target ? `Propuesta "${target.name}" rechazada` : 'Propuesta rechazada'
      );
    } catch (err) {
      console.error('Error rechazando cancha:', err);
      setToastMsg(err?.message || 'No pudimos rechazar la propuesta');
    }
  }

  async function handleAdminUpdateCourt(courtId, updates) {
    if (!isAdminOrOwner) return;
    try {
      await adminUpdateCourt(courtId, updates);
      await Promise.all([loadPublicData({ silent: true }), loadAdminData()]);
      setToastMsg(`Cambios guardados en "${updates.name}"`);
    } catch (err) {
      console.error('Error editando cancha:', err);
      setToastMsg(err?.message || 'No pudimos guardar los cambios');
    }
  }

  async function handleAdminDeleteCourt(courtId) {
    if (currentUser?.role !== 'owner') return;
    const target = courts.find((c) => c.id === courtId);
    try {
      await adminDeleteCourt(courtId);
      if (detailCourtId === courtId) setDetailCourtId(null);
      if (selectedCourtId === courtId) setSelectedCourtId(null);
      await Promise.all([loadPublicData({ silent: true }), loadAdminData()]);
      setToastMsg(
        target ? `Cancha "${target.name}" eliminada` : 'Cancha eliminada'
      );
    } catch (err) {
      console.error('Error eliminando cancha:', err);
      setToastMsg(err?.message || 'No pudimos eliminar la cancha');
    }
  }

  async function handleResolveCourtReports(courtId) {
    if (!isAdminOrOwner) return;
    try {
      await adminResolveCourtReports(courtId);
      await loadAdminData();
      setToastMsg('Reportes marcados como resueltos');
    } catch (err) {
      console.error('Error resolviendo reportes:', err);
      setToastMsg(err?.message || 'No pudimos resolver los reportes');
    }
  }

  async function handleChangeUserRole(userId, nextRole) {
    if (currentUser?.role !== 'owner') return;
    const target = managedUsers.find((u) => u.id === userId);
    if (!target || target.role === 'owner') return;

    try {
      await adminSetUserRole(userId, nextRole);
      await loadAdminData();
      setToastMsg(
        `${target.name} ahora es ${nextRole === 'admin' ? 'Admin' : 'Usuario'}`
      );
    } catch (err) {
      console.error('Error cambiando rol:', err);
      setToastMsg(err?.message || 'No pudimos cambiar el rol');
    }
  }

  async function handleToggleSuspendUser(userId) {
    if (currentUser?.role !== 'owner') return;
    const target = managedUsers.find((u) => u.id === userId);
    if (!target || target.role === 'owner') return;

    const nextSuspended = !target.isSuspended;
    try {
      await adminToggleSuspendUser(userId, nextSuspended);
      await loadAdminData();
      setToastMsg(
        `${target.name} ${nextSuspended ? 'suspendido' : 'reactivado'}`
      );
    } catch (err) {
      console.error('Error suspendiendo/reactivando usuario:', err);
      setToastMsg(err?.message || 'No pudimos actualizar la cuenta');
    }
  }

  async function handleSubmitReport({ reason, details }) {
    if (!reportTargetCourt) return;
    if (!authUserId) {
      const sid = getNextSession(reportTargetCourt.id)?.id || null;
      setReportTargetCourt(null);
      handleRequireAuth(sid);
      return;
    }

    try {
      await submitCourtReport({
        courtId: reportTargetCourt.id,
        reportedBy: authUserId,
        reason,
        details,
      });
      setReportTargetCourt(null);
      if (isAdminOrOwner) await loadAdminData();
      setToastMsg('Gracias, reporte enviado a revisión');
    } catch (err) {
      console.error('Error enviando reporte:', err);
      setToastMsg(err?.message || 'No pudimos enviar el reporte');
    }
  }

  function handleOpenCreateForCourt(courtId = null) {
    if (!currentUser || !authUserId) {
      handleRequireAuth(null);
      return;
    }
    setCreateCourtId(courtId);
    setIsCreateOpen(true);
  }

  async function handleCreateSession({ courtId, dayLabel, time, maxPlayers, note }) {
    if (!currentUser || !authUserId) {
      handleRequireAuth(null);
      return;
    }

    try {
      // createSession ya ejecuta joinSession(data.id) internamente
      const created = await createSession({
        courtId,
        createdBy: authUserId,
        dayLabel,
        time,
        maxPlayers,
        note,
      });

      await loadPublicData({ silent: true });
      setSelectedCourtId(created.courtId);
      setFilter('todos');
      setSearch('');
      setIsCreateOpen(false);
      setCreateCourtId(null);
      setDetailCourtId(null);
      setActiveTab('retas');
      setToastMsg('Reta creada y tu lugar quedó apartado');
    } catch (err) {
      console.error('Error creando reta:', err);
      setToastMsg(err?.message || 'No pudimos crear la reta');
    }
  }

  async function handleToggleWantToPlay() {
    if (!currentUser || !authUserId) return;
    const nextValue = !wantToPlayToday;
    setWantToPlayToday(nextValue);

    try {
      const updated = await updateMyProfile(authUserId, {
        wantToPlayToday: nextValue,
      });
      setCurrentUser(updated);
      setWantToPlayToday(Boolean(updated.wantToPlayToday));
    } catch (err) {
      console.error('Error actualizando disponibilidad:', err);
      setWantToPlayToday(!nextValue);
      setToastMsg('No pudimos guardar tu disponibilidad');
    }
  }

  async function handleTogglePrivacy() {
    if (!currentUser || !authUserId) return;
    const prevValue = Boolean(currentUser.publicProfileInRetas);
    const nextValue = !prevValue;

    setCurrentUser((prev) =>
      prev ? { ...prev, publicProfileInRetas: nextValue } : prev
    );

    try {
      const updated = await updateMyProfile(authUserId, {
        publicProfileInRetas: nextValue,
      });
      setCurrentUser(updated);
    } catch (err) {
      console.error('Error actualizando privacidad:', err);
      setCurrentUser((prev) =>
        prev ? { ...prev, publicProfileInRetas: prevValue } : prev
      );
      setToastMsg('No pudimos guardar tu preferencia de privacidad');
    }
  }

  async function handleUpdateProfile(updates) {
    if (!authUserId) throw new Error('Inicia sesión para editar tu perfil');
    const updated = await updateMyProfile(authUserId, updates);
    setCurrentUser(updated);
    await loadPublicData({ silent: true });
    setToastMsg('Perfil actualizado');
    return updated;
  }

  function handleAvatarProfileUpdated(partial) {
    setCurrentUser((prev) => (prev ? { ...prev, ...partial } : prev));

    const openSessionId = activeDetailSessionIdRef.current;
    if (partial?.avatarConfig && openSessionId && UUID_RE.test(openSessionId)) {
      fetchSessionRoster(openSessionId)
        .then((roster) => {
          setSessions((prev) =>
            prev.map((s) =>
              s.id === openSessionId
                ? { ...s, attendees: roster, attendeeCount: roster.length }
                : s
            )
          );
        })
        .catch((err) => console.error('Error refrescando avatares:', err));
    }
  }

  async function handleCheckIn(courtId, sessionId, lat, lng) {
    if (!currentUser || !authUserId) {
      return {
        alreadyCheckedIn: false,
        isNewCourt: false,
        error: 'Inicia sesión para hacer check-in.',
      };
    }

    if (typeof lat !== 'number' || typeof lng !== 'number') {
      return {
        alreadyCheckedIn: false,
        isNewCourt: false,
        error: 'Faltan coordenadas GPS para validar en servidor.',
      };
    }

    const prevBalance = Number(currentUser.pointsBalance ?? 0);

    try {
      const data = await checkInGps(sessionId, lat, lng);
      const alreadyCheckedIn = Boolean(
        data?.already_checked_in ?? data?.alreadyCheckedIn ?? false
      );
      const isNewCourt = Boolean(
        data?.is_new_court ?? data?.isNewCourt ?? false
      );
      const distanceMeters =
        data?.distance_meters ?? data?.distanceMeters ?? data?.meters ?? null;

      const [updatedProfile] = await Promise.all([
        fetchProfileById(authUserId),
        loadPublicData({ silent: true }),
        refreshSessionRoster(sessionId),
      ]);
      if (updatedProfile) {
        setCurrentUser(updatedProfile);
        const gained = Number(updatedProfile.pointsBalance ?? 0) - prevBalance;
        if (!alreadyCheckedIn && gained > 0) {
          setToastMsg(`¡Check-in verificado! +${gained} pts`);
        }
      }

      return { alreadyCheckedIn, isNewCourt, distanceMeters };
    } catch (err) {
      console.error('Error en check-in GPS:', err);
      const msg = err?.message || 'No pudimos validar tu check-in GPS.';
      setToastMsg(msg);
      return { alreadyCheckedIn: false, isNewCourt: false, error: msg };
    }
  }

  function handleOpenFriends(sessionId = null) {
    if (!currentUser || !authUserId) {
      handleRequireAuth(sessionId);
      return;
    }
    setFriendsSessionId(sessionId);
    setIsFriendsOpen(true);
    loadFriendData();
  }

  async function handleAcceptFriend(userIdOrFriendshipId) {
    const req = friendRequests.find(
      (r) =>
        r.id === userIdOrFriendshipId || r.friendshipId === userIdOrFriendshipId
    );
    if (!req?.friendshipId) return;

    try {
      await acceptFriendRequest(req.friendshipId);
      await loadFriendData();
      setToastMsg(`${req.name} ahora está en tus amigos`);
    } catch (err) {
      console.error('Error aceptando amistad:', err);
      setToastMsg('No pudimos aceptar la solicitud');
    }
  }

  async function handleRejectFriend(userIdOrFriendshipId) {
    const req = friendRequests.find(
      (r) =>
        r.id === userIdOrFriendshipId || r.friendshipId === userIdOrFriendshipId
    );
    if (!req?.friendshipId) return;

    try {
      await removeFriendship(req.friendshipId);
      await loadFriendData();
      setToastMsg('Solicitud rechazada');
    } catch (err) {
      console.error('Error rechazando amistad:', err);
      setToastMsg('No pudimos rechazar la solicitud');
    }
  }

  async function handleSendFriendRequest(targetUserId) {
    if (!authUserId || sentRequestIds.includes(targetUserId)) return;
    const person = suggestedUsers.find((u) => u.id === targetUserId);
    try {
      await sendFriendRequest(authUserId, targetUserId);
      await loadFriendData();
      setToastMsg(
        person ? `Solicitud enviada a ${person.name}` : 'Solicitud enviada'
      );
    } catch (err) {
      console.error('Error enviando solicitud:', err);
      setToastMsg('No pudimos enviar la solicitud');
    }
  }

  async function handleToggleInvite(sessionId, friendId) {
    if (!authUserId) return;
    const current = invitedBySession[sessionId] || [];
    const currentlyInvited = current.includes(friendId);

    try {
      const nowInvited = await toggleSessionInvite(
        sessionId,
        authUserId,
        friendId,
        currentlyInvited
      );
      setInvitedBySession((prev) => {
        const list = prev[sessionId] || [];
        return {
          ...prev,
          [sessionId]: nowInvited
            ? list.includes(friendId)
              ? list
              : [...list, friendId]
            : list.filter((id) => id !== friendId),
        };
      });
    } catch (err) {
      console.error('Error actualizando invitación:', err);
      setToastMsg('No pudimos actualizar la invitación');
    }
  }

  async function handleSignOut() {
    if (authUserId) {
      await signOut().catch((err) => console.error('Error al cerrar sesión:', err));
    }
    sessionStorage.removeItem(PENDING_SESSION_KEY);
    resetUserScopedState();
    clearUrlQuery();
    setToastMsg('Sesión cerrada');
  }

  async function handleDeleteAccount() {
    if (!currentUser || !authUserId) return;
    try {
      await deleteMyAccount();
      sessionStorage.removeItem(PENDING_SESSION_KEY);
      await signOut().catch(() => {});
      resetUserScopedState();
      clearUrlQuery();
      setToastMsg('Tu cuenta y datos fueron eliminados');
    } catch (err) {
      console.error('Error eliminando cuenta:', err);
      setToastMsg('No pudimos eliminar tu cuenta en este momento');
    }
  }

  async function handleCompleteInvite({
    displayName,
    initials,
    handle,
    team,
    publicProfileInRetas,
  }) {
    if (!authUserId) {
      setToastMsg('Primero verifica tu correo para crear tu perfil');
      return;
    }

    const updatedProfile = await completeOnboardingProfile(authUserId, {
      displayName,
      initials,
      handle,
      team,
      publicProfileInRetas,
    });

    setCurrentUser(updatedProfile);
    setWantToPlayToday(Boolean(updatedProfile.wantToPlayToday));
    setIsAuthModalOpen(false);
    setAuthForceProfileStep(false);
    setAuthInitialShowEmail(false);
    setAuthFromWelcome(false);
    setShowWelcome(false);
    clearUrlQuery();

    const pendingSid =
      authSessionId || sessionStorage.getItem(PENDING_SESSION_KEY);
    sessionStorage.removeItem(PENDING_SESSION_KEY);
    setAuthSessionId(null);

    const targetSession = pendingSid
      ? sessions.find((s) => s.id === pendingSid)
      : null;

    if (targetSession && UUID_RE.test(targetSession.id)) {
      let joined = false;
      try {
        await joinSession(targetSession.id);
        joined = true;
      } catch (err) {
        console.error('No se pudo apartar lugar automáticamente:', err);
      }
      await Promise.all([
        loadPublicData({ silent: true }),
        refreshSessionRoster(targetSession.id),
        loadFriendData(),
      ]);
      setSelectedCourtId(targetSession.courtId);
      setDetailCourtId(targetSession.courtId);
      setInviteContext(null);
      setToastMsg(
        joined
          ? `¡Lugar apartado, ${updatedProfile.name}!`
          : `¡Perfil creado, ${updatedProfile.name}!`
      );
    } else {
      await Promise.all([loadPublicData({ silent: true }), loadFriendData()]);
      setToastMsg(`¡Bienvenido a RetaViva, ${updatedProfile.name}!`);
    }
  }

  function handleCloseAuthModal() {
    setIsAuthModalOpen(false);
    setAuthForceProfileStep(false);
    setAuthSessionId(null);
    setAuthInitialShowEmail(false);
    if (authFromWelcome) {
      setShowWelcome(true);
      setAuthFromWelcome(false);
    }
  }

  function handleSkipInviteToMap() {
    setIsAuthModalOpen(false);
    setAuthForceProfileStep(false);
    setAuthSessionId(null);
    setAuthInitialShowEmail(false);
    setAuthFromWelcome(false);
    setDetailCourtId(null);
    setActiveTab('mapa');
    setShowWelcome(false);
    clearUrlQuery();
  }

  // Canchas visibles en el mapa público (oculta rechazadas y pendientes ajenas)
  const visibleCourts = courts.filter((court) => {
    const status = getCourtReviewStatus(court);
    if (status === 'rejected') return false;
    if (
      status === 'pending' &&
      !isAdminOrOwner &&
      court.proposedBy !== authUserId &&
      court.proposedBy !== currentUser?.handle
    ) {
      return false;
    }
    return true;
  });

  const pendingReviewCount = courts.filter(
    (c) => getCourtReviewStatus(c) === 'pending'
  ).length;
  const openReportsCount = reports.filter((r) => !r.resolved).length;
  const adminBadgeCount = pendingReviewCount + openReportsCount;

  const upcomingCount = sessions.filter(
    (s) =>
      s.status === 'upcoming' &&
      (s.myJoined || (currentUser && s.attendees.some((a) => a.id === currentUser.id)))
  ).length;

  const filteredCourts = visibleCourts.filter((court) => {
    const query = search.trim().toLowerCase();
    const matchesText =
      court.name.toLowerCase().includes(query) ||
      court.neighborhood.toLowerCase().includes(query);

    if (!matchesText) return false;
    if (filter === 'futbol') return court.sport === 'futbol' || court.sport === 'ambos';
    if (filter === 'basket') return court.sport === 'basket' || court.sport === 'ambos';
    if (filter === 'activo') return Boolean(getNextSession(court.id));
    return true;
  });

  const courtsForMap = filteredCourts.map((court) => {
    const next = getNextSession(court.id);
    return {
      ...court,
      hasActiveGame: Boolean(next),
      activePlayers: next ? next.attendeeCount ?? next.attendees.length : 0,
    };
  });

  const selectedCourt =
    filteredCourts.find((c) => c.id === selectedCourtId) || filteredCourts[0] || null;
  const selectedSession = selectedCourt ? getNextSession(selectedCourt.id) : null;
  const selectedStatusMeta = selectedCourt ? getStatusMeta(selectedCourt.liveStatus) : null;

  const detailCourt = courts.find((c) => c.id === detailCourtId) || null;
  const detailSession = detailCourt ? getNextSession(detailCourt.id) : null;

  useEffect(() => {
    const sid = detailSession?.id || null;
    activeDetailSessionIdRef.current = sid;
    if (!sid || !UUID_RE.test(sid) || !authUserId) return;
    refreshSessionRoster(sid);
  }, [detailSession?.id, authUserId, refreshSessionRoster]);

  const detailInviteFrom =
    detailSession && inviteContext?.sessionId === detailSession.id
      ? inviteContext.inviterName
      : null;

  const friendIds = friends.map((f) => f.id);

  const authSession = authSessionId
    ? sessions.find((s) => s.id === authSessionId) || null
    : null;
  const authCourt = authSession
    ? courts.find((c) => c.id === authSession.courtId) || null
    : null;
  const authInviterName =
    authSession && inviteContext?.sessionId === authSession.id
      ? inviteContext.inviterName
      : null;

  return (
    <div className="relative mx-auto h-screen w-full max-w-md overflow-hidden bg-surface-subtle shadow-2xl">
      {/* PESTAÑA 1: MAPA VIVO */}
      {activeTab === 'mapa' && (
        <div className="relative h-full w-full">
          <LiveMap
            courts={courtsForMap}
            selectedCourtId={selectedCourt?.id}
            onSelectCourt={setSelectedCourtId}
          />

          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-3">
            <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-outline-soft bg-surface px-4 py-2.5 shadow-float">
              <span className="material-symbols-outlined text-[20px] text-ink-muted">
                search
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cancha o colonia"
                className="w-full bg-transparent text-sm font-medium text-ink outline-none placeholder:text-ink-muted"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  aria-label="Limpiar búsqueda"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-container text-ink-muted hover:text-ink"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              )}
            </div>

            <div className="no-scrollbar pointer-events-auto flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
              {FILTER_CHIPS.map((chip) => {
                const isActive = filter === chip.id;
                return (
                  <button
                    key={chip.id}
                    onClick={() => setFilter(chip.id)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold shadow-soft transition ${
                      isActive
                        ? 'bg-ink text-white'
                        : 'border border-outline-soft bg-surface text-ink hover:bg-surface-container'
                    }`}
                  >
                    <span className={`material-symbols-outlined text-[15px] ${isActive ? 'filled' : ''}`}>
                      {chip.icon}
                    </span>
                    {chip.label}
                  </button>
                );
              })}
            </div>

            <div className="pointer-events-auto flex items-center justify-between gap-2">
              {currentUser ? (
                <div className="flex items-center gap-2 rounded-full border border-outline-soft bg-surface/95 px-3 py-1.5 shadow-soft backdrop-blur">
                  <span
                    className={`material-symbols-outlined text-[16px] ${
                      wantToPlayToday ? 'filled text-emerald-soccer' : 'text-ink-muted'
                    }`}
                  >
                    bolt
                  </span>
                  <span className="text-xs font-bold text-ink">Hoy quiero jugar</span>
                  <button
                    onClick={handleToggleWantToPlay}
                    aria-label="Activar modo Hoy quiero jugar"
                    className={`relative h-5 w-10 rounded-full transition ${
                      wantToPlayToday ? 'bg-emerald-soccer' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
                        wantToPlayToday ? 'left-[22px]' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowWelcome(true)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ink px-3.5 py-1.5 text-xs font-bold text-white shadow-float transition active:scale-95"
                >
                  <span className="material-symbols-outlined text-[15px] text-emerald-soccer">
                    login
                  </span>
                  Entrar / Registrarse
                </button>
              )}

              <button
                onClick={() =>
                  currentUser ? setIsAddCourtOpen(true) : handleRequireAuth(null)
                }
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-outline-soft bg-surface/95 px-3 py-1.5 text-xs font-extrabold text-ink shadow-float backdrop-blur transition active:scale-95"
              >
                <span className="material-symbols-outlined text-[16px] text-emerald-soccer">
                  add_location_alt
                </span>
                Cancha
              </button>
            </div>
          </div>

          <div className="absolute inset-x-0 bottom-[70px] z-20 px-3.5">
            {isLoadingData ? (
              <div className="flex items-center justify-center gap-2.5 rounded-card border border-outline-soft bg-surface p-4 shadow-float">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-soccer border-t-transparent" />
                <p className="text-sm font-bold text-ink">Cargando canchas en vivo...</p>
              </div>
            ) : dataError ? (
              <div className="rounded-card border border-red-200 bg-surface p-4 text-center shadow-float">
                <span className="material-symbols-outlined text-2xl text-red-600">
                  cloud_off
                </span>
                <p className="mt-1 text-sm font-bold text-ink">{dataError}</p>
                <button
                  onClick={() => loadPublicData({ silent: false })}
                  className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-ink px-4 py-1.5 text-xs font-extrabold text-white transition active:scale-95"
                >
                  <span className="material-symbols-outlined text-[15px]">refresh</span>
                  Reintentar
                </button>
              </div>
            ) : selectedCourt ? (
              <div className="rounded-card border border-outline-soft bg-surface p-3.5 shadow-float">
                <div className="flex items-start gap-3">
                  <div
                    className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${
                      selectedCourt.sport === 'ambos'
                        ? 'bg-ink text-white'
                        : selectedCourt.sport === 'basket'
                        ? 'bg-orange-tint text-orange-deep'
                        : 'bg-emerald-tint text-emerald-deep'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[28px]">
                      {selectedCourt.sport === 'ambos'
                        ? 'stadium'
                        : selectedCourt.sport === 'basket'
                        ? 'sports_basketball'
                        : 'sports_soccer'}
                    </span>
                    {selectedCourt.verified && (
                      <span className="material-symbols-outlined filled absolute -bottom-1 -right-1 rounded-full bg-surface text-[16px] text-emerald-soccer">
                        verified
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="truncate font-display text-[15px] font-bold text-ink">
                        {selectedCourt.name}
                      </h2>
                      <span className="shrink-0 font-mono text-[11px] font-bold text-ink-muted">
                        {selectedCourt.distance}
                      </span>
                    </div>

                    <p
                      className={`mt-0.5 flex items-center gap-1 text-xs font-semibold ${
                        selectedStatusMeta?.tone === 'warn'
                          ? 'text-amber-800'
                          : selectedCourt.sport === 'basket'
                          ? 'text-orange-deep'
                          : selectedCourt.sport === 'ambos'
                          ? 'text-ink'
                          : 'text-emerald-deep'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        {selectedStatusMeta?.icon}
                      </span>
                      <span className="truncate">
                        {selectedSession
                          ? `${selectedCourt.liveStatus} • ${selectedSession.time} • ${
                              selectedSession.attendeeCount ?? selectedSession.attendees.length
                            }/${selectedSession.maxPlayers}`
                          : `${selectedCourt.liveStatus} • Sin retas hoy`}
                      </span>
                    </p>

                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {!selectedCourt.verified && selectedCourt.reviewStatus === 'pending' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-900 ring-1 ring-amber-200">
                          <span className="material-symbols-outlined text-[12px]">
                            hourglass_top
                          </span>
                          En revisión
                        </span>
                      )}
                      {selectedCourt.attributes.slice(0, 2).map((attr) => (
                        <span
                          key={attr}
                          className="inline-flex items-center gap-1 rounded-full bg-surface-container px-2 py-0.5 text-[10px] font-semibold text-ink-muted"
                        >
                          <span className="material-symbols-outlined text-[12px]">
                            {getAttributeIcon(attr)}
                          </span>
                          {attr}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    onClick={() => setDetailCourtId(selectedCourt.id)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-soccer py-2.5 text-sm font-extrabold text-ink transition active:scale-[0.98]"
                  >
                    {selectedSession ? 'Ver cancha y asistencia' : 'Ver cancha'}
                    <span className="material-symbols-outlined text-[17px]">
                      chevron_right
                    </span>
                  </button>
                  <a
                    href={getDirectionsUrl(selectedCourt.lat, selectedCourt.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Cómo llegar a ${selectedCourt.name}`}
                    className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full border border-outline-soft bg-surface-container text-ink transition hover:bg-slate-200 active:scale-95"
                  >
                    <span className="material-symbols-outlined text-[20px]">near_me</span>
                  </a>
                </div>
              </div>
            ) : (
              <div className="rounded-card border border-outline-soft bg-surface p-4 text-center shadow-float">
                <span className="material-symbols-outlined text-2xl text-ink-muted">search</span>
                <p className="mt-1 text-sm font-bold text-ink">
                  No encontramos canchas con ese filtro
                </p>
                <div className="mt-2.5 flex items-center justify-center gap-3">
                  <button
                    onClick={() => {
                      setSearch('');
                      setFilter('todos');
                    }}
                    className="text-xs font-bold text-ink-muted underline"
                  >
                    Limpiar filtros
                  </button>
                  <button
                    onClick={() =>
                      currentUser ? setIsAddCourtOpen(true) : handleRequireAuth(null)
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-soccer px-3 py-1.5 text-xs font-extrabold text-ink"
                  >
                    <span className="material-symbols-outlined text-[15px]">
                      add_location_alt
                    </span>
                    Registrar cancha
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PESTAÑA 2: MIS RETAS */}
      {activeTab === 'retas' &&
        (currentUser ? (
          <MySessionsScreen
            courts={courts}
            sessions={sessions}
            currentUser={currentUser}
            onOpenCourtDetail={setDetailCourtId}
            onOpenCreate={() => handleOpenCreateForCourt(null)}
            onGoToMap={() => setActiveTab('mapa')}
            onToggleAttendance={handleToggleAttendance}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center bg-surface-subtle px-6 pb-20 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-container text-ink-muted">
              <span className="material-symbols-outlined text-[32px]">event_note</span>
            </div>
            <h1 className="mt-4 font-display text-xl font-extrabold text-ink">
              Tus retas
            </h1>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-ink-muted">
              Crea tu perfil o inicia sesión para apartar lugar, organizar retas y ver tu historial de partidos.
            </p>
            <button
              onClick={() => setShowWelcome(true)}
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-emerald-soccer px-5 py-2.5 text-sm font-extrabold text-ink shadow-soft transition active:scale-95"
            >
              <span className="material-symbols-outlined text-[18px]">login</span>
              Entrar o registrarme
            </button>
          </div>
        ))}

      {/* PESTAÑA 3: PASAPORTE DEPORTIVO */}
      {activeTab === 'pasaporte' &&
        (currentUser ? (
          <PassportScreen
            onUpdateProfile={handleUpdateProfile}
            currentUser={currentUser}
            courts={visibleCourts.filter((c) => getCourtReviewStatus(c) === 'approved')}
            wantToPlayToday={wantToPlayToday}
            friendsCount={friends.length}
            pendingRequestsCount={friendRequests.length}
            pendingAdminCount={adminBadgeCount}
            onToggleWantToPlay={handleToggleWantToPlay}
            onTogglePrivacy={handleTogglePrivacy}
            onOpenCourtDetail={setDetailCourtId}
            onOpenFriends={() => handleOpenFriends(null)}
            onOpenAdmin={() => setIsAdminOpen(true)}
            onOpenAvatarShop={() => setIsAvatarShopOpen(true)}
            onGoToMap={() => setActiveTab('mapa')}
            onSignOut={handleSignOut}
            onDeleteAccount={handleDeleteAccount}
            onSwitchDemoRole={null}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center bg-surface-subtle px-6 pb-20 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-container text-ink-muted">
              <span className="material-symbols-outlined text-[32px]">badge</span>
            </div>
            <h1 className="mt-4 font-display text-xl font-extrabold text-ink">
              Tu Pasaporte Deportivo
            </h1>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-ink-muted">
              Inicia sesión para guardar tus check-ins verificados, sellos de canchas descubiertas, insignias y amigos.
            </p>
            <button
              onClick={() => setShowWelcome(true)}
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-emerald-soccer px-5 py-2.5 text-sm font-extrabold text-ink shadow-soft transition active:scale-95"
            >
              <span className="material-symbols-outlined text-[18px]">login</span>
              Crear perfil o entrar
            </button>
          </div>
        ))}

      {/* DETALLE DE CANCHA */}
      {detailCourt && (
        <CourtDetailScreen
          court={detailCourt}
          session={detailSession}
          currentUser={currentUser}
          friendIds={friendIds}
          inviteFrom={detailInviteFrom}
          onBack={() => setDetailCourtId(null)}
          onToggleAttendance={handleToggleAttendance}
          onUpdateStatus={handleUpdateCourtStatus}
          onCheckIn={handleCheckIn}
          onCreateHere={handleOpenCreateForCourt}
          onApproveCourt={handleApproveCourt}
          onOpenAdmin={() => setIsAdminOpen(true)}
          onReport={(court) => setReportTargetCourt(court)}
          onOpenFriends={handleOpenFriends}
          onRequireAuth={(sid) => handleRequireAuth(sid, false)}
          onTestAsGuest={null}
        />
      )}

      {/* FORMULARIO: ARMAR RETA */}
      {isCreateOpen && currentUser && (
        <CreateSessionScreen
          courts={visibleCourts}
          sessions={sessions}
          initialCourtId={createCourtId}
          onClose={() => {
            setIsCreateOpen(false);
            setCreateCourtId(null);
          }}
          onCreate={handleCreateSession}
        />
      )}

      {/* FORMULARIO: REGISTRAR CANCHA */}
      {isAddCourtOpen && currentUser && (
        <AddCourtScreen
          onClose={() => setIsAddCourtOpen(false)}
          onSubmit={handleAddCourt}
        />
      )}

      {/* AMIGOS Y RED DEPORTIVA */}
      {isFriendsOpen && currentUser && (
        <FriendsScreen
          currentUser={currentUser}
          courts={visibleCourts}
          sessions={sessions}
          initialSessionId={friendsSessionId}
          friends={friends}
          friendRequests={friendRequests}
          suggestedUsers={suggestedUsers}
          sentRequestIds={sentRequestIds}
          invitedBySession={invitedBySession}
          onClose={() => {
            setIsFriendsOpen(false);
            setFriendsSessionId(null);
          }}
          onAcceptRequest={handleAcceptFriend}
          onRejectRequest={handleRejectFriend}
          onSendRequest={handleSendFriendRequest}
          onToggleInvite={handleToggleInvite}
        />
      )}

      {/* PANEL DE ADMINISTRACIÓN */}
      {isAdminOpen && currentUser && (
        <AdminPanelScreen
          currentUser={currentUser}
          courts={courts}
          reports={reports}
          managedUsers={managedUsers}
          auditLogs={auditLogs}
          onClose={() => setIsAdminOpen(false)}
          onApproveCourt={handleApproveCourt}
          onRejectCourt={handleRejectCourt}
          onUpdateCourt={handleAdminUpdateCourt}
          onDeleteCourt={handleAdminDeleteCourt}
          onResolveCourtReports={handleResolveCourtReports}
          onChangeUserRole={handleChangeUserRole}
          onToggleSuspendUser={handleToggleSuspendUser}
        />
      )}

      {/* AVATAR Y TIENDA */}
      {isAvatarShopOpen && currentUser && (
        <AvatarShopScreen
          isOpen={isAvatarShopOpen}
          currentUser={currentUser}
          onClose={() => setIsAvatarShopOpen(false)}
          onProfileUpdated={handleAvatarProfileUpdated}
        />
      )}

      {/* MODAL: REGISTRO / INICIO POR INVITACIÓN */}
      {isAuthModalOpen && (
        <InviteJoinScreen
          court={authCourt}
          session={authSession}
          inviterName={authInviterName}
          initialShowEmail={authInitialShowEmail}
          initialStep={authForceProfileStep ? 'profile' : 'auth'}
          authenticatedEmail={authEmail}
          onComplete={handleCompleteInvite}
          onChangeAccount={handleSignOut}
          onBack={handleCloseAuthModal}
          onSkipToMap={handleSkipInviteToMap}
        />
      )}

      {/* BOTTOM SHEET: REPORTAR CANCHA O RETA */}
      {!showWelcome && reportTargetCourt && (
        <ReportSheet
          isOpen={true}
          targetLabel={reportTargetCourt.name || ''}
          onClose={() => setReportTargetCourt(null)}
          onSubmit={handleSubmitReport}
        />
      )}

      {/* PANTALLA INICIAL: BIENVENIDA / LOGIN */}
      {showWelcome && !isCheckingAuth && (
        <WelcomeAuthScreen
          onContinueGoogle={() => handleWelcomeAuth('google')}
          onContinueApple={() => handleWelcomeAuth('apple')}
          onContinueEmail={() => handleWelcomeAuth('email')}
          onExploreGuest={() => setShowWelcome(false)}
          onQuickRoleLogin={null}
        />
      )}

      {/* Aviso breve (toast) encima de todas las pantallas */}
      {toastMsg && (
        <div className="pointer-events-none absolute inset-x-0 top-16 z-[80] flex justify-center px-4">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-xs font-bold text-white shadow-float">
            <span className="material-symbols-outlined filled text-[16px] text-emerald-soccer">
              check_circle
            </span>
            {toastMsg}
          </div>
        </div>
      )}

      <BottomNav
        activeTab={activeTab}
        onChange={setActiveTab}
        upcomingCount={upcomingCount}
      />
    </div>
  );
}