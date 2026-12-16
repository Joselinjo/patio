import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Platform,
  Linking,
  useWindowDimensions,
  Alert,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { PlannedEvent } from '../types';
import { CAMPUSES } from '../constants/campuses';
import { getEventWebUrl } from '../services/zaguanEventsService';
import { shareSmartEvent } from '../services/smartLinkService';
import { DEMO_MODE } from '../config/demo';
import { getZaguanEventUrl, openZaguan } from '../config/zaguanLinks';
import { isPlanFromPatio } from '../services/localPlansService';

interface ZaguanEventCardProps {
  event: PlannedEvent;
  onToggleAttend: (event: PlannedEvent, targetState?: boolean) => void;
  isLoggedIn?: boolean;
  onRequestAuth?: () => void;
}

export const getZaguanCategoryDisplay = (
  rawCategory?: string,
  title?: string
): { icon: keyof typeof Ionicons.glyphMap; label: 'Música' | 'Cultura' | 'Fiesta' | 'Deporte' | 'Otros' } => {
  const text = `${rawCategory || ''} ${title || ''}`.toLowerCase();

  if (
    text.includes('músic') ||
    text.includes('musica') ||
    text.includes('conciert') ||
    text.includes('banda') ||
    text.includes('acústic') ||
    text.includes('jazz') ||
    text.includes('rock') ||
    text.includes('flamenco') ||
    text.includes('jam') ||
    text.includes('orquesta') ||
    text.includes('coro') ||
    text.includes('ópera') ||
    text.includes('opera')
  ) {
    return { icon: 'musical-notes-outline', label: 'Música' };
  }

  if (
    text.includes('fiest') ||
    text.includes('noche') ||
    text.includes('party') ||
    text.includes('tapa') ||
    text.includes('caña') ||
    text.includes('cerveza') ||
    text.includes('paell') ||
    text.includes('bar') ||
    text.includes('copas') ||
    text.includes('discoteca')
  ) {
    return { icon: 'moon-outline', label: 'Fiesta' };
  }

  if (
    text.includes('deport') ||
    text.includes('futbol') ||
    text.includes('fútbol') ||
    text.includes('basket') ||
    text.includes('padel') ||
    text.includes('pádel') ||
    text.includes('running') ||
    text.includes('carrera') ||
    text.includes('crossfit') ||
    text.includes('gym') ||
    text.includes('torneo') ||
    text.includes('escalada')
  ) {
    return { icon: 'fitness-outline', label: 'Deporte' };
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
    text.includes('literat') ||
    text.includes('conferencia') ||
    text.includes('charla') ||
    text.includes('taller') ||
    text.includes('danza') ||
    text.includes('patrimonio') ||
    text.includes('visita') ||
    text.includes('estudio') ||
    text.includes('biblio')
  ) {
    return { icon: 'color-palette-outline', label: 'Cultura' };
  }

  return { icon: 'ellipsis-horizontal-circle-outline', label: 'Otros' };
};

const getTicketDateParts = (dateLabel?: string, timeLabel?: string): { dayLabel: string; timeLabel: string } => {
  const base = `${dateLabel || ''}${timeLabel ? ` • ${timeLabel}` : ''}`.trim();
  if (!base) return { dayLabel: '', timeLabel: '' };
  const tokens = base.split('•').map((item) => item.trim()).filter(Boolean);

  if (tokens.length >= 2) {
    return {
      dayLabel: tokens[0].toUpperCase(),
      timeLabel: tokens.slice(1).join(' • '),
    };
  }

  return { dayLabel: base.toUpperCase(), timeLabel: '' };
};

export const ZaguanEventCard: React.FC<ZaguanEventCardProps> = ({
  event,
  onToggleAttend,
  isLoggedIn = false,
  onRequestAuth,
}) => {
  const { width } = useWindowDimensions();
  const isNarrow = Platform.OS !== 'web' || width < 768;

  const categoryInfo = getZaguanCategoryDisplay(event.category, event.title);
  const locationText = event.venueName || event.location;
  const dateTimeText = event.time && !event.dateFormatted.includes(event.time)
    ? `${event.dateFormatted} • ${event.time}`
    : event.dateFormatted;
  const campusLabel = 'TODA GRANADA';
  const eyebrowText = `${categoryInfo.label.toUpperCase()} • ${campusLabel}`;
  const ticketDate = getTicketDateParts(event.dateFormatted, event.time);

  // Estado local optimista para que el contador no se rompa
  const [localConfirmed, setLocalConfirmed] = React.useState(Boolean(event.isConfirmedByMe));
  const [localCount, setLocalCount] = React.useState(event.attendeesCount ?? event.attendingCampusDucks ?? 0);

  // Sincronizar si el padre cambia el evento (ej. tras fetchAllZaguanEvents)
  React.useEffect(() => {
    setLocalConfirmed(Boolean(event.isConfirmedByMe));
  }, [event.isConfirmedByMe]);

  React.useEffect(() => {
    setLocalCount(event.attendeesCount ?? event.attendingCampusDucks ?? 0);
  }, [event.attendeesCount, event.attendingCampusDucks]);

  const isToday = event.dateFormatted === 'Hoy' || event.dateFormatted.toLowerCase().includes('hoy');
  const isTomorrow = event.dateFormatted === 'Mañana' || event.dateFormatted.toLowerCase().includes('mañana');
  const statusBadge = isToday
    ? { label: 'HOY', icon: 'flame-outline' as const, accent: true }
    : isTomorrow
      ? { label: 'MAÑANA', icon: 'flash-outline' as const, accent: false }
      : event.isPrivate
        ? { label: 'Privado', icon: 'lock-closed-outline' as const, accent: false }
        : null;

  // En la demo, los eventos que vienen de Zaguán se apuntan en Zaguán.
  const isFromZaguan = Boolean(event.zaguanId) && !isPlanFromPatio(event);
  const goesToZaguan = DEMO_MODE && isFromZaguan;

  const handleAttendPress = () => {
    if (goesToZaguan) {
      openZaguan(getZaguanEventUrl(event));
      return;
    }
    if (!isLoggedIn) {
      if (onRequestAuth) {
        onRequestAuth();
      }
      return;
    }
    const willAttend = !localConfirmed;
    setLocalConfirmed(willAttend);
    setLocalCount((prev) => Math.max(0, prev + (willAttend ? 1 : -1)));
    onToggleAttend(event, willAttend);
  };

  const webUrl = getEventWebUrl(event);
  const hasWebUrl = Boolean(webUrl);

  const handleShare = async () => {
    await shareSmartEvent(event);
  };

  const handleOpenInfo = async () => {
    if (!webUrl) return;

    if (Platform.OS === 'web') {
      try {
        window.open(webUrl, '_blank');
        return;
      } catch (err) {
        console.warn('Could not open in new window:', err);
      }
    }

    try {
      await Linking.openURL(webUrl);
    } catch (err) {
      console.warn('Could not open external URL:', err);
    }
  };

  return (
    <View style={styles.eventCard}>
      <View style={[styles.eventCardInner, isNarrow && styles.eventCardInnerNarrow]}>
        {/* En móvil / web móvil: Foto horizontal arriba sin recortar ni aplastar */}
        {Boolean(event.imageUrl) && isNarrow && (
          <View style={styles.eventCardTopPhotoWrap}>
            <Image
              source={{ uri: event.imageUrl }}
              style={styles.eventCardPhotoBackdrop as any}
              resizeMode="cover"
              blurRadius={Platform.OS === 'web' ? 14 : 8}
            />
            <View style={styles.eventCardPhotoOverlay} />
            <Image
              source={{ uri: event.imageUrl }}
              style={styles.eventCardTopPhoto as any}
              resizeMode="contain"
            />
          </View>
        )}
        <View style={styles.eventCardLeftCol}>
          {/* Header con Categoría y Badges */}
          <View style={styles.eventCardHeader}>
            <View style={styles.categoryRow}>
              {statusBadge && (
                <View style={[styles.highlightBadge, statusBadge.accent && styles.highlightBadgeAccent]}>
                  <Ionicons name={statusBadge.icon} size={11} color={statusBadge.accent ? '#8B1A2B' : '#334155'} />
                  <Text style={[styles.highlightBadgeText, statusBadge.accent && styles.highlightBadgeTextAccent]}>
                    {statusBadge.label}
                  </Text>
                </View>
              )}
            </View>
          </View>

          <Text style={styles.eventEyebrow}>{eyebrowText}</Text>
          <Text style={styles.eventTitle}>{event.title}</Text>

          {/* Plan Meta (Ubicación y Fecha) - Misma disposición que en planes Patio */}
          {(locationText || dateTimeText) && (
            <View style={styles.planMetaRow}>
              {locationText ? (
                <View style={styles.planMetaItem}>
                  <Ionicons name="location-sharp" size={13} color="#64748B" />
                  <Text style={styles.planMetaText} numberOfLines={2}>{locationText}</Text>
                </View>
              ) : null}
              {dateTimeText ? (
                <View style={styles.planTicketBlock}>
                  <Text style={styles.planTicketDay} numberOfLines={1}>{ticketDate.dayLabel}</Text>
                  {Boolean(ticketDate.timeLabel) && (
                    <Text style={styles.planTicketTime} numberOfLines={1}>{ticketDate.timeLabel}</Text>
                  )}
                </View>
              ) : null}
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.eventActions}>
            <TouchableOpacity
              style={[styles.actionAttendBtn, localConfirmed && isLoggedIn && styles.actionAttendBtnActive]}
              onPress={handleAttendPress}
              activeOpacity={0.7}
            >
              <Ionicons
                name={goesToZaguan ? 'open-outline' : localConfirmed && isLoggedIn ? 'checkmark-circle' : 'add-circle-outline'}
                size={15}
                color={localConfirmed && isLoggedIn ? '#FFFFFF' : '#0F172A'}
              />
              <Text style={[styles.actionAttendText, localConfirmed && isLoggedIn && styles.actionAttendTextActive]}>
                {goesToZaguan ? 'Me apunto en Zaguán' : localConfirmed && isLoggedIn ? 'Apuntado' : 'Me apunto'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.actionSecondaryBtn,
                !hasWebUrl && styles.actionBtnDisabled,
              ]}
              onPress={hasWebUrl ? handleShare : undefined}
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
              onPress={hasWebUrl ? handleOpenInfo : undefined}
              activeOpacity={hasWebUrl ? 0.8 : 1}
              disabled={!hasWebUrl}
            >
              <Ionicons name="open-outline" size={14} color={hasWebUrl ? "#FFFFFF" : "#94A3B8"} />
              <Text style={[styles.actionPrimaryText, !hasWebUrl && styles.actionTextDisabled]} numberOfLines={1}>
                INFO WEB
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* En desktop: Foto a la derecha */}
        {Boolean(event.imageUrl) && !isNarrow && (
          <View style={styles.eventCardRightPhotoWrap}>
            <Image
              source={{ uri: event.imageUrl }}
              style={styles.eventCardPhotoBackdrop as any}
              resizeMode="cover"
              blurRadius={Platform.OS === 'web' ? 14 : 8}
            />
            <View style={styles.eventCardPhotoOverlay} />
            <Image
              source={{ uri: event.imageUrl }}
              style={styles.eventCardRightPhoto as any}
              resizeMode="contain"
            />
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  eventCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 0,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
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
  eventCardToday: {
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  eventCardTomorrow: {
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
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
    ...Platform.select({
      ios: {
        height: 148,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: 'rgba(226, 232, 240, 0.7)',
      },
    }),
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
    marginBottom: 8,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  highlightBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: THEME.radius.full,
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(255, 255, 255, 0.9)',
        borderWidth: 0.8,
        borderColor: 'rgba(226, 232, 240, 0.85)',
        paddingHorizontal: 9,
        paddingVertical: 3.5,
      },
    }),
  },
  highlightBadgeAccent: {
    borderColor: '#FBCFE8',
    backgroundColor: '#FFF1F2',
  },
  highlightBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: 0.3,
  },
  highlightBadgeTextAccent: {
    color: '#8B1A2B',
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
  fomoBadgeCardToday: {
    backgroundColor: '#FEE2E2',
  },
  fomoBadgeCardText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#D97706',
  },
  fomoBadgeCardTextToday: {
    color: '#DC2626',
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
  planCategoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(241, 245, 249, 0.85)',
        borderRadius: 10,
        borderWidth: 0.6,
        borderColor: 'rgba(203, 213, 225, 0.7)',
      },
    }),
  },
  planCategoryBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.3,
    color: '#475569',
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
  eventActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
    paddingHorizontal: 12,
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
    ...Platform.select({
      ios: {
        borderRadius: 14,
      },
    }),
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
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(241, 245, 249, 0.85)',
        borderRadius: 14,
        borderWidth: 0.6,
        borderColor: 'rgba(203, 213, 225, 0.7)',
      },
    }),
  },
  actionSecondaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  actionAttendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    height: 38,
    borderRadius: THEME.radius.md,
    ...Platform.select({
      ios: {
        backgroundColor: 'rgba(241, 245, 249, 0.85)',
        borderRadius: 14,
        borderWidth: 0.6,
        borderColor: 'rgba(203, 213, 225, 0.7)',
        paddingHorizontal: 12,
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
});
