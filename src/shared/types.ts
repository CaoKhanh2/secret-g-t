export type EventStatus = 'SETUP' | 'WAITING' | 'DRAWING' | 'CLOSED' | 'REVEALED';

export interface EventConfig {
  title: string;
  openAt: string | null;       // ISO timestamp
  deadlineAt: string | null;   // ISO timestamp
  revealAt: string | null;     // ISO timestamp
  budget: string;
  handoverInfo: string;
  notes: string;
  locked: boolean;
  forcedClosed: boolean;
  forcedClosedAt: string | null;
  forcedRevealed: boolean;
  forcedRevealedAt: string | null;
  demoMode: boolean;
}

export interface ParticipantRecord {
  id: string;
  orderIndex: number;          // Original 0..N-1 order entered by Admin
  name: string;
  employeeId: string;          // Employee ID (Mã nhân viên, e.g. NV001)
  code: string;                // 6-char backup code
  receiverId: string;
  giftNumber: number;          // 1..N independent random permutation
  drawn: boolean;
  drawnAt: string | null;      // Server ISO timestamp
  userAgent: string | null;
  alias?: string | null;       // Optional anonymous nickname chosen by giver
  lockedDeviceToken?: string | null; // Binds 1 participant <-> 1 device after drawing
}

export type AuditAction =
  | 'ADMIN_SETUP_PASSWORD'
  | 'CREATE_PAIRINGS'
  | 'DRAW_SUCCESS'
  | 'DRAW_REPEAT_VIEW'
  | 'REGENERATE_CODE'
  | 'VIEW_FULL_PAIRINGS'
  | 'EXPORT_FULL_CSV'
  | 'EXPORT_REVEAL_CSV'
  | 'EXPORT_CODES_CSV'
  | 'EXTEND_DEADLINE'
  | 'CLOSE_EARLY'
  | 'FORCE_CLOSE'
  | 'AUTO_CLOSE'
  | 'REVEAL_NOW'
  | 'RESHUFFLE_PAIRINGS'
  | 'RESET_ALL'
  | 'DEMO_INITIALIZED';

export interface AuditLogEntry {
  id: string;
  timestamp: string;           // Server ISO timestamp
  action: AuditAction;
  actor: string;
  details: string;
}

export interface PublicEventStatusResponse {
  serverTime: number;
  timezone: 'Asia/Ho_Chi_Minh';
  status: EventStatus;
  title: string;
  openAt: string | null;
  deadlineAt: string | null;
  revealAt: string | null;
  budget: string;
  handoverInfo: string;
  notes: string;
  totalParticipants: number;
  drawnCount: number;
  deadlinePassedWithPending: boolean;
  demoMode: boolean;
}

export interface DrawVerifyResponse {
  serverTime: number;
  status: EventStatus;
  participantName: string;
  employeeId: string;
  alias?: string | null;
  aliasSuggestions?: string[];
  alreadyDrawn: boolean;
  drawnAt: string | null;
  canDrawNow: boolean;
}

export interface DrawExecuteResponse {
  serverTime: number;
  status: EventStatus;
  giverName: string;
  giverEmployeeId: string;
  giverAlias?: string | null;
  receiverName: string;
  giftNumber: number;
  giftNumberFormatted: string;
  drawnAt: string;
  isFirstDraw: boolean;
  budget: string;
  handoverInfo: string;
  notes: string;
}

/**
 * STRICTLY ANONYMOUS REVEAL ITEM:
 * Must NEVER include giverId, giverName, or personal code.
 */
export interface RevealItem {
  orderIndex: number;
  receiverName: string;
  giftNumber: number;
  giftNumberFormatted: string;
  giverAlias?: string | null;
}

export interface RevealResponse {
  serverTime: number;
  status: EventStatus;
  title: string;
  revealAt: string | null;
  isRevealed: boolean;
  totalParticipants: number;
  items: RevealItem[];
}

export interface AdminParticipantOverview {
  id: string;
  orderIndex: number;
  name: string;
  employeeId: string;
  code: string;
  drawn: boolean;
  drawnAt: string | null;
  alias?: string | null;
  receiverName: string;
  receiverEmployeeId: string;
  giftNumber: number;
  giftNumberFormatted: string;
}

export interface AdminFullPairingRow {
  orderIndex: number;
  giverId: string;
  giverName: string;
  receiverId: string;
  receiverName: string;
  giftNumber: number;
  giftNumberFormatted: string;
  drawn: boolean;
  drawnAt: string | null;
}

export interface AdminOverviewResponse {
  serverTime: number;
  status: EventStatus;
  config: EventConfig;
  totalParticipants: number;
  drawnCount: number;
  pendingCount: number;
  deadlinePassedWithPending: boolean;
  participants: AdminParticipantOverview[];
  auditLogs: AuditLogEntry[];
}

export interface PairingTestSummary {
  iterations: number;
  minN: number;
  maxN: number;
  passed: boolean;
  failures: number;
  durationMs: number;
  checks: {
    noSelfGifting: boolean;
    exactOneGiveOneReceive: boolean;
    singleHamiltonianCycleNoTwoLoops: boolean;
    giftNumberPermutationValid: boolean;
    uniqueUnambiguousCodes: boolean;
  };
  sampleError?: string;
}
