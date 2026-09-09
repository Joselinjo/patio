import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { AttendedEventBadge } from '../types';

interface EventPassportSectionProps {
  badges: AttendedEventBadge[];
}

export const EventPassportSection: React.FC<EventPassportSectionProps> = ({ badges }) => {
  return (
    <View style={styles.container}>
      {/* Passport Header */}
      <View style={styles.passportHeader}>
        <View style={styles.passportHeaderLeft}>
          <View>
            <Text style={styles.passportTitle}>Pasaporte Universitario</Text>
            <Text style={styles.passportSubtitle}>
              {badges.length} eventos vividos • Sellos conmemorativos de Granada
            </Text>
          </View>
        </View>
        <View style={styles.yearTag}>
          <Text style={styles.yearText}>CURSO 25/26</Text>
        </View>
      </View>

      {/* Badges Grid / Cards */}
      <View style={styles.badgesContainer}>
        {badges.map((badge) => (
          <View key={badge.id} style={[styles.badgeCard, { borderColor: badge.stampColor }]}>
            {/* Stamp Ribbon */}
            <View style={[styles.stampCircle, { backgroundColor: badge.stampColor }]}>
              <Text style={styles.stampEmoji}>{badge.stampEmoji}</Text>
            </View>

            <View style={styles.badgeBody}>
              <View style={styles.badgeTopRow}>
                <Text style={[styles.badgeCategory, { color: badge.stampColor }]}>
                  {badge.category.toUpperCase()}
                </Text>
                <Text style={styles.badgeDate}>{badge.dateFormatted}</Text>
              </View>

              <Text style={styles.badgeTitle}>{badge.eventTitle}</Text>
              <Text style={styles.badgeLocation}>
                <Ionicons name="location-sharp" size={11} color={THEME.colors.textMuted} />{' '}
                {badge.location}
              </Text>

              {badge.souvenirNote ? (
                <View style={styles.noteBox}>
                  <Text style={styles.noteText}>«{badge.souvenirNote}»</Text>
                </View>
              ) : null}

              {/* Companions row */}
              <View style={styles.companionsRow}>
                <Text style={styles.companionsLabel}>Fuiste con:</Text>
                <View style={styles.companionsTags}>
                  {badge.companions.map((c) => (
                    <View key={c} style={styles.companionPill}>
                      <Text style={styles.companionText}>@{c}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  passportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  passportHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  passportTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  passportSubtitle: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  yearTag: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  yearText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: 0.5,
  },
  badgesContainer: {
    gap: 12,
  },
  badgeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    position: 'relative',
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
      },
      default: {
        elevation: 2,
      },
    }),
  },
  stampCircle: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    opacity: 0.9,
  },
  stampEmoji: {
    fontSize: 18,
  },
  badgeBody: {
    paddingRight: 40,
  },
  badgeTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  badgeCategory: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  badgeDate: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.textMuted,
  },
  badgeTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.colors.text,
    lineHeight: 20,
    marginBottom: 4,
  },
  badgeLocation: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
    marginBottom: 8,
  },
  noteBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#CBD5E1',
  },
  noteText: {
    fontSize: 11.5,
    fontStyle: 'italic',
    color: THEME.colors.textSecondary,
  },
  companionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  companionsLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.textMuted,
  },
  companionsTags: {
    flexDirection: 'row',
    gap: 4,
    flexWrap: 'wrap',
  },
  companionPill: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  companionText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: THEME.colors.primary,
  },
});
