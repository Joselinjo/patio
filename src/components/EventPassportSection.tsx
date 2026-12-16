import React from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { AttendedEventBadge } from '../types';

interface EventPassportSectionProps {
  badges: AttendedEventBadge[];
}

export const EventPassportSection: React.FC<EventPassportSectionProps> = ({ badges }) => {
  const unlockedBadges = badges.filter((b) => !b.isLocked);
  const progressPercent = badges.length > 0 ? (unlockedBadges.length / badges.length) * 100 : 0;

  return (
    <View style={styles.container}>
      {/* Passport Header */}
      <View style={styles.passportHeader}>
        <View style={styles.passportHeaderTop}>
          <View style={styles.passportHeaderLeft}>
            <Text style={styles.passportTitle}>Pasaporte Universitario</Text>
            <Text style={styles.passportSubtitle}>
              {unlockedBadges.length} de {badges.length} sellos conmemorativos desbloqueados
            </Text>
          </View>
          <View style={styles.yearTag}>
            <Text style={styles.yearText}>CURSO 26/27</Text>
          </View>
        </View>

        {/* Progress bar */}
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.max(progressPercent, 4)}%` }]} />
        </View>

        {/* Ad-free Perk Notification & Exclusive Golden Duck */}
        <View style={unlockedBadges.length >= badges.length && badges.length > 0 ? styles.rewardBannerActive : styles.rewardBanner}>
          <Ionicons
            name={unlockedBadges.length >= badges.length && badges.length > 0 ? "trophy" : "gift-outline"}
            size={18}
            color={unlockedBadges.length >= badges.length && badges.length > 0 ? "#D97706" : "#7C3AED"}
          />
          <View style={{ flex: 1 }}>
            <Text style={unlockedBadges.length >= badges.length && badges.length > 0 ? styles.rewardBannerTitleActive : styles.rewardBannerTitle}>
              {unlockedBadges.length >= badges.length && badges.length > 0
                ? '¡PASAPORTE COMPLETADO: PATO DORADO + SIN ANUNCIOS!'
                : 'RECOMPENSA: SIN ANUNCIOS DE POR VIDA + PATO EXCLUSIVO'}
            </Text>
            <Text style={styles.rewardBannerSubtitle}>
              {unlockedBadges.length >= badges.length && badges.length > 0
                ? '¡Enhorabuena! Has desbloqueado el avatar del Pato Dorado VIP en tu perfil y eliminado los anuncios para siempre.'
                : `Completa los ${badges.length} sellos conmemorativos para desbloquear el Pato exclusivo  y quitar la publicidad.`}
            </Text>
          </View>
        </View>
      </View>

      {/* Badges Grid / Cards */}
      {badges.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={{ marginBottom: 12 }}>
            <Ionicons name="ribbon-outline" size={36} color="#94A3B8" />
          </View>
          <Text style={styles.emptyTitle}>Sin sellos en el pasaporte</Text>
          <Text style={styles.emptySubtitle}>
            Asiste a quedadas y planes o crea el tuyo para sellar tu pasaporte universitario de recuerdos.
          </Text>
        </View>
      ) : (
        <View style={styles.badgesContainer}>
          {badges.map((badge) => {
            const isLocked = Boolean(badge.isLocked);

            return (
              <View
                key={badge.id}
                style={[
                  styles.badgeCard,
                  isLocked ? styles.badgeCardLocked : { borderColor: badge.stampColor },
                ]}
              >
                {/* Stamp Ribbon */}
                <View
                  style={[
                    styles.stampCircle,
                    isLocked ? styles.stampCircleLocked : { backgroundColor: badge.stampColor },
                  ]}
                >
                  <Ionicons
                    name={(badge.iconName as any) || 'ribbon-outline'}
                    size={22}
                    color={isLocked ? '#94A3B8' : '#FFFFFF'}
                  />
                  {isLocked && (
                    <View style={styles.lockOverlayPill}>
                      <Ionicons name="lock-closed" size={10} color="#64748B" />
                    </View>
                  )}
                </View>

                <View style={styles.badgeBody}>
                  <View style={styles.badgeTopRow}>
                    <Text
                      style={[
                        styles.badgeCategory,
                        { color: isLocked ? '#64748B' : badge.stampColor },
                      ]}
                    >
                      {badge.category.toUpperCase()}
                    </Text>
                  </View>

                  <Text style={[styles.badgeTitle, isLocked && styles.badgeTitleLocked]}>
                    {badge.eventTitle}
                  </Text>
                  <Text style={styles.badgeLocation}>
                    <Ionicons name="location-sharp" size={11} color={THEME.colors.textMuted} />{' '}
                    {badge.location}
                  </Text>

                  {/* UNLOCKED: Souvenir note & companions */}
                  {!isLocked && badge.souvenirNote ? (
                    <View style={styles.noteBox}>
                      <Text style={styles.noteText}>«{badge.souvenirNote}»</Text>
                    </View>
                  ) : null}

                  {!isLocked && badge.companions && badge.companions.length > 0 ? (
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
                  ) : null}

                  {/* LOCKED: How to get it instruction box */}
                  {isLocked && badge.unlockRequirement ? (
                    <View style={styles.unlockGuideCard}>
                      <View style={styles.unlockGuideIcon}>
                        <Ionicons name="ribbon-outline" size={14} color="#D97706" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.unlockGuideTitle}>CÓMO CONSEGUIR ESTE SELLO</Text>
                        <Text style={styles.unlockGuideText}>{badge.unlockRequirement}</Text>
                      </View>
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  passportHeader: {
    backgroundColor: '#0F172A',
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
  },
  passportHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  passportHeaderLeft: {
    flex: 1,
  },
  passportTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  passportSubtitle: {
    fontSize: 12,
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
  progressTrack: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 3,
  },
  rewardBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F5F3FF',
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  rewardBannerActive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#DCFCE7',
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  rewardBannerTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#6D28D9',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  rewardBannerTitleActive: {
    fontSize: 11,
    fontWeight: '800',
    color: '#166534',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  rewardBannerSubtitle: {
    fontSize: 10.5,
    color: '#475569',
    lineHeight: 14,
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
  badgeCardLocked: {
    borderColor: '#E2E8F0',
    backgroundColor: '#FAFAFA',
    borderStyle: 'dashed',
  },
  stampCircle: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stampCircleLocked: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  lockOverlayPill: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 2,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  stampEmoji: {
    fontSize: 18,
  },
  badgeBody: {
    paddingRight: 42,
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
  statusPillLocked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusPillLockedText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
  },

  badgeTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.colors.text,
    lineHeight: 20,
    marginBottom: 4,
  },
  badgeTitleLocked: {
    color: '#334155',
  },
  badgeLocation: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
    marginBottom: 8,
  },
  unlockGuideCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FEF3C7',
    borderRadius: 10,
    padding: 10,
    gap: 8,
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  unlockGuideIcon: {
    marginTop: 1,
  },
  unlockGuideTitle: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  unlockGuideText: {
    fontSize: 12,
    color: '#78350F',
    lineHeight: 16,
    fontWeight: '500',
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
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 8,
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
    lineHeight: 19,
    maxWidth: 340,
  },
});

