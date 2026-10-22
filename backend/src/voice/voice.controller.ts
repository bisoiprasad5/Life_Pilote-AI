import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { VoiceService } from './voice.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  ProcessVoiceCommandDto,
  ConfirmVoiceActionDto,
} from './dto/voice-command.dto';

@Controller('voice')
@UseGuards(JwtAuthGuard)
export class VoiceController {
  constructor(private readonly voiceService: VoiceService) {}

  // 1. POST /api/v1/voice/command - Process spoken or typed command
  @Post('command')
  @HttpCode(HttpStatus.OK)
  async processCommand(
    @CurrentUser('id') userId: string,
    @Body() dto: ProcessVoiceCommandDto,
  ) {
    const result = await this.voiceService.processVoiceCommand(userId, dto);
    return {
      success: true,
      data: result,
    };
  }

  // POST /api/v1/voice - Alias for root post
  @Post()
  @HttpCode(HttpStatus.OK)
  async processCommandRoot(
    @CurrentUser('id') userId: string,
    @Body() dto: ProcessVoiceCommandDto,
  ) {
    const result = await this.voiceService.processVoiceCommand(userId, dto);
    return {
      success: true,
      data: result,
    };
  }

  // 2. POST /api/v1/voice/confirm - Confirm action requiring verification
  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  async confirmAction(
    @CurrentUser('id') userId: string,
    @Body() dto: ConfirmVoiceActionDto,
  ) {
    const result = await this.voiceService.confirmVoiceAction(userId, dto);
    return {
      success: true,
      data: result,
    };
  }

  // 3. GET /api/v1/voice/history - Retrieve user's voice command history
  @Get('history')
  @HttpCode(HttpStatus.OK)
  async getHistory(@CurrentUser('id') userId: string) {
    const history = await this.voiceService.getVoiceHistory(userId);
    return {
      success: true,
      data: history,
    };
  }
}
