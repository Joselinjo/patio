import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Dimensions,
  Image,
  Modal,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { CAMPUSES } from '../constants/campuses';
import { DUCK_AVATARS, generateRandomAlias } from '../constants/avatars';
import { DuckAvatarImage } from './DuckAvatarImage';
import { CampusId } from '../types';
import { useProfile } from '../context/ProfileContext';
import {
  sendUgrVerificationCode,
  verifyUgrCode,
  isValidUgrEmail,
  savePatioStudentProfile,
} from '../services/ugrAuthService';

const { width } = Dimensions.get('window');

interface StudentRegistrationModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  reason?: 'publish' | 'vote' | 'chat' | 'profile' | 'feed';
  onOpenLogin?: () => void;
  initialEmail?: string;
}

export const StudentRegistrationModal: React.FC<StudentRegistrationModalProps> = ({
  visible,
  onClose,
  onSuccess,
  reason = 'feed',
  onOpenLogin,
  initialEmail,
}) => {
  const { saveProfile } = useProfile();

  // Wizard steps:
  // 1: Alias, 2: Campus & Facultad, 3: Avatar Pato, 4: Verificación Correo UGR, 5: Carnet Final
  const [step, setStep] = useState(1);

  // Step 1: Alias
  const [alias, setAlias] = useState(generateRandomAlias());

  // Step 2: Campus & Faculty
  const [selectedCampus, setSelectedCampus] = useState<CampusId>('fuentenueva');
  const [selectedFaculty, setSelectedFaculty] = useState(CAMPUSES[0].faculties?.[0] || 'Campus General');

  // Step 3: Avatar
  const [selectedAvatarId, setSelectedAvatarId] = useState(DUCK_AVATARS[0].id);

  // Step 4: UGR Email & Code
  const [ugrEmail, setUgrEmail] = useState('');
  const [ugrCode, setUgrCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [isCodeSent, setIsCodeSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const currentCampus = CAMPUSES.find((c) => c.id === selectedCampus) || CAMPUSES[0];
  const currentAvatar = DUCK_AVATARS.find((a) => a.id === selectedAvatarId) || DUCK_AVATARS[0];

  React.useEffect(() => {
    if (initialEmail) {
      setUgrEmail(initialEmail);
    }
  }, [initialEmail]);

  const resetAll = () => {
    setStep(1);
    setAlias(generateRandomAlias());
    setSelectedCampus('fuentenueva');
    setSelectedFaculty(CAMPUSES[0].faculties?.[0] || 'Campus General');
    setSelectedAvatarId(DUCK_AVATARS[0].id);
    setUgrEmail(initialEmail || '');
    setUgrCode('');
    setDevCode(null);
    setIsCodeSent(false);
    setLoading(false);
    setErrorMessage(null);
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const handleNextStep = () => {
    setErrorMessage(null);
    if (step === 1) {
      if (!alias.trim()) {
        setErrorMessage('Elige un alias anónimo para continuar.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    } else if (step === 3) {
      setStep(4);
    }
  };

  const handleBackStep = () => {
    setErrorMessage(null);
    if (step > 1) {
      setStep(step - 1);
    }
  };

  // Step 4: Send OTP code
  const handleSendUgrCode = async () => {
    setErrorMessage(null);
    const cleanEmail = ugrEmail.trim().toLowerCase();

    if (!cleanEmail) {
      setErrorMessage('Por favor, escribe tu correo electrónico.');
      return;
    }

    if (!isValidUgrEmail(cleanEmail)) {
      setErrorMessage('Introduce un correo electrónico válido (ej: nombre@gmail.com).');
      return;
    }

    setLoading(true);
    try {
      const res = await sendUgrVerificationCode(cleanEmail);
      if (res.devCode) {
        setDevCode(res.devCode);
      }
      setIsCodeSent(true);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al enviar código de verificación.');
    } finally {
      setLoading(false);
    }
  };

  // Step 4: Verify OTP code
  const handleVerifyUgrCode = async () => {
    setErrorMessage(null);
    const cleanCode = ugrCode.trim();

    if (cleanCode.length !== 6) {
      setErrorMessage('El código debe tener exactamente 6 dígitos.');
      return;
    }

    setLoading(true);
    try {
      const res = await verifyUgrCode(ugrEmail, cleanCode, devCode || undefined);
      if (!res.success) {
        setErrorMessage(res.error || 'Código erróneo. Inténtalo de nuevo.');
        setLoading(false);
        return;
      }

      // Código verificado: pasamos al paso 5 (tarjeta final)
      setStep(5);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error al verificar el código.');
    } finally {
      setLoading(false);
    }
  };

  // Step 5: Finish and activate profile
  const handleCompleteRegistration = async () => {
    setLoading(true);
    try {
      await saveProfile({
        alias: alias.trim() || 'PatoGranada',
        avatarId: selectedAvatarId,
        campusId: selectedCampus,
        faculty: selectedFaculty,
        isUgrVerified: true,
        ugrEmail: ugrEmail.trim().toLowerCase(),
      });

      // Guardamos también en Firestore para que sea recuperable
      await savePatioStudentProfile(ugrEmail, {
        alias: alias.trim() || 'PatoGranada',
        avatarId: selectedAvatarId,
        campusId: selectedCampus,
        faculty: selectedFaculty,
        isUgrVerified: true,
      });

      if (onSuccess) {
        onSuccess();
      }
      handleClose();
    } catch (err: any) {
      setErrorMessage('Error al guardar tu perfil. Inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const getReasonBanner = () => {
    switch (reason) {
      case 'publish':
        return 'Crea tu cuenta oficial para proponer planes y quedadas en El Patio.';
      case 'vote':
        return 'Crea tu cuenta para votar en las encuestas de tu campus y zona.';
      case 'chat':
        return 'Activa tu cuenta para conectar de tú a tú por chat privado.';
      case 'profile':
        return 'Crea tu cuenta para desbloquear todas las funciones de El Patio.';
      default:
        return 'Desbloquea todos los planes universitarios, comentarios y quedadas creando tu cuenta.';
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={handleClose}>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />

        {/* Header & Step progress */}
        <View style={styles.header}>
          {step > 1 && step < 5 ? (
            <TouchableOpacity onPress={handleBackStep} style={styles.navBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Ionicons name="chevron-back" size={22} color="#0F172A" />
            </TouchableOpacity>
          ) : (
            <View style={styles.navBtnPlaceholder} />
          )}

          <View style={styles.stepsWrap}>
            {[1, 2, 3, 4, 5].map((s) => (
              <View
                key={s}
                style={[
                  styles.stepLine,
                  s <= step && styles.stepLineActive,
                  s === step && styles.stepLineCurrent,
                ]}
              />
            ))}
          </View>

          <TouchableOpacity onPress={handleClose} style={styles.navBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="close" size={22} color="#64748B" />
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {/* Context reason banner */}
            <View style={styles.reasonBadge}>
              <Ionicons name="sparkles" size={14} color="#A71930" />
              <Text style={styles.reasonBadgeText}>{getReasonBanner()}</Text>
            </View>

            {/* Error banner if any */}
            {errorMessage && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={18} color="#DC2626" />
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            )}

            {/* ================= STEP 1: ALIAS ================= */}
            {step === 1 && (
              <View style={styles.stepContainer}>
                <View style={styles.heroBadge}>
                  <Text style={styles.heroBadgeEmoji}>🦆</Text>
                </View>
                <Text style={styles.title}>1. Tu Alias en Patio</Text>
                <Text style={styles.subtitle}>
                  Elige el nombre con el que te verán en el campus. Tu identidad real y tu correo universitario nunca se muestran.
                </Text>

                <View style={styles.inputCard}>
                  <Text style={styles.inputLabel}>TU ALIAS UNIVERSITARIO</Text>
                  <View style={styles.inputRow}>
                    <Text style={styles.inputPrefix}>@</Text>
                    <TextInput
                      style={styles.textInput}
                      value={alias}
                      onChangeText={setAlias}
                      placeholder="ej. pato_granada"
                      placeholderTextColor="#94A3B8"
                      maxLength={24}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>

                  <TouchableOpacity
                    style={styles.randomBtn}
                    onPress={() => setAlias(generateRandomAlias())}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="shuffle" size={16} color={THEME.colors.primary} />
                    <Text style={styles.randomBtnText}>Generar alias aleatorio</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.noticeBox}>
                  <Ionicons name="shield-checkmark" size={18} color="#059669" />
                  <Text style={styles.noticeText}>
                    Privacidad garantizada. Tus compañeros solo verán tu alias y tu avatar.
                  </Text>
                </View>
              </View>
            )}

            {/* ================= STEP 2: CAMPUS & FACULTAD ================= */}
            {step === 2 && (
              <View style={styles.stepContainer}>
                <Text style={styles.title}>2. ¿Dónde estás o qué estudias?</Text>
                <Text style={styles.subtitle}>
                  Para mostrarte los planes universitarios, quedadas y aforo en directo de tus facultades habituales.
                </Text>

                <Text style={styles.sectionLabel}>SELECCIONA TU CAMPUS O ZONA</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.campusPills}>
                  {CAMPUSES.map((c) => {
                    const isSelected = c.id === selectedCampus;
                    return (
                      <TouchableOpacity
                        key={c.id}
                        onPress={() => {
                          setSelectedCampus(c.id);
                          setSelectedFaculty(c.faculties?.[0] || 'Campus General');
                        }}
                        style={[
                          styles.campusPill,
                          isSelected && { backgroundColor: c.color, borderColor: c.color },
                        ]}
                      >
                        <Image
                          source={c.logo}
                          style={styles.campusLogoMini}
                          resizeMode="contain"
                        />
                        <Text style={[styles.campusPillText, isSelected && styles.campusPillTextSelected]}>
                          {c.shortName}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <Text style={[styles.sectionLabel, { marginTop: 20 }]}>TU FACULTAD, ESCUELA O ÁREA</Text>
                <View style={styles.facultyList}>
                  {(currentCampus.faculties || []).map((fac) => {
                    const isSelected = fac === selectedFaculty;
                    return (
                      <TouchableOpacity
                        key={fac}
                        onPress={() => setSelectedFaculty(fac)}
                        style={[styles.facultyItem, isSelected && styles.facultyItemSelected]}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                          size={18}
                          color={isSelected ? currentCampus.color : '#CBD5E1'}
                        />
                        <Text style={[styles.facultyText, isSelected && styles.facultyTextSelected]}>
                          {fac}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* ================= STEP 3: ELEGIR PATO (AVATAR) ================= */}
            {step === 3 && (
              <View style={styles.stepContainer}>
                <Text style={styles.title}>3. Elige tu Pato Mascota</Text>
                <Text style={styles.subtitle}>
                  Será tu rostro en Patio. Tu identidad real siempre estará oculta bajo el alias y tu pato.
                </Text>

                <View style={styles.avatarGrid}>
                  {DUCK_AVATARS.map((av) => {
                    const isSelected = av.id === selectedAvatarId;
                    return (
                      <TouchableOpacity
                        key={av.id}
                        onPress={() => setSelectedAvatarId(av.id)}
                        style={[
                          styles.avatarOption,
                          isSelected && styles.avatarOptionSelected,
                          { borderColor: isSelected ? THEME.colors.primary : '#E2E8F0' },
                        ]}
                        activeOpacity={0.8}
                      >
                        <DuckAvatarImage avatar={av} size={52} style={{ marginBottom: 6 }} />
                        <View style={{ alignItems: 'center' }}>
                          <Text style={[styles.avatarOptionName, isSelected && { color: THEME.colors.primary, fontWeight: '700' }]}>
                            {av.name}
                          </Text>
                          <Text style={styles.avatarOptionTagline} numberOfLines={1}>
                            {av.tagline}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* ================= STEP 4: VERIFICACIÓN CORREO ================= */}
            {step === 4 && (
              <View style={styles.stepContainer}>
                <View style={[styles.heroBadge, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
                  <Text style={styles.heroBadgeEmoji}>✉️</Text>
                </View>
                <Text style={styles.title}>4. Valida tu correo electrónico</Text>
                <Text style={styles.subtitle}>
                  Para mantener El Patio seguro, libre de bots y permitirte recuperar tu pato en cualquier dispositivo.
                </Text>

                {!isCodeSent ? (
                  <View style={styles.inputCard}>
                    <Text style={styles.inputLabel}>TU CORREO ELECTRÓNICO</Text>
                    <View style={styles.inputRow}>
                      <Ionicons name="mail-outline" size={20} color="#94A3B8" style={{ marginRight: 8 }} />
                      <TextInput
                        style={styles.textInput}
                        value={ugrEmail}
                        onChangeText={setUgrEmail}
                        placeholder="tu_correo@gmail.com"
                        placeholderTextColor="#94A3B8"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        editable={!loading}
                      />
                    </View>

                    <Text style={styles.ugrHintText}>
                      Válido para cualquier correo (Gmail, Outlook, etc.). Te enviaremos un código de verificación.
                    </Text>

                    <TouchableOpacity
                      style={[styles.primaryActionBtn, loading && styles.btnDisabled]}
                      onPress={handleSendUgrCode}
                      disabled={loading}
                      activeOpacity={0.8}
                    >
                      {loading ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Ionicons name="paper-plane-outline" size={18} color="#FFFFFF" />
                          <Text style={styles.primaryActionBtnText}>Enviar código a mi correo</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.inputCard}>
                    {devCode && (
                      <TouchableOpacity
                        style={styles.devBanner}
                        onPress={() => setUgrCode(devCode)}
                        activeOpacity={0.75}
                      >
                        <Ionicons name="flash" size={20} color="#0284C7" />
                        <View style={{ flex: 1, marginLeft: 8 }}>
                          <Text style={styles.devBannerTitle}>Código de verificación rápido:</Text>
                          <Text style={styles.devBannerCode}>{devCode}</Text>
                          <Text style={styles.devBannerSub}>
                            Toca aquí para autorrellenar el código al instante
                          </Text>
                        </View>
                        <Ionicons name="arrow-down-circle-outline" size={22} color="#0284C7" />
                      </TouchableOpacity>
                    )}

                    <Text style={styles.inputLabel}>INTRODUCE EL CÓDIGO DE 6 DÍGITOS</Text>
                    <View style={styles.codeInputWrapper}>
                      <TextInput
                        style={styles.codeInput}
                        value={ugrCode}
                        onChangeText={setUgrCode}
                        placeholder="••••••"
                        placeholderTextColor="#94A3B8"
                        keyboardType="number-pad"
                        maxLength={6}
                        autoFocus
                        editable={!loading}
                      />
                    </View>

                    <TouchableOpacity
                      style={[styles.primaryActionBtn, (!ugrCode.trim() || loading) && styles.btnDisabled]}
                      onPress={handleVerifyUgrCode}
                      disabled={!ugrCode.trim() || loading}
                      activeOpacity={0.8}
                    >
                      {loading ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Ionicons name="checkmark-done" size={18} color="#FFFFFF" />
                          <Text style={styles.primaryActionBtnText}>Verificar y continuar</Text>
                        </>
                      )}
                    </TouchableOpacity>

                    <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 12 }}>
                      <TouchableOpacity onPress={handleSendUgrCode} style={{ paddingVertical: 4 }}>
                        <Text style={styles.textLink}>Reenviar código</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* ================= STEP 5: CARNET FINAL LISTO ================= */}
            {step === 5 && (
              <View style={styles.stepContainer}>
                <Text style={styles.title}>¡Tu Cuenta de Patio está Lista!</Text>
                <Text style={styles.subtitle}>
                  Esta es tu tarjeta oficial en Patio. Ya tienes visibilidad total y acceso a todas las funciones.
                </Text>

                <View style={styles.cardPass}>
                  <View style={styles.cardPassHeader}>
                    <View style={styles.cardPassBrand}>
                      <Image source={require('../../assets/icon.png')} style={styles.cardPassLogo} resizeMode="contain" />
                      <Text style={styles.cardPassBrandName}>PATIO</Text>
                    </View>
                    <View style={[styles.cardPassCampus, { backgroundColor: currentCampus.color }]}>
                      <Text style={styles.cardPassCampusText}>{currentCampus.name}</Text>
                    </View>
                  </View>

                  <View style={styles.cardPassBody}>
                    <DuckAvatarImage avatar={currentAvatar} size={50} style={{ marginRight: 14 }} />

                    <View style={styles.cardPassDetails}>
                      <Text style={styles.cardPassAlias}>@{alias}</Text>
                      <Text style={styles.cardPassAvatarName}>{currentAvatar.name}</Text>
                      <Text style={styles.cardPassFaculty} numberOfLines={2}>
                        {selectedFaculty}
                      </Text>

                      {/* Official Verified Pill */}
                      <View style={styles.verifiedPassPill}>
                        <Ionicons name="checkmark-circle" size={14} color="#047857" />
                        <Text style={styles.verifiedPassPillText}>Miembro Verificado</Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.cardPassFooter}>
                    <Text style={styles.cardPassFooterEmail}>{ugrEmail.trim().toLowerCase()}</Text>
                    <Text style={styles.cardPassFooterPrivacy}>Privacidad Activa</Text>
                  </View>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Bottom Fixed Action Bar */}
          <View style={styles.footer}>
            {step < 4 ? (
              <TouchableOpacity
                style={styles.primaryNextBtn}
                onPress={handleNextStep}
                activeOpacity={0.8}
              >
                <Text style={styles.primaryNextBtnText}>
                  {step === 3 ? 'Continuar a Verificación' : 'Siguiente'}
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            ) : step === 5 ? (
              <TouchableOpacity
                style={styles.primaryNextBtn}
                onPress={handleCompleteRegistration}
                activeOpacity={0.8}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.primaryNextBtnText}>Entrar al Patio con Visibilidad Total</Text>
                    <Ionicons name="sparkles" size={18} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>
            ) : null}

            {step === 1 && onOpenLogin && (
              <TouchableOpacity
                onPress={() => {
                  handleClose();
                  onOpenLogin();
                }}
                style={styles.loginLinkBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.loginLinkBtnText}>
                  ¿Ya tienes cuenta en Patio? <Text style={styles.loginLinkBtnAction}>Inicia sesión</Text>
                </Text>
              </TouchableOpacity>
            )}

            {step < 5 && (
              <TouchableOpacity onPress={handleClose} style={styles.guestLinkBtn} activeOpacity={0.7}>
                <Text style={styles.guestLinkBtnText}>Seguir explorando en modo invitado</Text>
              </TouchableOpacity>
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnPlaceholder: {
    width: 36,
  },
  stepsWrap: {
    flexDirection: 'row',
    gap: 6,
    flex: 1,
    marginHorizontal: 16,
  },
  stepLine: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E2E8F0',
  },
  stepLineActive: {
    backgroundColor: THEME.colors.primary,
  },
  stepLineCurrent: {
    backgroundColor: '#A71930', // Granada Red
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 30,
  },
  reasonBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 16,
    gap: 8,
  },
  reasonBadgeText: {
    fontSize: 12,
    color: '#991B1B',
    fontWeight: '700',
    flex: 1,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    gap: 10,
  },
  errorText: {
    fontSize: 13,
    color: '#DC2626',
    flex: 1,
    fontWeight: '600',
  },
  stepContainer: {
    paddingTop: 4,
  },
  heroBadge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FEF3C7',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    alignSelf: 'center',
  },
  heroBadgeEmoji: {
    fontSize: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 8,
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 20,
    marginBottom: 20,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  inputCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
  },
  inputPrefix: {
    fontSize: 17,
    fontWeight: '800',
    color: THEME.colors.primary,
    marginRight: 4,
  },
  textInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    color: '#0F172A',
    fontWeight: '700',
  },
  randomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 8,
  },
  randomBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: 14,
    borderRadius: 14,
    gap: 10,
  },
  noticeText: {
    fontSize: 12,
    color: '#166534',
    flex: 1,
    lineHeight: 17,
    fontWeight: '600',
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  campusPills: {
    gap: 8,
    paddingVertical: 4,
  },
  campusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  campusLogoMini: {
    width: 18,
    height: 18,
    borderRadius: 9,
    marginRight: 8,
    backgroundColor: '#FFFFFF',
  },
  campusPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  campusPillTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  facultyList: {
    gap: 8,
  },
  facultyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  facultyItemSelected: {
    borderColor: '#0F172A',
    backgroundColor: '#FFFFFF',
    ...THEME.shadows.soft,
  },
  facultyText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    flex: 1,
  },
  facultyTextSelected: {
    color: '#0F172A',
    fontWeight: '800',
  },
  avatarPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 18,
    padding: 16,
    marginBottom: 16,
    gap: 16,
  },
  avatarCircleLg: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmojiLg: {
    fontSize: 34,
  },
  previewMeta: {
    flex: 1,
  },
  previewTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  previewSubtitle: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
  },
  previewDesc: {
    fontSize: 12,
    color: '#94A3B8',
    fontStyle: 'italic',
    marginTop: 4,
  },
  avatarGrid: {
    gap: 8,
  },
  avatarOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  avatarOptionSelected: {
    borderColor: THEME.colors.primary,
    backgroundColor: '#FFFFFF',
    ...THEME.shadows.soft,
  },
  avatarOptionCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarOptionEmoji: {
    fontSize: 22,
  },
  avatarOptionInfo: {
    flex: 1,
  },
  avatarOptionName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  avatarOptionNameSelected: {
    color: THEME.colors.primary,
    fontWeight: '800',
  },
  avatarOptionTagline: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  ugrHintText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
    marginTop: 8,
    marginBottom: 14,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#A71930', // Granada UGR Red
    borderRadius: 14,
    paddingVertical: 15,
    gap: 8,
    ...THEME.shadows.medium,
  },
  primaryActionBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  btnDisabled: {
    opacity: 0.65,
  },
  devBanner: {
    flexDirection: 'row',
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    gap: 10,
    alignItems: 'center',
  },
  devBannerTitle: {
    fontSize: 12,
    color: '#0369A1',
    fontWeight: '700',
  },
  devBannerCode: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0284C7',
    letterSpacing: 4,
    marginVertical: 2,
  },
  devBannerSub: {
    fontSize: 11,
    color: '#0369A1',
  },
  codeInputWrapper: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#A71930',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginBottom: 18,
    alignItems: 'center',
  },
  codeInput: {
    fontSize: 28,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: 10,
    textAlign: 'center',
    width: '100%',
  },
  stepFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    gap: 12,
  },
  textLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#A71930',
  },
  cardPass: {
    backgroundColor: '#0F172A',
    borderRadius: 24,
    padding: 22,
    ...THEME.shadows.medium,
  },
  cardPassHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  cardPassBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardPassLogo: {
    width: 24,
    height: 24,
    borderRadius: 6,
  },
  cardPassBrandName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  cardPassCampus: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  cardPassCampusText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  cardPassBody: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
    marginBottom: 20,
  },
  cardPassAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardPassAvatarEmoji: {
    fontSize: 36,
  },
  cardPassDetails: {
    flex: 1,
  },
  cardPassAlias: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
  },
  cardPassAvatarName: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
  },
  cardPassFaculty: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 4,
  },
  verifiedPassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#064E3B',
    borderWidth: 1,
    borderColor: '#059669',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
    marginTop: 8,
    gap: 4,
  },
  verifiedPassPillText: {
    color: '#A7F3D0',
    fontSize: 11,
    fontWeight: '800',
  },
  cardPassFooter: {
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardPassFooterEmail: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '600',
  },
  cardPassFooterPrivacy: {
    color: '#10B981',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  footer: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  primaryNextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.primary,
    borderRadius: 14,
    paddingVertical: 15,
    gap: 8,
    ...THEME.shadows.medium,
  },
  primaryNextBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  guestLinkBtn: {
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 4,
  },
  guestLinkBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  loginLinkBtn: {
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 6,
  },
  loginLinkBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
  },
  loginLinkBtnAction: {
    fontWeight: '700',
    color: THEME.colors.primary,
  },
});
