# LifePilot AI — STEP 16: Study Planner & Exam Planner

## Overview

STEP 16 implements an intelligent **Study Planner** and **Exam Planner** with automated timetable generation, spaced revision schedules, active practice sets, mock exams, weak-topic booster drills, and an automated **Catch-Up Advisor** that detects schedule lag and suggests plan adjustments while strictly enforcing user confirmation ("Do not silently modify user's schedule").

---

## Architecture & Flow

```mermaid
graph TD
    subgraph UI ["Frontend (Next.js 16 + Tailwind CSS)"]
        StudyTab["Study Planner (Inputs & Deliverables)"]
        ExamTab["Exam Planner (4-Week Prep Roadmap)"]
        CatchUp["Catch-Up Advisor (Lag Detection)"]
        SavedPlans["Saved Plans & Progress Gauges"]
    end

    subgraph API ["NestJS Backend Services"]
        StudyController["/api/v1/study/*"]
        StudyService["StudyService (Planner & Catch-Up Engine)"]
        TasksService["TasksService (Database Task Integration)"]
    end

    subgraph DB ["Database & Models"]
        StudyPlanModel["StudyPlan & Subject Models"]
        ExamModel["Exam & Topic Models"]
        TaskModel["Task Model (category: STUDY)"]
        MemoryStore["Resilient Offline Fallback Store"]
    end

    StudyTab --> StudyController
    ExamTab --> StudyController
    CatchUp --> StudyController
    SavedPlans --> StudyController

    StudyController --> StudyService
    StudyService --> TasksService
    StudyService --> StudyPlanModel
    StudyService --> ExamModel
    StudyService --> MemoryStore
    TasksService --> TaskModel
```

---

## 1. Study Planner

### Inputs
- **Course**: Title or program (e.g. *Computer Science Engineering*, *Medicine*, *CFA*).
- **Subjects**: Array of subjects (e.g. *Data Structures & Algorithms*, *Operating Systems*, *Database Systems*).
- **Chapters**: Sub-topics with individual difficulty ratings (1–5) and knowledge levels.
- **Exam Date**: ISO date target.
- **Available Study Hours**: Hours per day dedicated to study (e.g. 3.0 hrs/day).
- **Current Knowledge Level**: `BEGINNER`, `INTERMEDIATE`, or `ADVANCED`.

### AI Deliverables Generated
1. **Study Timetable**:
   - Structured sessions mapping days, start/end times, chapter objectives, and session types (`LEARNING`, `REVISION`, `PRACTICE`, `MOCK_TEST`, `WEAK_TOPIC`).
2. **Daily Targets**:
   - Explicit daily chapter targets, planned hours, and completion checkboxes.
3. **Spaced Revision Schedule**:
   - Spaced repetition intervals (Day +1, Day +3, Day +7, Day +14, Day +21) for maximum memory retention.
4. **Practice Sessions**:
   - Dedicated problem-solving, flashcards, active recall drills, and question quotas.
5. **Mock Tests**:
   - Timed diagnostic and full simulation exams spaced strategically leading up to test day.
6. **Weak-Topic Revision**:
   - Targeted booster sessions prioritizing chapters marked as high difficulty ($\ge 4$) or low knowledge level (`BEGINNER`).

---

## 2. Exam Planner (30-Day Preparation Plan)

### Inputs
- **Exam Name**: e.g., *Full Stack & Distributed Systems Final Exam*
- **Exam Date**: Target countdown date
- **Subjects**: Target subjects
- **Topics / Units**: Unit 1 through Unit 4
- **Difficulty**: `EASY`, `MEDIUM`, `HARD`, or `CRITICAL`

### Week-by-Week Preparation Roadmap
Example for 30 days remaining:
- **Week 1: Unit 1 + Unit 2 (Foundation)**
  - Establish strong conceptual foundation in Unit 1.
  - Complete textbook chapters and foundational exercises for Unit 2.
  - Summarize core formulas and concept sheets.
- **Week 2: Unit 3 + Unit 4 (Core Units)**
  - Tackle deep problem-solving in Unit 3.
  - Master complex application topics in Unit 4.
  - Identify high-friction concepts for subsequent revision.
- **Week 3: Revision + Practice (Consolidation)**
  - Spaced repetition across Units 1 through 4.
  - Timed past-paper exam questions and active recall drills.
  - Consolidate error analysis notes.
- **Week 4: Mock tests + Weak areas (Mastery)**
  - 2 timed full-length mock examinations under exam conditions.
  - Laser-focused booster drills on weakest scored chapters.
  - Final formula recap and psychological conditioning.

---

## 3. Catch-Up Advisor & Safety Constraint

### Lag Detection
- Scans user study sessions where $\text{scheduled date} < \text{today}$ and $\text{isCompleted} = \text{false}$.
- Calculates total lag in hours and identifies unmastered chapters.
- Evaluates days remaining until the exam.

### Catch-Up Proposals
- **Option 1: Extend Daily Study (+30m)**: Spreads missed hours across remaining days without affecting weekends.
- **Option 2: Weekend Catch-Up Block (2h)**: Concentrated weekend revision blocks to keep weekdays untouched.
- **Option 3: Consolidate Revision Week**: Merges redundant revision slots in Week 3 while safeguarding Week 4 Mock Tests.

### Strict Safety Constraint
> [!IMPORTANT]
> **Safety Guarantee**: LifePilot AI will never modify a user's schedule silently.
> - `GET /api/v1/study/adjustments/check` returns adjustment suggestions with `requiresUserConfirmation: true`.
> - `POST /api/v1/study/adjustments/apply` checks `confirmedByUser: true`. If `false`, the request is rejected with `400 Bad Request`.

---

## 4. API Endpoints (`/api/v1/study`)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/study/generate-study-plan` | AI generation of timetable, daily targets, revision, practice, mocks, weak topics |
| `POST` | `/api/v1/study/generate-exam-plan` | AI generation of 4-week preparation plan |
| `GET` | `/api/v1/study/adjustments/check` | Lag detection and proposed adjustments without schedule mutation |
| `POST` | `/api/v1/study/adjustments/apply` | Applies confirmed adjustments (`confirmedByUser: true` required) |
| `GET` | `/api/v1/study/plans` | List active study plans |
| `GET` | `/api/v1/study/exams` | List upcoming exams and weekly roadmaps |
| `PATCH` | `/api/v1/study/sessions/:id/toggle` | Toggle completion status of a study session |
| `GET` | `/api/v1/study/stats/summary` | Aggregate study metrics (hours logged, exam countdown, revision count) |

---

## 5. Verification Suite

Run verification suite:
```bash
node test_study_exam_planner_flow.js
```

### Execution Log Output
```
================================================================================
🚀 STEP 16: STUDY PLANNER & EXAM PLANNER - VERIFICATION SUITE
   Timetable, Revision, Practice, Mocks, 4-Week Roadmap & Catch-Up Advisor
================================================================================

[1/8] Registering test user: pilot_study_1792076088736@lifepilot.io...
✅ Test user authenticated successfully.

--- SECTION 1: STUDY PLANNER ---
[2/8] Generating AI Study Plan for: "Computer Science Engineering"...
✅ Study Plan generated successfully! Plan ID: 4a1b882f-aca3-4596-ad00-67fecc418b71
   - Course: Computer Science Engineering
   - Subjects Count: 3 (Data Structures & Algorithms, Operating Systems, Database Systems)
   - Total Planned Days: 25 days
   - Total Planned Hours: 75 hrs

[3/8] Verifying All 6 AI Study Plan Deliverables:
   1. Study Timetable: 50 sessions generated
      Sample: [LEARNING] Deep Study: Binary Search Trees & AVL Trees (09:00-10:30)
   2. Daily Targets: 25 daily target milestones
      Sample: Day 2026-10-15 (Thursday) - Chapter: "Binary Search Trees & AVL Trees" (3h)
   3. Spaced Revision Schedule: 30 interval reviews
      - Spaced Day +1: Binary Search Trees & AVL Trees [QUICK_RECAP] on 2026-10-16
      - Spaced Day +3: Binary Search Trees & AVL Trees [ACTIVE_RECALL] on 2026-10-18
      - Spaced Day +7: Binary Search Trees & AVL Trees [ACTIVE_RECALL] on 2026-10-22
   4. Practice Sessions: 6 active recall drills
      Sample: Binary Search Trees & AVL Trees - PROBLEM_SOLVING (35 questions)
   5. Mock Tests: 3 diagnostic mock exams scheduled
      Mock 1: "Diagnostic Assessment Mock" on 2026-10-27 (120m)
      Mock 2: "Comprehensive Mid-Term Mock" on 2026-11-04 (120m)
      Mock 3: "Full Exam Simulation" on 2026-11-07 (120m)
   6. Weak-Topic Revision: 4 booster sessions
      - Booster: "Binary Search Trees & AVL Trees" (Diff: 4/5, Level: BEGINNER) on 2026-10-30
      - Booster: "Graph Traversal & Shortest Path" (Diff: 4/5, Level: INTERMEDIATE) on 2026-10-31

--- SECTION 2: EXAM PLANNER ---
[4/8] Generating AI Exam Preparation Plan: "Full Stack & Distributed Systems Final Exam"...
✅ Exam Plan generated successfully! ID: 91815a95-75d2-4b18-b5b7-bc587e088a12
   - Exam Name: Full Stack & Distributed Systems Final Exam
   - Days Remaining: 30 days
   - Difficulty: HARD

[5/8] Verifying 4-Week Preparation Roadmap Phases:
   - Week 1: Unit 1 + Unit 2 (Focus: FOUNDATION)
   - Week 2: Unit 3 + Unit 4 (Focus: CORE_UNITS)
   - Week 3: Revision + Practice (Focus: REVISION_PRACTICE)
   - Week 4: Mock tests + Weak areas (Focus: MOCKS_WEAK_AREAS)
✅ 4-Week Roadmap matches exact progression: Week 1 (Units 1+2) -> Week 2 (Units 3+4) -> Week 3 (Revision+Practice) -> Week 4 (Mock tests+Weak areas).

--- SECTION 3: PLAN ADJUSTMENT & SAFETY CONSTRAINTS ---
[6/8] Simulating schedule lag to test Catch-Up Advisor...
   - Suggestion Title: "Catch-Up Plan: 1 Missed Study Sessions Detected"
   - Lag Detected: 90 minutes (1 missed sessions)
   - Missed Chapters: [Binary Search Trees & AVL Trees]
   - Safety Flag: requiresUserConfirmation = true
   - Catch-Up Options Proposed:
     1. [OPT_EXTEND_DAILY] Extend Daily Study (+30m)
     2. [OPT_WEEKEND_BOOSTER] Weekend Catch-Up Block (2h)
     3. [OPT_CONSOLIDATE_REVISION] Consolidate Revision Week

[7/8] Testing Safety Constraint: Reject unconfirmed adjustments...
✅ Unconfirmed adjustment correctly rejected: "Adjustment rejected: Explicit user confirmation is required. Schedule was NOT modified."
   Applying adjustment with EXPLICIT user confirmation (confirmedByUser: true)...
✅ Plan adjustment successfully confirmed and applied. 1 missed sessions were rescheduled without disrupting your upcoming deadlines.

--- SECTION 4: SESSION COMPLETION & STATS ---
[8/8] Toggling session completion and verifying stats...
   - Toggled session "Weak-Topic Drill: Binary Search Trees & AVL Trees": isCompleted=true
   - Active Study Plans: 1
   - Upcoming Exams: 1
   - Next Exam Days Left: 30 days
   - Total Study Hours Logged: 2 hrs
   - Active Revision Topics: 30

================================================================================
🎉 ALL STEP 16 VERIFICATION TESTS PASSED SUCCESSFULLY!
================================================================================
```
