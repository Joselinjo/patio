export type CampusId =
  | 'all'
  | 'fuentenueva'
  | 'cartuja'
  | 'centro'
  | 'pts'
  | 'aynadamar';

export type UserRole = 'student' | 'external'; // 'student' = Estudiante, 'external' = No estudiante (Comunidad / Creador)

export interface Campus {
  id: CampusId;
  name: string;
  shortName: string;
  campusName: string;
  subtitle: string;
  color: string;
  logo: any;
  faculties?: string[];
}

export interface DuckAvatar {
  id: string;
  name: string;
  emoji?: string;
  iconName?: string;
  tagline: string;
  bgColor: string;
  accentColor: string;
  image?: any;
  isExclusive?: boolean;
}

export interface PatioProfile {
  uid?: string;
  alias: string;
  avatarId: string;
  campusId: CampusId;
  userRole?: UserRole;
  faculty?: string;
  createdAt: string;
  onboardingCompleted: boolean;
  isUgrVerified?: boolean;
  ugrEmail?: string;
  ugrVerifiedAt?: string;
  isZaguanLinked?: boolean;
  stamps?: AttendedEventBadge[];
  isAdFree?: boolean; // Acceso de por vida sin anuncios (otorgado al completar el pasaporte)
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
}

export interface BurstPoll {
  question?: string;
  options: PollOption[];
  totalVotes: number;
  userVotedOptionId?: string;
}

export type BurstBgTheme = 'crimson' | 'amber' | 'slate' | 'emerald' | 'purple' | 'blue' | 'white';

export interface BurstPost {
  id: string;
  authorAlias: string;
  authorAvatarId: string;
  campusId: CampusId;
  userRole?: UserRole;
  faculty?: string;
  content: string;
  bgTheme: BurstBgTheme;
  mediaUrl?: string;
  poll?: BurstPoll;
  reactions: {
    cuacks: number;
    fire: number;
    skull: number;
    coffee: number;
  };
  userReactions?: ('cuacks' | 'fire' | 'skull' | 'coffee')[];
  commentsCount: number;
  timeAgo: string;
  reportsCount: number;
  isReportedByMe?: boolean;
  // Campos del Plan Universitario
  planTitle?: string;
  planLocation?: string;
  planTime?: string;
  planCategory?: string;
  attendeesCount?: number;
  isAttendingByMe?: boolean;
  isCreatedByMe?: boolean;
  createdAt?: string;
  rawDate?: Date | string;
  isUntilDate?: boolean;
  isPrivate?: boolean;
  invitationCode?: string;
  normalizedCode?: string;
  // Campos de Conectores Inteligentes & Contacto Directo
  smartEmbedUrl?: string;
  smartEmbedProvider?: SmartEmbedProvider;
  contactMethod?: 'whatsapp' | 'instagram' | 'none';
  contactValue?: string;
}

export type SmartEmbedProvider =
  | 'playtomic'
  | 'strava'
  | 'maps'
  | 'fourvenues'
  | 'zaguan'
  | 'wuolah'
  | 'instagram'
  | 'spotify'
  | 'generic';

export interface PostComment {
  id: string;
  authorAlias: string;
  authorAvatarId: string;
  campusId?: CampusId;
  userRole?: UserRole;
  faculty?: string;
  content: string;
  timeAgo: string;
  createdAt?: string;
}

// Zaguán Integration: Planned Events & Social FOMO
export interface EventAttendee {
  id: string;
  alias: string;
  avatarId: string;
  campusId: CampusId;
  userRole?: UserRole;
  faculty?: string;
  isFriend?: boolean;
  joinedAt?: string;
}

export interface PlannedEvent {
  id: string;
  zaguanId: string;
  title: string;
  category: string;
  dateFormatted: string;
  time: string;
  location: string;
  venueName: string;
  price?: string;
  attendeesCount: number;
  attendingCampusDucks?: number; // Campo heredado (asistentes)
  myCampus: CampusId;
  isConfirmedByMe: boolean;
  attendees?: EventAttendee[];
  isPrivate?: boolean;
  fomoBadge?: string; // e.g. "Se llena hoy", "Tendencia Fuentenueva"
  invitationCode?: string;
  hostAlias?: string;
  authorAvatarId?: string;
  faculty?: string;
  timeAgo?: string;
  createdAt?: string;
  url?: string;
  sourceUrl?: string;
  imageUrl?: string;
  rawDate?: Date;
  isUntilDate?: boolean;
  isCreatedByMe?: boolean;
  isPatioPlan?: boolean;
  commentsCount?: number;
  reactions?: {
    cuacks: number;
    fire: number;
    skull: number;
    coffee: number;
  };
  userReactions?: ('cuacks' | 'fire' | 'skull' | 'coffee')[];
  content?: string;
  bgTheme?: BurstBgTheme;
  poll?: BurstPoll;
  // Campos de Conectores Inteligentes & Contacto Directo
  smartEmbedUrl?: string;
  smartEmbedProvider?: SmartEmbedProvider;
  contactMethod?: 'whatsapp' | 'instagram' | 'none';
  contactValue?: string;
}

// Event Passport: Biblioteca de eventos asistidos / Sellos conmemorativos
export interface AttendedEventBadge {
  id: string;
  eventTitle: string;
  dateFormatted?: string;
  location: string;
  category: string;
  stampColor: string;
  stampEmoji?: string;
  iconName?: string;
  companions?: string[]; // Aliases de amigos que fueron
  rating?: number; // 1 a 5 estrellas
  souvenirNote?: string;
  isLocked?: boolean;
  unlockRequirement?: string;
}



