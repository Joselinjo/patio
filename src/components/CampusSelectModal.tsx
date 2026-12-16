import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Image,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CAMPUSES } from '../constants/campuses';
import { CampusId } from '../types';
import { THEME } from '../theme/theme';

interface CampusSelectModalProps {
  visible: boolean;
  onClose: () => void;
  currentCampusId: string;
  onSelectCampus: (campusId: CampusId) => void;
}

export const CampusSelectModal: React.FC<CampusSelectModalProps> = ({
  visible,
  onClose,
  currentCampusId,
  onSelectCampus,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />

        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <View style={styles.tagRow}>
                <Ionicons name="location" size={13} color={THEME.colors.primary} />
                <Text style={styles.tagText}>UNIVERSIDAD DE GRANADA</Text>
              </View>
              <Text style={styles.title}>Cambiar de Campus</Text>
              <Text style={styles.subtitle}>
                Selecciona tu campus actual para ver sus planes, quedadas y comunidad:
              </Text>
            </View>

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              activeOpacity={0.7}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={20} color="#64748B" />
            </TouchableOpacity>
          </View>

          {/* Campus List */}
          <ScrollView
            style={styles.scrollList}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {CAMPUSES.map((campus) => {
              const isSelected = campus.id === currentCampusId;

              return (
                <TouchableOpacity
                  key={campus.id}
                  style={[
                    styles.campusCard,
                    isSelected && styles.campusCardSelected,
                  ]}
                  onPress={() => {
                    onSelectCampus(campus.id);
                    onClose();
                  }}
                  activeOpacity={0.75}
                >
                  <View style={[styles.logoWrap, { borderColor: isSelected ? campus.color : '#E2E8F0' }]}>
                    {campus.logo ? (
                      <Image
                        source={campus.logo}
                        style={styles.campusLogo}
                        resizeMode="contain"
                      />
                    ) : (
                      <Ionicons name="school" size={22} color={campus.color} />
                    )}
                  </View>

                  <View style={styles.campusInfo}>
                    <View style={styles.campusNameRow}>
                      <Text style={[styles.campusName, isSelected && { color: campus.color, fontWeight: '800' }]}>
                        {campus.name}
                      </Text>
                      {isSelected && (
                        <View style={[styles.activeBadge, { backgroundColor: `${campus.color}18` }]}>

                          <Text style={[styles.activeBadgeText, { color: campus.color }]}>Actual</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.campusSubtitle}>{campus.subtitle}</Text>
                  </View>

                  <Ionicons
                    name={isSelected ? 'radio-button-on' : 'chevron-forward'}
                    size={20}
                    color={isSelected ? campus.color : '#CBD5E1'}
                  />
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Footer */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={styles.cancelBtnText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  modalContent: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    maxHeight: '88%',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '800',
    color: THEME.colors.primary,
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    lineHeight: 18,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  scrollList: {
    flexGrow: 0,
  },
  scrollContent: {
    padding: 16,
    gap: 10,
  },
  campusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    gap: 12,
  },
  campusCardSelected: {
    borderColor: THEME.colors.primary,
    backgroundColor: '#FFF7F7',
  },
  logoWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  campusLogo: {
    width: 36,
    height: 36,
  },
  campusInfo: {
    flex: 1,
  },
  campusNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  campusName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  activeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  campusSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FAFAFA',
  },
  cancelBtn: {
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#475569',
  },
});
