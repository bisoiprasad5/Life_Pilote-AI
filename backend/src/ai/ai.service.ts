import {
  Injectable,
  Logger,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ParseTaskRequestDto } from './dto/parse-task-request.dto';
import { ValidatedTaskDto } from './dto/validated-task.dto';
import { AiSanitizerService } from './ai-sanitizer.service';
import { TasksService } from '../tasks/tasks.service';

export interface TaskParserResult {
  success: boolean;
  intent: string;
  task: ValidatedTaskDto;
  autoCreated: boolean;
  createdTask?: any;
  providerUsed: string;
  rawInput: string;
  confidence?: number;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly aiServiceUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly sanitizerService: AiSanitizerService,
    private readonly tasksService: TasksService,
  ) {
    this.aiServiceUrl =
      this.configService.get<string>('AI_SERVICE_URL') ||
      process.env.AI_SERVICE_URL ||
      'http://localhost:8000';
  }

  /**
   * Main entry point for parsing natural language tasks.
   * Invokes Python FastAPI microservice, validates structured output,
   * and optionally saves to database via TasksService.
   */
  async parseTask(userId: string, dto: ParseTaskRequestDto): Promise<TaskParserResult> {
    const rawText = dto.getInputText();
    if (!rawText) {
      throw new BadRequestException('Task input text cannot be empty');
    }

    const payload = {
      text: rawText,
      timezone: dto.timezone || 'UTC',
      referenceDate: dto.referenceDate || new Date().toISOString(),
    };

    let rawAiResponse: any;

    try {
      this.logger.log(`Forwarding parse task request to AI microservice at ${this.aiServiceUrl}`);
      const response = await fetch(`${this.aiServiceUrl}/api/v1/parse-task`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.warn(`AI Microservice returned error ${response.status}: ${errorText}. Using heuristic fallback.`);
        rawAiResponse = this.fallbackHeuristicParse(rawText);
      } else {
        rawAiResponse = await response.json();
      }
    } catch (err: any) {
      this.logger.warn(`AI microservice unreachable (${err.message}). Using robust heuristic parser fallback.`);
      rawAiResponse = this.fallbackHeuristicParse(rawText);
    }

    // MANDATORY BACKEND VALIDATION:
    // Strictly validate and sanitize AI output before returning or persisting
    const validatedTask: ValidatedTaskDto = await this.sanitizerService.validateAndSanitize(
      rawAiResponse,
    );

    let createdTask = null;
    let autoCreated = false;

    // If autoCreate is requested and user is authenticated, create task in DB
    if (dto.autoCreate && userId) {
      this.logger.log(`Auto-creating task in database for user ${userId}: "${validatedTask.title}"`);
      const createTaskDto = this.sanitizerService.toCreateTaskDto(validatedTask);
      createdTask = await this.tasksService.create(userId, createTaskDto);
      autoCreated = true;
    }

    return {
      success: true,
      intent: rawAiResponse.intent || 'CREATE_TASK',
      task: validatedTask,
      autoCreated,
      createdTask,
      providerUsed: rawAiResponse.providerUsed || 'ai_service',
      rawInput: rawText,
      confidence: rawAiResponse.confidence ?? 0.95,
    };
  }

  /**
   * Health and provider discovery from AI microservice
   */
  async getProviders(): Promise<any> {
    try {
      const resp = await fetch(`${this.aiServiceUrl}/api/v1/providers`);
      if (resp.ok) {
        return await resp.json();
      }
    } catch (err: any) {
      this.logger.warn(`Could not fetch providers from AI service: ${err.message}`);
    }
    return {
      status: 'offline',
      serviceUrl: this.aiServiceUrl,
    };
  }

  /**
   * Resilient fallback heuristic parser when the external AI microservice is offline or unreachable.
   */
  private fallbackHeuristicParse(text: string): any {
    const lower = text.toLowerCase();

    // Priority detection
    let priority = 'MEDIUM';
    if (
      lower.includes('critical') ||
      lower.includes('urgent') ||
      lower.includes('asap') ||
      lower.includes('immediately')
    ) {
      priority = 'CRITICAL';
    } else if (
      lower.includes('important') ||
      lower.includes('high priority') ||
      lower.includes('high')
    ) {
      priority = 'HIGH';
    } else if (
      lower.includes('low priority') ||
      lower.includes('low') ||
      lower.includes('whenever')
    ) {
      priority = 'LOW';
    }

    // Category detection
    let category = 'OTHER';
    if (
      lower.includes('study') ||
      lower.includes('exam') ||
      lower.includes('read') ||
      lower.includes('book') ||
      lower.includes('chapter')
    ) {
      category = 'STUDY';
    } else if (
      lower.includes('meeting') ||
      lower.includes('work') ||
      lower.includes('board') ||
      lower.includes('presentation') ||
      lower.includes('client') ||
      lower.includes('project') ||
      lower.includes('report')
    ) {
      category = 'WORK';
    } else if (
      lower.includes('gym') ||
      lower.includes('workout') ||
      lower.includes('exercise') ||
      lower.includes('health') ||
      lower.includes('doctor') ||
      lower.includes('meditation')
    ) {
      category = 'HEALTH';
    } else if (lower.includes('fitness') || lower.includes('run') || lower.includes('jog')) {
      category = 'FITNESS';
    } else if (
      lower.includes('finance') ||
      lower.includes('budget') ||
      lower.includes('bill') ||
      lower.includes('invoice') ||
      lower.includes('tax') ||
      lower.includes('expense')
    ) {
      category = 'FINANCE';
    } else if (
      lower.includes('groceries') ||
      lower.includes('buy') ||
      lower.includes('call') ||
      lower.includes('family') ||
      lower.includes('home')
    ) {
      category = 'PERSONAL';
    }

    // Time detection: e.g. "3 PM", "15:00", "7:30 am"
    let time: string | null = null;
    const timeMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
    if (timeMatch) {
      let hours = parseInt(timeMatch[1], 10);
      const minutes = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
      const meridiem = timeMatch[3];
      if (meridiem === 'pm' && hours < 12) hours += 12;
      if (meridiem === 'am' && hours === 12) hours = 0;
      time = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    }

    // Date detection
    const now = new Date();
    let dueDate: string | null = null;
    if (lower.includes('tomorrow')) {
      const tomorrow = new Date(now.getTime() + 86400000);
      dueDate = tomorrow.toISOString().split('T')[0];
    } else if (lower.includes('today') || lower.includes('tonight')) {
      dueDate = now.toISOString().split('T')[0];
    }

    // Clean title
    let title = text
      .replace(/^(prepare|schedule|remind me to|create task to|add task to|plan to|i need to)\s+/i, '')
      .replace(/\bwith (critical|high|medium|low) priority\b/i, '')
      .replace(/\b(tomorrow|today|tonight)\s+(at\s+\d{1,2}(?::\d{2})?\s*(am|pm)?)/i, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!title) {
      title = text;
    }

    return {
      intent: 'CREATE_TASK',
      task: {
        title,
        category,
        priority,
        duration: 45,
        dueDate,
        time,
        notes: `Parsed from: "${text}"`,
      },
      providerUsed: 'heuristic_fallback',
      confidence: 0.9,
    };
  }
}
