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

interface ZaguanAuthModalProps {
  visible: boolean;
  onClose: () => void;
}

export const ZaguanAuthModal: React.FC<ZaguanAuthModalProps> = ({ visible, onClose }) => {
  const {
    currentUser,
    isLoggedIn,
    loginWithEmail,
    loginWithGoogle,
    loginWithApple,
    logout,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingApple, setLoadingApple] = useState(false);
  const [showEmailFields, setShowEmailFields] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isAnyLoading = loadingEmail || loadingGoogle || loadingApple;

  const handleGoogleLogin = async () => {
    setLoadingGoogle(true);
    setErrorMessage(null);
    try {
      await loginWithGoogle();
      Alert.alert(
        '¡Cuenta conectada!',
        'Has iniciado sesión con Google en Zaguán. Tus eventos planeados ya están sincronizados en Patio.',
        [{ text: 'Ver eventos', onPress: onClose }]
      );
    } catch (err: any) {
      console.warn('Google sign-in error:', err);
      if (err.code === 'auth/popup-closed-by-user') {
        // Usuario cerró el popup voluntariamente
        return;
      }
      setErrorMessage(err.message || 'No se pudo iniciar sesión con Google.');
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleAppleLogin = async () => {
    setLoadingApple(true);
    setErrorMessage(null);
    try {
      await loginWithApple();
      Alert.alert(
        '¡Cuenta conectada!',
        'Has iniciado sesión con Apple en Zaguán. Tus planes culturales están sincronizados.',
        [{ text: 'Ver eventos', onPress: onClose }]
      );
    } catch (err: any) {
      console.warn('Apple sign-in error:', err);
      if (err.code === 'auth/popup-closed-by-user') return;
      if (err.code === 'auth/operation-not-allowed') {
        setErrorMessage(
          'El acceso con Apple en navegador web requiere registrar un "Services ID" de Apple Developer en Firebase Console. En la app nativa de iOS (iPhone) funciona directamente. Para probar ahora en web, inicia sesión con Google o correo.'
        );
      } else {
        setErrorMessage(err.message || 'No se pudo iniciar sesión con Apple.');
      }
    } finally {
      setLoadingApple(false);
    }
  };

  const handleEmailLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setErrorMessage('Introduce tu correo y contraseña de Zaguán.');
      return;
    }

    setLoadingEmail(true);
    setErrorMessage(null);

    try {
      await loginWithEmail(email, password);
      Alert.alert(
        '¡Cuenta conectada!',
        'Tus eventos guardados en Zaguán se sincronizarán en la pestaña Conexiones manteniendo tu anonimato.',
        [{ text: 'Entendido', onPress: onClose }]
      );
    } catch (err: any) {
      console.warn('Auth error:', err);
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
        setErrorMessage('Correo o contraseña incorrectos.');
      } else if (err.code === 'auth/user-not-found') {
        setErrorMessage('No existe ninguna cuenta de Zaguán con este correo.');
      } else if (err.code === 'auth/invalid-email') {
        setErrorMessage('Formato de correo electrónico inválido.');
      } else {
        setErrorMessage(err.message || 'Error al iniciar sesión en Zaguán.');
      }
    } finally {
      setLoadingEmail(false);
    }
  };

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
            onClose();
          },
        },
      ]
    );
  };

  return (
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
                <Text style={styles.zaguanBadgeText}>ZAGUÁN</Text>
              </View>
              <Text style={styles.title}>Enlace de Cuenta</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} disabled={isAnyLoading}>
              <Ionicons name="close" size={22} color={THEME.colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {isLoggedIn ? (
              // Connected State
              <View style={styles.connectedBox}>
                <View style={styles.connectedIcon}>
                  <Ionicons name="checkmark-circle" size={48} color="#10B981" />
                </View>
                <Text style={styles.connectedTitle}>¡Cuenta de Zaguán Conectada!</Text>
                <Text style={styles.connectedEmail}>{currentUser?.email || currentUser?.displayName || 'Usuario Zaguán'}</Text>
                <Text style={styles.connectedDesc}>
                  Tus eventos marcados en Zaguán están sincronizados en tiempo real. En Patio sigues siendo 100% anónimo para el resto de estudiantes de tu facultad.
                </Text>

                <TouchableOpacity style={styles.disconnectBtn} onPress={handleLogout}>
                  <Ionicons name="log-out-outline" size={18} color="#EF4444" />
                  <Text style={styles.disconnectBtnText}>Cerrar sesión de Zaguán</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.primaryActionBtn} onPress={onClose}>
                  <Text style={styles.primaryActionBtnText}>Listo, ver mis eventos</Text>
                </TouchableOpacity>
              </View>
            ) : (
              // Login Options
              <>
                <Text style={styles.subtitle}>
                  Accede con tu cuenta habitual de Zaguán (Google, Apple o correo) para sincronizar tus planes confirmados en tu ciudad.
                </Text>

                <View style={styles.privacyNote}>
                  <Ionicons name="shield-checkmark" size={16} color="#059669" />
                  <Text style={styles.privacyNoteText}>
                    Privacidad garantizada: tus compañeros de campus solo verán tu pato y tu facultad, nunca tu correo o nombre real.
                  </Text>
                </View>

                {errorMessage && (
                  <View style={styles.errorBanner}>
                    <Ionicons name="alert-circle" size={16} color="#DC2626" />
                    <Text style={styles.errorText}>{errorMessage}</Text>
                  </View>
                )}

                {/* Social Login Buttons: Google & Apple */}
                <View style={styles.socialButtonsGroup}>
                  {/* Google */}
                  <TouchableOpacity
                    style={styles.googleBtn}
                    onPress={handleGoogleLogin}
                    disabled={isAnyLoading}
                    activeOpacity={0.8}
                  >
                    {loadingGoogle ? (
                      <ActivityIndicator size="small" color="#4285F4" />
                    ) : (
                      <>
                        <Ionicons name="logo-google" size={19} color="#4285F4" />
                        <Text style={styles.googleBtnText}>Continuar con Google</Text>
                      </>
                    )}
                  </TouchableOpacity>

                  {/* Apple */}
                  <TouchableOpacity
                    style={styles.appleBtn}
                    onPress={handleAppleLogin}
                    disabled={isAnyLoading}
                    activeOpacity={0.8}
                  >
                    {loadingApple ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="logo-apple" size={20} color="#FFFFFF" />
                        <Text style={styles.appleBtnText}>Continuar con Apple</Text>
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

                {!showEmailFields ? (
                  <TouchableOpacity
                    style={styles.toggleEmailBtn}
                    onPress={() => setShowEmailFields(true)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="mail-outline" size={17} color={THEME.colors.primary} />
                    <Text style={styles.toggleEmailBtnText}>Usar correo electrónico</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.emailFormContainer}>
                    <View style={styles.formGroup}>
                      <Text style={styles.label}>Correo de tu cuenta Zaguán</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="tu_correo@ejemplo.com"
                        placeholderTextColor="#94A3B8"
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        keyboardType="email-address"
                      />
                    </View>

                    <View style={styles.formGroup}>
                      <Text style={styles.label}>Contraseña</Text>
                      <TextInput
                        style={styles.input}
                        placeholder="Tu contraseña"
                        placeholderTextColor="#94A3B8"
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry
                      />
                    </View>

                    <TouchableOpacity
                      style={[styles.primaryActionBtn, loadingEmail && styles.btnDisabled]}
                      onPress={handleEmailLogin}
                      disabled={isAnyLoading}
                      activeOpacity={0.8}
                    >
                      {loadingEmail ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Ionicons name="link-outline" size={18} color="#FFFFFF" />
                          <Text style={styles.primaryActionBtnText}>Iniciar sesión con correo</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 20,
    paddingHorizontal: 24,
    paddingBottom: 36,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  zaguanBadge: {
    backgroundColor: '#A71930',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  zaguanBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  closeBtn: {
    padding: 6,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
  },
  body: {
    paddingBottom: 16,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 20,
    marginBottom: 16,
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    padding: 12,
    borderRadius: 12,
    marginBottom: 20,
    gap: 10,
  },
  privacyNoteText: {
    fontSize: 12,
    color: '#065F46',
    flex: 1,
    lineHeight: 17,
    fontWeight: '500',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    fontSize: 13,
    color: '#DC2626',
    flex: 1,
    fontWeight: '500',
  },
  socialButtonsGroup: {
    gap: 12,
    marginBottom: 18,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 10,
    ...THEME.shadows.soft,
  },
  googleBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
  },
  appleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
    paddingVertical: 14,
    borderRadius: 14,
    gap: 10,
    ...THEME.shadows.soft,
  },
  appleBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  toggleEmailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 12,
    gap: 8,
  },
  toggleEmailBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  emailFormContainer: {
    marginTop: 4,
  },
  formGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 15,
    color: '#0F172A',
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#A71930', // Zaguan Granada Red
    borderRadius: 14,
    paddingVertical: 15,
    marginTop: 6,
    gap: 8,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  primaryActionBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  connectedBox: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  connectedIcon: {
    marginBottom: 12,
  },
  connectedTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  connectedEmail: {
    fontSize: 15,
    fontWeight: '700',
    color: '#A71930',
    marginBottom: 12,
  },
  connectedDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 24,
    paddingHorizontal: 10,
  },
  disconnectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
    gap: 6,
    marginBottom: 16,
  },
  disconnectBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#EF4444',
  },
});
