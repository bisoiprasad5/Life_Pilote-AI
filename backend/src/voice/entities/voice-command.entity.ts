export type VoiceIntent =
  | 'REMIND'
  | 'QUERY_NEXT_TASK'
  | 'CREATE_TASK'
  | 'RESCHEDULE_TASK'
  | 'DELETE_TASK'
  | 'DELETE_NOTE'
  | 'CHANGE_DEADLINE'
  | 'MAJOR_SCHEDULE_CHANGE'
  | 'QUERY_SCHEDULE'
  | 'QUERY_NOTES'
  | 'GENERAL_CHAT'
  | 'UNKNOWN';

export type VoiceActionType =
  | 'CREATE_REMINDER'
  | 'GET_NEXT_TASK'
  | 'CREATE_TASK'
  | 'RESCHEDULE_TASK'
  | 'DELETE_TASK'
  | 'DELETE_NOTE'
  | 'UPDATE_DEADLINE'
  | 'MAJOR_SCHEDULE_CHANGE'
  | 'LIST_SCHEDULE'
  | 'LIST_NOTES'
  | 'CONVERSATION'
  | 'NO_OP';

export interface VoiceCommandResult {
  success: boolean;
  transcript: string;
  intent: VoiceIntent;
  action: VoiceActionType;
  spokenResponse: string;
  displayText: string;
  requiresConfirmation: boolean;
  confirmationPrompt: string | null;
  confirmationToken?: string | null;
  actionPayload: any | null;
  data: any | null;
  timestamp: string;
}

export interface VoiceCommandLogEntity {
  id: string;
  userId: string;
  transcript: string;
  intent: VoiceIntent;
  action: VoiceActionType;
  requiresConfirmation: boolean;
  confirmed: boolean;
  executed: boolean;
  spokenResponse: string;
  createdAt: string;
}
