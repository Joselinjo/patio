import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Linking,
  Alert,
} from 'react-native';
import { Feather, FontAwesome5 } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { useAuth } from '../context/AuthContext';
import { DUCK_AVATARS } from '../constants/avatars';
import { CAMPUSES } from '../constants/campuses';
import { ZaguanAuthModal } from '../components/ZaguanAuthModal';
import { StudentRegistrationModal } from '../components/StudentRegistrationModal';
import { StudentLoginModal } from '../components/StudentLoginModal';
import { INITIAL_EVENT_PASSPORT } from '../constants/plannedEvents';

export const ProfileScreen: React.FC = () => {
  const { profile, saveProfile, logoutUgr } = useProfile();
  const { currentUser, isLoggedIn, logout } = useAuth();

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showRegistrationModal, setShowRegistrationModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginModalMode, setLoginModalMode] = useState<'login' | 'register'>('login');
  const [showChangeDuckModal, setShowChangeDuckModal] = useState(false);

  const isVerified = Boolean(profile?.isUgrVerified);
  const avatar = DUCK_AVATARS.find((a) => a.id === profile?.avatarId) || DUCK_AVATARS[0];
  const campus = CAMPUSES.find((c) => c.id === profile?.campusId) || CAMPUSES[0];

  const handleLogoutUgr = () => {
    Alert.alert(
      'Cerrar sesión',
      '¿Deseas cerrar tu sesión y volver a navegar en Modo Invitado?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar sesión',
          style: 'destructive',
          onPress: async () => {
            await logout();
            await logoutUgr();
            Alert.alert('Modo Invitado', 'Has vuelto al modo invitado con visibilidad reducida.');
          },
        },
      ]
    );
  };

  const handleSelectDuck = async (newAvatarId: string) => {
    await saveProfile({ avatarId: newAvatarId });
    setShowChangeDuckModal(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Profile Hero (Estructura idéntica a Zaguán) */}
        <View style={styles.profileHero}>
          <TouchableOpacity
            style={[styles.avatarWrapper, { backgroundColor: isVerified ? avatar.bgColor : '#FEF3C7' }]}
            onPress={() => {
              if (isVerified) {
                setShowChangeDuckModal(true);
              } else {
                setLoginModalMode('register');
                setShowLoginModal(true);
              }
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.avatarEmoji}>{isVerified ? avatar.emoji : '🦆'}</Text>
          </TouchableOpacity>

          <View style={styles.profileMeta}>
            <Text style={styles.displayName} numberOfLines={1}>
              {isVerified ? `@${profile?.alias || 'PatoGranada'}` : 'Invitado'}
            </Text>

            <View style={[styles.roleBadge, !isVerified && styles.roleBadgeGuest]}>
              <Text style={[styles.roleBadgeText, !isVerified && styles.roleBadgeTextGuest]}>
                {isVerified ? 'MIEMBRO VERIFICADO' : 'MODO INVITADO'}
              </Text>
            </View>

            <Text style={styles.subMetaText} numberOfLines={1}>
              {isVerified
                ? `${campus.name} • ${profile?.faculty || 'Granada'}`
                : 'Comunidad Patio • Vista Invitado'}
            </Text>
          </View>
        </View>

        {/* Tarjeta Principal (Igual que la Card de Zaguán) */}
        <View style={styles.card}>
          {!isVerified ? (
            /* SECCIÓN DE INVITADO (Mostrando lo justo) */
            <View>
              <View style={styles.guestCardHeader}>
                <Feather name="shield" size={18} color={THEME.colors.primary} />
                <Text style={styles.guestCardTitle}>Únete a la comunidad de El Patio</Text>
              </View>

              <Text style={styles.guestCardDesc}>
                Inicia sesión con tu cuenta de Zaguán, Google, Apple o tu correo para publicar planes, unirte a quedadas y conectar en privado.
              </Text>

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => {
                  setLoginModalMode('register');
                  setShowLoginModal(true);
                }}
                activeOpacity={0.85}
              >
                <Feather name="user-plus" size={16} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>CREAR CUENTA EN EL PATIO</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryLoginBtn}
                onPress={() => {
                  setLoginModalMode('login');
                  setShowLoginModal(true);
                }}
                activeOpacity={0.85}
              >
                <Feather name="log-in" size={16} color={THEME.colors.primary} />
                <Text style={styles.secondaryLoginBtnText}>YA TENGO CUENTA • INICIAR SESIÓN</Text>
              </TouchableOpacity>

              <View style={styles.divider} />

              <Text style={styles.sectionLabel}>CUENTA ZAGUÁN (EVENTOS)</Text>

              <TouchableOpacity
                style={styles.zaguanLinkRow}
                onPress={() => setShowAuthModal(true)}
                activeOpacity={0.7}
              >
                <View style={[styles.zaguanIconCircle, { backgroundColor: isLoggedIn ? '#DCFCE7' : '#FFF1F2' }]}>
                  <Feather
                    name={isLoggedIn ? 'check' : 'link'}
                    size={16}
                    color={isLoggedIn ? '#166534' : THEME.colors.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.zaguanRowTitle}>
                    {isLoggedIn ? 'Zaguán Conectado' : 'Conectar cuenta de Zaguán'}
                  </Text>
                  <Text style={styles.zaguanRowSubtitle} numberOfLines={1}>
                    {isLoggedIn
                      ? currentUser?.email
                      : 'Sincroniza tus eventos asistidos y quedadas'}
                  </Text>
                </View>
                <Feather name="chevron-right" size={16} color="#94A3B8" />
              </TouchableOpacity>
            </View>
          ) : (
            /* SECCIÓN DE USUARIO REGISTRADO */
            <View>
              <View style={styles.infoBox}>
                <Feather name="mail" size={14} color={THEME.colors.textSecondary} />
                <Text style={styles.infoBoxText} numberOfLines={1}>
                  {profile?.ugrEmail}
                </Text>
                <View style={styles.verifiedTag}>
                  <Text style={styles.verifiedTagText}>VERIFICADO</Text>
                </View>
              </View>

              <Text style={styles.sectionLabel}>TIPO DE CUENTA</Text>

              <View style={[styles.typeOption, styles.typeOptionActive]}>
                <Feather name="award" size={20} color={THEME.colors.primary} />
                <View style={styles.typeOptionText}>
                  <Text style={[styles.typeTitle, styles.typeTitleActive]}>
                    Cuenta Activa y Verificada
                  </Text>
                  <Text style={styles.typeSubtitle}>
                    {profile?.faculty} • {campus.name}
                  </Text>
                </View>
                <Feather name="check-circle" size={16} color={THEME.colors.primary} />
              </View>

              <View style={{ marginTop: 12 }}>
                <TouchableOpacity
                  style={styles.secondaryActionBtn}
                  onPress={() => setShowChangeDuckModal(true)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.secondaryActionBtnEmoji}>{avatar.emoji}</Text>
                  <Text style={styles.secondaryActionBtnText}>Cambiar Avatar ({avatar.name})</Text>
                  <Feather name="chevron-right" size={16} color={THEME.colors.textSecondary} style={{ marginLeft: 'auto' }} />
                </TouchableOpacity>
              </View>

              <View style={styles.divider} />

              {/* PASAPORTE DE EVENTOS */}
              <Text style={styles.sectionLabel}>PASAPORTE DE EVENTOS</Text>
              <View style={styles.passportSummaryCard}>
                <View style={styles.passportSummaryHeader}>
                  <Text style={styles.passportSummaryTitle}>
                    {INITIAL_EVENT_PASSPORT.length} sellos de eventos vividos
                  </Text>
                  <View style={styles.passportTag}>
                    <Text style={styles.passportTagText}>CURSO 25/26</Text>
                  </View>
                </View>
                <View style={styles.passportStampsMiniRow}>
                  {INITIAL_EVENT_PASSPORT.map((badge) => (
                    <View
                      key={badge.id}
                      style={[styles.miniStamp, { backgroundColor: badge.stampColor }]}
                    >
                      <Text style={{ fontSize: 16 }}>{badge.stampEmoji}</Text>
                    </View>
                  ))}
                </View>
                <Text style={styles.passportHintText}>
                  Cada vez que vas a un plan se sella tu pasaporte de recuerdos.
                </Text>
              </View>

              <View style={styles.divider} />

              <Text style={styles.sectionLabel}>CUENTA ZAGUÁN</Text>

              <TouchableOpacity
                style={styles.zaguanLinkRow}
                onPress={() => setShowAuthModal(true)}
                activeOpacity={0.7}
              >
                <View style={[styles.zaguanIconCircle, { backgroundColor: isLoggedIn ? '#DCFCE7' : '#FFF1F2' }]}>
                  <Feather
                    name={isLoggedIn ? 'check' : 'link'}
                    size={16}
                    color={isLoggedIn ? '#166534' : THEME.colors.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.zaguanRowTitle}>
                    {isLoggedIn ? 'Cuenta Zaguán vinculada' : 'Vincular cuenta de Zaguán'}
                  </Text>
                  <Text style={styles.zaguanRowSubtitle} numberOfLines={1}>
                    {isLoggedIn ? currentUser?.email : 'Inicia sesión para sincronizar planes'}
                  </Text>
                </View>
                <Feather name="chevron-right" size={16} color="#94A3B8" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.outlineBtn}
                onPress={handleLogoutUgr}
                activeOpacity={0.7}
              >
                <Feather name="log-out" size={16} color={THEME.colors.error} />
                <Text style={styles.outlineBtnText}>Cerrar Sesión (Volver a Modo Invitado)</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Contenedor Legal y Ajustes (Estructura idéntica a Zaguán) */}
        <View style={styles.legalContainer}>
          <View style={styles.legalRow}>
            <Feather name="shield" size={18} color={THEME.colors.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.legalText}>Anonimato horizontal</Text>
              <Text style={styles.legalSubtext}>
                Los demás usuarios solo ven tu alias y tu pato. Tu correo electrónico nunca se comparte.
              </Text>
            </View>
          </View>

          <View style={styles.legalRow}>
            <Feather name="flag" size={18} color={THEME.colors.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.legalText}>Auto-moderación activa</Text>
              <Text style={styles.legalSubtext}>
                Tres denuncias de la comunidad retiran automáticamente cualquier mensaje inapropiado.
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.versionText}>Versión 1.0.0 (Patio • Granada)</Text>

        {/* Footer Info (Idéntico a Zaguán) */}
        <View style={styles.footerInfo}>
          <Text style={styles.footerHeading}>Bienvenido a Patio</Text>
          <Text style={styles.footerText}>
            Tu espacio local y universitario de confianza en Granada. Comparte lo que pasa en tu zona y consulta aforos y eventos con total libertad y respeto.
          </Text>
        </View>
      </ScrollView>

      {/* Modal de Registro / Mini Tutorial */}
      <StudentRegistrationModal
        visible={showRegistrationModal}
        onClose={() => setShowRegistrationModal(false)}
        onOpenLogin={() => {
          setShowRegistrationModal(false);
          setShowLoginModal(true);
        }}
        reason="profile"
      />

      {/* Modal de Inicio de Sesión / Registro Unificado con Zaguán */}
      <StudentLoginModal
        visible={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        mode={loginModalMode}
        onOpenRegister={() => {
          setLoginModalMode('register');
        }}
      />

      {/* Modal de Cuenta Zaguán */}
      <ZaguanAuthModal
        visible={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />

      {/* Modal Cambio de Pato (Para usuarios verificados) */}
      {showChangeDuckModal && (
        <View style={styles.changeDuckBackdrop}>
          <View style={styles.changeDuckCard}>
            <View style={styles.changeDuckHeader}>
              <Text style={styles.changeDuckTitle}>Elige tu Pato</Text>
              <TouchableOpacity onPress={() => setShowChangeDuckModal(false)} style={styles.closeBtn}>
                <Feather name="x" size={20} color="#0F172A" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
              {DUCK_AVATARS.map((av) => (
                <TouchableOpacity
                  key={av.id}
                  style={[styles.duckOption, av.id === avatar.id && styles.duckOptionSelected]}
                  onPress={() => handleSelectDuck(av.id)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.duckCircle, { backgroundColor: av.bgColor }]}>
                    <Text style={{ fontSize: 24 }}>{av.emoji}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.duckOptionName}>{av.name}</Text>
                    <Text style={styles.duckOptionTagline}>"{av.tagline}"</Text>
                  </View>
                  {av.id === avatar.id && (
                    <Feather name="check" size={18} color={THEME.colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  content: {
    padding: THEME.spacing.lg,
    paddingBottom: 100,
  },
  profileHero: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: THEME.spacing.lg,
    paddingHorizontal: 4,
  },
  avatarWrapper: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    ...THEME.shadows.soft,
  },
  avatarEmoji: {
    fontSize: 32,
  },
  profileMeta: {
    marginLeft: THEME.spacing.md,
    flex: 1,
  },
  displayName: {
    fontSize: 20,
    fontWeight: '800',
    color: THEME.colors.text,
    marginBottom: 4,
  },
  roleBadge: {
    backgroundColor: '#DCFCE7',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: THEME.radius.sm,
    marginBottom: 4,
  },
  roleBadgeGuest: {
    backgroundColor: '#FEF3C7',
  },
  roleBadgeText: {
    letterSpacing: 0.5,
    color: '#166534',
    fontSize: 10,
    fontWeight: '800',
  },
  roleBadgeTextGuest: {
    color: '#92400E',
  },
  subMetaText: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    fontWeight: '500',
  },
  card: {
    backgroundColor: THEME.colors.card,
    borderRadius: THEME.radius.xl,
    padding: THEME.spacing.lg,
    ...THEME.shadows.soft,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  guestCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  guestCardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.colors.text,
  },
  guestCardDesc: {
    fontSize: 13,
    color: THEME.colors.textSecondary,
    lineHeight: 19,
    marginBottom: 18,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.primary,
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderRadius: THEME.radius.lg,
    gap: 8,
    ...THEME.shadows.medium,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 0.8,
  },
  secondaryLoginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: THEME.colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: THEME.radius.lg,
    marginTop: 10,
    gap: 8,
  },
  secondaryLoginBtnText: {
    color: THEME.colors.primary,
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 0.8,
  },
  divider: {
    height: 1,
    backgroundColor: THEME.colors.border,
    marginVertical: 20,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.colors.textSecondary,
    marginBottom: 12,
    letterSpacing: 0.8,
  },
  passportSummaryCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 10,
  },
  passportSummaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  passportSummaryTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  passportTag: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  passportTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#475569',
  },
  passportStampsMiniRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  miniStamp: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  passportHintText: {
    fontSize: 11,
    color: '#64748B',
    fontStyle: 'italic',
  },
  zaguanLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.background,
    padding: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 12,
  },
  zaguanIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zaguanRowTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  zaguanRowSubtitle: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    marginTop: 1,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.background,
    padding: 12,
    borderRadius: THEME.radius.md,
    marginBottom: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  infoBoxText: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.colors.text,
    flex: 1,
  },
  verifiedTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  verifiedTagText: {
    color: '#166534',
    fontSize: 9,
    fontWeight: '800',
  },
  typeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 14,
    backgroundColor: THEME.colors.background,
  },
  typeOptionActive: {
    borderColor: THEME.colors.primary,
    backgroundColor: '#FFF1F2',
  },
  typeOptionText: {
    flex: 1,
  },
  typeTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.colors.text,
    marginBottom: 2,
  },
  typeTitleActive: {
    color: THEME.colors.primary,
  },
  typeSubtitle: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.background,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 10,
  },
  secondaryActionBtnEmoji: {
    fontSize: 20,
  },
  secondaryActionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: '#FECDD3',
    backgroundColor: '#FFF1F2',
    marginTop: 18,
    gap: 8,
  },
  outlineBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.error,
  },
  legalContainer: {
    backgroundColor: THEME.colors.card,
    borderRadius: THEME.radius.lg,
    marginTop: THEME.spacing.md,
    paddingHorizontal: THEME.spacing.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.soft,
  },
  legalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 12,
  },
  legalText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  legalSubtext: {
    fontSize: 11,
    color: THEME.colors.textSecondary,
    lineHeight: 15,
    marginTop: 2,
  },
  versionText: {
    textAlign: 'center',
    marginTop: THEME.spacing.md,
    color: THEME.colors.textSecondary,
    fontSize: 12,
    opacity: 0.6,
  },
  footerInfo: {
    marginTop: 20,
    padding: 20,
    backgroundColor: THEME.colors.card,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  footerHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.colors.primary,
    marginBottom: 6,
  },
  footerText: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    lineHeight: 18,
  },
  changeDuckBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 999,
  },
  changeDuckCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    width: '100%',
    maxWidth: 400,
    ...THEME.shadows.medium,
  },
  changeDuckHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  changeDuckTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    padding: 4,
  },
  duckOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    gap: 12,
    marginBottom: 6,
  },
  duckOptionSelected: {
    backgroundColor: '#FFF1F2',
  },
  duckCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  duckOptionName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  duckOptionTagline: {
    fontSize: 12,
    color: '#64748B',
  },
});
