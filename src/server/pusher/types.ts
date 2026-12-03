export interface PickMadeEventPayload {
  pickNumber: number;
  teamName: string;
  playerId?: number;
  playerName: string;
  isWriteIn?: boolean;
  nextPickTeamName?: string;
  nextPickId?: number;
}

export interface TurnStartedEventPayload {
  pickId: number;
  pickNumber?: number;
  teamName?: string;
  clockEndsAt?: string;
}

export interface PickOverdueEventPayload {
  pickId: number;
  pickNumber?: number;
  teamName?: string;
}

export type DraftEventName = "pick-made" | "turn-started" | "pick-overdue";
