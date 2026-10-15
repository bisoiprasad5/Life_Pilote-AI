import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { DietService, MANDATORY_WELLNESS_DISCLAIMER } from './diet.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { GenerateMealPlanDto } from './dto/generate-meal-plan.dto';
import { ToggleMealDto } from './dto/toggle-meal.dto';

@Controller('diet')
@UseGuards(JwtAuthGuard)
export class DietController {
  constructor(private readonly dietService: DietService) {}

  // 1. POST /api/v1/diet/generate-meal-plan
  // Generates Breakfast, Lunch, Snacks, Dinner with portions, calories, macros, disclaimer & PostgreSQL persistence
  @Post('generate-meal-plan')
  @HttpCode(HttpStatus.CREATED)
  async generateMealPlan(
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateMealPlanDto,
  ) {
    const mealPlan = await this.dietService.generateMealPlan(userId, dto);
    return {
      success: true,
      message: 'General wellness meal plan generated successfully.',
      disclaimer: MANDATORY_WELLNESS_DISCLAIMER,
      data: mealPlan,
    };
  }

  // 2. GET /api/v1/diet/plans - List user meal plans
  @Get('plans')
  @HttpCode(HttpStatus.OK)
  async getMealPlans(@CurrentUser('id') userId: string) {
    const plans = await this.dietService.getMealPlans(userId);
    return {
      success: true,
      disclaimer: MANDATORY_WELLNESS_DISCLAIMER,
      data: plans,
    };
  }

  // 3. GET /api/v1/diet/plans/:id - Get specific meal plan
  @Get('plans/:id')
  @HttpCode(HttpStatus.OK)
  async getMealPlanById(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    const plan = await this.dietService.getMealPlanById(userId, id);
    return {
      success: true,
      disclaimer: MANDATORY_WELLNESS_DISCLAIMER,
      data: plan,
    };
  }

  // 4. PATCH /api/v1/diet/meals/:id/toggle - Toggle meal completion state
  @Patch('meals/:id/toggle')
  @HttpCode(HttpStatus.OK)
  async toggleMeal(
    @CurrentUser('id') userId: string,
    @Param('id') mealId: string,
    @Body() dto: ToggleMealDto,
  ) {
    const meal = await this.dietService.toggleMeal(userId, mealId, dto);
    return {
      success: true,
      message: 'Meal status updated.',
      data: meal,
    };
  }

  // 5. DELETE /api/v1/diet/plans/:id - Delete meal plan
  @Delete('plans/:id')
  @HttpCode(HttpStatus.OK)
  async deleteMealPlan(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    const result = await this.dietService.deleteMealPlan(userId, id);
    return {
      success: true,
      message: result.message,
    };
  }

  // 6. GET /api/v1/diet/stats/summary - Get diet dashboard summary metrics
  @Get('stats/summary')
  @HttpCode(HttpStatus.OK)
  async getDashboardStats(@CurrentUser('id') userId: string) {
    const stats = await this.dietService.getDashboardStats(userId);
    return {
      success: true,
      disclaimer: MANDATORY_WELLNESS_DISCLAIMER,
      data: stats,
    };
  }
}
