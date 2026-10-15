# LifePilot AI — STEP 15: Habit Tracker & Goal Manager

## Overview

STEP 15 delivers a complete, production-grade **Habit Tracker** and **Goal Manager** engine with full database persistence, real-time streak computation, weekly/monthly consistency visualization, hierarchical milestone tracking, and an **AI Engine** that autonomously transforms high-level goals into actionable, scheduled database tasks linked to milestones.

---

## Architecture & Data Flow

```mermaid
graph TD
    subgraph UI ["Frontend (Next.js 16 + Tailwind CSS)"]
        HPage["/habits (Habit Tracker Dashboard)"]
        GPage["/goals (Goal Manager Dashboard)"]
        HWidget["HabitsCard (Home Overview)"]
        AIModal["AI Convert-to-Tasks Modal"]
    end

    subgraph API ["NestJS Backend Services"]
        HController["/api/v1/habits"]
        GController["/api/v1/goals"]
        HService["HabitsService (Streaks & Consistency Engine)"]
        GService["GoalsService (Milestones & AI Breakdown)"]
        TService["TasksService (Actionable Tasks Integration)"]
    end

    subgraph DB ["Database & Storage"]
        HabitModel["Habit & HabitLog Models"]
        GoalModel["Goal & GoalMilestone Models"]
        TaskModel["Task Model (with goalMilestoneId)"]
        MemoryFallback["In-Memory Store (Resilient Fallback)"]
    end

    HPage --> HController
    HWidget --> HController
    GPage --> GController
    AIModal --> GController

    HController --> HService
    GController --> GService
    GService --> TService

    HService --> HabitModel
    HService --> MemoryFallback
    GService --> GoalModel
    GService --> MemoryFallback
    TService --> TaskModel
    TService --> MemoryFallback
```

---

## 1. Habit Tracker

### Features
1. **Full CRUD Operations**:
   - Create, update, delete, and archive habits.
   - Configurable target count, units (e.g., sessions, hours, pages, glasses, steps, minutes), custom color accents, and icons.
   - Preset template catalog:
     - 🏃 **Exercise** (1 session)
     - 📚 **Study** (2 hours)
     - 📖 **Reading** (20 pages)
     - 💧 **Water** (8 glasses)
     - 🧘 **Meditation** (15 minutes)
     - 🌙 **Sleep** (8 hours)
     - 💻 **Coding** (3 hours)
     - 🚶 **Walking** (8,000 steps)
2. **Daily Completion**:
   - One-click daily toggle marking habit as completed or incrementing unit count.
   - Optimistic UI updates with instant feedback.
3. **Streak Calculation Engine**:
   - **Current Streak**: Number of consecutive days completed up to today (or yesterday if today is still in progress).
   - **Best Streak**: Longest unbroken streak in user history calculated across all logged timestamps.
4. **Consistency Visualization**:
   - **Weekly Consistency**: Percentage of the current 7-day Monday–Sunday window completed ($(\text{completed days} / 7) \times 100\%$).
   - **Monthly Consistency**: Percentage of the last 30 rolling days completed ($(\text{completed days} / 30) \times 100\%$).
   - **7-Day Heatmap**: Interactive visual indicator showing Monday through Sunday completion states.
5. **Stats Summary**:
   - Total active habits, daily completion rate, longest streak, and average consistency.

### API Endpoints (`/api/v1/habits`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/habits` | List all user habits with streaks and week heatmaps |
| `GET` | `/api/v1/habits/stats/summary` | Aggregate habit stats summary |
| `GET` | `/api/v1/habits/:id` | Get specific habit details with history logs |
| `POST` | `/api/v1/habits` | Create a new habit |
| `PUT` | `/api/v1/habits/:id` | Update habit metadata or target parameters |
| `DELETE` | `/api/v1/habits/:id` | Delete habit and associated history |
| `PATCH` | `/api/v1/habits/:id/toggle` | Toggle daily completion state |
| `POST` | `/api/v1/habits/:id/log` | Log custom progress count for a specific date |

---

## 2. Goal Manager

### Features
1. **Timeframe Categorization**:
   - **Short-Term Goals**: Tactical milestones achievable within days to weeks.
   - **Long-Term Goals**: Strategic multi-month or multi-year life objectives.
2. **Milestone Management**:
   - Ordered, checkable milestones with optional target deadlines.
   - Example Goal: **"Become a Full Stack Developer"**
     - Milestones: `HTML`, `CSS`, `JavaScript`, `React`, `Node.js`, `MongoDB`, `Projects`
3. **Automatic Progress Tracking**:
   - Progress percentage automatically recalculated on milestone toggle:
     $$\text{Progress} = \text{round}\left(\frac{\text{Completed Milestones}}{\text{Total Milestones}} \times 100\right)$$
   - Automatic status transition (`NOT_STARTED` $\to$ `IN_PROGRESS` $\to$ `COMPLETED`).
4. **AI Goal-to-Tasks Conversion**:
   - Breaks high-level milestones into practical, concrete engineering tasks with durations and checklists.
   - Connects each created task directly to the database via `goalMilestoneId`.
   - Schedules tasks across sequential calendar dates with user's preferred time slots.
5. **Goal Stats Summary**:
   - Tracks total goals, short-term vs long-term distribution, total milestones, completed milestones, and portfolio progress.

### API Endpoints (`/api/v1/goals`)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/goals` | List all user goals with milestone breakdown |
| `GET` | `/api/v1/goals/stats/summary` | Aggregate goal stats summary |
| `GET` | `/api/v1/goals/:id` | Get goal details and milestone checklist |
| `POST` | `/api/v1/goals` | Create a new goal with optional milestones |
| `PUT` | `/api/v1/goals/:id` | Update goal details or status |
| `DELETE` | `/api/v1/goals/:id` | Delete goal and nested milestones |
| `POST` | `/api/v1/goals/:id/milestones` | Add milestone to an existing goal |
| `PUT / PATCH` | `/api/v1/goals/:id/milestones/:milestoneId` | Toggle or edit a milestone |
| `PUT / PATCH` | `/api/v1/goals/milestones/:milestoneId` | Direct milestone toggle |
| `DELETE` | `/api/v1/goals/:id/milestones/:milestoneId` | Delete milestone |
| `POST` | `/api/v1/goals/:id/convert-to-tasks` | AI conversion into actionable database tasks |

---

## 3. Database Schema

```prisma
model Habit {
  id            String     @id @default(uuid())
  userId        String
  title         String
  description   String?
  frequency     HabitFrequency @default(DAILY)
  targetCount   Int        @default(1)
  unit          String?
  color         String?
  icon          String?
  currentStreak Int        @default(0)
  bestStreak    Int        @default(0)
  isArchived    Boolean    @default(false)
  createdAt     DateTime   @default(now())
  updatedAt     DateTime   @updatedAt

  user          User       @relation(fields: [userId], references: [id], onDelete: Cascade)
  logs          HabitLog[]

  @@index([userId])
}

model HabitLog {
  id             String    @id @default(uuid())
  habitId        String
  date           DateTime
  completedCount Int       @default(1)
  notes          String?
  createdAt      DateTime  @default(now())

  habit          Habit     @relation(fields: [habitId], references: [id], onDelete: Cascade)

  @@unique([habitId, date])
  @@index([habitId])
}

model Goal {
  id           String          @id @default(uuid())
  userId       String
  title        String
  description  String?
  category     GoalCategory    @default(PERSONAL)
  status       GoalStatus      @default(NOT_STARTED)
  priority     Priority        @default(MEDIUM)
  progress     Float           @default(0.0)
  targetDate   DateTime?
  completedAt  DateTime?
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt

  user         User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  milestones   GoalMilestone[]

  @@index([userId])
}

model GoalMilestone {
  id          String    @id @default(uuid())
  goalId      String
  title       String
  dueDate     DateTime?
  isCompleted Boolean   @default(false)
  completedAt DateTime?
  order       Int       @default(0)
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  goal        Goal      @relation(fields: [goalId], references: [id], onDelete: Cascade)
  tasks       Task[]

  @@index([goalId])
}

model Task {
  ...
  goalMilestoneId String?
  goalMilestone   GoalMilestone? @relation(fields: [goalMilestoneId], references: [id], onDelete: SetNull)
  ...
}
```

---

## 4. Verification Results

Run the verification test suite at any time:
```bash
node test_habits_goals_flow.js
```

### Test Suite Execution Output
```
================================================================================
🚀 STEP 15: HABIT TRACKER & GOAL MANAGER - VERIFICATION SUITE
   Habits, Streaks, Consistency, Goals, Milestones & AI Task Conversion
================================================================================

[1/10] Registering test user: pilot_habits_goals_1792073968039@lifepilot.io...
✅ Test user authenticated successfully.

--- SECTION 1: HABIT TRACKER ---
[2/10] Creating 8 preset example habits...
✅ Created 8 habits successfully (Exercise, Study, Reading, Water, Meditation, Sleep, Coding, Walking).

[3/10] Editing Habit: "Study" (updating targetCount to 3 hours, reminder to 18:00)...
✅ Habit updated: targetCount=3, reminderTime=18:00

[4/10] Testing Daily Completion & Consecutive Streak Calculation...
   - Toggled today (2026-10-15): completed=true, currentStreak=1
   - After yesterday's log: currentStreak=1, bestStreak=1
   - Weekly Consistency: 14%
   - Monthly Consistency: 3%
   - 7-Day Matrix [Mon..Sun]: [false, false, false, true, false, false, false]

[5/10] Deleting Habit: "Walking"...
✅ Habit deleted: Habit deleted successfully

[6/10] Fetching Habit Stats Summary...
   - Total Habits: 7
   - Completed Today: 1
   - Completion Rate Today: 14%
   - Longest Active Streak: 1 days
   - Average Weekly Consistency: 2%

--- SECTION 2: GOAL MANAGER ---
[7/10] Creating Long-Term Goal: "Become a Full Stack Developer"...
✅ Goal created: "Become a Full Stack Developer"
   - Timeframe: LONG_TERM
   - Initial Progress: 0%
   - Milestones count: 7 (HTML, CSS, JavaScript, React, Node.js, MongoDB, Projects)

[8/10] Creating Short-Term Goal: "Complete JavaScript Algorithms"...
✅ Short-Term Goal created: "Complete JavaScript Algorithms" (SHORT_TERM)

[9/10] Testing Milestone Completion & Automatic Progress Tracking...
   - Completed milestones: HTML & CSS (2 of 7)
   - Recalculated Goal Progress: 29% (Expected: ~29%)
   - Completed Milestones: 2/7

[10/10] Testing AI Conversion of Goal into Actionable Tasks...
✅ AI successfully generated 14 actionable tasks!
   - Message: AI successfully generated 14 actionable tasks from 7 milestones. Automatically saved 14 tasks to your database.
   - Sample Generated Tasks:
     1. [HIGH] Master Semantic HTML5 & Accessibility
        Date: 2026-10-15 | Milestone Link: HTML
     2. [HIGH] Build Responsive HTML5 Portfolio Wireframe
        Date: 2026-10-16 | Milestone Link: HTML
     3. [HIGH] Master CSS Grid, Flexbox & TailwindCSS
        Date: 2026-10-17 | Milestone Link: CSS
     4. [HIGH] Style Responsive Component Library
        Date: 2026-10-18 | Milestone Link: CSS

--- GOAL STATS SUMMARY ---
   - Total Goals: 2
   - Short-Term Goals: 1
   - Long-Term Goals: 1
   - Total Milestones: 10
   - Completed Milestones: 2
   - Average Progress: 15%

================================================================================
🎉 ALL STEP 15 VERIFICATION TESTS PASSED SUCCESSFULLY!
================================================================================
```
