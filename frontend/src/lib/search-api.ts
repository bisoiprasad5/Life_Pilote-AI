import { api } from './api';

export type SearchResultType =
  | 'TASK'
  | 'NOTE'
  | 'GOAL'
  | 'HABIT'
  | 'STUDY'
  | 'MEAL'
  | 'CALENDAR';

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle?: string | null;
  snippet?: string | null;
  type: SearchResultType;
  categoryName: string;
  url: string;
  badge?: string | null;
  priority?: string | null;
  status?: string | null;
  date?: string | null;
  metadata?: Record<string, any>;
}

export interface CategorizedSearchResults {
  tasks: SearchResultItem[];
  notes: SearchResultItem[];
  goals: SearchResultItem[];
  habits: SearchResultItem[];
  study: SearchResultItem[];
  meals: SearchResultItem[];
  calendar: SearchResultItem[];
}

export interface GlobalSearchResponse {
  query: string;
  totalCount: number;
  tookMs: number;
  categories: CategorizedSearchResults;
  countsByCategory: {
    tasks: number;
    notes: number;
    goals: number;
    habits: number;
    study: number;
    meals: number;
    calendar: number;
  };
}

export const searchApi = {
  /**
   * GET /api/v1/search?q=...&category=...&limit=...
   * Fast global search across tasks, notes, goals, habits, study plans, meals, and calendar.
   */
  async search(
    query: string,
    options: {
      category?: string;
      limit?: number;
    } = {},
  ): Promise<GlobalSearchResponse> {
    const q = query.trim();
    if (!q) {
      return {
        query: '',
        totalCount: 0,
        tookMs: 0,
        categories: {
          tasks: [],
          notes: [],
          goals: [],
          habits: [],
          study: [],
          meals: [],
          calendar: [],
        },
        countsByCategory: {
          tasks: 0,
          notes: 0,
          goals: 0,
          habits: 0,
          study: 0,
          meals: 0,
          calendar: 0,
        },
      };
    }

    const params: Record<string, any> = { q };
    if (options.category && options.category !== 'all') {
      params.category = options.category;
    }
    if (options.limit) {
      params.limit = options.limit;
    }

    try {
      const res = await api.get('/search', { params });
      return res.data.data;
    } catch (err: any) {
      // Return empty results on error rather than crashing UI
      return {
        query: q,
        totalCount: 0,
        tookMs: 0,
        categories: {
          tasks: [],
          notes: [],
          goals: [],
          habits: [],
          study: [],
          meals: [],
          calendar: [],
        },
        countsByCategory: {
          tasks: 0,
          notes: 0,
          goals: 0,
          habits: 0,
          study: 0,
          meals: 0,
          calendar: 0,
        },
      };
    }
  },
};
