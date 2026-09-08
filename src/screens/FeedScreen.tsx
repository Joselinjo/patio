import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { CAMPUSES } from '../constants/campuses';
import { DUCK_AVATARS } from '../constants/avatars';

interface Post {
  id: string;
  authorAlias: string;
  authorAvatarId: string;
  campusId: string;
  faculty: string;
  content: string;
  timeAgo: string;
  votes: number;
  commentsCount: number;
  reportsCount: number;
  isReportedByMe?: boolean;
}

const INITIAL_POSTS: Post[] = [
  {
    id: '1',
    authorAlias: 'PatoNocturno42',
    authorAvatarId: 'pato-fiestero',
    campusId: 'fuentenueva',
    faculty: 'Facultad de Ciencias',
    content: '¿Alguien sabe por qué la biblioteca de Ciencias tenía cola hoy a las 8:15? Se supone que las clases acaban de empezar 😭🦆',
    timeAgo: 'hace 12m',
    votes: 34,
    commentsCount: 9,
    reportsCount: 0,
  },
  {
    id: '2',
    authorAlias: 'PatitoFilosofico99',
    authorAvatarId: 'pato-zen',
    campusId: 'cartuja',
    faculty: 'Facultad de Filosofía y Letras',
    content: 'Subir la cuesta de Cartuja a las 8:30 con niebla granadina debería convalidar 6 créditos ECTS de senderismo extremo.',
    timeAgo: 'hace 45m',
    votes: 112,
    commentsCount: 23,
    reportsCount: 0,
  },
  {
    id: '3',
    authorAlias: 'PatoCafetero11',
    authorAvatarId: 'pato-cafetero',
    campusId: 'centro',
    faculty: 'Facultad de Derecho',
    content: 'El café del bar de Derecho sigue siendo el salvavidas oficial de la carrera. ¿Opiniones?',
    timeAgo: 'hace 2h',
    votes: 67,
    commentsCount: 15,
    reportsCount: 0,
  },
  {
    id: '4',
    authorAlias: 'CuackGranadino77',
    authorAvatarId: 'pato-incognito',
    campusId: 'aynadamar',
    faculty: 'ETSIIT',
    content: 'Dicen que han visto a un pato de verdad cruzando las vías del metro en Méndez Núñez. ¿Es una señal divina de Patio? 🦆',
    timeAgo: 'hace 3h',
    votes: 89,
    commentsCount: 18,
    reportsCount: 0,
  },
];

export const FeedScreen: React.FC = () => {
  const { profile, resetProfile } = useProfile();
  const [selectedCampusFilter, setSelectedCampusFilter] = useState<string>('all');
  const [posts, setPosts] = useState<Post[]>(INITIAL_POSTS);

  const currentAvatar = DUCK_AVATARS.find((a) => a.id === profile?.avatarId) || DUCK_AVATARS[0];

  const handleVote = (postId: string, delta: number) => {
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, votes: p.votes + delta } : p))
    );
  };

  const handleReport = (postId: string) => {
    Alert.alert(
      'Denunciar publicación',
      '¿Quieres denunciar este post por infringir las normas de Patio? (Auto-hide tras 3 denuncias)',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Denunciar',
          style: 'destructive',
          onPress: () => {
            setPosts((prev) =>
              prev
                .map((p) => {
                  if (p.id === postId) {
                    const newCount = p.reportsCount + 1;
                    if (newCount >= 3) return null; // Auto-hide
                    return { ...p, reportsCount: newCount, isReportedByMe: true };
                  }
                  return p;
                })
                .filter(Boolean) as Post[]
            );
          },
        },
      ]
    );
  };

  const filteredPosts = posts.filter((p) => {
    if (selectedCampusFilter === 'all') return true;
    return p.campusId === selectedCampusFilter;
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Top Navbar */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.navLogo}
            resizeMode="contain"
          />
          <Text style={styles.brandTitle}>Patio</Text>
        </View>

        <TouchableOpacity
          style={styles.profileBadge}
          onPress={() => {
            Alert.alert(
              `@${profile?.alias || 'Anon'}`,
              `Campus: ${profile?.campusId}\nFacultad: ${profile?.faculty}`,
              [
                { text: 'Cerrar', style: 'cancel' },
                {
                  text: 'Reiniciar Onboarding (Test)',
                  style: 'destructive',
                  onPress: resetProfile,
                },
              ]
            );
          }}
        >
          <View style={[styles.avatarMini, { backgroundColor: currentAvatar.bgColor }]}>
            <Text style={styles.avatarMiniEmoji}>{currentAvatar.emoji}</Text>
          </View>
          <Text style={styles.aliasMini}>@{profile?.alias || 'Pato'}</Text>
        </TouchableOpacity>
      </View>

      {/* Campus Selector Bar */}
      <View style={styles.filterSection}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          <TouchableOpacity
            onPress={() => setSelectedCampusFilter('all')}
            style={[styles.filterChip, selectedCampusFilter === 'all' && styles.filterChipActive]}
          >
            <Text style={[styles.filterChipText, selectedCampusFilter === 'all' && styles.filterChipTextActive]}>
              🔥 Todo Granada
            </Text>
          </TouchableOpacity>

          {CAMPUSES.map((c) => {
            const isSelected = selectedCampusFilter === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => setSelectedCampusFilter(c.id)}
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

      {/* Feed List */}
      <ScrollView contentContainerStyle={styles.feedContent} showsVerticalScrollIndicator={false}>
        {filteredPosts.map((post) => {
          const authorAvatar = DUCK_AVATARS.find((a) => a.id === post.authorAvatarId) || DUCK_AVATARS[0];
          const postCampus = CAMPUSES.find((c) => c.id === post.campusId);

          return (
            <View key={post.id} style={styles.postCard}>
              {/* Post Header */}
              <View style={styles.postHeader}>
                <View style={[styles.postAvatar, { backgroundColor: authorAvatar.bgColor }]}>
                  <Text style={styles.postAvatarEmoji}>{authorAvatar.emoji}</Text>
                </View>

                <View style={styles.postMeta}>
                  <View style={styles.postAuthorRow}>
                    <Text style={styles.postAuthor}>@{post.authorAlias}</Text>
                    <Text style={styles.postDot}>•</Text>
                    <Text style={styles.postTime}>{post.timeAgo}</Text>
                  </View>
                  <Text style={styles.postFaculty} numberOfLines={1}>
                    {post.faculty}
                  </Text>
                </View>

                {postCampus && (
                  <View style={[styles.postCampusBadge, { backgroundColor: postCampus.color + '15' }]}>
                    <Text style={[styles.postCampusBadgeText, { color: postCampus.color }]}>
                      {postCampus.name}
                    </Text>
                  </View>
                )}
              </View>

              {/* Content */}
              <Text style={styles.postContent}>{post.content}</Text>

              {/* Actions & Moderation */}
              <View style={styles.postFooter}>
                {/* Votes / Cuacks */}
                <View style={styles.votesContainer}>
                  <TouchableOpacity onPress={() => handleVote(post.id, 1)} style={styles.voteBtn}>
                    <Ionicons name="arrow-up" size={18} color={THEME.colors.primary} />
                  </TouchableOpacity>
                  <Text style={styles.votesCount}>{post.votes}</Text>
                  <TouchableOpacity onPress={() => handleVote(post.id, -1)} style={styles.voteBtn}>
                    <Ionicons name="arrow-down" size={18} color={THEME.colors.textMuted} />
                  </TouchableOpacity>
                </View>

                <View style={styles.rightActions}>
                  {/* Comments */}
                  <TouchableOpacity style={styles.actionBtn}>
                    <Ionicons name="chatbubble-outline" size={17} color={THEME.colors.textSecondary} />
                    <Text style={styles.actionText}>{post.commentsCount}</Text>
                  </TouchableOpacity>

                  {/* Auto-Hide / Report */}
                  <TouchableOpacity onPress={() => handleReport(post.id)} style={styles.actionBtn}>
                    <Ionicons name="flag-outline" size={16} color={THEME.colors.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* Floating Action Button (New Post) */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.85}
        onPress={() => Alert.alert('Nuevo Cuack 🦆', 'El modal de creación de post se añadirá en el siguiente módulo.')}
      >
        <Ionicons name="add" size={28} color={THEME.colors.white} />
      </TouchableOpacity>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: THEME.spacing.sm,
    backgroundColor: THEME.colors.card,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navLogo: {
    width: 28,
    height: 28,
    borderRadius: 7,
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: THEME.colors.primary,
    letterSpacing: -0.5,
  },
  profileBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.background,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 6,
  },
  avatarMini: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarMiniEmoji: {
    fontSize: 12,
  },
  aliasMini: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  filterSection: {
    backgroundColor: THEME.colors.card,
    paddingVertical: THEME.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.borderSubtle,
  },
  filterScroll: {
    paddingHorizontal: THEME.spacing.lg,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.background,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  filterChipActive: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  filterChipTextActive: {
    color: THEME.colors.white,
    fontWeight: '700',
  },
  feedContent: {
    padding: THEME.spacing.md,
    gap: 12,
    paddingBottom: 90,
  },
  postCard: {
    backgroundColor: THEME.colors.card,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.subtle,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: THEME.spacing.sm,
    gap: 10,
  },
  postAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postAvatarEmoji: {
    fontSize: 18,
  },
  postMeta: {
    flex: 1,
  },
  postAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  postAuthor: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  postDot: {
    fontSize: 12,
    color: THEME.colors.textMuted,
  },
  postTime: {
    fontSize: 12,
    color: THEME.colors.textMuted,
  },
  postFaculty: {
    fontSize: 11,
    color: THEME.colors.textSecondary,
    marginTop: 1,
  },
  postCampusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: THEME.radius.full,
  },
  postCampusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  postContent: {
    fontSize: 15,
    lineHeight: 22,
    color: THEME.colors.text,
    marginBottom: THEME.spacing.md,
  },
  postFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: THEME.spacing.xs,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.borderSubtle,
  },
  votesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.background,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 4,
  },
  voteBtn: {
    padding: 6,
  },
  votesCount: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.colors.text,
    minWidth: 24,
    textAlign: 'center',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    padding: 4,
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.medium,
  },
});
