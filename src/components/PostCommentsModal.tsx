import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { BurstPost, PostComment } from '../types';
import { DUCK_AVATARS } from '../constants/avatars';
import { subscribeToPostComments, addPostComment } from '../services/postsService';

interface PostCommentsModalProps {
  visible: boolean;
  post: BurstPost | null;
  onClose: () => void;
  onRequireAuth?: () => void;
}

export const PostCommentsModal: React.FC<PostCommentsModalProps> = ({
  visible,
  post,
  onClose,
  onRequireAuth,
}) => {
  const { profile } = useProfile();
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState('');
  const [isSending, setIsSending] = useState(false);

  const isVerified = Boolean(profile?.isUgrVerified);

  useEffect(() => {
    if (!post?.id || !visible) {
      setComments([]);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToPostComments(
      post.id,
      (liveComments) => {
        setComments(liveComments);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [post?.id, visible]);

  const handleSend = async () => {
    if (!newComment.trim() || !post?.id || isSending) return;

    if (!isVerified) {
      if (onRequireAuth) onRequireAuth();
      return;
    }

    setIsSending(true);
    try {
      await addPostComment(post.id, {
        authorAlias: profile?.alias || 'pato_ugr',
        authorAvatarId: profile?.avatarId || 'pato-clasico',
        faculty: profile?.faculty || 'Comunidad Patio',
        content: newComment.trim(),
      });
      setNewComment('');
    } catch (err) {
      console.warn('Error al enviar comentario:', err);
    } finally {
      setIsSending(false);
    }
  };

  if (!post) return null;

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
            <View style={styles.headerLeft}>
              <Text style={styles.headerTitle}>Comentarios del Plan 💬</Text>
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {post.planTitle || post.content}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={22} color="#0F172A" />
            </TouchableOpacity>
          </View>

          {/* Comments List */}
          <ScrollView
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {loading ? (
              <View style={styles.centerLoading}>
                <ActivityIndicator size="small" color={THEME.colors.primary} />
                <Text style={styles.loadingText}>Cargando comentarios...</Text>
              </View>
            ) : comments.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyEmoji}>🦆💬</Text>
                <Text style={styles.emptyTitle}>Sin comentarios aún</Text>
                <Text style={styles.emptySubtitle}>
                  Sé el primero en preguntar, sugerir sitio o confirmar tu asistencia.
                </Text>
              </View>
            ) : (
              comments.map((c) => {
                const authorAvatar =
                  DUCK_AVATARS.find((a) => a.id === c.authorAvatarId) || DUCK_AVATARS[0];
                return (
                  <View key={c.id} style={styles.commentRow}>
                    <View
                      style={[
                        styles.commentAvatar,
                        { backgroundColor: authorAvatar.bgColor },
                      ]}
                    >
                      <Text style={styles.commentAvatarEmoji}>{authorAvatar.emoji}</Text>
                    </View>
                    <View style={styles.commentBubble}>
                      <View style={styles.commentMetaRow}>
                        <Text style={styles.commentAuthor}>@{c.authorAlias}</Text>
                        <Text style={styles.commentDot}>•</Text>
                        <Text style={styles.commentFaculty} numberOfLines={1}>
                          {c.faculty}
                        </Text>
                        <Text style={styles.commentTime}>{c.timeAgo}</Text>
                      </View>
                      <Text style={styles.commentText}>{c.content}</Text>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>

          {/* Input Footer */}
          <View style={styles.inputBar}>
            <TextInput
              style={styles.textInput}
              placeholder={
                isVerified
                  ? 'Añadir un comentario público al plan...'
                  : 'Crea tu cuenta para comentar este plan'
              }
              placeholderTextColor="#94A3B8"
              value={newComment}
              onChangeText={setNewComment}
              multiline
              maxLength={280}
            />
            <TouchableOpacity
              style={[
                styles.sendBtn,
                (!newComment.trim() || isSending) && styles.sendBtnDisabled,
              ]}
              onPress={handleSend}
              disabled={!newComment.trim() || isSending}
              activeOpacity={0.8}
            >
              {isSending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
              )}
            </TouchableOpacity>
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
  headerLeft: {
    flex: 1,
    paddingRight: 10,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
  },
  listContent: {
    padding: 16,
    gap: 12,
    flexGrow: 1,
  },
  centerLoading: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 30,
  },
  emptyEmoji: {
    fontSize: 40,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  commentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  commentAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentAvatarEmoji: {
    fontSize: 17,
  },
  commentBubble: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  commentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  commentAuthor: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  commentDot: {
    fontSize: 10,
    color: '#94A3B8',
  },
  commentFaculty: {
    fontSize: 11,
    color: '#64748B',
    flex: 1,
  },
  commentTime: {
    fontSize: 10.5,
    color: '#94A3B8',
  },
  commentText: {
    fontSize: 13.5,
    color: '#1E293B',
    lineHeight: 19,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 10,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 13.5,
    color: '#0F172A',
    maxHeight: 90,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.4,
  },
});
