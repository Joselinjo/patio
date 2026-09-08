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
  checkedInLibraryId?: string;
  isUgrVerified?: boolean;
  ugrEmail?: string;
  ugrVerifiedAt?: string;
}

export type LibraryOccupancyStatus = 'low' | 'medium' | 'high' | 'full';

export interface Library {
  id: string;
  name: string;
  shortName: string;
  campusId: CampusId;
  location: string;
  capacity: number;
  occupancyPercent: number;
  ducksCount: number;
  status: LibraryOccupancyStatus;
  hours: string;
  lastUpdated: string;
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
}

// Zaguán Integration: Planned Events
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
