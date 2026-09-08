import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { UGR_LIBRARIES, getStatusDetails, getTotalDucksInLibraries } from '../constants/libraries';
import { CAMPUSES } from '../constants/campuses';
import { Library, LibraryOccupancyStatus } from '../types';
import { useProfile } from '../context/ProfileContext';
import {
  subscribeToLibraries,
  reportLibraryOccupancy,
  toggleLibraryCheckIn,
} from '../services/librariesService';
import { StudentRegistrationModal } from '../components/StudentRegistrationModal';

interface RadarScreenProps {
  selectedCampusFilter?: string;
  onSelectCampusFilter?: (campusId: string) => void;
}

export const RadarScreen: React.FC<RadarScreenProps> = ({
  selectedCampusFilter,
  onSelectCampusFilter,
}) => {
  const { profile, saveProfile } = useProfile();
  const [libraries, setLibraries] = useState<Library[]>(UGR_LIBRARIES);
  const [selectedCampus, setSelectedCampus] = useState<string>(selectedCampusFilter || 'all');

  useEffect(() => {
    if (selectedCampusFilter !== undefined) {
      setSelectedCampus(selectedCampusFilter || 'all');
    }
  }, [selectedCampusFilter]);

  const handleSelectCampus = (campusId: string) => {
    setSelectedCampus(campusId);
    if (onSelectCampusFilter) {
      onSelectCampusFilter(campusId);
    }
  };
  const [showVerifyModal, setShowVerifyModal] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToLibraries((liveLibs) => {
      setLibraries(liveLibs);
    });
    return () => unsubscribe();
  }, []);

  const totalDucks = getTotalDucksInLibraries(libraries);
  const myCheckedInId = profile?.checkedInLibraryId;

  const handleCheckIn = async (libId: string) => {
    if (!profile?.isUgrVerified) {
      setShowVerifyModal(true);
      return;
    }

    const isCheckingOut = myCheckedInId === libId;
    const newCheckedId = isCheckingOut ? undefined : libId;
    saveProfile({ checkedInLibraryId: newCheckedId });

    try {
      await toggleLibraryCheckIn(libId, myCheckedInId, !isCheckingOut);
    } catch (err) {
      console.warn('Error syncing check-in with Firestore:', err);
    }
  };

  const handleReportCapacity = (libId: string) => {
    if (!profile?.isUgrVerified) {
      setShowVerifyModal(true);
      return;
    }

    Alert.alert(
      'Actualizar aforo de la sala',
      '¿Qué nivel de ocupación observas ahora mismo en la sala?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Plazas libres (< 50%)',
          onPress: () => updateOccupancy(libId, 35, 'low'),
        },
        {
          text: 'Ocupación media (50-80%)',
          onPress: () => updateOccupancy(libId, 70, 'medium'),
        },
        {
          text: 'Casi completa (> 80%)',
          onPress: () => updateOccupancy(libId, 88, 'high'),
        },
        {
          text: 'Aforo completo (100%)',
          onPress: () => updateOccupancy(libId, 98, 'full'),
        },
      ]
    );
  };

  const updateOccupancy = async (libId: string, percent: number, status: LibraryOccupancyStatus) => {
    setLibraries((prev) =>
      prev.map((l) => (l.id === libId ? { ...l, occupancyPercent: percent, status, lastUpdated: 'Hace un momento' } : l))
    );
    try {
      await reportLibraryOccupancy(libId, percent, status);
    } catch (err) {
      console.warn('Error syncing occupancy report with Firestore:', err);
    }
  };

  const filteredLibraries = libraries.filter((lib) => {
    if (selectedCampus === 'all') return true;
    return lib.campusId === selectedCampus;
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleGroup}>
          <Text style={styles.subtitle}>Aforos en tiempo real por la comunidad</Text>
        </View>

        <View style={styles.counterWrap}>
          <Text style={styles.counterValue}>{totalDucks}</Text>
          <Text style={styles.counterLabel}>en salas</Text>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          <TouchableOpacity
            onPress={() => handleSelectCampus('all')}
            style={[styles.filterPill, selectedCampus === 'all' && styles.filterPillActive]}
          >
            <Text style={[styles.filterPillText, selectedCampus === 'all' && styles.filterPillTextActive]}>
              Todas
            </Text>
          </TouchableOpacity>

          {CAMPUSES.map((c) => {
            const isSelected = selectedCampus === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => handleSelectCampus(c.id)}
                style={[styles.filterPill, isSelected && styles.filterPillActive]}
              >
                <Text style={[styles.filterPillText, isSelected && styles.filterPillTextActive]}>
                  {c.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Library Cards List */}
      <ScrollView contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
        {filteredLibraries.map((lib) => {
          const status = getStatusDetails(lib.status);
          const isMyCheckIn = myCheckedInId === lib.id;
          const campus = CAMPUSES.find((c) => c.id === lib.campusId);

          return (
            <View key={lib.id} style={[styles.card, isMyCheckIn && styles.cardActive]}>
              {/* Header row */}
              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderLeft}>
                  <Text style={styles.libName}>{lib.name}</Text>
                  <View style={styles.locationRow}>
                    <Text style={styles.libLocation}>{lib.location}</Text>
                    {campus && (
                      <Text style={styles.campusTag}>• {campus.name}</Text>
                    )}
                  </View>
                </View>

                {/* Micro status badge */}
                <View style={[styles.statusBadge, { backgroundColor: status.bgColor }]}>
                  <View style={[styles.statusDot, { backgroundColor: status.dotColor }]} />
                  <Text style={[styles.statusText, { color: status.color }]}>
                    {lib.occupancyPercent}%
                  </Text>
                </View>
              </View>

              {/* Progress bar */}
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.min(100, lib.occupancyPercent)}%`,
                      backgroundColor: status.dotColor,
                    },
                  ]}
                />
              </View>

              <View style={styles.progressMeta}>
                <Text style={[styles.statusLabel, { color: status.color }]}>{status.label}</Text>
                <Text style={styles.capacityText}>Capacidad: {lib.capacity} puestos</Text>
              </View>

              {/* Action bar */}
              <View style={styles.cardFooter}>
                <View style={styles.footerInfo}>
                  <View style={styles.studentsCountWrap}>
                    <Ionicons name="people-outline" size={14} color={THEME.colors.textSecondary} />
                    <Text style={styles.studentsCountText}>
                      {lib.ducksCount} estudiando aquí
                    </Text>
                  </View>
                  <Text style={styles.metaHours}>Horario: {lib.hours} • {lib.lastUpdated}</Text>
                </View>

                <View style={styles.actionsGroup}>
                  <TouchableOpacity
                    style={styles.actionIconBtn}
                    onPress={() => handleReportCapacity(lib.id)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="pencil-outline" size={15} color={THEME.colors.textSecondary} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.checkInButton,
                      isMyCheckIn && styles.checkInButtonActive,
                    ]}
                    onPress={() => handleCheckIn(lib.id)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={isMyCheckIn ? 'checkmark' : 'location-outline'}
                      size={14}
                      color={isMyCheckIn ? THEME.colors.white : THEME.colors.text}
                    />
                    <Text style={[styles.checkInButtonText, isMyCheckIn && styles.checkInButtonTextActive]}>
                      {isMyCheckIn ? 'Presente' : 'Marcar'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })}

        {/* Disclaimer note */}
        <View style={styles.disclaimerBox}>
          <Ionicons name="shield-checkmark-outline" size={16} color={THEME.colors.textMuted} />
          <Text style={styles.disclaimerText}>
            Estimaciones calculadas según flujos habituales y reportes anónimos verificados.
          </Text>
        </View>
      </ScrollView>

      {/* MODAL REGISTRO ESTUDIANTE */}
      <StudentRegistrationModal
        visible={showVerifyModal}
        onClose={() => setShowVerifyModal(false)}
        reason="publish"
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
  },
  headerTitleGroup: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  livePulse: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: THEME.radius.xs,
    gap: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  liveLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  counterWrap: {
    alignItems: 'flex-end',
  },
  counterValue: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.colors.primary,
  },
  counterLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  filterBar: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  filterScroll: {
    paddingHorizontal: 20,
    gap: 6,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    backgroundColor: '#F1F5F9',
  },
  filterPillActive: {
    backgroundColor: '#0F172A',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: THEME.radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    ...THEME.shadows.subtle,
  },
  cardActive: {
    borderColor: THEME.colors.primary,
    backgroundColor: '#FEF2F2',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  cardHeaderLeft: {
    flex: 1,
    marginRight: 8,
  },
  libName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  libLocation: {
    fontSize: 12,
    color: '#64748B',
  },
  campusTag: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: THEME.radius.full,
    gap: 5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '800',
  },
  progressTrack: {
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#F1F5F9',
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2.5,
  },
  progressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  capacityText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  footerInfo: {
    flex: 1,
  },
  studentsCountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  studentsCountText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  metaHours: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  actionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkInButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: THEME.radius.full,
  },
  checkInButtonActive: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
  },
  checkInButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },
  checkInButtonTextActive: {
    color: '#FFFFFF',
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: THEME.radius.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 4,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11,
    color: '#64748B',
    lineHeight: 15,
  },
});
