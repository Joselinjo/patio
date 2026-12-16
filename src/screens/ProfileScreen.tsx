import React, { useState, useMemo, useEffect } from 'react';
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
  Platform,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native';
import { Feather, FontAwesome5, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { useAuth } from '../context/AuthContext';
import { DUCK_AVATARS } from '../constants/avatars';
import { CAMPUSES } from '../constants/campuses';
import { ZaguanUnifiedAuthModal } from '../components/ZaguanUnifiedAuthModal';
import { getMergedPassportBadges } from '../constants/plannedEvents';
import { DuckAvatarImage } from '../components/DuckAvatarImage';
import { ConfirmModal } from '../components/ConfirmModal';
import { deleteUser } from 'firebase/auth';
import { doc } from 'firebase/firestore';
import { deleteDoc } from '../config/firestoreGuard';
import { auth, firestore } from '../config/firebaseSetup';
import { DEMO_INFO_ABSOLUTE_URL, DEMO_MODE } from '../config/demo';
import { openZaguan, ZAGUAN_AGENDA_URL } from '../config/zaguanLinks';

export const ProfileScreen: React.FC = () => {
  const { width } = useWindowDimensions();
  const isMobile = Platform.OS !== 'web' || width < 768;

  const { profile, saveProfile, resetProfile, logoutUgr } = useProfile();
  const { currentUser, isLoggedIn, logout } = useAuth();
  const insets = useSafeAreaInsets();

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [showChangeDuckModal, setShowChangeDuckModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);

  const isAccountActive = Boolean(
    profile?.onboardingCompleted &&
    profile?.alias &&
    profile.alias !== 'Invitado'
  );
  const isZaguanLinked = Boolean(profile?.isZaguanLinked);
  const displayEmail = profile?.ugrEmail || currentUser?.email || 'Sin correo asociado';
  const allBadges = useMemo(
    () => getMergedPassportBadges(profile?.stamps || [], profile),
    [profile?.stamps, profile?.isZaguanLinked]
  );
  const unlockedBadges = useMemo(() => allBadges.filter((b) => !b.isLocked), [allBadges]);
  const isPassportCompleted = Boolean(
    profile?.isAdFree || (allBadges.length > 0 && unlockedBadges.length >= allBadges.length)
  );
  const avatar = DUCK_AVATARS.find((a) => a.id === profile?.avatarId) || DUCK_AVATARS[0];
  const campus = CAMPUSES.find((c) => c.id === profile?.campusId) || CAMPUSES[0];

  const handleLogoutUgr = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await logoutUgr();
      await logout();
    } catch (err) {
      console.warn('Error al cerrar sesión:', err);
    } finally {
      setIsLoggingOut(false);
    }
  };

  const executeDeleteAccount = async () => {
    if (isDeletingAccount) return;
    setIsDeletingAccount(true);
    try {
      const user = auth.currentUser;
      if (user) {
        try {
          await deleteDoc(doc(firestore, 'patioProfiles', user.uid));
        } catch (e) {
          console.warn('Error deleting patioProfile doc:', e);
        }
        try {
          await deleteUser(user);
        } catch (authErr: any) {
          if (authErr?.code === 'auth/requires-recent-login') {
            const msg =
              'Por motivos de seguridad, debes cerrar sesión y volver a entrar antes de eliminar tu cuenta definitivamente.';
            if (Platform.OS === 'web' && typeof window !== 'undefined') {
              window.alert(msg);
            } else {
              Alert.alert('Seguridad', msg);
            }
            setIsDeletingAccount(false);
            return;
          }
          console.warn('Error deleting auth user:', authErr);
        }
      }
      await resetProfile();
      await logoutUgr();
      await logout();
      setShowDeleteConfirmModal(false);
    } catch (err: any) {
      console.error('Error al eliminar cuenta:', err);
      setShowDeleteConfirmModal(false);
      const errMsg = err?.message || 'No se pudo eliminar la cuenta. Inténtalo de nuevo.';
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.alert(errMsg);
      } else {
        Alert.alert('Error', errMsg);
      }
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const handleDeleteAccount = () => {
    setShowDeleteConfirmModal(true);
  };

  const handleSelectDuck = async (newAvatarId: string) => {
    await saveProfile({
      uid: currentUser?.uid || profile?.uid,
      avatarId: newAvatarId,
    });
    setShowChangeDuckModal(false);
  };

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar barStyle="dark-content" />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 130 + Math.max(insets.bottom, 16) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Hero (Estructura idéntica a Zaguán) */}
        <View style={styles.profileHero}>
          <TouchableOpacity
            style={styles.avatarWrapper}
            onPress={() => {
              if (isAccountActive) {
                setShowChangeDuckModal(true);
              } else {
                setAuthModalMode('register');
                setShowAuthModal(true);
              }
            }}
            activeOpacity={0.8}
          >
            {isAccountActive ? (
              <DuckAvatarImage avatar={avatar} size={64} showBorder={false} />
            ) : (
              <Ionicons name="person-outline" size={26} color="#92400E" />
            )}
          </TouchableOpacity>

          <View style={styles.profileMeta}>
            <Text style={styles.displayName} numberOfLines={1}>
              {isAccountActive ? `@${profile?.alias || 'PatoGranada'}` : 'Invitado'}
            </Text>

            <View style={[styles.roleBadge, !isAccountActive && styles.roleBadgeGuest]}>
              <Text style={[styles.roleBadgeText, !isAccountActive && styles.roleBadgeTextGuest]}>
                {isAccountActive ? (profile?.userRole === 'external' ? 'NO ESTUDIANTE • COMUNIDAD' : 'ESTUDIANTE • UNIVERSITARIO') : 'MODO INVITADO'}
              </Text>
            </View>

            <Text style={styles.subMetaText} numberOfLines={1}>
              {isAccountActive
                ? `${campus.name} • ${profile?.userRole === 'external' ? 'Comunidad' : 'Estudiante'}`
                : 'Comunidad Patio • Vista Invitado'}
            </Text>
          </View>
        </View>

        {/* Tarjeta Principal (Igual que la Card de Zaguán) */}
        <View style={styles.card}>
          {!isAccountActive ? (
            /* SECCIÓN DE INVITADO / SESIÓN PENDIENTE DE CONFIGURAR */
            isLoggedIn ? (
              <View>
                <View style={styles.guestCardHeader}>
                  <Feather name="check-circle" size={18} color="#166534" />
                  <Text style={[styles.guestCardTitle, { color: '#166534' }]}>Sesión iniciada con éxito</Text>
                </View>

                <Text style={styles.guestCardDesc}>
                  Has conectado con <Text style={{ fontWeight: '700', color: '#0F172A' }}>{currentUser?.email}</Text>. Para publicar y participar en El Patio, completa tu perfil con un avatar y alias.
                </Text>

                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => {
                    setAuthModalMode('register');
                    setShowAuthModal(true);
                  }}
                  activeOpacity={0.85}
                >
                  <Ionicons name="person-add-outline" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                  <Text style={styles.primaryBtnText}>COMPLETAR PERFIL</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.outlineBtn, { marginTop: 12 }, isLoggingOut && { opacity: 0.6 }]}
                  onPress={handleLogoutUgr}
                  disabled={isLoggingOut}
                  activeOpacity={0.7}
                >
                  {isLoggingOut ? (
                    <ActivityIndicator size="small" color={THEME.colors.error} />
                  ) : (
                    <>
                      <Feather name="log-out" size={15} color={THEME.colors.error} />
                      <Text style={styles.outlineBtnText}>Cerrar Sesión / Desconectar</Text>
                    </>
                  )}
                </TouchableOpacity>


              </View>
            ) : (
              <View>
                <View style={styles.guestCardHeader}>
                  <Feather name="shield" size={18} color={THEME.colors.primary} />
                  <Text style={styles.guestCardTitle}>
                    {DEMO_MODE ? 'Esto es un prototipo de Patio' : 'Únete a la comunidad de El Patio'}
                  </Text>
                </View>

                <Text style={styles.guestCardDesc}>
                  {DEMO_MODE
                    ? 'Aquí no se pueden crear cuentas. Los eventos de la agenda vienen de Zaguán: si quieres apuntarte de verdad, hazlo allí.'
                    : 'Inicia sesión con tu cuenta de Google, Apple o tu correo para publicar planes o unirte a quedadas.'}
                </Text>

                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => {
                    if (DEMO_MODE) {
                      openZaguan(ZAGUAN_AGENDA_URL);
                      return;
                    }
                    setAuthModalMode('register');
                    setShowAuthModal(true);
                  }}
                  activeOpacity={0.85}
                >
                  <Feather name={DEMO_MODE ? 'external-link' : 'user-plus'} size={16} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>
                    {DEMO_MODE ? 'VER EVENTOS EN ZAGUÁN' : 'CREAR CUENTA • INICIAR SESIÓN'}
                  </Text>
                </TouchableOpacity>
              </View>
            )
          ) : (
            /* SECCIÓN DE USUARIO REGISTRADO */
            <View>
              <View style={styles.infoBox}>
                <Feather name="mail" size={15} color={THEME.colors.primary} />
                <Text style={styles.infoBoxText} numberOfLines={1}>
                  {displayEmail}
                </Text>
              </View>

              <Text style={styles.sectionLabel}>TIPO DE PERFIL</Text>

              <View style={[styles.typeOption, styles.typeOptionActive]}>
                <Feather name="user" size={20} color={THEME.colors.primary} />
                <View style={styles.typeOptionText}>
                  <Text style={[styles.typeTitle, styles.typeTitleActive]}>
                    {profile?.userRole === 'external' ? 'Perfil de Comunidad' : 'Perfil Universitario'}
                  </Text>
                  <Text style={styles.typeSubtitle}>
                    {campus.name} • {profile?.userRole === 'external' ? 'Comunidad' : 'Estudiante'}
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: 12 }}>
                <TouchableOpacity
                  style={styles.secondaryActionBtn}
                  onPress={() => setShowChangeDuckModal(true)}
                  activeOpacity={0.7}
                >
                  <DuckAvatarImage avatar={avatar} size={24} />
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
                    {unlockedBadges.length} de {allBadges.length} sellos desbloqueados
                  </Text>
                  <View style={styles.passportTag}>
                    <Text style={styles.passportTagText}>CURSO 26/27</Text>
                  </View>
                </View>

                {/* Barra de progreso */}
                <View style={styles.passportProgressBar}>
                  <View
                    style={[
                      styles.passportProgressFill,
                      { width: `${Math.max(4, (unlockedBadges.length / allBadges.length) * 100)}%` },
                    ]}
                  />
                </View>

                {/* Fila de sellos interactivos con candados en los bloqueados */}
                <View style={styles.passportStampsMiniRow}>
                  {allBadges.map((badge) => {
                    const isUnlocked = !badge.isLocked;
                    return (
                      <View
                        key={badge.id}
                        style={[
                          styles.miniStamp,
                          isUnlocked
                            ? { backgroundColor: badge.stampColor }
                            : styles.miniStampLocked,
                        ]}
                      >
                        <Ionicons
                          name={(badge.iconName as any) || 'ribbon-outline'}
                          size={15}
                          color={isUnlocked ? '#FFFFFF' : '#64748B'}
                        />
                        {!isUnlocked && (
                          <View style={styles.miniLockOverlay}>
                            <Feather name="lock" size={8} color="#64748B" />
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>

                <Text style={styles.passportHintText}>
                  {unlockedBadges.length === 0
                    ? 'Todos los sellos están bloqueados. Asiste a planes o crea quedadas para desbloquearlos todos.'
                    : `Llevas ${unlockedBadges.length} de ${allBadges.length} sellos desbloqueados. Ve a tu pasaporte para ver cómo conseguir el resto.`}
                </Text>
              </View>

              <View style={styles.divider} />

              <TouchableOpacity
                style={[styles.outlineBtn, isLoggingOut && { opacity: 0.6 }]}
                onPress={handleLogoutUgr}
                disabled={isLoggingOut}
                activeOpacity={0.7}
              >
                {isLoggingOut ? (
                  <ActivityIndicator size="small" color={THEME.colors.error} />
                ) : (
                  <>
                    <Feather name="log-out" size={16} color={THEME.colors.error} />
                    <Text style={styles.outlineBtnText}>Cerrar Sesión</Text>
                  </>
                )}
              </TouchableOpacity>

            </View>
          )}
        </View>

        {/* Contenedor Legal y Ajustes (Estructura idéntica a Zaguán) */}
        <View style={styles.legalContainer}>
          <View style={styles.legalRow}>
            <Feather name="shield" size={18} color={THEME.colors.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.legalText}>Privacidad y anonimato</Text>
              <Text style={styles.legalSubtext}>
                Los demás usuarios solo ven tu alias y tu avatar. Tu correo electrónico nunca se comparte.
              </Text>
            </View>
          </View>

          <View style={[styles.legalRow, !isLoggedIn && { borderBottomWidth: 0 }]}>
            <Feather name="flag" size={18} color={THEME.colors.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.legalText}>Moderación comunitaria</Text>
              <Text style={styles.legalSubtext}>
                Tres denuncias de la comunidad retiran automáticamente cualquier evento inapropiado.
              </Text>
            </View>
          </View>

          {isLoggedIn && (
            <TouchableOpacity
              style={[styles.legalRow, { borderBottomWidth: 0 }]}
              onPress={handleDeleteAccount}
              activeOpacity={0.7}
              disabled={isDeletingAccount}
            >
              <Feather name="trash-2" size={18} color="#EF4444" />
              <View style={{ flex: 1 }}>
                <Text style={[styles.legalText, { color: '#EF4444' }]}>Eliminar cuenta y datos</Text>
                <Text style={styles.legalSubtext}>
                  Borra de forma permanente tu perfil, sellos, publicaciones y actividad.
                </Text>
              </View>
              {isDeletingAccount ? (
                <ActivityIndicator size="small" color="#EF4444" />
              ) : (
                <Feather name="chevron-right" size={16} color="#94A3B8" />
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Información legal propia de Patio (proyecto académico) */}
        <View style={styles.legalLinksRow}>
          <TouchableOpacity
            onPress={() => Linking.openURL(DEMO_INFO_ABSOLUTE_URL)}
            style={styles.legalLinkBtn}
            activeOpacity={0.7}
          >
            <Text style={styles.legalLinkText}>Información legal y privacidad</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.versionText}>Versión 1.0 · Prototipo</Text>

        {/* Footer Info (Idéntico a Zaguán) */}
        <View style={styles.footerInfo}>
          <Text style={styles.footerHeading}>Bienvenido a Patio</Text>
          <Text style={styles.footerText}>
            Tu espacio local y universitario de confianza en Granada. Diseñado desde y para la comunidad, Patio nace como un punto de encuentro auténtico donde compartir lo que ocurre en tu zona.{'\n\n'}
            Aquí no compites contra algoritmos opacos, filtros engañosos ni métricas de vanidad: no hay seguidores, falsas apariencias ni postureo. Solo jóvenes de Granada conectando de tú a tú.{'\n\n'}
          </Text>
        </View>
      </ScrollView>

      {/* Modal Unificado Zaguán & Patio */}
      <ZaguanUnifiedAuthModal
        visible={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        initialMode={authModalMode}
      />



      {/* Modal Cambio de Avatar (Para usuarios verificados) */}
      {showChangeDuckModal && (
        <View style={styles.changeDuckBackdrop}>
          <View style={styles.changeDuckCard}>
            <View style={styles.changeDuckHeader}>
              <Text style={styles.changeDuckTitle}>Elige tu Avatar</Text>
              <TouchableOpacity onPress={() => setShowChangeDuckModal(false)} style={styles.closeBtn}>
                <Feather name="x" size={20} color="#0F172A" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}>
              {DUCK_AVATARS.map((av) => {
                const isSelected = av.id === avatar.id;
                const isLockedExclusive = Boolean(av.isExclusive && !isPassportCompleted);

                return (
                  <TouchableOpacity
                    key={av.id}
                    style={[
                      styles.duckOption,
                      isSelected && styles.duckOptionSelected,
                      isLockedExclusive && styles.duckOptionLocked,
                    ]}
                    onPress={() => {
                      if (isLockedExclusive) {
                        return;
                      }
                      handleSelectDuck(av.id);
                    }}
                    activeOpacity={isLockedExclusive ? 0.9 : 0.7}
                  >
                    <DuckAvatarImage avatar={av} size={44} style={{ marginRight: 12 }} />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[styles.duckOptionName, isLockedExclusive && { color: '#94A3B8' }]}>
                          {av.name}
                        </Text>
                        {av.isExclusive && (
                          <View
                            style={{
                              backgroundColor: isLockedExclusive ? 'rgba(148, 163, 184, 0.15)' : '#FEF3C7',
                              paddingHorizontal: 6,
                              paddingVertical: 2,
                              borderRadius: 6,
                              borderWidth: 1,
                              borderColor: isLockedExclusive ? '#CBD5E1' : '#FCD34D',
                            }}
                          >
                            <Text
                              style={{
                                fontSize: 9.5,
                                fontWeight: '800',
                                color: isLockedExclusive ? '#64748B' : '#B45309',
                                letterSpacing: 0.3,
                              }}
                            >
                              {isLockedExclusive ? 'EXCLUSIVO' : '¡DESBLOQUEADO!'}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.duckOptionTagline, isLockedExclusive && { color: '#94A3B8' }]}>
                        {isLockedExclusive ? 'Desbloquéalo completando el pasaporte' : `"${av.tagline}"`}
                      </Text>
                    </View>
                    {isLockedExclusive ? (
                      <Ionicons name="lock-closed" size={17} color="#94A3B8" />
                    ) : isSelected ? (
                      <Feather name="check" size={18} color={THEME.colors.primary} />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      )}

      {/* Modal Confirmación Eliminación de Cuenta */}
      <ConfirmModal
        visible={showDeleteConfirmModal}
        onClose={() => setShowDeleteConfirmModal(false)}
        onConfirm={executeDeleteAccount}
        isLoading={isDeletingAccount}
        title="¿Eliminar tu cuenta?"
        description="Esta acción borrará de forma permanente tu perfil, tus sellos del pasaporte, tus publicaciones y toda tu actividad en Patio."
        warningNote="No podrás deshacer esta acción ni recuperar tus datos tras confirmar."
        badgeText="ZONA DE SEGURIDAD"
        iconName="trash-outline"
        iconColor="#DC2626"
        iconBgColor="#FEE2E2"
        confirmText="Eliminar"
        confirmColor="#DC2626"
        cancelText="Mantener"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  content: {
    padding: THEME.spacing.lg,
    paddingBottom: 130,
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
  emptyPassportBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
  },
  emptyPassportText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  passportProgressBar: {
    height: 5,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    marginBottom: 12,
    overflow: 'hidden',
  },
  passportProgressFill: {
    height: '100%',
    backgroundColor: THEME.colors.primary,
    borderRadius: 3,
  },
  miniStampLocked: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    position: 'relative',
  },
  miniLockOverlay: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 1,
    borderWidth: 1,
    borderColor: '#E2E8F0',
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
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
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
  avatarMiniBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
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
  deleteAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: THEME.radius.md,
    backgroundColor: 'transparent',
    marginTop: 8,
    gap: 6,
  },
  deleteAccountBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#EF4444',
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
    lineHeight: 19,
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
  duckOptionLocked: {
    backgroundColor: '#F8FAFC',
    opacity: 0.8,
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
  legalLinksRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    marginBottom: 8,
  },
  legalLinkBtn: {
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  legalLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.primary,
  },
  legalLinkDot: {
    fontSize: 12,
    color: '#94A3B8',
  },
});
