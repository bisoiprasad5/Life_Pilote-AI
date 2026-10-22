import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { BriefingService } from './briefing.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { MorningBriefingQueryDto, DismissBriefingDto } from './dto/morning-briefing.dto';
import {
  NightReviewQueryDto,
  RescheduleNightTasksDto,
  SaveNightReviewDto,
} from './dto/night-review.dto';

@Controller('briefing')
@UseGuards(JwtAuthGuard)
export class BriefingController {
  constructor(private readonly briefingService: BriefingService) {}

  // 1. GET /api/v1/briefing/morning - Daily Morning Briefing
  @Get('morning')
  @HttpCode(HttpStatus.OK)
  async getMorningBriefing(
    @CurrentUser('id') userId: string,
    @Query() query: MorningBriefingQueryDto,
  ) {
    const data = await this.briefingService.getMorningBriefing(userId, query);
    return {
      success: true,
      data,
    };
  }

  // GET /api/v1/briefing - Root alias
  @Get()
  @HttpCode(HttpStatus.OK)
  async getBriefingRoot(
    @CurrentUser('id') userId: string,
    @Query() query: MorningBriefingQueryDto,
  ) {
    return this.getMorningBriefing(userId, query);
  }

  // 2. POST /api/v1/briefing/dismiss - Dismiss Morning Briefing for Today
  @Post('dismiss')
  @HttpCode(HttpStatus.OK)
  async dismissBriefing(
    @CurrentUser('id') userId: string,
    @Body() dto: DismissBriefingDto,
  ) {
    const result = await this.briefingService.dismissBriefing(userId, dto);
    return {
      success: true,
      message: result.message,
      data: result,
    };
  }

  // 3. POST /api/v1/briefing/reset - Restore/Reset Dismissal
  @Post('reset')
  @HttpCode(HttpStatus.OK)
  async resetDismissal(@CurrentUser('id') userId: string) {
    const result = await this.briefingService.resetDismissal(userId);
    return {
      success: true,
      message: result.message,
    };
  }

  // ===========================================================================
  // STEP 23: NIGHT REVIEW ENDPOINTS
  // ===========================================================================

  // 4. GET /api/v1/briefing/night - Get Today's Night Review
  @Get('night')
  @HttpCode(HttpStatus.OK)
  async getNightReview(
    @CurrentUser('id') userId: string,
    @Query() query: NightReviewQueryDto,
  ) {
    const data = await this.briefingService.getNightReview(userId, query);
    return {
      success: true,
      data,
    };
  }

  // 5. POST /api/v1/briefing/night/reschedule - Move Selected Tasks to Tomorrow
  @Post('night/reschedule')
  @HttpCode(HttpStatus.OK)
  async rescheduleNightTasks(
    @CurrentUser('id') userId: string,
    @Body() dto: RescheduleNightTasksDto,
  ) {
    const result = await this.briefingService.rescheduleTasksToTomorrow(userId, dto);
    return {
      success: result.success,
      requiresConfirmation: result.requiresConfirmation,
      rescheduledCount: result.rescheduledCount,
      message: result.message,
      prompt: result.prompt,
      data: result,
    };
  }

  // 6. POST /api/v1/briefing/night/save - Save Night Review for Analytics
  @Post('night/save')
  @HttpCode(HttpStatus.OK)
  async saveNightReview(
    @CurrentUser('id') userId: string,
    @Body() dto: SaveNightReviewDto,
  ) {
    const data = await this.briefingService.saveNightReview(userId, dto);
    return {
      success: true,
      message: 'Night review saved successfully for analytics',
      data,
    };
  }

  // POST /api/v1/briefing/night - Alias for saving night review
  @Post('night')
  @HttpCode(HttpStatus.OK)
  async saveNightReviewAlias(
    @CurrentUser('id') userId: string,
    @Body() dto: SaveNightReviewDto,
  ) {
    return this.saveNightReview(userId, dto);
  }

  // 7. GET /api/v1/briefing/night/analytics - Get Night Review History & Analytics
  @Get('night/analytics')
  @HttpCode(HttpStatus.OK)
  async getNightReviewAnalytics(@CurrentUser('id') userId: string) {
    const data = await this.briefingService.getNightReviewAnalytics(userId);
    return {
      success: true,
      data,
    };
  }
}
