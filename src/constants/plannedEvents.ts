import { PlannedEvent, AttendedEventBadge, EventAttendee, PatioProfile } from '../types';

export const SAMPLE_ATTENDEES: Record<string, EventAttendee[]> = {
  'pe-1': [
    { id: 'att-1', alias: 'alvarito_cartuja', avatarId: 'pato-fiestero', faculty: 'Filosofía y Letras', campusId: 'cartuja', isFriend: true, joinedAt: 'Hace 20 min' },
    { id: 'att-2', alias: 'luciaa_med', avatarId: 'pato-cafetero', faculty: 'Medicina', campusId: 'pts', isFriend: true, joinedAt: 'Hace 1h' },
    { id: 'att-3', alias: 'marcos_etsiit', avatarId: 'pato-incognito', faculty: 'ETSIIT', campusId: 'aynadamar', isFriend: true, joinedAt: 'Hace 2h' },
    { id: 'att-4', alias: 'claudia_derecho', avatarId: 'pato-estudioso', faculty: 'Derecho', campusId: 'centro', isFriend: false, joinedAt: 'Hace 3h' },
    { id: 'att-5', alias: 'sergio_ciencias', avatarId: 'pato-deportista', faculty: 'Ciencias', campusId: 'fuentenueva', isFriend: false, joinedAt: 'Ayer' },
    { id: 'att-6', alias: 'patricio_ugr', avatarId: 'pato-clásico', faculty: 'Farmacia', campusId: 'cartuja', isFriend: false, joinedAt: 'Ayer' },
  ],
  'pe-2': [
    { id: 'att-7', alias: 'marcos_etsiit', avatarId: 'pato-incognito', faculty: 'ETSIIT', campusId: 'aynadamar', isFriend: true, joinedAt: 'Hace 30 min' },
    { id: 'att-8', alias: 'david_bellasartes', avatarId: 'pato-fiestero', faculty: 'Bellas Artes', campusId: 'aynadamar', isFriend: false, joinedAt: 'Hace 4h' },
    { id: 'att-9', alias: 'alvarito_cartuja', avatarId: 'pato-fiestero', faculty: 'Filosofía y Letras', campusId: 'cartuja', isFriend: true, joinedAt: 'Ayer' },
  ],
  'pe-3': [
    { id: 'att-10', alias: 'elena_traduccion', avatarId: 'pato-cafetero', faculty: 'Traducción', campusId: 'centro', isFriend: false, joinedAt: 'Hace 1h' },
    { id: 'att-11', alias: 'luciaa_med', avatarId: 'pato-cafetero', faculty: 'Medicina', campusId: 'pts', isFriend: true, joinedAt: 'Hace 2h' },
  ],
};

export const INITIAL_PLANNED_EVENTS: PlannedEvent[] = [
  {
    id: 'pe-1',
    zaguanId: 'zag-fest-ciencias',
    title: 'Paellada & Cañas en los Paseíllos de Ciencias',
    category: 'Fiesta Universitaria',
    dateFormatted: 'Este Jueves',
    time: '14:00',
    venueName: 'Paseíllos de Fuentenueva',
    location: 'Campus Fuentenueva',
    price: 'Gratis',
    fomoBadge: 'Se llena hoy',
    attendeesCount: 18,
    attendingCampusDucks: 18,
    myCampus: 'fuentenueva',
    isConfirmedByMe: false,
    attendees: SAMPLE_ATTENDEES['pe-1'],
    url: 'https://fuentenueva.ugr.es',
    sourceUrl: 'https://fuentenueva.ugr.es',
  },
  {
    id: 'pe-2',
    zaguanId: 'zag-ev-102',
    title: 'Maratón de Estudio Nocturno • PTS',
    category: 'Estudio & Biblio',
    dateFormatted: 'Viernes',
    time: '21:00',
    location: 'Parque Tecnológico de la Salud (PTS)',
    venueName: 'Biblioteca Biosanitaria PTS',
    price: 'Libre',
    fomoBadge: '42 apuntados',
    attendeesCount: 42,
    attendingCampusDucks: 42,
    myCampus: 'pts',
    isConfirmedByMe: false,
    attendees: SAMPLE_ATTENDEES['pe-2'],
    url: 'https://biblioteca.ugr.es/pages/biblioteca_ugr/biosanitaria',
    sourceUrl: 'https://biblioteca.ugr.es/pages/biblioteca_ugr/biosanitaria',
  },
  {
    id: 'pe-3',
    zaguanId: 'zag-ev-103',
    title: 'Jam Session en Boogaclub (descuento UGR)',
    category: 'Cultura & Música',
    dateFormatted: 'Sábado',
    time: '22:30',
    location: 'Centro Histórico',
    venueName: 'Boogaclub Granada (C/ Santa Bárbara)',
    price: '3€ con carnet UGR',
    attendeesCount: 89,
    attendingCampusDucks: 89,
    myCampus: 'centro',
    isConfirmedByMe: false,
    attendees: SAMPLE_ATTENDEES['pe-3'],
    url: 'https://boogaclub.com/programacion',
    sourceUrl: 'https://boogaclub.com',
  },
];

export const PREDEFINED_EVENT_PASSPORT: AttendedEventBadge[] = [
  {
    id: 'stamp-patio-account',
    eventTitle: 'Bienvenido al Patio',
    location: 'Comunidad Universitaria UGR',
    category: 'Comunidad',
    stampColor: '#0D9488',
    iconName: 'ribbon-outline',
    isLocked: true, // Se desbloquea al tener cuenta activa
    unlockRequirement: 'Creaste tu cuenta de estudiante en El Patio.',
    souvenirNote: 'Bienvenido a la comunidad de El Patio. Tu primer sello oficial conmemorativo por unirte al nido universitario.',
    dateFormatted: 'Registro',
  },
  {
    id: 'stamp-zaguan-account',
    eventTitle: 'Sincronización Zaguán',
    location: 'Zaguán App & Web',
    category: 'Sincronización',
    stampColor: '#2563EB',
    iconName: 'business-outline',
    isLocked: true,
    unlockRequirement: 'Crea tu cuenta en Zaguán con el mismo correo y sincronízala.',
    souvenirNote: 'Cuentas sincronizadas con éxito entre Zaguán y El Patio.',
    dateFormatted: 'Sincronizado',
  },
  {
    id: 'stamp-first-event-created',
    eventTitle: 'Pionero de Quedadas',
    location: 'Campus UGR',
    category: 'Creador',
    stampColor: '#D97706',
    iconName: 'flag-outline',
    isLocked: true,
    unlockRequirement: 'Crea y publica tu primer plan o quedada en El Patio.',
    souvenirNote: 'Publicaste tu primer plan universitario con éxito.',
    dateFormatted: 'Creador',
  },
  {
    id: 'stamp-first-event-attended',
    eventTitle: 'Primer Evento Vivido',
    location: 'Eventos Granada',
    category: 'Asistencia',
    stampColor: '#DB2777',
    iconName: 'ticket-outline',
    isLocked: true,
    unlockRequirement: 'Apúntate y asiste a tu primer evento o quedada universitaria.',
    souvenirNote: 'Asistencia confirmada a tu primer evento en la UGR.',
    dateFormatted: 'Asistido',
  },
  {
    id: 'stamp-legendary-host',
    eventTitle: 'Anfitrión Legendario',
    location: 'Comunidad El Patio UGR',
    category: 'Legendario',
    stampColor: '#F59E0B',
    iconName: 'trophy',
    isLocked: true,
    unlockRequirement: 'Crea una quedada o plan universitario que logre reunir a 30 o más estudiantes confirmados.',
    souvenirNote: 'Convocatoria masiva universitaria. Lograste reunir a más de 30 patos en una misma quedada.',
    dateFormatted: 'Legendario',
  },
  {
    id: 'stamp-multi-events-attended',
    eventTitle: 'Alma del Patio',
    location: 'Vida Universitaria',
    category: 'Veterano',
    stampColor: '#EA580C',
    iconName: 'flame-outline',
    isLocked: true,
    unlockRequirement: 'Asiste a 5 o más eventos universitarios y quedadas con amigos.',
    souvenirNote: 'Asistencia a más de 5 eventos comunitarios.',
    dateFormatted: 'Veterano',
  },
  {
    id: 'stamp-culture-event',
    eventTitle: 'Explorador Cultural',
    location: 'Albaicín, Teatros y Museos',
    category: 'Cultura',
    stampColor: '#0891B2',
    iconName: 'color-palette-outline',
    isLocked: true,
    unlockRequirement: 'Crea o asiste a un evento de Cultura, Teatro, Cine o Arte.',
    souvenirNote: 'Participación en un plan cultural o artístico en Granada.',
    dateFormatted: 'Cultura',
  },
  {
    id: 'stamp-sports-event',
    eventTitle: 'Espíritu Deportivo',
    location: 'Pabellón Fuentenueva / Cartuja',
    category: 'Deporte',
    stampColor: '#059669',
    iconName: 'fitness-outline',
    isLocked: true,
    unlockRequirement: 'Crea o asiste a un plan deportivo (fútbol, pádel, gym, senderismo...).',
    souvenirNote: 'Participaste en una quedada o plan deportivo universitario.',
    dateFormatted: 'Deporte',
  },
  {
    id: 'stamp-party-event',
    eventTitle: 'Noche Universitaria',
    location: 'Pedro Antonio / Mae West / Centro',
    category: 'Fiesta & Ocio',
    stampColor: '#4F46E5',
    iconName: 'moon-outline',
    isLocked: true,
    unlockRequirement: 'Crea o asiste a una fiesta universitaria o quedada de ocio nocturno.',
    souvenirNote: 'Viviste una noche universitaria memorable.',
    dateFormatted: 'Fiesta',
  },
];

export const INITIAL_EVENT_PASSPORT: AttendedEventBadge[] = PREDEFINED_EVENT_PASSPORT;

export function getMergedPassportBadges(
  userStamps: AttendedEventBadge[] = [],
  profile?: PatioProfile | null
): AttendedEventBadge[] {
  const isAccountActive = Boolean(
    profile?.alias && profile.alias !== 'Invitado'
  );

  // Si está en Modo Invitado o ha cerrado sesión, todos los sellos están bloqueados
  if (!isAccountActive) {
    return PREDEFINED_EVENT_PASSPORT.map((badge) => ({
      ...badge,
      isLocked: true,
    }));
  }

  const userStampMap = new Map<string, AttendedEventBadge>();
  userStamps.forEach((s) => userStampMap.set(s.id, s));

  // Determine if Zaguan account stamp is unlocked:
  const hasZaguanLinked = Boolean(profile?.isZaguanLinked);

  return PREDEFINED_EVENT_PASSPORT.map((badge) => {
    // 1. Si el usuario ya lo tiene desbloqueado explícitamente en Firestore
    const unlocked = userStampMap.get(badge.id) || (badge.id === 'stamp-legendary-host' ? userStampMap.get('stamp-multi-events-created') : undefined);
    if (unlocked && !unlocked.isLocked) {
      return {
        ...badge,
        ...unlocked,
        isLocked: false,
      };
    }

    // 2. Sello cuenta Patio: siempre desbloqueado para cualquier usuario con cuenta activa
    if (badge.id === 'stamp-patio-account') {
      return {
        ...badge,
        isLocked: false,
      };
    }

    // 3. Sello cuenta Zaguán: desbloqueado si la cuenta está vinculada
    if (badge.id === 'stamp-zaguan-account') {
      return {
        ...badge,
        isLocked: !hasZaguanLinked,
      };
    }

    return badge;
  });
}

/**
 * Función utilitaria para otorgar un nuevo sello a un perfil
 */
export function awardPassportStamp(
  stampId: string,
  currentStamps: AttendedEventBadge[] = [],
  extraData?: Partial<AttendedEventBadge>
): AttendedEventBadge[] {
  const existing = currentStamps.find((s) => s.id === stampId);
  if (existing && !existing.isLocked) {
    return currentStamps;
  }
  const baseBadge = PREDEFINED_EVENT_PASSPORT.find((b) => b.id === stampId);
  if (!baseBadge) return currentStamps;

  const newBadge: AttendedEventBadge = {
    ...baseBadge,
    ...extraData,
    isLocked: false,
    dateFormatted: extraData?.dateFormatted || 'Hoy',
  };

  const otherStamps = currentStamps.filter((s) => s.id !== stampId);
  return [...otherStamps, newBadge];
}


