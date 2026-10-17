import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { GroceryService } from './grocery.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateGroceryItemDto } from './dto/create-grocery-item.dto';
import { UpdateGroceryItemDto } from './dto/update-grocery-item.dto';
import { GenerateGroceryDto } from './dto/generate-grocery.dto';

@Controller('groceries')
@UseGuards(JwtAuthGuard)
export class GroceryController {
  constructor(private readonly groceryService: GroceryService) {}

  // 1. POST /api/v1/groceries/generate-from-meal-plan
  // Automatically generates grocery items classified into 7 categories from user's meal plans
  @Post('generate-from-meal-plan')
  @HttpCode(HttpStatus.CREATED)
  async generateFromMealPlan(
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateGroceryDto,
  ) {
    const result = await this.groceryService.generateFromMealPlan(userId, dto);
    return {
      success: true,
      message: 'Grocery items automatically generated from meal plan successfully.',
      data: result,
    };
  }

  // 2. GET /api/v1/groceries - List items and categorized breakdown
  @Get()
  @HttpCode(HttpStatus.OK)
  async getItems(
    @CurrentUser('id') userId: string,
    @Query('category') category?: string,
    @Query('isBought') isBoughtStr?: string,
  ) {
    let isBought: boolean | undefined = undefined;
    if (isBoughtStr === 'true') isBought = true;
    if (isBoughtStr === 'false') isBought = false;

    const result = await this.groceryService.getItems(userId, { category, isBought });
    return {
      success: true,
      data: result,
    };
  }

  // 3. POST /api/v1/groceries - Add item
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async addItem(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateGroceryItemDto,
  ) {
    const item = await this.groceryService.addItem(userId, dto);
    return {
      success: true,
      message: 'Grocery item added successfully.',
      data: item,
    };
  }

  // 4. PATCH /api/v1/groceries/:id - Edit quantity & details
  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  async updateItem(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateGroceryItemDto,
  ) {
    const item = await this.groceryService.updateItem(userId, id, dto);
    return {
      success: true,
      message: 'Grocery item updated successfully.',
      data: item,
    };
  }

  // 5. PATCH /api/v1/groceries/:id/check - Check item (mark bought)
  @Patch(':id/check')
  @HttpCode(HttpStatus.OK)
  async checkItem(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    const item = await this.groceryService.checkItem(userId, id);
    return {
      success: true,
      message: 'Grocery item checked.',
      data: item,
    };
  }

  // 6. PATCH /api/v1/groceries/:id/uncheck - Uncheck item (mark unbought)
  @Patch(':id/uncheck')
  @HttpCode(HttpStatus.OK)
  async uncheckItem(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    const item = await this.groceryService.uncheckItem(userId, id);
    return {
      success: true,
      message: 'Grocery item unchecked.',
      data: item,
    };
  }

  // 7. DELETE /api/v1/groceries/clear-bought - Clear checked items
  @Delete('clear-bought')
  @HttpCode(HttpStatus.OK)
  async clearBought(@CurrentUser('id') userId: string) {
    const result = await this.groceryService.clearBought(userId);
    return {
      success: true,
      message: `Cleared ${result.deletedCount} bought items.`,
      data: result,
    };
  }

  // 8. DELETE /api/v1/groceries/clear-all - Clear all items
  @Delete('clear-all')
  @HttpCode(HttpStatus.OK)
  async clearAll(@CurrentUser('id') userId: string) {
    const result = await this.groceryService.clearAll(userId);
    return {
      success: true,
      message: `Cleared all grocery items.`,
      data: result,
    };
  }

  // 9. DELETE /api/v1/groceries/:id - Delete item
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async deleteItem(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    const result = await this.groceryService.deleteItem(userId, id);
    return {
      success: true,
      message: result.message,
    };
  }
}
