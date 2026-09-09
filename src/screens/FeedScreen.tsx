import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { CAMPUSES } from '../constants/campuses';
import { BurstPost, BurstBgTheme } from '../types';
import { BurstPostCard } from '../components/BurstPostCard';
import { DUCK_AVATARS } from '../constants/avatars';
import {
  subscribeToPatioPosts,
  reactToPost,
  votePoll,
  reportPost,
  createPost,
  toggleAttendPlan,
} from '../services/postsService';
import { StudentRegistrationModal } from '../components/StudentRegistrationModal';
import { ZaguanUnifiedAuthModal } from '../components/ZaguanUnifiedAuthModal';
import { CreateBurstModal } from '../components/CreateBurstModal';
import { PostCommentsModal } from '../components/PostCommentsModal';
import { INITIAL_PLANNED_EVENTS } from '../constants/plannedEvents';
import { INITIAL_PATIO_PLANS } from '../constants/initialPosts';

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
  const { profile } = useProfile();
  const [selectedCampus, setSelectedCampus] = useState<string>(selectedCampusFilter || 'all');
  const [posts, setPosts] = useState<BurstPost[]>(INITIAL_PATIO_PLANS);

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
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [selectedPostForComments, setSelectedPostForComments] = useState<BurstPost | null>(null);

  // New post state
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostTheme, setNewPostTheme] = useState<BurstBgTheme>('purple');
  const [isPublishing, setIsPublishing] = useState(false);

  // Local vote tracking for UI responsiveness
  const [votedOptionMap, setVotedOptionMap] = useState<Record<string, string>>({});

  const myAvatar = DUCK_AVATARS.find((a) => a.id === profile?.avatarId) || DUCK_AVATARS[0];

  useEffect(() => {
    // Sincronización en tiempo real con Cloud Firestore de publicaciones
    const unsubscribePosts = subscribeToPatioPosts(
      (realPosts) => {
        setPosts(realPosts);
        setLoading(false);
      },
      (err) => {
        console.error('Error fetching Firestore posts:', err);
        setLoading(false);
      }
    );

    return () => {
      unsubscribePosts();
    };
  }, []);

  const handleToggleAttend = async (postId: string) => {
    if (!profile?.isUgrVerified) {
      setAuthMode('register');
      setShowAuthModal(true);
      return;
    }

    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const willAttend = !p.isAttendingByMe;
        const delta = willAttend ? 1 : -1;
        toggleAttendPlan(postId, delta).catch(() => { });
        return {
          ...p,
          isAttendingByMe: willAttend,
          attendeesCount: Math.max(1, (p.attendeesCount || 1) + delta),
        };
      })
    );
  };

  const handleReaction = async (postId: string, reactionType: 'cuacks' | 'fire' | 'skull' | 'coffee') => {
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
    if (!profile?.isUgrVerified) {
      setShowVerifyModal(true);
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

  const handleReport = (postId: string) => {
    Alert.alert(
      'Denunciar publicación',
      '¿Deseas reportar este contenido? Tras 3 denuncias de la comunidad se oculta automáticamente.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Denunciar',
          style: 'destructive',
          onPress: async () => {
            // Optimistic local hide if close to 3
            setPosts((prev) => prev.filter((p) => p.id !== postId));
            await reportPost(postId);
            Alert.alert('Reporte enviado', 'Gracias por mantener limpio el Patio.');
          },
        },
      ]
    );
  };

  const handleCreateNewPost = async () => {
    if (!newPostContent.trim()) {
      Alert.alert('Escribe algo', 'Introduce un mensaje o consulta para tu facultad.');
      return;
    }

    setIsPublishing(true);
    try {
      await createPost({
        authorAlias: profile?.alias || 'anon_campus',
        authorAvatarId: profile?.avatarId || 'pato-clasico',
        campusId: profile?.campusId || 'fuentenueva',
        faculty: profile?.faculty || 'Facultad de Ciencias',
        content: newPostContent.trim(),
        bgTheme: newPostTheme,
        reactions: { cuacks: 1, fire: 0, skull: 0, coffee: 0 },
        commentsCount: 0,
        reportsCount: 0,
      });

      setNewPostContent('');
      setShowCreateModal(false);
      Alert.alert('¡Publicado en el Patio! 🦆', 'Tu mensaje ya está visible para toda la comunidad en directo.');
    } catch (err) {
      console.error('Error creating post:', err);
      Alert.alert('Error', 'No se ha podido publicar en la base de datos.');
    } finally {
      setIsPublishing(false);
    }
  };

  const filteredPosts = posts.filter((p) => {
    if (selectedCampus === 'all') return true;
    return p.campusId === selectedCampus;
  });

  const isUgrVerified = Boolean(profile?.isUgrVerified);
  const visiblePosts = isUgrVerified ? filteredPosts : filteredPosts.slice(0, 3);
  const hiddenCount = Math.max(0, filteredPosts.length - 3);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Top Navbar (Solo en móvil; en Web la marca y el usuario ya están integrados en el menú lateral) */}
      {Platform.OS !== 'web' && (
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <Image source={require('../../assets/icon.png')} style={styles.navLogo} resizeMode="contain" />
            <View>
              <Text style={styles.brandSubtitle}>PLANES & EVENTOS POR FACULTADES</Text>
              <Text style={styles.brandTitle}>Patio</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.userBadge, !isUgrVerified && styles.userBadgeGuest]}
            onPress={() => {
              if (!isUgrVerified) {
                setAuthMode('register');
                setShowAuthModal(true);
              }
            }}
            activeOpacity={isUgrVerified ? 1 : 0.7}
          >
            <View style={[styles.avatarMiniWrap, { backgroundColor: isUgrVerified ? myAvatar.bgColor : '#F1F5F9' }]}>
              <Text style={styles.avatarMiniEmoji}>{isUgrVerified ? myAvatar.emoji : '🦆'}</Text>
            </View>
            <Text style={[styles.userAlias, !isUgrVerified && styles.userAliasGuest]}>
              {isUgrVerified ? `@${profile?.alias || 'pato'}` : 'Invitado • Crear cuenta'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Plan Destacado / Ticker */}
      {INITIAL_PLANNED_EVENTS.length > 0 && (
        <TouchableOpacity
          style={styles.fomoTicker}
          onPress={() => onNavigateToPlans && onNavigateToPlans()}
          activeOpacity={0.85}
        >
          <View style={styles.fomoTickerLeft}>
            <View style={styles.fomoTickerCalendarCircle}>
              <Ionicons name="sparkles" size={16} color="#D97706" />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.fomoTickerTag}>PLAN DESTACADO</Text>
                <Text style={styles.fomoTickerPeople}>
                  {INITIAL_PLANNED_EVENTS[0].attendingCampusDucks} patos van
                </Text>
              </View>
              <Text style={styles.fomoTickerTitle} numberOfLines={1}>
                {INITIAL_PLANNED_EVENTS[0].title}
              </Text>
            </View>
          </View>
          <Ionicons name="chevron-forward" size={16} color={THEME.colors.primary} />
        </TouchableOpacity>
      )}

      {/* Campus Selector */}
      <View style={styles.filterSection}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          <TouchableOpacity
            onPress={() => handleSelectCampus('all')}
            style={[styles.filterChip, selectedCampus === 'all' && styles.filterChipActive]}
          >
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
                <Text style={[styles.filterChipText, isSelected && styles.filterChipTextActive]}>
                  {c.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Feed Stream from Cloud Firestore */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={THEME.colors.primary} />
          <Text style={styles.loadingText}>Conectando con El Patio...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.feedContent} showsVerticalScrollIndicator={false}>
          {filteredPosts.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>📅</Text>
              <Text style={styles.emptyTitle}>Sin planes todavía</Text>
              <Text style={styles.emptySubtitle}>Sé el primero en proponer un plan universitario o quedada en esta facultad.</Text>
            </View>
          ) : (
            <>
              {visiblePosts.map((post) => (
                <BurstPostCard
                  key={post.id}
                  post={{
                    ...post,
                    poll: post.poll
                      ? {
                        ...post.poll,
                        userVotedOptionId: post.poll.userVotedOptionId || votedOptionMap[post.id],
                      }
                      : undefined,
                  }}
                  onReact={handleReaction}
                  onVotePoll={handleVotePoll}
                  onReport={handleReport}
                  onPressComments={() => setSelectedPostForComments(post)}
                  onToggleAttend={handleToggleAttend}
                />
              ))}

              {!isUgrVerified && (
                <View style={styles.guestLockedCard}>
                  <View style={styles.guestLockedIconWrap}>
                    <Ionicons name="lock-closed" size={22} color={THEME.colors.primary} />
                  </View>
                  <View style={styles.guestLockedTag}>
                    <Ionicons name="eye-outline" size={12} color="#B45309" />
                    <Text style={styles.guestLockedTagText}>VISTA PARCIAL DE INVITADO</Text>
                  </View>
                  <Text style={styles.guestLockedTitle}>
                    {hiddenCount > 0 ? `+${hiddenCount} planes universitarios ocultos` : 'Visibilidad restringida'}
                  </Text>
                  <Text style={styles.guestLockedSubtitle}>
                    Para acceder a todos los planes de tu facultad, proponer quedadas y comentar, crea tu cuenta gratuita.
                  </Text>
                  <TouchableOpacity
                    style={styles.guestLockedBtn}
                    onPress={() => {
                      setAuthMode('register');
                      setShowAuthModal(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="sparkles" size={17} color="#FFFFFF" />
                    <Text style={styles.guestLockedBtnText}>Crear cuenta gratis en El Patio</Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* Floating Action Button (Solo en móvil; en Web se ubica en el Sidebar estilo Twitter) */}
      {Platform.OS !== 'web' && (
        <TouchableOpacity
          style={styles.fab}
          activeOpacity={0.85}
          onPress={() => {
            if (!profile?.isUgrVerified) {
              setAuthMode('register');
              setShowAuthModal(true);
            } else {
              setShowCreateModal(true);
            }
          }}
        >
          <Ionicons name="add" size={26} color={THEME.colors.white} />
        </TouchableOpacity>
      )}



      {/* CREATE NEW PLAN MODAL */}
      <CreateBurstModal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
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

      {/* MODAL REGISTRO TRADICIONAL */}
      <StudentRegistrationModal
        visible={showVerifyModal}
        onClose={() => setShowVerifyModal(false)}
        onSuccess={() => {
          setShowVerifyModal(false);
        }}
        onOpenLogin={() => {
          setShowVerifyModal(false);
          setAuthMode('login');
          setShowAuthModal(true);
        }}
        reason="feed"
      />

      {/* MODAL ACCESO UNIFICADO ZAGUÁN (GOOGLE / APPLE / CORREO) */}
      <ZaguanUnifiedAuthModal
        visible={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        initialMode={authMode}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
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
  navLogo: {
    width: 28,
    height: 28,
    borderRadius: 7,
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
  filterSection: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  filterScroll: {
    paddingHorizontal: 20,
    gap: 6,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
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
