import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { HabitsService } from './habits.service';
import { CreateHabitDto } from './dto/create-habit.dto';
import { UpdateHabitDto } from './dto/update-habit.dto';
import { LogHabitDto } from './dto/log-habit.dto';
import { QueryHabitsDto } from './dto/query-habits.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('habits')
@UseGuards(JwtAuthGuard)
export class HabitsController {
  constructor(private readonly habitsService: HabitsService) {}

  // 1. GET /api/v1/habits - List habits with consistency metrics
  @Get()
  @HttpCode(HttpStatus.OK)
  async getHabits(
    @CurrentUser('id') userId: string,
    @Query() query: QueryHabitsDto,
  ) {
    const result = await this.habitsService.findAll(userId, query);
    return {
      success: true,
      data: result.data,
    };
  }

  // 2. GET /api/v1/habits/stats/summary - Summary dashboard metrics
  @Get('stats/summary')
  @HttpCode(HttpStatus.OK)
  async getStatsSummary(@CurrentUser('id') userId: string) {
    return await this.habitsService.getStatsSummary(userId);
  }

  // 3. POST /api/v1/habits - Create a new habit
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createHabit(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateHabitDto,
  ) {
    const habit = await this.habitsService.create(userId, dto);
    return {
      success: true,
      message: 'Habit created successfully',
      data: habit,
    };
  }

  // 4. GET /api/v1/habits/:id - Get specific habit
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  async getHabit(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    const habit = await this.habitsService.findById(userId, id);
    return {
      success: true,
      data: habit,
    };
  }

  // 5. PUT /api/v1/habits/:id - Update habit
  @Put(':id')
  @HttpCode(HttpStatus.OK)
  async updateHabit(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateHabitDto,
  ) {
    const updated = await this.habitsService.update(userId, id, dto);
    return {
      success: true,
      message: 'Habit updated successfully',
      data: updated,
    };
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  async patchHabit(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateHabitDto,
  ) {
    const updated = await this.habitsService.update(userId, id, dto);
    return {
      success: true,
      message: 'Habit updated successfully',
      data: updated,
    };
  }

  // 6. DELETE /api/v1/habits/:id - Delete habit
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async deleteHabit(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    const result = await this.habitsService.delete(userId, id);
    return {
      success: true,
      message: result.message,
    };
  }

  // 7. POST & PATCH /api/v1/habits/:id/toggle - Toggle daily completion
  @Patch(':id/toggle')
  @HttpCode(HttpStatus.OK)
  async toggleHabitPatch(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto?: LogHabitDto,
  ) {
    const result = await this.habitsService.toggleDailyCompletion(userId, id, dto);
    return {
      success: true,
      message: result.isCompleted ? 'Habit marked completed for today' : 'Habit unchecked for today',
      data: result.habit,
      isCompleted: result.isCompleted,
    };
  }

  @Post(':id/toggle')
  @HttpCode(HttpStatus.OK)
  async toggleHabitPost(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto?: LogHabitDto,
  ) {
    const result = await this.habitsService.toggleDailyCompletion(userId, id, dto);
    return {
      success: true,
      message: result.isCompleted ? 'Habit marked completed for today' : 'Habit unchecked for today',
      data: result.habit,
      isCompleted: result.isCompleted,
    };
  }

  // 8. POST /api/v1/habits/:id/log - Log habit completion with notes or count
  @Post(':id/log')
  @HttpCode(HttpStatus.OK)
  async logHabit(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: LogHabitDto,
  ) {
    const result = await this.habitsService.toggleDailyCompletion(userId, id, dto);
    return {
      success: true,
      message: 'Habit progress logged',
      data: result.habit,
      isCompleted: result.isCompleted,
    };
  }
}
