import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { deleteUser } from 'firebase/auth';
import { THEME } from '../theme/theme';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../context/ProfileContext';
import { checkZaguanAccount, linkZaguanUserToPatio } from '../services/zaguanAuthService';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { doc, getDoc } from 'firebase/firestore';
import { auth, firestore } from '../config/firebaseSetup';
import { DEMO_MODE, DEMO_INFO_URL } from '../config/demo';
import { openZaguan, ZAGUAN_AGENDA_URL } from '../config/zaguanLinks';

interface ZaguanUnifiedAuthModalProps {
  visible: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register';
  onSuccess?: () => void;
}

/**
 * Punto de entrada del acceso. En modo demo (proyecto académico congelado)
 * no se permite iniciar sesión ni registrarse: se muestra un aviso.
 */
export const ZaguanUnifiedAuthModal: React.FC<ZaguanUnifiedAuthModalProps> = (props) => {
  if (DEMO_MODE) {
    return <DemoClosedModal visible={props.visible} onClose={props.onClose} />;
  }
  return <UnifiedAuthModal {...props} />;
};

const DemoClosedModal: React.FC<{ visible: boolean; onClose: () => void }> = ({
  visible,
  onClose,
}) => {
  if (!visible) return null;

  const openInfo = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(DEMO_INFO_URL, '_blank');
    }
  };

  return (
    <Modal visible={true} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheetContainer}>
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <Text style={styles.headerTitle}>Prototipo</Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={22} color={THEME.colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <View style={styles.body}>
            <Text style={styles.demoTitle}>Esto es un prototipo de Patio</Text>
            <Text style={styles.demoText}>
              Este prototipo es de solo lectura. El registro y el inicio de sesión están
              cerrados, y no se guardan datos de nadie. Puedes explorar los planes, los filtros
              por campus y el resto de la interfaz libremente. No es un producto de Zaguán: solo
              reutiliza por debajo su agenda de eventos.
            </Text>
            {Platform.OS === 'web' && (
              <TouchableOpacity onPress={openInfo} activeOpacity={0.8}>
                <Text style={styles.demoLink}>Más información sobre el proyecto</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.demoButton}
              onPress={() => {
                openZaguan(ZAGUAN_AGENDA_URL);
                onClose();
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.demoButtonText}>Ver eventos en Zaguán</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.demoSecondaryButton} onPress={onClose} activeOpacity={0.7}>
              <Text style={styles.demoSecondaryButtonText}>Seguir viendo la demo</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const UnifiedAuthModal: React.FC<ZaguanUnifiedAuthModalProps> = ({
  visible,
  onClose,
  initialMode = 'login',
  onSuccess,
}) => {
  const {
    currentUser,
    isLoggedIn,
    loginWithGoogle,
    loginWithApple,
    loginWithEmail,
    registerWithEmail,
  } = useAuth();
  const { profile, saveProfile, logoutUgr } = useProfile();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingApple, setLoadingApple] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Flujo de Onboarding para nuevos registros (Elegir Nickname, Pato, Facultad...)
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [pendingZaguanCheck, setPendingZaguanCheck] = useState<any>(null);

  const [pendingEmail, setPendingEmail] = useState<string | undefined>(undefined);

  const isAnyLoading = loadingGoogle || loadingApple || loadingEmail;
  const isNewlyRegisteredRef = useRef(false);

  const prevVisibleRef = useRef(visible);
  // Sincronizar estados al abrir o cerrar el modal
  useEffect(() => {
    if (visible && !prevVisibleRef.current) {
      setMode(initialMode);
      setErrorMessage(null);
      setShowOnboarding(false);
    } else if (!visible) {
      setShowOnboarding(false);
      setErrorMessage(null);
      isNewlyRegisteredRef.current = false;
    }
    prevVisibleRef.current = visible;
  }, [visible, initialMode]);

  const handlePostAuth = async (user: any, isNewRegistration: boolean = false) => {
    try {
      const zaguanCheck = await checkZaguanAccount(user.uid, user.email);

      // Comprobar si ya existe un perfil completado previamente en Firestore
      let existingPatioProfile: any = null;
      try {
        const docRef = doc(firestore, 'patioProfiles', user.uid);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          existingPatioProfile = snap.data();
        } else if (user.email) {
          const emailSnap = await getDoc(doc(firestore, 'patioProfiles', user.email.toLowerCase().trim()));
          if (emailSnap.exists()) {
            existingPatioProfile = emailSnap.data();
          }
        }
      } catch (e) {
        console.warn('Error comprobando patioProfiles:', e);
      }

      const hasCompletedProfile = Boolean(
        (existingPatioProfile?.onboardingCompleted &&
          existingPatioProfile?.alias &&
          existingPatioProfile.alias !== 'Invitado') ||
        (profile?.uid === user.uid &&
          profile?.onboardingCompleted &&
          profile?.alias &&
          profile.alias !== 'Invitado')
      );

      // Solo si es un registro explícito de nueva cuenta Y aún no tiene perfil completado en Patio,
      // mostramos Onboarding para que elija su apodo (nickname) y pato (avatar).
      // Al iniciar sesión (login), si ya existe perfil entramos directamente.
      if (isNewRegistration && !hasCompletedProfile) {
        setPendingZaguanCheck(zaguanCheck);
        setPendingEmail(user.email || undefined);
        setShowOnboarding(true);
        return;
      }

      // En inicio de sesión o cuenta ya existente, restauramos y entramos directamente
      await linkZaguanUserToPatio(user, existingPatioProfile, zaguanCheck, saveProfile);

      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.warn('Error en post-auth sync:', err);
      if (onSuccess) onSuccess();
      onClose();
    }
  };

  const handleCancelAndClose = async () => {
    // 1. Cerrar inmediatamente en el componente padre para desmontar el modal sin demoras
    onClose();
    setShowOnboarding(false);
    setErrorMessage(null);

    // 2. Si no había completado el onboarding, limpiar sesión y eliminar la cuenta si acababa de registrarse
    const isCompleted = Boolean(
      profile?.onboardingCompleted &&
      profile?.alias &&
      profile.alias !== 'Invitado'
    );
    if (!isCompleted) {
      if (isNewlyRegisteredRef.current && auth.currentUser) {
        try {
          await deleteUser(auth.currentUser);
        } catch (err) {
          console.warn('Could not delete incomplete newly-registered user:', err);
          await auth.signOut().catch((signOutErr) => {
            console.warn('Could not sign out after failed user deletion:', signOutErr);
          });
        }
      } else {
        await auth.signOut().catch((err) => {
          console.warn('Could not sign out while cancelling auth modal:', err);
        });
      }
      logoutUgr().catch((err) => {
        console.warn('Could not reset local profile on auth modal cancel:', err);
      });
    }
    isNewlyRegisteredRef.current = false;
  };

  const handleOnboardingComplete = () => {
    isNewlyRegisteredRef.current = false;
    setShowOnboarding(false);
    if (onSuccess) onSuccess();
    onClose();
  };

  const handleGoogleAuth = async () => {
    setLoadingGoogle(true);
    setErrorMessage(null);
    try {
      const user = await loginWithGoogle();
      isNewlyRegisteredRef.current = mode === 'register';
      await handlePostAuth(user, mode === 'register');
    } catch (err: any) {
      if (err.message === 'Operación cancelada' || err.code === 'auth/popup-closed-by-user') {
        return;
      }
      if (err.code === 'auth/unauthorized-domain') {
        setErrorMessage(
          'El dominio zaguanpatio.com debe añadirse a los "Dominios autorizados" en Firebase Console (Authentication > Configuración).'
        );
      } else if (err.code === 'auth/popup-blocked') {
        setErrorMessage(
          'El navegador bloqueó la ventana emergente de Google. Por favor, permite las ventanas emergentes en zaguanpatio.com.'
        );
      } else if (err.code === 'auth/operation-not-allowed') {
        setErrorMessage(
          'El inicio de sesión con Google no está habilitado en Firebase Console.'
        );
      } else {
        setErrorMessage(err.message || 'No se pudo iniciar sesión con Google.');
      }
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleAppleAuth = async () => {
    setLoadingApple(true);
    setErrorMessage(null);
    try {
      const user = await loginWithApple();
      isNewlyRegisteredRef.current = mode === 'register';
      await handlePostAuth(user, mode === 'register');
    } catch (err: any) {
      if (err.message === 'Operación cancelada' || err.code === 'auth/popup-closed-by-user') {
        return;
      }
      if (err.code === 'auth/unauthorized-domain') {
        setErrorMessage(
          'El dominio zaguanpatio.com debe añadirse a los "Dominios autorizados" en Firebase Console (Authentication > Configuración).'
        );
      } else if (err.code === 'auth/popup-blocked') {
        setErrorMessage(
          'El navegador bloqueó la ventana emergente de Apple. Por favor, permite las ventanas emergentes en zaguanpatio.com.'
        );
      } else if (err.code === 'auth/operation-not-allowed') {
        setErrorMessage(
          'El acceso con Apple en web requiere Services ID configurado en Firebase Console y Apple Developer. Prueba con Google o correo.'
        );
      } else {
        setErrorMessage(err.message || 'No se pudo iniciar sesión con Apple.');
      }
    } finally {
      setLoadingApple(false);
    }
  };

  const handleEmailAuth = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();

    if (!cleanEmail) {
      setErrorMessage('Introduce tu correo electrónico.');
      return;
    }
    if (!cleanPass || cleanPass.length < 6) {
      setErrorMessage('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoadingEmail(true);
    setErrorMessage(null);

    try {
      let user;
      let isNew = false;
      if (mode === 'login') {
        user = await loginWithEmail(cleanEmail, cleanPass);
      } else {
        user = await registerWithEmail(cleanEmail, cleanPass);
        isNew = true;
      }
      isNewlyRegisteredRef.current = isNew;
      await handlePostAuth(user, isNew);
    } catch (err: any) {
      console.warn('Email auth error:', err);
      if (err.code === 'auth/email-already-in-use') {
        // Si el correo ya existía, iniciamos sesión automáticamente para acceder sin bloquear al usuario
        try {
          const loggedUser = await loginWithEmail(cleanEmail, cleanPass);
          isNewlyRegisteredRef.current = false;
          await handlePostAuth(loggedUser, false);
          return;
        } catch (loginErr) {
          console.warn('Auto-login after register collision failed:', loginErr);
          setErrorMessage('Este correo ya está registrado con otra contraseña. Cambia a "Iniciar sesión".');
        }
      } else if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
        setErrorMessage('Correo o contraseña incorrectos.');
      } else if (err.code === 'auth/user-not-found') {
        setErrorMessage('No existe ninguna cuenta con este correo. Cambia a "Crear cuenta".');
      } else if (err.code === 'auth/invalid-email') {
        setErrorMessage('El formato de correo no es válido.');
      } else {
        setErrorMessage(err.message || 'Error al autenticar.');
      }
    } finally {
      setLoadingEmail(false);
    }
  };

  if (!visible) {
    return null;
  }

  if (showOnboarding) {
    return (
      <Modal visible={true} animationType="slide" onRequestClose={handleCancelAndClose}>
        <OnboardingScreen
          onComplete={handleOnboardingComplete}
          onClose={handleCancelAndClose}
        />
      </Modal>
    );
  }

  return (
    <Modal visible={true} animationType="slide" transparent onRequestClose={handleCancelAndClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <Text style={styles.headerTitle}>Acceso Unificado</Text>
            </View>
            <TouchableOpacity
              onPress={handleCancelAndClose}
              style={styles.closeBtn}
              disabled={isAnyLoading}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={22} color={THEME.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {/* Dual Brand Banner: Zaguán primero, luego Patio */}
            <View style={styles.brandBanner}>
              <View style={styles.brandLogosRow}>
                <Image
                  source={require('../../assets/zaguan-icon.png')}
                  style={styles.brandAppLogo}
                  resizeMode="cover"
                />
                <View style={styles.logoConnector}>
                  <Ionicons name="link" size={16} color="#64748B" />
                </View>
                <Image
                  source={require('../../assets/icon.png')}
                  style={styles.brandAppLogo}
                  resizeMode="cover"
                />
              </View>
              <Text style={styles.brandBannerSub}>
                Inicia sesión con Google, Apple o Correo. Tu cuenta se crea y gestiona en la base de datos de Zaguán, unificando tus eventos y planes en ambas aplicaciones.
              </Text>
            </View>

            {/* Mode Tabs: Iniciar Sesión / Crear Cuenta */}
            <View style={styles.modeTabs}>
              <TouchableOpacity
                style={[styles.modeTab, mode === 'login' && styles.modeTabActive]}
                onPress={() => {
                  setMode('login');
                  setErrorMessage(null);
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.modeTabText, mode === 'login' && styles.modeTabTextActive]}>
                  Iniciar Sesión
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modeTab, mode === 'register' && styles.modeTabActive]}
                onPress={() => {
                  setMode('register');
                  setErrorMessage(null);
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.modeTabText, mode === 'register' && styles.modeTabTextActive]}>
                  Crear Cuenta
                </Text>
              </TouchableOpacity>
            </View>

            {/* Error Box */}
            {errorMessage && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color="#DC2626" />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            )}

            {/* Social Login Buttons */}
            <View style={styles.socialButtonsCol}>
              <TouchableOpacity
                style={[styles.socialBtn, styles.googleBtn, isAnyLoading && styles.btnDisabled]}
                onPress={handleGoogleAuth}
                disabled={isAnyLoading}
                activeOpacity={0.85}
              >
                {loadingGoogle ? (
                  <ActivityIndicator size="small" color="#0F172A" />
                ) : (
                  <>
                    <Ionicons name="logo-google" size={19} color="#EA4335" />
                    <Text style={styles.googleBtnText}>
                      {mode === 'login' ? 'Continuar con Google' : 'Registrarse con Google'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.socialBtn, styles.appleBtn, isAnyLoading && styles.btnDisabled]}
                onPress={handleAppleAuth}
                disabled={isAnyLoading}
                activeOpacity={0.85}
              >
                {loadingApple ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="logo-apple" size={20} color="#FFFFFF" />
                    <Text style={styles.appleBtnText}>
                      {mode === 'login' ? 'Continuar con Apple' : 'Registrarse con Apple'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Divider */}
            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>o con correo y contraseña</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Email & Password Form */}
            <View style={styles.formContainer}>
              <Text style={styles.inputLabel}>CORREO ELECTRÓNICO</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="mail-outline" size={18} color="#94A3B8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.textInput}
                  placeholder="tu_email@ejemplo.com"
                  placeholderTextColor="#94A3B8"
                  value={email}
                  onChangeText={(t) => {
                    setEmail(t);
                    setErrorMessage(null);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  editable={!isAnyLoading}
                />
              </View>

              <Text style={[styles.inputLabel, { marginTop: 14 }]}>CONTRASEÑA</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="lock-closed-outline" size={18} color="#94A3B8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.textInput}
                  placeholder="Mínimo 6 caracteres"
                  placeholderTextColor="#94A3B8"
                  value={password}
                  onChangeText={(t) => {
                    setPassword(t);
                    setErrorMessage(null);
                  }}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isAnyLoading}
                />
              </View>

              <TouchableOpacity
                style={[styles.submitBtn, isAnyLoading && styles.btnDisabled]}
                onPress={handleEmailAuth}
                disabled={isAnyLoading}
                activeOpacity={0.85}
              >
                {loadingEmail ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.submitBtnText}>
                      {mode === 'login' ? 'ENTRAR A PATIO' : 'CREAR CUENTA Y ENTRAR'}
                    </Text>
                    <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>
            </View>

            <Text style={styles.footerNote}>
              Tu cuenta se crea en la base de datos de Zaguán. Tus datos nunca se comparten con otros usuarios.
            </Text>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  demoTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: THEME.colors.text,
    marginBottom: 10,
  },
  demoText: {
    fontSize: 15,
    lineHeight: 22,
    color: THEME.colors.textSecondary,
    marginBottom: 14,
  },
  demoLink: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.colors.primary,
    marginBottom: 20,
  },
  demoButton: {
    backgroundColor: THEME.colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  demoButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  demoSecondaryButton: {
    marginTop: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  demoSecondaryButtonText: {
    color: THEME.colors.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    maxWidth: 520,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    paddingHorizontal: 22,
    maxHeight: '92%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  zaguanBadge: {
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  zaguanBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#A71930',
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingBottom: 16,
  },
  brandBanner: {
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  brandLogosRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    gap: 12,
  },
  brandAppLogo: {
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  logoConnector: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBannerSub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 3,
    marginBottom: 16,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 10,
  },
  modeTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  modeTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  modeTabTextActive: {
    color: '#0F172A',
    fontWeight: '700',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
    gap: 8,
  },
  errorText: {
    fontSize: 13,
    color: '#DC2626',
    flex: 1,
  },
  socialButtonsCol: {
    gap: 10,
    marginBottom: 14,
  },
  socialBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 14,
    gap: 10,
    borderWidth: 1,
  },
  googleBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
  },
  googleBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  appleBtn: {
    backgroundColor: '#000000',
    borderColor: '#000000',
  },
  appleBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    fontSize: 12,
    color: '#94A3B8',
    marginHorizontal: 10,
  },
  formContainer: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 48,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
  },
  submitBtn: {
    backgroundColor: '#A71930', // Zaguan Red
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
    marginTop: 18,
    shadowColor: '#A71930',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  footerNote: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 16,
    paddingHorizontal: 12,
  },
});
