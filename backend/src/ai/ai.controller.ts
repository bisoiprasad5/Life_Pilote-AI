import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Body,
  Query,
  Req,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AiService } from './ai.service';
import { AiPlannerService } from './ai-planner.service';
import { ParseTaskRequestDto } from './dto/parse-task-request.dto';
import { WhatToDoNowRequestDto } from './dto/what-to-do-now.dto';
import { GenerateDailyPlanDto, ApplyDailyPlanDto } from './dto/daily-plan.dto';
import {
  SmartRescheduleDetectDto,
  SmartRescheduleActionDto,
  AskAiRescheduleDto,
} from './dto/smart-reschedule.dto';
import { SendChatMessageDto, CreateConversationDto } from './dto/send-chat-message.dto';
import { OllamaService } from './ollama.service';
import { AiChatService } from './ai-chat.service';
import { Public } from '../auth/decorators/public.decorator';
import { UserService } from '../users/user.service';
import { NotesService } from '../notes/notes.service';
import { SummarizeNoteDto } from '../notes/dto/summarize-note.dto';
import { BriefingService } from '../briefing/briefing.service';
import { VoiceService } from '../voice/voice.service';

@Controller('ai')
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly aiPlannerService: AiPlannerService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly userService: UserService,
    private readonly ollamaService: OllamaService,
    private readonly aiChatService: AiChatService,
    @Optional() private readonly notesService?: NotesService,
    @Optional() private readonly briefingService?: BriefingService,
    @Optional() private readonly voiceService?: VoiceService,
  ) {}

  /**
   * POST /api/ai/task-parser or POST /api/v1/ai/task-parser
   *
   * Parses natural language user input into structured task information.
   * Extracts:
   * - Dates & Times
   * - Duration
   * - Category (STUDY, WORK, PERSONAL, HEALTH, FITNESS, FINANCE, OTHER)
   * - Priority (LOW, MEDIUM, HIGH, CRITICAL)
   * - Recurrence (DAILY, WEEKLY, etc.)
   * - Deadlines
   *
   * Validates AI output before returning or performing any database mutations.
   * If autoCreate=true, creates task in the user's database record.
   */
  @Post('task-parser')
  @Public() // Allows parsing preview while gracefully extracting authenticated user if session exists
  @HttpCode(HttpStatus.OK)
  async parseTask(@Req() req: Request, @Body() dto: ParseTaskRequestDto) {
    const userId = await this.resolveUserId(req);

    if (dto.autoCreate && !userId) {
      throw new UnauthorizedException(
        'Authentication required to automatically save parsed tasks to your account',
      );
    }

    const result = await this.aiService.parseTask(userId || '', dto);
    return {
      success: true,
      intent: result.intent,
      task: result.task,
      autoCreated: result.autoCreated,
      createdTask: result.createdTask,
      providerUsed: result.providerUsed,
      confidence: result.confidence,
    };
  }

  /**
   * POST /api/ai/what-to-do-now or POST /api/v1/ai/what-to-do-now
   *
   * STEP 12: "What should I do now?"
   * Synthesizes user time, today's schedule, pending tasks, deadlines, priorities,
   * available free time, habits/study goals, and conflicts to deliver an AI recommendation.
   *
   * Crucial safety constraint:
   * Does NOT create or modify tasks automatically without user confirmation.
   */
  @Post('what-to-do-now')
  @Public()
  @HttpCode(HttpStatus.OK)
  async getWhatToDoNowPost(@Req() req: Request, @Body() dto: WhatToDoNowRequestDto) {
    const userId = await this.resolveUserId(req);
    return await this.aiPlannerService.planNextAction(userId, dto || {});
  }

  /**
   * GET /api/ai/what-to-do-now or GET /api/v1/ai/what-to-do-now
   */
  @Get('what-to-do-now')
  @Public()
  @HttpCode(HttpStatus.OK)
  async getWhatToDoNowGet(@Req() req: Request, @Query() query: any) {
    const userId = await this.resolveUserId(req);
    const dto: WhatToDoNowRequestDto = {
      currentTime: query?.currentTime,
      timezone: query?.timezone,
      customAvailableMinutes: query?.availableMinutes
        ? parseInt(query.availableMinutes, 10)
        : undefined,
    };
    return await this.aiPlannerService.planNextAction(userId, dto);
  }

  /**
   * POST /api/ai/daily-plan/generate or POST /api/v1/ai/daily-plan/generate
   *
   * STEP 13: AI Daily Planner
   * Synthesizes 10 factors:
   * - Tasks
   * - Deadlines
   * - Priorities
   * - Available time
   * - Calendar
   * - Habits
   * - Study goals
   * - User preferences
   * - Previous productivity
   * - Missed tasks
   *
   * Generates an optimized, collision-free schedule with breaks and deadline preservation.
   */
  @Post('daily-plan/generate')
  @Public()
  @HttpCode(HttpStatus.OK)
  async generateDailyPlan(@Req() req: Request, @Body() dto: GenerateDailyPlanDto) {
    const userId = await this.resolveUserId(req);
    return await this.aiPlannerService.generateDailyPlan(userId, dto || {});
  }

  @Post('daily-plan')
  @Public()
  @HttpCode(HttpStatus.OK)
  async generateDailyPlanAlias(@Req() req: Request, @Body() dto: GenerateDailyPlanDto) {
    const userId = await this.resolveUserId(req);
    return await this.aiPlannerService.generateDailyPlan(userId, dto || {});
  }

  /**
   * POST /api/ai/daily-plan/apply or POST /api/v1/ai/daily-plan/apply
   *
   * Applies the approved schedule to tasks.
   * Safety Guarantee: Never silently modifies important deadlines!
   */
  @Post('daily-plan/apply')
  @Public()
  @HttpCode(HttpStatus.OK)
  async applyDailyPlan(@Req() req: Request, @Body() dto: ApplyDailyPlanDto) {
    const userId = await this.resolveUserId(req);
    return await this.aiPlannerService.applyDailyPlan(userId, dto);
  }

  /**
   * POST /api/ai/smart-reschedule/detect or POST /api/v1/ai/smart-reschedule/detect
   *
   * STEP 14: Smart Rescheduling.
   * Detects missed tasks and provides AI-recommended rescheduling proposals.
   * AI considers:
   * - Available slots
   * - Deadline
   * - Priority
   * - Existing calendar events
   * - Task duration
   *
   * Safety constraint:
   * Never automatically change important deadlines.
   * Require confirmation for major schedule changes.
   */
  @Post('smart-reschedule/detect')
  @Public()
  @HttpCode(HttpStatus.OK)
  async detectSmartReschedulePost(@Req() req: Request, @Body() dto: SmartRescheduleDetectDto) {
    const userId = await this.resolveUserId(req);
    return await this.aiPlannerService.detectSmartReschedule(userId, dto || {});
  }

  @Post('smart-reschedule')
  @Public()
  @HttpCode(HttpStatus.OK)
  async detectSmartRescheduleAlias(@Req() req: Request, @Body() dto: SmartRescheduleDetectDto) {
    const userId = await this.resolveUserId(req);
    return await this.aiPlannerService.detectSmartReschedule(userId, dto || {});
  }

  @Get('smart-reschedule/detect')
  @Public()
  @HttpCode(HttpStatus.OK)
  async detectSmartRescheduleGet(@Req() req: Request, @Query() query: any) {
    const userId = await this.resolveUserId(req);
    const dto: SmartRescheduleDetectDto = {
      currentTime: query?.currentTime,
      timezone: query?.timezone,
      specificTaskId: query?.taskId,
    };
    return await this.aiPlannerService.detectSmartReschedule(userId, dto);
  }

  /**
   * POST /api/ai/smart-reschedule/execute or POST /api/v1/ai/smart-reschedule/execute
   *
   * Executes one of the 4 Smart Rescheduling actions:
   * - RESCHEDULE (Moves task to free slot, preserving deadline, requires confirmation)
   * - SKIP_TODAY (Postpones task for today without altering deadline)
   * - KEEP_ORIGINAL (Keeps original schedule intact)
   * - ASK_AI (Consults AI for custom schedule breakdown)
   */
  @Post('smart-reschedule/execute')
  @Public()
  @HttpCode(HttpStatus.OK)
  async executeSmartRescheduleAction(@Req() req: Request, @Body() dto: SmartRescheduleActionDto) {
    const userId = await this.resolveUserId(req);
    return await this.aiPlannerService.executeRescheduleAction(userId, dto);
  }

  @Post('smart-reschedule/action')
  @Public()
  @HttpCode(HttpStatus.OK)
  async executeSmartRescheduleActionAlias(@Req() req: Request, @Body() dto: SmartRescheduleActionDto) {
    const userId = await this.resolveUserId(req);
    return await this.aiPlannerService.executeRescheduleAction(userId, dto);
  }

  /**
   * POST /api/ai/smart-reschedule/ask-ai or POST /api/v1/ai/smart-reschedule/ask-ai
   *
   * Interactive AI assistance for rescheduling queries and custom slot requests.
   */
  @Post('smart-reschedule/ask-ai')
  @Public()
  @HttpCode(HttpStatus.OK)
  async askAiReschedule(@Req() req: Request, @Body() dto: AskAiRescheduleDto) {
    const userId = await this.resolveUserId(req);
    return await this.aiPlannerService.askAiReschedule(userId, dto);
  }

  /**
   * GET /api/ai/providers
   * Returns active and configured AI providers.
   */
  @Get('providers')
  @Public()
  @HttpCode(HttpStatus.OK)
  async getProviders() {
    return await this.aiService.getProviders();
  }

  /**
   * GET /api/ai/ollama/status or GET /api/v1/ai/ollama/status
   *
   * Checks whether the local Ollama instance is reachable, reports installed models,
   * active model, and Windows setup instructions if offline.
   */
  @Get('ollama/status')
  @Public()
  @HttpCode(HttpStatus.OK)
  async getOllamaStatus() {
    const status = await this.ollamaService.checkHealth();
    return {
      success: true,
      data: status,
    };
  }

  /**
   * GET /api/ai/conversations or GET /api/v1/ai/conversations
   *
   * Retrieves list of user's past AI conversations.
   */
  @Get('conversations')
  @Public()
  @HttpCode(HttpStatus.OK)
  async getConversations(@Req() req: Request) {
    const userId = await this.resolveUserId(req);
    if (!userId) {
      return { success: true, data: [] };
    }
    const conversations = await this.aiChatService.getConversations(userId);
    return {
      success: true,
      data: conversations,
    };
  }

  /**
   * POST /api/ai/conversations or POST /api/v1/ai/conversations
   *
   * Creates a new conversation thread.
   */
  @Post('conversations')
  @Public()
  @HttpCode(HttpStatus.CREATED)
  async createConversation(@Req() req: Request, @Body() dto: CreateConversationDto) {
    const userId = await this.resolveUserId(req);
    if (!userId) {
      throw new UnauthorizedException('Authentication required to save conversation history');
    }
    const created = await this.aiChatService.createConversation(userId, dto);
    return {
      success: true,
      data: created,
    };
  }

  /**
   * GET /api/ai/conversations/:id or GET /api/v1/ai/conversations/:id
   *
   * Retrieves single conversation with full message history.
   */
  @Get('conversations/:id')
  @Public()
  @HttpCode(HttpStatus.OK)
  async getConversation(@Req() req: Request, @Param('id') id: string) {
    const userId = await this.resolveUserId(req);
    if (!userId) {
      throw new UnauthorizedException('Authentication required to view conversation history');
    }
    const conversation = await this.aiChatService.getConversation(userId, id);
    return {
      success: true,
      data: conversation,
    };
  }

  /**
   * DELETE /api/ai/conversations/:id or DELETE /api/v1/ai/conversations/:id
   *
   * Deletes a conversation thread and its messages.
   */
  @Delete('conversations/:id')
  @Public()
  @HttpCode(HttpStatus.OK)
  async deleteConversation(@Req() req: Request, @Param('id') id: string) {
    const userId = await this.resolveUserId(req);
    if (!userId) {
      throw new UnauthorizedException('Authentication required to delete conversation');
    }
    await this.aiChatService.deleteConversation(userId, id);
    return {
      success: true,
      message: 'Conversation deleted successfully',
    };
  }

  /**
   * POST /api/ai/chat or POST /api/v1/ai/chat
   *
   * Conversational chatbot powered by local open-source Ollama.
   * - Injects user task context securely with proper authorization
   * - Preserves conversation history for contextual follow-ups
   * - Supports day planning, study schedules, and habit recommendations
   * - Proposes structured tasks for user confirmation (never silently creates/updates)
   * - Returns clear actionable error if Ollama is offline
   */
  @Post('chat')
  @Public()
  @HttpCode(HttpStatus.OK)
  async sendChatMessage(@Req() req: Request, @Body() dto: SendChatMessageDto) {
    if (!dto.message || !dto.message.trim()) {
      throw new BadRequestException('Message cannot be empty');
    }

    const userId = (await this.resolveUserId(req)) || 'guest-session';
    try {
      const response = await this.aiChatService.sendMessage(userId, dto);
      return {
        success: true,
        data: response,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message,
        isOllamaError: true,
        setupInstructions: {
          step1: 'Download Ollama from https://ollama.com/download/windows',
          step2: `Run: ollama run ${this.ollamaService.getDefaultModel()}`,
          step3: 'Keep Ollama running locally at http://127.0.0.1:11434',
        },
      };
    }
  }

  /**
   * POST /api/ai/summarize-note or POST /api/v1/ai/summarize-note
   *
   * STEP 21: AI Note Summarization
   * Summarizes long notes, extracts key points, action items, and suggested tags.
   * Strictly enforces user authorization and privacy:
   * Private notes belonging to other users will NOT be exposed or summarized.
   */
  @Post('summarize-note')
  @HttpCode(HttpStatus.OK)
  async summarizeNote(@Req() req: Request, @Body() dto: SummarizeNoteDto) {
    const userId = await this.resolveUserId(req);
    if (!userId) {
      throw new UnauthorizedException('Authentication required to summarize notes');
    }

    if (!this.notesService) {
      throw new BadRequestException('Notes service is currently unavailable');
    }

    const result = await this.notesService.summarize(userId, dto);
    return {
      success: true,
      message: 'Note summarized successfully',
      data: result,
    };
  }

  /**
   * GET /api/ai/morning-briefing or GET /api/v1/ai/morning-briefing
   * STEP 22: Daily Morning Briefing
   */
  @Get('morning-briefing')
  @HttpCode(HttpStatus.OK)
  async getMorningBriefing(@Req() req: Request, @Query('date') date?: string) {
    const userId = await this.resolveUserId(req);
    if (!userId) {
      throw new UnauthorizedException('Authentication required for morning briefing');
    }

    if (!this.briefingService) {
      throw new BadRequestException('Briefing service is currently unavailable');
    }

    const data = await this.briefingService.getMorningBriefing(userId, { date });
    return {
      success: true,
      data,
    };
  }

  /**
   * POST /api/ai/morning-briefing/dismiss or POST /api/v1/ai/morning-briefing/dismiss
   * Dismiss the morning briefing for the day
   */
  @Post('morning-briefing/dismiss')
  @HttpCode(HttpStatus.OK)
  async dismissMorningBriefing(@Req() req: Request, @Body() body?: { date?: string }) {
    const userId = await this.resolveUserId(req);
    if (!userId) {
      throw new UnauthorizedException('Authentication required to dismiss morning briefing');
    }

    if (!this.briefingService) {
      throw new BadRequestException('Briefing service is currently unavailable');
    }

    const result = await this.briefingService.dismissBriefing(userId, body);
    return {
      success: true,
      message: result.message,
      data: result,
    };
  }

  /**
   * GET /api/ai/night-review or POST /api/v1/ai/night-review
   * Retrieve today's Night Review
   */
  @Get('night-review')
  @HttpCode(HttpStatus.OK)
  async getNightReview(@Req() req: Request, @Query('date') date?: string) {
    const userId = await this.resolveUserId(req);
    if (!userId) {
      throw new UnauthorizedException('Authentication required for night review');
    }

    if (!this.briefingService) {
      throw new BadRequestException('Briefing service is currently unavailable');
    }

    const data = await this.briefingService.getNightReview(userId, { date });
    return {
      success: true,
      data,
    };
  }

  /**
   * POST /api/ai/night-review/reschedule
   * Move selected tasks to tomorrow
   */
  @Post('night-review/reschedule')
  @HttpCode(HttpStatus.OK)
  async rescheduleNightReviewTasks(@Req() req: Request, @Body() body: any) {
    const userId = await this.resolveUserId(req);
    if (!userId) {
      throw new UnauthorizedException('Authentication required to reschedule tasks');
    }

    if (!this.briefingService) {
      throw new BadRequestException('Briefing service is currently unavailable');
    }

    const result = await this.briefingService.rescheduleTasksToTomorrow(userId, body);
    return {
      success: result.success,
      requiresConfirmation: result.requiresConfirmation,
      message: result.message,
      prompt: result.prompt,
      data: result,
    };
  }

  /**
   * POST /api/ai/night-review/save or POST /api/ai/night-review
   * Save night review for analytics
   */
  @Post('night-review/save')
  @HttpCode(HttpStatus.OK)
  async saveNightReview(@Req() req: Request, @Body() body: any) {
    const userId = await this.resolveUserId(req);
    if (!userId) {
      throw new UnauthorizedException('Authentication required to save night review');
    }

    if (!this.briefingService) {
      throw new BadRequestException('Briefing service is currently unavailable');
    }

    const data = await this.briefingService.saveNightReview(userId, body);
    return {
      success: true,
      message: 'Night review saved successfully for analytics',
      data,
    };
  }

  @Post('night-review')
  @HttpCode(HttpStatus.OK)
  async saveNightReviewDirect(@Req() req: Request, @Body() body: any) {
    return this.saveNightReview(req, body);
  }

  /**
   * POST /api/ai/voice-command or POST /api/v1/ai/voice-command
   * Strict security: Voice commands require valid authentication.
   */
  @Post('voice-command')
  @HttpCode(HttpStatus.OK)
  async handleVoiceCommand(@Req() req: Request, @Body() body: any) {
    const userId = await this.resolveUserId(req);
    if (!userId) {
      throw new UnauthorizedException('Authentication required for voice commands');
    }
    if (!this.voiceService) {
      throw new BadRequestException('Voice service is currently unavailable');
    }
    const result = await this.voiceService.processVoiceCommand(userId, body);
    return {
      success: true,
      data: result,
    };
  }

  /**
   * POST /api/ai/voice/confirm or POST /api/v1/ai/voice/confirm
   */
  @Post('voice/confirm')
  @HttpCode(HttpStatus.OK)
  async handleVoiceConfirm(@Req() req: Request, @Body() body: any) {
    const userId = await this.resolveUserId(req);
    if (!userId) {
      throw new UnauthorizedException('Authentication required for voice confirmation');
    }
    if (!this.voiceService) {
      throw new BadRequestException('Voice service is currently unavailable');
    }
    const result = await this.voiceService.confirmVoiceAction(userId, body);
    return {
      success: true,
      data: result,
    };
  }

  /**
   * Helper to extract userId from cookies or Authorization Bearer header if available.
   */
  private async resolveUserId(req: Request): Promise<string | null> {
    if ((req as any).user?.id) {
      return (req as any).user.id;
    }

    let token: string | null = null;
    if ((req as any).cookies?.lifepilot_session) {
      token = (req as any).cookies.lifepilot_session;
    } else if (req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.substring(7).trim();
    }

    if (!token) return null;

    try {
      const secret =
        this.configService.get<string>('JWT_SECRET') || 'super_secret_jwt_key_lifepilot_2026';
      const payload = await this.jwtService.verifyAsync(token, { secret });
      if (payload?.sub) {
        const user = await this.userService.findById(payload.sub);
        return user ? user.id : payload.sub;
      }
    } catch {
      // Ignore token verification errors during optional resolution
    }
    return null;
  }
}
