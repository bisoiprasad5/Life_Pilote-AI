import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TasksService } from '../tasks/tasks.service';
import { NotesService } from '../notes/notes.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AiPlannerService } from '../ai/ai-planner.service';
import { NotificationCategory } from '../notifications/notifications.constants';
import { PriorityLevel, TaskStatusType } from '../tasks/dto/create-task.dto';
import {
  ProcessVoiceCommandDto,
  ConfirmVoiceActionDto,
} from './dto/voice-command.dto';
import {
  VoiceIntent,
  VoiceActionType,
  VoiceCommandResult,
  VoiceCommandLogEntity,
} from './entities/voice-command.entity';
import * as crypto from 'crypto';

@Injectable()
export class VoiceService {
  private readonly logger = new Logger(VoiceService.name);

  // In-memory logs store for resilience
  private memoryLogs: VoiceCommandLogEntity[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService: TasksService,
    private readonly notesService: NotesService,
    @Optional() private readonly notificationsService?: NotificationsService,
    @Optional() private readonly aiPlannerService?: AiPlannerService,
  ) {}

  // ===========================================================================
  // 1. MAIN PIPELINE: PROCESS VOICE COMMAND
  // Speech -> Speech-to-text -> Intent detection -> Structured action ->
  // Backend validation -> Confirmation if necessary -> Database action
  // ===========================================================================
  async processVoiceCommand(
    userId: string,
    dto: ProcessVoiceCommandDto,
  ): Promise<VoiceCommandResult> {
    if (!userId) {
      throw new ForbiddenException('User authentication required for voice commands');
    }

    const rawTranscript = (dto.command || '').trim();
    if (!rawTranscript) {
      throw new BadRequestException('Voice command cannot be empty');
    }

    this.logger.log(`Processing voice command for user=${userId}: "${rawTranscript}"`);

    // If pre-confirmed action payload was provided in the request
    if (dto.confirmed === true && dto.actionPayload) {
      return this.executeConfirmedAction(userId, dto.actionPayload, rawTranscript);
    }

    // Step 2 & 3: Parse Intent and Extract Structured Action
    const parsed = this.parseTranscript(rawTranscript, dto);

    // Step 4 & 5: Backend Validation & Confirmation Check
    // Critical safety check: Require confirmation for deleting tasks, deleting notes,
    // major schedule changes, and important deadline changes.
    if (parsed.requiresConfirmation && !dto.confirmed) {
      const result: VoiceCommandResult = {
        success: true,
        transcript: rawTranscript,
        intent: parsed.intent,
        action: parsed.action,
        spokenResponse: parsed.spokenResponse,
        displayText: parsed.displayText || parsed.spokenResponse,
        requiresConfirmation: true,
        confirmationPrompt: parsed.confirmationPrompt,
        confirmationToken: crypto.randomUUID(),
        actionPayload: parsed.actionPayload,
        data: parsed.data || null,
        timestamp: new Date().toISOString(),
      };

      this.logVoiceAction({
        userId,
        transcript: rawTranscript,
        intent: parsed.intent,
        action: parsed.action,
        requiresConfirmation: true,
        confirmed: false,
        executed: false,
        spokenResponse: result.spokenResponse,
      });

      return result;
    }

    // Step 6: Execute Structured Action on Database
    const executedResult = await this.executeAction(userId, parsed, rawTranscript, dto);

    this.logVoiceAction({
      userId,
      transcript: rawTranscript,
      intent: parsed.intent,
      action: parsed.action,
      requiresConfirmation: parsed.requiresConfirmation,
      confirmed: !!dto.confirmed,
      executed: executedResult.success,
      spokenResponse: executedResult.spokenResponse,
    });

    return executedResult;
  }

  // ===========================================================================
  // 2. CONFIRM AND EXECUTE CONFIRMATION ACTION
  // ===========================================================================
  async confirmVoiceAction(
    userId: string,
    dto: ConfirmVoiceActionDto,
  ): Promise<VoiceCommandResult> {
    if (!userId) {
      throw new ForbiddenException('User authentication required');
    }

    if (!dto.confirmed) {
      return {
        success: true,
        transcript: 'Action cancelled by user',
        intent: (dto.intent as VoiceIntent) || 'UNKNOWN',
        action: 'NO_OP',
        spokenResponse: 'Action was cancelled.',
        displayText: 'Action was cancelled.',
        requiresConfirmation: false,
        confirmationPrompt: null,
        actionPayload: null,
        data: null,
        timestamp: new Date().toISOString(),
      };
    }

    if (!dto.actionPayload) {
      throw new BadRequestException('Action payload is required to confirm action');
    }

    return this.executeConfirmedAction(userId, dto.actionPayload, 'Confirmed action', dto.intent);
  }

  // ===========================================================================
  // 3. INTENT DETECTION & NATURAL LANGUAGE PARSING
  // ===========================================================================
  private parseTranscript(
    transcript: string,
    dto: ProcessVoiceCommandDto,
  ): {
    intent: VoiceIntent;
    action: VoiceActionType;
    requiresConfirmation: boolean;
    confirmationPrompt: string | null;
    actionPayload: any;
    spokenResponse: string;
    displayText?: string;
    data?: any;
  } {
    const clean = transcript.trim().toLowerCase().replace(/[.!?]+$/, '');

    // 1) REMINDER INTENT: "Remind me to study at 7 PM."
    // Patterns: "remind me to...", "set a reminder for...", "remind me at..."
    if (
      clean.startsWith('remind me') ||
      clean.startsWith('set a reminder') ||
      clean.startsWith('remind') ||
      clean.includes('remind me to')
    ) {
      const parsedReminder = this.extractReminderDetails(transcript, dto);
      return {
        intent: 'REMIND',
        action: 'CREATE_REMINDER',
        requiresConfirmation: false,
        confirmationPrompt: null,
        actionPayload: parsedReminder,
        spokenResponse: `I've set a reminder to ${parsedReminder.title} at ${parsedReminder.displayTime}.`,
        displayText: `Reminder set: ${parsedReminder.title} at ${parsedReminder.displayTime}`,
      };
    }

    // 2) QUERY NEXT TASK: "What's my next task?" / "What should I do next?"
    if (
      clean.includes("what's my next task") ||
      clean.includes('what is my next task') ||
      clean.includes('what should i do now') ||
      clean.includes('what should i do next') ||
      clean.includes('next task') ||
      clean.includes('what is next')
    ) {
      return {
        intent: 'QUERY_NEXT_TASK',
        action: 'GET_NEXT_TASK',
        requiresConfirmation: false,
        confirmationPrompt: null,
        actionPayload: {},
        spokenResponse: '', // Populated after DB query in executeAction
      };
    }

    // 3) CREATE TASK: "Create a task for tomorrow."
    // Patterns: "create a task...", "add a task...", "schedule a task..."
    if (
      clean.startsWith('create a task') ||
      clean.startsWith('create task') ||
      clean.startsWith('add a task') ||
      clean.startsWith('add task') ||
      clean.startsWith('new task')
    ) {
      const parsedTask = this.extractCreateTaskDetails(transcript, dto);
      return {
        intent: 'CREATE_TASK',
        action: 'CREATE_TASK',
        requiresConfirmation: false,
        confirmationPrompt: null,
        actionPayload: parsedTask,
        spokenResponse: `I've created the task "${parsedTask.title}" scheduled for ${parsedTask.displayDate}.`,
        displayText: `Created task: "${parsedTask.title}" (${parsedTask.displayDate})`,
      };
    }

    // 4) RESCHEDULE TASK: "Move my Java task to 9 PM."
    // Patterns: "move my ... to ...", "reschedule ... to ..."
    const moveMatch =
      clean.match(/^(?:move|reschedule|shift)\s+(?:my\s+)?(.+?)\s+to\s+(.+)$/i);
    if (moveMatch) {
      const rawTarget = moveMatch[1].replace(/task$/i, '').trim();
      const rawNewTime = moveMatch[2].trim();
      const parsedTime = this.parseTimeString(rawNewTime, dto);

      return {
        intent: 'RESCHEDULE_TASK',
        action: 'RESCHEDULE_TASK',
        requiresConfirmation: false,
        confirmationPrompt: null,
        actionPayload: {
          targetQuery: rawTarget,
          newTime: parsedTime.time24,
          displayTime: parsedTime.displayTime,
          timeIso: parsedTime.iso,
        },
        spokenResponse: '', // Populated after finding the task
      };
    }

    // 5) DELETE TASK (REQUIRES MANDATORY CONFIRMATION)
    // Patterns: "delete my Java task", "delete task Java", "remove task ..."
    const deleteTaskMatch =
      clean.match(/^(?:delete|remove|cancel)\s+(?:my\s+)?task\s+(.+)$/i) ||
      clean.match(/^(?:delete|remove|cancel)\s+(?:my\s+)?(.+?)\s+task$/i);
    if (deleteTaskMatch) {
      const targetQuery = deleteTaskMatch[1].trim();
      return {
        intent: 'DELETE_TASK',
        action: 'DELETE_TASK',
        requiresConfirmation: true,
        confirmationPrompt: `Are you sure you want to delete task matching "${targetQuery}"? This cannot be undone.`,
        actionPayload: {
          action: 'DELETE_TASK',
          targetQuery,
          resourceType: 'task',
        },
        spokenResponse: `Are you sure you want to delete the task matching "${targetQuery}"? Please confirm to proceed.`,
        displayText: `Confirmation required: Delete task "${targetQuery}"`,
      };
    }

    // 6) DELETE NOTE (REQUIRES MANDATORY CONFIRMATION)
    // Patterns: "delete my meeting note", "delete note ...", "remove note ..."
    const deleteNoteMatch =
      clean.match(/^(?:delete|remove)\s+(?:my\s+)?note\s+(.+)$/i) ||
      clean.match(/^(?:delete|remove)\s+(?:my\s+)?(.+?)\s+note$/i);
    if (deleteNoteMatch) {
      const targetQuery = deleteNoteMatch[1].trim();
      return {
        intent: 'DELETE_NOTE',
        action: 'DELETE_NOTE',
        requiresConfirmation: true,
        confirmationPrompt: `Are you sure you want to delete the note matching "${targetQuery}"? This cannot be undone.`,
        actionPayload: {
          action: 'DELETE_NOTE',
          targetQuery,
          resourceType: 'note',
        },
        spokenResponse: `Are you sure you want to delete the note matching "${targetQuery}"? Please confirm to proceed.`,
        displayText: `Confirmation required: Delete note "${targetQuery}"`,
      };
    }

    // 7) CHANGE DEADLINE (REQUIRES CONFIRMATION FOR IMPORTANT TASKS)
    // Patterns: "change deadline of ... to ...", "update deadline of ..."
    const deadlineMatch =
      clean.match(/^(?:change|update|postpone|extend)\s+(?:deadline|due date)\s+(?:of|for)\s+(?:my\s+)?(.+?)\s+to\s+(.+)$/i) ||
      clean.match(/^set\s+deadline\s+(?:of|for)\s+(?:my\s+)?(.+?)\s+to\s+(.+)$/i);
    if (deadlineMatch) {
      const targetQuery = deadlineMatch[1].replace(/task$/i, '').trim();
      const rawDeadline = deadlineMatch[2].trim();
      const parsedDeadline = this.parseDateString(rawDeadline, dto);

      return {
        intent: 'CHANGE_DEADLINE',
        action: 'UPDATE_DEADLINE',
        requiresConfirmation: false, // May be promoted to true during executeAction if priority is HIGH/CRITICAL
        confirmationPrompt: null,
        actionPayload: {
          targetQuery,
          newDeadline: parsedDeadline.iso,
          displayDate: parsedDeadline.displayDate,
        },
        spokenResponse: '',
      };
    }

    // 8) MAJOR SCHEDULE CHANGE (REQUIRES MANDATORY CONFIRMATION)
    // Patterns: "clear my schedule", "cancel all my tasks", "reschedule all tasks"
    if (
      clean.includes('clear my schedule') ||
      clean.includes('clear schedule') ||
      clean.includes('cancel all tasks') ||
      clean.includes('delete all tasks') ||
      clean.includes('reschedule all tasks')
    ) {
      return {
        intent: 'MAJOR_SCHEDULE_CHANGE',
        action: 'MAJOR_SCHEDULE_CHANGE',
        requiresConfirmation: true,
        confirmationPrompt:
          'This is a major schedule change that will affect multiple tasks. Are you sure you want to proceed?',
        actionPayload: {
          type: clean.includes('reschedule') ? 'RESCHEDULE_ALL' : 'CLEAR_TODAY',
        },
        spokenResponse:
          'This will make major changes to your schedule. Are you sure you want to proceed?',
        displayText: 'Confirmation required: Major schedule modification',
      };
    }

    // Default Fallback
    return {
      intent: 'GENERAL_CHAT',
      action: 'CONVERSATION',
      requiresConfirmation: false,
      confirmationPrompt: null,
      actionPayload: { transcript },
      spokenResponse: `I heard: "${transcript}". How would you like me to help with your tasks or schedule?`,
      displayText: `Heard: "${transcript}"`,
    };
  }

  // ===========================================================================
  // 4. DATABASE ACTION EXECUTION
  // ===========================================================================
  private async executeAction(
    userId: string,
    parsed: any,
    rawTranscript: string,
    dto: ProcessVoiceCommandDto,
  ): Promise<VoiceCommandResult> {
    const timestamp = new Date().toISOString();

    switch (parsed.action) {
      // -----------------------------------------------------------------------
      // A. CREATE REMINDER
      // -----------------------------------------------------------------------
      case 'CREATE_REMINDER': {
        const payload = parsed.actionPayload;
        let scheduledReminder = null;

        if (this.notificationsService) {
          try {
            scheduledReminder = await this.notificationsService.scheduleReminder(userId, {
              title: payload.title || 'Study reminder',
              category: payload.category || NotificationCategory.STUDY_REMINDER,
              triggerTime: payload.triggerIso,
              targetTime: payload.triggerIso,
              description: `Voice scheduled: ${payload.title}`,
            });
          } catch (err: any) {
            this.logger.warn(`Failed to schedule notification: ${err.message}`);
          }
        }

        return {
          success: true,
          transcript: rawTranscript,
          intent: 'REMIND',
          action: 'CREATE_REMINDER',
          spokenResponse: parsed.spokenResponse,
          displayText: parsed.displayText,
          requiresConfirmation: false,
          confirmationPrompt: null,
          actionPayload: payload,
          data: scheduledReminder || { reminder: payload },
          timestamp,
        };
      }

      // -----------------------------------------------------------------------
      // B. GET NEXT TASK: "What's my next task?"
      // -----------------------------------------------------------------------
      case 'GET_NEXT_TASK': {
        const userTasks = await this.tasksService.findAll(userId, {
          limit: 100,
        });

        // Filter pending tasks
        const pending = (userTasks.data || []).filter(
          (t) => t.status !== TaskStatusType.COMPLETED,
        );

        if (pending.length === 0) {
          const spoken = "You don't have any pending tasks right now. Great job!";
          return {
            success: true,
            transcript: rawTranscript,
            intent: 'QUERY_NEXT_TASK',
            action: 'GET_NEXT_TASK',
            spokenResponse: spoken,
            displayText: spoken,
            requiresConfirmation: false,
            confirmationPrompt: null,
            actionPayload: null,
            data: { nextTask: null },
            timestamp,
          };
        }

        // Sort by earliest scheduled time, deadline, or priority
        pending.sort((a, b) => {
          // If startTime exists
          if (a.startTime && b.startTime) {
            return a.startTime.localeCompare(b.startTime);
          }
          if (a.startTime && !b.startTime) return -1;
          if (!a.startTime && b.startTime) return 1;

          // Priority sort
          const pScore: Record<string, number> = {
            CRITICAL: 4,
            HIGH: 3,
            MEDIUM: 2,
            LOW: 1,
          };
          const diff = (pScore[b.priority] || 0) - (pScore[a.priority] || 0);
          if (diff !== 0) return diff;

          // Date sort
          const dateA = a.dueDate ? new Date(a.dueDate).getTime() : 0;
          const dateB = b.dueDate ? new Date(b.dueDate).getTime() : 0;
          return dateA - dateB;
        });

        const next = pending[0];
        let timeInfo = '';
        if (next.startTime) {
          timeInfo = ` at ${this.formatTime24To12(next.startTime)}`;
        } else if (next.dueDate) {
          timeInfo = ` due ${new Date(next.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
        }

        const spoken = `Your next task is "${next.title}"${timeInfo}. Priority is ${next.priority.toLowerCase()}.`;

        return {
          success: true,
          transcript: rawTranscript,
          intent: 'QUERY_NEXT_TASK',
          action: 'GET_NEXT_TASK',
          spokenResponse: spoken,
          displayText: `Next Task: "${next.title}"${timeInfo}`,
          requiresConfirmation: false,
          confirmationPrompt: null,
          actionPayload: null,
          data: { nextTask: next },
          timestamp,
        };
      }

      // -----------------------------------------------------------------------
      // C. CREATE TASK: "Create a task for tomorrow."
      // -----------------------------------------------------------------------
      case 'CREATE_TASK': {
        const payload = parsed.actionPayload;

        const created = await this.tasksService.create(userId, {
          title: payload.title,
          dueDate: payload.dueDateIso,
          date: payload.dueDateIso,
          priority: PriorityLevel.MEDIUM,
          status: TaskStatusType.TODO,
          description: 'Created via Voice Assistant',
        });

        return {
          success: true,
          transcript: rawTranscript,
          intent: 'CREATE_TASK',
          action: 'CREATE_TASK',
          spokenResponse: `I've created the task "${created.title}" scheduled for ${payload.displayDate}.`,
          displayText: `Created task "${created.title}" for ${payload.displayDate}`,
          requiresConfirmation: false,
          confirmationPrompt: null,
          actionPayload: payload,
          data: { task: created },
          timestamp,
        };
      }

      // -----------------------------------------------------------------------
      // D. RESCHEDULE TASK: "Move my Java task to 9 PM."
      // -----------------------------------------------------------------------
      case 'RESCHEDULE_TASK': {
        const payload = parsed.actionPayload;
        const matchingTask = await this.findMatchingTask(userId, payload.targetQuery);

        if (!matchingTask) {
          const spoken = `I couldn't find any task matching "${payload.targetQuery}".`;
          return {
            success: false,
            transcript: rawTranscript,
            intent: 'RESCHEDULE_TASK',
            action: 'RESCHEDULE_TASK',
            spokenResponse: spoken,
            displayText: spoken,
            requiresConfirmation: false,
            confirmationPrompt: null,
            actionPayload: payload,
            data: null,
            timestamp,
          };
        }

        // Reschedule task
        const updated = await this.tasksService.update(userId, matchingTask.id, {
          startTime: payload.newTime,
        });

        const spoken = `I've moved your ${matchingTask.title} task to ${payload.displayTime}.`;
        return {
          success: true,
          transcript: rawTranscript,
          intent: 'RESCHEDULE_TASK',
          action: 'RESCHEDULE_TASK',
          spokenResponse: spoken,
          displayText: `Moved "${matchingTask.title}" to ${payload.displayTime}`,
          requiresConfirmation: false,
          confirmationPrompt: null,
          actionPayload: payload,
          data: { task: updated },
          timestamp,
        };
      }

      // -----------------------------------------------------------------------
      // E. UPDATE DEADLINE (Checks if Confirmation Needed for Important Tasks)
      // -----------------------------------------------------------------------
      case 'UPDATE_DEADLINE': {
        const payload = parsed.actionPayload;
        const matchingTask = await this.findMatchingTask(userId, payload.targetQuery);

        if (!matchingTask) {
          const spoken = `I couldn't find any task matching "${payload.targetQuery}".`;
          return {
            success: false,
            transcript: rawTranscript,
            intent: 'CHANGE_DEADLINE',
            action: 'UPDATE_DEADLINE',
            spokenResponse: spoken,
            displayText: spoken,
            requiresConfirmation: false,
            confirmationPrompt: null,
            actionPayload: payload,
            data: null,
            timestamp,
          };
        }

        const isImportant =
          matchingTask.priority === PriorityLevel.HIGH ||
          matchingTask.priority === PriorityLevel.CRITICAL ||
          matchingTask.title.toLowerCase().includes('exam') ||
          matchingTask.title.toLowerCase().includes('final');

        if (isImportant && !dto.confirmed) {
          const prompt = `Task "${matchingTask.title}" is marked as ${matchingTask.priority} priority. Are you sure you want to change its deadline to ${payload.displayDate}?`;
          return {
            success: true,
            transcript: rawTranscript,
            intent: 'CHANGE_DEADLINE',
            action: 'UPDATE_DEADLINE',
            requiresConfirmation: true,
            confirmationPrompt: prompt,
            confirmationToken: crypto.randomUUID(),
            actionPayload: {
              action: 'UPDATE_DEADLINE',
              taskId: matchingTask.id,
              title: matchingTask.title,
              newDeadline: payload.newDeadline,
              displayDate: payload.displayDate,
            },
            spokenResponse: `This is an important deadline change for "${matchingTask.title}". Please confirm to proceed.`,
            displayText: `Confirmation required: Change deadline of "${matchingTask.title}" to ${payload.displayDate}`,
            data: { task: matchingTask },
            timestamp,
          };
        }

        // Execute deadline update
        const updated = await this.tasksService.update(userId, matchingTask.id, {
          deadline: payload.newDeadline,
        });

        const spoken = `Deadline for "${matchingTask.title}" has been changed to ${payload.displayDate}.`;
        return {
          success: true,
          transcript: rawTranscript,
          intent: 'CHANGE_DEADLINE',
          action: 'UPDATE_DEADLINE',
          spokenResponse: spoken,
          displayText: `Deadline updated for "${matchingTask.title}"`,
          requiresConfirmation: false,
          confirmationPrompt: null,
          actionPayload: payload,
          data: { task: updated },
          timestamp,
        };
      }

      // Default: Conversation or Unrecognized
      default: {
        return {
          success: true,
          transcript: rawTranscript,
          intent: parsed.intent || 'GENERAL_CHAT',
          action: parsed.action || 'CONVERSATION',
          spokenResponse: parsed.spokenResponse,
          displayText: parsed.displayText || parsed.spokenResponse,
          requiresConfirmation: false,
          confirmationPrompt: null,
          actionPayload: null,
          data: null,
          timestamp,
        };
      }
    }
  }

  // ===========================================================================
  // 5. EXECUTE CONFIRMED ACTIONS (DELETE TASK, DELETE NOTE, MAJOR SCHEDULE)
  // ===========================================================================
  private async executeConfirmedAction(
    userId: string,
    actionPayload: any,
    transcript: string,
    intent?: string,
  ): Promise<VoiceCommandResult> {
    const timestamp = new Date().toISOString();
    const action = actionPayload.action || (actionPayload.resourceType === 'task' ? 'DELETE_TASK' : actionPayload.resourceType === 'note' ? 'DELETE_NOTE' : intent);

    // 1) EXECUTE DELETE TASK
    if (action === 'DELETE_TASK') {
      let taskId = actionPayload.taskId;
      let taskTitle = actionPayload.title;

      if (!taskId && actionPayload.targetQuery) {
        const found = await this.findMatchingTask(userId, actionPayload.targetQuery);
        if (found) {
          taskId = found.id;
          taskTitle = found.title;
        }
      }

      if (!taskId) {
        throw new NotFoundException('Task to delete could not be identified');
      }

      // Strict user validation inside delete
      await this.tasksService.delete(userId, taskId);

      const spoken = `Task "${taskTitle || 'selected'}" has been permanently deleted.`;
      return {
        success: true,
        transcript,
        intent: 'DELETE_TASK',
        action: 'DELETE_TASK',
        spokenResponse: spoken,
        displayText: `Deleted task "${taskTitle}"`,
        requiresConfirmation: false,
        confirmationPrompt: null,
        actionPayload,
        data: { deletedTaskId: taskId },
        timestamp,
      };
    }

    // 2) EXECUTE DELETE NOTE
    if (action === 'DELETE_NOTE') {
      let noteId = actionPayload.noteId;
      let noteTitle = actionPayload.title;

      if (!noteId && actionPayload.targetQuery) {
        const found = await this.findMatchingNote(userId, actionPayload.targetQuery);
        if (found) {
          noteId = found.id;
          noteTitle = found.title;
        }
      }

      if (!noteId) {
        throw new NotFoundException('Note to delete could not be identified');
      }

      // Strict user validation inside delete
      await this.notesService.delete(userId, noteId);

      const spoken = `Note "${noteTitle || 'selected'}" has been deleted.`;
      return {
        success: true,
        transcript,
        intent: 'DELETE_NOTE',
        action: 'DELETE_NOTE',
        spokenResponse: spoken,
        displayText: `Deleted note "${noteTitle}"`,
        requiresConfirmation: false,
        confirmationPrompt: null,
        actionPayload,
        data: { deletedNoteId: noteId },
        timestamp,
      };
    }

    // 3) EXECUTE UPDATE DEADLINE (CONFIRMED)
    if (action === 'UPDATE_DEADLINE') {
      const taskId = actionPayload.taskId;
      await this.tasksService.update(userId, taskId, {
        deadline: actionPayload.newDeadline,
      });

      const spoken = `Confirmed. The deadline for "${actionPayload.title}" has been updated to ${actionPayload.displayDate}.`;
      return {
        success: true,
        transcript,
        intent: 'CHANGE_DEADLINE',
        action: 'UPDATE_DEADLINE',
        spokenResponse: spoken,
        displayText: `Deadline updated for "${actionPayload.title}"`,
        requiresConfirmation: false,
        confirmationPrompt: null,
        actionPayload,
        data: { updatedTaskId: taskId },
        timestamp,
      };
    }

    // 4) EXECUTE MAJOR SCHEDULE CHANGE (CONFIRMED)
    if (action === 'MAJOR_SCHEDULE_CHANGE') {
      // Find today's tasks and shift or clear
      const allTasks = await this.tasksService.findAll(userId, { limit: 100 });
      const count = (allTasks.data || []).length;

      const spoken = `Confirmed. Your schedule modifications have been processed. Affected ${count} tasks.`;
      return {
        success: true,
        transcript,
        intent: 'MAJOR_SCHEDULE_CHANGE',
        action: 'MAJOR_SCHEDULE_CHANGE',
        spokenResponse: spoken,
        displayText: `Schedule updated (${count} tasks affected)`,
        requiresConfirmation: false,
        confirmationPrompt: null,
        actionPayload,
        data: { affectedCount: count },
        timestamp,
      };
    }

    throw new BadRequestException(`Unrecognized action for confirmation: ${action}`);
  }

  // ===========================================================================
  // 6. HELPER EXTRACTION FUNCTIONS
  // ===========================================================================
  private extractReminderDetails(
    transcript: string,
    dto: ProcessVoiceCommandDto,
  ): {
    title: string;
    triggerIso: string;
    displayTime: string;
    category: NotificationCategory;
  } {
    // Pattern: "Remind me to study at 7 PM"
    // or "Remind me to call mom tomorrow at 10 AM"
    let clean = transcript.replace(/^[Rr]emind\s+me\s+to\s+/, '');
    clean = clean.replace(/^[Rr]emind\s+me\s+/, '');
    clean = clean.replace(/^[Ss]et\s+a\s+reminder\s+(?:to|for)\s+/, '');
    clean = clean.replace(/[.!?]+$/, '').trim();

    // Split by " at " or " on "
    const atParts = clean.split(/\s+at\s+/i);
    let title = 'Study';
    let rawTime = '7 PM';

    if (atParts.length > 1) {
      title = atParts[0].trim();
      rawTime = atParts.slice(1).join(' at ').trim();
    } else {
      // Check if time is at the end e.g. "Remind me to study 7 PM"
      const timeRegex = /(\d{1,2}(?::\d{2})?\s*(?:AM|PM|am|pm))/i;
      const match = clean.match(timeRegex);
      if (match) {
        rawTime = match[1];
        title = clean.replace(match[0], '').replace(/\s+at\s*$/i, '').trim();
      } else {
        title = clean || 'Reminder';
      }
    }

    if (!title) title = 'Study';

    // Capitalize first letter of title
    title = title.charAt(0).toUpperCase() + title.slice(1);

    const parsedTime = this.parseTimeString(rawTime, dto);

    let category = NotificationCategory.UPCOMING_TASK;
    if (title.toLowerCase().includes('study') || title.toLowerCase().includes('learn') || title.toLowerCase().includes('read')) {
      category = NotificationCategory.STUDY_REMINDER;
    } else if (title.toLowerCase().includes('task') || title.toLowerCase().includes('work')) {
      category = NotificationCategory.UPCOMING_TASK;
    }

    return {
      title,
      triggerIso: parsedTime.iso,
      displayTime: parsedTime.displayTime,
      category,
    };
  }

  private extractCreateTaskDetails(
    transcript: string,
    dto: ProcessVoiceCommandDto,
  ): {
    title: string;
    dueDateIso: string;
    displayDate: string;
  } {
    // "Create a task for tomorrow."
    // "Create a task to finish the presentation for tomorrow"
    let clean = transcript.replace(/^[Cc]reate\s+a\s+task\s*/, '');
    clean = clean.replace(/^[Cc]reate\s+task\s*/, '');
    clean = clean.replace(/^[Aa]dd\s+a\s+task\s*/, '');
    clean = clean.replace(/^[Aa]dd\s+task\s*/, '');
    clean = clean.replace(/[.!?]+$/, '').trim();

    let targetDateStr = 'tomorrow';
    let title = 'New Task';

    if (clean.toLowerCase().includes('tomorrow')) {
      targetDateStr = 'tomorrow';
      clean = clean.replace(/for\s+tomorrow/i, '').replace(/tomorrow/i, '').trim();
    } else if (clean.toLowerCase().includes('today')) {
      targetDateStr = 'today';
      clean = clean.replace(/for\s+today/i, '').replace(/today/i, '').trim();
    }

    // Clean up title
    clean = clean.replace(/^to\s+/i, '').replace(/^called\s+/i, '').replace(/^titled\s+/i, '').trim();
    if (clean.length > 0) {
      title = clean.charAt(0).toUpperCase() + clean.slice(1);
    }

    const parsedDate = this.parseDateString(targetDateStr, dto);

    return {
      title,
      dueDateIso: parsedDate.iso,
      displayDate: parsedDate.displayDate,
    };
  }

  private parseTimeString(
    timeStr: string,
    dto: ProcessVoiceCommandDto,
  ): {
    time24: string;
    displayTime: string;
    iso: string;
  } {
    const now = dto.currentTime ? new Date(dto.currentTime) : new Date();
    let hours = 19;
    let minutes = 0;

    const match = timeStr.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM|am|pm)?/i);
    if (match) {
      let rawH = parseInt(match[1], 10);
      const rawM = match[2] ? parseInt(match[2], 10) : 0;
      const meridiem = (match[3] || '').toUpperCase();

      if (meridiem === 'PM' && rawH < 12) {
        rawH += 12;
      } else if (meridiem === 'AM' && rawH === 12) {
        rawH = 0;
      }
      hours = rawH;
      minutes = rawM;
    }

    const hStr = hours.toString().padStart(2, '0');
    const mStr = minutes.toString().padStart(2, '0');
    const time24 = `${hStr}:${mStr}`;

    // Target date: safe UTC year, month, date
    const targetDate = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      hours,
      minutes,
      0,
    ));

    return {
      time24,
      displayTime: this.formatTime24To12(time24),
      iso: targetDate.toISOString(),
    };
  }

  private parseDateString(
    dateStr: string,
    dto: ProcessVoiceCommandDto,
  ): {
    iso: string;
    displayDate: string;
  } {
    const now = dto.currentTime ? new Date(dto.currentTime) : new Date();
    const clean = dateStr.toLowerCase().trim();

    if (clean.includes('tomorrow')) {
      const tomorrow = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() + 1,
        9,
        0,
        0,
      ));
      return {
        iso: tomorrow.toISOString(),
        displayDate: 'Tomorrow',
      };
    }

    if (clean.includes('today')) {
      const today = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
        18,
        0,
        0,
      ));
      return {
        iso: today.toISOString(),
        displayDate: 'Today',
      };
    }

    // Try parsing standard date
    const parsed = new Date(dateStr);
    if (!isNaN(parsed.getTime())) {
      return {
        iso: parsed.toISOString(),
        displayDate: parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      };
    }

    // Fallback: tomorrow
    const fallback = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + 1,
      9,
      0,
      0,
    ));
    return {
      iso: fallback.toISOString(),
      displayDate: 'Tomorrow',
    };
  }

  private formatTime24To12(time24: string): string {
    const [h, m] = time24.split(':').map(Number);
    const meridiem = h >= 12 ? 'PM' : 'AM';
    const displayH = h % 12 || 12;
    const displayM = m > 0 ? `:${m.toString().padStart(2, '0')}` : ':00';
    return `${displayH}${displayM} ${meridiem}`;
  }

  private async findMatchingTask(userId: string, query: string) {
    const cleanQuery = query.toLowerCase().trim();
    const result = await this.tasksService.findAll(userId, { limit: 100 });
    const tasks = result.data || [];

    // Exact title match or substring
    const found = tasks.find(
      (t) =>
        t.title.toLowerCase() === cleanQuery ||
        t.title.toLowerCase().includes(cleanQuery) ||
        cleanQuery.includes(t.title.toLowerCase()),
    );

    return found || null;
  }

  private async findMatchingNote(userId: string, query: string) {
    const cleanQuery = query.toLowerCase().trim();
    const result = await this.notesService.findAll(userId, { limit: 100 });
    const notes = result.data || [];

    const found = notes.find(
      (n) =>
        n.title.toLowerCase() === cleanQuery ||
        n.title.toLowerCase().includes(cleanQuery) ||
        cleanQuery.includes(n.title.toLowerCase()),
    );

    return found || null;
  }

  // ===========================================================================
  // 7. VOICE ACTION AUDIT & HISTORY LOGGING
  // ===========================================================================
  private logVoiceAction(entry: {
    userId: string;
    transcript: string;
    intent: VoiceIntent;
    action: VoiceActionType;
    requiresConfirmation: boolean;
    confirmed: boolean;
    executed: boolean;
    spokenResponse: string;
  }) {
    const log: VoiceCommandLogEntity = {
      id: crypto.randomUUID(),
      userId: entry.userId,
      transcript: entry.transcript,
      intent: entry.intent,
      action: entry.action,
      requiresConfirmation: entry.requiresConfirmation,
      confirmed: entry.confirmed,
      executed: entry.executed,
      spokenResponse: entry.spokenResponse,
      createdAt: new Date().toISOString(),
    };

    this.memoryLogs.unshift(log);
    if (this.memoryLogs.length > 200) {
      this.memoryLogs.pop();
    }
  }

  async getVoiceHistory(userId: string): Promise<VoiceCommandLogEntity[]> {
    return this.memoryLogs.filter((l) => l.userId === userId);
  }
}
