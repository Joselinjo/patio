import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Platform,
  Image,
  Alert,
  useWindowDimensions,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { THEME } from '../theme/theme';
import { PlannedEvent } from '../types';
import { CAMPUSES } from '../constants/campuses';
import { formatCategory, isPlanFromPatio, sharePrivatePlanInvitation } from '../services/localPlansService';
import { getEventWebUrl } from '../services/zaguanEventsService';
import { getWhatsAppLink, getInstagramLink } from '../utils/smartEmbeds';
import { JoinPrivatePlanModal } from './JoinPrivatePlanModal';
import { shareSmartEvent } from '../services/smartLinkService';
import { SmartEmbedCard } from './SmartEmbedCard';

interface MyPlansModalProps {
  visible: boolean;
  onClose: () => void;
  plans: PlannedEvent[];
  isLoggedIn?: boolean;
  onRequestAuth?: () => void;
  onOpenCreatePlan?: (initialDate?: Date) => void;
  onToggleAttendance?: (event: PlannedEvent, targetState?: boolean) => void;
  onSharePlan?: (event: PlannedEvent) => void;
  onOpenUpdatedInfo?: (event: PlannedEvent) => void;
  onOpenComments?: (event: PlannedEvent) => void;
  onReaction?: (planId: string, reactionType: 'cuacks' | 'fire' | 'skull' | 'coffee') => void;
}

const MONTH_NAMES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const WEEKDAY_NAMES_ES = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const FULL_WEEKDAY_NAMES_ES = [
  'Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'
];

/**
 * Parsea la fecha de un PlannedEvent para asociarlo con precisión al calendario local.
 */
export function parseEventDate(plan: PlannedEvent): Date | null {
  const now = new Date();

  // 1. rawDate (formato Date object, ISO o YYYY-MM-DD string)
  const raw: any = plan.rawDate;
  if (raw) {
    if (raw instanceof Date) {
      return new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
    }
    if (typeof raw === 'string') {
      const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
      if (isoMatch) {
        return new Date(
          parseInt(isoMatch[1], 10),
          parseInt(isoMatch[2], 10) - 1,
          parseInt(isoMatch[3], 10)
        );
      }
      const d = new Date(raw);
      if (!isNaN(d.getTime())) {
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
      }
    }
  }

  const dateStr = (plan.dateFormatted || '').trim().toLowerCase();

  // 2. Palabras clave de hoy / mañana
  if (dateStr === 'hoy' || dateStr.startsWith('hoy')) {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  if (dateStr === 'mañana' || dateStr.startsWith('mañana') || dateStr.startsWith('manana')) {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  }

  // 3. Formato numérico DD/MM/YYYY o DD/MM o DD-MM-YYYY
  const numericMatch = dateStr.match(/(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?/);
  if (numericMatch) {
    const day = parseInt(numericMatch[1], 10);
    const month = parseInt(numericMatch[2], 10) - 1;
    let year = now.getFullYear();
    if (numericMatch[3]) {
      year = numericMatch[3].length === 2 ? 2000 + parseInt(numericMatch[3], 10) : parseInt(numericMatch[3], 10);
    }
    return new Date(year, month, day);
  }

  // 4. Formato de día + mes en español (e.g. "18 sep", "19 de septiembre", "viernes 18 de octubre")
  const months: Record<string, number> = {
    enero: 0, ene: 0,
    febrero: 1, feb: 1,
    marzo: 2, mar: 2,
    abril: 3, abr: 3,
    mayo: 4, may: 4,
    junio: 5, jun: 5,
    julio: 6, jul: 6,
    agosto: 7, ago: 7,
    septiembre: 8, sep: 8, setiembre: 8,
    octubre: 9, oct: 9,
    noviembre: 10, nov: 10,
    diciembre: 11, dic: 11,
  };

  const dayMonthMatch = dateStr.match(/(\d{1,2})\s+(?:de\s+)?([a-záéíóú]+)/i);
  if (dayMonthMatch) {
    const day = parseInt(dayMonthMatch[1], 10);
    const mStr = dayMonthMatch[2].toLowerCase();
    for (const [mName, mIdx] of Object.entries(months)) {
      if (mStr.startsWith(mName)) {
        return new Date(now.getFullYear(), mIdx, day);
      }
    }
  }

  // 5. Nombre de día de la semana (e.g. "este viernes", "sábado")
  const weekdays: Record<string, number> = {
    domingo: 0,
    lunes: 1,
    martes: 2,
    miércoles: 3,
    miercoles: 3,
    jueves: 4,
    viernes: 5,
    sábado: 6,
    sabado: 6,
  };
  for (const [name, dayIndex] of Object.entries(weekdays)) {
    if (dateStr.includes(name)) {
      const currentDay = now.getDay();
      let diff = dayIndex - currentDay;
      if (diff < 0) diff += 7;
      return new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
    }
  }

  // 6. Fecha de creación si existe
  if (plan.createdAt) {
    const d = new Date(plan.createdAt);
    if (!isNaN(d.getTime())) {
      return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
  }

  return null;
}

function isSameCalendarDay(d1: Date, d2: Date): boolean {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

// Convertir día JS (0=Dom, 1=Lun) a europeo (0=Lun, 6=Dom)
function getEuropeanDayOfWeek(date: Date): number {
  const day = date.getDay();
  return day === 0 ? 6 : day - 1;
}

export const MyPlansModal: React.FC<MyPlansModalProps> = ({
  visible,
  onClose,
  plans,
  isLoggedIn = false,
  onRequestAuth,
  onOpenCreatePlan,
  onToggleAttendance,
  onSharePlan,
  onOpenUpdatedInfo,
}) => {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isMobile = Platform.OS !== 'web' || width < 768;
  const isNarrow = isMobile;

  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [currentMonth, setCurrentMonth] = useState<Date>(() => new Date());
  const [showJoinCodeModal, setShowJoinCodeModal] = useState(false);

  // Comprobar si la fecha seleccionada es anterior a hoy a las 00:00:00
  const isSelectedDatePast = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(selectedDate);
    target.setHours(0, 0, 0, 0);
    return target.getTime() < today.getTime();
  }, [selectedDate]);

  // Mapa de fechas a planes
  const plansByDate = useMemo(() => {
    const map = new Map<string, PlannedEvent[]>();
    for (const plan of plans) {
      const d = parseEventDate(plan);
      if (d) {
        const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
        const existing = map.get(key) || [];
        existing.push(plan);
        map.set(key, existing);
      }
    }
    return map;
  }, [plans]);

  // Planes para el día seleccionado
  const selectedDayPlans = useMemo(() => {
    const key = `${selectedDate.getFullYear()}-${selectedDate.getMonth()}-${selectedDate.getDate()}`;
    return plansByDate.get(key) || [];
  }, [selectedDate, plansByDate]);

  // Navegación de mes
  const handlePrevMonth = () => {
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleGoToday = () => {
    const now = new Date();
    setCurrentMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDate(now);
  };

  const handleSelectDay = (d: Date) => {
    setSelectedDate(d);
    // Si pulsa un día del mes anterior o posterior, saltar a ese mes
    if (d.getMonth() !== currentMonth.getMonth() || d.getFullYear() !== currentMonth.getFullYear()) {
      setCurrentMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    }
  };

  // Celdas del calendario para el mes actual
  const calendarGrid = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = getEuropeanDayOfWeek(firstDay);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    const today = new Date();

    const cells: Array<{
      date: Date;
      dayNumber: number;
      isCurrentMonth: boolean;
      isToday: boolean;
      isSelected: boolean;
      dayPlans: PlannedEvent[];
    }> = [];

    // Días del mes anterior para completar la primera semana
    for (let i = startWeekday - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const d = new Date(year, month - 1, dayNum);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const dayPlans = plansByDate.get(key) || [];
      cells.push({
        date: d,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: isSameCalendarDay(d, today),
        isSelected: isSameCalendarDay(d, selectedDate),
        dayPlans,
      });
    }

    // Días del mes actual
    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const d = new Date(year, month, dayNum);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const dayPlans = plansByDate.get(key) || [];
      cells.push({
        date: d,
        dayNumber: dayNum,
        isCurrentMonth: true,
        isToday: isSameCalendarDay(d, today),
        isSelected: isSameCalendarDay(d, selectedDate),
        dayPlans,
      });
    }

    // Días del siguiente mes para completar filas de 7
    const remaining = (7 - (cells.length % 7)) % 7;
    for (let dayNum = 1; dayNum <= remaining; dayNum++) {
      const d = new Date(year, month + 1, dayNum);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const dayPlans = plansByDate.get(key) || [];
      cells.push({
        date: d,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: isSameCalendarDay(d, today),
        isSelected: isSameCalendarDay(d, selectedDate),
        dayPlans,
      });
    }

    return cells;
  }, [currentMonth, selectedDate, plansByDate]);

  const handleCopyCode = async (plan: PlannedEvent) => {
    await sharePrivatePlanInvitation(plan);
  };

  const handleSharePlanItem = async (plan: PlannedEvent) => {
    if (plan.isPrivate && plan.invitationCode) {
      await sharePrivatePlanInvitation(plan);
      return;
    }
    if (onSharePlan) {
      onSharePlan(plan);
      return;
    }
    await shareSmartEvent(plan);
  };

  const handleOpenInfo = (event: PlannedEvent) => {
    if (onOpenUpdatedInfo) {
      onOpenUpdatedInfo(event);
      return;
    }
    const targetUrl = getEventWebUrl(event);
    if (!targetUrl) return;

    if (Platform.OS === 'web') {
      try {
        window.open(targetUrl, '_blank');
        return;
      } catch (err) {
        console.warn('Could not open in new window:', err);
      }
    }
    try {
      Linking.openURL(targetUrl);
    } catch (err) {
      console.warn('Could not open external URL:', err);
    }
  };

  const selectedDateFormatted = useMemo(() => {
    const weekday = FULL_WEEKDAY_NAMES_ES[selectedDate.getDay()];
    const day = selectedDate.getDate();
    const month = MONTH_NAMES_ES[selectedDate.getMonth()];
    const isToday = isSameCalendarDay(selectedDate, new Date());
    return `${isToday ? 'Hoy • ' : ''}${weekday}, ${day} de ${month}`;
  }, [selectedDate]);

  // Renderizador de cada tarjeta de plan
  const renderPlanCard = (plan: PlannedEvent) => {
    const isCreated = Boolean(plan.isCreatedByMe || plan.isPrivate || plan.id.startsWith('pe-user-'));
    const isPatio = isPlanFromPatio(plan);
    const campus = isPatio ? (CAMPUSES.find((c) => c.id === plan.myCampus) || CAMPUSES[0]) : null;
    const nowMidnight = new Date();
    nowMidnight.setHours(0, 0, 0, 0);
    const planRawTime = plan.rawDate ? new Date(plan.rawDate).getTime() : null;
    const isPastPlan = Boolean(
      plan.dateFormatted === 'Finalizado' ||
      isSelectedDatePast ||
      (planRawTime !== null && !isNaN(planRawTime) && planRawTime < nowMidnight.getTime())
    );
    const displayDateTime = isPastPlan
      ? 'Finalizado'
      : plan.dateFormatted
      ? (plan.time && !plan.dateFormatted.includes(plan.time) ? `${plan.dateFormatted} • ${plan.time}` : plan.dateFormatted)
      : (plan.time || 'Hoy');

    return (
      <View key={plan.id} style={styles.planCard}>
        <View style={[styles.cardInner, isNarrow && styles.cardInnerNarrow]}>
          {/* Foto horizontal superior en móviles (solo si el plan no ha finalizado) */}
          {Boolean(plan.imageUrl) && !isPastPlan && isNarrow && (
            <View style={styles.cardTopPhotoWrap}>
              <Image
                source={{ uri: plan.imageUrl }}
                style={styles.cardPhotoBackdrop as any}
                resizeMode="cover"
                blurRadius={Platform.OS === 'web' ? 14 : 8}
              />
              <View style={styles.cardPhotoOverlay} />
              <Image
                source={{ uri: plan.imageUrl }}
                style={styles.cardTopPhoto as any}
                resizeMode="contain"
              />
            </View>
          )}

          {/* Información principal */}
          <View style={styles.cardLeftCol}>
            {/* Origin Tags & Campus */}
            <View style={styles.originRow}>
              <View style={styles.badgesLeft}>
                {isCreated ? (
                  <View style={styles.patioOriginBadge}>
                    <Ionicons name="star" size={10} color="#D97706" />
                    <Text style={styles.patioOriginText}>
                      {plan.isPrivate ? 'Plan Privado' : 'Creado en Patio'}
                    </Text>
                  </View>
                ) : isPatio ? (
                  <View style={styles.patioOriginBadge}>
                    <Ionicons name="people" size={10} color="#0284C7" />
                    <Text style={[styles.patioOriginText, { color: '#0369A1' }]}>
                      Quedada Patio
                    </Text>
                  </View>
                ) : (
                  <View style={styles.zaguanOriginBadge}>
                    <Ionicons name="checkmark-circle" size={11} color="#166534" />
                    <Text style={styles.zaguanOriginText}>De Zaguán</Text>
                  </View>
                )}

                <View style={styles.categoryBadge}>
                  <Text style={styles.categoryBadgeText}>{formatCategory(plan.category)}</Text>
                </View>

                {plan.isPrivate && plan.invitationCode && !isPastPlan && (
                  <TouchableOpacity
                    style={styles.codeHeaderBadge}
                    onPress={() => handleCopyCode(plan)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="key-outline" size={11} color="#7C3AED" />
                    <Text style={styles.codeHeaderBadgeText}>
                      Código: <Text style={{ fontWeight: '800' }}>{plan.invitationCode}</Text>
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {campus && (
                <View style={[styles.campusPill, isNarrow && styles.campusPillNarrow]}>
                  {campus.logo ? (
                    <Image source={campus.logo} style={styles.campusLogoMini} resizeMode="contain" />
                  ) : (
                    <Ionicons name="location-outline" size={12} color="#64748B" />
                  )}
                  {!isNarrow && <Text style={styles.campusText}>{campus.shortName}</Text>}
                </View>
              )}
            </View>

            {/* Título */}
            <Text style={styles.planTitle}>{plan.title}</Text>

            {/* Ubicación y Hora */}
            {Boolean(plan.venueName || plan.location || displayDateTime) && (
              <View style={styles.planMetaRow}>
                {Boolean(plan.venueName || plan.location) && (
                  <View style={styles.planMetaItem}>
                    <Ionicons name="location-sharp" size={13} color="#D97706" />
                    <Text style={styles.planMetaText} numberOfLines={2}>
                      {plan.venueName || plan.location}
                    </Text>
                  </View>
                )}
                {Boolean(displayDateTime) && (
                  <View style={styles.planMetaItem}>
                    <Ionicons name="time" size={13} color="#64748B" />
                    <Text style={styles.planMetaText} numberOfLines={1}>
                      {displayDateTime}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* Enlace Inteligente (solo si el plan no ha finalizado) */}
            {!isPastPlan && Boolean(plan.smartEmbedUrl || (isPatio && plan.url)) && (
              <SmartEmbedCard
                url={plan.smartEmbedUrl || plan.url}
                style={{ marginBottom: 12 }}
              />
            )}

            {/* Botones de acción */}
            {isPatio ? (
              <View style={[styles.patioActionRow, isNarrow && { gap: 6 }]}>
                {/* Compartir (solo si el plan está activo) */}
                {!isPastPlan && (
                  <TouchableOpacity
                    style={[styles.actionSecondaryBtn, isNarrow && styles.actionSecondaryBtnNarrow]}
                    onPress={() => handleSharePlanItem(plan)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="share-social-outline" size={14} color="#0F172A" />
                    {!isNarrow && <Text style={styles.actionSecondaryText}>Compartir</Text>}
                  </TouchableOpacity>
                )}

                {/* Contacto Directo WhatsApp (solo si el plan está activo) */}
                {!isPastPlan && plan.contactMethod === 'whatsapp' && Boolean(plan.contactValue) && (
                  <TouchableOpacity
                    style={[styles.directContactBtn, styles.directContactBtnWhatsApp]}
                    onPress={async () => {
                      const waUrl = getWhatsAppLink(plan.contactValue!, plan.title);
                      try {
                        if (Platform.OS === 'web' && typeof window !== 'undefined') {
                          window.open(waUrl, '_blank');
                          return;
                        }
                        await Linking.openURL(waUrl);
                      } catch {
                        Alert.alert('Error', 'No se pudo abrir WhatsApp');
                      }
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="logo-whatsapp" size={13} color="#FFFFFF" />
                    <Text style={styles.directContactBtnText}>WhatsApp</Text>
                  </TouchableOpacity>
                )}

                {/* Contacto Directo Instagram (solo si el plan está activo) */}
                {!isPastPlan && plan.contactMethod === 'instagram' && Boolean(plan.contactValue) && (
                  <TouchableOpacity
                    style={[styles.directContactBtn, styles.directContactBtnInstagram]}
                    onPress={async () => {
                      const instaUrl = getInstagramLink(plan.contactValue!);
                      try {
                        if (Platform.OS === 'web' && typeof window !== 'undefined') {
                          window.open(instaUrl, '_blank');
                          return;
                        }
                        await Linking.openURL(instaUrl);
                      } catch {
                        Alert.alert('Error', 'No se pudo abrir Instagram');
                      }
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="logo-instagram" size={13} color="#FFFFFF" />
                    <Text style={styles.directContactBtnText}>
                      {isNarrow ? 'Insta' : `@${(plan.contactValue || '').replace(/^@/, '')}`}
                    </Text>
                  </TouchableOpacity>
                )}

                <View style={{ flex: 1 }} />

                {/* Desapuntarme */}
                {onToggleAttendance && (
                  <TouchableOpacity
                    style={[styles.unattendBtn, isNarrow && styles.unattendBtnNarrow]}
                    onPress={() => onToggleAttendance(plan, false)}
                    activeOpacity={0.7}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="trash-outline" size={15} color="#EF4444" />
                  </TouchableOpacity>
                )}
              </View>
            ) : (() => {
              const hasWebUrl = Boolean(getEventWebUrl(plan));
              return (
                <View style={styles.actionRow}>
                  {!isPastPlan && (
                    <TouchableOpacity
                      style={[
                        styles.actionSecondaryBtn,
                        isNarrow && styles.actionSecondaryBtnNarrow,
                      ]}
                      onPress={() => handleSharePlanItem(plan)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="share-social-outline" size={14} color="#0F172A" />
                      {!isNarrow && (
                        <Text style={styles.actionSecondaryText}>Compartir</Text>
                      )}
                    </TouchableOpacity>
                  )}

                  {!isPastPlan && (
                    <TouchableOpacity
                      style={[
                        styles.actionPrimaryBtn,
                        { flex: 1 },
                        !hasWebUrl && styles.actionPrimaryBtnDisabled,
                      ]}
                      onPress={hasWebUrl ? () => handleOpenInfo(plan) : undefined}
                      activeOpacity={0.8}
                      disabled={!hasWebUrl}
                    >
                      <Ionicons name="open-outline" size={14} color={hasWebUrl ? '#FFFFFF' : '#94A3B8'} />
                      <Text style={[styles.actionPrimaryText, !hasWebUrl && styles.actionTextDisabled]} numberOfLines={1}>
                        INFO WEB
                      </Text>
                    </TouchableOpacity>
                  )}

                  {onToggleAttendance && (
                    <TouchableOpacity
                      style={[styles.unattendBtn, isNarrow && styles.unattendBtnNarrow]}
                      onPress={() => onToggleAttendance(plan, false)}
                      activeOpacity={0.7}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="trash-outline" size={15} color="#EF4444" />
                    </TouchableOpacity>
                  )}
                </View>
              );
            })()}
          </View>

          {/* Foto en desktop (solo si el plan no ha finalizado) */}
          {Boolean(plan.imageUrl) && !isPastPlan && !isNarrow && (
            <View style={styles.cardRightPhotoWrap}>
              <Image
                source={{ uri: plan.imageUrl }}
                style={styles.cardPhotoBackdrop as any}
                resizeMode="cover"
                blurRadius={Platform.OS === 'web' ? 14 : 8}
              />
              <View style={styles.cardPhotoOverlay} />
              <Image
                source={{ uri: plan.imageUrl }}
                style={styles.cardRightPhoto as any}
                resizeMode="contain"
              />
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.sheetContainer}>
          <View style={styles.modalContainer}>
            {/* Sheet Handle nativo iOS */}
            {Platform.OS === 'ios' && (
              <View style={styles.sheetHandleWrap}>
                <View style={styles.sheetHandle} />
              </View>
            )}

            {/* Cabecera Limpia */}
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle}>Mis Planes</Text>
                <Text style={styles.headerSub}>
                  {plans.length} {plans.length === 1 ? 'evento guardado' : 'eventos guardados'}
                </Text>
              </View>

              <View style={styles.headerActions}>
                {/* Botón rápido para unirse con código privado */}
                <TouchableOpacity
                  style={styles.codeBtn}
                  onPress={() => setShowJoinCodeModal(true)}
                  activeOpacity={0.75}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="key-outline" size={16} color="#7C3AED" />
                </TouchableOpacity>

                {/* Botón cerrar */}
                <TouchableOpacity
                  onPress={onClose}
                  style={styles.closeBtn}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                  <Ionicons name="close" size={20} color="#0F172A" />
                </TouchableOpacity>
              </View>
            </View>

            {/* CONTENIDO: CALENDARIO SIMPLE Y AGENDA DEL DÍA */}
            <ScrollView
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: Math.max(insets.bottom, 24) + 24 },
              ]}
              showsVerticalScrollIndicator={false}
            >
              {/* Tarjeta de Calendario Simple */}
              <View style={styles.calendarCard}>
                {/* Barra de navegación de mes */}
                <View style={styles.monthNavRow}>
                  <TouchableOpacity
                    style={styles.monthNavBtn}
                    onPress={handlePrevMonth}
                    activeOpacity={0.7}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="chevron-back" size={20} color="#0F172A" />
                  </TouchableOpacity>

                  <Text style={styles.monthTitle}>
                    {MONTH_NAMES_ES[currentMonth.getMonth()]}{' '}
                    <Text style={styles.monthTitleYear}>{currentMonth.getFullYear()}</Text>
                  </Text>

                  <View style={styles.monthNavRight}>
                    <TouchableOpacity
                      style={styles.todayPill}
                      onPress={handleGoToday}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.todayPillText}>Hoy</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.monthNavBtn}
                      onPress={handleNextMonth}
                      activeOpacity={0.7}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                      <Ionicons name="chevron-forward" size={20} color="#0F172A" />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Fila de días de la semana */}
                <View style={styles.weekdaysHeaderRow}>
                  {WEEKDAY_NAMES_ES.map((d, i) => (
                    <View key={`weekday-${i}`} style={styles.weekdayCol}>
                      <Text style={[styles.weekdayText, (i === 5 || i === 6) && styles.weekendText]}>
                        {d}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Cuadrícula de 7 columnas del mes */}
                <View style={styles.calendarGrid}>
                  {calendarGrid.map((cell, idx) => {
                    const hasEvents = cell.dayPlans.length > 0;
                    return (
                      <TouchableOpacity
                        key={`cell-${idx}`}
                        style={[
                          styles.calendarCell,
                          cell.isSelected && styles.calendarCellSelected,
                        ]}
                        onPress={() => handleSelectDay(cell.date)}
                        activeOpacity={0.7}
                      >
                        <View
                          style={[
                            styles.dayNumberCircle,
                            cell.isSelected && styles.dayNumberCircleSelected,
                            cell.isToday && !cell.isSelected && styles.dayNumberCircleToday,
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayNumberText,
                              !cell.isCurrentMonth && styles.dayNumberTextMuted,
                              cell.isToday && !cell.isSelected && styles.dayNumberTextToday,
                              cell.isSelected && styles.dayNumberTextSelected,
                            ]}
                          >
                            {cell.dayNumber}
                          </Text>
                        </View>

                        {/* Indicador de eventos con punto */}
                        <View style={styles.eventDotsRow}>
                          {hasEvents && (
                            <View
                              style={[
                                styles.eventDot,
                                cell.isSelected ? styles.eventDotSelected : styles.eventDotDefault,
                              ]}
                            />
                          )}
                          {cell.dayPlans.length > 1 && (
                            <View
                              style={[
                                styles.eventDot,
                                cell.isSelected ? styles.eventDotSelected : styles.eventDotDefault,
                              ]}
                            />
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* SECCIÓN DEL DÍA SELECCIONADO */}
              <View style={styles.selectedDayAgenda}>
                <View style={styles.selectedDayAgendaHeader}>
                  <View style={styles.selectedDayTitleWrap}>
                    <Ionicons name="calendar-outline" size={17} color={THEME.colors.primary} />
                    <Text style={styles.selectedDayTitle}>{selectedDateFormatted}</Text>
                  </View>
                  <View
                    style={[
                      styles.selectedDayCountBadge,
                      selectedDayPlans.length > 0 && styles.selectedDayCountBadgeActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.selectedDayCountText,
                        selectedDayPlans.length > 0 && styles.selectedDayCountTextActive,
                      ]}
                    >
                      {selectedDayPlans.length} {selectedDayPlans.length === 1 ? 'evento' : 'eventos'}
                    </Text>
                  </View>
                </View>

                {/* Eventos correspondientes al día seleccionado */}
                {selectedDayPlans.length > 0 ? (
                  <View style={styles.plansList}>
                    {selectedDayPlans.map(renderPlanCard)}
                  </View>
                ) : (
                  <View style={styles.emptyDayCard}>
                    <Ionicons name="calendar-outline" size={32} color="#CBD5E1" />
                    <Text style={styles.emptyDayTitle}>No tienes eventos para este día</Text>
                    <Text style={styles.emptyDaySub}>
                      {isSelectedDatePast
                        ? 'Este día ya ha pasado. Puedes consultar los eventos que tuviste o seleccionar fechas de hoy en adelante para organizar planes.'
                        : 'Toca un día marcado con un punto para ver tus planes agendados.'}
                    </Text>
                    {!isSelectedDatePast && onOpenCreatePlan && (
                      <TouchableOpacity
                        style={styles.emptyDayCreateBtn}
                        onPress={() => {
                          onClose();
                          onOpenCreatePlan(selectedDate);
                        }}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="add" size={16} color="#FFFFFF" />
                        <Text style={styles.emptyDayCreateBtnText}>Crear plan para este día</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            </ScrollView>
          </View>
        </View>
      </View>

      <JoinPrivatePlanModal
        visible={showJoinCodeModal}
        onClose={() => setShowJoinCodeModal(false)}
        onRequestAuth={(plan) => {
          onClose();
          if (onRequestAuth) {
            onRequestAuth();
          }
        }}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: Platform.OS === 'web' ? 'center' : 'flex-end',
    alignItems: 'center',
    padding: Platform.OS === 'web' ? 20 : 0,
  },
  sheetContainer: {
    width: '100%',
    height: Platform.OS === 'web' ? '100%' : '94%',
    justifyContent: Platform.OS === 'web' ? 'center' : 'flex-end',
    alignItems: 'center',
  },
  safeArea: {
    width: '100%',
    height: Platform.OS === 'web' ? '100%' : '94%',
    justifyContent: Platform.OS === 'web' ? 'center' : 'flex-end',
    alignItems: 'center',
  },
  modalContainer: {
    width: '100%',
    maxWidth: 680,
    height: Platform.OS === 'web' ? '90%' : '100%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomLeftRadius: Platform.OS === 'web' ? 28 : 0,
    borderBottomRightRadius: Platform.OS === 'web' ? 28 : 0,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    ...THEME.shadows.medium,
  },
  sheetHandleWrap: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
    backgroundColor: '#FFFFFF',
  },
  sheetHandle: {
    width: 36,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 8 : 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  headerSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  codeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F3E8FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },

  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 40,
  },

  /* Tarjeta de Calendario */
  calendarCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  monthNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  monthTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  monthTitleYear: {
    color: '#64748B',
    fontWeight: '500',
  },
  monthNavRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  monthNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  todayPill: {
    backgroundColor: 'rgba(139, 26, 43, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  todayPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.primary,
  },

  /* Días de la semana */
  weekdaysHeaderRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekdayCol: {
    flex: 1,
    alignItems: 'center',
  },
  weekdayText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  weekendText: {
    color: '#94A3B8',
  },

  /* Celdas del calendario */
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarCell: {
    width: `${100 / 7}%`,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 1,
  },
  calendarCellSelected: {},
  dayNumberCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumberCircleSelected: {
    backgroundColor: THEME.colors.primary, // #A71930 / Patio wine
    shadowColor: THEME.colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 4,
  },
  dayNumberCircleToday: {
    borderWidth: 1.5,
    borderColor: THEME.colors.primary,
  },
  dayNumberText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  dayNumberTextMuted: {
    color: '#CBD5E1',
  },
  dayNumberTextToday: {
    color: THEME.colors.primary,
    fontWeight: '800',
  },
  dayNumberTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },

  /* Puntos indicadores de eventos */
  eventDotsRow: {
    position: 'absolute',
    bottom: 2,
    flexDirection: 'row',
    gap: 3,
    alignItems: 'center',
    justifyContent: 'center',
    height: 6,
  },
  eventDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
  },
  eventDotDefault: {
    backgroundColor: THEME.colors.primary,
  },
  eventDotSelected: {
    backgroundColor: '#FFFFFF',
  },

  /* Agenda del día seleccionado */
  selectedDayAgenda: {
    marginTop: 4,
  },
  selectedDayAgendaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  selectedDayTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  selectedDayTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  selectedDayCountBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  selectedDayCountBadgeActive: {
    backgroundColor: 'rgba(139, 26, 43, 0.1)',
  },
  selectedDayCountText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
  },
  selectedDayCountTextActive: {
    color: THEME.colors.primary,
  },
  plansList: {
    gap: 12,
  },

  /* Empty state para el día */
  emptyDayCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 4,
  },
  emptyDayTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 10,
    marginBottom: 4,
    textAlign: 'center',
  },
  emptyDaySub: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },
  emptyDayCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    marginTop: 14,
  },
  emptyDayCreateBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Tarjeta de Plan */
  planCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    ...THEME.shadows.subtle,
  },
  cardInner: {
    flexDirection: 'row',
  },
  cardInnerNarrow: {
    flexDirection: 'column',
  },
  cardLeftCol: {
    flex: 1,
    padding: 14,
  },
  originRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  badgesLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    flex: 1,
  },
  patioOriginBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  patioOriginText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#B45309',
  },
  zaguanOriginBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  zaguanOriginText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#166534',
  },
  categoryBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  categoryBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#475569',
  },
  codeHeaderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F3E8FF',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  codeHeaderBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#7C3AED',
  },
  campusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  campusPillNarrow: {
    paddingHorizontal: 5,
  },
  campusLogoMini: {
    width: 14,
    height: 14,
  },
  campusText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#475569',
  },
  planTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 20,
    marginBottom: 6,
  },
  planMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 10,
  },
  planMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  planMetaText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  patioActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  actionSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  actionSecondaryBtnNarrow: {
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  actionSecondaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  directContactBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  directContactBtnWhatsApp: {
    backgroundColor: '#25D366',
  },
  directContactBtnInstagram: {
    backgroundColor: '#E1306C',
  },
  directContactBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  unattendBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  unattendBtnNarrow: {
    width: 28,
    height: 28,
  },
  actionPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  actionPrimaryBtnDisabled: {
    backgroundColor: '#F1F5F9',
  },
  actionPrimaryText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  actionTextDisabled: {
    color: '#94A3B8',
  },
  cardTopPhotoWrap: {
    height: 120,
    width: '100%',
    position: 'relative',
    backgroundColor: '#0F172A',
    overflow: 'hidden',
  },
  cardPhotoBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.45,
  },
  cardPhotoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  cardTopPhoto: {
    width: '100%',
    height: '100%',
  },
  cardRightPhotoWrap: {
    width: 140,
    height: 140,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0F172A',
  },
  cardRightPhoto: {
    width: '100%',
    height: '100%',
  },

  /* Footer */
  footer: {
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
  footerCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: THEME.colors.primary,
    paddingVertical: 12,
    borderRadius: 16,
  },
  footerCreateBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
