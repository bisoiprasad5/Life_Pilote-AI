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
