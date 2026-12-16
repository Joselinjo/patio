import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Platform,
  Linking,
  StyleProp,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { PREDEFINED_EVENT_PASSPORT } from '../constants/plannedEvents';
import { PATIO_SPONSORS, PATIO_SELF_PROMO_SPONSOR } from '../constants/sponsors';
import { PatioSponsor } from '../types/sponsors';
import { CampusId } from '../types';

export interface PatioAdBannerProps {
  slotIndex?: number;
  onNavigateToPassport?: () => void;
  style?: StyleProp<ViewStyle>;
  variant?: 'feed' | 'bottom';
  currentCampus?: CampusId | string;
}

export const PatioAdBanner: React.FC<PatioAdBannerProps> = ({
  slotIndex = 0,
  onNavigateToPassport,
  style,
  variant = 'feed',
  currentCampus,
}) => {
  const { profile } = useProfile();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 640;

  const userStamps = profile?.stamps || [];
  const totalStamps = PREDEFINED_EVENT_PASSPORT.length;
  const unlockedCount = userStamps.filter((s) => !s.isLocked).length;

  // Si el usuario ya completó el pasaporte o tiene cuenta VIP sin anuncios, no mostramos publicidad
  const isAdFree = Boolean(
    profile?.isAdFree || (totalStamps > 0 && unlockedCount >= totalStamps)
  );

  if (isAdFree) {
    return null;
  }

  // Filtrar patrocinadores activos (y por campus si aplica)
  const activeSponsors = PATIO_SPONSORS.filter((s) => {
    if (!s.active) return false;
    if (!currentCampus || currentCampus === 'all') return true;
    if (!s.targetCampuses || s.targetCampuses.includes('all')) return true;
    return s.targetCampuses.includes(currentCampus as CampusId);
  });

  // Determinar qué patrocinador mostrar según el índice del slot
  let sponsor: PatioSponsor;
  if (activeSponsors.length === 0) {
    sponsor = PATIO_SELF_PROMO_SPONSOR;
  } else if (activeSponsors.length === 1) {
    sponsor = slotIndex % 2 === 0 ? activeSponsors[0] : PATIO_SELF_PROMO_SPONSOR;
  } else {
    sponsor = activeSponsors[slotIndex % activeSponsors.length];
  }

  const handlePressCta = () => {
    if (!sponsor.ctaUrl) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(sponsor.ctaUrl, '_blank', 'noopener,noreferrer');
    } else {
      Linking.openURL(sponsor.ctaUrl).catch((err) => {
        console.warn('Error al abrir enlace del patrocinador:', err);
      });
    }
  };

  const getCtaIcon = (): keyof typeof Ionicons.glyphMap => {
    const url = (sponsor.ctaUrl || '').toLowerCase();
    if (url.includes('wa.me') || url.includes('whatsapp')) return 'logo-whatsapp';
    if (url.includes('instagram.com')) return 'logo-instagram';
    if (url.includes('mailto:')) return 'mail-outline';
    return 'arrow-forward-outline';
  };

  const hasBgImage = Boolean(sponsor.imageUrl);

  return (
    <TouchableOpacity
      style={[
        styles.cardContainer,
        variant === 'bottom' && styles.bottomFixed,
        Platform.OS === 'web' && ({ cursor: 'pointer' } as any),
        style,
      ]}
      onPress={handlePressCta}
      activeOpacity={0.93}
      accessibilityRole="link"
    >
      {/* 1. Fondo de la tarjeta: Fotografía completa con velo degradado oscuro */}
      {hasBgImage ? (
        <>
          <Image
            source={{ uri: sponsor.imageUrl }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
          <View
            style={[
              StyleSheet.absoluteFill,
              styles.darkGradientOverlay,
              Platform.OS === 'web' &&
              ({
                background:
                  'linear-gradient(180deg, rgba(15, 23, 42, 0.72) 0%, rgba(15, 23, 42, 0.88) 55%, rgba(15, 23, 42, 0.97) 100%)',
              } as any),
            ]}
          />
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.solidDarkBg]} />
      )}

      {/* 2. Contenido completo situado por encima de la imagen */}
      <View style={styles.cardContent}>
        {/* Cabecera: Marca/Logo + Nombre */}
        <View style={styles.headerRow}>
          <View style={styles.brandGroup}>
            <View style={styles.avatarCircle}>
              {sponsor.logoUrl ? (
                <Image source={{ uri: sponsor.logoUrl }} style={styles.logoImage} resizeMode="contain" />
              ) : (
                <Ionicons
                  name={(sponsor.iconName as any) || 'sparkles-outline'}
                  size={18}
                  color="#8B1A2B"
                />
              )}
            </View>
            <View style={styles.brandInfo}>
              <View style={styles.nameRow}>
                <Text style={styles.sponsorName} numberOfLines={1}>
                  {sponsor.name}
                </Text>
              </View>
              {Boolean(sponsor.category) && (
                <Text style={styles.sponsorCategory} numberOfLines={1}>
                  {sponsor.category}
                </Text>
              )}
            </View>
          </View>
        </View>

        {/* Cuerpo: en Desktop se organiza en 2 columnas; en móvil solo texto para máxima holgura */}
        <View style={[styles.mainRow, isDesktop && styles.mainRowDesktop]}>
          <View style={[styles.textColumn, isDesktop && styles.textColumnDesktop]}>
            <Text style={styles.titleText}>{sponsor.title}</Text>
            <Text style={styles.descriptionText}>{sponsor.description}</Text>
          </View>

          {/* En PC la píldora de acción va en la columna derecha para equilibrar el espacio */}
          {isDesktop && (
            <View style={styles.actionColumnDesktop}>
              <View style={styles.ctaPill}>
                <Text style={styles.ctaPillText}>{sponsor.ctaText}</Text>
                <Ionicons name={getCtaIcon()} size={14} color="#FFFFFF" />
              </View>
            </View>
          )}
        </View>

        {/* Pie: En móvil el enlace/botón va a la izquierda (en PC, la etiqueta de anuncio de ejemplo) */}
        <View style={styles.footerRow}>
          {!isDesktop ? (
            <View style={styles.footerCta}>
              <Text style={styles.footerCtaText} numberOfLines={1}>
                {sponsor.ctaText}
              </Text>
              <Ionicons name={getCtaIcon()} size={13} color="#FFFFFF" />
            </View>
          ) : (
            <View style={styles.footerVerified}>
              <Ionicons name="information-circle-outline" size={12} color="rgba(255, 255, 255, 0.6)" />
              <Text style={styles.footerVerifiedText}>Anuncio de ejemplo · Proyecto académico</Text>
            </View>
          )}

          {onNavigateToPassport && (
            <TouchableOpacity
              onPress={(e) => {
                // @ts-ignore
                if (e?.stopPropagation) e.stopPropagation();
                onNavigateToPassport();
              }}
              activeOpacity={0.7}
              style={styles.passportHintBtn}
            >
              <Ionicons name="ribbon-outline" size={11} color="#FBBF24" />
              <Text style={styles.passportHintText}>Quitar anuncios</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  cardContainer: {
    position: 'relative',
    borderRadius: 20,
    overflow: 'hidden',
    marginVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    backgroundColor: '#0F172A',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
  bottomFixed: {
    marginVertical: 0,
    borderRadius: 0,
    borderTopWidth: 1,
    borderBottomWidth: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
  },
  darkGradientOverlay: {
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
  },
  solidDarkBg: {
    backgroundColor: '#0F172A',
  },
  cardContent: {
    padding: 18,
    zIndex: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 5,
    elevation: 3,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandInfo: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sponsorName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  sponsorCategory: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.72)',
    fontWeight: '500',
    marginTop: 1,
  },
  mainRow: {
    flexDirection: 'column',
    marginBottom: 12,
  },
  mainRowDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 20,
    marginBottom: 14,
  },
  textColumn: {
    flex: 1,
    marginBottom: 0,
  },
  textColumnDesktop: {
    marginBottom: 0,
    paddingRight: 12,
  },
  actionColumnDesktop: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    flexShrink: 0,
  },
  titleText: {
    fontSize: 17,
    fontWeight: '900',
    color: '#FFFFFF',
    lineHeight: 23,
    marginBottom: 5,
    letterSpacing: -0.3,
  },
  descriptionText: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.88)',
    lineHeight: 19,
    fontWeight: '400',
  },
  ctaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
        } as any)
      : {}),
  },
  ctaPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
    paddingTop: 10,
    gap: 8,
  },
  footerCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    flexShrink: 1,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
        } as any)
      : {}),
  },
  footerCtaText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  footerVerified: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  footerVerifiedText: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.65)',
    fontWeight: '500',
  },
  passportHintBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(251, 191, 36, 0.12)',
    flexShrink: 0,
  },
  passportHintText: {
    fontSize: 11,
    color: '#FBBF24',
    fontWeight: '700',
  },
});
