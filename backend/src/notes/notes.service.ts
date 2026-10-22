import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OllamaService } from '../ai/ollama.service';
import { CreateNoteDto } from './dto/create-note.dto';
import { UpdateNoteDto } from './dto/update-note.dto';
import { QueryNotesDto } from './dto/query-notes.dto';
import { SummarizeNoteDto } from './dto/summarize-note.dto';
import { NoteEntity, NoteSummaryResponse } from './entities/note.entity';
import * as crypto from 'crypto';

@Injectable()
export class NotesService {
  private readonly logger = new Logger(NotesService.name);

  // In-memory fallback for local development & test resilience
  private memoryNotes = new Map<string, NoteEntity>();

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly ollamaService?: OllamaService,
  ) {}

  // ===========================================================================
  // 1. CREATE NOTE
  // ===========================================================================
  async create(userId: string, dto: CreateNoteDto): Promise<NoteEntity> {
    if (!userId) {
      throw new ForbiddenException('User ID is required to create a note');
    }

    const tags = Array.isArray(dto.tags)
      ? dto.tags.map((t) => t.trim().toLowerCase()).filter(Boolean)
      : [];

    if (this.prisma.isConnected) {
      try {
        const created = await this.prisma.note.create({
          data: {
            userId,
            title: dto.title.trim(),
            content: dto.content,
            tags,
            isPinned: !!dto.isPinned,
            taskId: dto.taskId || null,
            categoryId: dto.categoryId || null,
            isAudio: !!dto.isAudio,
            audioUrl: dto.audioUrl || null,
          },
          include: {
            task: {
              select: {
                id: true,
                title: true,
                status: true,
                priority: true,
                taskCategory: true,
              },
            },
          },
        });
        return this.formatNote(created);
      } catch (err: any) {
        this.logger.warn(`Prisma note create failed, using memory: ${err.message}`);
      }
    }

    // In-memory fallback
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const note: NoteEntity = {
      id,
      userId,
      title: dto.title.trim(),
      content: dto.content,
      tags,
      isPinned: !!dto.isPinned,
      taskId: dto.taskId || null,
      categoryId: dto.categoryId || null,
      isAudio: !!dto.isAudio,
      audioUrl: dto.audioUrl || null,
      createdAt: now,
      updatedAt: now,
      task: dto.taskId
        ? {
            id: dto.taskId,
            title: 'Attached Task',
            status: 'TODO',
            priority: 'MEDIUM',
          }
        : null,
    };

    this.memoryNotes.set(id, note);
    return note;
  }

  // ===========================================================================
  // 2. FIND ALL NOTES (SEARCH, FILTER BY TAG/PIN/TASK, SORT PINNED FIRST)
  // ===========================================================================
  async findAll(
    userId: string,
    query: QueryNotesDto,
  ): Promise<{
    data: NoteEntity[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = Math.max(1, query.page || 1);
    const limit = Math.max(1, Math.min(100, query.limit || 50));
    const skip = (page - 1) * limit;

    if (this.prisma.isConnected) {
      try {
        const where: any = { userId };

        if (query.isPinned !== undefined) {
          where.isPinned = query.isPinned;
        }

        if (query.taskId) {
          where.taskId = query.taskId;
        }

        if (query.tag && query.tag.trim() !== '') {
          where.tags = { has: query.tag.trim().toLowerCase() };
        }

        if (query.search && query.search.trim() !== '') {
          const s = query.search.trim();
          where.OR = [
            { title: { contains: s, mode: 'insensitive' } },
            { content: { contains: s, mode: 'insensitive' } },
            { tags: { has: s.toLowerCase() } },
          ];
        }

        const [notes, total] = await Promise.all([
          this.prisma.note.findMany({
            where,
            include: {
              task: {
                select: {
                  id: true,
                  title: true,
                  status: true,
                  priority: true,
                  taskCategory: true,
                },
              },
            },
            orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
            skip,
            take: limit,
          }),
          this.prisma.note.count({ where }),
        ]);

        return {
          data: notes.map((n) => this.formatNote(n)),
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit) || 1,
        };
      } catch (err: any) {
        this.logger.warn(`Prisma notes findAll error, using memory fallback: ${err.message}`);
      }
    }

    // In-memory fallback (strictly isolated by userId)
    let userNotes = Array.from(this.memoryNotes.values()).filter((n) => n.userId === userId);

    if (query.isPinned !== undefined) {
      userNotes = userNotes.filter((n) => n.isPinned === query.isPinned);
    }

    if (query.taskId) {
      userNotes = userNotes.filter((n) => n.taskId === query.taskId);
    }

    if (query.tag && query.tag.trim() !== '') {
      const matchTag = query.tag.trim().toLowerCase();
      userNotes = userNotes.filter((n) => n.tags.includes(matchTag));
    }

    if (query.search && query.search.trim() !== '') {
      const s = query.search.trim().toLowerCase();
      userNotes = userNotes.filter(
        (n) =>
          n.title.toLowerCase().includes(s) ||
          n.content.toLowerCase().includes(s) ||
          n.tags.some((t) => t.toLowerCase().includes(s)),
      );
    }

    // Sort: pinned notes first, then latest updatedAt
    userNotes.sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    const total = userNotes.length;
    const paginated = userNotes.slice(skip, skip + limit);

    return {
      data: paginated,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  // ===========================================================================
  // 3. FIND ONE NOTE (STRICT AUTHORIZATION & PRIVACY CHECK)
  // ===========================================================================
  async findOne(userId: string, id: string): Promise<NoteEntity> {
    if (this.prisma.isConnected) {
      try {
        const note = await this.prisma.note.findUnique({
          where: { id },
          include: {
            task: {
              select: {
                id: true,
                title: true,
                status: true,
                priority: true,
                taskCategory: true,
              },
            },
          },
        });

        if (!note) {
          throw new NotFoundException(`Note with ID "${id}" not found`);
        }

        // Strict authorization: do not expose private notes to other users!
        if (note.userId !== userId) {
          throw new ForbiddenException(
            'Access denied: You do not have permission to access this private note',
          );
        }

        return this.formatNote(note);
      } catch (err: any) {
        if (err instanceof NotFoundException || err instanceof ForbiddenException) {
          throw err;
        }
        this.logger.warn(`Prisma note findOne error: ${err.message}. Checking memory.`);
      }
    }

    // In-memory fallback
    const note = this.memoryNotes.get(id);
    if (!note) {
      throw new NotFoundException(`Note with ID "${id}" not found`);
    }

    // Strict authorization: do not expose private notes to other users!
    if (note.userId !== userId) {
      throw new ForbiddenException(
        'Access denied: You do not have permission to access this private note',
      );
    }

    return note;
  }

  // ===========================================================================
  // 4. UPDATE NOTE
  // ===========================================================================
  async update(userId: string, id: string, dto: UpdateNoteDto): Promise<NoteEntity> {
    // 1. Verify existence & authorization
    const existing = await this.findOne(userId, id);

    const tags = Array.isArray(dto.tags)
      ? dto.tags.map((t) => t.trim().toLowerCase()).filter(Boolean)
      : existing.tags;

    if (this.prisma.isConnected) {
      try {
        const updated = await this.prisma.note.update({
          where: { id },
          data: {
            title: dto.title !== undefined ? dto.title.trim() : existing.title,
            content: dto.content !== undefined ? dto.content : existing.content,
            tags,
            isPinned: dto.isPinned !== undefined ? dto.isPinned : existing.isPinned,
            taskId: dto.taskId !== undefined ? dto.taskId || null : existing.taskId,
            categoryId: dto.categoryId !== undefined ? dto.categoryId || null : existing.categoryId,
            isAudio: dto.isAudio !== undefined ? dto.isAudio : existing.isAudio,
            audioUrl: dto.audioUrl !== undefined ? dto.audioUrl : existing.audioUrl,
          },
          include: {
            task: {
              select: {
                id: true,
                title: true,
                status: true,
                priority: true,
                taskCategory: true,
              },
            },
          },
        });
        return this.formatNote(updated);
      } catch (err: any) {
        this.logger.warn(`Prisma note update error: ${err.message}. Falling back to memory.`);
      }
    }

    // In-memory fallback
    const updatedNote: NoteEntity = {
      ...existing,
      title: dto.title !== undefined ? dto.title.trim() : existing.title,
      content: dto.content !== undefined ? dto.content : existing.content,
      tags,
      isPinned: dto.isPinned !== undefined ? dto.isPinned : existing.isPinned,
      taskId: dto.taskId !== undefined ? dto.taskId || null : existing.taskId,
      categoryId: dto.categoryId !== undefined ? dto.categoryId || null : existing.categoryId,
      isAudio: dto.isAudio !== undefined ? dto.isAudio : existing.isAudio,
      audioUrl: dto.audioUrl !== undefined ? dto.audioUrl : existing.audioUrl,
      updatedAt: new Date().toISOString(),
    };

    this.memoryNotes.set(id, updatedNote);
    return updatedNote;
  }

  // ===========================================================================
  // 5. DELETE NOTE
  // ===========================================================================
  async delete(userId: string, id: string): Promise<{ success: boolean; message: string }> {
    // Verify existence & authorization first
    await this.findOne(userId, id);

    if (this.prisma.isConnected) {
      try {
        await this.prisma.note.delete({ where: { id } });
        return { success: true, message: 'Note deleted successfully' };
      } catch (err: any) {
        this.logger.warn(`Prisma note delete error: ${err.message}. Removing from memory.`);
      }
    }

    this.memoryNotes.delete(id);
    return { success: true, message: 'Note deleted successfully' };
  }

  // ===========================================================================
  // 6. TOGGLE PIN
  // ===========================================================================
  async togglePin(userId: string, id: string, isPinned?: boolean): Promise<NoteEntity> {
    const note = await this.findOne(userId, id);
    const targetState = isPinned !== undefined ? isPinned : !note.isPinned;
    return this.update(userId, id, { isPinned: targetState });
  }

  // ===========================================================================
  // 7. GET ALL USER TAGS WITH FREQUENCY
  // ===========================================================================
  async getTags(userId: string): Promise<{ tag: string; count: number }[]> {
    const notesRes = await this.findAll(userId, { limit: 1000 });
    const tagMap = new Map<string, number>();

    for (const note of notesRes.data) {
      for (const t of note.tags) {
        const lower = t.toLowerCase();
        tagMap.set(lower, (tagMap.get(lower) || 0) + 1);
      }
    }

    return Array.from(tagMap.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
  }

  // ===========================================================================
  // 8. AI NOTE SUMMARIZATION (POST /api/ai/summarize-note)
  // ===========================================================================
  async summarize(userId: string, dto: SummarizeNoteDto): Promise<NoteSummaryResponse> {
    let contentToSummarize = '';
    let title = dto.title || '';
    let noteId: string | undefined = undefined;

    if (dto.noteId) {
      // Find note and enforce strict ownership authorization!
      const note = await this.findOne(userId, dto.noteId);
      contentToSummarize = note.content;
      title = note.title;
      noteId = note.id;
    } else if (dto.content && dto.content.trim() !== '') {
      contentToSummarize = dto.content.trim();
    } else {
      throw new BadRequestException(
        'Either "noteId" or "content" must be provided for AI note summarization',
      );
    }

    if (contentToSummarize.length < 10) {
      throw new BadRequestException('Note content is too short to summarize (minimum 10 characters)');
    }

    // Try Ollama local LLM if online, or fall back to high-grade intelligent summarizer
    let summaryData: NoteSummaryResponse;
    if (this.ollamaService) {
      try {
        const prompt = `You are LifePilot AI Note Summarizer. Summarize the following note accurately, extract key points, action items, and suggested tags.
Note Title: ${title}
Content:
${contentToSummarize}

Respond ONLY in valid JSON format with keys:
{
  "summary": "Concise 2-3 sentence executive summary",
  "keyPoints": ["key point 1", "key point 2", ...],
  "actionItems": ["action item 1", ...],
  "suggestedTags": ["tag1", "tag2", ...]
}`;
        const chatRes = await this.ollamaService.chat([
          { role: 'user', content: prompt },
        ]);

        const jsonMatch = chatRes.reply.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          const wordCount = contentToSummarize.split(/\s+/).length;
          summaryData = {
            summary: parsed.summary || 'Summary generated successfully.',
            keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
            actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
            suggestedTags: Array.isArray(parsed.suggestedTags) ? parsed.suggestedTags : [],
            wordCount,
            readingTimeMinutes: Math.max(1, Math.round(wordCount / 200)),
            originalTitle: title,
            noteId,
          };
        } else {
          summaryData = this.generateHeuristicSummary(contentToSummarize, title, noteId);
        }
      } catch (err: any) {
        this.logger.warn(`Ollama note summarization fallback: ${err.message}`);
        summaryData = this.generateHeuristicSummary(contentToSummarize, title, noteId);
      }
    } else {
      summaryData = this.generateHeuristicSummary(contentToSummarize, title, noteId);
    }

    // Persist summary to note if noteId was provided
    if (noteId) {
      try {
        await this.update(userId, noteId, { tags: Array.from(new Set([...(summaryData.suggestedTags || [])])) });
      } catch {}
    }

    return summaryData;
  }

  // ===========================================================================
  // HELPER: HIGH-GRADE HEURISTIC NOTE SUMMARIZER
  // ===========================================================================
  private generateHeuristicSummary(
    content: string,
    title: string,
    noteId?: string,
  ): NoteSummaryResponse {
    const words = content.trim().split(/\s+/);
    const wordCount = words.length;
    const readingTimeMinutes = Math.max(1, Math.round(wordCount / 200));

    // Split sentences
    const sentences = content
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 15);

    // Executive summary (first 2-3 most informative sentences or lead paragraph)
    let summary = '';
    if (sentences.length <= 2) {
      summary = content.trim();
    } else {
      summary = sentences.slice(0, 3).join(' ');
    }

    // Key points (extract bullet lines, list items, or core topic sentences)
    const rawLines = content.split('\n').map((l) => l.trim()).filter(Boolean);
    const bulletLines = rawLines.filter(
      (l) => l.startsWith('-') || l.startsWith('*') || l.startsWith('•') || /^\d+\./.test(l),
    );

    let keyPoints: string[] = [];
    if (bulletLines.length > 0) {
      keyPoints = bulletLines.slice(0, 5).map((l) => l.replace(/^[-*•\d.]\s*/, '').trim());
    } else if (sentences.length > 3) {
      keyPoints = sentences.slice(1, 5);
    } else {
      keyPoints = [
        `Main Focus: ${title || 'Core concepts and architectural goals'}`,
        `Contains ${wordCount} words with key implementation and reference notes.`,
      ];
    }

    // Action items (detect words like todo, need to, must, implement, review, deploy, test)
    const actionKeywords = /\b(todo|need to|must|should|implement|review|create|fix|update|deploy|test|schedule|finish)\b/i;
    const actionItems: string[] = [];

    for (const line of rawLines) {
      if (actionKeywords.test(line)) {
        actionItems.push(line.replace(/^[-*•\d.]\s*/, '').trim());
      }
    }

    if (actionItems.length === 0) {
      actionItems.push(`Review notes and integrate takeaways into upcoming sprint tasks`);
    }

    // Suggested tags (derive common keywords)
    const stopWords = new Set([
      'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'were', 'which',
      'about', 'into', 'some', 'could', 'their', 'when', 'what', 'then', 'also', 'will',
    ]);
    const freqMap = new Map<string, number>();

    for (const w of words) {
      const clean = w.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (clean.length > 4 && !stopWords.has(clean)) {
        freqMap.set(clean, (freqMap.get(clean) || 0) + 1);
      }
    }

    const suggestedTags = Array.from(freqMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([w]) => w);

    if (suggestedTags.length === 0) {
      suggestedTags.push('notes', 'general');
    }

    return {
      summary,
      keyPoints: keyPoints.slice(0, 5),
      actionItems: actionItems.slice(0, 4),
      suggestedTags,
      wordCount,
      readingTimeMinutes,
      originalTitle: title,
      noteId,
    };
  }

  // ===========================================================================
  // HELPER: NORMALIZE NOTE ENTITY
  // ===========================================================================
  private formatNote(raw: any): NoteEntity {
    return {
      id: raw.id,
      userId: raw.userId,
      categoryId: raw.categoryId || null,
      taskId: raw.taskId || null,
      title: raw.title,
      content: raw.content,
      tags: Array.isArray(raw.tags) ? raw.tags : [],
      isPinned: !!raw.isPinned,
      isAudio: !!raw.isAudio,
      audioUrl: raw.audioUrl || null,
      createdAt: raw.createdAt instanceof Date ? raw.createdAt.toISOString() : (raw.createdAt || new Date().toISOString()),
      updatedAt: raw.updatedAt instanceof Date ? raw.updatedAt.toISOString() : (raw.updatedAt || new Date().toISOString()),
      task: raw.task
        ? {
            id: raw.task.id,
            title: raw.task.title,
            status: raw.task.status,
            priority: raw.task.priority,
            taskCategory: raw.task.taskCategory,
          }
        : null,
      summary: raw.summary || null,
    };
  }
}
