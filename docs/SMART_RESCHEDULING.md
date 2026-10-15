# STEP 14: Smart Rescheduling - System Architecture & Verification Report

## 1. Architectural Overview

**Smart Rescheduling** provides autonomous, proactive missed-task detection and intelligent slot-recovery proposals. When a scheduled commitment is missed (e.g. *Java DSA practice — 7:00 PM*), LifePilot identifies optimal, non-conflicting free time windows later in the day and presents an actionable prompt with 4 clear choices.

```mermaid
flowchart TD
    subgraph Client ["Frontend (Next.js - Port 3000)"]
        MissedBanner["SmartReschedulingCard\n(Missed Task Alert & Natural Prompt)"]
        ActionButtons["4 Action Buttons:\n[Reschedule]\n[Skip Today]\n[Keep Original]\n[Ask AI]"]
        ConfirmModal["Confirm Schedule Change Modal\n(Major Change Confirmation & Diff Preview)"]
        AskAiDrawer["Ask AI Interactive Panel\n(Custom Consultation & Session Splitting)"]
    end

    subgraph BackendGateway ["NestJS Backend Gateway (Port 4000)"]
        AiController["AiController\n(POST /api/v1/ai/smart-reschedule/detect)\n(POST /api/v1/ai/smart-reschedule/execute)\n(POST /api/v1/ai/smart-reschedule/ask-ai)"]
        AiPlanner["AiPlannerService\n(Missed Task Detector & 5-Factor Evaluator)"]
        TasksService["TasksService\n(Task Dates, Start/End Times & Preserved Deadlines)"]
        CalendarService["CalendarService\n(Fixed Events & Free Window Scanner)"]
    end

    subgraph AiMicroservice ["AI Service (Python + FastAPI - Port 8000)"]
        FastApiRouter["FastAPI Router\n(POST /api/v1/planner/smart-reschedule)\n(POST /api/v1/planner/smart-reschedule/ask-ai)"]
        RescheduleEngine["Smart Rescheduling Engine\n(_generate_smart_reschedule_proposals)"]
    end

    MissedBanner --> |1. Detect Missed Tasks| AiController
    AiController --> AiPlanner
    AiPlanner --> |Query Tasks| TasksService
    AiPlanner --> |Query Calendar| CalendarService
    AiPlanner --> |5-Factor Evaluation| FastApiRouter
    FastApiRouter --> RescheduleEngine
    RescheduleEngine --> FastApiRouter
    FastApiRouter --> AiPlanner
    AiPlanner --> AiController
    AiController --> MissedBanner

    %% User Interactions
    MissedBanner --> ActionButtons
    ActionButtons --> |[Reschedule]| ConfirmModal
    ConfirmModal --> |Explicit Confirmation Only| AiController
    AiController --> |Update Time / Preserve Deadline| TasksService

    ActionButtons --> |[Skip Today]| AiController
    ActionButtons --> |[Keep Original]| AiController
    ActionButtons --> |[Ask AI]| AskAiDrawer
    AskAiDrawer --> |Ask AI Consultation| AiController
```

---

## 2. The 5 Factors Evaluated by AI

When a missed task is identified, the Smart Rescheduling engine evaluates:

| # | Factor | Implementation Details |
|---|---|---|
| **1** | **Available Slots** | Identifies free, non-overlapping windows between current time and end of day (e.g. `9:00–10:00 PM` / `21:00–22:00`). |
| **2** | **Deadline** | Strictly protects hard deadlines and exam milestone dates (`deadlinePreserved: true`). Never schedules past a task's deadline! |
| **3** | **Priority** | High and Critical priority tasks (`CRITICAL: 5`, `HIGH: 3`) claim prime, earlier available energy slots. |
| **4** | **Existing Calendar Events** | Guarantees zero overlap with family commitments, meetings, dinner events, or existing calendar blocks. |
| **5** | **Task Duration** | Respects `estimatedMinutes` or scheduled duration (e.g., 60 minutes) to fit comfortably within the proposed window. |

---

## 3. Proposal Format Specification

The system generates clear, user-centric proposal cards:

```text
You missed Java DSA practice.

You have a free slot from 9:00–10:00 PM.

Would you like me to move it there?
```

### The 4 Action Buttons

```
[Reschedule]   [Skip Today]   [Keep Original]   [Ask AI]
```

1. **`[Reschedule]`**:
   - Opens the **Confirm Schedule Change** dialog.
   - Shows the preview diff: `Original: 7:00 PM` ➔ `New: 9:00–10:00 PM`.
   - Requires explicit confirmation (`confirmed: true`) before applying changes.
   - Strictly preserves important deadlines.
2. **`[Skip Today]`**:
   - Postpones task execution to tomorrow or marks it skipped for today.
   - Keeps deadlines and completion streaks intact.
3. **`[Keep Original]`**:
   - Leaves the task at its original scheduled time without moving it.
   - Dismisses the immediate reschedule alert.
4. **`[Ask AI]`**:
   - Opens an interactive AI consultation drawer.
   - Allows natural queries: *"Why this slot?"*, *"Move to tomorrow morning?"*, or *"Split into two 30-minute sessions?"*.

---

## 4. Safety Constraints & Guarantees

> [!IMPORTANT]
> **Safety Rule 1: Never automatically change important deadlines**
> Rescheduling updates only the planned execution time (`startTime`, `endTime`, `date`). The task's `deadline` and `dueDate` are strictly protected and never altered automatically.

> [!IMPORTANT]
> **Safety Rule 2: Require confirmation for major schedule changes**
> No schedule change occurs automatically or silently in the background. The user must explicitly approve any time shift (`requiresConfirmation: true`).

---

## 5. Verification Test Suite Summary

The system is tested end-to-end via `test_smart_rescheduling_flow.js` and `ai-service/test_rescheduling.py`:

```bash
node test_smart_rescheduling_flow.js
python -m pytest ai-service/test_rescheduling.py
```

### Verified Scenarios:
1. **Missed Task Detection**: Java DSA practice scheduled at 7:00 PM detected when reference time is 8:00 PM.
2. **Available Slot Optimization**: Dinner event from 8:00–9:00 PM avoided; 9:00–10:00 PM identified as optimal free slot.
3. **Proposal Format**: Exact text `"You missed Java DSA practice.\n\nYou have a free slot from 9:00–10:00 PM.\n\nWould you like me to move it there?"` verified.
4. **Action Buttons**: `[Reschedule]`, `[Skip Today]`, `[Keep Original]`, and `[Ask AI]` verified.
5. **Safety Compliance**: Confirmation requirement and deadline preservation confirmed.
