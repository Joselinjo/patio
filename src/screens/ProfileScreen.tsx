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
import { useAuth } from '../context/AuthContext';
import { DUCK_AVATARS } from '../constants/avatars';
import { CAMPUSES } from '../constants/campuses';
import { UGR_LIBRARIES } from '../constants/libraries';
import { ZaguanAuthModal } from '../components/ZaguanAuthModal';

interface ProfileScreenProps {
  onResetOnboarding?: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ onResetOnboarding }) => {
  const { profile, resetProfile } = useProfile();
  const { currentUser, isLoggedIn } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);

  const avatar = DUCK_AVATARS.find((a) => a.id === profile?.avatarId) || DUCK_AVATARS[0];
  const campus = CAMPUSES.find((c) => c.id === profile?.campusId) || CAMPUSES[0];
  const checkedInLibrary = UGR_LIBRARIES.find((l) => l.id === profile?.checkedInLibraryId);

  const handleReset = () => {
    Alert.alert(
      'Reiniciar perfil',
      '¿Deseas volver al proceso de bienvenida para cambiar tu pato y facultad?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Reiniciar',
          style: 'destructive',
          onPress: async () => {
            await resetProfile();
            if (onResetOnboarding) onResetOnboarding();
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Mi Pato</Text>
        <TouchableOpacity style={styles.resetBtn} onPress={handleReset} activeOpacity={0.7}>
          <Ionicons name="refresh-outline" size={15} color={THEME.colors.primary} />
          <Text style={styles.resetBtnText}>Cambiar Pato</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Colorful Digital Student Pass */}
        <View style={styles.passCard}>
          <View style={styles.passHeader}>
            <View style={styles.brandGroup}>
              <Image source={require('../../assets/icon.png')} style={styles.passLogo} resizeMode="contain" />
              <View>
                <Text style={styles.passBrand}>PATIO GRANADA</Text>
                <Text style={styles.passUgr}>Universidad de Granada</Text>
              </View>
            </View>

            <View style={[styles.campusBadge, { backgroundColor: campus.color }]}>
              <Text style={styles.campusBadgeText}>{campus.name}</Text>
            </View>
          </View>

          <View style={styles.passBody}>
            <View style={[styles.avatarCircle, { backgroundColor: avatar.bgColor }]}>
              <Text style={styles.avatarEmoji}>{avatar.emoji}</Text>
            </View>

            <View style={styles.passDetails}>
              <Text style={styles.alias}>@{profile?.alias || 'PatoGranadino'}</Text>
              <Text style={styles.avatarRole}>{avatar.name}</Text>
              <Text style={styles.faculty} numberOfLines={2}>
                {profile?.faculty || 'Facultad UGR'}
              </Text>
            </View>
          </View>

          {/* Current presence state */}
          <View style={styles.presenceBox}>
            <Text style={styles.presenceEmoji}>{checkedInLibrary ? '📍' : '🦆'}</Text>
            <Text style={styles.presenceText}>
              {checkedInLibrary ? (
                <>Estudiando en <Text style={{ fontWeight: '800', color: '#0F172A' }}>{checkedInLibrary.shortName}</Text></>
              ) : (
                'Sin check-in activo en bibliotecas'
              )}
            </Text>
          </View>

          <View style={styles.taglineBox}>
            <Text style={styles.tagline}>"{avatar.tagline}"</Text>
          </View>
        </View>

        {/* Stats Row with colorful badges */}
        <View style={styles.metricsRow}>
          <View style={[styles.metricCard, { backgroundColor: '#FFF1F2', borderColor: '#FECDD3' }]}>
            <Text style={styles.metricEmoji}>🦆</Text>
            <Text style={[styles.metricValue, { color: THEME.colors.primary }]}>142</Text>
            <Text style={styles.metricLabel}>Cuacks</Text>
          </View>

          <View style={[styles.metricCard, { backgroundColor: '#FEF3C7', borderColor: '#FDE68A' }]}>
            <Text style={styles.metricEmoji}>🔥</Text>
            <Text style={[styles.metricValue, { color: '#D97706' }]}>12</Text>
            <Text style={styles.metricLabel}>Ráfagas</Text>
          </View>

          <View style={[styles.metricCard, { backgroundColor: '#EDE9FE', borderColor: '#DDD6FE' }]}>
            <Text style={styles.metricEmoji}>✨</Text>
            <Text style={[styles.metricValue, { color: '#7C3AED' }]}>Top 5%</Text>
            <Text style={styles.metricLabel}>Facultad</Text>
          </View>
        </View>

        {/* System Settings & Legal */}
        <View style={styles.menuContainer}>
          <Text style={styles.sectionHeading}>ARQUITECTURA Y PRIVACIDAD</Text>

          <View style={styles.menuItem}>
            <View style={[styles.menuItemIcon, { backgroundColor: '#DCFCE7' }]}>
              <Ionicons name="shield-checkmark" size={18} color="#166534" />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemTitle}>Anonimato horizontal</Text>
              <Text style={styles.menuItemSubtitle}>
                Tus compañeros solo ven tu alias y tu pato. Tu cuenta de Apple y Zaguán está protegida.
              </Text>
            </View>
          </View>

          <View style={styles.menuDivider} />

          <View style={styles.menuItem}>
            <View style={[styles.menuItemIcon, { backgroundColor: '#FEE2E2' }]}>
              <Ionicons name="flag" size={18} color="#991B1B" />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemTitle}>Auto-moderación activa</Text>
              <Text style={styles.menuItemSubtitle}>
                Cualquier publicación con tres denuncias se oculta automáticamente.
              </Text>
            </View>
          </View>

          <View style={styles.menuDivider} />

          <View style={styles.menuItem}>
            <View style={[styles.menuItemIcon, { backgroundColor: '#E0E7FF' }]}>
              <Ionicons name="link" size={18} color="#4338CA" />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemTitle}>Hermana de Zaguán</Text>
              <Text style={styles.menuItemSubtitle}>
                Patio comparte infraestructura con la plataforma de eventos y vida cultural de Granada.
              </Text>
            </View>
          </View>
        </View>

        {/* Zaguán Account Management Section */}
        <View style={[styles.menuContainer, { marginTop: 14 }]}>
          <Text style={styles.sectionHeading}>CUENTA ZAGUÁN</Text>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setShowAuthModal(true)}
            activeOpacity={0.7}
          >
            <View style={[styles.menuItemIcon, { backgroundColor: isLoggedIn ? '#DCFCE7' : '#FFF1F2' }]}>
              <Ionicons
                name={isLoggedIn ? 'checkmark-circle' : 'link-outline'}
                size={18}
                color={isLoggedIn ? '#166534' : '#A71930'}
              />
            </View>
            <View style={styles.menuItemContent}>
              <Text style={styles.menuItemTitle}>
                {isLoggedIn ? 'Cuenta Zaguán vinculada' : 'Vincular cuenta de Zaguán'}
              </Text>
              <Text style={styles.menuItemSubtitle}>
                {isLoggedIn
                  ? `${currentUser?.email} • Toca para ver o desconectar`
                  : 'Inicia sesión para sincronizar tus eventos planeados'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Zaguan Auth Modal */}
      <ZaguanAuthModal
        visible={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.primaryLight,
  },
  resetBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 40,
  },
  passCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: THEME.radius.xl,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    ...THEME.shadows.medium,
  },
  passHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  passLogo: {
    width: 24,
    height: 24,
    borderRadius: 6,
  },
  passBrand: {
    fontSize: 14,
    fontWeight: '900',
    color: THEME.colors.primary,
    letterSpacing: 0.8,
  },
  passUgr: {
    fontSize: 10,
    color: '#64748B',
  },
  campusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.full,
  },
  campusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  passBody: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    gap: 16,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: {
    fontSize: 32,
  },
  passDetails: {
    flex: 1,
  },
  alias: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  avatarRole: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.primary,
    marginTop: 2,
  },
  faculty: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
    lineHeight: 16,
  },
  presenceBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presenceEmoji: {
    fontSize: 14,
  },
  presenceText: {
    fontSize: 12,
    color: '#475569',
  },
  taglineBox: {
    marginTop: 10,
  },
  tagline: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#64748B',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  metricCard: {
    flex: 1,
    borderRadius: THEME.radius.lg,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1.5,
  },
  metricEmoji: {
    fontSize: 18,
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '900',
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginTop: 2,
  },
  menuContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: THEME.radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.8,
    marginBottom: 14,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingVertical: 4,
  },
  menuItemIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemContent: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  menuItemSubtitle: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
    marginTop: 2,
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 12,
  },
});
