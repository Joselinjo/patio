import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { useAuth } from '../context/AuthContext';
import { INITIAL_PLANNED_EVENTS, INITIAL_DIRECT_CHATS } from '../constants/plannedEvents';
import { PlannedEvent, DirectChat, ChatMessage } from '../types';
import { DUCK_AVATARS } from '../constants/avatars';
import { CAMPUSES } from '../constants/campuses';
import {
  subscribeToMyPlannedEvents,
  fetchPopularZaguanEvents,
} from '../services/zaguanEventsService';
import { ZaguanAuthModal } from '../components/ZaguanAuthModal';
import { StudentRegistrationModal } from '../components/StudentRegistrationModal';

interface PlansAndChatsScreenProps {
  initialMode?: 'attending' | 'chats';
}

export const PlansAndChatsScreen: React.FC<PlansAndChatsScreenProps> = ({ initialMode = 'attending' }) => {
  const { profile } = useProfile();
  const { currentUser, isLoggedIn } = useAuth();
  const isUgrVerified = Boolean(profile?.isUgrVerified);

  const [activeMode, setActiveMode] = useState<'attending' | 'chats'>(initialMode);

  useEffect(() => {
    if (initialMode) {
      setActiveMode(initialMode);
    }
  }, [initialMode]);
  const [plannedEvents, setPlannedEvents] = useState<PlannedEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [directChats, setDirectChats] = useState<DirectChat[]>([]);

  // Auth & Verification Modals
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showUgrVerifyModal, setShowUgrVerifyModal] = useState(false);

  // Active chat modal state
  const [selectedChat, setSelectedChat] = useState<DirectChat | null>(null);
  const [inputText, setInputText] = useState('');

  const displayedEvents = isLoggedIn ? plannedEvents : plannedEvents.slice(0, 2);
  const hiddenEventsCount = Math.max(0, plannedEvents.length - 2);

  useEffect(() => {
    setLoadingEvents(true);

    if (isLoggedIn && currentUser?.uid) {
      // Suscripción en tiempo real a los eventos confirmados por este usuario en Zaguán
      const unsubscribe = subscribeToMyPlannedEvents(
        currentUser.uid,
        profile?.campusId,
        (events) => {
          setPlannedEvents(events);
          setLoadingEvents(false);
        },
        (err) => {
          console.warn('Error en suscripción de eventos planeados:', err);
          setLoadingEvents(false);
        }
      );
      return () => unsubscribe();
    } else {
      // Si no ha iniciado sesión, cargamos planes activos de Zaguán para mostrar como sugerencia
      fetchPopularZaguanEvents(profile?.campusId).then((pop) => {
        if (pop && pop.length > 0) {
          setPlannedEvents(pop);
        } else {
          setPlannedEvents(INITIAL_PLANNED_EVENTS);
        }
        setLoadingEvents(false);
      });
    }
  }, [isLoggedIn, currentUser?.uid, profile?.campusId]);

  const handleSendMessage = () => {
    if (!inputText.trim() || !selectedChat) return;

    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      senderAlias: profile?.alias || 'Yo',
      text: inputText.trim(),
      timestamp: 'Ahora',
      isMe: true,
    };

    const updatedMessages = [...selectedChat.messages, newMsg];
    const updatedChat: DirectChat = {
      ...selectedChat,
      lastMessage: newMsg.text,
      lastMessageTime: 'Ahora',
      unreadCount: 0,
      messages: updatedMessages,
    };

    setSelectedChat(updatedChat);
    setDirectChats((prev) =>
      prev.map((c) => (c.id === selectedChat.id ? updatedChat : c))
    );
    setInputText('');
  };

  const handleOrganizeMeetup = (event: PlannedEvent) => {
    if (!isLoggedIn) {
      setShowAuthModal(true);
      return;
    }

    if (!profile?.isUgrVerified) {
      setShowUgrVerifyModal(true);
      return;
    }

    Alert.alert(
      'Organizar quedada en Patio',
      `¿Quieres publicar en el feed de Patio una convocatoria para ir a "${event.title}" con estudiantes de tu campus?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Publicar convocatoria 🦆',
          onPress: () => {
            Alert.alert('¡Convocatoria lanzada!', 'Tu plan se ha compartido de forma anónima en el Patio de tu campus.');
          },
        },
      ]
    );
  };

  const handleFindPeople = (event: PlannedEvent) => {
    if (!isLoggedIn) {
      setShowAuthModal(true);
      return;
    }

    if (!profile?.isUgrVerified) {
      setShowUgrVerifyModal(true);
      return;
    }

    Alert.alert(
      `Estudiantes en "${event.title}"`,
      `Hay ${event.attendingCampusDucks} patos de tu zona que tienen planeado ir. ¿Quieres abrir un chat con uno de ellos?`,
      [
        { text: 'Cerrar', style: 'cancel' },
        {
          text: 'Abrir chat anónimo',
          onPress: () => {
            if (directChats.length > 0) {
              setActiveMode('chats');
              setSelectedChat(directChats[0]);
            } else {
              Alert.alert('Nuevo chat privado', `Has iniciado una conversación anónima sobre "${event.title}". Puedes gestionarla en la pestaña Mensajes.`);
              setActiveMode('chats');
            }
          },
        },
      ]
    );
  };

  const handleOpenChat = (chat: DirectChat) => {
    if (!profile?.isUgrVerified) {
      setShowUgrVerifyModal(true);
      return;
    }
    setSelectedChat(chat);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>
            {Platform.OS === 'web'
              ? activeMode === 'attending'
                ? 'Planes & Quedadas'
                : 'Tus Mensajes Privados'
              : 'Mis Conexiones'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {Platform.OS === 'web'
              ? activeMode === 'attending'
                ? 'EVENTOS CONFIRMADOS EN TU CIUDAD'
                : 'CHATS DE TÚ A TÚ'
              : 'EVENTOS Y CHATS'}
          </Text>
        </View>

        {activeMode === 'attending' && (
          <TouchableOpacity
            style={[styles.zaguanBadge, isLoggedIn && styles.zaguanBadgeConnected]}
            onPress={() => setShowAuthModal(true)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={isLoggedIn ? 'checkmark-circle' : 'link-outline'}
              size={13}
              color={isLoggedIn ? '#FFFFFF' : THEME.colors.primary}
            />
            <Text style={[styles.zaguanBadgeText, isLoggedIn && styles.zaguanBadgeConnectedText]}>
              {isLoggedIn ? `Zaguán: ${currentUser?.email?.split('@')[0]}` : 'Conectar Zaguán'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Dual Toggle Segment (Planeado vs. Mensajes) - Solo en Móvil; en Web son secciones separadas del menú lateral */}
      {Platform.OS !== 'web' && (
        <View style={styles.toggleContainer}>
          <TouchableOpacity
            style={[styles.toggleBtn, activeMode === 'attending' && styles.toggleBtnActive]}
            onPress={() => setActiveMode('attending')}
            activeOpacity={0.8}
          >
            <View style={styles.toggleBtnContent}>
              <Ionicons
                name={activeMode === 'attending' ? 'calendar' : 'calendar-outline'}
                size={17}
                color={activeMode === 'attending' ? THEME.colors.primary : '#64748B'}
              />
              <Text style={[styles.toggleLabel, activeMode === 'attending' && styles.toggleLabelActive]}>
                Planeado
              </Text>
              <View style={[styles.badgePill, activeMode === 'attending' && styles.badgePillActive]}>
                <Text style={[styles.badgeText, activeMode === 'attending' && styles.badgeTextActive]}>
                  {plannedEvents.length}
                </Text>
              </View>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.toggleBtn, activeMode === 'chats' && styles.toggleBtnActive]}
            onPress={() => {
              if (!isUgrVerified) {
                setShowUgrVerifyModal(true);
              } else {
                setActiveMode('chats');
              }
            }}
            activeOpacity={0.8}
          >
            <View style={styles.toggleBtnContent}>
              <Ionicons
                name={activeMode === 'chats' ? 'chatbubbles' : 'chatbubbles-outline'}
                size={17}
                color={activeMode === 'chats' ? THEME.colors.primary : '#64748B'}
              />
              <Text style={[styles.toggleLabel, activeMode === 'chats' && styles.toggleLabelActive]}>
                Mensajes
              </Text>
              <View style={[styles.badgePill, activeMode === 'chats' && styles.badgePillActive]}>
                <Text style={[styles.badgeText, activeMode === 'chats' && styles.badgeTextActive]}>
                  {isUgrVerified ? directChats.length : '🔒'}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* MODE 1: PLANEADO (ZAGUÁN EVENTS & MEETUPS) */}
      {activeMode === 'attending' && (
        <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          {!isLoggedIn ? (
            <TouchableOpacity
              style={styles.connectPromoCard}
              onPress={() => setShowAuthModal(true)}
              activeOpacity={0.8}
            >
              <View style={styles.connectPromoLeft}>
                <View style={styles.connectPromoHeaderRow}>
                  <View style={styles.promoZaguanTag}>
                    <Text style={styles.promoZaguanTagText}>ZAGUÁN SYNC</Text>
                  </View>
                  <Text style={styles.connectPromoTitle}>¿Asistes a eventos en tu ciudad?</Text>
                </View>
                <Text style={styles.connectPromoDesc}>
                  Inicia sesión con tu cuenta real de Zaguán para cargar automáticamente tus planes y ver con quién puedes coincidir.
                </Text>
              </View>
              <View style={styles.connectPromoBtn}>
                <Text style={styles.connectPromoBtnText}>Vincular</Text>
                <Ionicons name="chevron-forward" size={14} color="#FFFFFF" />
              </View>
            </TouchableOpacity>
          ) : (
            <View style={styles.syncNotice}>
              <Ionicons name="checkmark-circle" size={16} color="#10B981" />
              <Text style={styles.syncNoticeText}>
                Sincronizado con tu cuenta <Text style={{ fontWeight: '700', color: '#0F172A' }}>{currentUser?.email}</Text>. Los planes marcados con asistencia en Zaguán aparecen aquí en vivo.
              </Text>
            </View>
          )}

          {loadingEvents ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={THEME.colors.primary} />
              <Text style={styles.loadingText}>Cargando eventos sincronizados...</Text>
            </View>
          ) : plannedEvents.length === 0 ? (
            <View style={styles.emptyEventsContainer}>
              <Text style={styles.emptyEmoji}>🎪</Text>
              <Text style={styles.emptyTitle}>
                {isLoggedIn ? 'No tienes eventos confirmados en Zaguán' : 'Sin eventos planeados'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {isLoggedIn
                  ? 'Abre Zaguán y marca "Asistiré" en los eventos culturales, conciertos o fiestas que te interesen para organizarte aquí con compas.'
                  : 'Inicia sesión con tu cuenta de Zaguán para ver aquí los eventos a los que asistes.'}
              </Text>
              {!isLoggedIn && (
                <TouchableOpacity
                  style={styles.emptyActionBtn}
                  onPress={() => setShowAuthModal(true)}
                >
                  <Ionicons name="link-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.emptyActionBtnText}>Conectar cuenta de Zaguán</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null}

          {displayedEvents.map((evt) => (
            <View key={evt.id} style={styles.eventCard}>
              <View style={styles.eventCardHeader}>
                <View style={styles.categoryBadge}>
                  <Text style={styles.categoryText}>{evt.category}</Text>
                </View>
                <Text style={styles.eventPrice}>{evt.price}</Text>
              </View>

              <Text style={styles.eventTitle}>{evt.title}</Text>

              <View style={styles.eventMetaRow}>
                <Ionicons name="calendar-outline" size={14} color="#64748B" />
                <Text style={styles.eventMetaText}>{evt.dateFormatted} • {evt.time}</Text>
              </View>

              <View style={styles.eventMetaRow}>
                <Ionicons name="location-outline" size={14} color="#64748B" />
                <Text style={styles.eventMetaText}>{evt.venueName} ({evt.location})</Text>
              </View>

              {/* Campus Peer Radar */}
              <View style={styles.peerBanner}>
                <Text style={styles.peerEmoji}>🦆</Text>
                <Text style={styles.peerText}>
                  <Text style={{ fontWeight: '800', color: THEME.colors.primary }}>
                    {evt.attendingCampusDucks} estudiantes
                  </Text>{' '}
                  de tu zona tienen previsto ir
                </Text>
              </View>

              {/* Action Buttons */}
              <View style={styles.eventActions}>
                <TouchableOpacity
                  style={styles.actionPrimaryBtn}
                  onPress={() => handleOrganizeMeetup(evt)}
                  activeOpacity={0.8}
                >
                  <Ionicons name="megaphone-outline" size={15} color="#FFFFFF" />
                  <Text style={styles.actionPrimaryText}>Organizar quedada</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionSecondaryBtn}
                  onPress={() => handleFindPeople(evt)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="people-outline" size={15} color="#0F172A" />
                  <Text style={styles.actionSecondaryText}>Ver gente</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {!isLoggedIn && (
            <View style={styles.zaguanTierCard}>
              <View style={styles.zaguanTierTag}>
                <Text style={styles.zaguanTierTagText}>ACCESO EXCLUSIVO ZAGUÁN</Text>
              </View>
              <Text style={styles.zaguanTierTitle}>Instala Zaguán para visibilidad total</Text>
              <Text style={styles.zaguanTierDesc}>
                Tan solo los usuarios que instalen y creen cuenta en Zaguán tienen visibilidad total de los eventos a los que asisten, lista completa de compañeros que van al mismo plan y organización de quedadas universitarias.
              </Text>
              <TouchableOpacity
                style={styles.zaguanTierBtn}
                onPress={() => setShowAuthModal(true)}
                activeOpacity={0.8}
              >
                <Ionicons name="link-outline" size={17} color="#FFFFFF" />
                <Text style={styles.zaguanTierBtnText}>Conectar cuenta de Zaguán</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}

      {/* MODE 2: MENSAJES (CHATS PERSONALES DE TÚ A TÚ) */}
      {activeMode === 'chats' && (
        <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
          {!isUgrVerified ? (
            <View style={styles.lockedChatsCard}>
              <View style={styles.lockedChatsIconCircle}>
                <Ionicons name="chatbubbles-outline" size={32} color={THEME.colors.primary} />
              </View>
              <Text style={styles.lockedChatsTitle}>Mensajes privados de tú a tú</Text>
              <Text style={styles.lockedChatsSubtitle}>
                Los chats directos están reservados para estudiantes universitarios verificados. Crea tu cuenta para conectar con compañeros en privado.
              </Text>
              <TouchableOpacity
                style={styles.lockedChatsBtn}
                onPress={() => setShowUgrVerifyModal(true)}
                activeOpacity={0.85}
              >
                <Ionicons name="sparkles" size={17} color="#FFFFFF" />
                <Text style={styles.lockedChatsBtnText}>Crear cuenta de estudiante</Text>
              </TouchableOpacity>
            </View>
          ) : directChats.length === 0 ? (
            <View style={styles.emptyChatsCard}>
              <Text style={{ fontSize: 36, marginBottom: 12 }}>💬</Text>
              <Text style={styles.emptyChatsTitle}>Sin conversaciones activas</Text>
              <Text style={styles.emptyChatsSubtitle}>
                Aún no tienes chats abiertos. Puedes conectar en privado con otros estudiantes desde los eventos planeados.
              </Text>
            </View>
          ) : (
            <>
              <Text style={styles.chatsHeading}>CONVERSACIONES PRIVADAS</Text>

              {directChats.map((chat) => {
                const avatar = DUCK_AVATARS.find((a) => a.id === chat.recipientAvatarId) || DUCK_AVATARS[0];

                return (
                  <TouchableOpacity
                    key={chat.id}
                    style={styles.chatRow}
                    onPress={() => handleOpenChat(chat)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.chatAvatar, { backgroundColor: avatar.bgColor }]}>
                      <Text style={styles.chatAvatarEmoji}>{avatar.emoji}</Text>
                    </View>

                    <View style={styles.chatInfo}>
                      <View style={styles.chatInfoTop}>
                        <Text style={styles.chatAlias}>@{chat.recipientAlias}</Text>
                        <Text style={styles.chatTime}>{chat.lastMessageTime}</Text>
                      </View>

                      {chat.relatedEventTitle ? (
                        <View style={styles.eventPill}>
                          <Ionicons name="calendar" size={10} color={THEME.colors.primary} />
                          <Text style={styles.eventPillText} numberOfLines={1}>{chat.relatedEventTitle}</Text>
                        </View>
                      ) : null}

                      <Text style={styles.chatLastMessage} numberOfLines={1}>
                        {chat.lastMessage}
                      </Text>
                    </View>

                    {chat.unreadCount > 0 && (
                      <View style={styles.unreadDot} />
                    )}
                  </TouchableOpacity>
                );
              })}

              <View style={styles.chatPrivacyNote}>
                <Ionicons name="lock-closed-outline" size={14} color="#64748B" />
                <Text style={styles.chatPrivacyText}>
                  Los chats son de tú a tú y están protegidos por el anonimato de Patio.
                </Text>
              </View>
            </>
          )}
        </ScrollView>
      )}

      {/* 1-TO-1 CHAT MODAL */}
      <Modal
        visible={Boolean(selectedChat)}
        animationType="slide"
        onRequestClose={() => setSelectedChat(null)}
      >
        <SafeAreaView style={styles.modalSafe}>
          {selectedChat && (
            <KeyboardAvoidingView
              style={styles.chatContainer}
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
              {/* Chat Window Header */}
              <View style={styles.chatHeader}>
                <TouchableOpacity
                  onPress={() => setSelectedChat(null)}
                  style={styles.chatBackBtn}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                  <Ionicons name="chevron-back" size={22} color="#0F172A" />
                </TouchableOpacity>

                <View style={styles.chatRecipientHeader}>
                  <Text style={styles.chatRecipientAlias}>@{selectedChat.recipientAlias}</Text>
                  <Text style={styles.chatRecipientFaculty}>{selectedChat.recipientFaculty}</Text>
                </View>

                <TouchableOpacity
                  onPress={() => Alert.alert('Opciones de chat', '¿Deseas bloquear o reportar este usuario?', [{ text: 'Cancelar' }, { text: 'Reportar', style: 'destructive' }])}
                  style={styles.chatMenuBtn}
                >
                  <Ionicons name="ellipsis-vertical" size={18} color="#64748B" />
                </TouchableOpacity>
              </View>

              {/* Related Event Notice if any */}
              {selectedChat.relatedEventTitle && (
                <View style={styles.chatEventNotice}>
                  <Ionicons name="calendar-outline" size={13} color={THEME.colors.primary} />
                  <Text style={styles.chatEventNoticeText}>
                    Hablando sobre: <Text style={{ fontWeight: '700' }}>{selectedChat.relatedEventTitle}</Text>
                  </Text>
                </View>
              )}

              {/* Message History */}
              <ScrollView contentContainerStyle={styles.messagesList} showsVerticalScrollIndicator={false}>
                {selectedChat.messages.map((m) => (
                  <View
                    key={m.id}
                    style={[
                      styles.msgBubble,
                      m.isMe ? styles.msgBubbleMe : styles.msgBubbleOther,
                    ]}
                  >
                    <Text style={[styles.msgText, m.isMe && styles.msgTextMe]}>
                      {m.text}
                    </Text>
                    <Text style={[styles.msgTime, m.isMe && styles.msgTimeMe]}>
                      {m.timestamp}
                    </Text>
                  </View>
                ))}
              </ScrollView>

              {/* Chat Input Bar */}
              <View style={styles.chatInputBar}>
                <TextInput
                  style={styles.chatTextInput}
                  value={inputText}
                  onChangeText={setInputText}
                  placeholder={`Mensaje a @${selectedChat.recipientAlias}...`}
                  placeholderTextColor="#94A3B8"
                  multiline
                />
                <TouchableOpacity
                  style={[styles.chatSendBtn, !inputText.trim() && styles.chatSendBtnDisabled]}
                  onPress={handleSendMessage}
                  disabled={!inputText.trim()}
                >
                  <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            </KeyboardAvoidingView>
          )}
        </SafeAreaView>
      </Modal>

      {/* ZAGUÁN ACCOUNT LINK MODAL */}
      <ZaguanAuthModal
        visible={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />

      {/* STUDENT REGISTRATION MODAL */}
      <StudentRegistrationModal
        visible={showUgrVerifyModal}
        onClose={() => setShowUgrVerifyModal(false)}
        reason="chat"
      />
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  zaguanBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    borderWidth: 1,
    borderColor: THEME.colors.primarySoft,
    gap: 5,
  },
  zaguanBadgeConnected: {
    backgroundColor: '#059669',
    borderColor: '#047857',
  },
  zaguanBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.colors.primary,
  },
  zaguanBadgeConnectedText: {
    color: '#FFFFFF',
  },
  connectPromoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#FCA5A5',
    ...THEME.shadows.soft,
  },
  connectPromoLeft: {
    flex: 1,
    paddingRight: 12,
  },
  connectPromoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  promoZaguanTag: {
    backgroundColor: '#A71930',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  promoZaguanTagText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  connectPromoTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  connectPromoDesc: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
  },
  connectPromoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#A71930',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 4,
  },
  connectPromoBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  emptyEventsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginVertical: 12,
  },
  emptyEmoji: {
    fontSize: 36,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  emptyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#A71930',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    gap: 6,
  },
  emptyActionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  zaguanTierCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    marginVertical: 14,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FECDD3',
    ...THEME.shadows.medium,
  },
  zaguanTierTag: {
    backgroundColor: '#A71930',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 10,
  },
  zaguanTierTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  zaguanTierTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 8,
    textAlign: 'center',
  },
  zaguanTierDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
    paddingHorizontal: 8,
  },
  zaguanTierBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#A71930',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 14,
    gap: 8,
    width: '100%',
    ...THEME.shadows.soft,
  },
  zaguanTierBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 10,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: THEME.radius.md,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  toggleBtnActive: {
    backgroundColor: THEME.colors.primaryLight,
    borderWidth: 1,
    borderColor: THEME.colors.primarySoft,
  },
  toggleBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  toggleLabelActive: {
    color: THEME.colors.primary,
    fontWeight: '800',
  },
  badgePill: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: THEME.radius.full,
  },
  badgePillActive: {
    backgroundColor: THEME.colors.primary,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  badgeTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 40,
  },
  syncNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: THEME.radius.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  syncNoticeText: {
    flex: 1,
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  eventCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: THEME.radius.xl,
    padding: 18,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    ...THEME.shadows.subtle,
  },
  eventCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: THEME.radius.full,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
  },
  eventPrice: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.colors.primary,
  },
  eventTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
    marginBottom: 10,
  },
  eventMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 5,
  },
  eventMetaText: {
    fontSize: 12,
    color: '#64748B',
  },
  peerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: THEME.radius.md,
    marginTop: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  peerEmoji: {
    fontSize: 14,
  },
  peerText: {
    fontSize: 12,
    color: '#0F172A',
  },
  eventActions: {
    flexDirection: 'row',
    gap: 10,
  },
  actionPrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.colors.primary,
    height: 42,
    borderRadius: THEME.radius.md,
  },
  actionPrimaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 16,
    height: 42,
    borderRadius: THEME.radius.md,
  },
  actionSecondaryText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  chatsHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94A3B8',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: THEME.radius.lg,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
    ...THEME.shadows.subtle,
  },
  chatAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatAvatarEmoji: {
    fontSize: 22,
  },
  chatInfo: {
    flex: 1,
  },
  chatInfoTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  chatAlias: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  chatTime: {
    fontSize: 11,
    color: '#94A3B8',
  },
  eventPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  eventPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.colors.primary,
    maxWidth: 220,
  },
  chatLastMessage: {
    fontSize: 13,
    color: '#64748B',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: THEME.colors.primary,
  },
  chatPrivacyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  chatPrivacyText: {
    fontSize: 12,
    color: '#64748B',
  },
  modalSafe: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  chatContainer: {
    flex: 1,
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  chatBackBtn: {
    padding: 4,
  },
  chatRecipientHeader: {
    alignItems: 'center',
  },
  chatRecipientAlias: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  chatRecipientFaculty: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  chatMenuBtn: {
    padding: 4,
  },
  chatEventNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#FECDD3',
  },
  chatEventNoticeText: {
    fontSize: 12,
    color: '#0F172A',
  },
  messagesList: {
    padding: 16,
    gap: 12,
  },
  msgBubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: THEME.radius.lg,
  },
  msgBubbleMe: {
    alignSelf: 'flex-end',
    backgroundColor: THEME.colors.primary,
    borderBottomRightRadius: 4,
  },
  msgBubbleOther: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    borderBottomLeftRadius: 4,
  },
  msgText: {
    fontSize: 14,
    color: '#0F172A',
    lineHeight: 20,
  },
  msgTextMe: {
    color: '#FFFFFF',
  },
  msgTime: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  msgTimeMe: {
    color: 'rgba(255,255,255,0.7)',
  },
  chatInputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 10,
    backgroundColor: '#FFFFFF',
  },
  chatTextInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    backgroundColor: '#F8FAFC',
    borderRadius: THEME.radius.full,
    paddingHorizontal: 16,
    paddingVertical: 8,
    fontSize: 14,
    color: '#0F172A',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chatSendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatSendBtnDisabled: {
    opacity: 0.4,
  },
  lockedChatsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: THEME.radius.xl,
    padding: 24,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    marginTop: 20,
    ...THEME.shadows.soft,
  },
  lockedChatsIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  lockedChatsTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 8,
    textAlign: 'center',
  },
  lockedChatsSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  lockedChatsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 20,
    gap: 8,
    width: '100%',
    ...THEME.shadows.soft,
  },
  lockedChatsBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  emptyChatsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: THEME.radius.xl,
    padding: 32,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    marginTop: 24,
  },
  emptyChatsTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 6,
  },
  emptyChatsSubtitle: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
});
