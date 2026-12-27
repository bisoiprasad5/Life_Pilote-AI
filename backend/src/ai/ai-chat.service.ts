import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OllamaService, TaskProposal } from './ollama.service';
import { TasksService } from '../tasks/tasks.service';
import { SendChatMessageDto, CreateConversationDto } from './dto/send-chat-message.dto';
import * as crypto from 'crypto';

export interface ChatMessageEntity {
  id: string;
  conversationId: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  content: string;
  metadata?: any;
  createdAt: string;
}

export interface ConversationEntity {
  id: string;
  userId: string;
  title: string;
  systemPrompt?: string | null;
  createdAt: string;
  updatedAt: string;
  messages?: ChatMessageEntity[];
  lastMessage?: string;
  messageCount?: number;
}

@Injectable()
export class AiChatService {
  private readonly logger = new Logger(AiChatService.name);

  // In-memory fallback for local/offline resilience
  private memoryConversations = new Map<string, ConversationEntity>();
  private memoryMessages = new Map<string, ChatMessageEntity[]>(); // conversationId -> messages

  constructor(
    private readonly prisma: PrismaService,
    private readonly ollamaService: OllamaService,
    @Optional() private readonly tasksService?: TasksService,
  ) {}

  // ===========================================================================
  // 1. GET ALL USER CONVERSATIONS
  // ===========================================================================
  async getConversations(userId: string): Promise<ConversationEntity[]> {
    if (this.prisma.isConnected) {
      try {
        const chats = await this.prisma.aIConversation.findMany({
          where: { userId },
          orderBy: { updatedAt: 'desc' },
          include: {
            messages: {
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        });

        return chats.map((c) => ({
          id: c.id,
          userId: c.userId,
          title: c.title,
          createdAt: c.createdAt.toISOString(),
          updatedAt: c.updatedAt.toISOString(),
          lastMessage: c.messages[0]?.content || 'Empty conversation',
        }));
      } catch (err: any) {
        this.logger.warn(`Prisma getConversations error: ${err.message}. Using memory fallback.`);
      }
    }

    // In-memory fallback
    const list = Array.from(this.memoryConversations.values())
      .filter((c) => c.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    return list.map((c) => {
      const msgs = this.memoryMessages.get(c.id) || [];
      const last = msgs[msgs.length - 1]?.content || 'Empty conversation';
      return {
        ...c,
        lastMessage: last,
        messageCount: msgs.length,
      };
    });
  }

  // ===========================================================================
  // 2. GET SINGLE CONVERSATION WITH FULL MESSAGE HISTORY
  // ===========================================================================
  async getConversation(userId: string, conversationId: string): Promise<ConversationEntity> {
    if (this.prisma.isConnected) {
      try {
        const chat = await this.prisma.aIConversation.findUnique({
          where: { id: conversationId },
          include: {
            messages: {
              orderBy: { createdAt: 'asc' },
            },
          },
        });

        if (!chat) {
          throw new NotFoundException(`Conversation ${conversationId} not found`);
        }
        if (chat.userId !== userId) {
          throw new ForbiddenException('You do not have access to this conversation');
        }

        return {
          id: chat.id,
          userId: chat.userId,
          title: chat.title,
          systemPrompt: chat.systemPrompt,
          createdAt: chat.createdAt.toISOString(),
          updatedAt: chat.updatedAt.toISOString(),
          messages: chat.messages.map((m) => ({
            id: m.id,
            conversationId: m.conversationId,
            role: m.role as any,
            content: m.content,
            metadata: m.metadata,
            createdAt: m.createdAt.toISOString(),
          })),
        };
      } catch (err: any) {
        if (err instanceof NotFoundException || err instanceof ForbiddenException) throw err;
        this.logger.warn(`Prisma getConversation error: ${err.message}. Using memory fallback.`);
      }
    }

    // In-memory fallback
    const chat = this.memoryConversations.get(conversationId);
    if (!chat) {
      throw new NotFoundException(`Conversation ${conversationId} not found`);
    }
    if (chat.userId !== userId) {
      throw new ForbiddenException('You do not have access to this conversation');
    }

    const messages = this.memoryMessages.get(conversationId) || [];
    return {
      ...chat,
      messages,
    };
  }

  // ===========================================================================
  // 3. CREATE NEW CONVERSATION
  // ===========================================================================
  async createConversation(userId: string, dto?: CreateConversationDto): Promise<ConversationEntity> {
    const title = dto?.title?.trim() || 'New Chat';
    const now = new Date();

    if (this.prisma.isConnected) {
      try {
        const created = await this.prisma.aIConversation.create({
          data: {
            userId,
            title,
          },
        });

        const entity: ConversationEntity = {
          id: created.id,
          userId: created.userId,
          title: created.title,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
          messages: [],
        };
        this.memoryConversations.set(entity.id, entity);
        this.memoryMessages.set(entity.id, []);
        return entity;
      } catch (err: any) {
        this.logger.warn(`Prisma createConversation error: ${err.message}. Using memory fallback.`);
      }
    }

    const id = crypto.randomUUID();
    const entity: ConversationEntity = {
      id,
      userId,
      title,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      messages: [],
    };
    this.memoryConversations.set(id, entity);
    this.memoryMessages.set(id, []);
    return entity;
  }

  // ===========================================================================
  // 4. DELETE CONVERSATION
  // ===========================================================================
  async deleteConversation(userId: string, conversationId: string): Promise<boolean> {
    if (this.prisma.isConnected) {
      try {
        const found = await this.prisma.aIConversation.findUnique({
          where: { id: conversationId },
        });
        if (!found) throw new NotFoundException('Conversation not found');
        if (found.userId !== userId) throw new ForbiddenException('Access denied');

        await this.prisma.aIConversation.delete({
          where: { id: conversationId },
        });
        this.memoryConversations.delete(conversationId);
        this.memoryMessages.delete(conversationId);
        return true;
      } catch (err: any) {
        if (err instanceof NotFoundException || err instanceof ForbiddenException) throw err;
        this.logger.warn(`Prisma deleteConversation error: ${err.message}`);
      }
    }

    const found = this.memoryConversations.get(conversationId);
    if (!found) throw new NotFoundException('Conversation not found');
    if (found.userId !== userId) throw new ForbiddenException('Access denied');

    this.memoryConversations.delete(conversationId);
    this.memoryMessages.delete(conversationId);
    return true;
  }

  // ===========================================================================
  // 5. SEND MESSAGE & GENERATE FREE LOCAL AI RESPONSE WITH OLLAMA
  // ===========================================================================
  async sendMessage(userId: string, dto: SendChatMessageDto) {
    let conversationId = dto.conversationId;

    // If no conversation exists, create one with auto-generated title; otherwise verify ownership
    if (!conversationId) {
      const title =
        dto.message.length > 36 ? dto.message.slice(0, 36) + '...' : dto.message;
      const conv = await this.createConversation(userId, { title });
      conversationId = conv.id;
    } else {
      // Strictly verify the conversation exists and belongs to the requesting user
      await this.getConversation(userId, conversationId);
    }

    // 1. Persist User Message
    const userMsg = await this.saveMessage(conversationId, 'USER', dto.message);

    // 2. Fetch context (User's real tasks, habits, and study targets)
    const contextPrompt = await this.buildUserContextPrompt(userId);

    // 3. Load past messages for conversational history & follow-ups
    const pastMessages = await this.loadConversationHistory(conversationId);

    // 4. Build prompt list for Ollama
    const messagesForOllama: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      {
        role: 'system',
        content: contextPrompt,
      },
    ];

    // Append up to last 12 messages for continuity
    const recent = pastMessages.slice(-12);
    for (const m of recent) {
      messagesForOllama.push({
        role: m.role.toLowerCase() as 'user' | 'assistant',
        content: m.content,
      });
    }

    // 5. Send to Ollama
    const aiResponse = await this.ollamaService.chat(messagesForOllama, dto.model);

    // 6. Persist Assistant Reply in Database
    const assistantMsg = await this.saveMessage(
      conversationId,
      'ASSISTANT',
      aiResponse.reply,
      {
        proposedTasks: aiResponse.proposedTasks,
        modelUsed: aiResponse.modelUsed,
        durationMs: aiResponse.totalDurationMs,
      },
    );

    // 7. Touch conversation updatedAt
    await this.touchConversation(conversationId);

    return {
      conversationId,
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      reply: aiResponse.reply,
      proposedTasks: aiResponse.proposedTasks,
      modelUsed: aiResponse.modelUsed,
      durationMs: aiResponse.totalDurationMs,
    };
  }

  // ===========================================================================
  // HELPER: BUILD SECURE USER CONTEXT (TASKS, HABITS, STUDY)
  // ===========================================================================
  private async buildUserContextPrompt(userId: string): Promise<string> {
    let userName = 'Pilot';
    let tasksSummary = 'No active tasks logged.';
    let habitsSummary = 'No active habits logged.';
    let studySummary = 'No study goals logged.';

    if (this.prisma.isConnected) {
      try {
        const [user, tasks, habits, studyPlans] = await Promise.all([
          this.prisma.user.findUnique({
            where: { id: userId },
            select: { fullName: true },
          }),
          this.prisma.task.findMany({
            where: { userId, status: { in: ['TODO', 'IN_PROGRESS'] } },
            orderBy: [{ priority: 'desc' }, { dueDate: 'asc' }],
            take: 10,
          }),
          this.prisma.habit.findMany({
            where: { userId, isArchived: false },
            take: 5,
          }),
          this.prisma.studyPlan.findMany({
            where: { userId },
            take: 2,
            include: { subject: true },
          }),
        ]);

        if (user?.fullName) userName = user.fullName;

        if (tasks.length > 0) {
          tasksSummary = tasks
            .map(
              (t, idx) =>
                `${idx + 1}. [${t.priority}] "${t.title}" (Category: ${t.taskCategory || 'WORK'}, Due: ${t.dueDate ? t.dueDate.toISOString().split('T')[0] : 'None'})`,
            )
            .join('\n');
        }

        if (habits.length > 0) {
          habitsSummary = habits
            .map((h) => `• ${h.title} (Current streak: ${h.currentStreak} days)`)
            .join('\n');
        }

        if (studyPlans.length > 0) {
          studySummary = studyPlans
            .map((s) => `• Subject: ${s.subject.name} (Scheduled: ${s.scheduledDate ? s.scheduledDate.toISOString().split('T')[0] : 'Upcoming'})`)
            .join('\n');
        }
      } catch (err: any) {
        this.logger.warn(`Could not load full user context: ${err.message}`);
      }
    }

    const todayDate = new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    return `You are LifePilot AI, an intelligent, supportive, and privacy-first personal life operating system and study assistant running 100% locally on the user's computer via Ollama.
The user is ${userName}.
Today is ${todayDate}.

CURRENT USER DATA CONTEXT:
--- ACTIVE TASKS ---
${tasksSummary}

--- ACTIVE HABITS ---
${habitsSummary}

--- STUDY GOALS & PLANS ---
${studySummary}

YOUR RESPONSIBILITIES:
1. Help the user plan their day, organize priorities, structure study schedules, optimize focus, and build sustainable habits.
2. Answer contextual follow-up questions accurately and warmly.
3. Keep responses structured, concise, and actionable using bullet points and clean formatting.

MANDATORY SAFETY & MUTATION POLICY:
You DO NOT have direct access to alter the database. You CANNOT silently create, delete, or update tasks.
When you want to propose or recommend creating a task for the user, include a structured proposal block at the very end of your response using this EXACT format:
[PROPOSED_TASK: {"title": "Task title", "category": "STUDY|WORK|PERSONAL|HEALTH|FITNESS|FINANCE|OTHER", "priority": "LOW|MEDIUM|HIGH|CRITICAL", "estimatedMinutes": 30}]
The user will be shown an interactive confirmation card to approve and save it to their schedule.`;
  }

  // ===========================================================================
  // HELPER: PERSIST CHAT MESSAGE
  // ===========================================================================
  private async saveMessage(
    conversationId: string,
    role: 'USER' | 'ASSISTANT' | 'SYSTEM',
    content: string,
    metadata?: any,
  ): Promise<ChatMessageEntity> {
    const now = new Date();

    if (this.prisma.isConnected) {
      try {
        const created = await this.prisma.chatMessage.create({
          data: {
            conversationId,
            role: role as any,
            content,
            metadata: metadata || null,
          },
        });

        const entity: ChatMessageEntity = {
          id: created.id,
          conversationId: created.conversationId,
          role: created.role as any,
          content: created.content,
          metadata: created.metadata,
          createdAt: created.createdAt.toISOString(),
        };

        const existing = this.memoryMessages.get(conversationId) || [];
        existing.push(entity);
        this.memoryMessages.set(conversationId, existing);
        return entity;
      } catch (err: any) {
        this.logger.warn(`Prisma saveMessage error: ${err.message}. Using memory fallback.`);
      }
    }

    const id = crypto.randomUUID();
    const entity: ChatMessageEntity = {
      id,
      conversationId,
      role,
      content,
      metadata,
      createdAt: now.toISOString(),
    };

    const existing = this.memoryMessages.get(conversationId) || [];
    existing.push(entity);
    this.memoryMessages.set(conversationId, existing);
    return entity;
  }

  // ===========================================================================
  // HELPER: LOAD CONVERSATION HISTORY
  // ===========================================================================
  private async loadConversationHistory(conversationId: string): Promise<ChatMessageEntity[]> {
    if (this.prisma.isConnected) {
      try {
        const msgs = await this.prisma.chatMessage.findMany({
          where: { conversationId },
          orderBy: { createdAt: 'asc' },
        });

        return msgs.map((m) => ({
          id: m.id,
          conversationId: m.conversationId,
          role: m.role as any,
          content: m.content,
          metadata: m.metadata,
          createdAt: m.createdAt.toISOString(),
        }));
      } catch (err: any) {
        this.logger.warn(`Prisma loadConversationHistory error: ${err.message}`);
      }
    }

    return this.memoryMessages.get(conversationId) || [];
  }

  // ===========================================================================
  // HELPER: TOUCH CONVERSATION
  // ===========================================================================
  private async touchConversation(conversationId: string): Promise<void> {
    if (this.prisma.isConnected) {
      try {
        await this.prisma.aIConversation.update({
          where: { id: conversationId },
          data: { updatedAt: new Date() },
        });
      } catch {}
    }

    const c = this.memoryConversations.get(conversationId);
    if (c) {
      c.updatedAt = new Date().toISOString();
    }
  }
}
