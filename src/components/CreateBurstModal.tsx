import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
  Alert,
  Image,
  useWindowDimensions,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme/theme';
import { useProfile } from '../context/ProfileContext';
import { createPost } from '../services/postsService';
import { saveLocalCreatedPlan, savePrivatePlanToFirestore, sharePrivatePlanInvitation } from '../services/localPlansService';
import { BurstBgTheme, CampusId, PlannedEvent } from '../types';
import { CAMPUSES } from '../constants/campuses';
import { awardPassportStamp } from '../constants/plannedEvents';
import { DUCK_AVATARS } from '../constants/avatars';
import { DuckAvatarImage } from './DuckAvatarImage';
import { detectSmartEmbed } from '../utils/smartEmbeds';
import { DEMO_INFO_URL, DEMO_INFO_ABSOLUTE_URL } from '../config/demo';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const MONTH_NAMES_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export const capitalizeFirstLetter = (text: string): string => {
  if (!text) return '';
  if (/^[0-9@]|^(https?:\/\/)/i.test(text)) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export interface CreateBurstModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  onPlanCreated?: (newPlan: PlannedEvent) => void;
  initialCampusId?: CampusId;
}

const CATEGORIES = [
  { id: 'viaje', label: 'Viaje', icon: 'car-outline' as const, theme: 'blue' as BurstBgTheme },
  { id: 'deporte', label: 'Deporte', icon: 'fitness-outline' as const, theme: 'emerald' as BurstBgTheme },
  { id: 'cafe', label: 'Café', icon: 'beer-outline' as const, theme: 'amber' as BurstBgTheme },
  { id: 'fiesta', label: 'Fiesta', icon: 'moon-outline' as const, theme: 'crimson' as BurstBgTheme },
  { id: 'musica', label: 'Música', icon: 'musical-notes-outline' as const, theme: 'purple' as BurstBgTheme },
  { id: 'cultura', label: 'Cultura', icon: 'color-palette-outline' as const, theme: 'blue' as BurstBgTheme },
  { id: 'otros', label: 'Otros', icon: 'ellipsis-horizontal-circle-outline' as const, theme: 'slate' as BurstBgTheme },
];



const THEME_STYLES: Record<BurstBgTheme, { bg: string; border: string; accent: string; text: string; lightBg: string }> = {
  amber: { bg: '#FFFBEB', border: '#FDE68A', accent: '#D97706', text: '#78350F', lightBg: '#FEF3C7' },
  crimson: { bg: '#FFF1F2', border: '#FECDD3', accent: '#E11D48', text: '#881337', lightBg: '#FFE4E6' },
  emerald: { bg: '#ECFDF5', border: '#A7F3D0', accent: '#059669', text: '#064E3B', lightBg: '#D1FAE5' },
  purple: { bg: '#FAF5FF', border: '#E9D5FF', accent: '#7C3AED', text: '#4C1D95', lightBg: '#F3E8FF' },
  blue: { bg: '#EFF6FF', border: '#BFDBFE', accent: '#2563EB', text: '#1E3A8A', lightBg: '#DBEAFE' },
  slate: { bg: '#F8FAFC', border: '#E2E8F0', accent: '#475569', text: '#0F172A', lightBg: '#F1F5F9' },
  white: { bg: '#FFFFFF', border: '#E2E8F0', accent: '#0F172A', text: '#0F172A', lightBg: '#F1F5F9' },
};


const CAMPUS_THEMES: Record<CampusId, BurstBgTheme> = {
  all: 'amber',
  fuentenueva: 'emerald',
  cartuja: 'purple',
  centro: 'amber',
  pts: 'crimson',
  aynadamar: 'blue',
};

export const CreateBurstModal: React.FC<CreateBurstModalProps> = ({
  visible,
  onClose,
  onSuccess,
  onPlanCreated,
  initialCampusId,
}) => {
  const { profile, saveProfile } = useProfile();
  const { width } = useWindowDimensions();
  const isMobile = Platform.OS !== 'web' || width < 640;

  const now = useMemo(() => new Date(), []);
  const todayMidnight = useMemo(() => new Date(now.getFullYear(), now.getMonth(), now.getDate()), [now]);

  const generateRandomCode = () => {
    const prefix = (profile?.alias || 'AMIGOS').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'PATO';
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${prefix}-${rand}`;
  };

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [selectedCampus, setSelectedCampus] = useState<CampusId>(initialCampusId || 'all');
  const [isPrivate, setIsPrivate] = useState(isMobile);
  const [generatedPrivateCode, setGeneratedPrivateCode] = useState(isMobile ? generateRandomCode() : '');

  const handleTogglePrivate = () => {
    setIsPrivate((prev) => {
      const next = !prev;
      if (next && !generatedPrivateCode) {
        setGeneratedPrivateCode(generateRandomCode());
      }
      return next;
    });
  };

  const [location, setLocation] = useState('Granada');
  const [time, setTime] = useState('Hoy');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isUntilDate, setIsUntilDate] = useState(false);

  // Conectores Inteligentes & Contacto Directo
  const [smartEmbedUrl, setSmartEmbedUrl] = useState('');
  const [contactMethod, setContactMethod] = useState<'none' | 'whatsapp' | 'instagram'>('none');
  const [contactValue, setContactValue] = useState('');
  const detectedEmbed = useMemo(() => detectSmartEmbed(smartEmbedUrl), [smartEmbedUrl]);

  const [calMonthDate, setCalMonthDate] = useState<Date>(new Date(now.getFullYear(), now.getMonth(), 1));
  const [calStartDate, setCalStartDate] = useState<Date | null>(todayMidnight);
  const [calEndDate, setCalEndDate] = useState<Date | null>(null);
  const [calHour, setCalHour] = useState<string>('');

  const formatCalTime = (start: Date | null, end: Date | null, hour: string) => {
    if (!start) return '';
    if (end) {
      const endDay = end.getDate();
      const endMonth = MONTH_NAMES_SHORT[end.getMonth()];
      return `Hasta el ${endDay} ${endMonth}`;
    }
    const isToday = start.getTime() === todayMidnight.getTime();
    const tomorrow = new Date(todayMidnight);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const isTomorrow = start.getTime() === tomorrow.getTime();
    const hourSuffix = hour.trim() ? ` • ${hour.trim()}` : '';

    if (isToday) return `Hoy${hourSuffix}`;
    if (isTomorrow) return `Mañana${hourSuffix}`;

    const weekdayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const weekday = weekdayNames[start.getDay()];
    const day = start.getDate();
    const month = MONTH_NAMES_SHORT[start.getMonth()];
    return `${weekday}, ${day} ${month}${hourSuffix}`;
  };

  const handleCalendarDayClick = (dayDate: Date, isPast: boolean) => {
    if (isPast) return;

    if (!calStartDate) {
      // 1er toque: selecciona día
      setCalStartDate(dayDate);
      setCalEndDate(null);
      setIsUntilDate(false);
      const str = formatCalTime(dayDate, null, calHour);
      setTime(str);
    } else if (calStartDate && !calEndDate) {
      if (dayDate.getTime() === calStartDate.getTime()) {
        // Pulsa el mismo día: deselecciona
        setCalStartDate(null);
        setCalEndDate(null);
        setIsUntilDate(false);
        setCalHour('');
        setTime('');
      } else {
        // 2do toque en otro día: crear intervalo ("Hasta...")
        const start = dayDate < calStartDate ? dayDate : calStartDate;
        const end = dayDate < calStartDate ? calStartDate : dayDate;
        setCalStartDate(start);
        setCalEndDate(end);
        setIsUntilDate(true);
        const str = formatCalTime(start, end, calHour);
        setTime(str);
      }
    } else {
      // Si ya hay intervalo y vuelve a pulsar: quitar intervalo y seleccionar solo ese día
      setCalStartDate(dayDate);
      setCalEndDate(null);
      setIsUntilDate(false);
      const str = formatCalTime(dayDate, null, calHour);
      setTime(str);
    }
  };

  const handleHourChange = (rawText: string) => {
    if (!rawText) {
      setCalHour('');
      if (calStartDate && !calEndDate) {
        setTime(formatCalTime(calStartDate, null, ''));
      }
      return;
    }

    const isDeleting = rawText.length < calHour.length;
    const cleaned = rawText.replace(/[^0-9:]/g, '');
    if (!cleaned) {
      setCalHour('');
      if (calStartDate && !calEndDate) {
        setTime(formatCalTime(calStartDate, null, ''));
      }
      return;
    }

    let formatted = '';
    if (cleaned.includes(':')) {
      const [hPart, mPart] = cleaned.split(':');
      let h = parseInt(hPart || '0', 10);
      if (h > 23) h = 23;
      const hStr = hPart.length === 1 ? `0${h}` : `${h}`.padStart(2, '0');

      let mStr = (mPart || '').replace(/\D/g, '').slice(0, 2);
      if (mStr.length === 2 && parseInt(mStr, 10) > 59) {
        mStr = '59';
      } else if (mStr.length === 1 && parseInt(mStr, 10) > 5) {
        mStr = '5';
      }
      formatted = `${hStr}:${mStr}`;
    } else {
      const digits = cleaned.replace(/\D/g, '').slice(0, 4);
      if (digits.length === 1) {
        formatted = digits;
      } else if (digits.length === 2) {
        let h = parseInt(digits, 10);
        if (h > 23) h = 23;
        const hStr = digits[0] === '0' && h < 10 ? `0${h}` : `${h}`.padStart(2, '0');
        formatted = isDeleting ? digits : `${hStr}:`;
      } else if (digits.length >= 3) {
        let h = parseInt(digits.slice(0, 2), 10);
        if (h > 23) h = 23;
        const hStr = digits[0] === '0' && h < 10 ? `0${h}` : `${h}`.padStart(2, '0');

        let mPart = digits.slice(2);
        let m = parseInt(mPart, 10);
        if (mPart.length === 2 && m > 59) {
          mPart = '59';
        } else if (mPart.length === 1 && parseInt(mPart, 10) > 5) {
          mPart = '5';
        }
        formatted = `${hStr}:${mPart}`;
      }
    }

    setCalHour(formatted);
    if (calStartDate && !calEndDate) {
      const str = formatCalTime(calStartDate, null, formatted);
      setTime(str);
    }
  };

  const completeHourFormat = (raw: string): string => {
    if (!raw || !raw.trim()) return '';

    const cleaned = raw.replace(/[^0-9:]/g, '');
    if (!cleaned) return '';

    if (cleaned.includes(':')) {
      const [hPart, mPart] = cleaned.split(':');
      let h = parseInt(hPart || '0', 10);
      if (h > 23) h = 23;
      const hStr = `${h}`.padStart(2, '0');

      const mDigits = (mPart || '').replace(/\D/g, '');
      if (mDigits.length === 0) {
        return `${hStr}:00`;
      } else if (mDigits.length === 1) {
        let m1 = parseInt(mDigits, 10);
        if (m1 > 5) m1 = 5;
        return `${hStr}:${m1}0`;
      } else {
        let m = parseInt(mDigits.slice(0, 2), 10);
        if (m > 59) m = 59;
        return `${hStr}:${`${m}`.padStart(2, '0')}`;
      }
    }

    const digits = cleaned.replace(/\D/g, '');
    if (digits.length === 1) {
      const d = parseInt(digits, 10);
      if (d > 2) {
        return `0${d}:00`;
      }
      return `${d}0:00`;
    }

    if (digits.length === 2) {
      let h = parseInt(digits, 10);
      if (h > 23) h = 23;
      const hStr = digits[0] === '0' && h < 10 ? `0${h}` : `${h}`.padStart(2, '0');
      return `${hStr}:00`;
    }

    if (digits.length === 3) {
      let h = parseInt(digits.slice(0, 2), 10);
      if (h > 23) h = 23;
      const hStr = digits[0] === '0' && h < 10 ? `0${h}` : `${h}`.padStart(2, '0');

      let m1 = parseInt(digits[2], 10);
      if (m1 > 5) m1 = 5;
      return `${hStr}:${m1}0`;
    }

    let h = parseInt(digits.slice(0, 2), 10);
    if (h > 23) h = 23;
    const hStr = digits[0] === '0' && h < 10 ? `0${h}` : `${h}`.padStart(2, '0');

    let m = parseInt(digits.slice(2, 4), 10);
    if (m > 59) m = 59;
    return `${hStr}:${`${m}`.padStart(2, '0')}`;
  };

  const isDateValidForListo = useMemo(() => {
    if (!calStartDate) return false;
    if (calEndDate) return true; // Intervalo a fechas futuras

    // La hora no es obligatoria
    if (!calHour || !calHour.trim()) return true;

    const completed = completeHourFormat(calHour);
    if (!completed || !completed.includes(':')) return false;

    const [hStr, mStr] = completed.split(':');
    if (!hStr || !mStr) return false;
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return false;

    return true;
  }, [calStartDate, calEndDate, calHour]);

  const handleDoneDatePicker = () => {
    if (!isDateValidForListo) return;

    if (calStartDate) {
      if (calHour && calHour.trim() && !calEndDate) {
        const completed = completeHourFormat(calHour);
        setCalHour(completed);
        setTime(formatCalTime(calStartDate, null, completed));
      } else {
        setTime(formatCalTime(calStartDate, calEndDate, ''));
      }
    }
    setShowDatePicker(false);
  };

  const handleBlurHourInput = () => {
    if (calHour && !calEndDate) {
      const completed = completeHourFormat(calHour);
      if (completed !== calHour) {
        setCalHour(completed);
        if (calStartDate) {
          setTime(formatCalTime(calStartDate, null, completed));
        }
      }
    }
  };

  const calendarDays = useMemo(() => {
    const y = calMonthDate.getFullYear();
    const m = calMonthDate.getMonth();
    const firstDayIndex = (new Date(y, m, 1).getDay() + 6) % 7; // Lunes = 0
    const totalDaysInMonth = new Date(y, m + 1, 0).getDate();

    const days: Array<{
      date: Date;
      dayNumber: number;
      isCurrentMonth: boolean;
      isPast: boolean;
      isToday: boolean;
    }> = [];

    const prevMonthDays = new Date(y, m, 0).getDate();
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const d = new Date(y, m - 1, prevMonthDays - i);
      days.push({
        date: d,
        dayNumber: prevMonthDays - i,
        isCurrentMonth: false,
        isPast: d < todayMidnight,
        isToday: d.getTime() === todayMidnight.getTime(),
      });
    }

    for (let i = 1; i <= totalDaysInMonth; i++) {
      const d = new Date(y, m, i);
      days.push({
        date: d,
        dayNumber: i,
        isCurrentMonth: true,
        isPast: d < todayMidnight,
        isToday: d.getTime() === todayMidnight.getTime(),
      });
    }

    const remaining = 35 - days.length > 0 ? 35 - days.length : (42 - days.length > 0 ? 42 - days.length : 0);
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(y, m + 1, i);
      days.push({
        date: d,
        dayNumber: i,
        isCurrentMonth: false,
        isPast: false,
        isToday: false,
      });
    }

    return days;
  }, [calMonthDate, todayMidnight]);

  const handlePrevCalMonth = () => {
    setCalMonthDate(new Date(calMonthDate.getFullYear(), calMonthDate.getMonth() - 1, 1));
  };
  const handleNextCalMonth = () => {
    setCalMonthDate(new Date(calMonthDate.getFullYear(), calMonthDate.getMonth() + 1, 1));
  };

  useEffect(() => {
    if (visible) {
      setSelectedCampus(initialCampusId || 'all');
      setLocation('Granada');
      setTime('Hoy');
      setCalStartDate(todayMidnight);
      setCalEndDate(null);
      setCalHour('');
      setIsUntilDate(false);
      setShowDatePicker(false);
      setShowCampusPicker(false);
      if (isMobile) {
        setIsPrivate(true);
        setGeneratedPrivateCode((prev) => prev || generateRandomCode());
      } else {
        setIsPrivate(false);
        setGeneratedPrivateCode('');
      }
    }
  }, [visible, initialCampusId, todayMidnight, isMobile]);

  const [showCampusPicker, setShowCampusPicker] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const matchedCategoryTheme = CATEGORIES.find((c) => c.label === category)?.theme;
  const theme: BurstBgTheme = matchedCategoryTheme || CAMPUS_THEMES[selectedCampus] || 'amber';
  const myAvatar = DUCK_AVATARS.find((a) => a.id === profile?.avatarId) || DUCK_AVATARS[0];
  const currentCampus =
    selectedCampus === 'all'
      ? {
        id: 'all' as CampusId,
        name: 'Todos los campus',
        shortName: 'Toda Granada',
        campusName: 'Toda Granada',
        subtitle: 'Comunidad universitaria y juvenil',
        color: '#D97706',
        logo: null,
      }
      : CAMPUSES.find((c) => c.id === selectedCampus) || CAMPUSES[0];
  const activeThemeStyle = THEME_STYLES[theme] || THEME_STYLES.amber;

  const handleSelectCategory = (cat: typeof CATEGORIES[0]) => {
    setCategory((prev) => (prev === cat.label ? '' : cat.label));
  };

  const handleWhatsAppChange = (raw: string) => {
    if (!raw || raw === '+' || raw === '+3') {
      setContactValue('+34');
      return;
    }
    const digits = raw.replace(/\D/g, '');
    let national = digits;
    if (national.startsWith('34')) {
      national = national.slice(2);
    }
    national = national.slice(0, 9);
    setContactValue(`+34${national}`);
  };

  const handleInstagramChange = (raw: string) => {
    const clean = raw.trim().replace(/\s/g, '');
    if (!clean) {
      setContactValue('');
      return;
    }
    const withoutAt = clean.replace(/@/g, '');
    if (!withoutAt) {
      setContactValue('@');
      return;
    }
    setContactValue(`@${withoutAt}`);
  };

  const isValidSmartLink = (url: string) => {
    if (!url.trim()) return true;
    const testUrl = url.trim().startsWith('http') ? url.trim() : `https://${url.trim()}`;
    return /^https:\/\/[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+.*$/.test(testUrl);
  };

  const handleSmartEmbedChange = (raw: string) => {
    setSmartEmbedUrl(raw.trim());
  };

  const handleSmartEmbedBlur = () => {
    let val = smartEmbedUrl.trim();
    if (!val) return;
    if (val.startsWith('http://')) {
      val = 'https://' + val.slice(7);
    } else if (!val.startsWith('https://')) {
      val = 'https://' + val;
    }
    setSmartEmbedUrl(val);
  };

  const isWhatsAppValid =
    contactMethod !== 'whatsapp' ||
    (contactValue.startsWith('+34') && contactValue.replace(/\D/g, '').length === 11 && contactValue.length === 12);

  const isInstagramValid =
    contactMethod !== 'instagram' ||
    (contactValue.startsWith('@') && contactValue.trim().length > 1);

  const isSmartEmbedValid = !smartEmbedUrl.trim() || isValidSmartLink(smartEmbedUrl);

  const canPublish = Boolean(
    title.trim() &&
    category.trim() &&
    location.trim() &&
    time.trim() &&
    isWhatsAppValid &&
    isInstagramValid &&
    isSmartEmbedValid
  );

  const handlePublish = async () => {
    if (!title.trim() || !category.trim() || !location.trim() || !time.trim()) {
      Alert.alert(
        'Faltan campos obligatorios',
        'Para publicar el plan debes completar:\n• Título del plan\n• Categoría\n• Ubicación\n• Fecha y hora'
      );
      return;
    }

    if (contactMethod === 'whatsapp' && !isWhatsAppValid) {
      Alert.alert(
        'WhatsApp incompleto',
        'El número de WhatsApp debe tener la estructura completa: +34XXXXXXXXX (9 dígitos tras el +34, solo números).'
      );
      return;
    }

    if (contactMethod === 'instagram' && !isInstagramValid) {
      Alert.alert(
        'Instagram incompleto',
        'Introduce tu usuario de Instagram con el formato @usuario'
      );
      return;
    }

    let finalSmartEmbedUrl = smartEmbedUrl.trim();
    if (finalSmartEmbedUrl) {
      if (finalSmartEmbedUrl.startsWith('http://')) {
        finalSmartEmbedUrl = 'https://' + finalSmartEmbedUrl.slice(7);
      } else if (!finalSmartEmbedUrl.startsWith('https://')) {
        finalSmartEmbedUrl = 'https://' + finalSmartEmbedUrl;
      }
      if (!/^https:\/\/[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+.*$/.test(finalSmartEmbedUrl)) {
        Alert.alert(
          'Enlace no válido',
          'El enlace debe tener la estructura https://ejemplo.com'
        );
        return;
      }
    }

    const finalTitle = title.trim();
    const finalLocation = location.trim();
    const finalTime = time.trim();
    const finalContent = description.trim() || finalTitle;

    setIsPublishing(true);
    try {
      const userFaculty = profile?.faculty || currentCampus.name || 'Campus Universitario';

      let eventRawDate: Date | undefined = undefined;
      if (calStartDate) {
        eventRawDate = new Date(calStartDate);
        if (calHour && calHour.includes(':')) {
          const [h, m] = calHour.split(':').map(Number);
          if (!isNaN(h) && !isNaN(m)) {
            eventRawDate.setHours(h, m, 0, 0);
          }
        }
      }

      const finalCode = isPrivate
        ? (generatedPrivateCode || generateRandomCode())
        : undefined;
      const invitationCode = finalCode;
      const normalizedCode = invitationCode ? invitationCode.replace(/[^A-Z0-9]/g, '').toUpperCase() : undefined;

      const postData: any = {
        authorAlias: profile?.alias || 'pato_organizador',
        authorAvatarId: profile?.avatarId || 'pato-clasico',
        authorUserRole: profile?.userRole || 'student',
        campusId: selectedCampus,
        userRole: profile?.userRole || 'student',
        planTitle: finalTitle,
        planCategory: category,
        planLocation: finalLocation,
        planTime: finalTime,
        rawDate: eventRawDate ? eventRawDate.toISOString() : undefined,
        isUntilDate: isUntilDate || finalTime.toLowerCase().startsWith('hasta'),
        isPrivate: Boolean(isPrivate),
        invitationCode,
        normalizedCode,
        content: finalContent,
        bgTheme: theme,
        commentsCount: 0,
        reportsCount: 0,
        attendeesCount: 1,
        smartEmbedUrl: finalSmartEmbedUrl || undefined,
        smartEmbedProvider: detectedEmbed?.provider || undefined,
        contactMethod: contactMethod !== 'none' && contactValue.trim() ? contactMethod : undefined,
        contactValue: contactMethod !== 'none' && contactValue.trim() ? contactValue.trim() : undefined,
      };

      let firestoreId: string | null = null;
      try {
        firestoreId = await createPost(postData);
      } catch (postErr) {
        console.warn('Could not save post to Firestore (proceeding with local plan):', postErr);
      }

      const eventId = firestoreId || (isPrivate ? `pe-priv-${Date.now()}` : `pe-user-${Date.now()}`);
      const newPlan: PlannedEvent = {
        id: eventId,
        zaguanId: `zag-pub-${Date.now()}`,
        title: finalTitle,
        content: finalContent,
        category,
        dateFormatted: finalTime,
        time: finalTime,
        venueName: finalLocation,
        location: finalLocation,
        price: 'A escote',
        attendeesCount: 1,
        attendingCampusDucks: 1,
        myCampus: selectedCampus,
        isConfirmedByMe: true,
        isCreatedByMe: true,
        rawDate: eventRawDate,
        isPrivate,
        invitationCode,
        isUntilDate: isUntilDate || finalTime.toLowerCase().startsWith('hasta'),
        hostAlias: profile?.alias || 'Yo',
        fomoBadge: isPrivate ? 'Plan de Amigos' : 'Plan de la Comunidad',
        bgTheme: theme,
        smartEmbedUrl: smartEmbedUrl.trim() || undefined,
        smartEmbedProvider: detectedEmbed?.provider || undefined,
        contactMethod: contactMethod !== 'none' && contactValue.trim() ? contactMethod : undefined,
        contactValue: contactMethod !== 'none' && contactValue.trim() ? contactValue.trim() : undefined,
        attendees: [
          {
            id: `att-me-${Date.now()}`,
            alias: profile?.alias || 'Yo',
            avatarId: profile?.avatarId || 'pato-clasico',
            userRole: profile?.userRole || 'student',
            campusId: selectedCampus,
            isFriend: true,
            joinedAt: 'Ahora',
          },
        ],
      };

      // Guardar inmediatamente en persistencia local para que aparezca en el Feed y en Mis Planes
      await saveLocalCreatedPlan(newPlan);

      // Si es privado, guardarlo también en la colección específica de Firestore como respaldo
      if (isPrivate && invitationCode) {
        await savePrivatePlanToFirestore(newPlan);
      }

      if (onPlanCreated) {
        onPlanCreated(newPlan);
      }

      // Desbloquear sellos conmemorativos
      if (profile && saveProfile) {
        let updatedStamps = awardPassportStamp('stamp-first-event-created', profile.stamps || [], {
          dateFormatted: 'Hoy',
          location: finalLocation,
          eventTitle: finalTitle,
        });
        const cat = category.toLowerCase();
        if (cat.includes('cultur') || cat.includes('músic')) {
          updatedStamps = awardPassportStamp('stamp-culture-event', updatedStamps, {
            location: finalLocation,
          });
        } else if (cat.includes('deport') || cat.includes('aire libre')) {
          updatedStamps = awardPassportStamp('stamp-sports-event', updatedStamps, {
            location: finalLocation,
          });
        } else if (cat.includes('fiesta') || cat.includes('noche') || cat.includes('tapa') || cat.includes('tapeo')) {
          updatedStamps = awardPassportStamp('stamp-party-event', updatedStamps, {
            location: finalLocation,
          });
        }
        if ((newPlan.attendeesCount || 0) >= 30) {
          updatedStamps = awardPassportStamp('stamp-legendary-host', updatedStamps, {
            dateFormatted: 'Hoy',
            location: finalLocation,
            eventTitle: finalTitle,
          });
        }
        await saveProfile({ stamps: updatedStamps });
      }

      // Limpiar estado
      setTitle('');
      setDescription('');
      setLocation('Granada');
      setSelectedCampus(initialCampusId || 'all');
      setTime('');
      setCalStartDate(null);
      setCalEndDate(null);
      setCalHour('');
      setIsUntilDate(false);
      setShowDatePicker(false);
      setCategory('');
      if (isMobile) {
        setIsPrivate(true);
        setGeneratedPrivateCode(generateRandomCode());
      } else {
        setIsPrivate(false);
        setGeneratedPrivateCode('');
      }
      setSmartEmbedUrl('');
      setContactMethod('none');
      setContactValue('');
      onClose();
      if (onSuccess) onSuccess();

      // Aviso explicativo de código para planes privados
      if (isPrivate && invitationCode) {
        setTimeout(() => {
          Alert.alert(
            '¡Plan Privado Creado!',
            `Tu código de invitación es:\n\n${invitationCode}\n\n.`,
            [
              {
                text: 'Copiar y Compartir',
                onPress: () => {
                  sharePrivatePlanInvitation(newPlan);
                },
              },
              {
                text: 'Entendido',
                style: 'cancel',
              },
            ]
          );
        }, 350);
      }
    } catch (err) {
      console.error('Error al publicar plan:', err);
    } finally {
      setIsPublishing(false);
    }
  };

  const handleOpenTerms = () => {
    const url = Platform.OS === 'web' ? DEMO_INFO_URL : DEMO_INFO_ABSOLUTE_URL;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      Linking.openURL(url).catch((err) => {
        console.warn('Error abriendo términos de uso:', err);
      });
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={[styles.modalOverlay, isMobile && styles.modalOverlayMobile]}>
        <View style={[styles.modalCard, isMobile && styles.modalCardMobile]}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.container}
          >
            {/* Header Superior Dinámico */}
            <View style={styles.header}>
              <TouchableOpacity onPress={onClose} style={styles.cancelBtn} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </TouchableOpacity>

              <View style={styles.titleWrap}>
                <Text style={styles.headerTitle}>Lanzar Plan</Text>
                <Text style={styles.headerSubtitle}>Espontáneo</Text>
              </View>

              <TouchableOpacity
                style={[styles.publishBtn, (!canPublish || isPublishing) && styles.publishBtnDisabled]}
                onPress={handlePublish}
                disabled={!canPublish || isPublishing}
                activeOpacity={0.85}
              >
                {isPublishing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.publishText}>Publicar</Text>
                )}
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.body}
              contentContainerStyle={[styles.bodyContent, isMobile && styles.bodyContentMobile]}
              showsVerticalScrollIndicator={false}
            >
              {/* Meta autor + Selector Campus y Audiencia */}
              <View style={styles.authorMetaRow}>
                <DuckAvatarImage avatar={myAvatar} size={32} />

                <View style={styles.authorInfo}>
                  <Text style={styles.authorAlias}>@{profile?.alias || 'pato'}</Text>
                  <View style={styles.badgeRow}>
                    {/* Selector rápido de Campus */}
                    <TouchableOpacity
                      style={styles.campusPillBtn}
                      onPress={() => setShowCampusPicker((prev) => !prev)}
                      activeOpacity={0.7}
                    >
                      {currentCampus.logo ? (
                        <Image source={currentCampus.logo} style={styles.campusPillLogo as any} resizeMode="contain" />
                      ) : (
                        <Ionicons name="globe-outline" size={13} color="#D97706" style={{ marginRight: 4 }} />
                      )}
                      <Text style={styles.campusPillText}>{currentCampus.shortName}</Text>
                      <Ionicons name="chevron-down" size={11} color="#64748B" />
                    </TouchableOpacity>

                    {/* Toggle Privacidad */}
                    <TouchableOpacity
                      style={[styles.privacyPillBtn, isPrivate && styles.privacyPillBtnActive]}
                      onPress={handleTogglePrivate}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={isPrivate ? 'lock-closed' : 'globe-outline'}
                        size={11}
                        color={isPrivate ? '#A71930' : '#059669'}
                      />
                      <Text style={[styles.privacyPillText, isPrivate && styles.privacyPillTextActive]}>
                        {isPrivate ? 'Solo Amigos' : 'Toda la Comunidad'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* Desplegable Campus si se pulsa */}
              {showCampusPicker && (
                <View style={styles.campusPickerBox}>
                  <Text style={styles.pickerTitle}>¿Para qué campus o ámbito es el plan?</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.campusPickerScroll}>
                    {/* Opción destacada: Toda Granada / Todos los campus */}
                    <TouchableOpacity
                      key="all"
                      style={[
                        styles.campusChoice,
                        selectedCampus === 'all' && { borderColor: '#D97706', backgroundColor: '#FEF3C7' },
                      ]}
                      onPress={() => {
                        setSelectedCampus('all');
                        setShowCampusPicker(false);
                      }}
                    >
                      <Ionicons name="globe-outline" size={15} color="#D97706" style={{ marginRight: 4 }} />
                      <Text
                        style={[
                          styles.choiceText,
                          selectedCampus === 'all' && { color: '#D97706', fontWeight: '800' },
                        ]}
                      >
                        Toda Granada
                      </Text>
                    </TouchableOpacity>

                    {CAMPUSES.map((c) => {
                      const isSelected = c.id === selectedCampus;
                      return (
                        <TouchableOpacity
                          key={c.id}
                          style={[styles.campusChoice, isSelected && { borderColor: c.color, backgroundColor: c.color + '15' }]}
                          onPress={() => {
                            setSelectedCampus(c.id);
                            setShowCampusPicker(false);
                          }}
                        >
                          <Image source={c.logo} style={styles.choiceLogo as any} resizeMode="contain" />
                          <Text style={[styles.choiceText, isSelected && { color: c.color, fontWeight: '800' }]}>
                            {c.shortName}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Bloque informativo si el plan es privado */}
              {isPrivate && (
                <View style={styles.privateCodeBanner}>
                  <View style={styles.privateCodeBannerHeader}>
                    <View style={styles.privateCodeBannerIconBadge}>
                      <Ionicons name="lock-closed" size={13} color="#A71930" />
                    </View>
                    <Text style={styles.privateCodeBannerTitle}>Plan Privado (Solo Amigos)</Text>
                  </View>
                  <View style={styles.privateCodeDisplayRow}>
                    <Text style={styles.privateCodeLabel}>Código asignado:</Text>
                    <View style={styles.privateCodeBadge}>
                      <Text style={styles.privateCodeBadgeText}>{generatedPrivateCode}</Text>
                    </View>
                  </View>
                  <Text style={styles.privateCodeBannerSubtitle}>
                    Este plan no saldrá en el feed público. Tus amigos podrán unirse introduciendo este código.
                  </Text>
                </View>
              )}



              {/* Selector de Categorías (Píldoras divertidas) */}
              <View style={styles.categorySection}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6, gap: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: category ? '#334155' : '#E11D48' }}>
                    {category ? `Categoría: ${category}` : 'Elige una categoría *'}
                  </Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
                  {CATEGORIES.map((cat) => {
                    const isSelected = category === cat.label;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[
                          styles.categoryPill,
                          isSelected && { backgroundColor: activeThemeStyle.accent, borderColor: activeThemeStyle.accent },
                        ]}
                        onPress={() => handleSelectCategory(cat)}
                        activeOpacity={0.75}
                      >
                        <Ionicons
                          name={cat.icon}
                          size={14}
                          color={isSelected ? '#FFFFFF' : '#475569'}
                        />
                        <Text style={[styles.categoryPillText, isSelected && styles.categoryPillTextSelected]}>
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Card Principal: El lienzo del plan con estilo visual */}
              <View style={[styles.canvasCard, { backgroundColor: activeThemeStyle.bg, borderColor: activeThemeStyle.border }]}>
                {/* Título principal del plan */}
                <TextInput
                  style={[styles.titleInput, isMobile && styles.titleInputMobile, { color: activeThemeStyle.accent }]}
                  placeholder={isMobile ? "Título del plan * (ej: Cañas por Gallas)" : "Título del plan * (ej: Salir de cañas por Gallas)"}
                  placeholderTextColor="#94A3B8"
                  value={title}
                  onChangeText={(t) => setTitle(capitalizeFirstLetter(t))}
                  autoCapitalize="sentences"
                  maxLength={80}
                />

                {/* Mensaje o detalles adicionales */}
                <TextInput
                  style={[styles.contentInput, isMobile && styles.contentInputMobile]}
                  placeholder={"Descripción del plan (detalles, punto de encuentro...)"}
                  placeholderTextColor="#A0AEC0"
                  value={description}
                  onChangeText={(t) => setDescription(capitalizeFirstLetter(t))}
                  autoCapitalize="sentences"
                  multiline
                  scrollEnabled={false}
                />

                {/* Píldoras para Lugar y Hora adaptadas a pantalla */}
                <View style={[styles.metaPillsRow, isMobile && styles.metaPillsRowMobile]}>
                  <View style={[styles.metaPill, isMobile && styles.metaPillMobile]}>
                    <Ionicons name="location" size={14} color={activeThemeStyle.accent} />
                    <TextInput
                      style={styles.metaInput}
                      placeholder="Ubicación * (ej: Comedores...)"
                      placeholderTextColor="#94A3B8"
                      value={location}
                      onChangeText={(t) => setLocation(capitalizeFirstLetter(t))}
                      autoCapitalize="words"
                    />
                  </View>

                  <TouchableOpacity
                    style={[
                      styles.metaPill,
                      isMobile && styles.metaPillMobile,
                      time ? styles.metaPillActive : null,
                      showDatePicker && { borderColor: activeThemeStyle.accent },
                    ]}
                    onPress={() => setShowDatePicker((prev) => !prev)}
                    activeOpacity={0.75}
                  >
                    <Ionicons name="calendar-outline" size={14} color={time ? activeThemeStyle.accent : '#64748B'} />
                    <Text
                      style={[
                        styles.metaInputText,
                        time ? { color: '#0F172A', fontWeight: '700' } : { color: '#94A3B8' },
                      ]}
                      numberOfLines={1}
                    >
                      {time || 'Fecha y hora *'}
                    </Text>
                    <Ionicons name={showDatePicker ? 'chevron-up' : 'chevron-down'} size={12} color="#94A3B8" />
                  </TouchableOpacity>
                </View>

                {/* Calendario Inline sencillo y limpio */}
                {showDatePicker && (
                  <View style={styles.inlineCalCard}>
                    {/* Cabecera del mes */}
                    <View style={styles.inlineCalHeader}>
                      <TouchableOpacity onPress={handlePrevCalMonth} style={styles.inlineCalArrow} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Ionicons name="chevron-back" size={16} color="#334155" />
                      </TouchableOpacity>
                      <Text style={styles.inlineCalMonthTitle}>
                        {MONTH_NAMES[calMonthDate.getMonth()]} {calMonthDate.getFullYear()}
                      </Text>
                      <TouchableOpacity onPress={handleNextCalMonth} style={styles.inlineCalArrow} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Ionicons name="chevron-forward" size={16} color="#334155" />
                      </TouchableOpacity>
                    </View>

                    {/* Días de la semana */}
                    <View style={styles.inlineCalWeekdaysRow}>
                      {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((w, idx) => (
                        <View key={idx} style={styles.inlineCalWeekdayCell}>
                          <Text style={styles.inlineCalWeekdayText}>{w}</Text>
                        </View>
                      ))}
                    </View>

                    {/* Días del mes */}
                    <View style={styles.inlineCalDaysGrid}>
                      {calendarDays.map((d: any, idx: number) => {
                        const dTime = d.date.getTime();
                        const startTime = calStartDate?.getTime();
                        const endTime = calEndDate?.getTime();
                        const isStart = Boolean(startTime && startTime === dTime);
                        const isEnd = Boolean(endTime && endTime === dTime);
                        const isInRange = Boolean(startTime && endTime && dTime > startTime && dTime < endTime);

                        return (
                          <TouchableOpacity
                            key={idx}
                            style={[
                              styles.inlineCalDayCell,
                              !d.isCurrentMonth && styles.inlineCalDayCellOutside,
                              d.isPast && styles.inlineCalDayCellPast,
                              isInRange && styles.inlineCalDayCellInRange,
                              (isStart || isEnd) && [styles.inlineCalDayCellSelected, { backgroundColor: activeThemeStyle.accent }],
                            ]}
                            disabled={d.isPast}
                            onPress={() => handleCalendarDayClick(d.date, d.isPast)}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.inlineCalDayText,
                                !d.isCurrentMonth && styles.inlineCalDayTextOutside,
                                d.isPast && styles.inlineCalDayTextPast,
                                d.isToday && [styles.inlineCalDayTextToday, { color: activeThemeStyle.accent }],
                                isInRange && styles.inlineCalDayTextInRange,
                                (isStart || isEnd) && styles.inlineCalDayTextSelected,
                              ]}
                            >
                              {d.dayNumber}
                            </Text>
                            {d.isToday && !isStart && !isEnd && (
                              <View style={[styles.inlineCalTodayDot, { backgroundColor: activeThemeStyle.accent }]} />
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>

                    {/* Fila de Hora y botón Listo a la derecha */}
                    <View style={styles.inlineCalActionRow}>
                      {!calEndDate ? (
                        <View style={styles.inlineCalHoursBox}>
                          <Ionicons name="time-outline" size={15} color={activeThemeStyle.accent} />
                          <Text style={styles.inlineCalTimeLabel}>Hora:</Text>
                          <TextInput
                            style={styles.inlineCalTimeInput}
                            placeholder="HH:MM (opcional)"
                            placeholderTextColor="#94A3B8"
                            value={calHour}
                            onChangeText={handleHourChange}
                            onBlur={handleBlurHourInput}
                            onSubmitEditing={handleDoneDatePicker}
                            keyboardType="numeric"
                            maxLength={5}
                          />
                          {Boolean(calHour) && (
                            <TouchableOpacity
                              onPress={() => handleHourChange('')}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              style={{ padding: 2 }}
                            >
                              <Ionicons name="close-circle" size={15} color="#94A3B8" />
                            </TouchableOpacity>
                          )}
                        </View>
                      ) : (
                        <View style={{ flex: 1 }} />
                      )}

                      <TouchableOpacity
                        style={[
                          styles.inlineCalDoneBtn,
                          { backgroundColor: activeThemeStyle.accent },
                          !isDateValidForListo && styles.inlineCalDoneBtnDisabled,
                        ]}
                        onPress={handleDoneDatePicker}
                        disabled={!isDateValidForListo}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.inlineCalDoneBtnText, !isDateValidForListo && styles.inlineCalDoneBtnTextDisabled]}>
                          Listo
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {/* Conector de Plataforma Externa (Smart Link) */}
                <View style={styles.smartEmbedInputSection}>
                  <View style={styles.sectionHeaderRow}>
                    <Ionicons name="link-outline" size={13} color="#64748B" />
                    <Text style={styles.sectionTitleLabel}>ENLACE DE PLATAFORMA (OPCIONAL)</Text>
                  </View>
                  <View style={[styles.smartEmbedInputRow, Boolean(smartEmbedUrl.trim()) && (isSmartEmbedValid ? { borderColor: '#10B981' } : { borderColor: '#F43F5E' })]}>
                    <TextInput
                      style={styles.smartEmbedTextInput}
                      placeholder="https:// (Playtomic, Strava, Maps, Fourvenues, Instagram...)"
                      placeholderTextColor="#94A3B8"
                      value={smartEmbedUrl}
                      onChangeText={handleSmartEmbedChange}
                      onBlur={handleSmartEmbedBlur}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="url"
                    />
                    {Boolean(smartEmbedUrl) && (
                      <TouchableOpacity
                        onPress={() => setSmartEmbedUrl('')}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={{ padding: 4 }}
                      >
                        <Ionicons name="close-circle" size={16} color="#94A3B8" />
                      </TouchableOpacity>
                    )}
                  </View>
                  {detectedEmbed ? (
                    <View style={[styles.detectedBadge, { backgroundColor: detectedEmbed.accentBg, borderColor: `${detectedEmbed.brandColor}40` }]}>
                      <Ionicons name={detectedEmbed.icon as any} size={14} color={detectedEmbed.brandColor} />
                      <Text style={[styles.detectedBadgeText, { color: detectedEmbed.brandColor }]}>
                        {detectedEmbed.name} • {detectedEmbed.tag} detectado
                      </Text>
                      <Ionicons name="checkmark-circle" size={13} color={detectedEmbed.brandColor} />
                    </View>
                  ) : null}
                </View>

                {/* Contacto Directo Opcional */}
                <View style={styles.contactSection}>
                  <View style={styles.sectionHeaderRow}>
                    <Ionicons name="chatbubbles-outline" size={13} color="#64748B" />
                    <Text style={styles.sectionTitleLabel}>CONTACTO DIRECTO (OPCIONAL)</Text>
                  </View>
                  <View style={styles.contactSelectorRow}>
                    <TouchableOpacity
                      style={[styles.contactSelectorBtn, contactMethod === 'none' && styles.contactSelectorBtnActive]}
                      onPress={() => {
                        setContactMethod('none');
                        setContactValue('');
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.contactSelectorBtnText, contactMethod === 'none' && styles.contactSelectorBtnTextActive]}>
                        Ninguno
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.contactSelectorBtn,
                        contactMethod === 'whatsapp' && { backgroundColor: '#ECFDF5', borderColor: '#10B981' },
                      ]}
                      onPress={() => {
                        setContactMethod('whatsapp');
                        setContactValue((prev) => (prev.startsWith('+34') ? prev : '+34'));
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="logo-whatsapp" size={13} color={contactMethod === 'whatsapp' ? '#059669' : '#64748B'} />
                      <Text style={[styles.contactSelectorBtnText, contactMethod === 'whatsapp' && { color: '#047857', fontWeight: '700' }]}>
                        WhatsApp
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.contactSelectorBtn,
                        contactMethod === 'instagram' && { backgroundColor: '#FDF2F8', borderColor: '#DB2777' },
                      ]}
                      onPress={() => {
                        setContactMethod('instagram');
                        setContactValue((prev) => (prev.startsWith('@') ? prev : '@'));
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="logo-instagram" size={13} color={contactMethod === 'instagram' ? '#DB2777' : '#64748B'} />
                      <Text style={[styles.contactSelectorBtnText, contactMethod === 'instagram' && { color: '#BE185D', fontWeight: '700' }]}>
                        Instagram
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {contactMethod === 'whatsapp' && (
                    <View>
                      <View style={[styles.contactInputWrap, isWhatsAppValid && { borderColor: '#10B981' }, !isWhatsAppValid && contactValue.length > 3 && { borderColor: '#F59E0B' }]}>
                        <Ionicons name="logo-whatsapp" size={16} color="#059669" />
                        <TextInput
                          style={styles.contactTextInput}
                          placeholder="+34XXXXXXXXX"
                          placeholderTextColor="#94A3B8"
                          value={contactValue}
                          onChangeText={handleWhatsAppChange}
                          keyboardType="phone-pad"
                          maxLength={12}
                        />
                        {isWhatsAppValid && (
                          <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                        )}
                      </View>
                    </View>
                  )}

                  {contactMethod === 'instagram' && (
                    <View>
                      <View style={[styles.contactInputWrap, isInstagramValid && { borderColor: '#DB2777' }]}>
                        <Ionicons name="logo-instagram" size={16} color="#DB2777" />
                        <TextInput
                          style={styles.contactTextInput}
                          placeholder="@usuario"
                          placeholderTextColor="#94A3B8"
                          value={contactValue}
                          onChangeText={handleInstagramChange}
                          autoCapitalize="none"
                          autoCorrect={false}
                        />
                        {isInstagramValid && (
                          <Ionicons name="checkmark-circle" size={16} color="#DB2777" />
                        )}
                      </View>
                    </View>
                  )}
                </View>

                {/* Aviso legal y aceptación de Términos y Condiciones */}
                <View style={styles.termsNoticeContainer}>
                  <Ionicons name="shield-checkmark-outline" size={17} color="#64748B" style={styles.termsNoticeIcon} />
                  <Text style={styles.termsNoticeText}>
                    Al publicar, confirmas que aceptas nuestras normas y los{' '}
                    <Text style={styles.termsNoticeLink} onPress={handleOpenTerms} accessibilityRole="link">
                      Términos y Condiciones
                    </Text>{' '}
                  </Text>
                </View>
              </View>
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
  modalOverlayMobile: {
    justifyContent: 'flex-end',
    padding: 0,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    width: '100%',
    maxWidth: 580,
    borderRadius: Platform.OS === 'web' ? 24 : 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: Platform.OS === 'web' ? '88%' : '92%',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 25,
    elevation: 25,
  },
  modalCardMobile: {
    maxWidth: '100%',
    height: '92%',
    maxHeight: '94%',
    borderRadius: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  container: {
    flex: 1,
    maxHeight: '100%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  cancelBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  cancelText: {
    fontSize: 15,
    color: '#64748B',
    fontWeight: '600',
  },
  titleWrap: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
  },
  publishBtn: {
    backgroundColor: THEME.colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: THEME.radius.full,
    ...THEME.shadows.soft,
  },
  publishBtnDisabled: {
    backgroundColor: '#CBD5E1',
    shadowOpacity: 0,
    elevation: 0,
  },
  publishBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  publishText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 16,
    paddingBottom: 40,
  },
  bodyContentMobile: {
    padding: 14,
    paddingBottom: 36,
  },
  authorMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  authorInfo: {
    flex: 1,
  },
  authorAlias: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  campusPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  campusPillLogo: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  campusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  privacyPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  privacyPillBtnActive: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECDD3',
  },
  privacyPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#166534',
  },
  privacyPillTextActive: {
    color: '#A71930',
  },
  campusPickerBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  pickerTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 8,
  },
  campusPickerScroll: {
    gap: 8,
  },
  campusChoice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  choiceLogo: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  choiceText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },

  categorySection: {
    marginBottom: 12,
  },
  categoryScroll: {
    gap: 6,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radius.full,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  categoryEmoji: {
    fontSize: 13,
  },
  categoryPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  categoryPillTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  canvasCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    marginBottom: 14,
    ...THEME.shadows.soft,
  },
  titleInput: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
    paddingVertical: 6,
    paddingHorizontal: 2,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  titleInputMobile: {
    fontSize: 16,
    marginBottom: 6,
    paddingVertical: 4,
  },
  contentInput: {
    fontSize: 14.5,
    color: '#1E293B',
    lineHeight: 22,
    minHeight: 70,
    marginBottom: 12,
    textAlignVertical: 'top',
    paddingVertical: 4,
    paddingHorizontal: 2,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  contentInputMobile: {
    fontSize: 14,
    lineHeight: 20,
    minHeight: 65,
    paddingVertical: 2,
  },

  metaPillsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.05)',
  },
  metaPillsRowMobile: {
    flexDirection: 'column',
    gap: 8,
  },
  metaPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  metaPillMobile: {
    flex: 0,
    width: '100%',
    minHeight: 42,
    paddingHorizontal: 12,
  },
  metaInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    paddingVertical: 2,
    paddingHorizontal: 2,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  metaPillActive: {
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  metaInputText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  inlineCalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  inlineCalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  inlineCalArrow: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineCalMonthTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  inlineCalWeekdaysRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  inlineCalWeekdayCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  inlineCalWeekdayText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
  },
  inlineCalDaysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 6,
  },
  inlineCalDayCell: {
    width: '14.28%',
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginVertical: 1,
  },
  inlineCalDayCellOutside: {
    opacity: 0.25,
  },
  inlineCalDayCellPast: {
    opacity: 0.2,
  },
  inlineCalDayCellInRange: {
    backgroundColor: '#FEF3C7',
  },
  inlineCalDayCellSelected: {
    borderRadius: 16,
  },
  inlineCalDayText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1E293B',
  },
  inlineCalDayTextOutside: {
    color: '#94A3B8',
  },
  inlineCalDayTextPast: {
    color: '#94A3B8',
  },
  inlineCalDayTextToday: {
    fontWeight: '800',
  },
  inlineCalDayTextInRange: {
    color: '#92400E',
    fontWeight: '700',
  },
  inlineCalDayTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  inlineCalTodayDot: {
    position: 'absolute',
    bottom: 2,
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  inlineCalActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  inlineCalHoursBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  inlineCalTimeLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  inlineCalTimeInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    paddingVertical: 2,
    paddingHorizontal: 4,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  inlineCalDoneBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineCalDoneBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  inlineCalDoneBtnDisabled: {
    backgroundColor: '#E2E8F0',
    opacity: 0.7,
  },
  inlineCalDoneBtnTextDisabled: {
    color: '#94A3B8',
  },
  toolbarContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  quickEmojisRow: {
    gap: 6,
    paddingVertical: 2,
  },
  emojiTouch: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emojiText: {
    fontSize: 16,
  },
  emojiModalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    zIndex: 99,
  },
  emojiModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    width: '100%',
    maxWidth: 440,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emojiSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  emojiHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emojiHeaderIcon: {
    fontSize: 24,
  },
  emojiSheetTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  emojiSheetSubtitle: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  emojiCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiTargetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emojiTargetLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  emojiTargetToggle: {
    flexDirection: 'row',
    gap: 4,
  },
  emojiTargetTab: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  emojiTargetTabActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  emojiTargetTabText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  emojiTargetTabTextActive: {
    color: '#0F172A',
    fontWeight: '800',
  },
  emojiCategoriesWrap: {
    marginBottom: 12,
  },
  emojiCategoriesScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  emojiCatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emojiCatText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  emojiCatTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  emojiGridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    paddingVertical: 6,
    minHeight: 110,
  },
  emojiGridItem: {
    width: 44,
    height: 44,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiGridText: {
    fontSize: 22,
  },
  emojiSheetFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  campusColorNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: 8,
  },
  campusColorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  campusColorText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  emojiDoneBtn: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 14,
  },
  emojiDoneText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  privateCodeBanner: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1.5,
    borderColor: '#FECDD3',
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
  },
  privateCodeBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  privateCodeBannerIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  privateCodeBannerTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#9F1239',
  },
  privateCodeDisplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FECDD3',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 8,
  },
  privateCodeLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
  },
  privateCodeBadge: {
    backgroundColor: '#FFE4E6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FDA4AF',
  },
  privateCodeBadgeText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#9F1239',
    letterSpacing: 1.2,
  },
  privateCodeBannerSubtitle: {
    fontSize: 11,
    color: '#BE123C',
    lineHeight: 15,
  },
  // Conector de Plataforma Externa (Smart Link)
  smartEmbedInputSection: {
    marginTop: 10,
    marginBottom: 4,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  sectionTitleLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.6,
  },
  smartEmbedInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'web' ? 8 : 4,
  },
  smartEmbedTextInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 4,
  },
  detectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
    marginTop: 6,
  },
  detectedBadgeText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
  },
  // Contacto Directo
  contactSection: {
    marginTop: 10,
    marginBottom: 6,
  },
  contactSelectorRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  contactSelectorBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  contactSelectorBtnActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  contactSelectorBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  contactSelectorBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  contactInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'web' ? 7 : 4,
  },
  contactTextInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 4,
  },
  contactHelperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
    marginLeft: 4,
  },
  contactHelperText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  suggestedPlatformsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  suggestedPlatformChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  suggestedPlatformText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
  },
  termsNoticeContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    marginTop: 18,
    marginBottom: 12,
    gap: 10,
  },
  termsNoticeIcon: {
    marginTop: 1,
  },
  termsNoticeText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 17,
    color: '#64748B',
    fontWeight: '400',
  },
  termsNoticeLink: {
    color: THEME.colors.primary,
    fontWeight: '700',
    textDecorationLine: 'underline',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
  termsNoticeUrl: {
    color: THEME.colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {}),
  },
});
