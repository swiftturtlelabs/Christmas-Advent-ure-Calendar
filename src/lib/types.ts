export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  createdAt: string;
  apiKeyHash?: string;
  apiKeyPrefix?: string;
  apiKeyCreatedAt?: string;
}

export interface CollaboratorProfile {
  displayName: string;
  email: string;
}

export interface CalendarInvite {
  slug: string;
  createdBy: string;
  createdAt: string;
  revoked?: boolean;
}

export interface Calendar {
  slug: string;
  ownerUid: string;
  title: string;
  year: number;
  /** When true, show the calendar year beside the title on the public page. */
  showYear?: boolean;
  lockMode: 'open' | 'date_locked';
  unlockPrompt?: string;
  unlockAnswerHash?: string;
  unlockAnswerSalt?: string;
  /** Users with full edit access besides the owner. */
  collaboratorUids?: string[];
  /** Denormalized display info for collaborators (updated on invite accept). */
  collaboratorProfiles?: Record<string, CollaboratorProfile>;
  /** Active invite link token; absent when sharing is off. */
  inviteToken?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DayContent {
  dayNumber: number;
  title: string;
  message: string;
  imageUrl?: string;
  sourceStockId?: string;
  token: string;
  updatedAt: string;
}

export interface DayLink {
  slug: string;
  dayNumber: number;
}

export type ActivityType = 'calendar_view' | 'day_view';

/** Anonymous public usage beacon written from calendar/day pages. */
export interface ActivityEvent {
  type: ActivityType;
  slug: string;
  path: string;
  at: string;
  sessionId: string;
  ownerUid?: string;
  dayNumber?: number;
  locked?: boolean;
}

export interface StockAdventure {
  id: string;
  title: string;
  description: string;
  category: string;
  /** General topic tags (indoor, food, etc.). Not shown in the suggestions UI. */
  tags: string[];
  /**
   * Hidden day-affinity tags used only for ranking suggestions.
   * Prefer concrete day numbers ("1"…"24") and/or phases: early | mid | late | eve.
   */
  dayTags: string[];
}

export interface DayDraft {
  title: string;
  message: string;
  sourceStockId?: string;
}

export interface CalendarAdminConfig {
  unlockCode?: string;
}

export interface CalendarSettingsPatch {
  lockMode: Calendar['lockMode'];
  showYear?: boolean;
  unlockPrompt?: string;
  unlockAnswer?: string;
}
