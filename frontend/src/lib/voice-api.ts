import { api } from './api';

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

export const voiceApi = {
  /**
   * POST /api/v1/voice/command (or /ai/voice-command fallback)
   * Process spoken command or typed command transcript.
   */
  async processCommand(
    command: string,
    options: {
      confirmed?: boolean;
      actionPayload?: any;
      timezone?: string;
      currentTime?: string;
    } = {},
  ): Promise<VoiceCommandResult> {
    const payload = {
      command,
      confirmed: options.confirmed,
      actionPayload: options.actionPayload,
      timezone: options.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      currentTime: options.currentTime || new Date().toISOString(),
    };

    try {
      const res = await api.post('/voice/command', payload);
      return res.data.data;
    } catch (err) {
      // Fallback try /ai/voice-command
      const fallbackRes = await api.post('/ai/voice-command', payload);
      return fallbackRes.data.data;
    }
  },

  /**
   * POST /api/v1/voice/confirm (or /ai/voice/confirm fallback)
   * Execute or cancel an action requiring sensitive confirmation.
   */
  async confirmAction(
    confirmed: boolean,
    actionPayload?: any,
    intent?: string,
  ): Promise<VoiceCommandResult> {
    const payload = {
      confirmed,
      actionPayload,
      intent,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };

    try {
      const res = await api.post('/voice/confirm', payload);
      return res.data.data;
    } catch (err) {
      const fallbackRes = await api.post('/ai/voice/confirm', payload);
      return fallbackRes.data.data;
    }
  },

  /**
   * GET /api/v1/voice/history
   * Retrieve recent voice command history.
   */
  async getHistory(): Promise<VoiceCommandLogEntity[]> {
    try {
      const res = await api.get('/voice/history');
      return res.data.data || [];
    } catch {
      return [];
    }
  },
};
