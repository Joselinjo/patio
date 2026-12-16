import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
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
import { MyPlansModal, parseEventDate } from '../components/MyPlansModal';
import { shareSmartEvent } from '../services/smartLinkService';
import {
  subscribeToPatioPosts,
  reactToPost,
  votePoll,
  reportPost,
  createPost,
  toggleAttendPlan,
  deletePost,
  isPostExpired,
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
import { rankAndFilterFeedItems, FeedSearchItem } from '../utils/localPlanSearch';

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
  const [selectedCampuses, setSelectedCampuses] = useState<string[]>(() => {
    if (selectedCampusFilter && selectedCampusFilter !== 'all') {
      return selectedCampusFilter.split(',').filter(Boolean);
    }
    return [];
  });
  const [showCampusDropdown, setShowCampusDropdown] = useState(false);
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

  // Búsqueda inteligente local
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchInputRef = useRef<TextInput>(null);

  const { width } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  const isMobile = !isWeb || width < 768;

  // Atajo de teclado nativo en Web: '/' o 'Cmd+K' / 'Ctrl+K' enfoca la barra instantáneamente
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeElement = document.activeElement;
      const tagName = activeElement?.tagName?.toLowerCase();
      const isTyping = tagName === 'input' || tagName === 'textarea' || (activeElement as HTMLElement)?.isContentEditable;

      if ((e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) && !isTyping) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && isTyping) {
        searchInputRef.current?.blur();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (selectedCampusFilter !== undefined) {
      if (selectedCampusFilter === 'all') {
        setSelectedCampuses([]);
      } else {
        setSelectedCampuses(selectedCampusFilter.split(',').filter(Boolean));
      }
    }
  }, [selectedCampusFilter]);

  const handleToggleCampus = (campusId: string) => {
    setSelectedCampuses((prev) => {
      const next = prev.includes(campusId)
        ? prev.filter((id) => id !== campusId)
        : [...prev, campusId];

      if (onSelectCampusFilter) {
        onSelectCampusFilter(next.length === 1 ? next[0] : (next.length === 0 ? 'all' : next.join(',')));
      }
      return next;
    });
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
        const allCurrentPosts = [...missingLocals, ...enrichedRealPosts];
        setPosts(allCurrentPosts);
        setLoading(false);

        // Comprobar si el usuario ya tiene algún plan publicado con 30 o más asistentes (Anfitrión Legendario)
        if (profile?.alias && profile.alias !== 'Invitado' && saveProfile) {
          const myLegendary = allCurrentPosts.find(
            (p) =>
              (p.isCreatedByMe ||
                (p.authorAlias && p.authorAlias.toLowerCase() === profile.alias.toLowerCase())) &&
              (p.attendeesCount || 0) >= 30
          );
          if (myLegendary) {
            const hasStamp = (profile.stamps || []).some(
              (s) => (s.id === 'stamp-legendary-host' || s.id === 'stamp-multi-events-created') && !s.isLocked
            );
            if (!hasStamp) {
              const updated = awardPassportStamp('stamp-legendary-host', profile.stamps || [], {
                dateFormatted: 'Completado',
                location: myLegendary.planLocation || 'Granada',
                eventTitle: myLegendary.planTitle || 'Convocatoria Masiva',
              });
              saveProfile({ stamps: updated });
            }
          }
        }
      },
      (err) => {
        console.error('Error fetching Firestore posts:', err);
        setLoading(false);
      }
    );

    // Cargar eventos reales de Zaguán para Toda Granada
    let isMounted = true;
    fetchAllZaguanEvents('all', profile?.uid)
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

      // Comprobar si el plan pertenece al usuario y alcanza 30 o más asistentes (Anfitrión Legendario)
      const isMyPost = Boolean(
        targetPost.isCreatedByMe ||
        (targetPost.authorAlias && profile.alias && targetPost.authorAlias.toLowerCase() === profile.alias.toLowerCase())
      );
      const nextCount = Math.max(0, (targetPost.attendeesCount || 0) + delta);
      if (isMyPost && nextCount >= 30) {
        updatedStamps = awardPassportStamp('stamp-legendary-host', updatedStamps, {
          dateFormatted: 'Hoy',
          location: targetPost.planLocation || 'Granada',
          eventTitle: targetPost.planTitle || 'Convocatoria Masiva',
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
          const baseCount = e.attendeesCount ?? e.attendingCampusDucks ?? 0;
          const nextCount = Math.max(0, baseCount + delta);
          return {
            ...e,
            isConfirmedByMe: willAttend,
            attendeesCount: nextCount,
            attendingCampusDucks: nextCount,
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

  const zaguanEventIdsSet = useMemo(() => {
    return new Set(zaguanEvents.map((e) => e.id));
  }, [zaguanEvents]);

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

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const result: PlannedEvent[] = [];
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

      let eventDate: Date | null = rawDateObj;
      if (!eventDate && createdDateObj && createdDateObj.getTime() < startOfToday.getTime()) {
        const dateStr = (item.dateFormatted || item.time || '').trim().toLowerCase();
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
      const isPast = isDatePast || (isFromZaguan && !isStillInZaguan);

      if (isPast) {
        const cleanDateFormatted =
          (item.dateFormatted?.toLowerCase() === 'hoy' || !item.dateFormatted)
            ? 'Finalizado'
            : item.dateFormatted;

        result.push({
          ...item,
          rawDate: eventDate || item.rawDate,
          dateFormatted: cleanDateFormatted,
          time: cleanDateFormatted === 'Finalizado' ? '' : item.time,
          imageUrl: undefined,
          smartEmbedUrl: undefined,
          smartEmbedProvider: undefined,
          contactMethod: 'none',
          contactValue: undefined,
          url: undefined,
          sourceUrl: undefined,
          invitationCode: undefined,
        });
      } else {
        result.push(item);
      }
    }

    return result;
  }, [isLoggedIn, localPlans, zaguanEvents, zaguanEventIdsSet]);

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
    if (!isLoggedIn) {
      setAuthMode('login');
      setShowAuthModal(true);
      return;
    }

    // Optimistic local hide
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    try {
      await reportPost(postId);
    } catch (err) {
      console.warn('Error al reportar post:', err);
    }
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

  const handleDeletePost = async (postId: string) => {
    // 1. Quitar de forma inmediata y optimista del feed
    setPosts((prev) => prev.filter((p) => p.id !== postId));

    // 2. Borrar de Firestore y blacklist local en postsService
    try {
      await deletePost(postId);
    } catch (err) {
      console.warn('Error deleting post from Firestore:', err);
    }

    // 3. Borrar de la agenda y planes creados locales
    try {
      await deleteLocalCreatedPlan(postId);
    } catch (err) {
      console.warn('Error deleting from local plans:', err);
    }
  };

  // Los eventos oficiales de Zaguán SOLO salen cuando no hay campus restrictivo ('all' o ninguno seleccionado)
  const isAllCampuses = selectedCampuses.length === 0;

  const filteredEvents = useMemo(() => {
    if (!isAllCampuses) {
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
  }, [zaguanEvents, isAllCampuses, timeFilter]);

  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      if ((p as any).isPrivate) {
        return false;
      }
      // Si hay campus seleccionados, filtrar posts que pertenezcan a alguno de ellos (o que sean de 'all')
      if (!isAllCampuses && !selectedCampuses.includes(p.campusId) && p.campusId !== 'all') {
        return false;
      }
      // Filtrar planes cuya fecha ya haya pasado
      if (isPostExpired(p)) {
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
  }, [posts, isAllCampuses, selectedCampuses, timeFilter]);

  const todayCount = useMemo(() => {
    const evts = isAllCampuses
      ? zaguanEvents.filter((e) => {
        const h = getHastaEventValidity(e.dateFormatted, e.time, (e as any).rawDate, e.isUntilDate);
        return isTodayEvent(e.dateFormatted, (e as any).rawDate) || h.inToday;
      }).length
      : 0;
    const psts = posts.filter((p) => {
      if ((p as any).isPrivate) return false;
      if (!isAllCampuses && !selectedCampuses.includes(p.campusId) && p.campusId !== 'all') return false;
      if (isPostExpired(p)) return false;
      if (!p.planTime) return true;
      const h = getHastaEventValidity(p.planTime, undefined, (p as any).rawDate, false);
      return isTodayEvent(p.planTime, (p as any).rawDate) || h.inToday;
    }).length;
    return evts + psts;
  }, [zaguanEvents, posts, isAllCampuses, selectedCampuses]);

  const tomorrowCount = useMemo(() => {
    const evts = isAllCampuses
      ? zaguanEvents.filter((e) => {
        const h = getHastaEventValidity(e.dateFormatted, e.time, (e as any).rawDate, e.isUntilDate);
        return isTomorrowEvent(e.dateFormatted, (e as any).rawDate) || h.inTomorrow;
      }).length
      : 0;
    const psts = posts.filter((p) => {
      if ((p as any).isPrivate) return false;
      if (!isAllCampuses && !selectedCampuses.includes(p.campusId) && p.campusId !== 'all') return false;
      if (isPostExpired(p)) return false;
      if (!p.planTime) return false;
      const h = getHastaEventValidity(p.planTime, undefined, (p as any).rawDate, false);
      return isTomorrowEvent(p.planTime, (p as any).rawDate) || h.inTomorrow;
    }).length;
    return evts + psts;
  }, [zaguanEvents, posts, isAllCampuses, selectedCampuses]);

  const upcomingCount = useMemo(() => {
    const evts = isAllCampuses
      ? zaguanEvents.filter((e) => {
        const h = getHastaEventValidity(e.dateFormatted, e.time, (e as any).rawDate, e.isUntilDate);
        return h.isHasta
          ? h.inUpcoming
          : (!isTodayEvent(e.dateFormatted, (e as any).rawDate) && !isTomorrowEvent(e.dateFormatted, (e as any).rawDate));
      }).length
      : 0;
    const psts = posts.filter((p) => {
      if ((p as any).isPrivate) return false;
      if (!isAllCampuses && !selectedCampuses.includes(p.campusId) && p.campusId !== 'all') return false;
      if (isPostExpired(p)) return false;
      if (!p.planTime) return false;
      const h = getHastaEventValidity(p.planTime, undefined, (p as any).rawDate, false);
      return h.isHasta
        ? h.inUpcoming
        : (!isTodayEvent(p.planTime, (p as any).rawDate) && !isTomorrowEvent(p.planTime, (p as any).rawDate));
    }).length;
    return evts + psts;
  }, [zaguanEvents, posts, isAllCampuses, selectedCampuses]);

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

  const [showScrollTop, setShowScrollTop] = useState(false);
  const feedScrollRef = useRef<ScrollView>(null);

  // Listener para scroll en Web (window)
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleWinScroll = () => {
        const y = window.scrollY || document.documentElement?.scrollTop || 0;
        setShowScrollTop(y > 350);
      };
      window.addEventListener('scroll', handleWinScroll, { passive: true });
      return () => window.removeEventListener('scroll', handleWinScroll);
    }
  }, []);

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    setShowScrollTop(y > 350);
  };

  const handleScrollToTop = () => {
    feedScrollRef.current?.scrollTo({ y: 0, animated: true });
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {
        window.scrollTo(0, 0);
      }
    }
  };

  const visibleItems = useMemo(() => {
    if (!searchQuery.trim()) {
      return unifiedItems;
    }
    return rankAndFilterFeedItems(unifiedItems as FeedSearchItem[], searchQuery) as FeedItem[];
  }, [unifiedItems, searchQuery]);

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

      {/* Barra de Búsqueda Inteligente unificada con "Solo planes de Patio" */}
      <View style={styles.webSearchWrapper}>
        <View style={styles.webSearchRow}>
          <View style={[styles.webSearchBar, isSearchFocused && styles.webSearchBarFocused]}>
            <Ionicons
              name="search"
              size={18}
              color={isSearchFocused ? THEME.colors.primary : '#64748B'}
              style={styles.webSearchIcon}
            />
            <TextInput
              ref={searchInputRef}
              style={styles.webSearchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Buscar por plan, lugar o vibe..."
              placeholderTextColor="#94A3B8"
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setIsSearchFocused(false)}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              clearButtonMode="never"
            />
            {searchQuery.length > 0 ? (
              <TouchableOpacity
                onPress={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                style={styles.webSearchClearBtn}
                activeOpacity={0.7}
                accessibilityLabel="Limpiar búsqueda"
              >
                <Ionicons name="close-circle" size={18} color="#94A3B8" />
              </TouchableOpacity>
            ) : isWeb ? (
              <View style={styles.webSearchShortcutBadge}>
                <Text style={styles.webSearchShortcutText}>/</Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>

      {/* Selector Temporal con botón Split "Todos" y desplegable de Campus (Zaguán style) */}
      <View style={styles.timeFilterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.timeFilterScroll}>
          {/* Botón Split "Todos" */}
          <View
            style={[
              styles.filterChipSplit,
              (timeFilter === 'all' || selectedCampuses.length > 0) && styles.filterChipSplitActive,
            ]}
          >
            <TouchableOpacity
              onPress={() => {
                setTimeFilter('all');
                setSelectedCampuses([]);
                if (onSelectCampusFilter) onSelectCampusFilter('all');
              }}
              style={styles.filterChipSplitLeft}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.filterChipText,
                  (timeFilter === 'all' || selectedCampuses.length > 0) && styles.filterChipTextActive,
                ]}
              >
                Todos{selectedCampuses.length > 0 ? ` (${selectedCampuses.length})` : ''}
              </Text>
            </TouchableOpacity>

            <View
              style={[
                styles.filterChipSplitDivider,
                (timeFilter === 'all' || selectedCampuses.length > 0) && styles.filterChipSplitDividerActive,
              ]}
            />

            <TouchableOpacity
              onPress={() => setShowCampusDropdown((prev) => !prev)}
              style={styles.filterChipSplitRight}
              activeOpacity={0.8}
              accessibilityLabel="Desplegable de campus"
            >
              <Ionicons
                name={showCampusDropdown ? 'chevron-up' : 'chevron-down'}
                size={13}
                color={(timeFilter === 'all' || selectedCampuses.length > 0) ? '#FFFFFF' : '#475569'}
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.timeChip, timeFilter === 'today' && styles.timeChipActive]}
            onPress={() => setTimeFilter(timeFilter === 'today' ? 'all' : 'today')}
            activeOpacity={0.8}
          >
            <Ionicons name="flame-outline" size={13} color={timeFilter === 'today' ? '#FFFFFF' : '#475569'} />
            <Text style={[styles.timeChipText, timeFilter === 'today' && styles.timeChipTextActive]}>
              Hoy {todayCount > 0 ? `(${todayCount})` : ''}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.timeChip, timeFilter === 'tomorrow' && styles.timeChipActive]}
            onPress={() => setTimeFilter(timeFilter === 'tomorrow' ? 'all' : 'tomorrow')}
            activeOpacity={0.8}
          >
            <Ionicons name="flash-outline" size={13} color={timeFilter === 'tomorrow' ? '#FFFFFF' : '#475569'} />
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

        {/* Desplegable de Campus con multiselección: Fuentenueva, Cartuja, Centro, PTS, Aynadamar */}
        {showCampusDropdown && (
          <View style={styles.campusDropdownContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.campusDropdownScroll}>
              {CAMPUSES.map((c) => {
                const isSelected = selectedCampuses.includes(c.id);
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => handleToggleCampus(c.id)}
                    style={[
                      styles.campusSelectChip,
                      isSelected && { backgroundColor: c.color, borderColor: c.color },
                    ]}
                    activeOpacity={0.8}
                  >
                    <Image
                      source={c.logo}
                      style={styles.campusChipLogo}
                      resizeMode="contain"
                    />
                    <Text
                      style={[
                        styles.campusSelectChipText,
                        isSelected && styles.campusSelectChipTextActive,
                      ]}
                    >
                      {c.shortName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Feed Stream */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={THEME.colors.primary} />
          <Text style={styles.loadingText}>Cargando planes...</Text>
        </View>
      ) : (
        <ScrollView
          ref={feedScrollRef}
          style={styles.feedScrollView}
          contentContainerStyle={[
            styles.feedContent,
            { paddingBottom: 130 + Math.max(insets.bottom, 16) },
          ]}
          showsVerticalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={16}
        >
          {visibleItems.length === 0 ? (
            searchQuery.trim().length > 0 ? (
              <View style={styles.emptyState}>
                <View style={{ marginBottom: 12 }}>
                  <Ionicons name="search-outline" size={38} color="#94A3B8" />
                </View>
                <Text style={styles.emptyTitle}>Sin resultados para "{searchQuery.trim()}"</Text>
                <Text style={styles.emptySubtitle}>
                  No encontramos ningún plan que coincida con esa búsqueda. Prueba con términos como fiesta, concierto, tardeo, biblio o gratis.
                </Text>
                <TouchableOpacity
                  style={styles.emptySearchResetBtn}
                  onPress={() => setSearchQuery('')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.emptySearchResetBtnText}>Ver todos los planes</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.emptyState}>
                <View style={{ marginBottom: 12 }}>
                  <Ionicons name="calendar-outline" size={38} color="#94A3B8" />
                </View>
                <Text style={styles.emptyTitle}>Sin planes todavía</Text>
                <Text style={styles.emptySubtitle}>
                  No hay eventos programados para esta fecha o comunidad. ¡Sé el primero en proponer una quedada!
                </Text>
              </View>
            )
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
                            : isAllCampuses
                              ? 'Agenda & Quedadas Granada'
                              : `Planes ${selectedCampuses.map((id) => CAMPUSES.find((c) => c.id === id)?.shortName).filter(Boolean).join(', ')}`}
                    </Text>
                  </View>
                  <View style={styles.sectionBadge}>
                    <Text style={styles.sectionBadgeText}>{visibleItems.length}</Text>
                  </View>
                </View>

                {(() => {
                  let adSlotCounter = 0;
                  return visibleItems.map((item, index) => {
                    const showAdAfter = index === 2 || (index > 2 && (index + 1) % 6 === 0);
                    const adSlotIndex = showAdAfter ? adSlotCounter++ : 0;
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
                        onDelete={handleDeletePost}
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
                            slotIndex={adSlotIndex}
                            currentCampus={selectedCampuses[0] || 'all'}
                            onNavigateToPassport={onNavigateToPassport}
                          />
                        )}
                      </React.Fragment>
                    );
                  });
                })()}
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
          {/* Botón volver arriba en iOS integrado en la columna para evitar solapamientos */}
          {showScrollTop && (
            <TouchableOpacity
              style={styles.iosScrollToTopBtn}
              onPress={handleScrollToTop}
              activeOpacity={0.85}
              accessibilityLabel="Volver al principio"
            >
              <Ionicons name="chevron-up" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          )}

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

      {/* Botón volver arriba en Web y Android al hacer scroll */}
      {showScrollTop && (isWeb || Platform.OS !== 'ios') && (
        <TouchableOpacity
          style={[
            styles.scrollToTopBtn,
            isWeb
              ? (isMobile ? styles.scrollToTopBtnWebMobile : styles.scrollToTopBtnDesktop)
              : styles.scrollToTopBtnMobile,
          ]}
          onPress={handleScrollToTop}
          activeOpacity={0.85}
          accessibilityLabel="Volver al principio"
        >
          <Ionicons name="chevron-up" size={isMobile ? 22 : 18} color="#FFFFFF" />
          {!isMobile && <Text style={styles.scrollToTopLabel}>Arriba</Text>}
        </TouchableOpacity>
      )}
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
  /* Split Button "Todos" estilo Zaguán */
  filterChipSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: THEME.radius.full,
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  filterChipSplitActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  filterChipSplitLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 7,
  },
  filterChipSplitRight: {
    paddingLeft: 4,
    paddingRight: 10,
    paddingVertical: 7,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterChipSplitDivider: {
    width: 1,
    height: 14,
    backgroundColor: '#CBD5E1',
  },
  filterChipSplitDividerActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },

  /* Desplegable de Campus */
  campusDropdownContainer: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    marginTop: 6,
  },
  campusDropdownScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  campusSelectChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
  },
  campusSelectChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  campusSelectChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  timeChipActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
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

  /* Pulsador para ocultar Zaguán */
  zaguanFilterBar: {
    marginBottom: 14,
  },
  zaguanPulsador: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  zaguanPulsadorActive: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FDBA74',
  },
  zaguanPulsadorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  zaguanPulsadorIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  zaguanPulsadorIconBoxActive: {
    backgroundColor: '#FFEDD5',
    borderColor: '#FDBA74',
  },
  zaguanPulsadorLogo: {
    width: 20,
    height: 20,
  },
  zaguanPulsadorTextCol: {
    flex: 1,
  },
  zaguanPulsadorTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  zaguanPulsadorTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  zaguanPulsadorTitleActive: {
    color: '#9A3412',
  },
  activeFilterPill: {
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  activeFilterPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#C2410C',
    textTransform: 'uppercase',
  },
  zaguanPulsadorSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },
  toggleTrack: {
    width: 42,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#CBD5E1',
    padding: 2,
    justifyContent: 'center',
  },
  toggleTrackActive: {
    backgroundColor: '#EA580C',
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleThumbActive: {
    transform: [{ translateX: 18 }],
  },

  /* Botón flotante volver arriba */
  scrollToTopBtn: {
    position: 'absolute',
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 9999,
  },
  scrollToTopBtnWebMobile: {
    bottom: 24,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  scrollToTopBtnMobile: {
    bottom: 160,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  iosScrollToTopBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  scrollToTopBtnDesktop: {
    bottom: 32,
    right: 36,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 24,
    gap: 6,
  },
  scrollToTopLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Barra de Búsqueda Inteligente Web */
  webSearchWrapper: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  webSearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  webSearchBar: {
    flex: 1,
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: THEME.radius.lg,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 0,
    ...Platform.select({
      web: {
        transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
      } as any,
    }),
  },
  webSearchBarFocused: {
    borderColor: THEME.colors.primary,
    backgroundColor: '#FFFFFF',
    ...Platform.select({
      web: {
        boxShadow: '0 0 0 3px rgba(139, 26, 43, 0.12)',
      } as any,
    }),
  },
  webSearchIcon: {
    marginRight: 8,
  },
  webSearchInput: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    color: '#0F172A',
    fontWeight: '500',
    paddingVertical: 0,
    paddingHorizontal: 0,
    ...Platform.select({
      web: {
        outlineStyle: 'none',
      } as any,
    }),
  },
  webSearchClearBtn: {
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    marginLeft: 6,
  },
  webSearchShortcutBadge: {
    backgroundColor: '#E2E8F0',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginLeft: 8,
    alignSelf: 'center',
  },
  webSearchShortcutText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  emptySearchResetBtn: {
    marginTop: 14,
    backgroundColor: THEME.colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: THEME.radius.full,
  },
  emptySearchResetBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});

