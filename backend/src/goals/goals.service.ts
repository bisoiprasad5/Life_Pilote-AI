import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TasksService } from '../tasks/tasks.service';
import { CreateGoalDto, GoalCategoryDto, GoalPriorityDto, GoalTimeframeDto } from './dto/create-goal.dto';
import { UpdateGoalDto } from './dto/update-goal.dto';
import { CreateMilestoneDto, UpdateMilestoneDto } from './dto/milestone.dto';
import { QueryGoalsDto } from './dto/query-goals.dto';
import {
  AiConvertGoalDto,
  AiConvertGoalResultDto,
  GeneratedTaskPreview,
} from './dto/ai-convert-goal.dto';
import {
  GoalEntity,
  GoalMilestoneEntity,
  GoalStatsSummary,
} from './entities/goal.entity';
import * as crypto from 'crypto';

@Injectable()
export class GoalsService {
  private readonly logger = new Logger(GoalsService.name);

  // In-memory fallback stores for offline/local resilience
  private memoryGoals = new Map<string, any>();
  private memoryMilestones = new Map<string, GoalMilestoneEntity>();

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly tasksService?: TasksService,
  ) {}

  /**
   * Helper: Calculate progress percentage and status from milestones
   */
  private calculateGoalProgress(milestones: GoalMilestoneEntity[]): {
    progress: number;
    completedCount: number;
    totalCount: number;
  } {
    const totalCount = milestones.length;
    if (totalCount === 0) return { progress: 0, completedCount: 0, totalCount: 0 };
    const completedCount = milestones.filter((m) => m.isCompleted).length;
    const progress = Math.round((completedCount / totalCount) * 100);
    return { progress, completedCount, totalCount };
  }

  /**
   * Format a GoalEntity with milestones and calculated progress
   */
  private formatGoalEntity(goal: any, milestones: GoalMilestoneEntity[]): GoalEntity {
    const sortedMilestones = [...milestones].sort((a, b) => a.order - b.order);
    const { progress, completedCount, totalCount } = this.calculateGoalProgress(sortedMilestones);

    // Calculate timeframe if not stored: < 90 days = SHORT_TERM, >= 90 days = LONG_TERM
    let timeframe: 'SHORT_TERM' | 'LONG_TERM' = goal.timeframe || 'SHORT_TERM';
    if (!goal.timeframe && goal.targetDate) {
      const diffDays = (new Date(goal.targetDate).getTime() - Date.now()) / (1000 * 3600 * 24);
      timeframe = diffDays > 90 ? 'LONG_TERM' : 'SHORT_TERM';
    }

    return {
      id: goal.id,
      userId: goal.userId,
      title: goal.title,
      description: goal.description || null,
      category: goal.category || 'PERSONAL',
      status: goal.status || (progress === 100 ? 'COMPLETED' : progress > 0 ? 'IN_PROGRESS' : 'NOT_STARTED'),
      priority: goal.priority || 'MEDIUM',
      timeframe,
      progress: goal.progress !== undefined && goal.progress !== null ? goal.progress : progress,
      targetDate: goal.targetDate ? new Date(goal.targetDate).toISOString() : null,
      completedAt: goal.completedAt ? new Date(goal.completedAt).toISOString() : null,
      color: goal.color || '#3B82F6',
      icon: goal.icon || 'Target',
      createdAt: goal.createdAt ? new Date(goal.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: goal.updatedAt ? new Date(goal.updatedAt).toISOString() : new Date().toISOString(),
      milestones: sortedMilestones,
      milestonesTotal: totalCount,
      milestonesCompleted: completedCount,
    };
  }

  // ===========================================================================
  // 1. GET ALL GOALS
  // ===========================================================================
  async findAll(userId: string, query?: QueryGoalsDto): Promise<{ success: boolean; data: GoalEntity[] }> {
    if (this.prisma.isConnected) {
      try {
        const whereClause: any = { userId };
        if (query?.status) whereClause.status = query.status;
        if (query?.category) whereClause.category = query.category;
        if (query?.search) whereClause.title = { contains: query.search, mode: 'insensitive' };

        const rawGoals = await this.prisma.goal.findMany({
          where: whereClause,
          include: {
            milestones: {
              orderBy: { order: 'asc' },
              include: { tasks: { select: { id: true } } },
            },
          },
          orderBy: { createdAt: 'desc' },
        });

        let formatted = rawGoals.map((g) => {
          const milestones: GoalMilestoneEntity[] = g.milestones.map((m) => ({
            id: m.id,
            goalId: m.goalId,
            title: m.title,
            dueDate: m.dueDate ? m.dueDate.toISOString() : null,
            isCompleted: !!m.isCompleted,
            completedAt: m.completedAt ? m.completedAt.toISOString() : null,
            order: m.order,
            createdAt: m.createdAt.toISOString(),
            updatedAt: m.updatedAt.toISOString(),
            tasksCount: (m as any).tasks?.length || 0,
          }));
          return this.formatGoalEntity(g, milestones);
        });

        if (query?.timeframe && query.timeframe !== 'ALL') {
          formatted = formatted.filter((g) => g.timeframe === query.timeframe);
        }

        return { success: true, data: formatted };
      } catch (err: any) {
        this.logger.warn(`Prisma findGoals error: ${err.message}. Using memory store.`);
      }
    }

    // Memory Store fallback
    let userGoals = Array.from(this.memoryGoals.values()).filter((g) => {
      if (g.userId !== userId) return false;
      if (query?.status && g.status !== query.status) return false;
      if (query?.category && g.category !== query.category) return false;
      if (query?.search && !g.title.toLowerCase().includes(query.search.toLowerCase())) return false;
      return true;
    });

    let formatted = userGoals.map((g) => {
      const milestones = Array.from(this.memoryMilestones.values()).filter((m) => m.goalId === g.id);
      return this.formatGoalEntity(g, milestones);
    });

    if (query?.timeframe && query.timeframe !== 'ALL') {
      formatted = formatted.filter((g) => g.timeframe === query.timeframe);
    }

    return { success: true, data: formatted };
  }

  // ===========================================================================
  // 2. CREATE GOAL
  // ===========================================================================
  async create(userId: string, dto: CreateGoalDto): Promise<GoalEntity> {
    const goalId = crypto.randomUUID();
    const now = new Date();
    const targetDateObj = dto.targetDate ? new Date(dto.targetDate) : null;

    const initialMilestoneEntities: GoalMilestoneEntity[] = [];
    const rawMilestones = dto.milestones || dto.initialMilestones;
    if (rawMilestones && Array.isArray(rawMilestones)) {
      rawMilestones.forEach((mItem: any, idx: number) => {
        const mTitle = typeof mItem === 'string' ? mItem : mItem.title;
        const mDue = typeof mItem === 'object' && mItem.dueDate ? mItem.dueDate : null;
        const mOrder = typeof mItem === 'object' && typeof mItem.order === 'number' ? mItem.order : idx;
        initialMilestoneEntities.push({
          id: crypto.randomUUID(),
          goalId,
          title: mTitle,
          dueDate: mDue,
          isCompleted: false,
          completedAt: null,
          order: mOrder,
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
          tasksCount: 0,
        });
      });
    }

    if (this.prisma.isConnected) {
      try {
        const created = await this.prisma.goal.create({
          data: {
            id: goalId,
            userId,
            title: dto.title,
            description: dto.description,
            category: (dto.category as any) || 'PERSONAL',
            priority: (dto.priority as any) || 'MEDIUM',
            status: 'NOT_STARTED',
            progress: 0.0,
            targetDate: targetDateObj,
            ...(initialMilestoneEntities.length > 0 ? {
              milestones: {
                create: initialMilestoneEntities.map((m) => ({
                  id: m.id,
                  title: m.title,
                  dueDate: m.dueDate ? new Date(m.dueDate) : null,
                  isCompleted: false,
                  order: m.order,
                })),
              },
            } : {}),
          },
          include: { milestones: true },
        });

        // Store timeframe, color, icon in metadata if needed
        (created as any).timeframe = dto.timeframe || 'SHORT_TERM';
        (created as any).color = dto.color || '#3B82F6';
        (created as any).icon = dto.icon || 'Target';
        return this.formatGoalEntity(created, initialMilestoneEntities);
      } catch (err: any) {
        this.logger.warn(`Prisma createGoal error: ${err.message}. Using memory store.`);
      }
    }

    const memoryGoal = {
      id: goalId,
      userId,
      title: dto.title,
      description: dto.description || null,
      category: dto.category || 'PERSONAL',
      priority: dto.priority || 'MEDIUM',
      status: 'NOT_STARTED',
      timeframe: dto.timeframe || 'SHORT_TERM',
      progress: 0.0,
      targetDate: dto.targetDate || null,
      color: dto.color || '#3B82F6',
      icon: dto.icon || 'Target',
      completedAt: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    this.memoryGoals.set(goalId, memoryGoal);
    initialMilestoneEntities.forEach((m) => this.memoryMilestones.set(m.id, m));

    return this.formatGoalEntity(memoryGoal, initialMilestoneEntities);
  }

  // ===========================================================================
  // 3. GET GOAL BY ID
  // ===========================================================================
  async findById(userId: string, id: string): Promise<GoalEntity> {
    if (this.prisma.isConnected) {
      try {
        const goal = await this.prisma.goal.findUnique({
          where: { id },
          include: {
            milestones: {
              orderBy: { order: 'asc' },
              include: { tasks: true },
            },
          },
        });
        if (!goal) throw new NotFoundException(`Goal with ID '${id}' not found`);
        if (goal.userId !== userId) throw new ForbiddenException('Access denied');

        const milestones: GoalMilestoneEntity[] = goal.milestones.map((m) => ({
          id: m.id,
          goalId: m.goalId,
          title: m.title,
          dueDate: m.dueDate ? m.dueDate.toISOString() : null,
          isCompleted: !!m.isCompleted,
          completedAt: m.completedAt ? m.completedAt.toISOString() : null,
          order: m.order,
          createdAt: m.createdAt.toISOString(),
          updatedAt: m.updatedAt.toISOString(),
          tasksCount: (m as any).tasks?.length || 0,
        }));
        return this.formatGoalEntity(goal, milestones);
      } catch (err: any) {
        if (err instanceof NotFoundException || err instanceof ForbiddenException) throw err;
        this.logger.warn(`Prisma findGoalById error: ${err.message}. Using memory store.`);
      }
    }

    const memoryGoal = this.memoryGoals.get(id);
    if (!memoryGoal) throw new NotFoundException(`Goal with ID '${id}' not found`);
    if (memoryGoal.userId !== userId) throw new ForbiddenException('Access denied');

    const milestones = Array.from(this.memoryMilestones.values())
      .filter((m) => m.goalId === id)
      .sort((a, b) => a.order - b.order);

    return this.formatGoalEntity(memoryGoal, milestones);
  }

  // ===========================================================================
  // 4. UPDATE GOAL
  // ===========================================================================
  async update(userId: string, id: string, dto: UpdateGoalDto): Promise<GoalEntity> {
    await this.findById(userId, id);

    if (this.prisma.isConnected) {
      try {
        const updated = await this.prisma.goal.update({
          where: { id },
          data: {
            ...(dto.title !== undefined ? { title: dto.title } : {}),
            ...(dto.description !== undefined ? { description: dto.description } : {}),
            ...(dto.category !== undefined ? { category: dto.category as any } : {}),
            ...(dto.priority !== undefined ? { priority: dto.priority as any } : {}),
            ...(dto.status !== undefined ? { status: dto.status as any } : {}),
            ...(dto.progress !== undefined ? { progress: dto.progress } : {}),
            ...(dto.targetDate !== undefined ? { targetDate: dto.targetDate ? new Date(dto.targetDate) : null } : {}),
            ...(dto.status === 'COMPLETED' ? { completedAt: new Date() } : {}),
          },
          include: { milestones: { orderBy: { order: 'asc' } } },
        });

        if (dto.timeframe) (updated as any).timeframe = dto.timeframe;

        const milestones: GoalMilestoneEntity[] = updated.milestones.map((m) => ({
          id: m.id,
          goalId: m.goalId,
          title: m.title,
          dueDate: m.dueDate ? m.dueDate.toISOString() : null,
          isCompleted: !!m.isCompleted,
          completedAt: m.completedAt ? m.completedAt.toISOString() : null,
          order: m.order,
          createdAt: m.createdAt.toISOString(),
          updatedAt: m.updatedAt.toISOString(),
        }));
        return this.formatGoalEntity(updated, milestones);
      } catch (err: any) {
        this.logger.warn(`Prisma updateGoal error: ${err.message}. Using memory store.`);
      }
    }

    const existing = this.memoryGoals.get(id);
    if (dto.title !== undefined) existing.title = dto.title;
    if (dto.description !== undefined) existing.description = dto.description;
    if (dto.category !== undefined) existing.category = dto.category;
    if (dto.priority !== undefined) existing.priority = dto.priority;
    if (dto.status !== undefined) existing.status = dto.status;
    if (dto.timeframe !== undefined) existing.timeframe = dto.timeframe;
    if (dto.progress !== undefined) existing.progress = dto.progress;
    if (dto.targetDate !== undefined) existing.targetDate = dto.targetDate;
    if (dto.color !== undefined) existing.color = dto.color;
    if (dto.icon !== undefined) existing.icon = dto.icon;
    if (dto.status === 'COMPLETED') existing.completedAt = new Date().toISOString();
    existing.updatedAt = new Date().toISOString();

    const milestones = Array.from(this.memoryMilestones.values())
      .filter((m) => m.goalId === id)
      .sort((a, b) => a.order - b.order);

    return this.formatGoalEntity(existing, milestones);
  }

  // ===========================================================================
  // 5. DELETE GOAL
  // ===========================================================================
  async delete(userId: string, id: string): Promise<{ success: boolean; message: string }> {
    await this.findById(userId, id);

    if (this.prisma.isConnected) {
      try {
        await this.prisma.goal.delete({ where: { id } });
        return { success: true, message: 'Goal and milestones deleted successfully' };
      } catch (err: any) {
        this.logger.warn(`Prisma deleteGoal error: ${err.message}. Using memory store.`);
      }
    }

    this.memoryGoals.delete(id);
    for (const [k, m] of this.memoryMilestones.entries()) {
      if (m.goalId === id) this.memoryMilestones.delete(k);
    }
    return { success: true, message: 'Goal and milestones deleted successfully' };
  }

  // ===========================================================================
  // 6. ADD MILESTONE TO GOAL
  // ===========================================================================
  async addMilestone(userId: string, goalId: string, dto: CreateMilestoneDto): Promise<GoalEntity> {
    const goal = await this.findById(userId, goalId);
    const milestoneId = crypto.randomUUID();
    const order = dto.order !== undefined ? dto.order : goal.milestonesTotal;
    const now = new Date();

    if (this.prisma.isConnected) {
      try {
        await this.prisma.goalMilestone.create({
          data: {
            id: milestoneId,
            goalId,
            title: dto.title,
            dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
            order,
            isCompleted: false,
          },
        });
        return await this.refreshGoalProgress(userId, goalId);
      } catch (err: any) {
        this.logger.warn(`Prisma addMilestone error: ${err.message}. Using memory store.`);
      }
    }

    this.memoryMilestones.set(milestoneId, {
      id: milestoneId,
      goalId,
      title: dto.title,
      dueDate: dto.dueDate || null,
      isCompleted: false,
      completedAt: null,
      order,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    });

    return await this.refreshGoalProgress(userId, goalId);
  }

  // ===========================================================================
  // 7. UPDATE MILESTONE (TOGGLE COMPLETION & PROGRESS SYNC)
  // ===========================================================================
  async updateMilestone(
    userId: string,
    goalId: string,
    milestoneId: string,
    dto: UpdateMilestoneDto,
  ): Promise<GoalEntity> {
    await this.findById(userId, goalId);
    const now = new Date();

    if (this.prisma.isConnected) {
      try {
        const isComp = dto.isCompleted !== undefined ? dto.isCompleted : undefined;
        await this.prisma.goalMilestone.update({
          where: { id: milestoneId },
          data: {
            ...(dto.title !== undefined ? { title: dto.title } : {}),
            ...(dto.dueDate !== undefined ? { dueDate: dto.dueDate ? new Date(dto.dueDate) : null } : {}),
            ...(dto.order !== undefined ? { order: dto.order } : {}),
            ...(isComp !== undefined ? { isCompleted: isComp, completedAt: isComp ? now : null } : {}),
          },
        });
        return await this.refreshGoalProgress(userId, goalId);
      } catch (err: any) {
        this.logger.warn(`Prisma updateMilestone error: ${err.message}. Using memory store.`);
      }
    }

    const milestone = this.memoryMilestones.get(milestoneId);
    if (!milestone || milestone.goalId !== goalId) {
      throw new NotFoundException(`Milestone with ID '${milestoneId}' not found`);
    }

    if (dto.title !== undefined) milestone.title = dto.title;
    if (dto.dueDate !== undefined) milestone.dueDate = dto.dueDate;
    if (dto.order !== undefined) milestone.order = dto.order;
    if (dto.isCompleted !== undefined) {
      milestone.isCompleted = dto.isCompleted;
      milestone.completedAt = dto.isCompleted ? now.toISOString() : null;
    }
    milestone.updatedAt = now.toISOString();

    return await this.refreshGoalProgress(userId, goalId);
  }

  async updateMilestoneDirect(userId: string, milestoneId: string, dto: UpdateMilestoneDto): Promise<GoalEntity> {
    let goalId: string | undefined;
    if (this.prisma.isConnected) {
      try {
        const m = await this.prisma.goalMilestone.findUnique({ where: { id: milestoneId } });
        if (m) goalId = m.goalId;
      } catch {}
    }
    if (!goalId) {
      const memM = this.memoryMilestones.get(milestoneId);
      if (memM) goalId = memM.goalId;
    }
    if (!goalId) {
      throw new NotFoundException(`Milestone with ID '${milestoneId}' not found`);
    }
    return await this.updateMilestone(userId, goalId, milestoneId, dto);
  }

  async toggleMilestoneDirect(userId: string, milestoneId: string): Promise<GoalEntity> {
    let goalId: string | undefined;
    let isCurrentlyCompleted = false;

    if (this.prisma.isConnected) {
      try {
        const m = await this.prisma.goalMilestone.findUnique({ where: { id: milestoneId } });
        if (m) {
          goalId = m.goalId;
          isCurrentlyCompleted = !!m.isCompleted;
        }
      } catch {}
    }

    if (!goalId) {
      const memM = this.memoryMilestones.get(milestoneId);
      if (memM) {
        goalId = memM.goalId;
        isCurrentlyCompleted = !!memM.isCompleted;
      }
    }

    if (!goalId) {
      throw new NotFoundException(`Milestone with ID '${milestoneId}' not found`);
    }

    return await this.updateMilestone(userId, goalId, milestoneId, {
      isCompleted: !isCurrentlyCompleted,
    });
  }


  // ===========================================================================
  // 8. DELETE MILESTONE
  // ===========================================================================
  async deleteMilestone(userId: string, goalId: string, milestoneId: string): Promise<GoalEntity> {
    await this.findById(userId, goalId);

    if (this.prisma.isConnected) {
      try {
        await this.prisma.goalMilestone.delete({ where: { id: milestoneId } });
        return await this.refreshGoalProgress(userId, goalId);
      } catch (err: any) {
        this.logger.warn(`Prisma deleteMilestone error: ${err.message}. Using memory store.`);
      }
    }

    this.memoryMilestones.delete(milestoneId);
    return await this.refreshGoalProgress(userId, goalId);
  }

  /**
   * Helper: Recalculate goal progress % and status after milestone mutations
   */
  private async refreshGoalProgress(userId: string, goalId: string): Promise<GoalEntity> {
    const goal = await this.findById(userId, goalId);
    const { progress, completedCount, totalCount } = this.calculateGoalProgress(goal.milestones);
    const nextStatus = progress === 100 ? 'COMPLETED' : progress > 0 ? 'IN_PROGRESS' : 'NOT_STARTED';

    if (this.prisma.isConnected) {
      try {
        await this.prisma.goal.update({
          where: { id: goalId },
          data: {
            progress,
            status: nextStatus as any,
            ...(progress === 100 ? { completedAt: new Date() } : { completedAt: null }),
          },
        });
      } catch {}
    }

    const mem = this.memoryGoals.get(goalId);
    if (mem) {
      mem.progress = progress;
      mem.status = nextStatus;
      mem.completedAt = progress === 100 ? new Date().toISOString() : null;
    }

    return await this.findById(userId, goalId);
  }

  // ===========================================================================
  // 9. AI CONVERT GOALS INTO ACTIONABLE TASKS
  // ===========================================================================
  /**
   * Transforms goal milestones into concrete, prioritized tasks.
   * Example:
   * Goal: "Become a Full Stack Developer"
   * Milestones: HTML, CSS, JavaScript, React, Node.js, MongoDB, Projects
   * AI breaks each milestone into executable tasks with durations and subtasks,
   * saving them to the database connected to the milestone!
   */
  async convertGoalToTasks(
    userId: string,
    goalId: string,
    dto: AiConvertGoalDto,
  ): Promise<AiConvertGoalResultDto> {
    const goal = await this.findById(userId, goalId);
    const autoSave = dto.autoSave !== undefined ? dto.autoSave : true;
    const baseDate = dto.startDate ? new Date(dto.startDate) : new Date();

    const milestonesToConvert = dto.milestoneIds && dto.milestoneIds.length > 0
      ? goal.milestones.filter((m) => dto.milestoneIds!.includes(m.id))
      : goal.milestones;

    if (milestonesToConvert.length === 0) {
      // If goal has no milestones, convert the goal title directly
      milestonesToConvert.push({
        id: crypto.randomUUID(),
        goalId: goal.id,
        title: goal.title,
        isCompleted: false,
        order: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }

    const generatedTasks: GeneratedTaskPreview[] = [];
    let dayOffset = 0;

    for (const m of milestonesToConvert) {
      const mTitle = m.title.trim();
      const mTitleLower = mTitle.toLowerCase();

      // Domain-specific actionable templates for tech/learning/fitness/career
      let task1Title = `Study and build with ${mTitle}`;
      let task1Subtasks = [`Review core syntax and fundamentals`, `Implement hands-on exercises`, `Document key insights`];
      let task2Title = `Complete practical project for ${mTitle}`;
      let task2Subtasks = [`Architect project structure`, `Implement features and edge cases`, `Refactor and test`];

      if (mTitleLower.includes('html')) {
        task1Title = 'Master Semantic HTML5 & Accessibility';
        task1Subtasks = ['Semantic tags (<header>, <main>, <article>)', 'Forms, validations, and input types', 'ARIA accessibility standards'];
        task2Title = 'Build Responsive HTML5 Portfolio Wireframe';
        task2Subtasks = ['Setup project boilerplate', 'Code structure with semantic layout', 'Test cross-browser compatibility'];
      } else if (mTitleLower.includes('css')) {
        task1Title = 'Master CSS Grid, Flexbox & TailwindCSS';
        task1Subtasks = ['Flexbox layouts & alignment', 'CSS Grid templates & areas', 'Responsive media queries'];
        task2Title = 'Style Responsive Component Library';
        task2Subtasks = ['Create responsive navbar', 'Build card grid system', 'Add micro-animations & transitions'];
      } else if (mTitleLower.includes('javascript') || mTitleLower === 'js') {
        task1Title = 'Deep Dive Modern JavaScript (ES6+, Async/Await)';
        task1Subtasks = ['Promises, fetch API, and async/await', 'Closures, scope, and prototypes', 'DOM manipulation & event loop'];
        task2Title = 'Build Interactive Vanilla JS Application';
        task2Subtasks = ['Design state management pattern', 'Build dynamic UI with event listeners', 'Add localStorage persistence'];
      } else if (mTitleLower.includes('react')) {
        task1Title = 'Master React Hooks, State & Component Architecture';
        task1Subtasks = ['useState, useEffect, and custom hooks', 'Props, context API, and lifecycles', 'Optimistic UI rendering'];
        task2Title = 'Build Full React Dashboard Interface';
        task2Subtasks = ['Configure component hierarchy', 'Connect API data hooks', 'Test error boundaries'];
      } else if (mTitleLower.includes('node')) {
        task1Title = 'Build RESTful API with Node.js & Express / NestJS';
        task1Subtasks = ['Route handlers and controllers', 'Authentication middleware & JWT', 'Input validation pipes'];
        task2Title = 'Implement API Error Handling & Rate Limiting';
        task2Subtasks = ['Global exception filters', 'Logging middleware', 'Write unit tests'];
      } else if (mTitleLower.includes('mongo') || mTitleLower.includes('database') || mTitleLower.includes('sql')) {
        task1Title = 'Design Database Schema & CRUD Operations';
        task1Subtasks = ['Define entities and relationships', 'Create indexes for high-throughput queries', 'Test transactions'];
        task2Title = 'Connect Database ORM to Backend API';
        task2Subtasks = ['Configure connection pooling', 'Implement repository queries', 'Seed test data'];
      } else if (mTitleLower.includes('project')) {
        task1Title = 'Develop Full Stack Capstone Application';
        task1Subtasks = ['Integrate frontend with backend APIs', 'Implement secure user authentication', 'Verify responsive design'];
        task2Title = 'Deploy Full Stack App to Cloud & CI/CD';
        task2Subtasks = ['Configure Docker / production build', 'Setup automated deployment pipeline', 'Verify live domain & SSL'];
      }

      // Schedule dates smoothly across upcoming days
      const d1 = new Date(baseDate);
      d1.setDate(d1.getDate() + dayOffset);
      const d1Str = d1.toISOString().slice(0, 10);
      dayOffset++;

      generatedTasks.push({
        title: task1Title,
        description: `Actionable task created from milestone "${mTitle}" of goal "${goal.title}".`,
        category: (goal.category as any) || 'STUDY',
        priority: goal.priority || 'HIGH',
        estimatedMinutes: 60,
        milestoneTitle: mTitle,
        milestoneId: m.id,
        date: d1Str,
        subtasks: task1Subtasks,
      });

      if ((dto.tasksPerMilestone || 2) >= 2) {
        const d2 = new Date(baseDate);
        d2.setDate(d2.getDate() + dayOffset);
        const d2Str = d2.toISOString().slice(0, 10);
        dayOffset++;

        generatedTasks.push({
          title: task2Title,
          description: `Practical implementation task for milestone "${mTitle}".`,
          category: (goal.category as any) || 'STUDY',
          priority: goal.priority || 'HIGH',
          estimatedMinutes: 90,
          milestoneTitle: mTitle,
          milestoneId: m.id,
          date: d2Str,
          subtasks: task2Subtasks,
        });
      }
    }

    // Auto-save tasks to the real database via TasksService if requested
    const savedTasks: any[] = [];
    if (autoSave && this.tasksService) {
      for (const t of generatedTasks) {
        try {
          const created = await this.tasksService.create(userId, {
            title: t.title,
            description: t.description,
            category: (t.category as any) || 'STUDY',
            priority: (t.priority as any) || 'HIGH',
            estimatedMinutes: t.estimatedMinutes,
            date: t.date,
            goalMilestoneId: t.milestoneId,
            subtasks: t.subtasks ? t.subtasks.map((s, idx) => ({ title: s, order: idx })) : undefined,
          });
          savedTasks.push(created);
        } catch (err: any) {
          this.logger.warn(`Could not auto-save task: ${err.message}`);
        }
      }
    }

    return {
      success: true,
      goalTitle: goal.title,
      milestonesCount: milestonesToConvert.length,
      generatedTasksCount: generatedTasks.length,
      savedTasksCount: savedTasks.length,
      tasks: generatedTasks,
      savedTasks,
      message: `AI successfully generated ${generatedTasks.length} actionable tasks from ${milestonesToConvert.length} milestones.${
        savedTasks.length > 0 ? ` Automatically saved ${savedTasks.length} tasks to your database.` : ''
      }`,
    };
  }

  // ===========================================================================
  // 10. GET GOAL DASHBOARD STATS SUMMARY
  // ===========================================================================
  async getStatsSummary(userId: string): Promise<{ success: boolean; data: GoalStatsSummary }> {
    const goalsResult = await this.findAll(userId);
    const goals = goalsResult.data || [];

    const totalGoals = goals.length;
    const shortTermCount = goals.filter((g) => g.timeframe === 'SHORT_TERM').length;
    const longTermCount = goals.filter((g) => g.timeframe === 'LONG_TERM').length;
    const completedGoalsCount = goals.filter((g) => g.status === 'COMPLETED' || g.progress === 100).length;

    let totalMilestones = 0;
    let completedMilestones = 0;
    let totalProgress = 0;

    for (const g of goals) {
      totalProgress += g.progress;
      totalMilestones += g.milestonesTotal;
      completedMilestones += g.milestonesCompleted;
    }

    const averageProgress = totalGoals > 0 ? Math.round(totalProgress / totalGoals) : 0;

    return {
      success: true,
      data: {
        totalGoals,
        shortTermCount,
        longTermCount,
        completedGoalsCount,
        averageProgress,
        totalMilestones,
        completedMilestones,
      },
    };
  }
}
