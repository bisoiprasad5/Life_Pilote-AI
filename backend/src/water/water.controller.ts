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
import { WaterService } from './water.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { LogWaterDto } from './dto/log-water.dto';
import { SetWaterTargetDto } from './dto/set-water-target.dto';
import { WaterReminderDto } from './dto/water-reminder.dto';

@Controller('water')
@UseGuards(JwtAuthGuard)
export class WaterController {
  constructor(private readonly waterService: WaterService) {}

  // 1. GET /api/v1/water/today - Get daily target, current intake, remaining amount & summary
  @Get('today')
  @HttpCode(HttpStatus.OK)
  async getTodaySummary(@CurrentUser('id') userId: string) {
    const summary = await this.waterService.getTodaySummary(userId);
    return {
      success: true,
      data: summary,
    };
  }

  // Alias: GET /api/v1/water/summary
  @Get('summary')
  @HttpCode(HttpStatus.OK)
  async getSummaryAlias(@CurrentUser('id') userId: string) {
    const summary = await this.waterService.getTodaySummary(userId);
    return {
      success: true,
      data: summary,
    };
  }

  // 2. POST /api/v1/water/log - Log water intake
  @Post('log')
  @HttpCode(HttpStatus.CREATED)
  async logIntake(
    @CurrentUser('id') userId: string,
    @Body() dto: LogWaterDto,
  ) {
    const summary = await this.waterService.logIntake(userId, dto);
    return {
      success: true,
      message: `Logged ${dto.amountMl}ml water intake.`,
      data: summary,
    };
  }

  // 3. POST /api/v1/water/quick-add - Quick log standard volume (e.g. 250, 500, 750)
  @Post('quick-add')
  @HttpCode(HttpStatus.CREATED)
  async quickAdd(
    @CurrentUser('id') userId: string,
    @Body() dto: { amountMl: number },
  ) {
    const summary = await this.waterService.logIntake(userId, { amountMl: dto.amountMl });
    return {
      success: true,
      message: `Quick logged ${dto.amountMl}ml water.`,
      data: summary,
    };
  }

  // 4. DELETE /api/v1/water/log/:id - Delete water log
  @Delete('log/:id')
  @HttpCode(HttpStatus.OK)
  async deleteLog(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
  ) {
    const summary = await this.waterService.deleteLog(userId, id);
    return {
      success: true,
      message: 'Water log deleted.',
      data: summary,
    };
  }

  // 5. PATCH /api/v1/water/target - Set daily water target
  @Patch('target')
  @HttpCode(HttpStatus.OK)
  async setDailyTarget(
    @CurrentUser('id') userId: string,
    @Body() dto: SetWaterTargetDto,
  ) {
    const summary = await this.waterService.setDailyTarget(userId, dto.dailyTargetMl);
    return {
      success: true,
      message: `Daily water target set to ${dto.dailyTargetMl}ml.`,
      data: summary,
    };
  }

  // 6. GET /api/v1/water/reminders - Get water reminder settings
  @Get('reminders')
  @HttpCode(HttpStatus.OK)
  async getReminderSettings(@CurrentUser('id') userId: string) {
    const settings = await this.waterService.getReminderSettings(userId);
    return {
      success: true,
      data: settings,
    };
  }

  // 7. POST /api/v1/water/reminders - Configure optional water reminders
  @Post('reminders')
  @HttpCode(HttpStatus.OK)
  async updateReminderSettings(
    @CurrentUser('id') userId: string,
    @Body() dto: WaterReminderDto,
  ) {
    const settings = await this.waterService.updateReminderSettings(userId, dto);
    return {
      success: true,
      message: dto.enabled
        ? `Water reminders enabled every ${settings.intervalMinutes} minutes.`
        : 'Water reminders disabled.',
      data: settings,
    };
  }
}
