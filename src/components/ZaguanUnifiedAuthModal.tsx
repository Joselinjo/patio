import React, { useState } from 'react';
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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../context/ProfileContext';
import { checkZaguanAccount, linkZaguanUserToPatio } from '../services/zaguanAuthService';
import { InstallZaguanModal } from './InstallZaguanModal';

interface ZaguanUnifiedAuthModalProps {
  visible: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register';
  onSuccess?: () => void;
}

export const ZaguanUnifiedAuthModal: React.FC<ZaguanUnifiedAuthModalProps> = ({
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
    logout,
  } = useAuth();
  const { profile, saveProfile, logoutUgr } = useProfile();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingApple, setLoadingApple] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Modal para invitar a instalar Zaguán si no tiene cuenta previa
  const [showInstallZaguan, setShowInstallZaguan] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | undefined>(undefined);

  const isAnyLoading = loadingGoogle || loadingApple || loadingEmail;

  const handleLogout = async () => {
    Alert.alert(
      'Desconectar Zaguán',
      '¿Deseas desconectar tu cuenta de Zaguán de Patio?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desconectar',
          style: 'destructive',
          onPress: async () => {
            await logout();
            await logoutUgr();
            onClose();
          },
        },
      ]
    );
  };

  const handlePostAuth = async (user: any) => {
    try {
      const zaguanCheck = await checkZaguanAccount(user.uid, user.email);
      await linkZaguanUserToPatio(user, profile, zaguanCheck, saveProfile);

      if (zaguanCheck.hasZaguanAccount) {
        // El usuario ya tiene cuenta en Zaguán: se enlaza directamente
        if (Platform.OS !== 'web') {
          Alert.alert(
            '¡Cuenta de Zaguán conectada!',
            'Se ha enlazado tu cuenta oficial de Zaguán. Tus eventos planeados y aforos están ahora sincronizados en Patio.'
          );
        }
        if (onSuccess) onSuccess();
        onClose();
      } else {
        // No tiene cuenta en Zaguán: se le invita a instalar la app oficial
        setPendingEmail(user.email || undefined);
        if (onSuccess) onSuccess();
        onClose();
        // Abrimos el modal de invitación a Zaguán
        setTimeout(() => {
          setShowInstallZaguan(true);
        }, 300);
      }
    } catch (err) {
      console.warn('Error en post-auth Zaguán sync:', err);
      if (onSuccess) onSuccess();
      onClose();
    }
  };

  const handleGoogleAuth = async () => {
    setLoadingGoogle(true);
    setErrorMessage(null);
    try {
      const user = await loginWithGoogle();
      await handlePostAuth(user);
    } catch (err: any) {
      if (err.message === 'Operación cancelada' || err.code === 'auth/popup-closed-by-user') {
        return;
      }
      setErrorMessage(err.message || 'No se pudo iniciar sesión con Google.');
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleAppleAuth = async () => {
    setLoadingApple(true);
    setErrorMessage(null);
    try {
      const user = await loginWithApple();
      await handlePostAuth(user);
    } catch (err: any) {
      if (err.message === 'Operación cancelada' || err.code === 'auth/popup-closed-by-user') {
        return;
      }
      if (err.code === 'auth/operation-not-allowed') {
        setErrorMessage(
          'El acceso con Apple en web requiere Services ID. En la app de iPhone funciona nativamente. Prueba con Google o correo.'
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
      if (mode === 'login') {
        user = await loginWithEmail(cleanEmail, cleanPass);
      } else {
        user = await registerWithEmail(cleanEmail, cleanPass);
      }
      await handlePostAuth(user);
    } catch (err: any) {
      console.warn('Email auth error:', err);
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
        setErrorMessage('Correo o contraseña incorrectos.');
      } else if (err.code === 'auth/user-not-found') {
        setErrorMessage('No existe ninguna cuenta con este correo. Cambia a "Crear cuenta".');
      } else if (err.code === 'auth/email-already-in-use') {
        setErrorMessage('Este correo ya está registrado. Cambia a "Iniciar sesión".');
      } else if (err.code === 'auth/invalid-email') {
        setErrorMessage('El formato de correo no es válido.');
      } else {
        setErrorMessage(err.message || 'Error al autenticar.');
      }
    } finally {
      setLoadingEmail(false);
    }
  };

  return (
    <>
      <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.sheetContainer}>
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.brandRow}>
                <View style={styles.zaguanBadge}>
                  <Text style={styles.zaguanBadgeText}>ZAGUÁN SYNC</Text>
                </View>
                <Text style={styles.headerTitle}>Acceso Unificado</Text>
              </View>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                disabled={isAnyLoading}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color={THEME.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
              {isLoggedIn ? (
                /* ESTADO CONECTADO */
                <View style={styles.connectedBox}>
                  <View style={styles.connectedIconCircle}>
                    <Ionicons name="checkmark-circle" size={46} color="#10B981" />
                  </View>
                  <Text style={styles.connectedTitle}>¡Cuenta Conectada con Zaguán!</Text>
                  <Text style={styles.connectedEmail}>
                    {currentUser?.email || currentUser?.displayName || 'Usuario Zaguán'}
                  </Text>
                  <Text style={styles.connectedDesc}>
                    Tus eventos planeados y aforos de Zaguán están sincronizados en tiempo real con tu perfil de Patio. Tu anonimato sigue 100% protegido.
                  </Text>

                  <TouchableOpacity style={styles.disconnectBtn} onPress={handleLogout} activeOpacity={0.8}>
                    <Ionicons name="log-out-outline" size={18} color="#EF4444" />
                    <Text style={styles.disconnectBtnText}>Desvincular cuenta de Zaguán</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                /* FORMULARIO DE ACCESO UNIFICADO */
                <>
                  {/* Dual Brand Card */}
                  <View style={styles.brandBanner}>
                    <View style={styles.brandLogosRow}>
                      <View style={styles.brandIconCircle}>
                        <Text style={{ fontSize: 24 }}>🦆</Text>
                      </View>
                      <Ionicons name="link" size={18} color="#94A3B8" style={{ marginHorizontal: 8 }} />
                      <View style={[styles.brandIconCircle, { backgroundColor: '#FFF1F2' }]}>
                        <Ionicons name="business" size={20} color="#A71930" />
                      </View>
                    </View>
                    <Text style={styles.brandBannerTitle}>Patio ✕ Zaguán</Text>
                    <Text style={styles.brandBannerSub}>
                      Inicia sesión con tu cuenta de Zaguán o accede con tu método habitual para sincronizar tus planes en Granada.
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
                    🔒 Anonimato horizontal activo: tu correo y contraseña nunca se comparten con otros usuarios.
                  </Text>
                </>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal de Invitación a Instalar Zaguán si no se detectó cuenta previa */}
      <InstallZaguanModal
        visible={showInstallZaguan}
        onClose={() => setShowInstallZaguan(false)}
        userEmail={pendingEmail}
      />
    </>
  );
};

const styles = StyleSheet.create({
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
    marginBottom: 8,
  },
  brandIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBannerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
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
  connectedBox: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 12,
  },
  connectedIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  connectedTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
    textAlign: 'center',
  },
  connectedEmail: {
    fontSize: 14,
    fontWeight: '600',
    color: '#059669',
    marginBottom: 12,
  },
  connectedDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 24,
  },
  disconnectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  disconnectBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#EF4444',
  },
});
