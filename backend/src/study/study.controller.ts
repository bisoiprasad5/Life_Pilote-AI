import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { StudyService } from './study.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { GenerateStudyPlanDto } from './dto/generate-study-plan.dto';
import { GenerateExamPlanDto } from './dto/generate-exam-plan.dto';
import {
  CheckPlanAdjustmentDto,
  ApplyPlanAdjustmentDto,
} from './dto/plan-adjustment.dto';
import { ToggleSessionDto } from './dto/study-actions.dto';

@Controller('study')
@UseGuards(JwtAuthGuard)
export class StudyController {
  constructor(private readonly studyService: StudyService) {}

  // 1. POST /api/v1/study/generate-study-plan
  // AI generates timetable, daily targets, revision schedule, practice sessions, mock tests, weak-topic revision
  @Post('generate-study-plan')
  @HttpCode(HttpStatus.CREATED)
  async generateStudyPlan(
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateStudyPlanDto,
  ) {
    const plan = await this.studyService.generateStudyPlan(userId, dto);
    return {
      success: true,
      message: 'AI study plan generated successfully with timetable, daily targets, and spaced revision.',
      data: plan,
    };
  }

  // 2. POST /api/v1/study/generate-exam-plan
  // AI creates 4-week or N-week preparation plan (Week 1: Unit 1+2, Week 2: Unit 3+4, Week 3: Revision+Practice, Week 4: Mock tests+Weak areas)
  @Post('generate-exam-plan')
  @HttpCode(HttpStatus.CREATED)
  async generateExamPlan(
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateExamPlanDto,
  ) {
    const examPlan = await this.studyService.generateExamPlan(userId, dto);
    return {
      success: true,
      message: 'AI exam preparation plan generated successfully with week-by-week unit milestones.',
      data: examPlan,
    };
  }

  // 3. GET /api/v1/study/adjustments/check
  // Detects lag and suggests adjustments. Does NOT silently modify schedule!
  @Get('adjustments/check')
  @HttpCode(HttpStatus.OK)
  async checkAdjustment(
    @CurrentUser('id') userId: string,
    @Query() query: CheckPlanAdjustmentDto,
  ) {
    const suggestion = await this.studyService.checkPlanAdjustment(userId, query);
    return {
      success: true,
      data: suggestion,
    };
  }

  // 4. POST /api/v1/study/adjustments/apply
  // Requires confirmedByUser: true to apply adjustment
  @Post('adjustments/apply')
  @HttpCode(HttpStatus.OK)
  async applyAdjustment(
    @CurrentUser('id') userId: string,
    @Body() dto: ApplyPlanAdjustmentDto,
  ) {
    const result = await this.studyService.applyPlanAdjustment(userId, dto);
    return {
      success: true,
      message: result.message,
      data: result,
    };
  }

  // 5. GET /api/v1/study/plans
  @Get('plans')
  @HttpCode(HttpStatus.OK)
  async getStudyPlans(@CurrentUser('id') userId: string) {
    const plans = await this.studyService.getStudyPlans(userId);
    return {
      success: true,
      data: plans,
    };
  }

  // 6. GET /api/v1/study/exams
  @Get('exams')
  @HttpCode(HttpStatus.OK)
  async getExamPlans(@CurrentUser('id') userId: string) {
    const exams = await this.studyService.getExamPlans(userId);
    return {
      success: true,
      data: exams,
    };
  }

  // 7. PATCH /api/v1/study/sessions/:id/toggle
  @Patch('sessions/:id/toggle')
  @HttpCode(HttpStatus.OK)
  async toggleSession(
    @Param('id') sessionId: string,
    @Body() dto: ToggleSessionDto,
  ) {
    const updated = await this.studyService.toggleSession(sessionId, dto);
    return {
      success: true,
      data: updated,
    };
  }

  // 8. GET /api/v1/study/stats/summary
  @Get('stats/summary')
  @HttpCode(HttpStatus.OK)
  async getDashboardStats(@CurrentUser('id') userId: string) {
    const stats = await this.studyService.getDashboardStats(userId);
    return {
      success: true,
      data: stats,
    };
  }
}
