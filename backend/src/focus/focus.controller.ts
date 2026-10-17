import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FocusService } from './focus.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateFocusSessionDto } from './dto/create-focus-session.dto';
import { FocusFilterDto } from './dto/focus-filter.dto';

@Controller('focus')
@UseGuards(JwtAuthGuard)
export class FocusController {
  constructor(private readonly focusService: FocusService) {}

  // 1. POST /api/v1/focus/sessions - Record completed focus session
  @Post('sessions')
  @HttpCode(HttpStatus.CREATED)
  async recordSession(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateFocusSessionDto,
  ) {
    const session = await this.focusService.recordSession(userId, dto);
    return {
      success: true,
      message: `Recorded ${session.durationMinutes}m focus session.`,
      data: session,
    };
  }

  // 2. GET /api/v1/focus/sessions - Get focus session history
  @Get('sessions')
  @HttpCode(HttpStatus.OK)
  async getSessions(
    @CurrentUser('id') userId: string,
    @Query() query: FocusFilterDto,
  ) {
    const result = await this.focusService.getSessions(userId, query);
    return {
      success: true,
      data: result.sessions,
      meta: {
        total: result.total,
        page: result.page,
        totalPages: result.totalPages,
      },
    };
  }

  // 3. GET /api/v1/focus/today - Get today's focus stats
  @Get('today')
  @HttpCode(HttpStatus.OK)
  async getTodayStats(@CurrentUser('id') userId: string) {
    const stats = await this.focusService.getTodayStats(userId);
    return {
      success: true,
      data: stats,
    };
  }

  // 4. GET /api/v1/focus/analytics - Get focus analytics connected to LifePilot stats
  @Get('analytics')
  @HttpCode(HttpStatus.OK)
  async getAnalytics(@CurrentUser('id') userId: string) {
    const analytics = await this.focusService.getAnalytics(userId);
    return {
      success: true,
      data: analytics,
    };
  }

  // 5. DELETE /api/v1/focus/sessions/:id - Delete a session
  @Delete('sessions/:id')
  @HttpCode(HttpStatus.OK)
  async deleteSession(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    await this.focusService.deleteSession(userId, id);
    return {
      success: true,
      message: 'Focus session deleted successfully.',
    };
  }
}
