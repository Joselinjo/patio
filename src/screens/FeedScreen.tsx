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
import { UGR_LIBRARIES, getTotalDucksInLibraries } from '../constants/libraries';
import { DUCK_AVATARS } from '../constants/avatars';
import { RadarScreen } from './RadarScreen';
import {
  subscribeToPatioPosts,
  reactToPost,
  votePoll,
  reportPost,
  createPost,
} from '../services/postsService';
import { subscribeToLibraries } from '../services/librariesService';

export const FeedScreen: React.FC = () => {
  const { profile } = useProfile();
  const [selectedCampus, setSelectedCampus] = useState<string>('all');
  const [posts, setPosts] = useState<BurstPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [libraries, setLibraries] = useState(UGR_LIBRARIES);

  // Modals
  const [showRadarModal, setShowRadarModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // New post state
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostTheme, setNewPostTheme] = useState<BurstBgTheme>('purple');
  const [isPublishing, setIsPublishing] = useState(false);

  // Local vote tracking for UI responsiveness
  const [votedOptionMap, setVotedOptionMap] = useState<Record<string, string>>({});

  const totalDucks = getTotalDucksInLibraries(libraries);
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

    // Sincronización en tiempo real de aforos de bibliotecas
    const unsubscribeLibs = subscribeToLibraries((liveLibs) => {
      setLibraries(liveLibs);
    });

    return () => {
      unsubscribePosts();
      unsubscribeLibs();
    };
  }, []);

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
        authorAlias: profile?.alias || 'anon_ugr',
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

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Top Navbar */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Image source={require('../../assets/icon.png')} style={styles.navLogo} resizeMode="contain" />
          <View>
            <Text style={styles.brandTitle}>Patio</Text>
            <Text style={styles.brandSubtitle}>Granada</Text>
          </View>
        </View>

        <View style={styles.userBadge}>
          <View style={[styles.avatarMiniWrap, { backgroundColor: myAvatar.bgColor }]}>
            <Text style={styles.avatarMiniEmoji}>{myAvatar.emoji}</Text>
          </View>
          <Text style={styles.userAlias}>@{profile?.alias || 'pato'}</Text>
        </View>
      </View>

      {/* Live Pulse Bar -> Opens Radar Modal */}
      <TouchableOpacity
        style={styles.radarBanner}
        onPress={() => setShowRadarModal(true)}
        activeOpacity={0.75}
      >
        <View style={styles.radarBannerLeft}>
          <Text style={styles.radarIcon}>🦆</Text>
          <Text style={styles.radarBannerText}>
            <Text style={{ fontWeight: '800', color: THEME.colors.primary }}>{totalDucks} patos</Text> en salas UGR ahora
          </Text>
        </View>
        <View style={styles.radarBannerLink}>
          <Text style={styles.radarBannerLinkText}>Ver aforos</Text>
          <Ionicons name="chevron-forward" size={14} color={THEME.colors.primary} />
        </View>
      </TouchableOpacity>

      {/* Campus Selector */}
      <View style={styles.filterSection}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          <TouchableOpacity
            onPress={() => setSelectedCampus('all')}
            style={[styles.filterChip, selectedCampus === 'all' && styles.filterChipActive]}
          >
            <Text style={[styles.filterChipText, selectedCampus === 'all' && styles.filterChipTextActive]}>
              🔥 Todo el Patio
            </Text>
          </TouchableOpacity>

          {CAMPUSES.map((c) => {
            const isSelected = selectedCampus === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => setSelectedCampus(c.id)}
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
          <Text style={styles.loadingText}>Conectando con el Patio de Granada...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.feedContent} showsVerticalScrollIndicator={false}>
          {filteredPosts.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🦆</Text>
              <Text style={styles.emptyTitle}>El Patio está tranquilo</Text>
              <Text style={styles.emptySubtitle}>Sé el primero en romper el hielo con una ráfaga o pregunta.</Text>
            </View>
          ) : (
            filteredPosts.map((post) => (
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
              />
            ))
          )}
        </ScrollView>
      )}

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.85}
        onPress={() => setShowCreateModal(true)}
      >
        <Ionicons name="add" size={26} color={THEME.colors.white} />
      </TouchableOpacity>

      {/* UGR LIBRARY OCCUPANCY RADAR MODAL */}
      <Modal
        visible={showRadarModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowRadarModal(false)}
      >
        <View style={styles.radarModalContainer}>
          <View style={styles.radarModalHeader}>
            <Text style={styles.radarModalTitle}>Aforos Bibliotecas UGR</Text>
            <TouchableOpacity
              onPress={() => setShowRadarModal(false)}
              style={styles.radarModalCloseBtn}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Ionicons name="close" size={22} color="#0F172A" />
            </TouchableOpacity>
          </View>
          <RadarScreen />
        </View>
      </Modal>

      {/* CREATE NEW POST MODAL */}
      <Modal
        visible={showCreateModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowCreateModal(false)}
      >
        <SafeAreaView style={styles.createModalSafe}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.createModalContainer}
          >
            <View style={styles.createModalHeader}>
              <TouchableOpacity
                onPress={() => setShowCreateModal(false)}
                style={styles.createCancelBtn}
              >
                <Text style={styles.createCancelText}>Cancelar</Text>
              </TouchableOpacity>

              <Text style={styles.createModalTitle}>Nuevo Cuack 🦆</Text>

              <TouchableOpacity
                style={[styles.createPublishBtn, (!newPostContent.trim() || isPublishing) && styles.createPublishBtnDisabled]}
                onPress={handleCreateNewPost}
                disabled={!newPostContent.trim() || isPublishing}
              >
                {isPublishing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.createPublishText}>Soltar</Text>
                )}
              </TouchableOpacity>
            </View>

            <View style={styles.createBody}>
              {/* Color Theme Selector */}
              <Text style={styles.createThemeLabel}>ATMÓSFERA DE COLOR</Text>
              <View style={styles.themeChipsRow}>
                {(['purple', 'amber', 'crimson', 'emerald', 'blue'] as BurstBgTheme[]).map((t) => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setNewPostTheme(t)}
                    style={[
                      styles.themeChip,
                      {
                        backgroundColor:
                          t === 'purple' ? '#FAF5FF' :
                          t === 'amber' ? '#FFFBEB' :
                          t === 'crimson' ? '#FFF1F2' :
                          t === 'emerald' ? '#ECFDF5' : '#EFF6FF',
                        borderColor:
                          t === 'purple' ? '#7C3AED' :
                          t === 'amber' ? '#D97706' :
                          t === 'crimson' ? '#A71930' :
                          t === 'emerald' ? '#059669' : '#2563EB',
                        borderWidth: newPostTheme === t ? 2.5 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.themeChipText, { color: '#0F172A' }]}>
                      {t === 'purple' ? '🟣 Cartuja' :
                       t === 'amber' ? '🟡 Salseo' :
                       t === 'crimson' ? '🔴 Patio' :
                       t === 'emerald' ? '🟢 Ciencias' : '🔵 Tech'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Text Area */}
              <TextInput
                style={styles.createTextInput}
                placeholder="¿Qué se cuece en tu facultad? Escribe sin filtro (anónimo)..."
                placeholderTextColor="#94A3B8"
                multiline
                value={newPostContent}
                onChangeText={setNewPostContent}
                maxLength={280}
                autoFocus
              />

              <View style={styles.createFooter}>
                <Text style={styles.charCount}>{newPostContent.length}/280</Text>
                <Text style={styles.createAuthorNotice}>
                  Publicando como <Text style={{ fontWeight: '800', color: THEME.colors.primary }}>@{profile?.alias || 'pato'}</Text>
                </Text>
              </View>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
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
  userAlias: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  radarBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#FECDD3',
  },
  radarBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  radarIcon: {
    fontSize: 15,
  },
  radarBannerText: {
    fontSize: 13,
    color: '#0F172A',
  },
  radarBannerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  radarBannerLinkText: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.colors.primary,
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
  radarModalContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  radarModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  radarModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  radarModalCloseBtn: {
    padding: 4,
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
});
