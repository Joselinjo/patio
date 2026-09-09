import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Linking,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';

interface InstallZaguanModalProps {
  visible: boolean;
  onClose: () => void;
  userEmail?: string;
  onContinueToPatio?: () => void;
}

export const InstallZaguanModal: React.FC<InstallZaguanModalProps> = ({
  visible,
  onClose,
  userEmail,
  onContinueToPatio,
}) => {
  const handleOpenZaguanApp = async () => {
    // 1. Intentamos abrir el esquema nativo de la app Zaguán si está instalada
    const appScheme = 'zaguan://';
    const storeUrl =
      Platform.OS === 'ios'
        ? 'https://apps.apple.com/app/zaguan/id6739982422' // App Store oficial
        : 'https://play.google.com/store/apps/details?id=com.zaguan.app'; // Play Store

    try {
      const canOpen = await Linking.canOpenURL(appScheme);
      if (canOpen) {
        await Linking.openURL(appScheme);
        onClose();
        return;
      }
    } catch {
      // Ignorar fallo de canOpenURL y redirigir a tienda/web
    }

    try {
      await Linking.openURL(storeUrl);
    } catch (err) {
      // Fallback a la web de Zaguán
      Linking.openURL('https://zaguan.es').catch(() => {});
    }
  };

  const handleContinue = () => {
    onClose();
    if (onContinueToPatio) {
      onContinueToPatio();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.cardContainer}>
          {/* Header Bar */}
          <View style={styles.topBar}>
            <View style={styles.badgePill}>
              <Text style={styles.badgeEmoji}>🦆</Text>
              <Text style={styles.badgeText}>Cuenta de Patio Activa</Text>
            </View>
            <TouchableOpacity onPress={handleContinue} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            {/* Zaguán Hero Emblem */}
            <View style={styles.heroEmblemWrapper}>
              <View style={styles.heroIconBg}>
                <Ionicons name="business" size={38} color="#FFFFFF" />
              </View>
              <View style={styles.sparkleBadge}>
                <Ionicons name="sparkles" size={14} color="#F59E0B" />
              </View>
            </View>

            <Text style={styles.title}>¡Completa tu experiencia con Zaguán!</Text>
            <Text style={styles.subtitle}>
              No hemos encontrado una cuenta previa de <Text style={{ fontWeight: '700', color: '#A71930' }}>Zaguán</Text> asociada a tu correo{' '}
              {userEmail ? <Text style={{ fontWeight: '600', color: '#0F172A' }}>({userEmail})</Text> : ''}.
            </Text>

            {/* Why install Zaguán Card */}
            <View style={styles.featuresCard}>
              <Text style={styles.featuresHeading}>¿QUÉ ES ZAGUÁN Y POR QUÉ ES IMPRESCINDIBLE?</Text>

              <View style={styles.featureRow}>
                <View style={[styles.featureIconWrap, { backgroundColor: '#FEE2E2' }]}>
                  <Ionicons name="calendar" size={18} color="#A71930" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.featureTitle}>Todos los Eventos de Granada</Text>
                  <Text style={styles.featureDesc}>
                    Conciertos, festivales, ocio nocturno y agenda cultural oficial de la ciudad en un único sitio.
                  </Text>
                </View>
              </View>

              <View style={styles.featureRow}>
                <View style={[styles.featureIconWrap, { backgroundColor: '#FEF3C7' }]}>
                  <Ionicons name="ribbon" size={18} color="#D97706" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.featureTitle}>Pasaporte y Sellos de Eventos</Text>
                  <Text style={styles.featureDesc}>
                    Colecciona sellos conmemorativos de cada fiesta, concierto o quedada a la que asistas.
                  </Text>
                </View>
              </View>

              <View style={styles.featureRow}>
                <View style={[styles.featureIconWrap, { backgroundColor: '#ECFDF5' }]}>
                  <Ionicons name="sync" size={18} color="#059669" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.featureTitle}>Sincronización Automática con Patio</Text>
                  <Text style={styles.featureDesc}>
                    Tus planes guardados en Zaguán aparecerán en Patio para que tus amigos vean que vas y os unáis al plan.
                  </Text>
                </View>
              </View>
            </View>

            {/* CTA Buttons */}
            <TouchableOpacity style={styles.primaryInstallBtn} onPress={handleOpenZaguanApp} activeOpacity={0.85}>
              <Ionicons name="cloud-download-outline" size={20} color="#FFFFFF" />
              <Text style={styles.primaryInstallBtnText}>Instalar la App Oficial de Zaguán</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.secondaryContinueBtn} onPress={handleContinue} activeOpacity={0.75}>
              <Text style={styles.secondaryContinueBtnText}>Continuar a El Patio por ahora</Text>
              <Ionicons name="arrow-forward" size={16} color="#64748B" />
            </TouchableOpacity>

            <Text style={styles.disclaimerText}>
              Podrás vincular tu cuenta de Zaguán en cualquier momento desde tu Perfil.
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  cardContainer: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    maxWidth: 500,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 16,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    paddingHorizontal: 22,
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  badgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    gap: 6,
  },
  badgeEmoji: {
    fontSize: 14,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    alignItems: 'center',
    paddingBottom: 12,
  },
  heroEmblemWrapper: {
    position: 'relative',
    marginVertical: 12,
  },
  heroIconBg: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: '#A71930', // Granada Burgundy
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#A71930',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 8,
  },
  sparkleBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFBEB',
    borderWidth: 2,
    borderColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
    paddingHorizontal: 10,
  },
  featuresCard: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 22,
    gap: 14,
  },
  featuresHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  featureIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  featureDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },
  primaryInstallBtn: {
    width: '100%',
    backgroundColor: '#A71930',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 16,
    gap: 10,
    shadowColor: '#A71930',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
    marginBottom: 10,
  },
  primaryInstallBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryContinueBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 6,
    marginBottom: 10,
  },
  secondaryContinueBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748B',
  },
  disclaimerText: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
  },
});
