import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Alert,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { PlannedEvent } from '../types';
import { joinPlanByInvitationCode } from '../services/localPlansService';
import { useProfile } from '../context/ProfileContext';
import { useAuth } from '../context/AuthContext';
import { shareSmartEvent } from '../services/smartLinkService';

interface JoinPrivatePlanModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: (plan: PlannedEvent) => void;
  onRequestAuth?: (pendingPlan?: PlannedEvent) => void;
}

export const JoinPrivatePlanModal: React.FC<JoinPrivatePlanModalProps> = ({
  visible,
  onClose,
  onSuccess,
  onRequestAuth,
}) => {
  const { profile } = useProfile();
  const { isLoggedIn } = useAuth();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unlockedPlan, setUnlockedPlan] = useState<PlannedEvent | null>(null);

  const handleJoin = async (overrideCode?: string) => {
    let codeToTest = (overrideCode || code).trim().toUpperCase();
    if (codeToTest.includes('?C=') || codeToTest.includes('&C=')) {
      const match = codeToTest.match(/[?&]C=([A-Z0-9_-]+)/i);
      if (match) {
        codeToTest = match[1].toUpperCase();
      }
    }
    if (!codeToTest) {
      setError('Por favor, escribe un código de invitación.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await joinPlanByInvitationCode(codeToTest, profile || undefined, {
        saveLocally: isLoggedIn,
      });
      if (result.success && result.plan) {
        setUnlockedPlan(result.plan);
        if (onSuccess) {
          onSuccess(result.plan);
        }
      } else {
        setError(result.message || 'Código no válido o no encontrado.');
      }
    } catch (err: any) {
      setError('Error al conectar. Comprueba tu conexión.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setCode('');
    setError(null);
    setUnlockedPlan(null);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconBox}>
              <Ionicons
                name={unlockedPlan ? 'checkmark-circle' : 'key'}
                size={22}
                color={unlockedPlan ? '#16A34A' : THEME.colors.primary}
              />
            </View>
            <TouchableOpacity
              onPress={handleClose}
              style={styles.closeBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={18} color="#64748B" />
            </TouchableOpacity>
          </View>

          {!unlockedPlan ? (
            <>
              <Text style={styles.title}>Unirse a Plan Privado</Text>
              <Text style={styles.subtitle}>
                Introduce el código de invitación que te han compartido para unirte al plan y confirmar tu asistencia.
              </Text>

              {/* Input */}
              <View style={[styles.inputWrap, Boolean(error) && styles.inputWrapError]}>
                <Ionicons name="lock-closed-outline" size={18} color="#94A3B8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.input}
                  placeholder="Introduce el código..."
                  placeholderTextColor="#94A3B8"
                  value={code}
                  onChangeText={(val) => {
                    setCode(val.toUpperCase());
                    if (error) setError(null);
                  }}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={18}
                />
                {Boolean(code) && (
                  <TouchableOpacity onPress={() => setCode('')}>
                    <Ionicons name="close-circle" size={16} color="#CBD5E1" />
                  </TouchableOpacity>
                )}
              </View>

              {error && (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={14} color="#DC2626" />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              {/* Botón de envío */}
              <TouchableOpacity
                style={[styles.submitBtn, (!code.trim() || loading) && styles.submitBtnDisabled]}
                onPress={() => handleJoin()}
                disabled={!code.trim() || loading}
                activeOpacity={0.8}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="enter-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.submitBtnText}>Desbloquear Plan</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          ) : (
            /* Pantalla de éxito */
            <View style={styles.successContainer}>
              <View style={[styles.successBadge, !isLoggedIn && styles.guestBadge]}>
                <Ionicons
                  name={isLoggedIn ? 'checkmark-circle' : 'key'}
                  size={14}
                  color={isLoggedIn ? '#16A34A' : '#7C3AED'}
                />
                <Text style={[styles.successBadgeText, !isLoggedIn && styles.guestBadgeText]}>
                  {isLoggedIn ? '¡PLAN DESBLOQUEADO!' : '¡PLAN ENCONTRADO!'}
                </Text>
              </View>

              <Text style={styles.planTitle}>{unlockedPlan.title}</Text>

              {Boolean(unlockedPlan.content && unlockedPlan.content.trim() !== unlockedPlan.title.trim()) && (
                <Text style={styles.planDescText}>{unlockedPlan.content}</Text>
              )}

              <View style={styles.planMetaCard}>
                <View style={styles.planMetaItem}>
                  <Ionicons name="calendar-outline" size={14} color="#64748B" />
                  <Text style={styles.planMetaText}>{unlockedPlan.dateFormatted}</Text>
                </View>
                <View style={styles.planMetaItem}>
                  <Ionicons name="location-outline" size={14} color="#64748B" />
                  <Text style={styles.planMetaText}>{unlockedPlan.venueName || unlockedPlan.location}</Text>
                </View>
                {unlockedPlan.hostAlias && (
                  <View style={styles.planMetaItem}>
                    <Ionicons name="person-outline" size={14} color="#64748B" />
                    <Text style={styles.planMetaText}>Creado por @{unlockedPlan.hostAlias}</Text>
                  </View>
                )}
              </View>

              {isLoggedIn ? (
                <>
                  <Text style={styles.successNotice}>
                    Ya estás apuntado a este plan. Lo encontrarás guardado en tu sección de <Text style={{ fontWeight: '800' }}>Mis Planes</Text>.
                  </Text>

                  <TouchableOpacity
                    style={styles.readyBtn}
                    onPress={handleClose}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    <Text style={styles.readyBtnText}>Ver en Mis Planes</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.shareUnlockedBtn}
                    onPress={() => shareSmartEvent(unlockedPlan)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="share-social-outline" size={15} color="#7C3AED" />
                    <Text style={styles.shareUnlockedBtnText}>Compartir enlace con amigos</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <View style={styles.guestNoticeBox}>
                    <Ionicons name="lock-closed" size={16} color="#D97706" />
                    <Text style={styles.guestNoticeText}>
                      Para guardar este plan en tu agenda, inicia sesión.
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.readyBtn}
                    onPress={() => {
                      const planToSave = unlockedPlan;
                      handleClose();
                      if (onRequestAuth) {
                        onRequestAuth(planToSave);
                      }
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="log-in-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.readyBtnText}>Iniciar sesión para guardar</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}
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
    zIndex: 9999,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
    ...THEME.shadows.medium,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFF1F2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 18,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    height: 48,
    marginBottom: 12,
  },
  inputWrapError: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 1,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
    flex: 1,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.colors.primary,
    borderRadius: 12,
    height: 46,
    ...THEME.shadows.soft,
  },
  submitBtnDisabled: {
    opacity: 0.5,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  successContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  successBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radius.full,
    marginBottom: 10,
  },
  successBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#166534',
    letterSpacing: 0.4,
  },
  planTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 12,
  },
  planMetaCard: {
    width: '100%',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  planMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  planMetaText: {
    fontSize: 12.5,
    color: '#475569',
    fontWeight: '600',
  },
  successNotice: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
  },
  readyBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#16A34A',
    borderRadius: 12,
    height: 44,
  },
  readyBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  guestBadge: {
    backgroundColor: '#F5F3FF',
  },
  guestBadgeText: {
    color: '#7C3AED',
  },
  planDescText: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 18,
  },
  guestNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 16,
    width: '100%',
  },
  guestNoticeText: {
    fontSize: 12,
    color: '#92400E',
    lineHeight: 16,
    flex: 1,
  },
  loginSaveBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: THEME.colors.primary,
    paddingVertical: 12,
    borderRadius: 12,
    ...THEME.shadows.soft,
  },
  loginSaveBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  shareUnlockedBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F3E8FF',
    paddingVertical: 12,
    borderRadius: 14,
    marginTop: 8,
  },
  shareUnlockedBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#7C3AED',
  },
});
