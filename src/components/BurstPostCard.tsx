import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Image,
  Platform,
  Linking,
  Share,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { BurstPost } from '../types';
import { DUCK_AVATARS } from '../constants/avatars';
import { DuckAvatarImage } from './DuckAvatarImage';
import { CAMPUSES } from '../constants/campuses';
import { useProfile } from '../context/ProfileContext';
import { SmartEmbedCard } from './SmartEmbedCard';
import { ConfirmModal } from './ConfirmModal';
import { getWhatsAppLink, getInstagramLink } from '../utils/smartEmbeds';
import { shareSmartEvent } from '../services/smartLinkService';
import { DEMO_MODE } from '../config/demo';

interface BurstPostCardProps {
  post: BurstPost;
  onReact?: (postId: string, reactionType: 'cuacks' | 'fire' | 'skull' | 'coffee') => void;
  onVotePoll?: (postId: string, optionId: string) => void;
  onReport?: (postId: string) => void;
  onPressComments?: (postId: string) => void;
  onToggleAttend?: (postId: string) => void;
  onDelete?: (postId: string) => void;
  isLoggedIn?: boolean;
  onRequestAuth?: () => void;
}

const CAMPUS_CARD_THEMES: Record<string, { bg: string; border: string }> = {
  cartuja: { bg: '#FAF5FF', border: '#E9D5FF' },     // soft lavender
  fuentenueva: { bg: '#F0F7FF', border: '#BFDBFE' }, // soft sky blue
  centro: { bg: '#FFF5F5', border: '#FECDD3' },      // soft rose
  pts: { bg: '#F2FDF7', border: '#A7F3D0' },         // soft emerald
  aynadamar: { bg: '#FFFDF5', border: '#FDE68A' },   // soft amber
};

const getCategoryDisplay = (rawCategory: string): { icon: keyof typeof Ionicons.glyphMap; label: string } => {
  // Strip emojis from text
  const clean = rawCategory
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}]/gu, '')
    .trim();

  const lower = clean.toLowerCase();
  let icon: keyof typeof Ionicons.glyphMap = 'compass-outline';

  if (lower.includes('viaje') || lower.includes('coche') || lower.includes('blabla') || lower.includes('ruta')) {
    icon = 'car-outline';
    return { icon, label: 'Viaje' };
  } else if (lower.includes('café') || lower.includes('cafe') || lower.includes('tapa') || lower.includes('tapeo') || lower.includes('caña') || lower.includes('cerveza') || lower.includes('bar') || lower.includes('chill') || lower.includes('desayuno')) {
    icon = 'beer-outline';
    return { icon, label: 'Café' };
  } else if (lower.includes('comida') || lower.includes('picnic') || lower.includes('paella')) {
    icon = 'restaurant-outline';
    return { icon, label: 'Comida' };
  } else if (lower.includes('fiesta') || lower.includes('noche') || lower.includes('bail') || lower.includes('copas')) {
    icon = 'moon-outline';
    return { icon, label: 'Fiesta' };
  } else if (lower.includes('deport') || lower.includes('aire libre') || lower.includes('gym') || lower.includes('partido') || lower.includes('pádel') || lower.includes('padel')) {
    icon = 'fitness-outline';
    return { icon, label: 'Deporte' };
  } else if (lower.includes('músic') || lower.includes('musica') || lower.includes('conciert') || lower.includes('banda') || lower.includes('jam')) {
    icon = 'musical-notes-outline';
    return { icon, label: 'Música' };
  } else if (lower.includes('cultur') || lower.includes('teatro') || lower.includes('cine') || lower.includes('expo') || lower.includes('arte')) {
    icon = 'color-palette-outline';
    return { icon, label: 'Cultura' };
  } else if (lower.includes('otro')) {
    icon = 'ellipsis-horizontal-circle-outline';
    return { icon, label: 'Otros' };
  }

  return { icon, label: clean || rawCategory };
};

const getTicketDateParts = (dateTime?: string): { dayLabel: string; timeLabel: string } => {
  if (!dateTime) return { dayLabel: '', timeLabel: '' };
  const tokens = dateTime
    .split('•')
    .map((item) => item.trim())
    .filter(Boolean);

  if (tokens.length >= 2) {
    return {
      dayLabel: tokens[0].toUpperCase(),
      timeLabel: tokens.slice(1).join(' • '),
    };
  }

  return { dayLabel: dateTime.toUpperCase(), timeLabel: '' };
};

export const BurstPostCard: React.FC<BurstPostCardProps> = ({
  post,
  onReact,
  onVotePoll,
  onReport,
  onPressComments,
  onToggleAttend,
  onDelete,
  isLoggedIn = false,
  onRequestAuth,
}) => {
  const avatar = DUCK_AVATARS.find((a) => a.id === post.authorAvatarId) || DUCK_AVATARS[0];
  const campus = CAMPUSES.find((c) => c.id === post.campusId);
  const cardTheme = (post.campusId && CAMPUS_CARD_THEMES[post.campusId]) || { bg: '#FFFFFF', border: '#E2E8F0' };
  const categoryInfo = post.planCategory ? getCategoryDisplay(post.planCategory) : null;
  const isAttending = Boolean(isLoggedIn && post.isAttendingByMe);
  const campusEyebrow = post.campusId === 'all'
    ? 'TODA GRANADA'
    : (campus?.shortName || 'CAMPUS').toUpperCase();
  const eyebrowText = `${(categoryInfo?.label || 'PLAN').toUpperCase()} • ${campusEyebrow}`;
  const ticketDate = getTicketDateParts(post.planTime);

  const { width } = useWindowDimensions();
  const isMobile = Platform.OS !== 'web' || width < 768;

  const { profile } = useProfile();
  const isMyPost = Boolean(profile?.alias && profile.alias === post.authorAlias && profile.alias !== 'Invitado');
  const [showReportModal, setShowReportModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const handleRequireAuth = () => {
    if (onRequestAuth) onRequestAuth();
  };

  const handleShare = async () => {
    await shareSmartEvent(post);
  };

  const handleOpenReportModal = () => {
    if (!isLoggedIn) {
      handleRequireAuth();
      return;
    }
    setShowReportModal(true);
  };

  const handleExecuteReport = () => {
    setShowReportModal(false);
    if (onReport) onReport(post.id);
  };

  const handleExecuteDelete = () => {
    setShowDeleteModal(false);
    if (onDelete) onDelete(post.id);
  };

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.authorGroup}>
          <DuckAvatarImage avatar={avatar} size={36} style={{ marginRight: 8 }} />
          <View style={styles.authorMeta}>
            <View style={styles.aliasRow}>
              <Text style={styles.alias} numberOfLines={1} ellipsizeMode="tail">
                @{post.authorAlias}
              </Text>
              {DEMO_MODE ? (
                <View style={styles.roleBadgeExample}>
                  <Text style={styles.roleBadgeExampleText}>Ejemplo</Text>
                </View>
              ) : post.userRole === 'external' ? (
                <View style={styles.roleBadgeCommunity}>
                  <Text style={styles.roleBadgeCommunityText}>Comunidad</Text>
                </View>
              ) : (
                <View style={styles.roleBadgeStudent}>
                  <Text style={styles.roleBadgeStudentText}>Estudiante</Text>
                </View>
              )}
            </View>
            <Text style={styles.faculty} numberOfLines={1}>
              {post.campusId === 'all'
                ? 'Toda Granada • Todos los campus'
                : (campus?.name || 'Campus Universitario')}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {/* Campus pill — solo desktop */}
          {!isMobile && (
            <View style={[styles.campusPill, post.campusId === 'all' && styles.campusPillAll]}>
              {post.campusId === 'all' ? (
                <Ionicons name="globe-outline" size={13} color="#92400E" />
              ) : campus?.logo ? (
                <Image source={campus.logo} style={styles.campusLogoMini} resizeMode="contain" />
              ) : (
                <Ionicons name="location-outline" size={12} color="#64748B" />
              )}
              <Text style={[styles.campusText, post.campusId === 'all' && styles.campusTextAll]}>
                {post.campusId === 'all' ? 'Toda Granada' : (campus?.shortName || 'Campus')}
              </Text>
            </View>
          )}

          {Boolean(onDelete && isMyPost) && (
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => setShowDeleteModal(true)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              activeOpacity={0.7}
              accessibilityLabel="Eliminar mi plan"
            >
              <Ionicons name="trash-outline" size={13.5} color="#DC2626" />
            </TouchableOpacity>
          )}

          {Boolean(onReport && !isMyPost) && (
            <TouchableOpacity
              style={styles.reportBtn}
              onPress={handleOpenReportModal}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              activeOpacity={0.7}
              accessibilityLabel="Denunciar"
            >
              <Ionicons name="flag-outline" size={13} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {Boolean(post.planTitle) && <Text style={styles.planEyebrow}>{eyebrowText}</Text>}

      {/* Plan Title */}
      {post.planTitle ? (
        <Text style={styles.planTitle}>{post.planTitle}</Text>
      ) : null}

      {/* Plan Meta (Location & Time) */}
      {(post.planLocation || post.planTime) && (
        <View style={styles.planMetaRow}>
          {post.planLocation ? (
            <View style={styles.planMetaItem}>
              <Ionicons name="location-sharp" size={13} color="#64748B" />
              <Text style={styles.planMetaText} numberOfLines={2}>{post.planLocation}</Text>
            </View>
          ) : null}
          {post.planTime ? (
            <View style={styles.planTicketBlock}>
              <Text style={styles.planTicketDay} numberOfLines={1}>{ticketDate.dayLabel}</Text>
              {Boolean(ticketDate.timeLabel) && (
                <Text style={styles.planTicketTime} numberOfLines={1}>{ticketDate.timeLabel}</Text>
              )}
            </View>
          ) : null}
        </View>
      )}

      {/* Post Content / Details */}
      {Boolean(!post.planTitle || (post.content && post.content.trim() !== post.planTitle.trim())) && (
        <Text style={styles.content}>{post.content}</Text>
      )}

      {/* Attached Media / GIF */}
      {post.mediaUrl ? (
        <Image
          source={{ uri: post.mediaUrl }}
          style={styles.postMediaImage}
          resizeMode="cover"
        />
      ) : null}

      {/* Smart Embed de plataforma externa */}
      {Boolean(post.smartEmbedUrl) && (
        <SmartEmbedCard url={post.smartEmbedUrl} />
      )}

      {/* Footer */}
      <View style={styles.footer}>
        <View style={styles.actionsRow}>
          {/* Me apunto */}
          {onToggleAttend && (
            <TouchableOpacity
              style={[
                styles.actionAttendBtn,
                isAttending && styles.actionAttendBtnActive,
              ]}
              onPress={() => {
                if (!isLoggedIn) {
                  handleRequireAuth();
                  return;
                }
                onToggleAttend(post.id);
              }}
              activeOpacity={0.7}
            >
              <Ionicons
                name={isAttending ? 'checkmark-circle' : 'add-circle-outline'}
                size={14}
                color={isAttending ? '#FFFFFF' : '#0F172A'}
              />
              <Text style={[styles.actionAttendText, isAttending && styles.actionAttendTextActive]}>
                {isAttending ? 'Apuntado' : 'Me apunto'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Botón Compartir Plan (a la derecha de apuntarse como Zaguán) */}
          <TouchableOpacity
            style={styles.actionShareBtn}
            onPress={handleShare}
            activeOpacity={0.7}
          >
            <Ionicons name="share-social-outline" size={14} color="#0F172A" />
            {!isMobile && <Text style={styles.actionShareText}>Compartir</Text>}
          </TouchableOpacity>

          <View style={{ flex: 1 }} />

          {/* Contacto Directo 1-Clic: WhatsApp */}
          {post.contactMethod === 'whatsapp' && Boolean(post.contactValue) ? (
            <TouchableOpacity
              style={[styles.directContactBtn, styles.directContactBtnWhatsApp]}
              onPress={async () => {
                const waUrl = getWhatsAppLink(post.contactValue!, post.planTitle || post.content);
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
          ) : post.contactMethod === 'instagram' && Boolean(post.contactValue) ? (
            <TouchableOpacity
              style={[styles.directContactBtn, styles.directContactBtnInstagram]}
              onPress={async () => {
                const instaUrl = getInstagramLink(post.contactValue!);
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
                {isMobile ? 'Insta' : `@${(post.contactValue || '').replace(/^@/, '')}`}
              </Text>
            </TouchableOpacity>
          ) : !post.planTitle ? (
            /* Comentar: solo para bursts normales sin plan para no saturar con cajas vacías */
            <TouchableOpacity
              style={styles.actionCommentBtn}
              onPress={() => {
                if (!isLoggedIn) {
                  handleRequireAuth();
                  return;
                }
                if (onPressComments) onPressComments(post.id);
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="chatbubble-outline" size={14} color="#0F172A" />
              {isMobile ? (
                <Text style={styles.actionCommentText}>
                  {post.commentsCount > 0 ? post.commentsCount : ''}
                </Text>
              ) : (
                <Text style={styles.actionCommentText}>
                  Comentar{post.commentsCount > 0 ? ` (${post.commentsCount})` : ''}
                </Text>
              )}
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Modal Confirmación de Denuncia */}
      <ConfirmModal
        visible={showReportModal}
        onClose={() => setShowReportModal(false)}
        onConfirm={handleExecuteReport}
        title="¿Denunciar esta publicación?"
        description="Si consideras que este contenido contiene spam, insultos, publicidad engañosa o información inapropiada, puedes denunciarlo a la comunidad."
        warningNote="Tres denuncias de la comunidad retirarán este contenido de Patio de forma automática e inmediata."
        badgeText="MODERACIÓN COMUNITARIA"
        iconName="flag"
        iconColor="#DC2626"
        iconBgColor="#FEE2E2"
        confirmText="Denunciar"
        confirmColor="#DC2626"
        cancelText="Volver"
      />

      {/* Modal Confirmación de Eliminación de Plan Propio */}
      <ConfirmModal
        visible={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleExecuteDelete}
        title="¿Eliminar tu plan?"
        description="Este plan se borrará de Patio y desaparecerá del feed de forma inmediata para todos los estudiantes."
        warningNote="Esta acción no se puede deshacer."
        badgeText="ELIMINAR PLAN"
        iconName="trash"
        iconColor="#DC2626"
        iconBgColor="#FEE2E2"
        confirmText="Eliminar"
        confirmColor="#DC2626"
        cancelText="Cancelar"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
    ...THEME.shadows.subtle,
    ...Platform.select({
      ios: {
        borderRadius: 18,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: 'rgba(226, 232, 240, 0.9)',
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.04,
        shadowRadius: 12,
      },
    }),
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
    minWidth: 0,
    marginRight: 8,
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
    minWidth: 0,
  },
  aliasRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  alias: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.colors.text,
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  roleBadgeStudent: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    flexShrink: 0,
  },
  roleBadgeStudentText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#2563EB',
  },
  roleBadgeCommunity: {
    backgroundColor: '#F5F3FF',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#EDE9FE',
    flexShrink: 0,
  },
  roleBadgeExample: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#FDE68A',
    flexShrink: 0,
  },
  roleBadgeExampleText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#92400E',
  },
  roleBadgeCommunityText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#7C3AED',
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reportBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  campusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(255, 255, 255, 0.85)',
        borderWidth: 0.8,
        borderColor: 'rgba(226, 232, 240, 0.8)',
      },
    }),
  },
  campusPillAll: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  campusLogoMini: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
  },
  campusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#94A3B8',
  },
  campusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  campusTextAll: {
    color: '#92400E',
    fontWeight: '800',
  },
  moreBtn: {
    padding: 4,
  },
  content: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
    lineHeight: 22,
    letterSpacing: -0.2,
    marginBottom: 12,
  },
  footer: {
    flexDirection: 'column',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionAttendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    height: 36,
    borderRadius: THEME.radius.md,
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(241, 245, 249, 0.85)',
        borderRadius: 14,
        borderWidth: 0.6,
        borderColor: 'rgba(203, 213, 225, 0.7)',
        paddingHorizontal: 12,
        height: 38,
      },
    }),
  },
  actionAttendBtnActive: {
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#0F172A',
    ...Platform.select({
      ios: {
        backgroundColor: '#0F172A',
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: '#0F172A',
      },
    }),
  },
  actionAttendText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionAttendTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  actionCommentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    height: 36,
    borderRadius: THEME.radius.md,
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(241, 245, 249, 0.85)',
        borderRadius: 14,
        borderWidth: 0.6,
        borderColor: 'rgba(203, 213, 225, 0.7)',
        paddingHorizontal: 12,
        height: 38,
      },
    }),
  },
  actionCommentText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    height: 36,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(241, 245, 249, 0.85)',
        borderRadius: 14,
        borderWidth: 0.6,
        borderColor: 'rgba(203, 213, 225, 0.7)',
        paddingHorizontal: 10,
        height: 38,
      },
    }),
  },
  actionShareText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  planEyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: '#64748B',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  planCategoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  planCategoryBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.3,
    color: '#475569',
  },
  planTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
    lineHeight: 22,
    letterSpacing: -0.35,
  },
  planMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
    paddingBottom: 10,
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
  postMediaImage: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    marginTop: 8,
    marginBottom: 8,
    backgroundColor: '#F1F5F9',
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
});
