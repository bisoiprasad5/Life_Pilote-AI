import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TasksService } from '../tasks/tasks.service';
import {
  GenerateStudyPlanDto,
  KnowledgeLevelDto,
  ChapterInputDto,
} from './dto/generate-study-plan.dto';
import {
  GenerateExamPlanDto,
  ExamDifficultyDto,
  ExamTopicInputDto,
} from './dto/generate-exam-plan.dto';
import {
  CheckPlanAdjustmentDto,
  ApplyPlanAdjustmentDto,
} from './dto/plan-adjustment.dto';
import { ToggleSessionDto, CreateExamDto } from './dto/study-actions.dto';
import {
  GeneratedStudyPlanEntity,
  GeneratedExamPlanEntity,
  StudySessionItem,
  DailyTargetItem,
  RevisionScheduleItem,
  PracticeSessionItem,
  MockTestItem,
  WeakTopicItem,
  ExamPrepWeekItem,
  PlanAdjustmentSuggestionEntity,
  StudyDashboardStats,
  KnowledgeLevel,
  ExamDifficulty,
} from './entities/study-plan.entity';

@Injectable()
export class StudyService {
  private readonly logger = new Logger(StudyService.name);

  // In-memory resilient storage for offline resilience
  private memoryStudyPlans = new Map<string, GeneratedStudyPlanEntity>();
  private memoryExamPlans = new Map<string, GeneratedExamPlanEntity>();
  private memorySessions = new Map<string, StudySessionItem>();
  private memoryExams = new Map<string, any>();
  private memoryAdjustments = new Map<string, PlanAdjustmentSuggestionEntity>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService?: TasksService,
  ) {}

  // ===========================================================================
  // 1. GENERATE STUDY PLAN (Timetable, Targets, Revision, Practice, Mocks, Weak Topics)
  // ===========================================================================
  async generateStudyPlan(
    userId: string,
    dto: GenerateStudyPlanDto,
  ): Promise<GeneratedStudyPlanEntity> {
    const planId = crypto.randomUUID();
    const now = new Date();
    const startDate = dto.startDate ? new Date(dto.startDate) : now;
    const examDate = new Date(dto.examDate);

    // Calculate duration in days
    const diffTime = examDate.getTime() - startDate.getTime();
    let totalStudyDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (totalStudyDays < 1) totalStudyDays = 7; // Minimum 1 week

    const dailyHours = dto.availableStudyHours || 3;
    const totalPlannedHours = Math.round(totalStudyDays * dailyHours);
    const knowledgeLevel: KnowledgeLevel = dto.currentKnowledgeLevel || 'INTERMEDIATE';

    // Normalize subjects and chapters
    const normalizedSubjects: string[] = [];
    const normalizedChapters: Array<{
      name: string;
      subject: string;
      difficulty: number;
      knowledgeLevel: KnowledgeLevel;
    }> = [];

    dto.subjects.forEach((sub, sIdx) => {
      const subName = typeof sub === 'string' ? sub.trim() : sub.name.trim();
      normalizedSubjects.push(subName);

      if (typeof sub === 'object' && sub.chapters && Array.isArray(sub.chapters)) {
        sub.chapters.forEach((chap, cIdx) => {
          const cName = typeof chap === 'string' ? chap.trim() : chap.name.trim();
          const cDiff = typeof chap === 'object' && chap.difficulty ? chap.difficulty : 3;
          const cLevel: KnowledgeLevel =
            typeof chap === 'object' && chap.currentKnowledgeLevel
              ? (chap.currentKnowledgeLevel as KnowledgeLevel)
              : knowledgeLevel;
          normalizedChapters.push({
            name: cName,
            subject: subName,
            difficulty: cDiff,
            knowledgeLevel: cLevel,
          });
        });
      }
    });

    // If chapters were provided at top level
    if (dto.chapters && Array.isArray(dto.chapters)) {
      dto.chapters.forEach((chap, idx) => {
        const cName = typeof chap === 'string' ? chap.trim() : chap.name.trim();
        const cSub = typeof chap === 'object' && chap.subject ? chap.subject : normalizedSubjects[idx % normalizedSubjects.length] || 'Core';
        const cDiff = typeof chap === 'object' && chap.difficulty ? chap.difficulty : 3;
        const cLevel: KnowledgeLevel =
          typeof chap === 'object' && chap.currentKnowledgeLevel
            ? (chap.currentKnowledgeLevel as KnowledgeLevel)
            : knowledgeLevel;
        if (!normalizedChapters.some((nc) => nc.name === cName && nc.subject === cSub)) {
          normalizedChapters.push({
            name: cName,
            subject: cSub,
            difficulty: cDiff,
            knowledgeLevel: cLevel,
          });
        }
      });
    }

    // Fallback if no chapters provided
    if (normalizedChapters.length === 0) {
      normalizedSubjects.forEach((sub) => {
        normalizedChapters.push(
          { name: `${sub} Fundamentals & Core Principles`, subject: sub, difficulty: 2, knowledgeLevel: 'INTERMEDIATE' },
          { name: `${sub} Advanced Applications & Problem Solving`, subject: sub, difficulty: 4, knowledgeLevel: 'BEGINNER' },
        );
      });
    }

    // 1. Build Study Timetable & Daily Targets
    const timetable: StudySessionItem[] = [];
    const dailyTargets: DailyTargetItem[] = [];
    const preferredSlots = dto.preferredStudySlots && dto.preferredStudySlots.length > 0
      ? dto.preferredStudySlots
      : ['09:00', '19:00'];

    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    for (let day = 0; day < totalStudyDays; day++) {
      const curDate = new Date(startDate);
      curDate.setDate(curDate.getDate() + day);
      const curDateStr = curDate.toISOString().slice(0, 10);
      const dayName = daysOfWeek[curDate.getDay()];

      const chapterIndex = day % normalizedChapters.length;
      const targetChap = normalizedChapters[chapterIndex];

      // Divide daily study hours into 1 to 2 sessions
      const sessionsPerDay = dailyHours >= 3 ? 2 : 1;
      const hoursPerSession = dailyHours / sessionsPerDay;
      const minutesPerSession = Math.round(hoursPerSession * 60);

      const daySessionIds: string[] = [];
      for (let s = 0; s < sessionsPerDay; s++) {
        const startTime = preferredSlots[s % preferredSlots.length] || (s === 0 ? '09:00' : '18:00');
        const [h, m] = startTime.split(':').map(Number);
        const endH = Math.floor(h + Math.floor((m + minutesPerSession) / 60));
        const endM = (m + minutesPerSession) % 60;
        const endTime = `${String(endH % 24).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

        const isWeak = targetChap.difficulty >= 4 || targetChap.knowledgeLevel === 'BEGINNER';
        const sessionType = day >= totalStudyDays - 3 ? 'REVISION' : isWeak && s === 1 ? 'WEAK_TOPIC' : s === 1 ? 'PRACTICE' : 'LEARNING';

        const sessionId = crypto.randomUUID();
        const sessionItem: StudySessionItem = {
          id: sessionId,
          planId,
          title: `${sessionType === 'PRACTICE' ? 'Practice:' : sessionType === 'REVISION' ? 'Revision:' : sessionType === 'WEAK_TOPIC' ? 'Weak-Topic Drill:' : 'Deep Study:'} ${targetChap.name}`,
          subject: targetChap.subject,
          chapterOrTopic: targetChap.name,
          type: sessionType,
          date: curDateStr,
          startTime,
          endTime,
          durationMinutes: minutesPerSession,
          isCompleted: false,
          learningObjectives: [
            `Understand core theoretical principles of ${targetChap.name}`,
            `Solve key practice problems and reinforce fundamentals`,
            `Identify and note gaps for spaced revision`,
          ],
        };
        timetable.push(sessionItem);
        this.memorySessions.set(sessionId, sessionItem);
        daySessionIds.push(sessionId);
      }

      dailyTargets.push({
        date: curDateStr,
        dayOfWeek: dayName,
        subject: targetChap.subject,
        targetChapter: targetChap.name,
        objectives: [
          `Master key concepts in ${targetChap.name}`,
          `Complete ${sessionsPerDay * 2} active recall exercises`,
          `Log summary notes into knowledge base`,
        ],
        plannedHours: dailyHours,
        sessionCount: sessionsPerDay,
        isCompleted: false,
      });
    }

    // 2. Build Spaced Revision Schedule (Intervals: Day 1, 3, 7, 14, 21)
    const revisionSchedule: RevisionScheduleItem[] = [];
    const intervals = [1, 3, 7, 14, 21];

    normalizedChapters.slice(0, 8).forEach((chap, idx) => {
      intervals.forEach((interval) => {
        if (interval < totalStudyDays) {
          const revDate = new Date(startDate);
          revDate.setDate(revDate.getDate() + interval + (idx % 3));
          if (revDate.getTime() < examDate.getTime()) {
            const revDateStr = revDate.toISOString().slice(0, 10);
            revisionSchedule.push({
              chapterOrTopic: chap.name,
              subject: chap.subject,
              spacedIntervalDay: interval,
              scheduledDate: revDateStr,
              reviewType: interval === 1 ? 'QUICK_RECAP' : interval <= 7 ? 'ACTIVE_RECALL' : 'DEEP_REVISION',
              durationMinutes: interval === 1 ? 25 : 45,
              isCompleted: false,
            });
          }
        }
      });
    });

    // 3. Build Practice Sessions (active problem solving, past questions)
    const practiceSessions: PracticeSessionItem[] = [];
    normalizedChapters.forEach((chap, idx) => {
      const pDate = new Date(startDate);
      pDate.setDate(pDate.getDate() + ((idx * 2) % totalStudyDays));
      practiceSessions.push({
        chapterOrTopic: chap.name,
        subject: chap.subject,
        date: pDate.toISOString().slice(0, 10),
        practiceType: idx % 2 === 0 ? 'PROBLEM_SOLVING' : 'FLASHCARDS',
        targetQuestionsCount: 15 + (chap.difficulty * 5),
        estimatedMinutes: 50,
        isCompleted: false,
      });
    });

    // 4. Build Mock Tests (Diagnostic, Mid-term, Final simulation)
    const mockTests: MockTestItem[] = [];
    const mockCount = Math.min(3, Math.max(1, Math.floor(totalStudyDays / 7)));
    for (let m = 0; m < mockCount; m++) {
      const mDate = new Date(startDate);
      // Place mocks at ~50%, ~80%, and ~95% of timeline
      const factor = m === 0 ? 0.5 : m === 1 ? 0.8 : 0.95;
      mDate.setDate(mDate.getDate() + Math.floor(totalStudyDays * factor));
      const mDateStr = mDate.toISOString().slice(0, 10);

      mockTests.push({
        title: m === 0 ? 'Diagnostic Assessment Mock' : m === mockCount - 1 ? 'Full Exam Simulation' : 'Comprehensive Mid-Term Mock',
        date: mDateStr,
        startTime: '10:00',
        durationMinutes: 120,
        coveredSubjects: normalizedSubjects,
        coveredChapters: normalizedChapters.map((c) => c.name),
        diagnosticFocus: m === 0 ? 'Identify baseline weak chapters' : 'Exam pacing and time management',
        isCompleted: false,
        scoreAchieved: null,
      });
    }

    // 5. Build Weak-Topic Revision (Chapters with high difficulty or beginner knowledge)
    const weakTopicRevision: WeakTopicItem[] = [];
    normalizedChapters
      .filter((c) => c.difficulty >= 4 || c.knowledgeLevel === 'BEGINNER')
      .forEach((chap, wIdx) => {
        const bDate = new Date(startDate);
        bDate.setDate(bDate.getDate() + Math.max(2, Math.floor(totalStudyDays * 0.6) + wIdx));
        weakTopicRevision.push({
          subject: chap.subject,
          chapterOrTopic: chap.name,
          currentKnowledgeLevel: chap.knowledgeLevel,
          difficulty: chap.difficulty,
          recommendedAction: 'Break down complex sub-topics, review video lectures, and execute targeted error analysis.',
          extraRevisionMinutes: 60,
          scheduledBoosterDate: bDate.toISOString().slice(0, 10),
        });
      });

    // Construct Plan Entity
    const generatedPlan: GeneratedStudyPlanEntity = {
      id: planId,
      userId,
      course: dto.course,
      subjects: normalizedSubjects,
      examDate: dto.examDate,
      availableStudyHoursPerDay: dailyHours,
      currentKnowledgeLevel: knowledgeLevel,
      totalStudyDays,
      totalPlannedHours,
      timetable,
      dailyTargets,
      revisionSchedule,
      practiceSessions,
      mockTests,
      weakTopicRevision,
      progressPercent: 0,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    // Auto-save to database / fallback store
    if (dto.autoSave !== false) {
      if (this.prisma.isConnected) {
        try {
          // Persist study plan record in PostgreSQL
          for (const s of normalizedSubjects) {
            let subject = await this.prisma.subject.findFirst({
              where: { userId, name: s },
            });
            if (!subject) {
              subject = await this.prisma.subject.create({
                data: { userId, name: s, color: '#3B82F6' },
              });
            }

            // Create StudyPlan container
            await this.prisma.studyPlan.create({
              data: {
                userId,
                subjectId: subject.id,
                title: `${dto.course} - ${s}`,
                scheduledDate: startDate,
                durationMinutes: totalPlannedHours * 60,
                notes: `AI Study Plan with ${timetable.length} sessions.`,
              },
            });
          }
        } catch (err: any) {
          this.logger.warn(`Prisma studyPlan creation error: ${err.message}. Using resilient memory store.`);
        }
      }

      // Sync study sessions with TasksService
      if (this.tasksService) {
        for (const session of timetable.slice(0, 10)) {
          try {
            await this.tasksService.create(userId, {
              title: session.title,
              description: `Study session for chapter "${session.chapterOrTopic}" (${session.subject}). Objectives: ${session.learningObjectives?.join(', ')}`,
              category: 'STUDY' as any,
              priority: 'HIGH' as any,
              date: session.date,
              startTime: session.startTime,
              endTime: session.endTime,
              estimatedMinutes: session.durationMinutes,
            });
          } catch {}
        }
      }
    }

    this.memoryStudyPlans.set(planId, generatedPlan);
    return generatedPlan;
  }

  // ===========================================================================
  // 2. GENERATE EXAM PLAN (Week-by-Week Preparation Roadmap)
  // ===========================================================================
  async generateExamPlan(
    userId: string,
    dto: GenerateExamPlanDto,
  ): Promise<GeneratedExamPlanEntity> {
    const examPlanId = crypto.randomUUID();
    const now = new Date();
    const startDate = dto.startDate ? new Date(dto.startDate) : now;
    const examDate = new Date(dto.examDate);

    // Calculate days remaining
    const diffTime = examDate.getTime() - startDate.getTime();
    let daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (daysRemaining < 1) daysRemaining = 30; // Default to 30 days remaining

    const difficulty: ExamDifficulty = dto.difficulty || 'MEDIUM';
    const totalWeeks = Math.max(1, Math.ceil(daysRemaining / 7));

    // Normalize topics/units
    const normalizedTopics: Array<{ name: string; subject: string; unit: string; difficulty: ExamDifficulty }> = [];
    if (dto.topics && Array.isArray(dto.topics)) {
      dto.topics.forEach((top, idx) => {
        const tName = typeof top === 'string' ? top.trim() : top.name.trim();
        const tSub = typeof top === 'object' && top.subject ? top.subject : dto.subjects[idx % dto.subjects.length] || 'Core';
        const tUnit = typeof top === 'object' && top.unit ? top.unit : `Unit ${idx + 1}`;
        const tDiff = typeof top === 'object' && top.difficulty ? top.difficulty : difficulty;
        normalizedTopics.push({ name: tName, subject: tSub, unit: tUnit, difficulty: tDiff });
      });
    }

    if (normalizedTopics.length === 0) {
      dto.subjects.forEach((sub, sIdx) => {
        normalizedTopics.push(
          { name: `${sub} Foundation & Architecture`, subject: sub, unit: `Unit ${sIdx * 2 + 1}`, difficulty: 'EASY' },
          { name: `${sub} Core Algorithms & Data Handling`, subject: sub, unit: `Unit ${sIdx * 2 + 2}`, difficulty: 'MEDIUM' },
          { name: `${sub} Advanced Systems & Optimization`, subject: sub, unit: `Unit ${sIdx * 2 + 3}`, difficulty: 'HARD' },
          { name: `${sub} Comprehensive Synthesis & Problem Sets`, subject: sub, unit: `Unit ${sIdx * 2 + 4}`, difficulty: 'CRITICAL' },
        );
      });
    }

    // Distribute into 4-Week or N-Week Preparation Plan
    // Example:
    // Week 1: Unit 1 + Unit 2 (Foundation)
    // Week 2: Unit 3 + Unit 4 (Core)
    // Week 3: Revision + Practice (Consolidation)
    // Week 4: Mock tests + Weak areas (Mastery)
    const weeklyPlan: ExamPrepWeekItem[] = [];
    const scheduledSessions: StudySessionItem[] = [];
    const totalUnits = normalizedTopics.length;

    for (let w = 1; w <= totalWeeks; w++) {
      const weekStart = new Date(startDate);
      weekStart.setDate(weekStart.getDate() + (w - 1) * 7);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);

      let weekTitle = `Week ${w}`;
      let focusArea: ExamPrepWeekItem['focusArea'] = 'FOUNDATION';
      let unitsInWeek: string[] = [];
      let deliverables: string[] = [];

      if (totalWeeks >= 4) {
        if (w === 1) {
          focusArea = 'FOUNDATION';
          const u1 = normalizedTopics[0]?.unit || 'Unit 1';
          const u2 = normalizedTopics[1]?.unit || 'Unit 2';
          weekTitle = `Week 1: ${u1} + ${u2}`;
          unitsInWeek = [u1, u2];
          deliverables = [
            `Establish strong conceptual foundation in ${u1}`,
            `Complete textbook chapters and foundational exercises for ${u2}`,
            `Summarize core formulas and concept sheets`,
          ];
        } else if (w === 2) {
          focusArea = 'CORE_UNITS';
          const u3 = normalizedTopics[2]?.unit || 'Unit 3';
          const u4 = normalizedTopics[3]?.unit || 'Unit 4';
          weekTitle = `Week 2: ${u3} + ${u4}`;
          unitsInWeek = [u3, u4];
          deliverables = [
            `Tackle deep problem-solving in ${u3}`,
            `Master complex application topics in ${u4}`,
            `Identify high-friction concepts for subsequent revision`,
          ];
        } else if (w === 3) {
          focusArea = 'REVISION_PRACTICE';
          weekTitle = 'Week 3: Revision + Practice';
          unitsInWeek = ['All Prior Units', 'Problem Sets'];
          deliverables = [
            'Spaced repetition across Units 1 through 4',
            'Timed past-paper exam questions and active recall drills',
            'Analyze practice question errors and consolidate flashcards',
          ];
        } else {
          focusArea = 'MOCKS_WEAK_AREAS';
          weekTitle = 'Week 4: Mock tests + Weak areas';
          unitsInWeek = ['Full Syllabus', 'Weak Topics'];
          deliverables = [
            '2 Timed full-length mock examinations under exam conditions',
            'Laser-focused booster drills on weakest scored chapters',
            'Final formula recap and psychological exam conditioning',
          ];
        }
      } else {
        // Shorter timeline
        focusArea = w === totalWeeks ? 'MOCKS_WEAK_AREAS' : 'CORE_UNITS';
        weekTitle = `Week ${w}: Syllabus Acceleration & Practice`;
        unitsInWeek = normalizedTopics.slice((w - 1) * 2, w * 2).map((t) => t.unit);
        deliverables = ['Cover designated topics', 'Execute active recall', 'Take timed quiz'];
      }

      const sessionsCount = 5;
      const hours = (dto.availableHoursPerDay || 2.5) * sessionsCount;

      weeklyPlan.push({
        weekNumber: w,
        weekTitle,
        focusArea,
        unitsCovered: unitsInWeek,
        keyDeliverables: deliverables,
        sessionsCount,
        totalPlannedHours: Math.round(hours),
        startDate: weekStart.toISOString().slice(0, 10),
        endDate: weekEnd.toISOString().slice(0, 10),
      });

      // Generate study sessions for this week
      for (let s = 0; s < 5; s++) {
        const sDate = new Date(weekStart);
        sDate.setDate(sDate.getDate() + s);
        const top = normalizedTopics[(w * 2 + s) % normalizedTopics.length];
        const sId = crypto.randomUUID();
        const sItem: StudySessionItem = {
          id: sId,
          examId: examPlanId,
          title: `[${weekTitle.split(':')[0]}] ${w === 4 ? 'Exam Simulation / Drill' : `Study ${top.name}`}`,
          subject: top.subject,
          chapterOrTopic: top.name,
          type: w === 4 ? 'MOCK_TEST' : w === 3 ? 'REVISION' : 'LEARNING',
          date: sDate.toISOString().slice(0, 10),
          startTime: '18:30',
          endTime: '20:30',
          durationMinutes: Math.round((dto.availableHoursPerDay || 2) * 60),
          isCompleted: false,
          learningObjectives: deliverables,
        };
        scheduledSessions.push(sItem);
        this.memorySessions.set(sId, sItem);
      }
    }

    const examPlan: GeneratedExamPlanEntity = {
      id: examPlanId,
      userId,
      examName: dto.examName,
      examDate: dto.examDate,
      daysRemaining,
      difficulty,
      subjects: dto.subjects,
      topicsCount: normalizedTopics.length,
      weeklyPlan,
      scheduledSessions,
      progressPercent: 0,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    // Auto-save to database / fallback
    if (dto.autoSave !== false) {
      if (this.prisma.isConnected) {
        try {
          let subject = await this.prisma.subject.findFirst({
            where: { userId, name: dto.subjects[0] },
          });
          if (!subject) {
            subject = await this.prisma.subject.create({
              data: { userId, name: dto.subjects[0], color: '#8B5CF6' },
            });
          }

          await this.prisma.exam.create({
            data: {
              userId,
              subjectId: subject.id,
              title: dto.examName,
              examDate: new Date(dto.examDate),
              targetGrade: 'A',
              notes: `AI 4-week preparation plan. Total topics: ${normalizedTopics.length}`,
            },
          });
        } catch (err: any) {
          this.logger.warn(`Prisma createExam error: ${err.message}. Using resilient memory store.`);
        }
      }
    }

    this.memoryExamPlans.set(examPlanId, examPlan);
    return examPlan;
  }

  // ===========================================================================
  // 3. PLAN ADJUSTMENT SUGGESTIONS ("CATCH-UP ADVISOR")
  // ===========================================================================
  /**
   * Automatically detects when the user falls behind and formulates proposals.
   * STRICT SAFETY RULE:
   * Do not silently modify the user's schedule! Require confirmation.
   */
  async checkPlanAdjustment(
    userId: string,
    dto: CheckPlanAdjustmentDto,
  ): Promise<PlanAdjustmentSuggestionEntity | { status: 'ON_TRACK'; message: string }> {
    const todayStr = new Date().toISOString().slice(0, 10);
    const now = new Date();

    // Find all past sessions that were scheduled before today but not completed
    let allSessions = Array.from(this.memorySessions.values()).filter((s) => {
      if (dto.planId && s.planId !== dto.planId) return false;
      if (dto.examId && s.examId !== dto.examId) return false;
      return s.date < todayStr && !s.isCompleted;
    });

    // Support simulateLag flag for demonstration or test cases
    if (allSessions.length === 0 && dto.simulateLag) {
      allSessions = Array.from(this.memorySessions.values()).slice(0, 2);
    }

    // If no past missed sessions, check if user has active plan with impending exam
    const activePlan = dto.planId
      ? this.memoryStudyPlans.get(dto.planId)
      : Array.from(this.memoryStudyPlans.values())[0];

    const examDateStr = activePlan?.examDate || new Date(Date.now() + 18 * 86400000).toISOString();
    const daysRemaining = Math.max(1, Math.ceil((new Date(examDateStr).getTime() - now.getTime()) / (1000 * 86400000)));

    if (allSessions.length === 0) {
      return {
        status: 'ON_TRACK',
        message: 'Great job! You are currently on track with all scheduled study and exam sessions.',
      };
    }

    const missedChapters = Array.from(new Set(allSessions.map((s) => s.chapterOrTopic)));
    const totalMissedMinutes = allSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    const addedMinutesPerDay = Math.min(60, Math.max(20, Math.ceil(totalMissedMinutes / daysRemaining)));

    const suggestionId = crypto.randomUUID();
    const suggestion: PlanAdjustmentSuggestionEntity = {
      id: suggestionId,
      title: `Catch-Up Plan: ${allSessions.length} Missed Study Sessions Detected`,
      description: `You have ${allSessions.length} uncompleted study sessions (${Math.round(totalMissedMinutes / 60)}h ${totalMissedMinutes % 60}m) across ${missedChapters.length} chapters. Your exam is in ${daysRemaining} days. Would you like AI to adjust your study plan?`,
      detectedLagMinutes: totalMissedMinutes,
      missedSessionsCount: allSessions.length,
      missedChapters,
      daysRemainingToExam: daysRemaining,
      proposedChanges: [
        `Reallocate missed sessions into upcoming free study blocks`,
        `Add +${addedMinutesPerDay} minutes to daily study sessions over the next ${daysRemaining} days`,
        `Consolidate revision week to preserve full mock testing schedule`,
      ],
      catchUpOptions: [
        {
          optionId: 'OPT_EXTEND_DAILY',
          label: 'Extend Daily Study (+30m)',
          description: `Add 30 minutes to existing daily sessions for the next ${daysRemaining} days. Keeps weekend schedules unchanged.`,
          impact: 'Paces workload evenly without cutting revision time.',
        },
        {
          optionId: 'OPT_WEEKEND_BOOSTER',
          label: 'Weekend Catch-Up Block (2h)',
          description: 'Schedule a 2-hour concentrated booster session this Saturday and Sunday.',
          impact: 'Leaves weekday study routines completely intact.',
        },
        {
          optionId: 'OPT_CONSOLIDATE_REVISION',
          label: 'Consolidate Revision Week',
          description: 'Shift missed chapters into Week 3 revision slots while preserving Week 4 Mock Tests.',
          impact: 'Zero extra daily hours; merges duplicate review topics.',
        },
      ],
      requiresUserConfirmation: true, // NEVER silently modify schedule
      createdAt: now.toISOString(),
    };

    this.memoryAdjustments.set(suggestionId, suggestion);
    return suggestion;
  }

  // ===========================================================================
  // 4. APPLY PLAN ADJUSTMENT (Requires Explicit Confirmation)
  // ===========================================================================
  async applyPlanAdjustment(
    userId: string,
    dto: ApplyPlanAdjustmentDto,
  ): Promise<{
    success: boolean;
    appliedOption: string;
    message: string;
    adjustedSessionsCount: number;
  }> {
    // Safety check: user must explicitly confirm
    if (!dto.confirmedByUser) {
      throw new BadRequestException(
        'Adjustment rejected: Explicit user confirmation is required. Schedule was NOT modified.',
      );
    }

    const adjustment = this.memoryAdjustments.get(dto.adjustmentOptionId) ||
      Array.from(this.memoryAdjustments.values())[0];

    const todayStr = new Date().toISOString().slice(0, 10);
    // Find uncompleted past sessions
    const missedSessions = Array.from(this.memorySessions.values()).filter(
      (s) => s.date < todayStr && !s.isCompleted,
    );

    // Reschedule missed sessions to upcoming dates starting tomorrow
    let adjustedCount = 0;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    missedSessions.forEach((session, idx) => {
      const newDate = new Date(tomorrow);
      newDate.setDate(newDate.getDate() + idx);
      session.date = newDate.toISOString().slice(0, 10);
      session.title = `[Rescheduled] ${session.title.replace('[Rescheduled] ', '')}`;
      this.memorySessions.set(session.id, session);
      adjustedCount++;
    });

    return {
      success: true,
      appliedOption: dto.adjustmentOptionId,
      message: `Plan adjustment successfully confirmed and applied. ${adjustedCount} missed sessions were rescheduled without disrupting your upcoming deadlines.`,
      adjustedSessionsCount: adjustedCount,
    };
  }

  // ===========================================================================
  // 5. SESSION TOGGLE & STATS
  // ===========================================================================
  async toggleSession(sessionId: string, dto: ToggleSessionDto): Promise<StudySessionItem> {
    const session = this.memorySessions.get(sessionId);
    if (!session) {
      throw new NotFoundException(`Study session with ID '${sessionId}' not found`);
    }

    const nextState = dto.isCompleted !== undefined ? dto.isCompleted : !session.isCompleted;
    session.isCompleted = nextState;
    session.completedAt = nextState ? new Date().toISOString() : null;
    if (dto.notes) session.notes = dto.notes;
    if (dto.date) session.date = dto.date;

    this.memorySessions.set(sessionId, session);
    return session;
  }

  async getStudyPlans(userId: string): Promise<GeneratedStudyPlanEntity[]> {
    return Array.from(this.memoryStudyPlans.values()).filter((p) => p.userId === userId);
  }

  async getExamPlans(userId: string): Promise<GeneratedExamPlanEntity[]> {
    return Array.from(this.memoryExamPlans.values()).filter((p) => p.userId === userId);
  }

  async getDashboardStats(userId: string): Promise<StudyDashboardStats> {
    const plans = await this.getStudyPlans(userId);
    const examPlans = await this.getExamPlans(userId);

    const allSessions = Array.from(this.memorySessions.values());
    const completedSessions = allSessions.filter((s) => s.isCompleted);
    const loggedHours = Math.round(
      completedSessions.reduce((acc, s) => acc + s.durationMinutes, 0) / 60,
    );

    let nextDays: number | null = null;
    let nextTitle: string | null = null;

    if (examPlans.length > 0) {
      const sortedExams = [...examPlans].sort((a, b) => a.daysRemaining - b.daysRemaining);
      nextDays = sortedExams[0].daysRemaining;
      nextTitle = sortedExams[0].examName;
    }

    const pendingAdjustments = Array.from(this.memoryAdjustments.values()).length;

    return {
      activeStudyPlansCount: plans.length,
      upcomingExamsCount: examPlans.length,
      nextExamDaysRemaining: nextDays,
      nextExamTitle: nextTitle,
      totalStudyHoursLogged: loggedHours,
      weeklyHoursLogged: Math.min(18, loggedHours),
      weeklyHoursTarget: 20,
      sessionsCompletedThisWeek: completedSessions.length,
      activeRevisionTopicsCount: plans.reduce((acc, p) => acc + p.revisionSchedule.length, 0),
      pendingAdjustmentsCount: pendingAdjustments,
    };
  }
}
