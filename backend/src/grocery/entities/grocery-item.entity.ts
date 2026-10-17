export enum GroceryCategory {
  VEGETABLES = 'Vegetables',
  FRUITS = 'Fruits',
  GRAINS = 'Grains',
  PROTEIN = 'Protein',
  DAIRY = 'Dairy',
  SPICES = 'Spices',
  OTHER = 'Other',
}

export const GROCERY_CATEGORIES: GroceryCategory[] = [
  GroceryCategory.VEGETABLES,
  GroceryCategory.FRUITS,
  GroceryCategory.GRAINS,
  GroceryCategory.PROTEIN,
  GroceryCategory.DAIRY,
  GroceryCategory.SPICES,
  GroceryCategory.OTHER,
];

export interface GroceryItemEntity {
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
  items: GroceryItemEntity[];
}

export interface GroceryListResponse {
  totalItems: number;
  boughtItems: number;
  pendingItems: number;
  categories: CategoryGroup[];
  items: GroceryItemEntity[];
}
