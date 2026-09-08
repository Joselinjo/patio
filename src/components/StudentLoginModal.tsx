import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import {
  sendUgrVerificationCode,
  verifyUgrCode,
  isValidUgrEmail,
  getPatioStudentProfile,
} from '../services/ugrAuthService';

interface StudentLoginModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  onOpenRegister?: (prefilledEmail?: string) => void;
}

export const StudentLoginModal: React.FC<StudentLoginModalProps> = ({
  visible,
  onClose,
  onSuccess,
  onOpenRegister,
}) => {
  const { saveProfile } = useProfile();

  // Steps: 1 = Email input, 2 = 6-digit Code input
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resetState = () => {
    setStep(1);
    setEmail('');
    setCode('');
    setDevCode(null);
    setLoading(false);
    setErrorMessage(null);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleSendCode = async () => {
    setErrorMessage(null);
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      setErrorMessage('Introduce tu correo institucional universitario.');
      return;
    }

    if (!isValidUgrEmail(cleanEmail)) {
      setErrorMessage('Introduce una dirección institucional universitaria válida (.es o .edu).');
      return;
    }

    setLoading(true);
    try {
      const res = await sendUgrVerificationCode(cleanEmail);
      if (res.devCode) {
        setDevCode(res.devCode);
      }
      setStep(2);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al enviar código de verificación.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndLogin = async () => {
    setErrorMessage(null);
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.trim();

    if (cleanCode.length !== 6) {
      setErrorMessage('El código debe tener exactamente 6 dígitos.');
      return;
    }

    setLoading(true);
    try {
      const res = await verifyUgrCode(cleanEmail, cleanCode, devCode || undefined);
      if (!res.success) {
        setErrorMessage(res.error || 'Código incorrecto. Comprueba tu buzón.');
        setLoading(false);
        return;
      }

      // Código verificado. Ahora buscamos el perfil del estudiante en Firestore
      const studentProfile = await getPatioStudentProfile(cleanEmail);

      if (studentProfile && studentProfile.alias) {
        // Perfil encontrado: restauramos la sesión
        await saveProfile({
          ...studentProfile,
          isUgrVerified: true,
          ugrEmail: cleanEmail,
          ugrVerifiedAt: studentProfile.ugrVerifiedAt || new Date().toISOString(),
          onboardingCompleted: true,
        });

        handleClose();
        if (onSuccess) onSuccess();

        if (Platform.OS !== 'web') {
          Alert.alert(
            '🦆 ¡Sesión iniciada!',
            `¡Bienvenido de nuevo, @${studentProfile.alias}! Has recuperado tu perfil y permisos.`
          );
        }
      } else {
        // No se encontró perfil previo: lo guiamos al registro con el correo ya verificado
        handleClose();
        if (Platform.OS !== 'web') {
          Alert.alert(
            'Cuenta no encontrada',
            'Tu correo está verificado pero aún no tienes un pato configurado. Vamos a crear tu credencial.'
          );
        }
        if (onOpenRegister) {
          onOpenRegister(cleanEmail);
        }
      }
    } catch (err: any) {
      console.error('Error al iniciar sesión:', err);
      setErrorMessage(err.message || 'Error al verificar e iniciar sesión.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={handleClose}
    >
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardContainer}
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={handleClose}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Ionicons name="close" size={24} color={THEME.colors.text} />
            </TouchableOpacity>

            <View style={styles.headerCenter}>
              <Text style={styles.headerTitle}>Iniciar Sesión</Text>
            </View>

            <View style={{ width: 40 }} />
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.contentCard}>
              {/* Badge Icon */}
              <View style={styles.iconCircle}>
                <Text style={styles.iconEmoji}>🦆</Text>
              </View>

              <Text style={styles.title}>
                {step === 1 ? '¡Hola de nuevo!' : 'Introduce tu código'}
              </Text>

              <Text style={styles.subtitle}>
                {step === 1
                  ? 'Accede con tu correo institucional universitario para recuperar tu pato, ráfagas y mensajes.'
                  : `Hemos enviado un código de acceso a ${email.trim().toLowerCase()}`}
              </Text>

              {/* Mensaje de Error */}
              {errorMessage && (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={18} color="#DC2626" />
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              )}

              {step === 1 ? (
                /* PASO 1: CORREO INSTITUCIONAL */
                <View style={styles.formSection}>
                  <Text style={styles.inputLabel}>CORREO INSTITUCIONAL UNIVERSITARIO</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="mail-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="tunombre@correo.ugr.es"
                      placeholderTextColor="#94A3B8"
                      value={email}
                      onChangeText={(t) => {
                        setEmail(t);
                        setErrorMessage(null);
                      }}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="email-address"
                      editable={!loading}
                    />
                  </View>

                  <Text style={styles.helperText}>
                    Válido para estudiantes con dominios universitarios oficiales (.es / .edu).
                  </Text>

                  <TouchableOpacity
                    style={[styles.primaryBtn, loading && styles.btnDisabled]}
                    onPress={handleSendCode}
                    disabled={loading}
                    activeOpacity={0.85}
                  >
                    {loading ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <>
                        <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                        <Text style={styles.primaryBtnText}>ENVIAR CÓDIGO DE ACCESO</Text>
                      </>
                    )}
                  </TouchableOpacity>

                  {/* Switch to Register */}
                  <View style={styles.footerSwitchWrap}>
                    <Text style={styles.footerSwitchText}>¿Aún no tienes cuenta de estudiante?</Text>
                    <TouchableOpacity
                      onPress={() => {
                        handleClose();
                        if (onOpenRegister) onOpenRegister();
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.footerSwitchLink}>Regístrate y crea tu pato</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                /* PASO 2: CÓDIGO OTP */
                <View style={styles.formSection}>
                  {/* Dev Code Banner (autofill instantáneo) */}
                  {devCode && (
                    <TouchableOpacity
                      style={styles.devCodeBanner}
                      onPress={() => {
                        setCode(devCode);
                        setErrorMessage(null);
                      }}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="flash" size={16} color="#B45309" />
                      <Text style={styles.devCodeBannerText}>
                        Código de acceso rápido: <Text style={styles.devCodeBold}>{devCode}</Text> (Toca aquí para rellenar)
                      </Text>
                    </TouchableOpacity>
                  )}

                  <Text style={styles.inputLabel}>CÓDIGO DE 6 DÍGITOS</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="key-outline" size={20} color="#94A3B8" style={styles.inputIcon} />
                    <TextInput
                      style={[styles.input, styles.codeInput]}
                      placeholder="123456"
                      placeholderTextColor="#94A3B8"
                      value={code}
                      onChangeText={(t) => {
                        setCode(t);
                        setErrorMessage(null);
                      }}
                      keyboardType="number-pad"
                      maxLength={6}
                      autoFocus
                      editable={!loading}
                    />
                  </View>

                  <TouchableOpacity
                    style={[styles.primaryBtn, loading && styles.btnDisabled]}
                    onPress={handleVerifyAndLogin}
                    disabled={loading}
                    activeOpacity={0.85}
                  >
                    {loading ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <>
                        <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                        <Text style={styles.primaryBtnText}>VERIFICAR E INICIAR SESIÓN</Text>
                      </>
                    )}
                  </TouchableOpacity>

                  <View style={styles.step2Actions}>
                    <TouchableOpacity
                      style={styles.textBtn}
                      onPress={handleSendCode}
                      disabled={loading}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.textBtnLabel}>Reenviar código</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.textBtn}
                      onPress={() => setStep(1)}
                      disabled={loading}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.textBtnLabel}>Cambiar de correo</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  keyboardContainer: {
    flex: 1,
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentCard: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 28,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 3,
    alignItems: 'center',
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: '#FDE68A',
  },
  iconEmoji: {
    fontSize: 36,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  errorBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: '#DC2626',
    fontWeight: '500',
  },
  formSection: {
    width: '100%',
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 8,
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A',
    paddingVertical: 0,
  },
  codeInput: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 6,
    textAlign: 'center',
  },
  helperText: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 20,
    lineHeight: 16,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.primary,
    height: 52,
    borderRadius: 14,
    gap: 8,
    shadowColor: THEME.colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  footerSwitchWrap: {
    marginTop: 24,
    alignItems: 'center',
    gap: 6,
  },
  footerSwitchText: {
    fontSize: 13,
    color: '#64748B',
  },
  footerSwitchLink: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  devCodeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    gap: 8,
  },
  devCodeBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#92400E',
    fontWeight: '600',
  },
  devCodeBold: {
    fontWeight: '800',
    color: '#78350F',
  },
  step2Actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    paddingHorizontal: 8,
  },
  textBtn: {
    paddingVertical: 8,
  },
  textBtnLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
});
