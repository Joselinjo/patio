import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { useAuth } from '../context/AuthContext';
import { CAMPUSES } from '../constants/campuses';
import { BurstPost, BurstBgTheme, PlannedEvent, CampusId } from '../types';
import { BurstPostCard } from '../components/BurstPostCard';
import { ZaguanEventCard } from '../components/ZaguanEventCard';
import { PatioAdBanner } from '../components/PatioAdBanner';
import { DUCK_AVATARS } from '../constants/avatars';
import { DuckAvatarImage } from '../components/DuckAvatarImage';
import { GlassBlurView } from '../components/GlassBlurView';
import { MyPlansModal } from '../components/MyPlansModal';
import { shareSmartEvent } from '../services/smartLinkService';
import {
  subscribeToPatioPosts,
  reactToPost,
  votePoll,
  reportPost,
  createPost,
  toggleAttendPlan,
} from '../services/postsService';
import { fetchAllZaguanEvents, getEventWebUrl } from '../services/zaguanEventsService';
import { ZaguanUnifiedAuthModal } from '../components/ZaguanUnifiedAuthModal';
import { CreateBurstModal } from '../components/CreateBurstModal';
import { PostCommentsModal } from '../components/PostCommentsModal';
import { INITIAL_PLANNED_EVENTS } from '../constants/plannedEvents';
import { INITIAL_PATIO_PLANS } from '../constants/initialPosts';
import { awardPassportStamp } from '../constants/plannedEvents';
import {
  subscribeToLocalPlans,
  getLocalCreatedPlansSync,
  plannedEventToBurstPost,
  isPostAttendedSync,
  toggleAttendPostSync,
  saveLocalCreatedPlan,
  deleteLocalCreatedPlan,
  toggleAttendZaguanSync,
  isPlanFromPatio,
} from '../services/localPlansService';

interface FeedScreenProps {
  selectedCampusFilter?: string;
  onSelectCampusFilter?: (campusId: string) => void;
  onNavigateToPassport?: () => void;
  onNavigateToPlans?: () => void;
}

export const FeedScreen: React.FC<FeedScreenProps> = ({
  selectedCampusFilter,
  onSelectCampusFilter,
  onNavigateToPassport,
  onNavigateToPlans,
}) => {
  const { profile, saveProfile } = useProfile();
  const { isLoggedIn } = useAuth();
  const insets = useSafeAreaInsets();
  const [selectedCampus, setSelectedCampus] = useState<string>(selectedCampusFilter || 'all');
  const [posts, setPosts] = useState<BurstPost[]>(() => {
    const localPlans = getLocalCreatedPlansSync()
      .filter((p) => isPlanFromPatio(p) && !p.isPrivate);
    const localPosts = localPlans.map((p) => plannedEventToBurstPost(p, null));
    const baseIds = new Set(INITIAL_PATIO_PLANS.map((p) => p.id));
    const missingLocals = localPosts.filter((lp) => !baseIds.has(lp.id));
    const enrichedInitial = INITIAL_PATIO_PLANS.map((ip) => ({
      ...ip,
      isAttendingByMe: isPostAttendedSync(ip.id) || Boolean(ip.isAttendingByMe),
    }));
    return [...missingLocals, ...enrichedInitial];
  });
  const [zaguanEvents, setZaguanEvents] = useState<PlannedEvent[]>(() => {
    return INITIAL_PLANNED_EVENTS.map((evt) => ({
      ...evt,
      isConfirmedByMe: isPostAttendedSync(evt.id) || Boolean(evt.isConfirmedByMe),
    }));
  });
  const [timeFilter, setTimeFilter] = useState<'all' | 'today' | 'tomorrow' | 'upcoming'>('all');

  const { width } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  const isMobile = !isWeb || width < 768;

  useEffect(() => {
    if (selectedCampusFilter !== undefined) {
      setSelectedCampus(selectedCampusFilter || 'all');
    }
  }, [selectedCampusFilter]);

  const handleSelectCampus = (campusId: string) => {
    setSelectedCampus(campusId);
    if (onSelectCampusFilter) {
      onSelectCampusFilter(campusId);
    }
  };
  const [loading, setLoading] = useState(true);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showMyPlansModal, setShowMyPlansModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [selectedPostForComments, setSelectedPostForComments] = useState<BurstPost | null>(null);

  // New post state
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostTheme, setNewPostTheme] = useState<BurstBgTheme>('purple');
  const [isPublishing, setIsPublishing] = useState(false);

  // Local vote tracking for UI responsiveness
  const [votedOptionMap, setVotedOptionMap] = useState<Record<string, string>>({});
  const [localPlans, setLocalPlans] = useState<PlannedEvent[]>(() => getLocalCreatedPlansSync());

  const myAvatar = DUCK_AVATARS.find((a) => a.id === profile?.avatarId) || DUCK_AVATARS[0];

  // Escuchar planes creados por el usuario en tiempo real (exclusivamente planes de Patio)
  useEffect(() => {
    const unsub = subscribeToLocalPlans((localPlansList) => {
      setLocalPlans(localPlansList);
      const myCreatedPlans = localPlansList.filter(
        (p) => isPlanFromPatio(p) && !p.isPrivate && (p.isCreatedByMe || (p.id && p.id.startsWith('pe-user-')))
      );
      const localPosts = myCreatedPlans.map((p) => plannedEventToBurstPost(p, profile));

      const attendedIds = new Set(
        localPlansList.filter((p) => p.isConfirmedByMe).map((p) => p.id)
      );

      setPosts((prev) => {
        const localIds = new Set(localPosts.map((p) => p.id));
        const nonLocal = prev
          .filter((p) => !localIds.has(p.id))
          .map((p) => {
            const isAttended = attendedIds.has(p.id) || isPostAttendedSync(p.id);
            if (p.isAttendingByMe !== isAttended) {
              return { ...p, isAttendingByMe: isAttended };
            }
            return p;
          });
        return [...localPosts, ...nonLocal];
      });
    });
    return unsub;
  }, [profile]);

  useEffect(() => {
    // Sincronización en tiempo real con Cloud Firestore de publicaciones
    const unsubscribePosts = subscribeToPatioPosts(
      (realPosts) => {
        const currentLocals = getLocalCreatedPlansSync().filter(
          (p) => isPlanFromPatio(p) && !p.isPrivate && (p.isCreatedByMe || (p.id && p.id.startsWith('pe-user-')))
        );
        const localPosts = currentLocals.map((p) => plannedEventToBurstPost(p, profile));
        const realIds = new Set(realPosts.map((p) => p.id));
        const missingLocals = localPosts.filter((lp) => !realIds.has(lp.id));
        const enrichedRealPosts = realPosts.map((rp) => ({
          ...rp,
          isAttendingByMe: isPostAttendedSync(rp.id) || Boolean(rp.isAttendingByMe),
        }));
        setPosts([...missingLocals, ...enrichedRealPosts]);
        setLoading(false);
      },
      (err) => {
        console.error('Error fetching Firestore posts:', err);
        setLoading(false);
      }
    );

    // Cargar eventos reales de Zaguán
    let isMounted = true;
    fetchAllZaguanEvents(profile?.campusId, profile?.uid)
      .then((allEvents) => {
        if (!isMounted) return;
        if (allEvents && allEvents.length > 0) {
          const enrichedZaguan = allEvents.map((evt) => ({
            ...evt,
            isConfirmedByMe: isPostAttendedSync(evt.id) || Boolean(evt.isConfirmedByMe),
          }));
          setZaguanEvents(enrichedZaguan);
        }
      })
      .catch((err) => {
        console.warn('Error fetching Zaguan events in FeedScreen:', err);
      });

    return () => {
      isMounted = false;
      unsubscribePosts();
    };
  }, [profile?.campusId, profile?.uid]);

  const handleToggleAttend = async (postId: string) => {
    if (!isLoggedIn) {
      setAuthMode('login');
      setShowAuthModal(true);
      return;
    }
    const targetPost = posts.find((p) => p.id === postId);
    if (!targetPost) return;

    const willAttend = !targetPost.isAttendingByMe;
    const delta = willAttend ? 1 : -1;

    // Sincronizar inmediatamente con persistencia local y "Mis Planes"
    toggleAttendPostSync(
      { ...targetPost, isAttendingByMe: willAttend, attendeesCount: Math.max(0, (targetPost.attendeesCount || 0) + delta) },
      willAttend
    ).catch((err) => console.warn('Error syncing attend post:', err));

    toggleAttendPlan(postId, delta).catch(() => { });

    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        return {
          ...p,
          isAttendingByMe: willAttend,
          attendeesCount: Math.max(0, (p.attendeesCount || 0) + delta),
        };
      })
    );

    if (willAttend && profile && saveProfile) {
      let updatedStamps = awardPassportStamp('stamp-first-event-attended', profile.stamps || [], {
        dateFormatted: 'Hoy',
        location: targetPost.planLocation || 'Granada',
        eventTitle: targetPost.planTitle || 'Quedada en el campus',
      });
      const cat = (targetPost.planCategory || '').toLowerCase();
      if (cat.includes('cultur') || cat.includes('músic') || cat.includes('arte')) {
        updatedStamps = awardPassportStamp('stamp-culture-event', updatedStamps, {
          location: targetPost.planLocation || 'Granada',
        });
      } else if (cat.includes('deport') || cat.includes('aire libre') || cat.includes('gym')) {
        updatedStamps = awardPassportStamp('stamp-sports-event', updatedStamps, {
          location: targetPost.planLocation || 'Granada',
        });
      } else if (cat.includes('fiesta') || cat.includes('noche') || cat.includes('tapa') || cat.includes('caña')) {
        updatedStamps = awardPassportStamp('stamp-party-event', updatedStamps, {
          location: targetPost.planLocation || 'Granada',
        });
      }
      saveProfile({ stamps: updatedStamps });
    }
  };

  const handleToggleAttendZaguan = async (event: PlannedEvent, targetState?: boolean) => {
    if (!isLoggedIn) {
      setAuthMode('login');
      setShowAuthModal(true);
      return;
    }
    const currentlyAttending = isPostAttendedSync(event.id);
    const willAttend = typeof targetState === 'boolean' ? targetState : !currentlyAttending;
    const delta = willAttend ? 1 : -1;

    // Sincronizar asistencia a evento de Zaguán sin crear post duplicado en el feed
    await toggleAttendZaguanSync(event.id, willAttend, { ...event, isConfirmedByMe: willAttend });

    setZaguanEvents((prev) =>
      prev.map((e) => {
        if (e.id === event.id) {
          return {
            ...e,
            isConfirmedByMe: willAttend,
            attendingCampusDucks: Math.max(0, (e.attendingCampusDucks || 0) + delta),
          };
        }
        return e;
      })
    );

    if (willAttend && profile && saveProfile) {
      let updatedStamps = awardPassportStamp('stamp-first-event-attended', profile.stamps || [], {
        dateFormatted: event.dateFormatted || 'Hoy',
        location: event.venueName || event.location || 'Granada',
        eventTitle: event.title,
      });
      const cat = (event.category || '').toLowerCase();
      if (cat.includes('cultur') || cat.includes('músic') || cat.includes('arte')) {
        updatedStamps = awardPassportStamp('stamp-culture-event', updatedStamps, {
          location: event.venueName || event.location || 'Granada',
        });
      }
      saveProfile({ stamps: updatedStamps });
    }
  };

  const myPlans = useMemo(() => {
    if (!isLoggedIn) return [];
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
    return combined;
  }, [isLoggedIn, localPlans, zaguanEvents]);

  const handleToggleAttendance = async (event: PlannedEvent, targetState?: boolean) => {
    if (!isLoggedIn) {
      setAuthMode('login');
      setShowAuthModal(true);
      return;
    }
    if (isPlanFromPatio(event)) {
      await handleToggleAttend(event.id);
    } else {
      await handleToggleAttendZaguan(event, targetState);
    }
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

  const handleReaction = async (postId: string, reactionType: 'cuacks' | 'fire' | 'skull' | 'coffee') => {
    if (!isLoggedIn) {
      setAuthMode('login');
      setShowAuthModal(true);
      return;
    }
    const post = posts.find((p) => p.id === postId);
    if (!post) return;

    const already = post.userReactions?.includes(reactionType);
    const delta = already ? -1 : 1;

    // Optimistic local update
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const newReactions = { ...p.reactions, [reactionType]: Math.max(0, p.reactions[reactionType] + delta) };
        const newUserReactions = already
          ? (p.userReactions || []).filter((r) => r !== reactionType)
          : [...(p.userReactions || []), reactionType];
        return { ...p, reactions: newReactions, userReactions: newUserReactions };
      })
    );

    // Sync to Firestore
    await reactToPost(postId, reactionType, delta);
  };

  const handleVotePoll = async (postId: string, optionId: string) => {
    if (!isLoggedIn) {
      setAuthMode('login');
      setShowAuthModal(true);
      return;
    }
    const post = posts.find((p) => p.id === postId);
    if (!post || !post.poll) return;
    if (post.poll.userVotedOptionId || votedOptionMap[postId]) return;

    setVotedOptionMap((prev) => ({ ...prev, [postId]: optionId }));

    // Optimistic local update
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId || !p.poll) return p;
        const updatedOptions = p.poll.options.map((opt) =>
          opt.id === optionId ? { ...opt, votes: opt.votes + 1 } : opt
        );
        return {
          ...p,
          poll: {
            ...p.poll,
            options: updatedOptions,
            totalVotes: p.poll.totalVotes + 1,
            userVotedOptionId: optionId,
          },
        };
      })
    );

    // Sync to Firestore
    await votePoll(postId, post.poll, optionId);
  };

  const handleReport = async (postId: string) => {
    // Optimistic local hide if close to 3
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    await reportPost(postId);
  };

  const handleCreateNewPost = async () => {
    if (!newPostContent.trim()) {
      return;
    }

    setIsPublishing(true);
    try {
      await createPost({
        authorAlias: profile?.alias || 'anon_campus',
        authorAvatarId: profile?.avatarId || 'pato-clasico',
        campusId: profile?.campusId || 'fuentenueva',
        userRole: profile?.userRole || 'student',
        content: newPostContent.trim(),
        bgTheme: newPostTheme,
        reactions: { cuacks: 1, fire: 0, skull: 0, coffee: 0 },
        commentsCount: 0,
        reportsCount: 0,
      });

      setNewPostContent('');
      setShowCreateModal(false);
    } catch (err) {
      console.error('Error creating post:', err);
    } finally {
      setIsPublishing(false);
    }
  };

  const isHastaEvent = (dateStr?: string, timeDetail?: string, isUntil?: boolean) => {
    if (isUntil) return true;
    const dStr = (dateStr || '').toLowerCase();
    const tStr = (timeDetail || '').toLowerCase();
    return dStr.startsWith('hasta') || dStr.includes('hasta:') || tStr.startsWith('hasta') || tStr.includes('hasta:');
  };

  const isTodayEvent = (dateStr?: string, rawDate?: Date | string) => {
    const dStr = (dateStr || '').toLowerCase();
    if (dStr === 'hoy' || dStr.includes('hoy')) return true;
    if (rawDate) {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        const now = new Date();
        return (
          d.getDate() === now.getDate() &&
          d.getMonth() === now.getMonth() &&
          d.getFullYear() === now.getFullYear()
        );
      }
    }
    return false;
  };

  const isTomorrowEvent = (dateStr?: string, rawDate?: Date | string) => {
    const dStr = (dateStr || '').toLowerCase();
    if (dStr === 'mañana' || dStr.includes('mañana') || dStr.includes('manana')) return true;
    if (rawDate) {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        const now = new Date();
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        return (
          d.getDate() === tomorrow.getDate() &&
          d.getMonth() === tomorrow.getMonth() &&
          d.getFullYear() === tomorrow.getFullYear()
        );
      }
    }
    return false;
  };

  const getHastaEventValidity = (
    dateStr?: string,
    timeDetail?: string,
    rawDate?: Date | string,
    isUntil?: boolean
  ) => {
    if (!isHastaEvent(dateStr, timeDetail, isUntil)) {
      return { isHasta: false, inToday: false, inTomorrow: false, inUpcoming: false };
    }

    const dStr = (dateStr || '').toLowerCase();
    const tStr = (timeDetail || '').toLowerCase();
    const combinedStr = `${dStr} ${tStr}`;

    if (combinedStr.includes('hasta hoy')) {
      return { isHasta: true, inToday: true, inTomorrow: false, inUpcoming: false };
    }

    if (combinedStr.includes('hasta mañana') || combinedStr.includes('hasta manana')) {
      return { isHasta: true, inToday: true, inTomorrow: true, inUpcoming: false };
    }

    if (rawDate) {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const startOfTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
        const startOfDayAfterTomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2).getTime();

        const time = d.getTime();
        return {
          isHasta: true,
          inToday: time >= startOfToday,
          inTomorrow: time >= startOfTomorrow,
          inUpcoming: time >= startOfDayAfterTomorrow,
        };
      }
    }

    // Eventos continuos o multiodía sin fecha límite fija se muestran en todas las secciones
    return { isHasta: true, inToday: true, inTomorrow: true, inUpcoming: true };
  };

  const getEventGroup = (
    dateStr?: string,
    timeDetail?: string,
    rawDate?: Date | string,
    isUntil?: boolean
  ): number => {
    // Grupo 1: Eventos "Hasta..." (exposiciones, multiodía, etc.)
    // Zaguán los sitúa en el segundo bloque
    if (isHastaEvent(dateStr, timeDetail, isUntil)) {
      return 1;
    }

    // Grupo 0: Eventos de Hoy
    if (isTodayEvent(dateStr, rawDate)) {
      return 0;
    }

    // Grupo 2: Eventos de Mañana
    if (isTomorrowEvent(dateStr, rawDate)) {
      return 2;
    }

    // Grupo 3: Eventos próximos posteriores a mañana
    return 3;
  };

  // Los eventos oficiales de Zaguán SOLO salen en "Todo el patio" ('all'), nunca en campus específicos como Aynadamar
  const filteredEvents = useMemo(() => {
    if (selectedCampus !== 'all') {
      return [];
    }

    return zaguanEvents.filter((evt) => {
      const hasta = getHastaEventValidity(evt.dateFormatted, evt.time, (evt as any).rawDate, evt.isUntilDate);
      const isToday = isTodayEvent(evt.dateFormatted, (evt as any).rawDate);
      const isTomorrow = isTomorrowEvent(evt.dateFormatted, (evt as any).rawDate);

      if (timeFilter === 'today') {
        return isToday || hasta.inToday;
      }
      if (timeFilter === 'tomorrow') {
        return isTomorrow || hasta.inTomorrow;
      }
      if (timeFilter === 'upcoming') {
        return hasta.isHasta ? hasta.inUpcoming : (!isToday && !isTomorrow);
      }
      return true;
    });
  }, [zaguanEvents, selectedCampus, timeFilter]);

  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      if ((p as any).isPrivate) {
        return false;
      }
      if (selectedCampus !== 'all' && p.campusId !== selectedCampus && p.campusId !== 'all') {
        return false;
      }
      const hasta = getHastaEventValidity(p.planTime, undefined, (p as any).rawDate, false);
      const isToday = isTodayEvent(p.planTime, (p as any).rawDate);
      const isTomorrow = isTomorrowEvent(p.planTime, (p as any).rawDate);

      if (timeFilter === 'today') {
        if (!p.planTime) return true; // Rafagas espontáneas sin hora asignada pertenecen a hoy
        return isToday || hasta.inToday;
      }
      if (timeFilter === 'tomorrow') {
        if (!p.planTime) return false;
        return isTomorrow || hasta.inTomorrow;
      }
      if (timeFilter === 'upcoming') {
        if (!p.planTime) return false;
        return hasta.isHasta ? hasta.inUpcoming : (!isToday && !isTomorrow);
      }
      return true;
    });
  }, [posts, selectedCampus, timeFilter]);

  const todayCount = useMemo(() => {
    const evts = selectedCampus === 'all'
      ? zaguanEvents.filter((e) => {
        const h = getHastaEventValidity(e.dateFormatted, e.time, (e as any).rawDate, e.isUntilDate);
        return isTodayEvent(e.dateFormatted, (e as any).rawDate) || h.inToday;
      }).length
      : 0;
    const psts = posts.filter((p) => {
      if ((p as any).isPrivate) return false;
      if (selectedCampus !== 'all' && p.campusId !== selectedCampus && p.campusId !== 'all') return false;
      if (!p.planTime) return true;
      const h = getHastaEventValidity(p.planTime, undefined, (p as any).rawDate, false);
      return isTodayEvent(p.planTime, (p as any).rawDate) || h.inToday;
    }).length;
    return evts + psts;
  }, [zaguanEvents, posts, selectedCampus]);

  const tomorrowCount = useMemo(() => {
    const evts = selectedCampus === 'all'
      ? zaguanEvents.filter((e) => {
        const h = getHastaEventValidity(e.dateFormatted, e.time, (e as any).rawDate, e.isUntilDate);
        return isTomorrowEvent(e.dateFormatted, (e as any).rawDate) || h.inTomorrow;
      }).length
      : 0;
    const psts = posts.filter((p) => {
      if ((p as any).isPrivate) return false;
      if (selectedCampus !== 'all' && p.campusId !== selectedCampus && p.campusId !== 'all') return false;
      if (!p.planTime) return false;
      const h = getHastaEventValidity(p.planTime, undefined, (p as any).rawDate, false);
      return isTomorrowEvent(p.planTime, (p as any).rawDate) || h.inTomorrow;
    }).length;
    return evts + psts;
  }, [zaguanEvents, posts, selectedCampus]);

  const upcomingCount = useMemo(() => {
    const evts = selectedCampus === 'all'
      ? zaguanEvents.filter((e) => {
        const h = getHastaEventValidity(e.dateFormatted, e.time, (e as any).rawDate, e.isUntilDate);
        return h.isHasta
          ? h.inUpcoming
          : (!isTodayEvent(e.dateFormatted, (e as any).rawDate) && !isTomorrowEvent(e.dateFormatted, (e as any).rawDate));
      }).length
      : 0;
    const psts = posts.filter((p) => {
      if ((p as any).isPrivate) return false;
      if (selectedCampus !== 'all' && p.campusId !== selectedCampus && p.campusId !== 'all') return false;
      if (!p.planTime) return false;
      const h = getHastaEventValidity(p.planTime, undefined, (p as any).rawDate, false);
      return h.isHasta
        ? h.inUpcoming
        : (!isTodayEvent(p.planTime, (p as any).rawDate) && !isTomorrowEvent(p.planTime, (p as any).rawDate));
    }).length;
    return evts + psts;
  }, [zaguanEvents, posts, selectedCampus]);

  // Función de ordenación cronológica precisa para unificar eventos de Zaguán y planes de Patio
  const getSortTimestamp = (timeStr?: string, timeDetail?: string, rawDate?: Date | string): number => {
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const ONE_DAY_MS = 24 * 60 * 60 * 1000;

    if (rawDate) {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) return d.getTime();
    }

    const str = (timeStr || '').toLowerCase();
    let dayOffset = 0;

    if (str.includes('hoy')) {
      dayOffset = 0;
    } else if (str.includes('mañana') || str.includes('manana')) {
      dayOffset = 1;
    } else if (str.includes('pasado mañana') || str.includes('pasado manana')) {
      dayOffset = 2;
    } else {
      const weekdays = [
        { name: 'domingo', dayIndex: 0 },
        { name: 'lunes', dayIndex: 1 },
        { name: 'martes', dayIndex: 2 },
        { name: 'miércoles', dayIndex: 3 },
        { name: 'miercoles', dayIndex: 3 },
        { name: 'jueves', dayIndex: 4 },
        { name: 'viernes', dayIndex: 5 },
        { name: 'sábado', dayIndex: 6 },
        { name: 'sabado', dayIndex: 6 },
      ];
      const found = weekdays.find((w) => str.includes(w.name));
      if (found) {
        const todayDay = now.getDay();
        dayOffset = (found.dayIndex - todayDay + 7) % 7;
        if (dayOffset === 0 && !str.includes('hoy')) {
          dayOffset = 7;
        }
      } else {
        const dayMatch = str.match(/(\d{1,2})\s+(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)/i);
        if (dayMatch) {
          const dayNum = parseInt(dayMatch[1], 10);
          const monthMap: Record<string, number> = {
            ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5,
            jul: 6, ago: 7, sep: 8, oct: 9, nov: 10, dic: 11,
          };
          const monthNum = monthMap[dayMatch[2].toLowerCase()];
          if (monthNum !== undefined) {
            let targetYear = now.getFullYear();
            if (monthNum < now.getMonth()) {
              targetYear += 1;
            }
            const targetDate = new Date(targetYear, monthNum, dayNum);
            return targetDate.getTime();
          }
        }
      }
    }

    let hour = 12;
    let minute = 0;
    const timeMatch = `${timeStr || ''} ${timeDetail || ''}`.match(/(\d{1,2}):(\d{2})/);
    if (timeMatch) {
      hour = parseInt(timeMatch[1], 10);
      minute = parseInt(timeMatch[2], 10);
    }

    return todayMidnight + (dayOffset * ONE_DAY_MS) + (hour * 3600 * 1000) + (minute * 60 * 1000);
  };

  type FeedItem =
    | { type: 'event'; id: string; data: PlannedEvent; group: number; timestamp: number }
    | { type: 'post'; id: string; data: BurstPost; group: number; timestamp: number };

  const unifiedItems: FeedItem[] = useMemo(() => {
    const eventItems: FeedItem[] = filteredEvents.map((evt) => ({
      type: 'event',
      id: `evt_${evt.id}`,
      data: evt,
      group: getEventGroup(evt.dateFormatted, evt.time, (evt as any).rawDate, evt.isUntilDate),
      timestamp: getSortTimestamp(evt.dateFormatted, evt.time, (evt as any).rawDate),
    }));

    const postItems: FeedItem[] = filteredPosts.map((p) => ({
      type: 'post',
      id: `post_${p.id}`,
      data: p,
      group: getEventGroup(p.planTime, undefined, (p as any).rawDate, false),
      timestamp: getSortTimestamp(p.planTime, undefined, (p as any).rawDate),
    }));

    const combined = [...eventItems, ...postItems];
    // Ordenar como en Zaguán:
    // 1º Hoy (Grupo 0)
    // 2º "Hasta..." (Grupo 1)
    // 3º Mañana (Grupo 2)
    // 4º Próximos (Grupo 3)
    combined.sort((a, b) => {
      if (timeFilter === 'all' && a.group !== b.group) {
        return a.group - b.group;
      }
      return a.timestamp - b.timestamp;
    });
    return combined;
  }, [filteredEvents, filteredPosts]);

  const visibleItems = unifiedItems;

  return (
    <View style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Banner de marca exclusivo para iOS en Feed (Logo centrado de la web) */}
      {Platform.OS === 'ios' && (
        <View style={[styles.iosHeaderBanner, { paddingTop: Math.max(insets.top, 16) + 4 }]}>
          <Image
            source={require('../../assets/patio-brand-wordmark.png')}
            style={styles.iosWordmarkLogo}
            resizeMode="contain"
          />
        </View>
      )}

      {/* Top Navbar (Solo en app móvil Android nativa; en iOS y Web la marca y el usuario están unificados en la barra principal) */}
      {!isWeb && isMobile && Platform.OS !== 'ios' && (
        <View style={[styles.topBar, Platform.OS === 'android' && { paddingTop: Math.max(insets.top, 8) + 8 }]}>
          <View style={styles.navBrandRow}>
            <Image source={require('../../assets/patio-p-crop.png')} style={styles.navLogoP} resizeMode="contain" />
            <Text style={styles.navLogoSuffix}>atio</Text>
          </View>

          <TouchableOpacity
            style={styles.userBadge}
            onPress={() => {
              if (!isLoggedIn) {
                setAuthMode('login');
                setShowAuthModal(true);
              }
            }}
            activeOpacity={0.8}
          >
            <DuckAvatarImage avatar={myAvatar} size={22} style={{ marginRight: 6 }} />
            <Text style={styles.userAlias}>
              @{profile?.alias || 'pato'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Selector Temporal: Hoy | Mañana | Próximos | Todos */}
      <View style={styles.timeFilterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.timeFilterScroll}>
          <TouchableOpacity
            style={[styles.timeChip, timeFilter === 'all' && styles.timeChipActive]}
            onPress={() => setTimeFilter('all')}
            activeOpacity={0.8}
          >
            <Ionicons name="sparkles-outline" size={13} color={timeFilter === 'all' ? '#FFFFFF' : '#64748B'} />
            <Text style={[styles.timeChipText, timeFilter === 'all' && styles.timeChipTextActive]}>
              Todos
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.timeChip, timeFilter === 'today' && styles.timeChipTodayActive]}
            onPress={() => setTimeFilter(timeFilter === 'today' ? 'all' : 'today')}
            activeOpacity={0.8}
          >
            <Ionicons name="flame" size={14} color={timeFilter === 'today' ? '#FFFFFF' : '#DC2626'} />
            <Text style={[styles.timeChipText, timeFilter === 'today' && styles.timeChipTextActive]}>
              Hoy {todayCount > 0 ? `(${todayCount})` : ''}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.timeChip, timeFilter === 'tomorrow' && styles.timeChipTomorrowActive]}
            onPress={() => setTimeFilter(timeFilter === 'tomorrow' ? 'all' : 'tomorrow')}
            activeOpacity={0.8}
          >
            <Ionicons name="flash" size={13} color={timeFilter === 'tomorrow' ? '#FFFFFF' : '#D97706'} />
            <Text style={[styles.timeChipText, timeFilter === 'tomorrow' && styles.timeChipTextActive]}>
              Mañana {tomorrowCount > 0 ? `(${tomorrowCount})` : ''}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.timeChip, timeFilter === 'upcoming' && styles.timeChipActive]}
            onPress={() => setTimeFilter(timeFilter === 'upcoming' ? 'all' : 'upcoming')}
            activeOpacity={0.8}
          >
            <Ionicons name="calendar-outline" size={13} color={timeFilter === 'upcoming' ? '#FFFFFF' : '#475569'} />
            <Text style={[styles.timeChipText, timeFilter === 'upcoming' && styles.timeChipTextActive]}>
              Próximos {upcomingCount > 0 ? `(${upcomingCount})` : ''}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Selector de Comunidad / Campus */}
      <View style={styles.filterSection}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          <TouchableOpacity
            onPress={() => handleSelectCampus('all')}
            style={[styles.filterChip, selectedCampus === 'all' && styles.filterChipActive]}
          >
            <Image
              source={require('../../assets/patio-p-crop.png')}
              style={[
                styles.campusChipLogo,
                selectedCampus === 'all' && { borderColor: '#FFFFFF', borderWidth: 1 },
              ]}
              resizeMode="contain"
            />
            <Text style={[styles.filterChipText, selectedCampus === 'all' && styles.filterChipTextActive]}>
              Todo el Patio
            </Text>
          </TouchableOpacity>

          {CAMPUSES.map((c) => {
            const isSelected = selectedCampus === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => handleSelectCampus(c.id)}
                style={[
                  styles.filterChip,
                  isSelected && { backgroundColor: c.color, borderColor: c.color },
                ]}
              >
                <Image
                  source={c.logo}
                  style={[
                    styles.campusChipLogo,
                    isSelected && { borderColor: '#FFFFFF', borderWidth: 1 },
                  ]}
                  resizeMode="contain"
                />
                <Text style={[styles.filterChipText, isSelected && styles.filterChipTextActive]}>
                  {c.shortName}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Feed Stream */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={THEME.colors.primary} />
          <Text style={styles.loadingText}>Conectando con El Patio & Zaguán...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.feedScrollView}
          contentContainerStyle={[
            styles.feedContent,
            Platform.OS === 'ios' && { paddingBottom: 110 + insets.bottom },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {visibleItems.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={{ marginBottom: 12 }}>
                <Ionicons name="calendar-outline" size={38} color="#94A3B8" />
              </View>
              <Text style={styles.emptyTitle}>Sin planes todavía</Text>
              <Text style={styles.emptySubtitle}>
                No hay eventos programados para esta fecha o comunidad. ¡Sé el primero en proponer una quedada!
              </Text>
            </View>
          ) : (
            <>
              {/* Flujo Unificado de Planes & Eventos ordenados cronológicamente */}
              <View style={styles.feedSectionBlock}>
                <View style={styles.feedSectionHeader}>
                  <View style={styles.feedSectionHeaderLeft}>
                    <Ionicons
                      name={timeFilter === 'today' ? 'flame' : 'calendar'}
                      size={16}
                      color={timeFilter === 'today' ? '#DC2626' : THEME.colors.primary}
                    />
                    <Text style={styles.feedSectionTitle}>
                      {timeFilter === 'today'
                        ? 'Planes & Quedadas Hoy'
                        : timeFilter === 'tomorrow'
                          ? 'Planes & Quedadas Mañana'
                          : timeFilter === 'upcoming'
                            ? 'Próximos Eventos & Quedadas'
                            : selectedCampus === 'all'
                              ? 'Agenda & Quedadas Granada'
                              : `Planes ${CAMPUSES.find((c) => c.id === selectedCampus)?.shortName || 'Campus'}`}
                    </Text>
                  </View>
                  <View style={styles.sectionBadge}>
                    <Text style={styles.sectionBadgeText}>{visibleItems.length}</Text>
                  </View>
                </View>

                {visibleItems.map((item, index) => {
                  const showAdAfter = index === 2 || (index > 2 && (index + 1) % 6 === 0);
                  const cardElement = item.type === 'event' ? (
                    <ZaguanEventCard
                      key={item.id}
                      event={item.data}
                      onToggleAttend={handleToggleAttendZaguan}
                      isLoggedIn={Boolean(isLoggedIn)}
                      onRequestAuth={() => {
                        setAuthMode('register');
                        setShowAuthModal(true);
                      }}
                    />
                  ) : (
                    <BurstPostCard
                      key={item.id}
                      post={{
                        ...item.data,
                        poll: item.data.poll
                          ? {
                            ...item.data.poll,
                            userVotedOptionId: item.data.poll.userVotedOptionId || votedOptionMap[item.data.id],
                          }
                          : undefined,
                      }}
                      onReact={handleReaction}
                      onVotePoll={handleVotePoll}
                      onReport={handleReport}
                      onPressComments={() => {
                        if (!isLoggedIn) {
                          setAuthMode('login');
                          setShowAuthModal(true);
                          return;
                        }
                        setSelectedPostForComments(item.data);
                      }}
                      onToggleAttend={handleToggleAttend}
                      isLoggedIn={Boolean(isLoggedIn)}
                      onRequestAuth={() => { setAuthMode('register'); setShowAuthModal(true); }}
                    />
                  );

                  return (
                    <React.Fragment key={`wrap-${item.id}`}>
                      {cardElement}
                      {showAdAfter && (
                        <PatioAdBanner
                          onNavigateToPassport={onNavigateToPassport}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </View>

            </>
          )}
        </ScrollView>
      )}

      {/* Botones flotantes solo en app móvil nativa */}
      {!isWeb && isMobile && Platform.OS === 'ios' && (
        <View
          style={[
            styles.iosFabColumn,
            { bottom: 78 + Math.max(insets.bottom, 14) },
          ]}
          pointerEvents="box-none"
        >
          {/* Botón principal + para crear plan o ráfaga */}
          <TouchableOpacity
            style={styles.iosFabAdd}
            activeOpacity={0.85}
            onPress={() => {
              if (!isLoggedIn) {
                setAuthMode('login');
                setShowAuthModal(true);
                return;
              }
              setShowCreateModal(true);
            }}
          >
            <Ionicons name="add" size={28} color="#FFFFFF" />
          </TouchableOpacity>

          {/* Botón debajo del +: Abre el modal de Planes (solo icono del calendario Liquid Glass) */}
          <TouchableOpacity
            style={styles.iosPlanesBtn}
            activeOpacity={0.8}
            onPress={() => {
              setShowMyPlansModal(true);
            }}
            accessibilityLabel="Mis Planes"
          >
            <GlassBlurView style={styles.iosPlanesBtnGlass} intensity={85} tint="systemChromeMaterialLight">
              <Ionicons name="calendar" size={22} color="#8B1A2B" />
            </GlassBlurView>
          </TouchableOpacity>
        </View>
      )}

      {/* Floating Action Button (FAB) clásico para Android */}
      {!isWeb && isMobile && Platform.OS !== 'ios' && (
        <TouchableOpacity
          style={styles.fab}
          activeOpacity={0.85}
          onPress={() => {
            if (!isLoggedIn) {
              setAuthMode('login');
              setShowAuthModal(true);
              return;
            }
            setShowCreateModal(true);
          }}
        >
          <Ionicons name="add" size={26} color={THEME.colors.white} />
        </TouchableOpacity>
      )}

      {/* CREATE NEW PLAN MODAL */}
      <CreateBurstModal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={() => setShowCreateModal(false)}
        onPlanCreated={(newPlan) => {
          if (!newPlan.isPrivate) {
            const newBurstPost = plannedEventToBurstPost(newPlan, profile);
            setPosts((prev) => [newBurstPost, ...prev.filter((p) => p.id !== newBurstPost.id)]);
          }
        }}
      />

      {/* PUBLIC COMMENTS MODAL */}
      <PostCommentsModal
        visible={Boolean(selectedPostForComments)}
        post={selectedPostForComments}
        onClose={() => setSelectedPostForComments(null)}
        onRequireAuth={() => {
          setSelectedPostForComments(null);
          setAuthMode('register');
          setShowAuthModal(true);
        }}
      />

      {/* MODAL MIS PLANES & CALENDARIO UNIVERSITARIO */}
      <MyPlansModal
        visible={showMyPlansModal}
        onClose={() => setShowMyPlansModal(false)}
        plans={myPlans}
        isLoggedIn={isLoggedIn}
        onRequestAuth={() => {
          setShowMyPlansModal(false);
          setAuthMode('login');
          setShowAuthModal(true);
        }}
        onOpenCreatePlan={() => {
          setShowMyPlansModal(false);
          setShowCreateModal(true);
        }}
        onToggleAttendance={handleToggleAttendance}
        onSharePlan={(plan) => shareSmartEvent(plan)}
        onOpenUpdatedInfo={handleOpenUpdatedInfo}
      />

      {/* MODAL ACCESO UNIFICADO ZAGUÁN (GOOGLE / APPLE / CORREO) */}
      <ZaguanUnifiedAuthModal
        visible={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        initialMode={authMode}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  feedScrollView: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  iosHeaderBanner: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(226, 232, 240, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iosWordmarkLogo: {
    height: 36,
    width: 48,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  navBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navLogoP: {
    width: 25,
    height: 25,
    marginRight: -1,
  },
  navLogoSuffix: {
    fontSize: 22,
    fontWeight: '900',
    color: '#8B1A2B',
    letterSpacing: -0.5,
  },
  navLogo: {
    width: 32,
    height: 32,
    borderRadius: 8,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: THEME.colors.primary,
    letterSpacing: -0.4,
    lineHeight: 20,
  },
  brandSubtitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  avatarMiniWrap: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarMiniEmoji: {
    fontSize: 11,
  },
  userBadgeGuest: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  userAlias: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  userAliasGuest: {
    color: '#92400E',
    fontWeight: '800',
  },
  fomoTicker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#FED7AA',
    ...Platform.select({
      ios: {
        shadowColor: '#F97316',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 5,
      },
      default: { elevation: 2 },
    }),
  },
  fomoTickerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 8,
  },
  fomoTickerCalendarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fomoTickerTag: {
    fontSize: 9,
    fontWeight: '800',
    color: '#EA580C',
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 0.8,
    borderColor: '#FFEDD5',
  },
  fomoTickerPeople: {
    fontSize: 10.5,
    fontWeight: '800',
    color: THEME.colors.primary,
  },
  fomoTickerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.colors.text,
    marginTop: 2,
  },
  timeFilterContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(255, 255, 255, 0.75)',
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(226, 232, 240, 0.6)',
        paddingVertical: 10,
      },
    }),
  },
  timeFilterScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: THEME.radius.full,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        borderWidth: 0.8,
        borderColor: 'rgba(226, 232, 240, 0.85)',
        paddingVertical: 8,
        paddingHorizontal: 13,
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 6,
      },
    }),
  },
  timeChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  timeChipTodayActive: {
    backgroundColor: '#DC2626',
    borderColor: '#DC2626',
  },
  timeChipTomorrowActive: {
    backgroundColor: '#D97706',
    borderColor: '#D97706',
  },
  timeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  timeChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  feedSectionBlock: {
    marginBottom: 20,
  },
  feedSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  feedSectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  feedSectionTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#1E293B',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  sectionBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: THEME.radius.full,
  },
  sectionBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
  },
  filterSection: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(255, 255, 255, 0.65)',
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(226, 232, 240, 0.6)',
        paddingVertical: 7,
      },
    }),
  },
  filterScroll: {
    paddingHorizontal: 20,
    gap: 6,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(255, 255, 255, 0.88)',
        borderWidth: 0.8,
        borderColor: 'rgba(226, 232, 240, 0.8)',
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 1.5 },
        shadowOpacity: 0.03,
        shadowRadius: 5,
      },
    }),
  },
  campusChipLogo: {
    width: 18,
    height: 18,
    borderRadius: 9,
    marginRight: 6,
    backgroundColor: '#FFFFFF',
  },
  filterChipActive: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  feedContent: {
    padding: 16,
    paddingBottom: 90,
    ...Platform.select({
      ios: {
        paddingBottom: 120,
      },
    }),
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 80,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 8,
  },
  emptyEmoji: {
    fontSize: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 30,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.medium,
  },
  iosFabColumn: {
    position: 'absolute',
    right: 18,
    alignItems: 'center',
    gap: 12,
    zIndex: 99,
  },
  iosFabAdd: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#8B1A2B',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    shadowColor: '#8B1A2B',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  iosPlanesBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  iosPlanesBtnGlass: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 23,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
  },

  createModalSafe: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  createModalContainer: {
    flex: 1,
  },
  createModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  createCancelBtn: {
    padding: 6,
  },
  createCancelText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  createModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  createPublishBtn: {
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: THEME.radius.full,
  },
  createPublishBtnDisabled: {
    opacity: 0.4,
  },
  createPublishText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  createBody: {
    padding: 16,
    flex: 1,
  },
  createThemeLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  themeChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 16,
  },
  themeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
  },
  themeChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  createTextInput: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
    color: '#0F172A',
    textAlignVertical: 'top',
  },
  createFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  charCount: {
    fontSize: 12,
    color: '#94A3B8',
  },
  createAuthorNotice: {
    fontSize: 12,
    color: '#64748B',
  },
  guestLockedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    marginVertical: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FECDD3',
    ...THEME.shadows.medium,
  },
  guestLockedIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  guestLockedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 8,
  },
  guestLockedTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#B45309',
    letterSpacing: 0.5,
  },
  guestLockedTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 6,
    textAlign: 'center',
  },
  guestLockedSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 18,
    paddingHorizontal: 8,
  },
  guestLockedBtn: {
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
  guestLockedBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
