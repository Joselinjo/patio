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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { CAMPUSES } from '../constants/campuses';
import { DUCK_AVATARS, generateRandomAlias } from '../constants/avatars';
import { DuckAvatarImage } from '../components/DuckAvatarImage';
import { CampusId, UserRole } from '../types';
import { useProfile } from '../context/ProfileContext';
import { auth, firestore } from '../config/firebaseSetup';
import { doc } from 'firebase/firestore';
import { setDoc } from '../config/firestoreGuard';

const { width } = Dimensions.get('window');

interface OnboardingScreenProps {
  onComplete?: () => void;
  onClose?: () => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete, onClose }) => {
  const { profile, saveProfile } = useProfile();

  // 2 Pasos:
  // Paso 1: Nickname + Pato (en la misma pantalla)
  // Paso 2: Tipo de Perfil (Estudiante / No estudiante) + Campus principal
  const [step, setStep] = useState<1 | 2>(1);

  const [alias, setAlias] = useState(generateRandomAlias());
  const [selectedAvatarId, setSelectedAvatarId] = useState(DUCK_AVATARS[0].id);
  const [userRole, setUserRole] = useState<UserRole>('student');
  const [selectedCampus, setSelectedCampus] = useState<CampusId>('fuentenueva');

  const currentAvatar = DUCK_AVATARS.find((a) => a.id === selectedAvatarId) || DUCK_AVATARS[0];
  const currentCampus = CAMPUSES.find((c) => c.id === selectedCampus) || CAMPUSES[0];

  const handleNext = async () => {
    if (step === 1) {
      if (!alias.trim()) return;
      setStep(2);
      return;
    }

    // Completar Paso 2 y guardar
    const chosenAlias = alias.trim() || 'PatoGranada';
    const effectiveUid = auth.currentUser?.uid || profile?.uid;
    const userEmail = auth.currentUser?.email || profile?.ugrEmail || '';

    await saveProfile({
      uid: effectiveUid,
      alias: chosenAlias,
      campusId: selectedCampus,
      userRole,
      avatarId: selectedAvatarId,
      onboardingCompleted: true,
      isUgrVerified: false,
      ugrEmail: userEmail,
      stamps: [],
    });

    if (effectiveUid) {
      try {
        const docRef = doc(firestore, 'patioProfiles', effectiveUid);
        await setDoc(
          docRef,
          {
            alias: chosenAlias,
            campusId: selectedCampus,
            userRole,
            avatarId: selectedAvatarId,
            email: userEmail,
            ugrEmail: userEmail,
            onboardingCompleted: true,
            isUgrVerified: false,
            stamps: [],
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch (e) {
        console.warn('Error saving to Firestore:', e);
      }
    }

    if (onComplete) onComplete();
  };

  const handleBack = () => {
    if (step === 2) {
      setStep(1);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Header & Step progress */}
      <View style={styles.header}>
        {step === 2 ? (
          <TouchableOpacity onPress={handleBack} style={styles.backBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="chevron-back" size={20} color="#0F172A" />
          </TouchableOpacity>
        ) : onClose ? (
          <TouchableOpacity onPress={onClose} style={styles.backBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="close" size={20} color="#0F172A" />
          </TouchableOpacity>
        ) : (
          <View style={styles.backBtnPlaceholder} />
        )}

        <View style={styles.stepsWrap}>
          {[1, 2].map((s) => (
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

        <View style={styles.backBtnPlaceholder} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ================= PASO 1: NICKNAME + PATO (MISMA PANTALLA) ================= */}
        {step === 1 && (
          <View style={styles.stepContainer}>
            <View style={styles.heroBadge}>
              <Ionicons name="person-outline" size={24} color={THEME.colors.primary} />
            </View>
            <Text style={styles.title}>Crea tu identidad</Text>
            <Text style={styles.subtitle}>
              Elige tu nombre de usuario y el avatar que mejor te represente en Patio.
            </Text>

            {/* Input de Alias */}
            <View style={styles.inputCard}>
              <Text style={styles.inputLabel}>TU NICKNAME EN PATIO</Text>
              <View style={styles.inputRow}>
                <Text style={styles.inputPrefix}>@</Text>
                <TextInput
                  style={styles.textInput}
                  value={alias}
                  onChangeText={setAlias}
                  placeholder="ej. pato_granada"
                  placeholderTextColor="#94A3B8"
                  maxLength={20}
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
                <Text style={styles.randomBtnText}>Generar nickname aleatorio</Text>
              </TouchableOpacity>
            </View>

            {/* Preview del Avatar Seleccionado */}
            <View style={styles.avatarPreviewCard}>
              <DuckAvatarImage avatar={currentAvatar} size={60} style={{ marginRight: 14 }} />
              <View style={styles.previewMeta}>
                <Text style={styles.previewTitle}>{currentAvatar.name}</Text>
                <Text style={styles.previewSubtitle}>@{alias.trim() || 'tu_alias'}</Text>
                <Text style={styles.previewDesc}>"{currentAvatar.tagline}"</Text>
              </View>
            </View>

            {/* Galería de Avatares (Excluyendo patos VIP que requieren completar el pasaporte) */}
            <Text style={[styles.sectionLabel, { marginTop: 20 }]}>ELIGE TU AVATAR</Text>
            <View style={styles.avatarGrid}>
              {DUCK_AVATARS.filter((av) => !av.isExclusive).map((av) => {
                const isSelected = av.id === selectedAvatarId;
                return (
                  <TouchableOpacity
                    key={av.id}
                    onPress={() => setSelectedAvatarId(av.id)}
                    style={[
                      styles.avatarOption,
                      isSelected && styles.avatarOptionSelected,
                    ]}
                    activeOpacity={0.7}
                  >
                    <DuckAvatarImage avatar={av} size={44} style={{ marginRight: 10 }} />
                    <View style={styles.avatarOptionInfo}>
                      <Text style={[styles.avatarOptionName, isSelected && styles.avatarOptionNameSelected]} numberOfLines={1}>
                        {av.name}
                      </Text>
                      <Text style={styles.avatarOptionTagline} numberOfLines={1}>
                        {av.tagline}
                      </Text>
                    </View>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={18} color={THEME.colors.primary} style={{ marginLeft: 4 }} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* ================= PASO 2: TIPO DE PERFIL + CAMPUS ================= */}
        {step === 2 && (
          <View style={styles.stepContainer}>
            <Text style={styles.title}>¿Cómo quieres que te vean?</Text>
            <Text style={styles.subtitle}>
              Personaliza tu perfil y elige tu campus principal. El uso y las funciones son exactamente iguales para todos.
            </Text>

            {/* Selector de Tipo de Perfil */}
            <Text style={styles.sectionLabel}>TIPO DE PERFIL</Text>
            <View style={styles.roleCardsRow}>
              {/* Opción 1: Estudiante */}
              <TouchableOpacity
                style={[
                  styles.roleCard,
                  userRole === 'student' && styles.roleCardActive,
                ]}
                onPress={() => setUserRole('student')}
                activeOpacity={0.8}
              >
                <View style={[styles.roleIconWrap, userRole === 'student' && styles.roleIconWrapActive]}>
                  <Ionicons
                    name="school-outline"
                    size={22}
                    color={userRole === 'student' ? THEME.colors.primary : '#475569'}
                  />
                </View>
                <Text style={[styles.roleTitle, userRole === 'student' && styles.roleTitleActive]}>
                  Estudiante
                </Text>
                <Text style={styles.roleSubtitle}>
                  Universitario en Granada
                </Text>
                <View style={[styles.roleRadio, userRole === 'student' && styles.roleRadioActive]}>
                  {userRole === 'student' && <View style={styles.roleRadioDot} />}
                </View>
              </TouchableOpacity>

              {/* Opción 2: No estudiante (Comunidad) */}
              <TouchableOpacity
                style={[
                  styles.roleCard,
                  userRole === 'external' && styles.roleCardActive,
                ]}
                onPress={() => setUserRole('external')}
                activeOpacity={0.8}
              >
                <View style={[styles.roleIconWrap, userRole === 'external' && styles.roleIconWrapActive]}>
                  <Ionicons
                    name="globe-outline"
                    size={22}
                    color={userRole === 'external' ? THEME.colors.primary : '#475569'}
                  />
                </View>
                <Text style={[styles.roleTitle, userRole === 'external' && styles.roleTitleActive]}>
                  No estudiante
                </Text>
                <Text style={styles.roleSubtitle}>
                  Comunidad / Creador
                </Text>
                <View style={[styles.roleRadio, userRole === 'external' && styles.roleRadioActive]}>
                  {userRole === 'external' && <View style={styles.roleRadioDot} />}
                </View>
              </TouchableOpacity>
            </View>

            {/* Selector de Campus */}
            <Text style={[styles.sectionLabel, { marginTop: 24 }]}>
              SELECCIONA TU CAMPUS O ZONA PRINCIPAL
            </Text>
            <Text style={styles.campusHelpText}>
              Elige el campus al que quieres dirigirte ahora. Podrás cambiarlo en cualquier momento desde el feed o tu perfil.
            </Text>

            <View style={styles.campusList}>
              {CAMPUSES.map((c) => {
                const isSelected = c.id === selectedCampus;
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => setSelectedCampus(c.id)}
                    style={[
                      styles.campusCard,
                      isSelected && { borderColor: c.color, backgroundColor: '#FFFFFF' },
                    ]}
                    activeOpacity={0.7}
                  >
                    <Image
                      source={c.logo}
                      style={styles.campusCardLogo}
                      resizeMode="contain"
                    />
                    <View style={styles.campusCardTextWrap}>
                      <Text style={[styles.campusCardName, isSelected && { color: '#0F172A', fontWeight: '800' }]}>
                        {c.name}
                      </Text>
                      <Text style={styles.campusCardSub}>{c.subtitle}</Text>
                    </View>
                    {isSelected ? (
                      <Ionicons name="checkmark-circle" size={22} color={c.color} />
                    ) : (
                      <View style={styles.campusRadioEmpty} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.noticeBox}>
              <Ionicons name="shield-checkmark" size={18} color="#059669" />
              <Text style={styles.noticeText}>
                Tanto si eres estudiante como de la comunidad, puedes participar y crear planes libremente.
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Sticky Bottom Action */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.actionBtn, (!alias.trim() && step === 1) && styles.actionBtnDisabled]}
          onPress={handleNext}
          disabled={!alias.trim() && step === 1}
          activeOpacity={0.8}
        >
          <Text style={styles.actionBtnText}>
            {step === 2 ? '¡Entrar al Patio!' : 'Continuar'}
          </Text>
          <Ionicons name={step === 2 ? 'checkmark-sharp' : 'arrow-forward'} size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  backBtnPlaceholder: {
    width: 36,
  },
  stepsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepLine: {
    width: 28,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E2E8F0',
  },
  stepLineActive: {
    backgroundColor: THEME.colors.primarySoft,
  },
  stepLineCurrent: {
    backgroundColor: THEME.colors.primary,
    width: 36,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 110,
  },
  stepContainer: {
    flex: 1,
  },
  heroBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: THEME.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  heroBadgeEmoji: {
    fontSize: 28,
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 21,
    marginBottom: 20,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  inputCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: THEME.radius.lg,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    ...THEME.shadows.subtle,
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: THEME.radius.md,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  inputPrefix: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.colors.primary,
    marginRight: 4,
  },
  textInput: {
    flex: 1,
    height: 46,
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  randomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 4,
  },
  randomBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  avatarPreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: THEME.radius.lg,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    ...THEME.shadows.subtle,
  },
  previewMeta: {
    flex: 1,
  },
  previewTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  previewSubtitle: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.primary,
    marginTop: 1,
  },
  previewDesc: {
    fontSize: 11,
    color: '#64748B',
    fontStyle: 'italic',
    marginTop: 2,
  },
  avatarGrid: {
    gap: 8,
  },
  avatarOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  avatarOptionSelected: {
    borderColor: THEME.colors.primary,
    backgroundColor: '#FFF1F2',
  },
  avatarOptionInfo: {
    flex: 1,
  },
  avatarOptionName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  avatarOptionNameSelected: {
    color: THEME.colors.primary,
    fontWeight: '800',
  },
  avatarOptionTagline: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },

  /* STEP 2: Role & Campus */
  roleCardsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 6,
  },
  roleCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: THEME.radius.lg,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    padding: 16,
    alignItems: 'center',
    ...THEME.shadows.subtle,
  },
  roleCardActive: {
    borderColor: THEME.colors.primary,
    backgroundColor: '#FFF1F2',
  },
  roleIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  roleIconWrapActive: {
    backgroundColor: '#FFE4E6',
  },
  roleEmoji: {
    fontSize: 22,
  },
  roleTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  roleTitleActive: {
    color: THEME.colors.primary,
  },
  roleSubtitle: {
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 14,
    marginBottom: 10,
  },
  roleRadio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 'auto',
  },
  roleRadioActive: {
    borderColor: THEME.colors.primary,
  },
  roleRadioDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: THEME.colors.primary,
  },

  campusHelpText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
    marginTop: -4,
    marginBottom: 12,
  },
  campusList: {
    gap: 8,
    marginBottom: 16,
  },
  campusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  campusCardLogo: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
  },
  campusCardTextWrap: {
    flex: 1,
  },
  campusCardName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  campusCardSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  campusRadioEmpty: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
  },

  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F0FDF4',
    padding: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    marginTop: 4,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    color: '#166534',
    lineHeight: 16,
  },

  /* Bottom Sticky Bar */
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    ...THEME.shadows.medium,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.colors.primary,
    paddingVertical: 14,
    borderRadius: THEME.radius.full,
    ...THEME.shadows.medium,
  },
  actionBtnDisabled: {
    opacity: 0.5,
  },
  actionBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
