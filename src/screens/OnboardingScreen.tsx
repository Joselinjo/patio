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
import { CampusId } from '../types';
import { useProfile } from '../context/ProfileContext';

const { width } = Dimensions.get('window');

interface OnboardingScreenProps {
  onComplete?: () => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
  const { saveProfile } = useProfile();

  const [step, setStep] = useState(1);
  const [alias, setAlias] = useState(generateRandomAlias());
  const [selectedCampus, setSelectedCampus] = useState<CampusId>('fuentenueva');
  const [selectedFaculty, setSelectedFaculty] = useState(CAMPUSES[0].faculties[0]);
  const [selectedAvatarId, setSelectedAvatarId] = useState(DUCK_AVATARS[0].id);

  const currentCampus = CAMPUSES.find((c) => c.id === selectedCampus) || CAMPUSES[0];
  const currentAvatar = DUCK_AVATARS.find((a) => a.id === selectedAvatarId) || DUCK_AVATARS[0];

  const handleNext = async () => {
    if (step < 4) {
      setStep(step + 1);
    } else {
      await saveProfile({
        alias: alias.trim() || 'PatoMisterioso',
        campusId: selectedCampus,
        faculty: selectedFaculty,
        avatarId: selectedAvatarId,
        onboardingCompleted: true,
      });
      if (onComplete) onComplete();
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Header & Progress */}
      <View style={styles.header}>
        {step > 1 ? (
          <TouchableOpacity onPress={handleBack} style={styles.backBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="chevron-back" size={24} color={THEME.colors.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.backBtnPlaceholder} />
        )}

        {/* Step Indicator */}
        <View style={styles.progressContainer}>
          {[1, 2, 3, 4].map((i) => (
            <View
              key={i}
              style={[
                styles.progressDot,
                i <= step && styles.progressDotActive,
                i === step && styles.progressDotCurrent,
              ]}
            />
          ))}
        </View>

        <View style={styles.backBtnPlaceholder} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* STEP 1: ALIAS */}
        {step === 1 && (
          <View style={styles.stepContainer}>
            <View style={styles.heroBadge}>
              <Text style={styles.heroEmoji}>🦆</Text>
            </View>
            <Text style={styles.title}>Bienvenido a Patio</Text>
            <Text style={styles.subtitle}>
              El qué se dice y quién está en Granada. Tu identidad real está protegida: elige tu alias anónimo.
            </Text>

            <View style={styles.inputCard}>
              <Text style={styles.inputLabel}>TU ALIAS EN EL PATIO</Text>
              <View style={styles.inputRow}>
                <Text style={styles.inputPrefix}>@</Text>
                <TextInput
                  style={styles.textInput}
                  value={alias}
                  onChangeText={setAlias}
                  placeholder="Escribe tu alias..."
                  placeholderTextColor={THEME.colors.textMuted}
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
                <Ionicons name="dice-outline" size={18} color={THEME.colors.primary} />
                <Text style={styles.randomBtnText}>Generar alias aleatorio</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.privacyBanner}>
              <Ionicons name="shield-checkmark" size={20} color={THEME.colors.success} />
              <Text style={styles.privacyText}>
                Anonimato garantizado. Tus compañeros sólo verán este alias y tu pato.
              </Text>
            </View>
          </View>
        )}

        {/* STEP 2: CAMPUS & FACULTAD */}
        {step === 2 && (
          <View style={styles.stepContainer}>
            <Text style={styles.title}>¿Por dónde te mueves?</Text>
            <Text style={styles.subtitle}>
              Conéctate a la conversación de tu facultad y de toda la comunidad universitaria de Granada.
            </Text>

            {/* Campus Selector Pills */}
            <Text style={styles.sectionTitle}>SELECCIONA TU CAMPUS</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.campusPillsList}>
              {CAMPUSES.map((c) => {
                const isSelected = c.id === selectedCampus;
                return (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => {
                      setSelectedCampus(c.id);
                      setSelectedFaculty(c.faculties[0]);
                    }}
                    style={[
                      styles.campusPill,
                      isSelected && { backgroundColor: c.color, borderColor: c.color },
                    ]}
                  >
                    <Text style={[styles.campusPillText, isSelected && styles.campusPillTextSelected]}>
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Faculties List */}
            <Text style={[styles.sectionTitle, { marginTop: THEME.spacing.lg }]}>TU FACULTAD O ESCUELA</Text>
            <View style={styles.facultyList}>
              {currentCampus.faculties.map((fac) => {
                const isSelected = selectedFaculty === fac;
                return (
                  <TouchableOpacity
                    key={fac}
                    onPress={() => setSelectedFaculty(fac)}
                    style={[
                      styles.facultyCard,
                      isSelected && { borderColor: currentCampus.color, backgroundColor: THEME.colors.card },
                    ]}
                  >
                    <View style={[styles.facultyIndicator, { backgroundColor: isSelected ? currentCampus.color : THEME.colors.border }]} />
                    <Text style={[styles.facultyText, isSelected && { color: THEME.colors.text, fontWeight: '600' }]}>
                      {fac}
                    </Text>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={20} color={currentCampus.color} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* STEP 3: AVATAR / PATO */}
        {step === 3 && (
          <View style={styles.stepContainer}>
            <Text style={styles.title}>Elige tu Pato</Text>
            <Text style={styles.subtitle}>
              Tu avatar personal para el feed. Puedes cambiarlo cuando quieras.
            </Text>

            {/* Live Preview Card */}
            <View style={styles.avatarPreviewCard}>
              <View style={[styles.previewAvatarCircle, { backgroundColor: currentAvatar.bgColor }]}>
                <Text style={styles.previewAvatarEmoji}>{currentAvatar.emoji}</Text>
              </View>
              <View style={styles.previewInfo}>
                <Text style={styles.previewName}>{currentAvatar.name}</Text>
                <Text style={styles.previewTagline}>"{currentAvatar.tagline}"</Text>
                <Text style={styles.previewHandle}>@{alias} • {currentCampus.name}</Text>
              </View>
            </View>

            {/* Avatars Grid */}
            <Text style={[styles.sectionTitle, { marginTop: THEME.spacing.md }]}>AVATARES DISPONIBLES</Text>
            <View style={styles.avatarGrid}>
              {DUCK_AVATARS.map((av) => {
                const isSelected = av.id === selectedAvatarId;
                return (
                  <TouchableOpacity
                    key={av.id}
                    onPress={() => setSelectedAvatarId(av.id)}
                    style={[
                      styles.avatarGridItem,
                      isSelected && styles.avatarGridItemSelected,
                    ]}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.avatarIconCircle, { backgroundColor: av.bgColor }]}>
                      <Text style={styles.avatarIconEmoji}>{av.emoji}</Text>
                    </View>
                    <Text style={[styles.avatarItemName, isSelected && { color: THEME.colors.primary, fontWeight: '700' }]} numberOfLines={1}>
                      {av.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* STEP 4: CARNET DE PATIO */}
        {step === 4 && (
          <View style={styles.stepContainer}>
            <Text style={styles.title}>¡Todo listo!</Text>
            <Text style={styles.subtitle}>
              Esta es tu credencial para entrar a Patio. Respeta las normas de la comunidad y disfruta de la conversación.
            </Text>

            {/* ID Card */}
            <View style={styles.idCard}>
              <View style={styles.idCardHeader}>
                <View style={styles.idBrandRow}>
                  <Image
                    source={require('../../assets/icon.png')}
                    style={styles.idLogoIcon}
                    resizeMode="contain"
                  />
                  <Text style={styles.idBrandTitle}>PATIO</Text>
                </View>
                <View style={[styles.idCampusBadge, { backgroundColor: currentCampus.color }]}>
                  <Text style={styles.idCampusBadgeText}>{currentCampus.name}</Text>
                </View>
              </View>

              <View style={styles.idBody}>
                <View style={[styles.idAvatarWrap, { backgroundColor: currentAvatar.bgColor }]}>
                  <Text style={styles.idAvatarEmoji}>{currentAvatar.emoji}</Text>
                </View>
                <View style={styles.idDetails}>
                  <Text style={styles.idAlias}>@{alias}</Text>
                  <Text style={styles.idFaculty} numberOfLines={2}>{selectedFaculty}</Text>
                  <Text style={styles.idRole}>Estudiante Verificado</Text>
                </View>
              </View>

              <View style={styles.idFooter}>
                <View style={styles.idRuleRow}>
                  <Ionicons name="sparkles" size={14} color={THEME.colors.primary} />
                  <Text style={styles.idRuleText}>Hermana oficial de Zaguán Granada</Text>
                </View>
              </View>
            </View>

            <View style={styles.rulesNote}>
              <Text style={styles.rulesNoteTitle}>Normas del Patio:</Text>
              <Text style={styles.rulesNoteText}>
                • Cero insultos, doxxing o acoso.{'\n'}
                • Los posts con múltiples denuncias se ocultan automáticamente.{'\n'}
                • Comparte lo que ocurre en tu facultad con buen rollo.
              </Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Sticky Bottom Action Button */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.primaryButton, (!alias.trim() && step === 1) && styles.primaryButtonDisabled]}
          onPress={handleNext}
          disabled={!alias.trim() && step === 1}
          activeOpacity={0.8}
        >
          <Text style={styles.primaryButtonText}>
            {step === 4 ? 'Entrar al Patio 🦆' : 'Continuar'}
          </Text>
          <Ionicons name={step === 4 ? 'arrow-forward-circle' : 'arrow-forward'} size={20} color={THEME.colors.white} />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.md,
    paddingVertical: THEME.spacing.sm,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: THEME.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.card,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  backBtnPlaceholder: {
    width: 40,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressDot: {
    width: 24,
    height: 6,
    borderRadius: 3,
    backgroundColor: THEME.colors.border,
  },
  progressDotActive: {
    backgroundColor: THEME.colors.primarySoft,
  },
  progressDotCurrent: {
    backgroundColor: THEME.colors.primary,
    width: 32,
  },
  scrollContent: {
    paddingHorizontal: THEME.spacing.lg,
    paddingBottom: 100,
  },
  stepContainer: {
    paddingTop: THEME.spacing.md,
  },
  heroBadge: {
    width: 64,
    height: 64,
    borderRadius: THEME.radius.lg,
    backgroundColor: THEME.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: THEME.spacing.md,
    alignSelf: 'flex-start',
  },
  heroEmoji: {
    fontSize: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: THEME.colors.text,
    letterSpacing: -0.5,
    marginBottom: THEME.spacing.xs,
  },
  subtitle: {
    fontSize: 15,
    color: THEME.colors.textSecondary,
    lineHeight: 22,
    marginBottom: THEME.spacing.xl,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
    letterSpacing: 0.8,
    marginBottom: THEME.spacing.sm,
  },
  inputCard: {
    backgroundColor: THEME.colors.card,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginBottom: THEME.spacing.lg,
    ...THEME.shadows.soft,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
    marginBottom: THEME.spacing.xs,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.background,
    borderRadius: THEME.radius.md,
    paddingHorizontal: THEME.spacing.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  inputPrefix: {
    fontSize: 18,
    fontWeight: '700',
    color: THEME.colors.primary,
    marginRight: 4,
  },
  textInput: {
    flex: 1,
    height: 48,
    fontSize: 17,
    fontWeight: '600',
    color: THEME.colors.text,
  },
  randomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: THEME.spacing.md,
    paddingVertical: THEME.spacing.xs,
    gap: 6,
  },
  randomBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.colors.primary,
  },
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F0FDF4',
    padding: THEME.spacing.md,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  privacyText: {
    flex: 1,
    fontSize: 13,
    color: '#166534',
    lineHeight: 18,
  },
  campusPillsList: {
    gap: 8,
    paddingVertical: 4,
  },
  campusPill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: THEME.radius.full,
    backgroundColor: THEME.colors.card,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  campusPillText: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  campusPillTextSelected: {
    color: THEME.colors.white,
    fontWeight: '700',
  },
  facultyList: {
    gap: 8,
  },
  facultyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.card,
    padding: 14,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 12,
  },
  facultyIndicator: {
    width: 6,
    height: 24,
    borderRadius: 3,
  },
  facultyText: {
    flex: 1,
    fontSize: 14,
    color: THEME.colors.textSecondary,
  },
  avatarPreviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.card,
    borderRadius: THEME.radius.lg,
    padding: THEME.spacing.md,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 16,
    marginBottom: THEME.spacing.md,
    ...THEME.shadows.soft,
  },
  previewAvatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewAvatarEmoji: {
    fontSize: 32,
  },
  previewInfo: {
    flex: 1,
  },
  previewName: {
    fontSize: 17,
    fontWeight: '700',
    color: THEME.colors.text,
  },
  previewTagline: {
    fontSize: 13,
    fontStyle: 'italic',
    color: THEME.colors.textSecondary,
    marginVertical: 2,
  },
  previewHandle: {
    fontSize: 12,
    color: THEME.colors.primary,
    fontWeight: '600',
  },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  avatarGridItem: {
    width: (width - THEME.spacing.lg * 2 - 10) / 2,
    backgroundColor: THEME.colors.card,
    borderRadius: THEME.radius.md,
    padding: 12,
    borderWidth: 1.5,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    gap: 8,
  },
  avatarGridItemSelected: {
    borderColor: THEME.colors.primary,
    backgroundColor: THEME.colors.primaryLight,
  },
  avatarIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarIconEmoji: {
    fontSize: 24,
  },
  avatarItemName: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
    textAlign: 'center',
  },
  idCard: {
    backgroundColor: THEME.colors.card,
    borderRadius: THEME.radius.xl,
    padding: THEME.spacing.lg,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    marginBottom: THEME.spacing.lg,
    ...THEME.shadows.medium,
  },
  idCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: THEME.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.borderSubtle,
  },
  idBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  idLogoIcon: {
    width: 24,
    height: 24,
    borderRadius: 6,
  },
  idBrandTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.colors.primary,
    letterSpacing: 1,
  },
  idCampusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.full,
  },
  idCampusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.white,
  },
  idBody: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: THEME.spacing.lg,
    gap: 16,
  },
  idAvatarWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idAvatarEmoji: {
    fontSize: 38,
  },
  idDetails: {
    flex: 1,
  },
  idAlias: {
    fontSize: 20,
    fontWeight: '800',
    color: THEME.colors.text,
  },
  idFaculty: {
    fontSize: 13,
    color: THEME.colors.textSecondary,
    marginVertical: 4,
  },
  idRole: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.primary,
    textTransform: 'uppercase',
  },
  idFooter: {
    paddingTop: THEME.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.borderSubtle,
  },
  idRuleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  idRuleText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  rulesNote: {
    backgroundColor: THEME.colors.card,
    borderRadius: THEME.radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  rulesNoteTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.text,
    marginBottom: 4,
  },
  rulesNoteText: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    lineHeight: 18,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: THEME.colors.card,
    paddingHorizontal: THEME.spacing.lg,
    paddingVertical: THEME.spacing.md,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
    ...THEME.shadows.medium,
  },
  primaryButton: {
    backgroundColor: THEME.colors.primary,
    height: 52,
    borderRadius: THEME.radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonDisabled: {
    opacity: 0.5,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.colors.white,
  },
});
