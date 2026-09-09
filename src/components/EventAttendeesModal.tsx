import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { PlannedEvent, EventAttendee } from '../types';
import { DUCK_AVATARS } from '../constants/avatars';

interface EventAttendeesModalProps {
  visible: boolean;
  event: PlannedEvent | null;
  onClose: () => void;
  onOpenChatWithAttendee?: (attendee: EventAttendee) => void;
}

export const EventAttendeesModal: React.FC<EventAttendeesModalProps> = ({
  visible,
  event,
  onClose,
  onOpenChatWithAttendee,
}) => {
  if (!event) return null;

  const attendees: EventAttendee[] = event.attendees || [];
  const friendsCount = attendees.filter((a) => a.isFriend).length;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerTitleCol}>
                <View style={styles.tagRow}>
                  <View style={styles.fomoBadge}>
                    <Ionicons name="sparkles" size={12} color="#FFFFFF" />
                    <Text style={styles.fomoBadgeText}>
                      {event.fomoBadge || `${event.attendingCampusDucks} patos confirmados`}
                    </Text>
                  </View>
                  {friendsCount > 0 && (
                    <View style={styles.friendBadge}>
                      <Ionicons name="people" size={12} color="#059669" />
                      <Text style={styles.friendBadgeText}>{friendsCount} amigos van</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.eventTitle} numberOfLines={2}>
                  {event.title}
                </Text>
                <Text style={styles.eventMeta}>
                  {event.dateFormatted} • {event.venueName}
                </Text>
              </View>

              <TouchableOpacity style={styles.closeBtn} onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Ionicons name="close" size={20} color={THEME.colors.text} />
              </TouchableOpacity>
            </View>

            {/* Sub-header text */}
            <View style={styles.subHeader}>
              <Text style={styles.subHeaderText}>
                Gente de tu campus o zona apuntada al plan. ¡Coordina para ir juntos!
              </Text>
            </View>

            {/* Attendees list */}
            <ScrollView style={styles.attendeesList} showsVerticalScrollIndicator={false}>
              {attendees.length === 0 ? (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyEmoji}>🦆</Text>
                  <Text style={styles.emptyTitle}>Sé el primero en apuntarte</Text>
                  <Text style={styles.emptySub}>
                    Confirma asistencia para que tus amigos vean que vas.
                  </Text>
                </View>
              ) : (
                attendees.map((attendee) => {
                  const avatar =
                    DUCK_AVATARS.find((a) => a.id === attendee.avatarId) || DUCK_AVATARS[0];

                  return (
                    <View key={attendee.id} style={styles.attendeeCard}>
                      <View
                        style={[styles.avatarCircle, { backgroundColor: avatar.bgColor }]}
                      >
                        <Text style={styles.avatarEmoji}>{avatar.emoji}</Text>
                      </View>

                      <View style={styles.attendeeInfo}>
                        <View style={styles.aliasRow}>
                          <Text style={styles.attendeeAlias}>@{attendee.alias}</Text>
                          {attendee.isFriend && (
                            <View style={styles.friendPill}>
                              <Text style={styles.friendPillText}>Amigo</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.attendeeFaculty} numberOfLines={1}>
                          {attendee.faculty} • {attendee.joinedAt || 'Apuntado'}
                        </Text>
                      </View>

                      {onOpenChatWithAttendee && (
                        <TouchableOpacity
                          style={styles.chatBtn}
                          onPress={() => {
                            onClose();
                            onOpenChatWithAttendee(attendee);
                          }}
                        >
                          <Ionicons name="chatbubble-ellipses" size={14} color={THEME.colors.primary} />
                          <Text style={styles.chatBtnText}>Hablar</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })
              )}
            </ScrollView>

            {/* Footer action */}
            <View style={styles.footer}>
              <TouchableOpacity style={styles.shareBtn} onPress={onClose} activeOpacity={0.85}>
                <Ionicons name="paper-plane-outline" size={16} color="#FFFFFF" />
                <Text style={styles.shareBtnText}>Invitar amigos por enlace</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  safeArea: {
    maxHeight: '85%',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 10 : 20,
    maxHeight: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerTitleCol: {
    flex: 1,
    paddingRight: 12,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  fomoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EF4444',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  fomoBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  friendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 4,
  },
  friendBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#059669',
  },
  eventTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: THEME.colors.text,
    lineHeight: 22,
  },
  eventMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
    marginTop: 3,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
  },
  subHeader: {
    paddingVertical: 10,
  },
  subHeaderText: {
    fontSize: 12.5,
    color: THEME.colors.textSecondary,
  },
  attendeesList: {
    maxHeight: 320,
  },
  attendeeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarEmoji: {
    fontSize: 22,
  },
  attendeeInfo: {
    flex: 1,
    marginLeft: 12,
  },
  aliasRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  attendeeAlias: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.colors.text,
  },
  friendPill: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  friendPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: THEME.colors.primary,
  },
  attendeeFaculty: {
    fontSize: 11.5,
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
  chatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  chatBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: THEME.colors.primary,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyEmoji: {
    fontSize: 36,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.colors.text,
  },
  emptySub: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 20,
  },
  footer: {
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  shareBtn: {
    backgroundColor: THEME.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  shareBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
