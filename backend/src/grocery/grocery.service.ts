import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DietService } from '../diet/diet.service';
import {
  GroceryCategory,
  GROCERY_CATEGORIES,
  GroceryItemEntity,
  GroceryListResponse,
  CategoryGroup,
} from './entities/grocery-item.entity';
import { CreateGroceryItemDto } from './dto/create-grocery-item.dto';
import { UpdateGroceryItemDto } from './dto/update-grocery-item.dto';
import { GenerateGroceryDto } from './dto/generate-grocery.dto';
import { parseIngredient, classifyIngredient } from './grocery.classifier';
import * as crypto from 'crypto';

@Injectable()
export class GroceryService {
  private readonly logger = new Logger(GroceryService.name);

  // In-memory resilient storage for offline development resilience
  private memoryGroceryItems = new Map<string, GroceryItemEntity>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly dietService: DietService,
  ) {}

  /**
   * Helper to format items into category-grouped response
   */
  private formatGroceryResponse(items: GroceryItemEntity[]): GroceryListResponse {
    const totalItems = items.length;
    const boughtItems = items.filter((i) => i.isBought).length;
    const pendingItems = totalItems - boughtItems;

    const categories: CategoryGroup[] = GROCERY_CATEGORIES.map((cat) => {
      const catItems = items.filter((i) => i.category === cat);
      return {
        category: cat,
        count: catItems.length,
        boughtCount: catItems.filter((i) => i.isBought).length,
        items: catItems,
      };
    });

    return {
      totalItems,
      boughtItems,
      pendingItems,
      categories,
      items,
    };
  }

  // ===========================================================================
  // 1. AUTOMATICALLY GENERATE GROCERY ITEMS FROM MEAL PLANS
  // ===========================================================================
  async generateFromMealPlan(
    userId: string,
    dto: GenerateGroceryDto,
  ): Promise<GroceryListResponse> {
    let mealPlan = null;

    if (dto.mealPlanId) {
      mealPlan = await this.dietService.getMealPlanById(userId, dto.mealPlanId).catch(() => null);
    }

    if (!mealPlan) {
      const plans = await this.dietService.getMealPlans(userId);
      if (plans.length > 0) {
        mealPlan = plans[0];
      }
    }

    if (!mealPlan || !mealPlan.meals || mealPlan.meals.length === 0) {
      throw new NotFoundException(
        'No meal plan found to generate groceries from. Please generate or select a meal plan first.',
      );
    }

    // Optional: Clear existing grocery list if requested
    if (dto.clearExisting) {
      await this.clearAll(userId);
    }

    // Extract all ingredients across all meals in the meal plan
    const ingredientAggregator = new Map<
      string,
      {
        name: string;
        quantity: number;
        unit: string;
        category: GroceryCategory;
        mealId?: string;
      }
    >();

    for (const meal of mealPlan.meals) {
      let ingredients = meal.ingredients || [];
      if (ingredients.length === 0) {
        const template = this.dietService.getRecipeByName(meal.recipeName);
        if (template && template.ingredients) {
          ingredients = template.ingredients;
        }
      }

      for (const rawIng of ingredients) {
        const parsed = parseIngredient(rawIng);
        const aggKey = `${parsed.name.toLowerCase()}__${parsed.unit.toLowerCase()}`;

        if (ingredientAggregator.has(aggKey)) {
          const existing = ingredientAggregator.get(aggKey)!;
          existing.quantity = Math.round((existing.quantity + parsed.quantity) * 10) / 10;
        } else {
          ingredientAggregator.set(aggKey, {
            name: parsed.name,
            quantity: parsed.quantity,
            unit: parsed.unit,
            category: parsed.category,
            mealId: meal.id,
          });
        }
      }
    }

    const createdItems: GroceryItemEntity[] = [];
    const now = new Date();

    for (const [, itemData] of ingredientAggregator.entries()) {
      const id = crypto.randomUUID();
      const entity: GroceryItemEntity = {
        id,
        userId,
        mealId: itemData.mealId || null,
        name: itemData.name,
        quantity: itemData.quantity,
        unit: itemData.unit,
        category: itemData.category,
        isBought: false,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      // Persist in PostgreSQL via Prisma
      if (this.prisma.isConnected) {
        try {
          const persisted = await this.prisma.groceryItem.create({
            data: {
              id,
              userId,
              mealId: itemData.mealId || undefined,
              name: itemData.name,
              quantity: itemData.quantity,
              unit: itemData.unit,
              category: itemData.category,
              isBought: false,
            },
          });
          entity.createdAt = persisted.createdAt.toISOString();
          entity.updatedAt = persisted.updatedAt.toISOString();
        } catch (err: any) {
          this.logger.warn(`Prisma grocery item persist error: ${err.message}. Using memory fallback.`);
        }
      }

      this.memoryGroceryItems.set(id, entity);
      createdItems.push(entity);
    }

    this.logger.log(
      `Generated ${createdItems.length} grocery items from meal plan "${mealPlan.title}" for user ${userId}`,
    );

    // Return the combined current grocery list for the user
    return this.getItems(userId);
  }

  // ===========================================================================
  // 2. GET GROCERY ITEMS & SUMMARY
  // ===========================================================================
  async getItems(
    userId: string,
    filter?: { category?: string; isBought?: boolean },
  ): Promise<GroceryListResponse> {
    let items: GroceryItemEntity[] = [];

    if (this.prisma.isConnected) {
      try {
        const whereClause: any = { userId };
        if (filter?.isBought !== undefined) {
          whereClause.isBought = filter.isBought;
        }
        if (filter?.category) {
          whereClause.category = filter.category;
        }

        const dbItems = await this.prisma.groceryItem.findMany({
          where: whereClause,
          orderBy: [{ isBought: 'asc' }, { createdAt: 'desc' }],
        });

        items = dbItems.map((db) => ({
          id: db.id,
          userId: db.userId,
          mealId: db.mealId,
          name: db.name,
          quantity: db.quantity,
          unit: db.unit,
          category: (db.category as GroceryCategory) || GroceryCategory.OTHER,
          isBought: db.isBought,
          createdAt: db.createdAt.toISOString(),
          updatedAt: db.updatedAt.toISOString(),
        }));
      } catch (err: any) {
        this.logger.warn(`Prisma getItems error: ${err.message}. Using memory fallback.`);
      }
    }

    if (items.length === 0) {
      items = Array.from(this.memoryGroceryItems.values())
        .filter((i) => i.userId === userId)
        .filter((i) => (filter?.isBought !== undefined ? i.isBought === filter.isBought : true))
        .filter((i) => (filter?.category ? i.category.toLowerCase() === filter.category.toLowerCase() : true))
        .sort((a, b) => {
          if (a.isBought !== b.isBought) return a.isBought ? 1 : -1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
    }

    return this.formatGroceryResponse(items);
  }

  // ===========================================================================
  // 3. ADD ITEM MANUALLY
  // ===========================================================================
  async addItem(userId: string, dto: CreateGroceryItemDto): Promise<GroceryItemEntity> {
    const id = crypto.randomUUID();
    const now = new Date();

    // Auto-categorize if not provided or set to other
    let category = dto.category;
    if (!category || category === GroceryCategory.OTHER) {
      category = classifyIngredient(dto.name);
    }

    const entity: GroceryItemEntity = {
      id,
      userId,
      mealId: dto.mealId || null,
      name: dto.name.trim(),
      quantity: dto.quantity !== undefined ? dto.quantity : 1.0,
      unit: dto.unit || 'pcs',
      category,
      isBought: false,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    if (this.prisma.isConnected) {
      try {
        const created = await this.prisma.groceryItem.create({
          data: {
            id,
            userId,
            mealId: dto.mealId || undefined,
            name: entity.name,
            quantity: entity.quantity,
            unit: entity.unit,
            category: entity.category,
            isBought: false,
          },
        });
        entity.createdAt = created.createdAt.toISOString();
        entity.updatedAt = created.updatedAt.toISOString();
      } catch (err: any) {
        this.logger.warn(`Prisma addItem error: ${err.message}. Using memory fallback.`);
      }
    }

    this.memoryGroceryItems.set(id, entity);
    return entity;
  }

  // ===========================================================================
  // 4. EDIT QUANTITY & DETAILS
  // ===========================================================================
  async updateItem(
    userId: string,
    id: string,
    dto: UpdateGroceryItemDto,
  ): Promise<GroceryItemEntity> {
    const now = new Date();

    if (this.prisma.isConnected) {
      try {
        const existing = await this.prisma.groceryItem.findFirst({
          where: { id, userId },
        });

        if (existing) {
          const updated = await this.prisma.groceryItem.update({
            where: { id },
            data: {
              ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
              ...(dto.quantity !== undefined ? { quantity: dto.quantity } : {}),
              ...(dto.unit !== undefined ? { unit: dto.unit } : {}),
              ...(dto.category !== undefined ? { category: dto.category } : {}),
              ...(dto.isBought !== undefined ? { isBought: dto.isBought } : {}),
            },
          });

          const entity: GroceryItemEntity = {
            id: updated.id,
            userId: updated.userId,
            mealId: updated.mealId,
            name: updated.name,
            quantity: updated.quantity,
            unit: updated.unit,
            category: (updated.category as GroceryCategory) || GroceryCategory.OTHER,
            isBought: updated.isBought,
            createdAt: updated.createdAt.toISOString(),
            updatedAt: updated.updatedAt.toISOString(),
          };

          this.memoryGroceryItems.set(id, entity);
          return entity;
        }
      } catch (err: any) {
        this.logger.warn(`Prisma updateItem error: ${err.message}. Using memory fallback.`);
      }
    }

    const item = this.memoryGroceryItems.get(id);
    if (!item || item.userId !== userId) {
      throw new NotFoundException(`Grocery item with ID '${id}' not found`);
    }

    if (dto.name !== undefined) item.name = dto.name.trim();
    if (dto.quantity !== undefined) item.quantity = dto.quantity;
    if (dto.unit !== undefined) item.unit = dto.unit;
    if (dto.category !== undefined) item.category = dto.category;
    if (dto.isBought !== undefined) item.isBought = dto.isBought;
    item.updatedAt = now.toISOString();

    return item;
  }

  // ===========================================================================
  // 5. CHECK ITEM (isBought = true)
  // ===========================================================================
  async checkItem(userId: string, id: string): Promise<GroceryItemEntity> {
    return this.updateItem(userId, id, { isBought: true });
  }

  // ===========================================================================
  // 6. UNCHECK ITEM (isBought = false)
  // ===========================================================================
  async uncheckItem(userId: string, id: string): Promise<GroceryItemEntity> {
    return this.updateItem(userId, id, { isBought: false });
  }

  // ===========================================================================
  // 7. DELETE ITEM
  // ===========================================================================
  async deleteItem(userId: string, id: string): Promise<{ success: boolean; message: string }> {
    if (this.prisma.isConnected) {
      try {
        await this.prisma.groceryItem.deleteMany({
          where: { id, userId },
        });
      } catch (err: any) {
        this.logger.warn(`Prisma deleteItem error: ${err.message}. Using memory fallback.`);
      }
    }

    const item = this.memoryGroceryItems.get(id);
    if (!item || item.userId !== userId) {
      throw new NotFoundException(`Grocery item with ID '${id}' not found`);
    }

    this.memoryGroceryItems.delete(id);
    return { success: true, message: `Grocery item '${id}' deleted successfully.` };
  }

  // ===========================================================================
  // 8. CLEAR BOUGHT ITEMS
  // ===========================================================================
  async clearBought(userId: string): Promise<{ success: boolean; deletedCount: number }> {
    let deletedCount = 0;

    if (this.prisma.isConnected) {
      try {
        const res = await this.prisma.groceryItem.deleteMany({
          where: { userId, isBought: true },
        });
        deletedCount = res.count;
      } catch (err: any) {
        this.logger.warn(`Prisma clearBought error: ${err.message}. Using memory fallback.`);
      }
    }

    for (const [id, item] of this.memoryGroceryItems.entries()) {
      if (item.userId === userId && item.isBought) {
        this.memoryGroceryItems.delete(id);
        deletedCount++;
      }
    }

    return { success: true, deletedCount };
  }

  // ===========================================================================
  // 9. CLEAR ALL ITEMS FOR USER
  // ===========================================================================
  async clearAll(userId: string): Promise<{ success: boolean; deletedCount: number }> {
    let deletedCount = 0;

    if (this.prisma.isConnected) {
      try {
        const res = await this.prisma.groceryItem.deleteMany({
          where: { userId },
        });
        deletedCount = res.count;
      } catch (err: any) {
        this.logger.warn(`Prisma clearAll error: ${err.message}. Using memory fallback.`);
      }
    }

    for (const [id, item] of this.memoryGroceryItems.entries()) {
      if (item.userId === userId) {
        this.memoryGroceryItems.delete(id);
        deletedCount++;
      }
    }

    return { success: true, deletedCount };
  }
}
