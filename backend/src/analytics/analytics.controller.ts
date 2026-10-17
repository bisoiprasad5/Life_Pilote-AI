import {
  Controller,
  Get,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AnalyticsQueryDto } from './dto/analytics-query.dto';

@Controller('analytics')
@UseGuards(JwtAuthGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  // 1. GET /api/v1/analytics - Progress Analytics Overview with Date Filters
  @Get()
  @HttpCode(HttpStatus.OK)
  async getAnalytics(
    @CurrentUser('id') userId: string,
    @Query() query: AnalyticsQueryDto,
  ) {
    const data = await this.analyticsService.getProgressAnalytics(userId, query);
    return {
      success: true,
      data,
    };
  }

  // 2. GET /api/v1/analytics/overview - Alias
  @Get('overview')
  @HttpCode(HttpStatus.OK)
  async getOverviewAlias(
    @CurrentUser('id') userId: string,
    @Query() query: AnalyticsQueryDto,
  ) {
    const data = await this.analyticsService.getProgressAnalytics(userId, query);
    return {
      success: true,
      data,
    };
  }

  // 3. GET /api/v1/analytics/insights - Weekly Descriptive AI Insights
  @Get('insights')
  @HttpCode(HttpStatus.OK)
  async getWeeklyInsights(
    @CurrentUser('id') userId: string,
    @Query() query: AnalyticsQueryDto,
  ) {
    const data = await this.analyticsService.getProgressAnalytics(userId, {
      ...query,
      timeRange: query.timeRange || 'week',
    });
    return {
      success: true,
      data: {
        aiInsights: data.aiInsights,
        peakPeriod: data.peakPeriod,
        lateNightPattern: data.lateNightPattern,
      },
    };
  }
}
