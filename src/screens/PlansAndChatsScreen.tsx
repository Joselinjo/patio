import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  Linking,
  Share,
  Image,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { useAuth } from '../context/AuthContext';
import {
  INITIAL_PLANNED_EVENTS,
  INITIAL_EVENT_PASSPORT,
  getMergedPassportBadges,
} from '../constants/plannedEvents';
import { PlannedEvent, EventAttendee, AttendedEventBadge, BurstPost, CampusId } from '../types';
import { CAMPUSES } from '../constants/campuses';
import {
  subscribeToMyPlannedEvents,
  fetchPopularZaguanEvents,
  fetchAllZaguanEvents,
  getEventWebUrl,
} from '../services/zaguanEventsService';
import { ZaguanUnifiedAuthModal } from '../components/ZaguanUnifiedAuthModal';
import { EventAttendeesModal } from '../components/EventAttendeesModal';
import { CreateBurstModal } from '../components/CreateBurstModal';
import { EventPassportSection } from '../components/EventPassportSection';
import { PatioAdBanner } from '../components/PatioAdBanner';
import { PostCommentsModal } from '../components/PostCommentsModal';
import { CampusSelectModal } from '../components/CampusSelectModal';
import { reactToPost } from '../services/postsService';
import {
  subscribeToLocalPlans,
  getLocalCreatedPlansSync,
  saveLocalCreatedPlan,
  deleteLocalCreatedPlan,
  updateLocalPlanReactions,
  formatCategory,
  isPlanFromPatio,
  toggleAttendZaguanSync,
  isPostAttendedSync,
  sharePrivatePlanInvitation,
} from '../services/localPlansService';
import { MyPlansModal, parseEventDate } from '../components/MyPlansModal';
import { ZaguanEventCard } from '../components/ZaguanEventCard';
import { checkZaguanAccount } from '../services/zaguanAuthService';
import { JoinPrivatePlanModal } from '../components/JoinPrivatePlanModal';
import { SmartEmbedCard } from '../components/SmartEmbedCard';
import { getWhatsAppLink, getInstagramLink } from '../utils/smartEmbeds';
import { shareSmartEvent } from '../services/smartLinkService';
import { DEMO_MODE } from '../config/demo';
import { openZaguan, ZAGUAN_AGENDA_URL } from '../config/zaguanLinks';

interface PlansAndChatsScreenProps {
  initialMode?: 'attending' | 'my_plans' | 'passport' | 'chats';
  onNavigateToPlans?: () => void;
}

export const PlansAndChatsScreen: React.FC<PlansAndChatsScreenProps> = ({
  initialMode = 'my_plans',
  onNavigateToPlans,
}) => {
  const { profile, saveProfile } = useProfile();
  const { currentUser, isLoggedIn } = useAuth();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === 'web';
  const isMobile = !isWeb || width < 768;
  const isNarrow = isMobile;
  const isUserLoggedIn = Boolean(
    currentUser ||
    (isLoggedIn && profile?.alias && profile.alias !== 'Invitado' && profile?.onboardingCompleted)
  );
  const isZaguanLinked = Boolean((profile?.isZaguanLinked && isUserLoggedIn) || currentUser);
  const userCampus = CAMPUSES.find((c) => c.id === (profile?.campusId || 'fuentenueva')) || CAMPUSES[0];

  const resolvedInitialMode = initialMode === 'chats' ? 'my_plans' : initialMode;
  const [activeMode, setActiveMode] = useState<'attending' | 'my_plans' | 'passport'>(resolvedInitialMode);

  useEffect(() => {
    if (initialMode) {
      setActiveMode(initialMode === 'chats' ? 'my_plans' : initialMode);
    }
  }, [initialMode]);

  const [zaguanEvents, setZaguanEvents] = useState<PlannedEvent[]>([]);
  const [localPlans, setLocalPlans] = useState<PlannedEvent[]>(() => getLocalCreatedPlansSync());
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [showMyPlansModal, setShowMyPlansModal] = useState(false);
  const [showCampusSelectModal, setShowCampusSelectModal] = useState(false);
  const [showJoinCodeModal, setShowJoinCodeModal] = useState(false);
  const [eventPassport, setEventPassport] = useState<AttendedEventBadge[]>(() =>
    getMergedPassportBadges(profile?.stamps || [], profile)
  );

  useEffect(() => {
    setEventPassport(getMergedPassportBadges(profile?.stamps || [], profile));
  }, [profile?.stamps, profile?.isZaguanLinked]);

  // Modals for Social FOMO and Private Plans
  const [attendeesEvent, setAttendeesEvent] = useState<PlannedEvent | null>(null);
  const [showCreatePlanModal, setShowCreatePlanModal] = useState(false);
  const [selectedPostForComments, setSelectedPostForComments] = useState<BurstPost | null>(null);

  // Auth & Verification Modals
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [pendingPlanToJoin, setPendingPlanToJoin] = useState<PlannedEvent | null>(null);

  useEffect(() => {
    if (isUserLoggedIn && pendingPlanToJoin) {
      saveLocalCreatedPlan({
        ...pendingPlanToJoin,
        isConfirmedByMe: true,
      }).then(() => {
        Alert.alert(
          '¡Plan guardado!',
          `Te has unido con éxito a "${pendingPlanToJoin.title}".`
        );
        setPendingPlanToJoin(null);
      });
    }
  }, [isUserLoggedIn, pendingPlanToJoin]);

  useEffect(() => {
    if (currentUser?.email && profile && !profile.isZaguanLinked && currentUser.uid) {
      saveProfile({ isZaguanLinked: true });
    }
  }, [currentUser?.email, currentUser?.uid, profile?.isZaguanLinked]);

  // Escuchar en tiempo real los planes creados localmente en Patio
  useEffect(() => {
    const unsubscribe = subscribeToLocalPlans((newLocalPlans) => {
      setLocalPlans(newLocalPlans);
    });
    return unsubscribe;
  }, []);

  // Mis Planes: si el usuario no ha iniciado sesión, no tiene planes asociados
  const zaguanEventIdsSet = useMemo(() => {
    return new Set(zaguanEvents.map((e) => e.id));
  }, [zaguanEvents]);

  // Mis Planes: separa planes próximos activos de planes del historial pasados
  const { upcomingPlans, pastPlans, myPlans } = useMemo(() => {
    if (!isUserLoggedIn) {
      return { upcomingPlans: [], pastPlans: [], myPlans: [] };
    }
    const confirmedZaguan = zaguanEvents.filter((evt) => evt.isConfirmedByMe === true);
    const confirmedLocal = localPlans.filter((evt) => evt.isConfirmedByMe !== false);

    const seenIds = new Set<string>();
    const combined: PlannedEvent[] = [];
    for (const item of [...confirmedLocal, ...confirmedZaguan]) {
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        combined.push(item);
      }
    }

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const upcoming: PlannedEvent[] = [];
    const past: PlannedEvent[] = [];

    for (const item of combined) {
      const isFromZaguan = !isPlanFromPatio(item);
      const isStillInZaguan = zaguanEventIdsSet.has(item.id);

      let rawDateObj: Date | null = null;
      if (item.rawDate) {
        rawDateObj = item.rawDate instanceof Date ? item.rawDate : new Date(item.rawDate);
        if (isNaN(rawDateObj.getTime())) rawDateObj = null;
      }

      let createdDateObj: Date | null = null;
      if (item.createdAt) {
        const cd = new Date(item.createdAt);
        if (!isNaN(cd.getTime())) createdDateObj = cd;
      }

      // Determinar la fecha real del evento para saber con precisión si ya ha pasado
      let eventDate: Date | null = rawDateObj;
      if (!eventDate && createdDateObj && createdDateObj.getTime() < startOfToday.getTime()) {
        const dateStr = (item.dateFormatted || item.time || '').trim().toLowerCase();
        // Si no tiene indicación explícita de fecha futura y fue creado en un día anterior (o decía 'Hoy'),
        // pertenece al día en el que se creó.
        const hasFutureKeyword =
          dateStr.includes('mañana') ||
          dateStr.includes('manana') ||
          /\d{1,2}[\/\-]\d{1,2}/.test(dateStr) ||
          /(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)/i.test(dateStr);
        if (!hasFutureKeyword) {
          eventDate = new Date(createdDateObj.getFullYear(), createdDateObj.getMonth(), createdDateObj.getDate());
        }
      }
      if (!eventDate) {
        eventDate = parseEventDate(item);
      }

      const isDatePast = Boolean(eventDate && eventDate.getTime() < startOfToday.getTime());

      // Si su fecha ya pasó, o si es un evento de Zaguán que ya fue purgado de la BD activa de Zaguán:
      const isPast = isDatePast || (isFromZaguan && !isStillInZaguan);

      if (isPast) {
        const cleanDateFormatted =
          (item.dateFormatted?.toLowerCase() === 'hoy' || !item.dateFormatted)
            ? 'Finalizado'
            : item.dateFormatted;

        past.push({
          ...item,
          rawDate: eventDate || item.rawDate,
          dateFormatted: cleanDateFormatted,
          time: cleanDateFormatted === 'Finalizado' ? '' : item.time,
          // Cero coste de imágenes en el historial (sin imágenes ni fallbacks)
          imageUrl: undefined,
          // En planes pasados de Patio y Zaguán, quitamos los enlaces que ya habrán caducado
          smartEmbedUrl: undefined,
          smartEmbedProvider: undefined,
          contactMethod: 'none',
          contactValue: undefined,
          url: undefined,
          sourceUrl: undefined,
          invitationCode: undefined,
        });
      } else {
        upcoming.push(item);
      }
    }

    return {
      upcomingPlans: upcoming,
      pastPlans: past,
      myPlans: [...upcoming, ...past],
    };
  }, [isUserLoggedIn, localPlans, zaguanEvents, zaguanEventIdsSet]);

  const handleOpenCreatePlan = () => {
    if (!isUserLoggedIn) {
      setShowAuthModal(true);
      return;
    }
    setShowCreatePlanModal(true);
  };

  const handleToggleAttendance = async (event: PlannedEvent, targetState?: boolean) => {
    if (!isUserLoggedIn) {
      setShowAuthModal(true);
      return;
    }
    const currentlyAttending = isPostAttendedSync(event.id);
    const newConfirmed = typeof targetState === 'boolean' ? targetState : !currentlyAttending;

    if (isPlanFromPatio(event)) {
      if (!newConfirmed) {
        await deleteLocalCreatedPlan(event.id);
      } else {
        await saveLocalCreatedPlan({ ...event, isConfirmedByMe: true });
      }
      setLocalPlans((prev) =>
        prev.map((e) => {
          if (e.id === event.id) {
            const baseCount = e.attendeesCount ?? e.attendingCampusDucks ?? 0;
            const nextCount = newConfirmed
              ? baseCount + 1
              : Math.max(0, baseCount - 1);
            return {
              ...e,
              isConfirmedByMe: newConfirmed,
              attendeesCount: nextCount,
              attendingCampusDucks: nextCount,
            };
          }
          return e;
        })
      );
    } else {
      await toggleAttendZaguanSync(event.id, newConfirmed, { ...event, isConfirmedByMe: newConfirmed });
      setZaguanEvents((prev) =>
        prev.map((e) => {
          if (e.id === event.id) {
            const baseCount = e.attendeesCount ?? e.attendingCampusDucks ?? 0;
            const nextCount = newConfirmed
              ? baseCount + 1
              : Math.max(0, baseCount - 1);
            return {
              ...e,
              isConfirmedByMe: newConfirmed,
              attendeesCount: nextCount,
              attendingCampusDucks: nextCount,
            };
          }
          return e;
        })
      );
    }
  };

  const handleOpenComments = (evt: PlannedEvent) => {
    if (!isUserLoggedIn) {
      setShowAuthModal(true);
      return;
    }
    const post: BurstPost = {
      id: evt.id,
      authorAlias: evt.hostAlias || profile?.alias || 'Yo',
      authorAvatarId: 'classic-duck',
      campusId: evt.myCampus || profile?.campusId || 'fuentenueva',
      userRole: profile?.userRole || 'student',
      content: (evt.content && evt.content.trim() !== evt.title.trim()) ? evt.content : '',
      bgTheme: evt.bgTheme || 'amber',
      reactions: evt.reactions || { cuacks: 1, fire: 0, skull: 0, coffee: 0 },
      commentsCount: evt.commentsCount || 0,
      timeAgo: evt.dateFormatted || 'Hoy',
      reportsCount: 0,
      planTitle: evt.title,
      planLocation: evt.venueName || evt.location,
      planTime: evt.time || evt.dateFormatted,
      planCategory: evt.category,
      attendeesCount: evt.attendeesCount ?? evt.attendingCampusDucks ?? 1,
      isAttendingByMe: true,
      mediaUrl: (evt as any).mediaUrl || evt.imageUrl,
      poll: evt.poll,
    };
    setSelectedPostForComments(post);
  };

  const handleReaction = async (
    postId: string,
    reactionType: 'cuacks' | 'fire' | 'skull' | 'coffee'
  ) => {
    if (!isUserLoggedIn) {
      setShowAuthModal(true);
      return;
    }
    const currentPlan =
      localPlans.find((p) => p.id === postId) ||
      zaguanEvents.find((p) => p.id === postId) ||
      myPlans.find((p) => p.id === postId);
    const already = currentPlan?.userReactions?.includes(reactionType);
    const delta = already ? -1 : 1;

    setLocalPlans((prev) =>
      prev.map((e) => {
        if (e.id !== postId) return e;
        const currentReactions = e.reactions || { cuacks: 0, fire: 0, skull: 0, coffee: 0 };
        const newCount = Math.max(0, (currentReactions[reactionType] || 0) + delta);
        const newReactions = {
          ...currentReactions,
          [reactionType]: newCount,
        };
        const newUserReactions = already
          ? (e.userReactions || []).filter((r) => r !== reactionType)
          : [...(e.userReactions || []), reactionType];
        return {
          ...e,
          reactions: newReactions,
          userReactions: newUserReactions,
        };
      })
    );
    setZaguanEvents((prev) =>
      prev.map((e) => {
        if (e.id !== postId) return e;
        const currentReactions = e.reactions || { cuacks: 0, fire: 0, skull: 0, coffee: 0 };
        const newCount = Math.max(0, (currentReactions[reactionType] || 0) + delta);
        const newReactions = {
          ...currentReactions,
          [reactionType]: newCount,
        };
        const newUserReactions = already
          ? (e.userReactions || []).filter((r) => r !== reactionType)
          : [...(e.userReactions || []), reactionType];
        return {
          ...e,
          reactions: newReactions,
          userReactions: newUserReactions,
        };
      })
    );
    await updateLocalPlanReactions(postId, reactionType, delta);
    reactToPost(postId, reactionType, delta).catch(() => { });
  };

  // Explorar muestra exclusivamente los eventos universitarios oficiales de Zaguán
  const displayedEvents = useMemo(
    () => zaguanEvents.filter((e) => !isPlanFromPatio(e)),
    [zaguanEvents]
  );

  useEffect(() => {
    let isMounted = true;
    setLoadingEvents(true);

    // Cargar TODOS los eventos disponibles de Zaguán (activos, no cancelados y futuros)
    fetchAllZaguanEvents('all', currentUser?.uid)
      .then((allEvents) => {
        if (!isMounted) return;
        const pureZaguan = allEvents.filter((e) => !isPlanFromPatio(e)).map((e) => ({
          ...e,
          isConfirmedByMe: isPostAttendedSync(e.id) || Boolean(e.isConfirmedByMe),
        }));
        setZaguanEvents(pureZaguan);
        setLoadingEvents(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.warn('Error fetching all Zaguan events:', err);
        setZaguanEvents(INITIAL_PLANNED_EVENTS.filter((e) => !isPlanFromPatio(e)).map((e) => ({
          ...e,
          isConfirmedByMe: isPostAttendedSync(e.id) || Boolean(e.isConfirmedByMe),
        })));
        setLoadingEvents(false);
      });

    // Si el usuario tiene cuenta de Zaguán vinculada, escuchar en tiempo real sus confirmaciones
    let unsubscribe: (() => void) | undefined;
    if (isZaguanLinked && currentUser?.uid) {
      unsubscribe = subscribeToMyPlannedEvents(
        currentUser.uid,
        profile?.campusId,
        (myAttendedEvents) => {
          if (!isMounted) return;
          const attendedIds = new Set(myAttendedEvents.map((e) => e.id));
          setZaguanEvents((prev) =>
            prev.map((e) => ({
              ...e,
              isConfirmedByMe: attendedIds.has(e.id) || e.isConfirmedByMe,
            }))
          );
        }
      );
    }

    return () => {
      isMounted = false;
      if (unsubscribe) unsubscribe();
    };
  }, [isZaguanLinked, currentUser?.uid, profile?.campusId]);

  const handlePlanCreated = (newPlan: PlannedEvent) => {
    const fullPlan: PlannedEvent = {
      ...newPlan,
      isPatioPlan: true,
      isCreatedByMe: true,
      isConfirmedByMe: true,
      hostAlias: profile?.alias || 'Yo',
    };
    saveLocalCreatedPlan(fullPlan).catch(() => { });
    setLocalPlans((prev) => [fullPlan, ...prev.filter((p) => p.id !== fullPlan.id)]);
  };

  const handleOpenUpdatedInfo = async (event: PlannedEvent) => {
    const targetUrl = getEventWebUrl(event);
    if (!targetUrl) return;

    if (Platform.OS === 'web') {
      try {
        window.open(targetUrl, '_blank');
        return;
      } catch (err) {
        console.warn('Could not open in new window:', err);
      }
    }

    try {
      await Linking.openURL(targetUrl);
    } catch (err) {
      console.warn('Could not open external URL:', err);
    }
  };

  const handleShareEvent = async (event: PlannedEvent) => {
    await shareSmartEvent(event);
  };

  const handleFindPeople = (event: PlannedEvent) => {
    setAttendeesEvent(event);
  };



  return (
    <View style={[styles.safeArea, (!isWeb && isMobile) && { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar barStyle="dark-content" />

      {/* Header (Visible en Web móvil y desktop; en la app nativa móvil se usa el menú inferior de Mi Zona) */}
      {(isWeb || !isMobile) && (
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>
              {activeMode === 'attending'
                ? 'Explorar'
                : activeMode === 'my_plans'
                  ? 'Mis Planes'
                  : 'Pasaporte'}
            </Text>
            <Text style={styles.headerSubtitle}>
              {activeMode === 'attending'
                ? 'Eventos Importados de Zaguán'
                : activeMode === 'my_plans'
                  ? 'Planes Creados y Asistencias'
                  : 'Recuerdos y Sellos Adquiridos'}
            </Text>
          </View>

          <View style={styles.headerRightActions}>
            {/* Botón directo para abrir el Modal de Mis Planes */}
            <TouchableOpacity
              style={[styles.headerMyPlansBtn, !isUserLoggedIn && styles.headerMyPlansBtnDisabled]}
              onPress={() => {
                if (!isUserLoggedIn) {
                  setShowAuthModal(true);
                  return;
                }
                setShowMyPlansModal(true);
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="bookmark" size={14} color="#FFFFFF" />
              <Text style={styles.headerMyPlansBtnText}>Planes ({myPlans.length})</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Toggle Segment (Mis Planes vs. Pasaporte) - Solo en Android */}
      {!isWeb && isMobile && Platform.OS !== 'ios' && (
        <View style={styles.toggleContainer}>
          <TouchableOpacity
            style={[styles.toggleBtn, activeMode === 'my_plans' && styles.toggleBtnActive]}
            onPress={() => setActiveMode('my_plans')}
            activeOpacity={0.8}
          >
            <View style={styles.toggleBtnContent}>
              <Ionicons
                name={activeMode === 'my_plans' ? 'bookmark' : 'bookmark-outline'}
                size={14}
                color={activeMode === 'my_plans' ? THEME.colors.primary : '#64748B'}
              />
              <Text
                style={[styles.toggleLabel, activeMode === 'my_plans' && styles.toggleLabelActive]}
                numberOfLines={1}
              >
                Mis Planes
              </Text>
              <View style={[styles.badgePill, activeMode === 'my_plans' && styles.badgePillActive]}>
                <Text style={[styles.badgeText, activeMode === 'my_plans' && styles.badgeTextActive]}>
                  {myPlans.length}
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.toggleBtn, activeMode === 'passport' && styles.toggleBtnActive]}
            onPress={() => setActiveMode('passport')}
            activeOpacity={0.8}
          >
            <View style={styles.toggleBtnContent}>
              <Ionicons
                name={activeMode === 'passport' ? 'ribbon' : 'ribbon-outline'}
                size={14}
                color={activeMode === 'passport' ? '#F59E0B' : '#64748B'}
              />
              <Text
                style={[styles.toggleLabel, activeMode === 'passport' && styles.toggleLabelActive]}
                numberOfLines={1}
              >
                Pasaporte
              </Text>
              <View style={[styles.badgePill, activeMode === 'passport' && styles.badgePillActive]}>
                <Text style={[styles.badgeText, activeMode === 'passport' && styles.badgeTextActive]}>
                  {eventPassport.length}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* MODE 1: PLANEADO (ZAGUÁN EVENTS & MEETUPS) */}
      {activeMode === 'attending' && (
        <ScrollView
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: 130 + Math.max(insets.bottom, 16) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {!isZaguanLinked ? (
            <View style={styles.compactZaguanBanner}>
              <View style={styles.compactZaguanBannerLeft}>
                <Image
                  source={require('../../assets/zaguan-icon.png')}
                  style={styles.compactZaguanLogo}
                  resizeMode="contain"
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.compactZaguanTitle}>Zaguán • Eventos de Granada</Text>
                  <Text style={styles.compactZaguanSub} numberOfLines={1}>
                    {DEMO_MODE
                      ? 'Apúntate a estos eventos en la app de Zaguán.'
                      : 'Inicia sesión para sincronizar eventos y confirmar asistencia.'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.compactZaguanBtn}
                onPress={() => (DEMO_MODE ? openZaguan(ZAGUAN_AGENDA_URL) : setShowAuthModal(true))}
                activeOpacity={0.8}
              >
                <Ionicons name={DEMO_MODE ? 'open-outline' : 'log-in-outline'} size={14} color="#FFFFFF" />
                <Text style={styles.compactZaguanBtnText}>{DEMO_MODE ? 'Abrir Zaguán' : 'Conectar'}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.syncNotice}>
              <Ionicons name="checkmark-circle" size={16} color="#10B981" />
              <Text style={styles.syncNoticeText}>
                Sincronizado con <Text style={{ fontWeight: '700', color: '#0F172A' }}>{currentUser?.email}</Text>
              </Text>
            </View>
          )}

          {loadingEvents ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={THEME.colors.primary} />
              <Text style={styles.loadingText}>Cargando eventos de Zaguán...</Text>
            </View>
          ) : displayedEvents.length === 0 ? (
            <View style={styles.emptyEventsContainer}>
              <View style={{ marginBottom: 12 }}>
                <Ionicons name="calendar-outline" size={38} color="#94A3B8" />
              </View>
              <Text style={styles.emptyTitle}>Sin eventos próximos</Text>
              <Text style={styles.emptySubtitle}>
                No hay eventos programados en este momento. Vuelve a consultar pronto.
              </Text>
            </View>
          ) : null}

          {displayedEvents.map((evt) => (
            <ZaguanEventCard
              key={evt.id}
              event={evt}
              onToggleAttend={handleToggleAttendance}
              isLoggedIn={Boolean(currentUser || isLoggedIn)}
              onRequestAuth={() => setShowAuthModal(true)}
            />
          ))}

        </ScrollView>
      )}

      {/* MODE 2: MIS PLANES (IMPORTADOS DE ZAGUÁN + CREADOS EN PATIO) */}
      {activeMode === 'my_plans' && (
        <ScrollView
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: 130 + Math.max(insets.bottom, 16) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Top Banner Agenda */}
          <View style={[styles.myPlansBanner, isMobile && styles.myPlansBannerMobile]}>
            <View style={[styles.myPlansBannerTextWrap, isMobile && styles.myPlansBannerTextWrapMobile]}>
              <View style={styles.myPlansBannerTagRow}>
                <Ionicons name="calendar-outline" size={13} color={THEME.colors.primary} />
                <Text style={styles.myPlansBannerTagText}>TU AGENDA UNIVERSITARIA</Text>
              </View>
              <Text style={styles.myPlansBannerTitle}>Mis Planes Confirmados</Text>
              <Text style={styles.myPlansBannerSub}>
                Eventos a los que asistes y planes organizados por ti.
              </Text>
            </View>
            <View style={[styles.myPlansBannerRightActions, isMobile && styles.myPlansBannerRightActionsMobile]}>

              {userCampus && (
                <TouchableOpacity
                  style={[
                    styles.headerCampusPill,
                    !isUserLoggedIn && styles.headerCampusPillDisabled,
                  ]}
                  onPress={isUserLoggedIn ? () => setShowCampusSelectModal(true) : undefined}
                  disabled={!isUserLoggedIn}
                  activeOpacity={isUserLoggedIn ? 0.7 : 1}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  {userCampus.logo ? (
                    <Image
                      source={userCampus.logo}
                      style={[styles.campusLogoMini, !isUserLoggedIn && { opacity: 0.5 }]}
                      resizeMode="contain"
                    />
                  ) : (
                    <Ionicons name="location-outline" size={12} color={!isUserLoggedIn ? "#94A3B8" : "#64748B"} />
                  )}
                  <Text style={[styles.headerCampusText, !isUserLoggedIn && styles.headerCampusTextDisabled]}>
                    {userCampus.shortName}
                  </Text>
                  {isUserLoggedIn && (
                    <Ionicons name="chevron-down" size={11} color="#64748B" style={{ marginLeft: 1 }} />
                  )}
                </TouchableOpacity>
              )}

              {isMobile && (
                <TouchableOpacity
                  style={styles.joinCodeBannerBtn}
                  onPress={() => setShowJoinCodeModal(true)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="key-outline" size={13} color="#7C3AED" />
                  <Text style={styles.joinCodeBannerBtnText}>Código</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {myPlans.length === 0 ? (
            <View style={[styles.emptyMyPlansCard, isNarrow && { paddingHorizontal: 16, paddingVertical: 22 }]}>
              <Text style={styles.emptyMyPlansTitle}>
                {!isUserLoggedIn ? 'Tu espacio de planes universitarios' : 'Aún no tienes planes guardados'}
              </Text>
              <Text style={[styles.emptyMyPlansSubtitle, !isUserLoggedIn && { maxWidth: 460, marginBottom: 14 }]}>
                {!isUserLoggedIn
                  ? 'Al iniciar sesión desbloqueas el acceso a:'
                  : 'Explora los eventos de Zaguán para apuntarte, o crea tu propio plan para tu campus.'}
              </Text>

              {!isUserLoggedIn && (
                <View style={styles.guestSchemeContainer}>
                  <View style={styles.guestSchemeItem}>
                    <View style={[styles.guestSchemeIconBox, { backgroundColor: '#EFF6FF' }]}>
                      <Ionicons name="calendar" size={18} color="#2563EB" />
                    </View>
                    <View style={styles.guestSchemeContent}>
                      <Text style={styles.guestSchemeTitle}>Agenda Personal de Eventos</Text>
                      <Text style={styles.guestSchemeDesc}>
                        Seguimiento de eventos a los que marques tu asistencia.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.guestSchemeItem}>
                    <View style={[styles.guestSchemeIconBox, { backgroundColor: '#F5F3FF' }]}>
                      <Ionicons name="create-outline" size={18} color="#7C3AED" />
                    </View>
                    <View style={styles.guestSchemeContent}>
                      <Text style={styles.guestSchemeTitle}>Gestión de Planes</Text>
                      <Text style={styles.guestSchemeDesc}>
                        Crea y gestiona planes en tu campus, ya sean públicos o privados.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.guestSchemeItem}>
                    <View style={[styles.guestSchemeIconBox, { backgroundColor: '#ECFDF5' }]}>
                      <Ionicons name="people" size={18} color="#059669" />
                    </View>
                    <View style={styles.guestSchemeContent}>
                      <Text style={styles.guestSchemeTitle}>Comunidad Universitaria</Text>
                      <Text style={styles.guestSchemeDesc}>
                        Ve a planes con tus amigos y queda con ellos en el punto de encuentro.
                      </Text>
                    </View>
                  </View>
                </View>
              )}

              <View style={styles.emptyMyPlansActions}>
                {isUserLoggedIn ? (
                  <>
                    <TouchableOpacity
                      style={styles.emptyMyPlansPrimaryBtn}
                      onPress={() => {
                        setActiveMode('attending');
                        if (onNavigateToPlans) {
                          onNavigateToPlans();
                        }
                      }}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="search-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.emptyMyPlansPrimaryText} numberOfLines={1}>Explorar Eventos</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.emptyMyPlansSecondaryBtn}
                      onPress={handleOpenCreatePlan}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="add-circle-outline" size={16} color="#334155" />
                      <Text style={styles.emptyMyPlansSecondaryText} numberOfLines={1}>Publicar un Plan</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <TouchableOpacity
                      style={styles.emptyMyPlansPrimaryBtn}
                      onPress={() => {
                        setActiveMode('attending');
                        if (onNavigateToPlans) {
                          onNavigateToPlans();
                        }
                      }}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="search-outline" size={16} color="#FFFFFF" />
                      <Text style={styles.emptyMyPlansPrimaryText} numberOfLines={1}>Explorar Eventos</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>
          ) : (
            <>
              {upcomingPlans.length === 0 && pastPlans.length > 0 && (
                <View style={styles.noUpcomingNotice}>
                  <Ionicons name="calendar-outline" size={14} color="#64748B" />
                  <Text style={styles.noUpcomingNoticeText}>No tienes eventos próximos programados.</Text>
                </View>
              )}

              {upcomingPlans.map((evt: PlannedEvent, index: number) => {
              const showAdAfter = (index + 1) % 3 === 0 && index + 1 < myPlans.length;
              const isCreated = Boolean(
                evt.isCreatedByMe ||
                (profile?.alias && profile.alias !== 'Invitado' && evt.hostAlias === profile.alias) ||
                evt.isPrivate ||
                evt.id.startsWith('pe-user-')
              );
              const isPatioPlan = isPlanFromPatio(evt);
              const cardCampus = isPatioPlan
                ? (CAMPUSES.find((c) => c.id === evt.myCampus) || CAMPUSES.find((c) => c.id === profile?.campusId) || CAMPUSES[0])
                : null;
              const displayDateTime = evt.dateFormatted
                ? (evt.time && !evt.dateFormatted.includes(evt.time) ? `${evt.dateFormatted} • ${evt.time}` : evt.dateFormatted)
                : (evt.time || 'Hoy');
              const eyebrowText = `${formatCategory(evt.category).toUpperCase()} • ${(cardCampus?.shortName || (isPatioPlan ? 'PATIO' : 'TODA GRANADA')).toUpperCase()}`;
              const ticketTokens = displayDateTime
                .split('•')
                .map((item) => item.trim())
                .filter(Boolean);
              const ticketDayLabel = (ticketTokens[0] || displayDateTime).toUpperCase();
              const ticketTimeLabel = ticketTokens.length > 1 ? ticketTokens.slice(1).join(' • ') : '';

              return (
                <React.Fragment key={evt.id}>
                  <View style={styles.eventCard}>
                    <View style={[styles.eventCardInner, isNarrow && styles.eventCardInnerNarrow]}>
                      {/* En móvil / web móvil: Foto horizontal arriba sin recortar ni aplastar */}
                      {Boolean(evt.imageUrl) && isNarrow && (
                        <View style={styles.eventCardTopPhotoWrap}>
                          <Image
                            source={{ uri: evt.imageUrl }}
                            style={styles.eventCardPhotoBackdrop as any}
                            resizeMode="cover"
                            blurRadius={Platform.OS === 'web' ? 14 : 8}
                          />
                          <View style={styles.eventCardPhotoOverlay} />
                          <Image
                            source={{ uri: evt.imageUrl }}
                            style={styles.eventCardTopPhoto as any}
                            resizeMode="contain"
                          />
                        </View>
                      )}
                      <View style={styles.eventCardLeftCol}>
                        <View style={styles.eventCardHeader}>
                          <View style={styles.categoryRow}>
                            {isCreated ? (
                              <View style={[styles.patioBadge, evt.isPrivate && styles.patioBadgeAccent]}>
                                <Ionicons name={evt.isPrivate ? 'lock-closed-outline' : 'star'} size={10} color={evt.isPrivate ? '#8B1A2B' : '#334155'} />
                                <Text style={[styles.patioBadgeText, evt.isPrivate && styles.patioBadgeTextAccent]}>
                                  {evt.isPrivate ? 'Plan Privado' : 'Creado por ti'}
                                </Text>
                              </View>
                            ) : isPatioPlan ? (
                              <View style={styles.patioBadge}>
                                <Ionicons name="people" size={10} color="#334155" />
                                <Text style={styles.patioBadgeText}>
                                  Quedada Patio
                                </Text>
                              </View>
                            ) : (
                              <View style={styles.myPlansZaguanBadge}>
                                <Ionicons name="checkmark-circle" size={11} color="#334155" />
                                <Text style={styles.myPlansZaguanBadgeText}>De Zaguán</Text>
                              </View>
                            )}

                            {evt.isPrivate && evt.invitationCode && (
                              <TouchableOpacity
                                style={styles.codeHeaderBadge}
                                onPress={() => sharePrivatePlanInvitation(evt)}
                                activeOpacity={0.7}
                              >
                                <Ionicons name="key-outline" size={11} color="#334155" />
                                <Text style={styles.codeHeaderBadgeText}>
                                  Código: <Text style={{ fontWeight: '800' }}>{evt.invitationCode}</Text>
                                </Text>
                                <Ionicons name="share-social-outline" size={10} color="#334155" />
                              </TouchableOpacity>
                            )}
                          </View>

                          {cardCampus && (
                            <View style={[styles.campusPill, isNarrow && styles.campusPillNarrow]}>
                              {cardCampus.logo ? (
                                <Image source={cardCampus.logo} style={styles.campusLogoMini} resizeMode="contain" />
                              ) : (
                                <Ionicons name="location-outline" size={12} color="#64748B" />
                              )}
                              {!isNarrow && <Text style={styles.campusText}>{cardCampus.shortName}</Text>}
                            </View>
                          )}
                        </View>

                        <Text style={styles.eventEyebrow}>{eyebrowText}</Text>
                        <Text style={styles.eventTitle}>{evt.title}</Text>

                        {Boolean(evt.venueName || evt.location || displayDateTime) && (
                          <View style={styles.planMetaRow}>
                            {Boolean(evt.venueName || evt.location) && (
                              <View style={styles.planMetaItem}>
                                <Ionicons name="location-sharp" size={13} color="#64748B" />
                                <Text style={styles.planMetaText} numberOfLines={2}>
                                  {evt.venueName || evt.location}
                                </Text>
                              </View>
                            )}
                            {Boolean(displayDateTime) && (
                              <View style={styles.planTicketBlock}>
                                <Text style={styles.planTicketDay} numberOfLines={1}>
                                  {ticketDayLabel}
                                </Text>
                                {Boolean(ticketTimeLabel) && (
                                  <Text style={styles.planTicketTime} numberOfLines={1}>
                                    {ticketTimeLabel}
                                  </Text>
                                )}
                              </View>
                            )}
                          </View>
                        )}

                        {/* Descripción del Plan: solo para publicaciones de Patio */}
                        {Boolean(isPatioPlan && evt.content && evt.content.trim() !== (evt.title || '').trim()) && (
                          <Text style={styles.planContent}>{evt.content}</Text>
                        )}

                        {/* Enlace Inteligente de Plataforma Externa (Smart Embed: solo para embeds especiales o planes de Patio) */}
                        {Boolean(evt.smartEmbedUrl || (isPatioPlan && evt.url)) && (
                          <SmartEmbedCard url={evt.smartEmbedUrl || evt.url} />
                        )}

                        {isPatioPlan ? (
                          <View style={[styles.patioActionsContainer, isNarrow && { gap: 6 }]}>
                            {/* Compartir */}
                            <TouchableOpacity
                              style={[styles.actionSecondaryBtn, isNarrow && styles.actionSecondaryBtnNarrow]}
                              onPress={() => handleShareEvent(evt)}
                              activeOpacity={0.7}
                            >
                              <Ionicons name="share-social-outline" size={14} color="#0F172A" />
                              {!isNarrow && <Text style={styles.actionSecondaryText}>Compartir</Text>}
                            </TouchableOpacity>

                            {/* Contacto Directo 1-Clic: WhatsApp */}
                            {evt.contactMethod === 'whatsapp' && Boolean(evt.contactValue) && (
                              <TouchableOpacity
                                style={[styles.directContactBtn, styles.directContactBtnWhatsApp]}
                                onPress={async () => {
                                  const waUrl = getWhatsAppLink(evt.contactValue!, evt.title);
                                  try {
                                    if (Platform.OS === 'web' && typeof window !== 'undefined') {
                                      window.open(waUrl, '_blank');
                                      return;
                                    }
                                    await Linking.openURL(waUrl);
                                  } catch {
                                    Alert.alert('Error', 'No se pudo abrir WhatsApp');
                                  }
                                }}
                                activeOpacity={0.8}
                              >
                                <Ionicons name="logo-whatsapp" size={13} color="#FFFFFF" />
                                <Text style={styles.directContactBtnText}>WhatsApp</Text>
                              </TouchableOpacity>
                            )}

                            {/* Contacto Directo 1-Clic: Instagram */}
                            {evt.contactMethod === 'instagram' && Boolean(evt.contactValue) && (
                              <TouchableOpacity
                                style={[styles.directContactBtn, styles.directContactBtnInstagram]}
                                onPress={async () => {
                                  const instaUrl = getInstagramLink(evt.contactValue!);
                                  try {
                                    if (Platform.OS === 'web' && typeof window !== 'undefined') {
                                      window.open(instaUrl, '_blank');
                                      return;
                                    }
                                    await Linking.openURL(instaUrl);
                                  } catch {
                                    Alert.alert('Error', 'No se pudo abrir Instagram');
                                  }
                                }}
                                activeOpacity={0.8}
                              >
                                <Ionicons name="logo-instagram" size={13} color="#FFFFFF" />
                                <Text style={styles.directContactBtnText}>
                                  {isNarrow ? 'Insta' : `@${(evt.contactValue || '').replace(/^@/, '')}`}
                                </Text>
                              </TouchableOpacity>
                            )}

                            <View style={{ flex: 1 }} />

                            {/* Eliminar / Desapuntarme */}
                            <TouchableOpacity
                              style={[styles.unattendSmallBtn, isNarrow && styles.unattendSmallBtnNarrow]}
                              onPress={() => handleToggleAttendance(evt, false)}
                              activeOpacity={0.7}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            >
                              <Ionicons name="trash-outline" size={15} color="#EF4444" />
                            </TouchableOpacity>
                          </View>
                        ) : (() => {
                          const hasWebUrl = Boolean(getEventWebUrl(evt));
                          return (
                            <View style={styles.eventActions}>
                              <TouchableOpacity
                                style={[
                                  styles.actionSecondaryBtn,
                                  !hasWebUrl && styles.actionBtnDisabled,
                                  isNarrow && styles.actionSecondaryBtnNarrow,
                                ]}
                                onPress={hasWebUrl ? () => handleShareEvent(evt) : undefined}
                                activeOpacity={hasWebUrl ? 0.7 : 1}
                                disabled={!hasWebUrl}
                              >
                                <Ionicons name="share-social-outline" size={14} color={hasWebUrl ? "#0F172A" : "#94A3B8"} />
                                {!isNarrow && (
                                  <Text style={[styles.actionSecondaryText, !hasWebUrl && styles.actionTextDisabled]}>Compartir</Text>
                                )}
                              </TouchableOpacity>

                              <TouchableOpacity
                                style={[
                                  styles.actionPrimaryBtn,
                                  { flex: 1 },
                                  !hasWebUrl && styles.actionPrimaryBtnDisabled,
                                ]}
                                onPress={hasWebUrl ? () => handleOpenUpdatedInfo(evt) : undefined}
                                activeOpacity={hasWebUrl ? 0.8 : 1}
                                disabled={!hasWebUrl}
                              >
                                <Ionicons name="open-outline" size={14} color={hasWebUrl ? "#FFFFFF" : "#94A3B8"} />
                                <Text style={[styles.actionPrimaryText, !hasWebUrl && styles.actionTextDisabled]} numberOfLines={1}>
                                  INFO WEB
                                </Text>
                              </TouchableOpacity>

                              <TouchableOpacity
                                style={[styles.unattendSmallBtn, isNarrow && styles.unattendSmallBtnNarrow]}
                                onPress={() => handleToggleAttendance(evt, false)}
                                activeOpacity={0.7}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              >
                                <Ionicons name="trash-outline" size={15} color="#EF4444" />
                              </TouchableOpacity>
                            </View>
                          );
                        })()}
                      </View>

                      {/* En desktop: Foto a la derecha */}
                      {Boolean(evt.imageUrl) && !isNarrow && (
                        <View style={styles.eventCardRightPhotoWrap}>
                          <Image
                            source={{ uri: evt.imageUrl }}
                            style={styles.eventCardPhotoBackdrop as any}
                            resizeMode="cover"
                            blurRadius={Platform.OS === 'web' ? 14 : 8}
                          />
                          <View style={styles.eventCardPhotoOverlay} />
                          <Image
                            source={{ uri: evt.imageUrl }}
                            style={styles.eventCardRightPhoto as any}
                            resizeMode="contain"
                          />
                        </View>
                      )}
                    </View>
                  </View>
                  {showAdAfter && (
                    <PatioAdBanner slotIndex={Math.floor(index / 3)} />
                  )}
                </React.Fragment>
              );
            })}

            {pastPlans.length > 0 && (
              <View style={styles.historySectionHeader}>
                <View style={styles.historyDividerLine} />
                <View style={styles.historyBadgePill}>
                  <Ionicons name="time-outline" size={12} color="#64748B" style={{ marginRight: 4 }} />
                  <Text style={styles.historyBadgeText}>HISTORIAL ({pastPlans.length})</Text>
                </View>
                <View style={styles.historyDividerLine} />
              </View>
            )}

            {pastPlans.map((evt: PlannedEvent) => {
              const isCreated = Boolean(
                evt.isCreatedByMe ||
                (profile?.alias && profile.alias !== 'Invitado' && evt.hostAlias === profile.alias) ||
                evt.isPrivate ||
                evt.id.startsWith('pe-user-')
              );
              const isPatioPlan = isPlanFromPatio(evt);
              const cardCampus = isPatioPlan
                ? (CAMPUSES.find((c) => c.id === evt.myCampus) || CAMPUSES.find((c) => c.id === profile?.campusId) || CAMPUSES[0])
                : null;
              const displayDateTime = evt.dateFormatted || 'Finalizado';
              const eyebrowText = `${formatCategory(evt.category).toUpperCase()} • ${(cardCampus?.shortName || (isPatioPlan ? 'PATIO' : 'TODA GRANADA')).toUpperCase()}`;

              return (
                <React.Fragment key={evt.id}>
                  <View style={[styles.eventCard, styles.pastEventCard]}>
                    <View style={[styles.eventCardInner, isNarrow && styles.eventCardInnerNarrow]}>
                      <View style={styles.eventCardLeftCol}>
                        <View style={styles.eventCardHeader}>
                          <View style={styles.categoryRow}>
                            {isCreated ? (
                              <View style={[styles.patioBadge, evt.isPrivate && styles.patioBadgeAccent]}>
                                <Ionicons name={evt.isPrivate ? 'lock-closed-outline' : 'star'} size={10} color={evt.isPrivate ? '#8B1A2B' : '#334155'} />
                                <Text style={[styles.patioBadgeText, evt.isPrivate && styles.patioBadgeTextAccent]}>
                                  {evt.isPrivate ? 'Plan Privado' : 'Creado por ti'}
                                </Text>
                              </View>
                            ) : isPatioPlan ? (
                              <View style={styles.patioBadge}>
                                <Ionicons name="people" size={10} color="#334155" />
                                <Text style={styles.patioBadgeText}>
                                  Quedada Patio
                                </Text>
                              </View>
                            ) : (
                              <View style={styles.myPlansZaguanBadge}>
                                <Ionicons name="checkmark-circle" size={11} color="#334155" />
                                <Text style={styles.myPlansZaguanBadgeText}>De Zaguán</Text>
                              </View>
                            )}
                          </View>

                          {cardCampus && (
                            <View style={[styles.campusPill, isNarrow && styles.campusPillNarrow]}>
                              {cardCampus.logo ? (
                                <Image source={cardCampus.logo} style={styles.campusLogoMini} resizeMode="contain" />
                              ) : (
                                <Ionicons name="location-outline" size={12} color="#64748B" />
                              )}
                              {!isNarrow && <Text style={styles.campusText}>{cardCampus.shortName}</Text>}
                            </View>
                          )}
                        </View>

                        <Text style={styles.eventEyebrow}>{eyebrowText}</Text>
                        <Text style={[styles.eventTitle, styles.pastEventTitle]}>{evt.title}</Text>

                        {Boolean(evt.venueName || evt.location) && (
                          <View style={styles.planMetaRow}>
                            <View style={styles.planMetaItem}>
                              <Ionicons name="location-sharp" size={13} color="#94A3B8" />
                              <Text style={[styles.planMetaText, { color: '#94A3B8' }]} numberOfLines={2}>
                                {evt.venueName || evt.location}
                              </Text>
                            </View>
                          </View>
                        )}

                        <View style={[styles.planTicketBlock, styles.pastTicketBadge]}>
                          <Text style={[styles.planTicketDay, styles.pastTicketDay]} numberOfLines={1}>
                            FINALIZADO
                          </Text>
                          {Boolean(evt.time) && (
                            <Text style={styles.planTicketTime} numberOfLines={1}>
                              {evt.time}
                            </Text>
                          )}
                        </View>

                        <View style={styles.eventActions}>
                          <View style={{ flex: 1 }} />
                          <TouchableOpacity
                            style={[styles.unattendSmallBtn, isNarrow && styles.unattendSmallBtnNarrow]}
                            onPress={() => handleToggleAttendance(evt, false)}
                            activeOpacity={0.7}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Ionicons name="trash-outline" size={15} color="#94A3B8" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </View>
                </React.Fragment>
              );
            })}
          </>
        )}
        </ScrollView>
      )}

      {/* MODE 3: PASAPORTE DE EVENTOS */}
      {activeMode === 'passport' && (
        <ScrollView
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: 130 + Math.max(insets.bottom, 16) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <EventPassportSection badges={eventPassport} />
        </ScrollView>
      )}

      {/* NUEVO MODAL CON MIS PLANES (ZAGUÁN + PATIO) */}
      <MyPlansModal
        visible={showMyPlansModal && isUserLoggedIn}
        onClose={() => setShowMyPlansModal(false)}
        plans={myPlans}
        isLoggedIn={isUserLoggedIn}
        onRequestAuth={() => setShowAuthModal(true)}
        onOpenCreatePlan={handleOpenCreatePlan}
        onToggleAttendance={handleToggleAttendance}
        onSharePlan={handleShareEvent}
        onOpenUpdatedInfo={handleOpenUpdatedInfo}
        onOpenComments={handleOpenComments}
        onReaction={handleReaction}
      />

      {/* ACCESO UNIFICADO ZAGUÁN & PATIO */}
      <ZaguanUnifiedAuthModal
        visible={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />

      {/* SOCIAL FOMO: EVENT ATTENDEES MODAL */}
      <EventAttendeesModal
        visible={Boolean(attendeesEvent)}
        event={attendeesEvent}
        onClose={() => setAttendeesEvent(null)}
      />

      {/* COMENTARIOS PÚBLICOS DEL PLAN */}
      <PostCommentsModal
        visible={Boolean(selectedPostForComments)}
        post={selectedPostForComments}
        onClose={() => setSelectedPostForComments(null)}
        onRequireAuth={() => setShowAuthModal(true)}
      />

      {/* UNIFIED PUBLICAR PLAN MODAL */}
      <CreateBurstModal
        visible={showCreatePlanModal}
        onClose={() => setShowCreatePlanModal(false)}
        onPlanCreated={handlePlanCreated}
      />

      {/* MODAL PARA CAMBIAR DE CAMPUS */}
      <CampusSelectModal
        visible={showCampusSelectModal}
        onClose={() => setShowCampusSelectModal(false)}
        currentCampusId={userCampus.id}
        onSelectCampus={(newCampusId) => {
          saveProfile({ campusId: newCampusId });
        }}
      />

      {/* MODAL PARA CANJEAR / UNIRSE A PLAN PRIVADO CON CÓDIGO */}
      <JoinPrivatePlanModal
        visible={showJoinCodeModal}
        onClose={() => setShowJoinCodeModal(false)}
        onRequestAuth={(plan) => {
          if (plan) setPendingPlanToJoin(plan);
          setShowAuthModal(true);
        }}
      />

    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  zaguanBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: THEME.colors.primarySoft,
    gap: 5,
  },
  zaguanBadgeConnected: {
    backgroundColor: '#059669',
    borderColor: '#047857',
  },
  zaguanBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.colors.primary,
  },
  zaguanBadgeConnectedText: {
    color: '#FFFFFF',
  },
  compactZaguanBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...THEME.shadows.soft,
    gap: 12,
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(255, 255, 255, 0.92)',
        borderRadius: 18,
        borderWidth: 0.8,
        borderColor: 'rgba(226, 232, 240, 0.85)',
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.04,
        shadowRadius: 12,
      },
    }),
  },
  compactZaguanBannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  compactZaguanLogo: {
    width: 28,
    height: 28,
    borderRadius: 7,
  },
  compactZaguanTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  compactZaguanSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  compactZaguanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#A71930',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    ...Platform.select({
      ios: {
        backgroundColor: '#8B1A2B',
        borderRadius: 12,
      },
    }),
  },
  compactZaguanBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  emptyEventsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginVertical: 12,
  },
  emptyEmoji: {
    fontSize: 36,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  emptyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#A71930',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 6,
  },
  emptyActionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  zaguanTierCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    marginVertical: 14,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FECDD3',
    ...THEME.shadows.medium,
  },
  zaguanTierTag: {
    backgroundColor: '#A71930',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 10,
  },
  zaguanTierTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  zaguanTierTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 8,
    textAlign: 'center',
  },
  zaguanTierDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
    paddingHorizontal: 8,
  },
  zaguanTierBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#A71930',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    gap: 8,
    width: '100%',
    ...THEME.shadows.soft,
  },
  zaguanTierBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 6,
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(255, 255, 255, 0.75)',
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(226, 232, 240, 0.6)',
        paddingHorizontal: 14,
        paddingTop: 10,
        paddingBottom: 12,
      },
    }),
  },
  toggleBtn: {
    flex: 1,
    minHeight: 54,
    paddingVertical: 16,
    paddingHorizontal: 4,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        minHeight: 44,
        paddingVertical: 10,
        borderRadius: 14,
        backgroundColor: 'rgba(241, 245, 249, 0.75)',
      },
    }),
  },
  toggleBtnActive: {
    backgroundColor: THEME.colors.primaryLight,
    borderWidth: 1.5,
    borderColor: THEME.colors.primarySoft,
    ...Platform.select({
      ios: {
        backgroundColor: '#FFFFFF',
        borderColor: 'rgba(226, 232, 240, 0.9)',
        borderWidth: 0.8,
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 6,
      },
    }),
  },
  toggleBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  toggleLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  toggleLabelActive: {
    color: THEME.colors.primary,
    fontWeight: '800',
  },
  badgePill: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: THEME.radius.full,
    minWidth: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgePillActive: {
    backgroundColor: THEME.colors.primary,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#475569',
  },
  badgeTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 130,
    ...Platform.select({
      ios: {
        paddingBottom: 140,
      },
    }),
  },
  syncNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  syncNoticeText: {
    flex: 1,
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  eventCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: THEME.radius.xl,
    padding: 0,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    ...THEME.shadows.subtle,
  },
  eventCardInner: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  eventCardInnerNarrow: {
    flexDirection: 'column',
  },
  eventCardTopPhotoWrap: {
    width: '100%',
    height: 140,
    backgroundColor: '#0F172A',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  eventCardTopPhoto: {
    width: '100%',
    height: '100%',
    zIndex: 2,
  },
  eventCardLeftCol: {
    flex: 1,
    padding: 16,
    justifyContent: 'space-between',
  },
  eventCardRightPhotoWrap: {
    width: Platform.OS === 'web' ? 220 : 140,
    alignSelf: 'stretch',
    backgroundColor: '#0F172A',
    borderLeftWidth: 1,
    borderLeftColor: '#E2E8F0',
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  eventCardRightPhotoWrapNarrow: {
    width: 110,
  },
  eventCardPhotoBackdrop: {
    position: 'absolute',
    top: -12,
    left: -12,
    right: -12,
    bottom: -12,
    width: '120%',
    height: '120%',
    opacity: 0.45,
  },
  eventCardPhotoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
  },
  eventCardRightPhoto: {
    width: '100%',
    height: '100%',
    minHeight: 180,
    zIndex: 2,
  },
  eventCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  categoryBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: THEME.radius.full,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
  },
  eventPrice: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.colors.primary,
  },
  eventTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.35,
    marginBottom: 10,
    lineHeight: 24,
  },
  eventEyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: '#64748B',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  eventMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 5,
  },
  eventMetaText: {
    fontSize: 12,
    color: '#64748B',
  },
  headerCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    gap: 4,
  },
  headerCreateBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  createPlanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.primary,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    gap: 8,
    marginVertical: 10,
    ...Platform.select({
      ios: {
        shadowColor: THEME.colors.primary,
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
      },
      default: { elevation: 2 },
    }),
  },
  createPlanButtonText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  privateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EDE9FE',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    gap: 3,
  },
  privateBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#7C3AED',
  },
  fomoBadgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginBottom: 8,
    gap: 4,
  },
  fomoBadgeCardText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#D97706',
  },
  eventBodyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 14,
    marginVertical: 4,
  },
  eventInfoCol: {
    flex: 1,
  },
  eventThumbContainer: {
    width: 104,
    height: 104,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  eventThumbImage: {
    width: '100%',
    height: '100%',
  },
  peerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: THEME.radius.md,
    marginTop: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  peerEmoji: {
    fontSize: 14,
  },
  peerText: {
    fontSize: 12,
    color: '#0F172A',
  },
  eventActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  actionPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.colors.primary,
    height: 38,
    borderRadius: THEME.radius.md,
    paddingHorizontal: 8,
  },
  actionPrimaryBtnNarrow: {
    flexGrow: 0,
    flexShrink: 0,
    width: 38,
    height: 38,
    minWidth: 38,
    minHeight: 38,
    paddingHorizontal: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionPrimaryText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  actionSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    height: 38,
    borderRadius: THEME.radius.md,
  },
  actionSecondaryBtnNarrow: {
    width: 38,
    height: 38,
    minWidth: 38,
    minHeight: 38,
    paddingHorizontal: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionSecondaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  headerMyPlansBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: THEME.radius.full,
  },
  headerMyPlansBtnDisabled: {
    opacity: 0.55,
  },
  headerMyPlansBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  actionAttendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    height: 38,
    borderRadius: THEME.radius.md,
  },
  actionAttendBtnActive: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  actionAttendText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionAttendTextActive: {
    color: '#166534',
    fontWeight: '800',
  },
  myPlansBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    ...THEME.shadows.subtle,
    gap: 12,
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(255, 255, 255, 0.92)',
        borderRadius: 20,
        borderWidth: 0.8,
        borderColor: 'rgba(226, 232, 240, 0.85)',
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.04,
        shadowRadius: 12,
      },
    }),
  },
  myPlansBannerMobile: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 12,
  },
  myPlansBannerTextWrap: {
    flex: 1,
    minWidth: 180,
  },
  myPlansBannerTextWrapMobile: {
    flex: undefined,
    width: '100%',
    minWidth: '100%',
  },
  myPlansBannerTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 3,
  },
  myPlansBannerTagText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: THEME.colors.primary,
    letterSpacing: 0.5,
  },
  myPlansBannerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  myPlansBannerSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 16,
  },
  myPlansBannerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    flexShrink: 0,
  },
  myPlansBannerRightActionsMobile: {
    width: '100%',
    justifyContent: 'flex-start',
    flexWrap: 'wrap',
    gap: 8,
  },
  joinCodeBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F5F3FF',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: '#DDD6FE',
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(245, 243, 255, 0.9)',
        borderWidth: 0.8,
        borderColor: 'rgba(221, 214, 254, 0.8)',
      },
    }),
  },
  joinCodeBannerBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#7C3AED',
  },
  myPlansBannerModalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  myPlansBannerModalBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  emptyMyPlansCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: THEME.radius.xl,
    padding: 32,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    marginTop: 10,
    ...THEME.shadows.soft,
    ...Platform.select({
      ios: {
        borderRadius: 22,
        borderWidth: 0.8,
        borderColor: 'rgba(226, 232, 240, 0.85)',
        backgroundColor: 'rgba(255, 255, 255, 0.92)',
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.04,
        shadowRadius: 16,
      },
    }),
  },
  emptyMyPlansTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptyMyPlansSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
    maxWidth: 380,
  },
  guestSchemeContainer: {
    width: '100%',
    maxWidth: 520,
    marginTop: 6,
    marginBottom: 22,
    gap: 10,
  },
  guestSchemeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  guestSchemeIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestSchemeContent: {
    flex: 1,
  },
  guestSchemeTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  guestSchemeDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
  },
  emptyMyPlansActions: {
    width: '100%',
    maxWidth: 240,
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 8,
    marginTop: 6,
  },
  emptyMyPlansPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    ...Platform.select({
      ios: {
        backgroundColor: '#8B1A2B',
        borderRadius: 14,
        shadowColor: '#8B1A2B',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.25,
        shadowRadius: 6,
      },
    }),
  },
  emptyMyPlansPrimaryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  emptyMyPlansSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Platform.select({
      ios: {
        backgroundColor: '#F1F5F9',
        borderRadius: 14,
        borderWidth: 0.6,
        borderColor: 'rgba(203, 213, 225, 0.7)',
      },
    }),
  },
  emptyMyPlansSecondaryText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyMyPlansJoinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F5F3FF',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  emptyMyPlansJoinText: {
    color: '#7C3AED',
    fontSize: 13,
    fontWeight: '700',
  },
  patioBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  patioBadgeAccent: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FBCFE8',
  },
  patioBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#334155',
  },
  patioBadgeTextAccent: {
    color: '#8B1A2B',
  },
  myPlansZaguanBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  myPlansZaguanBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#334155',
  },
  codeHeaderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  codeHeaderBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#334155',
  },
  planMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  planMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: '70%',
    flexShrink: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  planMetaText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    flexShrink: 1,
  },
  planTicketBlock: {
    minWidth: 92,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  planTicketDay: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.6,
  },
  planTicketTime: {
    marginTop: 1,
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  planContent: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#334155',
    lineHeight: 21,
    marginBottom: 10,
  },
  unattendSmallBtn: {
    width: 38,
    height: 38,
    minWidth: 38,
    minHeight: 38,
    borderRadius: THEME.radius.md,
    backgroundColor: '#FEF2F2',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    flexShrink: 0,
  },
  unattendSmallBtnNarrow: {
    width: 34,
    height: 34,
    minWidth: 34,
    minHeight: 34,
    flexShrink: 0,
  },
  patioActionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    flexWrap: 'nowrap',
  },
  actionCommentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexShrink: 0,
  },
  actionCommentBtnNarrow: {
    width: 34,
    height: 34,
    minWidth: 34,
    minHeight: 34,
    paddingHorizontal: 0,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  actionCommentText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  attendStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  attendStatusText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#166534',
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerCampusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  headerCampusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  headerCampusPillDisabled: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    opacity: 0.45,
  },
  headerCampusTextDisabled: {
    color: '#64748B',
  },
  campusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  campusPillNarrow: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    gap: 0,
  },
  campusLogoMini: {
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#FFFFFF',
  },
  campusText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
  },
  actionBtnDisabled: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
    opacity: 0.45,
    ...(Platform.OS === 'web' ? { cursor: 'not-allowed' as any } : {}),
  },
  actionPrimaryBtnDisabled: {
    backgroundColor: '#E2E8F0',
    borderColor: '#CBD5E1',
    opacity: 0.45,
    ...(Platform.OS === 'web' ? { cursor: 'not-allowed' as any } : {}),
  },
  actionTextDisabled: {
    color: '#94A3B8',
  },
  // Botones de Contacto Directo 1-Clic
  directContactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  directContactBtnWhatsApp: {
    backgroundColor: '#059669',
  },
  directContactBtnInstagram: {
    backgroundColor: '#BE185D',
  },
  directContactBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  // Historial de planes pasados
  noUpcomingNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    marginBottom: 6,
  },
  noUpcomingNoticeText: {
    fontSize: 12.5,
    color: '#64748B',
    fontWeight: '500',
  },
  historySectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 24,
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  historyDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  historyBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 11,
    paddingVertical: 4.5,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  historyBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  pastEventCard: {
    opacity: 0.85,
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  pastEventTitle: {
    color: '#334155',
  },
  pastTicketBadge: {
    backgroundColor: '#E2E8F0',
  },
  pastTicketDay: {
    color: '#475569',
  },
});
