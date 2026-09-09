export type CampusId = 'fuentenueva' | 'cartuja' | 'centro' | 'pts' | 'aynadamar';

export interface Campus {
  id: CampusId;
  name: string;
  subtitle: string;
  color: string;
  faculties: string[];
}

export interface DuckAvatar {
  id: string;
  name: string;
  emoji: string;
  tagline: string;
  bgColor: string;
  accentColor: string;
}

export interface PatioProfile {
  uid?: string;
  alias: string;
  avatarId: string;
  campusId: CampusId;
  faculty: string;
  createdAt: string;
  onboardingCompleted: boolean;
  isUgrVerified?: boolean;
  ugrEmail?: string;
  ugrVerifiedAt?: string;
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
  faculty: string;
  content: string;
  bgTheme: BurstBgTheme;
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
}

export interface PostComment {
  id: string;
  authorAlias: string;
  authorAvatarId: string;
  faculty: string;
  content: string;
  timeAgo: string;
  createdAt?: string;
}

// Zaguán Integration: Planned Events & Social FOMO
export interface EventAttendee {
  id: string;
  alias: string;
  avatarId: string;
  faculty: string;
  campusId: CampusId;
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
  attendingCampusDucks: number; // Students from your campus going
  myCampus: CampusId;
  isConfirmedByMe: boolean;
  attendees?: EventAttendee[];
  isPrivate?: boolean;
  fomoBadge?: string; // e.g. "🔥 Se llena hoy", "⚡ Tendencia Fuentenueva"
  invitationCode?: string;
  hostAlias?: string;
  url?: string;
  sourceUrl?: string;
}

// Event Passport: Biblioteca de eventos asistidos / Sellos conmemorativos
export interface AttendedEventBadge {
  id: string;
  eventTitle: string;
  dateFormatted: string;
  location: string;
  category: string;
  stampColor: string;
  stampEmoji: string;
  companions: string[]; // Aliases de amigos que fueron
  rating?: number; // 1 a 5 estrellas
  souvenirNote?: string;
}



// Personal 1-to-1 Chats
export interface ChatMessage {
  id: string;
  senderAlias: string;
  text: string;
  timestamp: string;
  isMe: boolean;
}

export interface DirectChat {
  id: string;
  recipientAlias: string;
  recipientAvatarId: string;
  recipientCampusId: CampusId;
  recipientFaculty: string;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  relatedEventTitle?: string;
  messages: ChatMessage[];
}
