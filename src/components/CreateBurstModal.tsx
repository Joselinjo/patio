import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { createPost } from '../services/postsService';
import { BurstBgTheme, CampusId, PlannedEvent } from '../types';
import { CAMPUSES } from '../constants/campuses';

export interface CreateBurstModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  onPlanCreated?: (newPlan: PlannedEvent) => void;
}

const CATEGORIES = [
  { id: 'tapeo', label: '🥪 Tapeo & Cañas', theme: 'amber' as BurstBgTheme },
  { id: 'fiesta', label: '🍻 Fiesta & Noche', theme: 'crimson' as BurstBgTheme },
  { id: 'deporte', label: '⚽ Deporte & Aire Libre', theme: 'emerald' as BurstBgTheme },
  { id: 'cafe', label: '☕ Café & Charla', theme: 'purple' as BurstBgTheme },
  { id: 'cultura', label: '🎷 Cultura & Música', theme: 'blue' as BurstBgTheme },
  { id: 'estudio', label: '📚 Estudio en Grupo', theme: 'slate' as BurstBgTheme },
];

export const CreateBurstModal: React.FC<CreateBurstModalProps> = ({
  visible,
  onClose,
  onSuccess,
  onPlanCreated,
}) => {
  const { profile } = useProfile();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0].label);
  const [selectedCampus, setSelectedCampus] = useState<CampusId>(profile?.campusId || 'fuentenueva');
  const [isPrivate, setIsPrivate] = useState(false);
  const [location, setLocation] = useState('');
  const [time, setTime] = useState('');
  const [description, setDescription] = useState('');
  const [theme, setTheme] = useState<BurstBgTheme>('amber');
  const [isPublishing, setIsPublishing] = useState(false);

  const handleSelectCategory = (cat: typeof CATEGORIES[0]) => {
    setCategory(cat.label);
    setTheme(cat.theme);
  };

  const handlePublish = async () => {
    if (!title.trim() || !location.trim()) {
      Alert.alert('Campos incompletos', 'Por favor escribe al menos el título del plan y el lugar o punto de encuentro.');
      return;
    }

    setIsPublishing(true);
    try {
      const userFaculty = profile?.faculty || CAMPUSES.find((c) => c.id === selectedCampus)?.name || 'Campus Universitario';

      await createPost({
        authorAlias: profile?.alias || 'pato_organizador',
        authorAvatarId: profile?.avatarId || 'pato-clasico',
        campusId: selectedCampus,
        faculty: userFaculty,
        planTitle: title.trim(),
        planCategory: category,
        planLocation: location.trim(),
        planTime: time.trim() || 'Hoy • Al salir de clase',
        content: description.trim() || `¡Quedada para ${title.trim()}! Comenta abajo para apuntarte o coordinar.`,
        bgTheme: theme,
        reactions: { cuacks: 1, fire: 0, skull: 0, coffee: 0 },
        commentsCount: 0,
        reportsCount: 0,
        attendeesCount: 1,
      });

      if (onPlanCreated) {
        const newPlan: PlannedEvent = {
          id: `pe-user-${Date.now()}`,
          zaguanId: `zag-pub-${Date.now()}`,
          title: title.trim(),
          category: category,
          dateFormatted: 'Hoy',
          time: time.trim() || 'Hoy • Al salir de clase',
          venueName: location.trim(),
          location: location.trim(),
          price: 'A escote',
          attendingCampusDucks: 1,
          myCampus: selectedCampus,
          isConfirmedByMe: true,
          isPrivate,
          hostAlias: profile?.alias || 'Yo',
          fomoBadge: isPrivate ? '🔒 Plan de Amigos' : '🌐 Plan de la Comunidad',
          attendees: [
            {
              id: `att-me-${Date.now()}`,
              alias: profile?.alias || 'Yo',
              avatarId: profile?.avatarId || 'pato-clasico',
              faculty: userFaculty,
              campusId: selectedCampus,
              isFriend: true,
              joinedAt: 'Ahora',
            },
          ],
        };
        onPlanCreated(newPlan);
      }

      // Reset form
      setTitle('');
      setLocation('');
      setTime('');
      setDescription('');
      setIsPrivate(false);
      onClose();
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Error al publicar plan:', err);
      Alert.alert('Error', 'No se pudo publicar el plan. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.container}
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.cancelBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>

            <View style={styles.titleWrap}>
              <Text style={styles.headerTitle}>Publicar Plan</Text>
              <Text style={styles.headerSubtitle}>Para tus amigos o para toda la comunidad</Text>
            </View>

            <TouchableOpacity
              style={[styles.publishBtn, (!title.trim() || isPublishing) && styles.publishBtnDisabled]}
              onPress={handlePublish}
              disabled={!title.trim() || isPublishing}
              activeOpacity={0.8}
            >
              {isPublishing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.publishText}>Publicar</Text>
              )}
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} showsVerticalScrollIndicator={false}>
            {/* Título del plan */}
            <Text style={styles.fieldLabel}>TÍTULO DEL PLAN O QUEDADA *</Text>
            <TextInput
              style={styles.titleInput}
              placeholder="Ej: Cañas en Gonzalo Gallas tras la entrega 🍻"
              placeholderTextColor="#94A3B8"
              value={title}
              onChangeText={setTitle}
              maxLength={80}
            />

            {/* Audiencia */}
            <Text style={styles.fieldLabel}>¿PARA QUIÉN ES EL PLAN?</Text>
            <View style={styles.audienceRow}>
              <TouchableOpacity
                style={[styles.audienceOption, !isPrivate && styles.audienceOptionActive]}
                onPress={() => setIsPrivate(false)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="globe-outline"
                  size={16}
                  color={!isPrivate ? THEME.colors.primary : '#64748B'}
                />
                <Text style={[styles.audienceText, !isPrivate && styles.audienceTextActive]}>
                  Comunidad / Campus
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.audienceOption, isPrivate && styles.audienceOptionActive]}
                onPress={() => setIsPrivate(true)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="people"
                  size={16}
                  color={isPrivate ? THEME.colors.primary : '#64748B'}
                />
                <Text style={[styles.audienceText, isPrivate && styles.audienceTextActive]}>
                  Solo Amigos (Privado)
                </Text>
              </TouchableOpacity>
            </View>

            {/* Categorías */}
            <Text style={styles.fieldLabel}>TIPO DE PLAN</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
              {CATEGORIES.map((cat) => {
                const isSelected = category === cat.label;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    style={[
                      styles.categoryChip,
                      isSelected && styles.categoryChipActive,
                    ]}
                    onPress={() => handleSelectCategory(cat)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.categoryChipText, isSelected && styles.categoryChipTextActive]}>
                      {cat.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Campus Selector */}
            <Text style={styles.fieldLabel}>CAMPUS UNIVERSITARIO</Text>
            <View style={styles.campusGrid}>
              {CAMPUSES.map((c) => {
                const isSelected = selectedCampus === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={[
                      styles.campusChip,
                      isSelected && { borderColor: c.color, backgroundColor: c.color + '15' },
                    ]}
                    onPress={() => setSelectedCampus(c.id)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.campusDot, { backgroundColor: c.color }]} />
                    <Text style={[styles.campusChipText, isSelected && { color: c.color, fontWeight: '800' }]}>
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Punto de encuentro y hora */}
            <View style={styles.rowFields}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>PUNTO DE ENCUENTRO / LUGAR *</Text>
                <View style={styles.inputWithIcon}>
                  <Ionicons name="location-outline" size={17} color="#64748B" style={styles.fieldIcon} />
                  <TextInput
                    style={styles.flexInput}
                    placeholder="Ej: Paseíllos / Gonzalo Gallas"
                    placeholderTextColor="#94A3B8"
                    value={location}
                    onChangeText={setLocation}
                    maxLength={60}
                  />
                </View>
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>FECHA Y HORA</Text>
                <View style={styles.inputWithIcon}>
                  <Ionicons name="time-outline" size={17} color="#64748B" style={styles.fieldIcon} />
                  <TextInput
                    style={styles.flexInput}
                    placeholder="Ej: Hoy 20:30"
                    placeholderTextColor="#94A3B8"
                    value={time}
                    onChangeText={setTime}
                    maxLength={40}
                  />
                </View>
              </View>
            </View>

            {/* Descripción pública */}
            <Text style={styles.fieldLabel}>DETALLES / COMENTARIOS PÚBLICOS</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Explica el plan, si hay que reservar, si se aceptan amigos o cualquier detalle..."
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={4}
              value={description}
              onChangeText={setDescription}
              maxLength={400}
            />

            <View style={styles.footerNote}>
              <Ionicons name="chatbubbles-outline" size={16} color="#B45309" />
              <Text style={styles.footerNoteText}>
                Cualquier estudiante podrá ver este plan, apuntarse y dejar comentarios públicos para coordinar la quedada.
              </Text>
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
    backgroundColor: '#FFFFFF',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  cancelBtn: {
    padding: 6,
  },
  cancelText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  titleWrap: {
    alignItems: 'center',
    flex: 1,
    paddingHorizontal: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSubtitle: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 1,
  },
  publishBtn: {
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  publishBtnDisabled: {
    opacity: 0.4,
  },
  publishText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 20,
    paddingBottom: 40,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    marginBottom: 7,
    letterSpacing: 0.5,
  },
  titleInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 18,
  },
  categoryScroll: {
    gap: 8,
    paddingBottom: 18,
  },
  categoryChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  categoryChipActive: {
    borderColor: THEME.colors.primary,
    backgroundColor: '#FFF1F2',
  },
  categoryChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  categoryChipTextActive: {
    color: THEME.colors.primary,
    fontWeight: '800',
  },
  campusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  campusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  campusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  campusChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  rowFields: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  inputWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  fieldIcon: {
    marginRight: 6,
  },
  flexInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  textArea: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 13.5,
    color: '#0F172A',
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#FEF3C7',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  footerNoteText: {
    flex: 1,
    fontSize: 11.5,
    color: '#92400E',
    lineHeight: 16,
    fontWeight: '600',
  },
  audienceRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  audienceOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  audienceOptionActive: {
    borderColor: THEME.colors.primary,
    backgroundColor: THEME.colors.primaryLight,
  },
  audienceText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
  },
  audienceTextActive: {
    color: THEME.colors.primary,
    fontWeight: '800',
  },
});
