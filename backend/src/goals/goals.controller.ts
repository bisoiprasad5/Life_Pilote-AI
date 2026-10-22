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
import { GoalsService } from './goals.service';
import { CreateGoalDto } from './dto/create-goal.dto';
import { UpdateGoalDto } from './dto/update-goal.dto';
import { CreateMilestoneDto, UpdateMilestoneDto } from './dto/milestone.dto';
import { QueryGoalsDto } from './dto/query-goals.dto';
import { AiConvertGoalDto } from './dto/ai-convert-goal.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('goals')
@UseGuards(JwtAuthGuard)
export class GoalsController {
  constructor(private readonly goalsService: GoalsService) {}

  // 1. GET /api/v1/goals - List all goals with milestones and progress
  @Get()
  @HttpCode(HttpStatus.OK)
  async getGoals(
    @CurrentUser('id') userId: string,
    @Query() query: QueryGoalsDto,
  ) {
    const result = await this.goalsService.findAll(userId, query);
    return {
      success: true,
      data: result.data,
    };
  }

  // 2. GET /api/v1/goals/stats/summary - Goals overview statistics
  @Get('stats/summary')
  @HttpCode(HttpStatus.OK)
  async getStatsSummary(@CurrentUser('id') userId: string) {
    return await this.goalsService.getStatsSummary(userId);
  }

  // 3. POST /api/v1/goals - Create new goal (short-term or long-term with milestones)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createGoal(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateGoalDto,
  ) {
    const goal = await this.goalsService.create(userId, dto);
    return {
      success: true,
      message: 'Goal created successfully',
      data: goal,
    };
  }

  // 4. GET /api/v1/goals/:id - Get specific goal with milestones
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  async getGoal(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    const goal = await this.goalsService.findById(userId, id);
    return {
      success: true,
      data: goal,
    };
  }

  // 5. PUT /api/v1/goals/:id - Update goal
  @Put(':id')
  @HttpCode(HttpStatus.OK)
  async updateGoal(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateGoalDto,
  ) {
    const updated = await this.goalsService.update(userId, id, dto);
    return {
      success: true,
      message: 'Goal updated successfully',
      data: updated,
    };
  }

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  async patchGoal(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: UpdateGoalDto,
  ) {
    const updated = await this.goalsService.update(userId, id, dto);
    return {
      success: true,
      message: 'Goal updated successfully',
      data: updated,
    };
  }

  // 6. DELETE /api/v1/goals/:id - Delete goal and milestones
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async deleteGoal(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    const result = await this.goalsService.delete(userId, id);
    return {
      success: true,
      message: result.message,
    };
  }

  // 7. POST /api/v1/goals/:id/milestones - Add milestone to goal
  @Post(':id/milestones')
  @HttpCode(HttpStatus.CREATED)
  async addMilestone(
    @CurrentUser('id') userId: string,
    @Param('id') goalId: string,
    @Body() dto: CreateMilestoneDto,
  ) {
    const updatedGoal = await this.goalsService.addMilestone(userId, goalId, dto);
    return {
      success: true,
      message: 'Milestone added successfully',
      data: updatedGoal,
    };
  }

  // 8. PUT / PATCH /api/v1/goals/:id/milestones/:milestoneId - Update milestone (toggles completion and syncs progress)
  @Put(':id/milestones/:milestoneId')
  @Patch(':id/milestones/:milestoneId')
  @HttpCode(HttpStatus.OK)
  async updateMilestone(
    @CurrentUser('id') userId: string,
    @Param('id') goalId: string,
    @Param('milestoneId') milestoneId: string,
    @Body() dto: UpdateMilestoneDto,
  ) {
    const updatedGoal = await this.goalsService.updateMilestone(userId, goalId, milestoneId, dto);
    return {
      success: true,
      message: 'Milestone updated successfully',
      data: updatedGoal,
    };
  }

  // 8b. PUT / PATCH /api/v1/goals/milestones/:milestoneId - Direct milestone update
  @Put('milestones/:milestoneId')
  @Patch('milestones/:milestoneId')
  @HttpCode(HttpStatus.OK)
  async updateMilestoneDirect(
    @CurrentUser('id') userId: string,
    @Param('milestoneId') milestoneId: string,
    @Body() dto: UpdateMilestoneDto,
  ) {
    const updatedGoal = await this.goalsService.updateMilestoneDirect(userId, milestoneId, dto);
    return {
      success: true,
      message: 'Milestone updated successfully',
      data: updatedGoal,
    };
  }

  // 8c. PATCH / POST /api/v1/goals/milestones/:milestoneId/toggle - Toggle milestone completion
  @Patch('milestones/:milestoneId/toggle')
  @Post('milestones/:milestoneId/toggle')
  @HttpCode(HttpStatus.OK)
  async toggleMilestoneDirect(
    @CurrentUser('id') userId: string,
    @Param('milestoneId') milestoneId: string,
  ) {
    const updatedGoal = await this.goalsService.toggleMilestoneDirect(userId, milestoneId);
    return {
      success: true,
      message: 'Milestone toggled successfully',
      data: updatedGoal,
    };
  }

  // 9. DELETE /api/v1/goals/:id/milestones/:milestoneId - Delete milestone
  @Delete(':id/milestones/:milestoneId')
  @HttpCode(HttpStatus.OK)
  async deleteMilestone(
    @CurrentUser('id') userId: string,
    @Param('id') goalId: string,
    @Param('milestoneId') milestoneId: string,
  ) {
    const updatedGoal = await this.goalsService.deleteMilestone(userId, goalId, milestoneId);
    return {
      success: true,
      message: 'Milestone deleted successfully',
      data: updatedGoal,
    };
  }

  // 10. POST /api/v1/goals/:id/convert-to-tasks - AI converts goals and milestones into actionable tasks
  @Post(':id/convert-to-tasks')
  @HttpCode(HttpStatus.OK)
  async convertGoalToTasks(
    @CurrentUser('id') userId: string,
    @Param('id') goalId: string,
    @Body() dto: AiConvertGoalDto,
  ) {
    return await this.goalsService.convertGoalToTasks(userId, goalId, dto || {});
  }
}
