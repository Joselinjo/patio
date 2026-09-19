import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { getBannerAdUnitId } from '../constants/ads';
import { PREDEFINED_EVENT_PASSPORT } from '../constants/plannedEvents';

interface PatioAdBannerProps {
  onNavigateToPassport?: () => void;
  style?: StyleProp<ViewStyle>;
  variant?: 'feed' | 'bottom';
}

export const PatioAdBanner: React.FC<PatioAdBannerProps> = ({
  onNavigateToPassport,
  style,
  variant = 'feed',
}) => {
  const { profile } = useProfile();
  const adPushedRef = React.useRef(false);

  // Calcular sellos desbloqueados del pasaporte
  const userStamps = profile?.stamps || [];
  const totalStamps = PREDEFINED_EVENT_PASSPORT.length;
  const unlockedCount = userStamps.filter((s) => !s.isLocked).length;

  // Si el usuario ya completó el pasaporte o tiene cuenta VIP sin anuncios, NO mostramos publicidad
  const isAdFree = Boolean(
    profile?.isAdFree || (totalStamps > 0 && unlockedCount >= totalStamps)
  );

  React.useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && !isAdFree) {
      if (!adPushedRef.current) {
        try {
          ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
          adPushedRef.current = true;
        } catch { }
      }
    }
  }, [isAdFree]);

  if (isAdFree) {
    return null;
  }

  // 1. En Entorno Nativo Móvil (iOS / Android): Intentar cargar Google Mobile Ads
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    try {
      // Carga dinámica para evitar romper en entornos donde la librería nativa aún no está compilada en el runtime
      const GoogleMobileAds = require('react-native-google-mobile-ads');
      const { BannerAd, BannerAdSize } = GoogleMobileAds;
      const adUnitId = getBannerAdUnitId();

      return (
        <View style={[styles.nativeContainer, variant === 'bottom' && styles.bottomFixed, style]}>
          <View style={styles.adHeaderMotivation}>
            <Ionicons name="ribbon-outline" size={12} color="#D97706" />
            <Text style={styles.adHeaderMotivationText}>
              Completa tu Pasaporte ({unlockedCount}/{totalStamps}) para desactivar anuncios
            </Text>
            {onNavigateToPassport && (
              <TouchableOpacity onPress={onNavigateToPassport} activeOpacity={0.7}>
                <Text style={styles.adHeaderLink}>Ver sellos</Text>
              </TouchableOpacity>
            )}
          </View>
          <BannerAd
            unitId={adUnitId}
            size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
            requestOptions={{
              requestNonPersonalizedAdsOnly: true,
            }}
          />
        </View>
      );
    } catch {
      // Fallback si la librería nativa no está linkeada en el build actual
    }
  }

  // 2. En Entorno Web: Bloque controlado y acotado de AdSense para no violar políticas
  if (Platform.OS === 'web') {
    return (
      <View style={[styles.webBannerContainer, variant === 'bottom' && styles.bottomFixed, style]}>
        <View style={styles.adHeaderMotivation}>
          <Ionicons name="ribbon-outline" size={12} color="#D97706" />
          <Text style={styles.adHeaderMotivationText}>
            Completa tu Pasaporte ({unlockedCount}/{totalStamps}) para desactivar anuncios
          </Text>
          {onNavigateToPassport && (
            <TouchableOpacity onPress={onNavigateToPassport} activeOpacity={0.7}>
              <Text style={styles.adHeaderLink}>Ver sellos</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Bloque manual controlado de Google AdSense SOLO en Web */}
        <View style={styles.adSlotWrap}>
          {React.createElement('ins', {
            className: 'adsbygoogle',
            style: { display: 'block', width: '100%', minHeight: 90, textAlign: 'center' },
            'data-ad-client': 'ca-pub-4019510864953168',
            'data-ad-format': 'auto',
            'data-full-width-responsive': 'true',
          })}
        </View>
      </View>
    );
  }

  // 3. Fallback Nativo para iOS / Android (cuando la librería nativa de AdMob aún no está en el cliente de desarrollo)
  return (
    <View style={[styles.webBannerContainer, variant === 'bottom' && styles.bottomFixed, style]}>
      <View style={styles.webBannerLeft}>
        <View style={styles.adTagBadge}>
          <Text style={styles.adTagText}>ANUNCIO</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.webBannerTitle}>
            ¿Quieres Patio 100% libre de anuncios?
          </Text>
          <Text style={styles.webBannerSubtitle}>
            Completa los sellos de tu Pasaporte ({unlockedCount}/{totalStamps}) para desactivar la publicidad de por vida.
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  nativeContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: THEME.radius.lg,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  bottomFixed: {
    marginVertical: 0,
    borderRadius: 0,
    borderTopWidth: 1,
    borderBottomWidth: 0,
    borderLeftWidth: 0,
    borderRightWidth: 0,
  },
  adHeaderMotivation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingBottom: 4,
    width: '100%',
    justifyContent: 'center',
  },
  adHeaderMotivationText: {
    fontSize: 10.5,
    color: '#64748B',
    fontWeight: '600',
  },
  adHeaderLink: {
    fontSize: 10.5,
    color: THEME.colors.primary,
    fontWeight: '700',
  },
  webBannerContainer: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    marginVertical: 10,
  },
  adSlotWrap: {
    width: '100%',
    minHeight: 90,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  webBannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  adTagBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  adTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  webBannerTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  webBannerSubtitle: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 15,
  },
  webBannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    flexShrink: 0,
  },
  webBannerBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
});
