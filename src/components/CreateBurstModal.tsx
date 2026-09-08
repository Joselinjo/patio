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
  Alert,
} from 'react-native';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { createPost } from '../services/postsService';
import { BurstBgTheme } from '../types';

export interface CreateBurstModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const CreateBurstModal: React.FC<CreateBurstModalProps> = ({
  visible,
  onClose,
  onSuccess,
}) => {
  const { profile } = useProfile();
  const [content, setContent] = useState('');
  const [theme, setTheme] = useState<BurstBgTheme>('crimson');
  const [isPublishing, setIsPublishing] = useState(false);

  const handlePublish = async () => {
    if (!content.trim()) return;

    setIsPublishing(true);
    try {
      await createPost({
        authorAlias: profile?.alias || 'anon_campus',
        authorAvatarId: profile?.avatarId || 'pato-clasico',
        campusId: profile?.campusId || 'fuentenueva',
        faculty: profile?.faculty || 'Campus Universitario',
        content: content.trim(),
        bgTheme: theme,
        reactions: { cuacks: 1, fire: 0, skull: 0, coffee: 0 },
        commentsCount: 0,
        reportsCount: 0,
      });

      setContent('');
      setTheme('crimson');
      onClose();
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error('Error al publicar ráfaga:', err);
      Alert.alert('Error', 'No se pudo publicar tu ráfaga. Inténtalo de nuevo.');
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

            <Text style={styles.title}>Nuevo Cuack 🦆</Text>

            <TouchableOpacity
              style={[styles.publishBtn, (!content.trim() || isPublishing) && styles.publishBtnDisabled]}
              onPress={handlePublish}
              disabled={!content.trim() || isPublishing}
              activeOpacity={0.8}
            >
              {isPublishing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.publishText}>Soltar</Text>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.body}>
            {/* Color Theme Selector */}
            <Text style={styles.themeLabel}>ATMÓSFERA DE COLOR</Text>
            <View style={styles.themeChipsRow}>
              {(['purple', 'amber', 'crimson', 'emerald', 'blue'] as BurstBgTheme[]).map((t) => (
                <TouchableOpacity
                  key={t}
                  onPress={() => setTheme(t)}
                  style={[
                    styles.themeChip,
                    {
                      backgroundColor:
                        t === 'purple' ? '#FAF5FF' :
                        t === 'amber' ? '#FFFBEB' :
                        t === 'crimson' ? '#FFF1F2' :
                        t === 'emerald' ? '#ECFDF5' : '#EFF6FF',
                      borderColor:
                        t === 'purple' ? '#7C3AED' :
                        t === 'amber' ? '#D97706' :
                        t === 'crimson' ? '#A71930' :
                        t === 'emerald' ? '#059669' : '#2563EB',
                      borderWidth: theme === t ? 2.5 : 1,
                    },
                  ]}
                  activeOpacity={0.7}
                >
                  <Text style={styles.themeChipText}>
                    {t === 'purple' ? '🟣 Cartuja' :
                     t === 'amber' ? '🟡 Salseo' :
                     t === 'crimson' ? '🔴 Patio' :
                     t === 'emerald' ? '🟢 Ciencias' : '🔵 Tech'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Text Area */}
            <TextInput
              style={styles.textInput}
              placeholder="¿Qué se cuece en tu facultad? Escribe sin filtro (anónimo)..."
              placeholderTextColor="#94A3B8"
              multiline
              value={content}
              onChangeText={setContent}
              maxLength={280}
              autoFocus
            />

            <View style={styles.footer}>
              <Text style={styles.charCount}>{content.length}/280</Text>
              <Text style={styles.authorNotice}>
                Publicando como <Text style={{ fontWeight: '800', color: THEME.colors.primary }}>@{profile?.alias || 'pato'}</Text>
              </Text>
            </View>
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
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  cancelBtn: {
    paddingVertical: 6,
  },
  cancelText: {
    fontSize: 15,
    color: '#64748B',
    fontWeight: '600',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  publishBtn: {
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: THEME.radius.full,
    minWidth: 70,
    alignItems: 'center',
  },
  publishBtnDisabled: {
    opacity: 0.45,
  },
  publishText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14,
  },
  body: {
    padding: 20,
    flex: 1,
  },
  themeLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  themeChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  themeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
  },
  themeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  textInput: {
    flex: 1,
    fontSize: 18,
    lineHeight: 26,
    color: '#0F172A',
    textAlignVertical: 'top',
    minHeight: 180,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 14,
  },
  charCount: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  authorNotice: {
    fontSize: 13,
    color: '#64748B',
  },
});
