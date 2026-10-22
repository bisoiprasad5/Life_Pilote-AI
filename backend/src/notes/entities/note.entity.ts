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
