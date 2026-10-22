import { api } from './api';

export interface NoteEntity {
  id: string;
  userId: string;
  categoryId?: string | null;
  taskId?: string | null;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  isAudio: boolean;
  audioUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  task?: {
    id: string;
    title: string;
    status: string;
    priority: string;
    taskCategory?: string;
  } | null;
  summary?: string | null;
}

export interface NoteSummaryResponse {
  summary: string;
  keyPoints: string[];
  actionItems: string[];
  suggestedTags: string[];
  wordCount: number;
  readingTimeMinutes: number;
  originalTitle?: string;
  noteId?: string;
}

export interface CreateNoteInput {
  title: string;
  content: string;
  tags?: string[];
  isPinned?: boolean;
  taskId?: string;
  categoryId?: string;
  isAudio?: boolean;
  audioUrl?: string;
}

export interface UpdateNoteInput {
  title?: string;
  content?: string;
  tags?: string[];
  isPinned?: boolean;
  taskId?: string;
  categoryId?: string;
  isAudio?: boolean;
  audioUrl?: string;
}

export interface QueryNotesInput {
  search?: string;
  tag?: string;
  isPinned?: boolean;
  taskId?: string;
  page?: number;
  limit?: number;
}

const LOCAL_STORAGE_KEY = 'lifepilot_notes_cache';

export const notesApi = {
  // 1. Get all notes with filters
  async getNotes(params?: QueryNotesInput): Promise<{ data: NoteEntity[]; total: number }> {
    try {
      const res = await api.get('/notes', { params });
      if (res.data?.data) {
        if (typeof window !== 'undefined') {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(res.data.data));
        }
        return {
          data: res.data.data,
          total: res.data.meta?.total ?? res.data.data.length,
        };
      }
    } catch {
      // offline fallback
    }

    // Offline / LocalStorage fallback
    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (cached) {
        try {
          const parsed = JSON.parse(cached) as NoteEntity[];
          let filtered = parsed;
          if (params?.search) {
            const s = params.search.toLowerCase();
            filtered = filtered.filter(
              (n) =>
                n.title.toLowerCase().includes(s) ||
                n.content.toLowerCase().includes(s) ||
                n.tags.some((t) => t.toLowerCase().includes(s)),
            );
          }
          if (params?.tag) {
            filtered = filtered.filter((n) => n.tags.includes(params.tag!.toLowerCase()));
          }
          if (params?.isPinned !== undefined) {
            filtered = filtered.filter((n) => n.isPinned === params.isPinned);
          }
          if (params?.taskId) {
            filtered = filtered.filter((n) => n.taskId === params.taskId);
          }
          return { data: filtered, total: filtered.length };
        } catch {}
      }
    }

    // Default sample notes
    const defaults: NoteEntity[] = [
      {
        id: 'sample-1',
        userId: 'usr-1',
        title: 'Architecture Decision: Hybrid State Resilience',
        content: 'LifePilot implements dual persistence: PostgreSQL Prisma for reliable distributed storage and in-memory caches for offline development resilience.',
        tags: ['architecture', 'backend', 'resilience'],
        isPinned: true,
        isAudio: false,
        createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
        updatedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
      {
        id: 'sample-2',
        userId: 'usr-1',
        title: 'Deep Work Philosophy: Newport Summary',
        content: 'High-quality work produced = (time spent) x (intensity of focus). Shield the 6 PM–9 PM circadian peak from notifications to achieve cognitive flow state.',
        tags: ['study', 'productivity', 'habits'],
        isPinned: true,
        isAudio: false,
        createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
        updatedAt: new Date(Date.now() - 3600000 * 12).toISOString(),
      },
      {
        id: 'sample-3',
        userId: 'usr-1',
        title: 'Weekly Sprint Retrospective',
        content: 'Delivered smart task scheduling and water hydration tracking. Need to optimize client bundle size and finalize progress analytics dashboard.',
        tags: ['work', 'sprint', 'retro'],
        isPinned: false,
        isAudio: false,
        createdAt: new Date(Date.now() - 3600000 * 72).toISOString(),
        updatedAt: new Date(Date.now() - 3600000 * 36).toISOString(),
      },
    ];

    return { data: defaults, total: defaults.length };
  },

  // 2. Get single note
  async getNote(id: string): Promise<NoteEntity> {
    const res = await api.get(`/notes/${id}`);
    return res.data?.data;
  },

  // 3. Create note
  async createNote(input: CreateNoteInput): Promise<NoteEntity> {
    const res = await api.post('/notes', input);
    return res.data?.data;
  },

  // 4. Update note
  async updateNote(id: string, input: UpdateNoteInput): Promise<NoteEntity> {
    const res = await api.patch(`/notes/${id}`, input);
    return res.data?.data;
  },

  // 5. Delete note
  async deleteNote(id: string): Promise<void> {
    await api.delete(`/notes/${id}`);
  },

  // 6. Toggle pin status
  async togglePin(id: string, isPinned?: boolean): Promise<NoteEntity> {
    const res = await api.patch(`/notes/${id}/pin`, { isPinned });
    return res.data?.data;
  },

  // 7. Get user tags
  async getTags(): Promise<{ tag: string; count: number }[]> {
    try {
      const res = await api.get('/notes/tags');
      if (res.data?.data) return res.data.data;
    } catch {}
    return [
      { tag: 'architecture', count: 4 },
      { tag: 'study', count: 3 },
      { tag: 'productivity', count: 2 },
      { tag: 'backend', count: 2 },
      { tag: 'work', count: 1 },
    ];
  },

  // 8. AI Note Summarization (POST /api/ai/summarize-note)
  async summarizeNote(input: {
    noteId?: string;
    content?: string;
    title?: string;
  }): Promise<NoteSummaryResponse> {
    const res = await api.post('/ai/summarize-note', input);
    return res.data?.data;
  },
};
