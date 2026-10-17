import { api } from './api';

export type GroceryCategory =
  | 'Vegetables'
  | 'Fruits'
  | 'Grains'
  | 'Protein'
  | 'Dairy'
  | 'Spices'
  | 'Other';

export const GROCERY_CATEGORIES: GroceryCategory[] = [
  'Vegetables',
  'Fruits',
  'Grains',
  'Protein',
  'Dairy',
  'Spices',
  'Other',
];

export const CATEGORY_ICONS: Record<GroceryCategory, string> = {
  Vegetables: '🥦',
  Fruits: '🍎',
  Grains: '🌾',
  Protein: '🍗',
  Dairy: '🥛',
  Spices: '🧂',
  Other: '📦',
};

export const CATEGORY_COLORS: Record<GroceryCategory, { bg: string; text: string; border: string }> = {
  Vegetables: {
    bg: 'bg-emerald-500/10 dark:bg-emerald-500/15',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-500/30',
  },
  Fruits: {
    bg: 'bg-rose-500/10 dark:bg-rose-500/15',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-500/30',
  },
  Grains: {
    bg: 'bg-amber-500/10 dark:bg-amber-500/15',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-500/30',
  },
  Protein: {
    bg: 'bg-red-500/10 dark:bg-red-500/15',
    text: 'text-red-700 dark:text-red-300',
    border: 'border-red-500/30',
  },
  Dairy: {
    bg: 'bg-cyan-500/10 dark:bg-cyan-500/15',
    text: 'text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-500/30',
  },
  Spices: {
    bg: 'bg-orange-500/10 dark:bg-orange-500/15',
    text: 'text-orange-700 dark:text-orange-300',
    border: 'border-orange-500/30',
  },
  Other: {
    bg: 'bg-slate-500/10 dark:bg-slate-500/15',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-500/30',
  },
};

export interface GroceryItem {
  id: string;
  userId: string;
  mealId?: string | null;
  name: string;
  quantity: number;
  unit?: string | null;
  category: GroceryCategory;
  isBought: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryGroup {
  category: GroceryCategory;
  count: number;
  boughtCount: number;
  items: GroceryItem[];
}

export interface GroceryListResponse {
  totalItems: number;
  boughtItems: number;
  pendingItems: number;
  categories: CategoryGroup[];
  items: GroceryItem[];
}

export interface CreateGroceryItemPayload {
  name: string;
  quantity?: number;
  unit?: string;
  category?: GroceryCategory;
  mealId?: string;
}

export interface UpdateGroceryItemPayload {
  name?: string;
  quantity?: number;
  unit?: string;
  category?: GroceryCategory;
  isBought?: boolean;
}

export const groceryApi = {
  async getItems(filter?: { category?: string; isBought?: boolean }): Promise<GroceryListResponse> {
    const params: any = {};
    if (filter?.category) params.category = filter.category;
    if (filter?.isBought !== undefined) params.isBought = filter.isBought.toString();
    const res = await api.get('/groceries', { params });
    return res.data?.data;
  },

  async generateFromMealPlan(
    mealPlanId?: string,
    clearExisting?: boolean,
  ): Promise<GroceryListResponse> {
    const res = await api.post('/groceries/generate-from-meal-plan', {
      mealPlanId,
      clearExisting,
    });
    return res.data?.data;
  },

  async addItem(payload: CreateGroceryItemPayload): Promise<GroceryItem> {
    const res = await api.post('/groceries', payload);
    return res.data?.data;
  },

  async updateItem(id: string, payload: UpdateGroceryItemPayload): Promise<GroceryItem> {
    const res = await api.patch(`/groceries/${id}`, payload);
    return res.data?.data;
  },

  async checkItem(id: string): Promise<GroceryItem> {
    const res = await api.patch(`/groceries/${id}/check`);
    return res.data?.data;
  },

  async uncheckItem(id: string): Promise<GroceryItem> {
    const res = await api.patch(`/groceries/${id}/uncheck`);
    return res.data?.data;
  },

  async deleteItem(id: string): Promise<void> {
    await api.delete(`/groceries/${id}`);
  },

  async clearBought(): Promise<{ deletedCount: number }> {
    const res = await api.delete('/groceries/clear-bought');
    return res.data?.data;
  },

  async clearAll(): Promise<{ deletedCount: number }> {
    const res = await api.delete('/groceries/clear-all');
    return res.data?.data;
  },
};
