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
}
