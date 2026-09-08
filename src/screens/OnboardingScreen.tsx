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
        alias: alias.trim() || 'PatoEstudiante',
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

      {/* Header & Step progress */}
      <View style={styles.header}>
        {step > 1 ? (
          <TouchableOpacity onPress={handleBack} style={styles.backBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Ionicons name="chevron-back" size={20} color="#0F172A" />
          </TouchableOpacity>
        ) : (
          <View style={styles.backBtnPlaceholder} />
        )}

        <View style={styles.stepsWrap}>
          {[1, 2, 3, 4].map((s) => (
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
        {/* STEP 1: ALIAS */}
        {step === 1 && (
          <View style={styles.stepContainer}>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeEmoji}>🦆</Text>
            </View>
            <Text style={styles.title}>Entra al Patio</Text>
            <Text style={styles.subtitle}>
              El qué se dice y quién está en tu campus. Tu identidad real está protegida: elige tu alias anónimo.
            </Text>

            <View style={styles.inputCard}>
              <Text style={styles.inputLabel}>TU ALIAS UNIVERSITARIO</Text>
              <View style={styles.inputRow}>
                <Text style={styles.inputPrefix}>@</Text>
                <TextInput
                  style={styles.textInput}
                  value={alias}
                  onChangeText={setAlias}
                  placeholder="ej. pato_estudiante"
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
                Anonimato garantizado. Tus compañeros sólo verán este alias y tu pato.
              </Text>
            </View>
          </View>
        )}

        {/* STEP 2: CAMPUS & FACULTAD */}
        {step === 2 && (
          <View style={styles.stepContainer}>
            <Text style={styles.title}>¿Dónde estudias?</Text>
            <Text style={styles.subtitle}>
              Conéctate a la conversación de tu centro y monitoriza el aforo de tus bibliotecas.
            </Text>

            <Text style={styles.sectionLabel}>SELECCIONA TU CAMPUS</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.campusPills}>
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
                    <Text style={[styles.campusPillText, isSelected && { color: '#FFFFFF', fontWeight: '800' }]}>
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={[styles.sectionLabel, { marginTop: 24 }]}>TU FACULTAD O ESCUELA</Text>
            <View style={styles.facultyList}>
              {currentCampus.faculties.map((fac) => {
                const isSelected = selectedFaculty === fac;
                return (
                  <TouchableOpacity
                    key={fac}
                    onPress={() => setSelectedFaculty(fac)}
                    style={[
                      styles.facultyRow,
                      isSelected && { borderColor: currentCampus.color, backgroundColor: '#FFFFFF' },
                    ]}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.facultyIndicator, { backgroundColor: isSelected ? currentCampus.color : '#E2E8F0' }]} />
                    <Text style={[styles.facultyName, isSelected && { fontWeight: '700', color: '#0F172A' }]}>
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

        {/* STEP 3: ELIGE TU PATO */}
        {step === 3 && (
          <View style={styles.stepContainer}>
            <Text style={styles.title}>Elige tu Pato</Text>
            <Text style={styles.subtitle}>
              Tu avatar personal con el que publicarás y reaccionarás en Patio.
            </Text>

            {/* Live Preview Card */}
            <View style={styles.avatarPreview}>
              <View style={[styles.avatarCircleLg, { backgroundColor: currentAvatar.bgColor }]}>
                <Text style={styles.avatarEmojiLg}>{currentAvatar.emoji}</Text>
              </View>
              <View style={styles.previewMeta}>
                <Text style={styles.previewTitle}>{currentAvatar.name}</Text>
                <Text style={styles.previewSubtitle}>@{alias} • {currentCampus.name}</Text>
                <Text style={styles.previewDesc}>"{currentAvatar.tagline}"</Text>
              </View>
            </View>

            <Text style={[styles.sectionLabel, { marginTop: 16 }]}>GALERÍA DE PATOS</Text>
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
                    ]}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.avatarOptionCircle, { backgroundColor: av.bgColor }]}>
                      <Text style={styles.avatarOptionEmoji}>{av.emoji}</Text>
                    </View>
                    <View style={styles.avatarOptionInfo}>
                      <Text style={[styles.avatarOptionName, isSelected && styles.avatarOptionNameSelected]} numberOfLines={1}>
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

        {/* STEP 4: CARNET DE ACCESO */}
        {step === 4 && (
          <View style={styles.stepContainer}>
            <Text style={styles.title}>¡Credencial lista!</Text>
            <Text style={styles.subtitle}>
              Esta es tu tarjeta de estudiante en Patio. Disfruta de la conversación con buen rollo.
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
                <View style={[styles.cardPassAvatar, { backgroundColor: currentAvatar.bgColor }]}>
                  <Text style={styles.cardPassAvatarEmoji}>{currentAvatar.emoji}</Text>
                </View>
                <View style={styles.cardPassDetails}>
                  <Text style={styles.cardPassAlias}>@{alias}</Text>
                  <Text style={styles.cardPassRole}>{currentAvatar.name}</Text>
                  <Text style={styles.cardPassFaculty} numberOfLines={2}>{selectedFaculty}</Text>
                </View>
              </View>

              <View style={styles.cardPassFooter}>
                <Text style={styles.cardPassFooterText}>Hermana de la plataforma Zaguán</Text>
              </View>
            </View>

            <View style={styles.guidelinesBox}>
              <Text style={styles.guidelinesHeading}>Normas del Patio:</Text>
              <Text style={styles.guidelinesBody}>
                • Respeto y buen rollo con toda la comunidad.{'\n'}
                • Cero insultos, doxxing o acoso.{'\n'}
                • Auto-hide automático para posts con 3 denuncias.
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
            {step === 4 ? 'Entrar al Patio 🦆' : 'Continuar'}
          </Text>
          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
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
    paddingVertical: 10,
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
    gap: 6,
  },
  stepLine: {
    width: 20,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E2E8F0',
  },
  stepLineActive: {
    backgroundColor: THEME.colors.primarySoft,
  },
  stepLineCurrent: {
    backgroundColor: THEME.colors.primary,
    width: 28,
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
    marginBottom: 24,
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
    padding: 18,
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
    height: 48,
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  randomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 4,
  },
  randomBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.primary,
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
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    color: '#166534',
    lineHeight: 16,
  },
  campusPills: {
    gap: 8,
    paddingVertical: 2,
  },
  campusPill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: THEME.radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  campusPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  facultyList: {
    gap: 8,
  },
  facultyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: THEME.radius.md,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  facultyIndicator: {
    width: 4,
    height: 22,
    borderRadius: 2,
  },
  facultyName: {
    flex: 1,
    fontSize: 13,
    color: '#475569',
  },
  avatarPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: THEME.radius.xl,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    ...THEME.shadows.subtle,
  },
  avatarCircleLg: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmojiLg: {
    fontSize: 32,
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
    marginTop: 2,
  },
  previewDesc: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    fontStyle: 'italic',
  },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  avatarOption: {
    width: (width - 40 - 8) / 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    padding: 10,
    borderRadius: THEME.radius.lg,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  avatarOptionSelected: {
    borderColor: THEME.colors.primary,
    backgroundColor: THEME.colors.primaryLight,
  },
  avatarOptionCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarOptionEmoji: {
    fontSize: 18,
  },
  avatarOptionInfo: {
    flex: 1,
  },
  avatarOptionName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  avatarOptionNameSelected: {
    color: THEME.colors.primary,
  },
  avatarOptionTagline: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 1,
  },
  cardPass: {
    backgroundColor: '#FFFFFF',
    borderRadius: THEME.radius.xl,
    padding: 20,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    marginBottom: 16,
    ...THEME.shadows.medium,
  },
  cardPassHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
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
    fontSize: 14,
    fontWeight: '900',
    color: THEME.colors.primary,
    letterSpacing: 0.5,
  },
  cardPassCampus: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.full,
  },
  cardPassCampusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cardPassBody: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    gap: 16,
  },
  cardPassAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardPassAvatarEmoji: {
    fontSize: 30,
  },
  cardPassDetails: {
    flex: 1,
  },
  cardPassAlias: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  cardPassRole: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.primary,
    marginTop: 2,
  },
  cardPassFaculty: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 16,
  },
  cardPassFooter: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  cardPassFooterText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94A3B8',
  },
  guidelinesBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: THEME.radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  guidelinesHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  guidelinesBody: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  actionBtn: {
    backgroundColor: THEME.colors.primary,
    height: 50,
    borderRadius: THEME.radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionBtnDisabled: {
    opacity: 0.5,
  },
  actionBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
