import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { BurstPost, BurstBgTheme } from '../types';
import { DUCK_AVATARS } from '../constants/avatars';
import { CAMPUSES } from '../constants/campuses';

interface BurstPostCardProps {
  post: BurstPost;
  onReact: (postId: string, reactionType: 'cuacks' | 'fire' | 'skull' | 'coffee') => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onReport: (postId: string) => void;
  onPressComments?: (postId: string) => void;
  onToggleAttend?: (postId: string) => void;
}

interface ThemeConfig {
  bg: string;
  border: string;
  accent: string;
  pollFill: string;
  activeChipBg: string;
}

const THEME_CONFIGS: Record<BurstBgTheme, ThemeConfig> = {
  purple: {
    bg: '#FAF5FF',
    border: '#E9D5FF',
    accent: '#7C3AED',
    pollFill: '#DDD6FE',
    activeChipBg: '#EDE9FE',
  },
  amber: {
    bg: '#FFFBEB',
    border: '#FDE68A',
    accent: '#D97706',
    pollFill: '#FCD34D',
    activeChipBg: '#FEF3C7',
  },
  crimson: {
    bg: '#FFF1F2',
    border: '#FECDD3',
    accent: '#A71930',
    pollFill: '#FDA4AF',
    activeChipBg: '#FFE4E6',
  },
  emerald: {
    bg: '#ECFDF5',
    border: '#A7F3D0',
    accent: '#059669',
    pollFill: '#6EE7B7',
    activeChipBg: '#D1FAE5',
  },
  blue: {
    bg: '#EFF6FF',
    border: '#BFDBFE',
    accent: '#2563EB',
    pollFill: '#93C5FD',
    activeChipBg: '#DBEAFE',
  },
  slate: {
    bg: '#F8FAFC',
    border: '#CBD5E1',
    accent: '#334155',
    pollFill: '#E2E8F0',
    activeChipBg: '#E2E8F0',
  },
  white: {
    bg: '#FFFFFF',
    border: '#E2E8F0',
    accent: '#A71930',
    pollFill: '#FEE2E2',
    activeChipBg: '#FEE2E2',
  },
};

export const BurstPostCard: React.FC<BurstPostCardProps> = ({
  post,
  onReact,
  onVotePoll,
  onReport,
  onPressComments,
  onToggleAttend,
}) => {
  const avatar = DUCK_AVATARS.find((a) => a.id === post.authorAvatarId) || DUCK_AVATARS[0];
  const campus = CAMPUSES.find((c) => c.id === post.campusId);
  const theme = THEME_CONFIGS[post.bgTheme] || THEME_CONFIGS.white;

  return (
    <View style={[styles.card, { backgroundColor: theme.bg, borderColor: theme.border }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.authorGroup}>
          <View style={[styles.avatarCircle, { backgroundColor: avatar.bgColor }]}>
            <Text style={styles.avatarEmoji}>{avatar.emoji}</Text>
          </View>
          <View style={styles.authorMeta}>
            <View style={styles.aliasRow}>
              <Text style={styles.alias}>@{post.authorAlias}</Text>
              <Text style={styles.separator}>•</Text>
              <Text style={styles.timeAgo}>{post.timeAgo}</Text>
            </View>
            <Text style={styles.faculty} numberOfLines={1}>
              {post.faculty}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          {campus && (
            <View style={[styles.campusPill, { backgroundColor: campus.color + '18', borderColor: campus.color + '40' }]}>
              <View style={[styles.campusDot, { backgroundColor: campus.color }]} />
              <Text style={[styles.campusText, { color: campus.color }]}>{campus.name}</Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.moreBtn}
            onPress={() => onReport(post.id)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="ellipsis-horizontal" size={16} color={THEME.colors.textMuted} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Plan Category Badge */}
      {post.planCategory ? (
        <View style={styles.planCategoryBadge}>
          <Text style={styles.planCategoryBadgeText}>{post.planCategory.toUpperCase()}</Text>
        </View>
      ) : null}

      {/* Plan Title */}
      {post.planTitle ? (
        <Text style={styles.planTitle}>{post.planTitle}</Text>
      ) : null}

      {/* Plan Meta (Location & Time) */}
      {(post.planLocation || post.planTime) && (
        <View style={styles.planMetaRow}>
          {post.planLocation ? (
            <View style={styles.planMetaItem}>
              <Ionicons name="location-sharp" size={13} color="#D97706" />
              <Text style={styles.planMetaText} numberOfLines={1}>{post.planLocation}</Text>
            </View>
          ) : null}
          {post.planTime ? (
            <View style={styles.planMetaItem}>
              <Ionicons name="time" size={13} color="#64748B" />
              <Text style={styles.planMetaText} numberOfLines={1}>{post.planTime}</Text>
            </View>
          ) : null}
        </View>
      )}

      {/* Post Content / Details */}
      <Text style={styles.content}>{post.content}</Text>

      {/* Interactive Poll */}
      {post.poll && (
        <View style={styles.pollWrapper}>
          {post.poll.question ? (
            <Text style={[styles.pollQuestion, { color: theme.accent }]}>{post.poll.question}</Text>
          ) : null}

          <View style={styles.pollOptions}>
            {post.poll.options.map((opt) => {
              const hasVoted = Boolean(post.poll?.userVotedOptionId);
              const isMyVote = post.poll?.userVotedOptionId === opt.id;
              const total = post.poll?.totalVotes || 1;
              const percent = Math.round((opt.votes / total) * 100);

              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[
                    styles.pollOptionBtn,
                    hasVoted && styles.pollOptionBtnVoted,
                    isMyVote && { borderColor: theme.accent },
                  ]}
                  onPress={() => onVotePoll(post.id, opt.id)}
                  disabled={hasVoted}
                  activeOpacity={0.75}
                >
                  {hasVoted && (
                    <View
                      style={[
                        styles.pollFillBar,
                        {
                          width: `${percent}%`,
                          backgroundColor: isMyVote ? theme.pollFill : '#E2E8F0',
                          opacity: 0.7,
                        },
                      ]}
                    />
                  )}

                  <View style={styles.pollOptionContent}>
                    <Text style={[styles.pollOptionText, isMyVote && { color: theme.accent, fontWeight: '700' }]}>
                      {isMyVote ? '✓ ' : ''}{opt.text}
                    </Text>
                    {hasVoted && (
                      <Text style={[styles.pollPercent, isMyVote && { color: theme.accent, fontWeight: '800' }]}>
                        {percent}%
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.pollFootnote}>
            {post.poll.totalVotes} votos • Encuesta anónima
          </Text>
        </View>
      )}

      {/* Expressive Duck Reactions Bar */}
      <View style={styles.footer}>
        <View style={styles.reactionsBar}>
          {/* 🦆 Cuack */}
          <TouchableOpacity
            style={[
              styles.reactBtn,
              post.userReactions?.includes('cuacks') && { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' },
            ]}
            onPress={() => onReact(post.id, 'cuacks')}
            activeOpacity={0.7}
          >
            <Text style={styles.reactEmoji}>🦆</Text>
            <Text style={[
              styles.reactCount,
              post.userReactions?.includes('cuacks') && { color: '#A71930', fontWeight: '800' },
            ]}>
              {post.reactions.cuacks}
            </Text>
          </TouchableOpacity>

          {/* 🔥 Fuego */}
          <TouchableOpacity
            style={[
              styles.reactBtn,
              post.userReactions?.includes('fire') && { backgroundColor: '#FEF3C7', borderColor: '#FCD34D' },
            ]}
            onPress={() => onReact(post.id, 'fire')}
            activeOpacity={0.7}
          >
            <Text style={styles.reactEmoji}>🔥</Text>
            <Text style={[
              styles.reactCount,
              post.userReactions?.includes('fire') && { color: '#D97706', fontWeight: '800' },
            ]}>
              {post.reactions.fire}
            </Text>
          </TouchableOpacity>

          {/* 💀 Muerto / F */}
          <TouchableOpacity
            style={[
              styles.reactBtn,
              post.userReactions?.includes('skull') && { backgroundColor: '#EDE9FE', borderColor: '#C4B5FD' },
            ]}
            onPress={() => onReact(post.id, 'skull')}
            activeOpacity={0.7}
          >
            <Text style={styles.reactEmoji}>💀</Text>
            <Text style={[
              styles.reactCount,
              post.userReactions?.includes('skull') && { color: '#7C3AED', fontWeight: '800' },
            ]}>
              {post.reactions.skull}
            </Text>
          </TouchableOpacity>

          {/* ☕ Cafeína */}
          <TouchableOpacity
            style={[
              styles.reactBtn,
              post.userReactions?.includes('coffee') && { backgroundColor: '#FEF9C3', borderColor: '#FDE047' },
            ]}
            onPress={() => onReact(post.id, 'coffee')}
            activeOpacity={0.7}
          >
            <Text style={styles.reactEmoji}>☕</Text>
            <Text style={[
              styles.reactCount,
              post.userReactions?.includes('coffee') && { color: '#854D0E', fontWeight: '800' },
            ]}>
              {post.reactions.coffee}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footerRight}>
          {/* Attend / RSVP Button */}
          {onToggleAttend && (
            <TouchableOpacity
              style={[
                styles.attendBtn,
                post.isAttendingByMe && styles.attendBtnActive,
              ]}
              onPress={() => onToggleAttend(post.id)}
              activeOpacity={0.8}
            >
              <Text style={styles.attendEmoji}>🦆</Text>
              <Text style={[styles.attendText, post.isAttendingByMe && styles.attendTextActive]}>
                {post.isAttendingByMe ? 'Apuntado' : 'Me apunto'} ({post.attendeesCount || 1})
              </Text>
            </TouchableOpacity>
          )}

          {/* Comments Button */}
          <TouchableOpacity
            style={styles.commentBtn}
            onPress={() => onPressComments ? onPressComments(post.id) : null}
            activeOpacity={0.7}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={16} color={THEME.colors.textSecondary} />
            <Text style={styles.commentCount}>
              {post.commentsCount > 0 ? post.commentsCount : 'Comentar'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: THEME.radius.xl,
    padding: 18,
    borderWidth: 1.5,
    marginBottom: 14,
    ...THEME.shadows.subtle,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  authorGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  avatarEmoji: {
    fontSize: 20,
  },
  authorMeta: {
    flex: 1,
  },
  aliasRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  alias: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.colors.text,
    letterSpacing: -0.2,
  },
  separator: {
    fontSize: 12,
    color: THEME.colors.textMuted,
  },
  timeAgo: {
    fontSize: 12,
    color: THEME.colors.textMuted,
  },
  faculty: {
    fontSize: 11,
    color: THEME.colors.textSecondary,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  campusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
  },
  campusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  campusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  moreBtn: {
    padding: 4,
  },
  content: {
    fontSize: 16,
    fontWeight: '600',
    color: THEME.colors.text,
    lineHeight: 23,
    letterSpacing: -0.2,
    marginBottom: 14,
  },
  pollWrapper: {
    marginBottom: 14,
    backgroundColor: 'rgba(255,255,255,0.6)',
    padding: 12,
    borderRadius: THEME.radius.lg,
  },
  pollQuestion: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  pollOptions: {
    gap: 8,
  },
  pollOptionBtn: {
    height: 42,
    borderRadius: THEME.radius.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    overflow: 'hidden',
    justifyContent: 'center',
    position: 'relative',
  },
  pollOptionBtnVoted: {
    borderColor: 'rgba(0,0,0,0.08)',
  },
  pollFillBar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: THEME.radius.md,
  },
  pollOptionContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    zIndex: 1,
  },
  pollOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.text,
  },
  pollPercent: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.colors.textSecondary,
  },
  pollFootnote: {
    fontSize: 11,
    color: THEME.colors.textMuted,
    marginTop: 6,
    marginLeft: 2,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  reactionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  reactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  reactEmoji: {
    fontSize: 13,
  },
  reactCount: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
  },
  commentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  commentCount: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
  },
  planCategoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0,0,0,0.06)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 6,
  },
  planCategoryBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: '#475569',
  },
  planTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
    lineHeight: 22,
  },
  planMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  planMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  planMetaText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  attendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: '#FED7AA',
  },
  attendBtnActive: {
    backgroundColor: '#FEF3C7',
    borderColor: '#D97706',
  },
  attendEmoji: {
    fontSize: 13,
  },
  attendText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#D97706',
  },
  attendTextActive: {
    fontWeight: '800',
    color: '#B45309',
  },
});
