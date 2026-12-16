import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Platform,
  ActivityIndicator,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { PlannedEvent } from '../types';
import { DUCK_AVATARS } from '../constants/avatars';
import { CAMPUSES } from '../constants/campuses';
import { DuckAvatarImage } from './DuckAvatarImage';
import { shareSmartEvent } from '../services/smartLinkService';
import { isPlanFromPatio } from '../services/localPlansService';
import { getEventWebUrl } from '../services/zaguanEventsService';
import { DEMO_MODE, DEMO_ACCESS_CLOSED_TEXT } from '../config/demo';
import { getZaguanEventUrl, openZaguan } from '../config/zaguanLinks';

export const getCategoryIcon = (
  rawCategory?: string,
  title?: string
): keyof typeof Ionicons.glyphMap => {
  const text = `${rawCategory || ''} ${title || ''}`.toLowerCase();

  if (
    text.includes('deport') ||
    text.includes('rally') ||
    text.includes('futbol') ||
    text.includes('fútbol') ||
    text.includes('basket') ||
    text.includes('padel') ||
    text.includes('pádel') ||
    text.includes('running') ||
    text.includes('carrera') ||
    text.includes('crossfit') ||
    text.includes('gym') ||
    text.includes('bici') ||
    text.includes('escalada') ||
    text.includes('torneo')
  ) {
    return 'fitness-outline';
  }

  if (
    text.includes('músic') ||
    text.includes('musica') ||
    text.includes('conciert') ||
    text.includes('banda') ||
    text.includes('acústic') ||
    text.includes('jazz') ||
    text.includes('rock') ||
    text.includes('flamenco') ||
    text.includes('orquesta')
  ) {
    return 'musical-notes-outline';
  }

  if (
    text.includes('fiest') ||
    text.includes('noche') ||
    text.includes('party') ||
    text.includes('copas') ||
    text.includes('discoteca')
  ) {
    return 'moon-outline';
  }

  if (
    text.includes('viaje') ||
    text.includes('coche') ||
    text.includes('blabla') ||
    text.includes('ruta')
  ) {
    return 'car-outline';
  }

  if (
    text.includes('café') ||
    text.includes('cafe') ||
    text.includes('cerveza') ||
    text.includes('caña') ||
    text.includes('tapa') ||
    text.includes('bar')
  ) {
    return 'cafe-outline';
  }

  if (
    text.includes('cultur') ||
    text.includes('teatro') ||
    text.includes('expo') ||
    text.includes('museo') ||
    text.includes('arte') ||
    text.includes('cine') ||
    text.includes('película') ||
    text.includes('libro') ||
    text.includes('charla') ||
    text.includes('conferencia') ||
    text.includes('taller')
  ) {
    return 'color-palette-outline';
  }

  return 'calendar-outline';
};

interface SmartEventModalProps {
  visible: boolean;
  plan: PlannedEvent | null;
  mode: 'private' | 'public';
  isLoggedIn: boolean;
  isAlreadyAttending?: boolean;
  onClose: () => void;
  onJoinSuccess: (plan: PlannedEvent) => void;
  onRequestAuth: (pendingPlan: PlannedEvent) => void;
  onGoToMyPlans?: () => void;
}

export const SmartEventModal: React.FC<SmartEventModalProps> = ({
  visible,
  plan,
  mode,
  isLoggedIn,
  isAlreadyAttending = false,
  onClose,
  onJoinSuccess,
  onRequestAuth,
  onGoToMyPlans,
}) => {
  const [joining, setJoining] = useState(false);
  if (!plan) return null;

  const isPatio = isPlanFromPatio(plan);
  const isAttending = isAlreadyAttending || Boolean(plan.isConfirmedByMe);
  const avatar = DUCK_AVATARS.find((a) => a.id === plan.authorAvatarId) || DUCK_AVATARS[0];
  const categoryIcon = getCategoryIcon(plan.category, plan.title);
  const isAuthorVisible = isPatio && Boolean(plan.hostAlias && plan.hostAlias !== 'Estudiante UGR' && plan.hostAlias !== 'organizador_patio');

  // En la demo, los eventos que vienen de Zaguán se apuntan en Zaguán.
  const goesToZaguan = DEMO_MODE && Boolean(plan.zaguanId) && !isPlanFromPatio(plan);

  const handleJoinPublic = async () => {
    if (goesToZaguan) {
      openZaguan(getZaguanEventUrl(plan));
      onClose();
      return;
    }
    if (!isLoggedIn) {
      // Usuario invitado -> guardar para auto-apuntar al registrarse
      onRequestAuth(plan);
      onClose();
      return;
    }

    setJoining(true);
    try {
      onJoinSuccess(plan);
      onClose();
    } catch {
      Alert.alert('Error', 'No se ha podido confirmar tu asistencia.');
    } finally {
      setJoining(false);
    }
  };

  const handleJoinPrivate = () => {
    if (!isLoggedIn) {
      onRequestAuth(plan);
      onClose();
      return;
    }
    onJoinSuccess(plan);
    onClose();
  };

  // Para planes de Patio nativos, no existe web externa ni zaguan.es. Solo eventos externos con URL real tienen web.
  const targetWebUrl = !isPatio ? getEventWebUrl(plan) : null;

  const handleOpenUrl = async (urlToOpen?: string | null) => {
    const finalUrl = urlToOpen || targetWebUrl;
    if (!finalUrl || finalUrl.includes('zaguan.es')) return;

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        window.open(finalUrl, '_blank');
        return;
      } catch (err) {
        console.warn('Could not open in new window:', err);
      }
    }

    try {
      await Linking.openURL(finalUrl);
    } catch (err) {
      console.warn('Could not open external URL:', err);
    }
  };

  const renderFormattedContent = (content?: string) => {
    if (!content) return null;
    const urlRegex = /(https?:\/\/[^\s\n\r\)]+)/g;
    const parts = content.split(urlRegex);

    return (
      <Text style={styles.descText}>
        {parts.map((part, index) => {
          if (part.match(urlRegex)) {
            let cleanUrl = part;
            let trailingPunct = '';
            if (/[.,;]$/.test(cleanUrl)) {
              trailingPunct = cleanUrl.slice(-1);
              cleanUrl = cleanUrl.slice(0, -1);
            }
            if (cleanUrl.toLowerCase().includes('zaguan.es')) {
              return null;
            }
            return (
              <React.Fragment key={index}>
                <Text
                  style={styles.clickableUrlText}
                  onPress={() => handleOpenUrl(cleanUrl)}
                >
                  {cleanUrl}
                </Text>
                {trailingPunct ? <Text>{trailingPunct}</Text> : null}
              </React.Fragment>
            );
          }
          return <Text key={index}>{part}</Text>;
        })}
      </Text>
    );
  };

  const handleShareCurrent = () => {
    shareSmartEvent(plan);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header Superior */}
          <View style={styles.header}>
            <View style={styles.badgeRow}>
              {mode === 'private' ? (
                <View style={styles.privatePill}>
                  <Ionicons name="lock-closed" size={13} color="#7C3AED" />
                  <Text style={styles.privatePillText}>Plan Privado de Amigos</Text>
                </View>
              ) : (
                <View style={styles.publicPill}>
                  <Ionicons name={categoryIcon} size={13} color="#D97706" />
                  <Text style={styles.publicPillText}>{plan.category || 'Plan Público'}</Text>
                </View>
              )}
            </View>

            <View style={styles.headerActions}>
              {!isPatio && Boolean(targetWebUrl) && (
                <TouchableOpacity
                  onPress={() => handleOpenUrl(targetWebUrl)}
                  style={[styles.actionIconBtn, styles.actionIconBtnWeb]}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel="Abrir enlace oficial"
                >
                  <Ionicons name="open-outline" size={17} color="#0284C7" />
                </TouchableOpacity>
              )}
              {isPatio && (
                <TouchableOpacity
                  onPress={handleShareCurrent}
                  style={styles.actionIconBtn}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityLabel="Compartir plan"
                >
                  <Ionicons name="share-social-outline" size={18} color="#64748B" />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Cerrar"
              >
                <Ionicons name="close" size={18} color="#64748B" />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.scrollArea}>
            {/* Título Principal */}
            <Text style={styles.title}>{plan.title}</Text>

            {/* Autor / Organizador: Solo si es un plan creado en Patio por un usuario */}
            {isAuthorVisible && (
              <View style={styles.hostRow}>
                <DuckAvatarImage avatar={avatar} size={28} style={{ marginRight: 8 }} />
                <View>
                  <Text style={styles.hostAlias}>@{plan.hostAlias}</Text>
                  <Text style={styles.hostFaculty}>
                    {plan.myCampus === 'all'
                      ? 'Toda Granada • Todos los campus'
                      : (CAMPUSES.find((c) => c.id === plan.myCampus)?.name || 'Universidad de Granada')}
                  </Text>
                </View>
              </View>
            )}

            {/* Tarjeta de Metadatos: Cuándo y Dónde */}
            <View style={styles.metaBox}>
              <View style={styles.metaItem}>
                <View style={styles.metaIconWrap}>
                  <Ionicons name="time-outline" size={16} color={THEME.colors.primary} />
                </View>
                <View style={styles.metaTextCol}>
                  <Text style={styles.metaLabel}>Cuándo</Text>
                  <Text style={styles.metaValue}>{plan.dateFormatted || plan.time || 'Próximamente'}</Text>
                </View>
              </View>

              <View style={styles.metaDivider} />

              <View style={styles.metaItem}>
                <View style={styles.metaIconWrap}>
                  <Ionicons name="location-outline" size={16} color="#0EA5E9" />
                </View>
                <View style={styles.metaTextCol}>
                  <Text style={styles.metaLabel}>Dónde</Text>
                  <Text style={styles.metaValue} numberOfLines={2}>
                    {plan.venueName || plan.location || 'Granada'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Descripción / Contenido si lo hay (con enlaces interactivos) */}
            {Boolean(plan.content && plan.content.trim() !== plan.title.trim()) && (
              <View style={styles.descBox}>
                {renderFormattedContent(plan.content)}
              </View>
            )}


            {/* Estado de Invitado vs Conectado */}
            {!isLoggedIn && (
              <View style={styles.guestNoticeBox}>
                <Ionicons name="information-circle" size={18} color="#D97706" />
                <Text style={styles.guestNoticeText}>
                  {DEMO_MODE
                    ? goesToZaguan
                      ? 'Este evento viene de Zaguán, la agenda de Granada. Para apuntarte de verdad, hazlo allí.'
                      : DEMO_ACCESS_CLOSED_TEXT
                    : mode === 'private'
                      ? 'Código detectado correctamente. Inicia sesión o crea tu cuenta para guardarlo en tu agenda.'
                      : 'Para apuntarte y guardarlo en tu agenda de Mis Planes, crea tu cuenta o inicia sesión.'}
                </Text>
              </View>
            )}

            {isAttending && (
              <View style={styles.attendingSuccessBox}>
                <Ionicons name="checkmark-circle" size={18} color="#16A34A" />
                <Text style={styles.attendingSuccessText}>
                  ¡Estás apuntado a este plan! Puedes verlo en tu agenda.
                </Text>
              </View>
            )}
          </ScrollView>

          {/* Botón de Acción Inferior */}
          <View style={styles.footer}>
            {isAttending ? (
              <TouchableOpacity
                style={styles.successBtn}
                onPress={() => {
                  onClose();
                  if (onGoToMyPlans) onGoToMyPlans();
                }}
                activeOpacity={0.85}
              >
                <Ionicons name="bookmark" size={16} color="#FFFFFF" />
                <Text style={styles.successBtnText}>Ver en Mis Planes</Text>
              </TouchableOpacity>
            ) : mode === 'private' ? (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleJoinPrivate}
                activeOpacity={0.85}
              >
                <Ionicons name="key" size={16} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>
                  {isLoggedIn ? '¡Me apunto al plan privado!' : '¡Me apunto!'}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.primaryBtn, joining && styles.primaryBtnDisabled]}
                onPress={handleJoinPublic}
                disabled={joining}
                activeOpacity={0.85}
              >
                {joining ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name={goesToZaguan ? 'open-outline' : 'checkmark-sharp'} size={18} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>
                      {goesToZaguan ? 'Me apunto en Zaguán' : '¡Me apunto!'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    zIndex: 9999,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '90%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    ...THEME.shadows.medium,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  privatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  privatePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#7C3AED',
  },
  publicPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  publicPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionIconBtnWeb: {
    backgroundColor: '#E0F2FE',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollArea: {
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 26,
    marginBottom: 10,
  },
  hostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  hostAlias: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  hostFaculty: {
    fontSize: 11,
    color: '#64748B',
  },
  metaBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 14,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metaIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  metaTextCol: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94A3B8',
    textTransform: 'uppercase',
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  metaDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginVertical: 10,
  },
  descBox: {
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  descText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
  },
  clickableUrlText: {
    color: '#0284C7',
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  embedWrap: {
    marginBottom: 14,
  },
  attendeesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  attendeesText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  guestNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 12,
    marginBottom: 6,
  },
  guestNoticeText: {
    flex: 1,
    fontSize: 12,
    color: '#92400E',
    lineHeight: 17,
  },
  attendingSuccessBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    padding: 12,
    marginBottom: 6,
  },
  attendingSuccessText: {
    flex: 1,
    fontSize: 12,
    color: '#166534',
    lineHeight: 17,
  },
  footer: {
    paddingTop: 4,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.colors.primary,
    paddingVertical: 14,
    borderRadius: 16,
    ...THEME.shadows.medium,
  },
  primaryBtnDisabled: {
    opacity: 0.7,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  successBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#16A34A',
    paddingVertical: 14,
    borderRadius: 16,
    ...THEME.shadows.medium,
  },
  successBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
