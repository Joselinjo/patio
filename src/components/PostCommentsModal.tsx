import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { BurstPost, PostComment } from '../types';
import { DUCK_AVATARS } from '../constants/avatars';
import { CAMPUSES } from '../constants/campuses';
import { DuckAvatarImage } from './DuckAvatarImage';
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
  const [likedComments, setLikedComments] = useState<Record<string, boolean>>({});

  const inputRef = useRef<TextInput>(null);
  const isVerified = Boolean(
    profile?.isZaguanLinked ||
    (profile?.alias && profile.alias !== 'Invitado')
  );

  useEffect(() => {
    if (!post?.id || !visible) {
      setComments([]);
      setNewComment('');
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
    if (!isVerified) {
      if (onRequireAuth) {
        onRequireAuth();
      }
      return;
    }
    const trimmed = newComment.trim();
    if (!trimmed || !post?.id || isSending) return;

    setIsSending(true);
    setNewComment('');

    const optimisticComment: PostComment = {
      id: 'opt_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      authorAlias: profile?.alias && profile.alias !== 'Invitado' ? profile.alias : 'pato_ugr',
      authorAvatarId: profile?.avatarId || 'pato-clasico',
      campusId: profile?.campusId || 'fuentenueva',
      userRole: profile?.userRole || 'student',
      faculty: CAMPUSES.find((c) => c.id === profile?.campusId)?.name || 'Campus Universitario',
      content: trimmed,
      timeAgo: 'ahora',
      createdAt: new Date().toISOString(),
    };

    // 1. Inserción optimista al final (más reciente = abajo, estilo chat)
    setComments((prev) => [...prev, optimisticComment]);

    try {
      await addPostComment(post.id, {
        authorAlias: optimisticComment.authorAlias,
        authorAvatarId: optimisticComment.authorAvatarId,
        campusId: optimisticComment.campusId,
        userRole: optimisticComment.userRole,
        faculty: optimisticComment.faculty,
        content: trimmed,
      });
    } catch (err) {
      console.warn('Error al enviar comentario a Firestore:', err);
    } finally {
      setIsSending(false);
    }
  };

  const toggleLikeComment = (commentId: string) => {
    setLikedComments((prev) => ({
      ...prev,
      [commentId]: !prev[commentId],
    }));
  };

  if (!post) return null;

  const parentAvatar = DUCK_AVATARS.find((a) => a.id === post.authorAvatarId) || DUCK_AVATARS[0];
  const myAvatar = DUCK_AVATARS.find((a) => a.id === profile?.avatarId) || DUCK_AVATARS[0];
  const canSend = Boolean(newComment.trim()) && !isSending;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.keyboardWrap}
          >
            {/* Header estilo Twitter/X */}
            <View style={styles.topBar}>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={20} color="#0F172A" />
              </TouchableOpacity>

              <Text style={styles.topBarTitle}>Hilo del Plan</Text>
            </View>

            {/* Scroll principal con el post padre, el composer y el hilo de respuestas */}
            <ScrollView
              style={styles.scrollArea}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="always"
            >
              {/* 1. Post original con línea conectora de hilo */}
              <View style={styles.threadOriginalPost}>
                {/* Columna izquierda: Avatar + Línea vertical */}
                <View style={styles.avatarThreadColumn}>
                  <DuckAvatarImage avatar={parentAvatar} size={38} />
                  <View style={styles.threadConnectorLine} />
                </View>

                {/* Columna derecha: Detalles del post */}
                <View style={styles.postBodyColumn}>
                  <View style={styles.authorRow}>
                    <Text style={styles.authorAlias} numberOfLines={1} ellipsizeMode="tail">@{post.authorAlias}</Text>
                    <Text style={styles.dotSeparator}>·</Text>
                    <Text style={styles.postTime}>{post.timeAgo}</Text>
                  </View>
                  <Text style={styles.authorFaculty} numberOfLines={1}>
                    {CAMPUSES.find((c) => c.id === post.campusId)?.name || 'Campus Universitario'}
                  </Text>

                  {post.planTitle ? (
                    <Text style={styles.planTitleHighlight}>{post.planTitle}</Text>
                  ) : null}

                  {Boolean(post.content && post.content.trim() !== post.planTitle?.trim()) && (
                    <Text style={styles.postContentText}>{post.content}</Text>
                  )}

                  <View style={styles.replyingToTagRow}>
                    <Text style={styles.replyingToLabel}>
                      Respondiendo a <Text style={styles.replyingToTarget}>@{post.authorAlias}</Text>
                    </Text>
                  </View>
                </View>
              </View>

              {/* 2. Composer estilo Twitter/X */}
              <View style={styles.composeRow}>
                {/* Columna izquierda: Mi avatar */}
                <View style={styles.avatarComposeColumn}>
                  <DuckAvatarImage avatar={myAvatar} size={32} />
                </View>

                {/* Columna derecha: Input limpio y toolbar */}
                <View style={styles.composeBodyColumn}>
                  <TextInput
                    ref={inputRef}
                    style={styles.composeInput}
                    placeholder="Postea tu respuesta..."
                    placeholderTextColor="#94A3B8"
                    value={newComment}
                    onChangeText={(t) => {
                      if (!t) {
                        setNewComment('');
                        return;
                      }
                      if (/^[0-9@]|^(https?:\/\/)/i.test(t)) {
                        setNewComment(t);
                      } else {
                        setNewComment(t.charAt(0).toUpperCase() + t.slice(1));
                      }
                    }}
                    autoCapitalize="sentences"
                    multiline
                    maxLength={280}
                  />

                  {/* Toolbar inferior del composer */}
                  <View style={styles.composeFooterRow}>
                    <View style={styles.audienceBadge}>
                      <Ionicons name="globe-outline" size={12} color="#64748B" />
                      <Text style={styles.audienceText}>Comentario público</Text>
                    </View>

                    <View style={styles.composeActionsRight}>
                      {newComment.length > 200 && (
                        <Text style={styles.charCounter}>{280 - newComment.length}</Text>
                      )}
                      <TouchableOpacity
                        style={[styles.replyActionBtn, !canSend && styles.replyActionBtnDisabled]}
                        onPress={handleSend}
                        disabled={!canSend}
                        activeOpacity={0.8}
                      >
                        {isSending ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Text style={styles.replyActionBtnText}>Responder</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              </View>

              {/* 3. Divisor de respuestas */}
              <View style={styles.repliesDivider}>
                <Text style={styles.repliesDividerTitle}>
                  Respuestas {comments.length > 0 ? `(${comments.length})` : ''}
                </Text>
              </View>

              {/* 4. Hilo de respuestas estilo Timeline */}
              {loading ? (
                <View style={styles.centerLoading}>
                  <ActivityIndicator size="small" color={THEME.colors.primary} />
                  <Text style={styles.loadingText}>Cargando respuestas...</Text>
                </View>
              ) : comments.length === 0 ? (
                <View style={styles.emptyThread}>
                  <View style={styles.emptyIconCircle}>
                    <Ionicons name="chatbubbles-outline" size={24} color="#94A3B8" />
                  </View>
                  <Text style={styles.emptyTitle}>Aún no hay respuestas</Text>
                  <Text style={styles.emptySubtitle}>
                    Sé el primero en responder a @{post.authorAlias} y sugerir sitio o confirmar asistencia.
                  </Text>
                </View>
              ) : (
                // Renderizar de más antiguo (arriba) a más reciente (abajo), estilo hilo de chat
                [...comments].reverse().map((c) => {
                  const authorAvatar =
                    DUCK_AVATARS.find((a) => a.id === c.authorAvatarId) || DUCK_AVATARS[0];
                  const isLiked = Boolean(likedComments[c.id]);

                  return (
                    <View key={c.id} style={styles.replyTweetRow}>
                      <DuckAvatarImage avatar={authorAvatar} size={30} style={{ marginRight: 10 }} />

                      <View style={styles.replyTweetBody}>
                        <View style={styles.replyHeaderRow}>
                          <Text style={styles.replyAuthorAlias} numberOfLines={1} ellipsizeMode="tail">@{c.authorAlias}</Text>
                          <Text style={styles.dotSeparator}>·</Text>
                          <Text style={styles.replyTime}>{c.timeAgo}</Text>
                        </View>
                        <Text style={styles.replyFaculty} numberOfLines={1}>
                          {c.campusId ? (CAMPUSES.find((cmp) => cmp.id === c.campusId)?.name || 'Campus Universitario') : (c.faculty || 'Comunidad')}
                        </Text>

                        <Text style={styles.replyTweetText}>{c.content}</Text>

                        {/* Barra de acciones sutiles estilo Twitter/X */}
                        <View style={styles.replyActionIconsRow}>
                          <TouchableOpacity
                            style={styles.actionIconBtn}
                            onPress={() => {
                              setNewComment(`@${c.authorAlias} `);
                              inputRef.current?.focus();
                            }}
                            activeOpacity={0.6}
                          >
                            <Ionicons name="chatbubble-outline" size={14} color="#64748B" />
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.actionIconBtn}
                            onPress={() => toggleLikeComment(c.id)}
                            activeOpacity={0.6}
                          >
                            <Ionicons
                              name={isLiked ? 'heart' : 'heart-outline'}
                              size={15}
                              color={isLiked ? '#E11D48' : '#64748B'}
                            />
                            {isLiked && <Text style={styles.likedCountText}>1</Text>}
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: Platform.OS === 'web' ? 'center' : 'flex-end',
    alignItems: 'center',
    padding: Platform.OS === 'web' ? 16 : 0,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    maxWidth: 620,
    borderRadius: Platform.OS === 'web' ? 20 : 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: Platform.OS === 'web' ? '88%' : '94%',
    maxHeight: Platform.OS === 'web' ? 760 : '94%',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 25,
    elevation: 25,
    borderWidth: Platform.OS === 'web' ? 1 : 0,
    borderColor: '#E2E8F0',
  },
  keyboardWrap: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  topBarTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  headerReplyBtn: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    minWidth: 78,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerReplyBtnDisabled: {
    backgroundColor: '#94A3B8',
    opacity: 0.45,
  },
  headerReplyBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  scrollArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingBottom: 32,
  },
  // Original Post with Thread Line
  threadOriginalPost: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  avatarThreadColumn: {
    alignItems: 'center',
    width: 40,
    marginRight: 12,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  threadConnectorLine: {
    width: 2,
    flex: 1,
    backgroundColor: '#CBD5E1',
    marginVertical: 4,
    borderRadius: 1,
  },
  postBodyColumn: {
    flex: 1,
    paddingBottom: 12,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
    minWidth: 0,
  },
  authorAlias: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  dotSeparator: {
    fontSize: 12,
    color: '#94A3B8',
  },
  postTime: {
    fontSize: 12,
    color: '#64748B',
  },
  authorFaculty: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
    marginBottom: 6,
  },
  planTitleHighlight: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
    lineHeight: 20,
  },
  postContentText: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
    marginBottom: 8,
  },
  replyingToTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  replyingToLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  replyingToTarget: {
    color: '#2563EB',
    fontWeight: '600',
  },
  // Composer Row
  composeRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 16,
  },
  avatarComposeColumn: {
    width: 40,
    marginRight: 12,
    alignItems: 'center',
  },
  myAvatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  composeBodyColumn: {
    flex: 1,
  },
  composeInput: {
    fontSize: 15.5,
    lineHeight: 22,
    color: '#0F172A',
    minHeight: 70,
    maxHeight: 150,
    paddingTop: 6,
    paddingBottom: 8,
    paddingHorizontal: 0,
    backgroundColor: 'transparent',
    textAlignVertical: 'top',
  },
  composeFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  audienceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  audienceText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  composeActionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  charCounter: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
  },
  replyActionBtn: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
  },
  replyActionBtnDisabled: {
    backgroundColor: '#94A3B8',
    opacity: 0.4,
  },
  replyActionBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  // Divider
  repliesDivider: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#F1F5F9',
  },
  repliesDividerTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  // Timeline replies
  centerLoading: {
    paddingVertical: 36,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
  },
  emptyThread: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 320,
  },
  replyTweetRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  replyAvatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  replyTweetBody: {
    flex: 1,
  },
  replyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
    minWidth: 0,
  },
  replyAuthorAlias: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
  },
  replyTime: {
    fontSize: 11.5,
    color: '#94A3B8',
  },
  replyFaculty: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
    marginBottom: 4,
  },
  replyTweetText: {
    fontSize: 14,
    color: '#1E293B',
    lineHeight: 20,
    marginBottom: 8,
  },
  replyActionIconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    marginTop: 2,
  },
  actionIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  likedCountText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#E11D48',
  },
});
