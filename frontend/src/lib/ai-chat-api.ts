import { api } from './api';

export interface OllamaStatus {
  online: boolean;
  baseUrl: string;
  defaultModel: string;
  activeModel: string;
  availableModels: string[];
  error?: string;
  setupInstructions?: {
    step1: string;
    step2: string;
    step3: string;
  };
}

export interface TaskProposal {
  title: string;
  description?: string;
  category?: 'STUDY' | 'WORK' | 'PERSONAL' | 'HEALTH' | 'FITNESS' | 'FINANCE' | 'OTHER';
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  estimatedMinutes?: number;
  date?: string;
  startTime?: string;
  deadline?: string;
  notes?: string;
}

export type ProposedTask = TaskProposal;

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  content: string;
  metadata?: {
    proposedTasks?: TaskProposal[];
    modelUsed?: string;
    durationMs?: number;
  };
  createdAt: string;
}

export interface ConversationItem {
  id: string;
  userId?: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  lastMessage?: string;
  messageCount?: number;
  messages?: ChatMessageItem[];
}

export interface SendMessagePayload {
  conversationId?: string;
  message: string;
  model?: string;
  includeContext?: boolean;
}

export interface SendMessageResponse {
  conversationId: string;
  userMessage: ChatMessageItem;
  assistantMessage: ChatMessageItem;
  reply: string;
  proposedTasks: TaskProposal[];
  modelUsed: string;
  durationMs?: number;
}

export const aiChatApi = {
  // 1. Check Ollama local status
  async getOllamaStatus(): Promise<OllamaStatus> {
    try {
      const res = await api.get('/ai/ollama/status');
      if (res.data?.data) {
        return res.data.data;
      }
    } catch (err: any) {
      // offline fallback
    }

    return {
      online: false,
      baseUrl: 'http://127.0.0.1:11434',
      defaultModel: 'llama3.2:1b',
      activeModel: 'llama3.2:1b',
      availableModels: [],
      error: 'Ollama is not running locally at http://127.0.0.1:11434',
      setupInstructions: {
        step1: 'Download Ollama for Windows from https://ollama.com/download/windows',
        step2: 'Open your terminal and run: ollama run llama3.2:1b',
        step3: 'Keep Ollama running in the background and click "Check Connection"',
      },
    };
  },

  // 2. Get past conversations
  async getConversations(): Promise<ConversationItem[]> {
    try {
      const res = await api.get('/ai/conversations');
      return res.data?.data || [];
    } catch {
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem('lifepilot_chats_cache');
        if (cached) {
          try {
            return JSON.parse(cached);
          } catch {}
        }
      }
      return [];
    }
  },

  // 3. Create conversation
  async createConversation(title?: string): Promise<ConversationItem> {
    try {
      const res = await api.post('/ai/conversations', { title });
      return res.data?.data;
    } catch {
      const fallback: ConversationItem = {
        id: 'local-conv-' + Date.now(),
        title: title || 'New Conversation',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messages: [],
      };
      return fallback;
    }
  },

  // 4. Get single conversation with full message history
  async getConversation(id: string): Promise<ConversationItem> {
    try {
      const res = await api.get(`/ai/conversations/${id}`);
      return res.data?.data;
    } catch (err: any) {
      throw err;
    }
  },

  // 5. Delete conversation
  async deleteConversation(id: string): Promise<void> {
    try {
      await api.delete(`/ai/conversations/${id}`);
    } catch {}
  },

  // 6. Send message to local Ollama chatbot
  async sendMessage(payload: SendMessagePayload): Promise<SendMessageResponse> {
    const res = await api.post('/ai/chat', payload);

    if (res.data?.success === false) {
      throw new Error(res.data?.error || 'Failed to generate response from Ollama.');
    }

    return res.data?.data;
  },
};
