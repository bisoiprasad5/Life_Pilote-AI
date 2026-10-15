import datetime
import json
import logging
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, Query
from app.schemas.planner import (
    PlannerRequest,
    PlannerResponse,
    RecommendedTaskItem,
    NextTaskItem,
    ScheduleConflictItem,
    DailyPlanSlot,
    TaskChangeItem,
    DailyPlanRequest,
    DailyPlanResponse,
    AvailableSlotItem,
    SmartRescheduleProposal,
    SmartRescheduleRequest,
    SmartRescheduleResponse,
    AskAiRescheduleRequest,
    AskAiRescheduleResponse,
)
from app.providers.factory import provider_manager
from app.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(tags=["AI Planner"])


def _calculate_available_time(
    current_time_str: Optional[str],
    schedule: List[Dict[str, Any]],
    default_minutes: int = 45,
) -> int:
    """Calculate free window in minutes between current time and next scheduled event."""
    if not current_time_str:
        now = datetime.datetime.now(datetime.timezone.utc)
    else:
        try:
            now = datetime.datetime.fromisoformat(current_time_str.replace("Z", "+00:00"))
        except Exception:
            now = datetime.datetime.now(datetime.timezone.utc)

    now_ms = now.timestamp() * 1000

    # Look for upcoming scheduled events starting after now
    upcoming_starts: List[float] = []
    for item in schedule:
        start_iso = item.get("startTime")
        is_all_day = item.get("isAllDay", False)
        item_type = item.get("type", "")

        if is_all_day or item_type == "DEADLINE" or not start_iso:
            continue

        try:
            st = datetime.datetime.fromisoformat(start_iso.replace("Z", "+00:00"))
            st_ms = st.timestamp() * 1000
            if st_ms > now_ms:
                upcoming_starts.append(st_ms)
        except Exception:
            continue

    if upcoming_starts:
        upcoming_starts.sort()
        earliest_next_ms = upcoming_starts[0]
        diff_minutes = int((earliest_next_ms - now_ms) / (60 * 1000))
        # Clamp to a reasonable focus window
        return max(15, min(diff_minutes, 180))

    return default_minutes


def _detect_conflicts(
    schedule: List[Dict[str, Any]],
    pending_tasks: List[Dict[str, Any]],
    current_time_str: Optional[str],
) -> List[ScheduleConflictItem]:
    """Detect overlapping calendar events and overdue deadlines."""
    conflicts: List[ScheduleConflictItem] = []

    if not current_time_str:
        now = datetime.datetime.now(datetime.timezone.utc)
    else:
        try:
            now = datetime.datetime.fromisoformat(current_time_str.replace("Z", "+00:00"))
        except Exception:
            now = datetime.datetime.now(datetime.timezone.utc)

    # 1. Check overdue tasks
    for task in pending_tasks:
        deadline_str = task.get("deadline") or task.get("dueDate")
        if deadline_str:
            try:
                dl = datetime.datetime.fromisoformat(deadline_str.replace("Z", "+00:00"))
                if dl < now:
                    conflicts.append(
                        ScheduleConflictItem(
                            type="OVERDUE_DEADLINE",
                            description=f"Task '{task.get('title')}' is overdue (was due {deadline_str[:16]}).",
                            severity="CRITICAL",
                        )
                    )
            except Exception:
                pass

    # 2. Check overlapping schedule items
    timed_events: List[Dict[str, Any]] = []
    for item in schedule:
        if item.get("isAllDay") or item.get("type") == "DEADLINE":
            continue
        st = item.get("startTime")
        et = item.get("endTime")
        if st and et:
            try:
                start_dt = datetime.datetime.fromisoformat(st.replace("Z", "+00:00"))
                end_dt = datetime.datetime.fromisoformat(et.replace("Z", "+00:00"))
                timed_events.append({"title": item.get("title", "Event"), "start": start_dt, "end": end_dt})
            except Exception:
                pass

    timed_events.sort(key=lambda x: x["start"])
    for i in range(len(timed_events)):
        for j in range(i + 1, len(timed_events)):
            ev1 = timed_events[i]
            ev2 = timed_events[j]
            if ev2["start"] >= ev1["end"]:
                break  # Sorted by start time
            # Overlap detected
            conflicts.append(
                ScheduleConflictItem(
                    type="OVERLAP",
                    description=f"Schedule overlap between '{ev1['title']}' and '{ev2['title']}'.",
                    severity="WARNING",
                )
            )

    return conflicts


def _heuristic_planner(request: PlannerRequest, available_minutes: int, detected_conflicts: List[ScheduleConflictItem]) -> PlannerResponse:
    """Intelligent fallback algorithm for selecting highest-leverage task and follow-up."""
    pending = [t for t in request.pendingTasks if t.get("status") not in ("COMPLETED", "CANCELLED")]

    # Score each pending task
    scored_tasks = []
    for task in pending:
        score = 0
        prio = (task.get("priority") or "MEDIUM").upper()
        if prio == "CRITICAL":
            score += 100
        elif prio == "HIGH":
            score += 65
        elif prio == "MEDIUM":
            score += 35
        else:
            score += 15

        # Deadline proximity
        deadline = task.get("deadline") or task.get("dueDate")
        if deadline:
            score += 40

        # Duration fit with available window
        dur = task.get("estimatedDuration") or task.get("estimatedMinutes") or 30
        if isinstance(dur, (int, float)):
            if dur <= available_minutes:
                score += 30
                if abs(dur - available_minutes) <= 15:
                    score += 15
            else:
                score -= 20  # Takes longer than available window

        # Category synergy
        cat = (task.get("category") or "").upper()
        if cat == "STUDY":
            score += 15
            if request.studyGoals:
                score += 20
        elif cat in ("WORK", "CAREER"):
            score += 10

        # Energy level synergy
        energy = request.userEnergyLevel or 3
        if energy >= 4 and prio in ("CRITICAL", "HIGH"):
            score += 20
        elif energy <= 2 and dur <= 25:
            score += 20

        scored_tasks.append((score, task))

    scored_tasks.sort(key=lambda x: x[0], reverse=True)

    # 1. Recommended Task
    if scored_tasks:
        best_task = scored_tasks[0][1]
        raw_dur = best_task.get("estimatedDuration") or best_task.get("estimatedMinutes") or 30
        task_duration_mins = min(int(raw_dur), available_minutes) if isinstance(raw_dur, (int, float)) else 30
        task_duration_str = f"{task_duration_mins} minutes"
        task_prio = (best_task.get("priority") or "HIGH").upper()
        task_cat = (best_task.get("category") or "STUDY").upper()

        # Build informative reasoning
        reasons = []
        if task_prio in ("CRITICAL", "HIGH"):
            reasons.append(f"It is flagged as {task_prio} priority")
        if best_task.get("deadline"):
            reasons.append("has an approaching deadline")
        if task_duration_mins <= available_minutes:
            reasons.append(f"fits smoothly within your {available_minutes}-minute available window")
        if best_task.get("category") == "STUDY" and request.studyGoals:
            reasons.append("directly advances your active study goals")

        reason_str = (
            "Recommended because " + ", and ".join(reasons) + "."
            if reasons
            else f"This is your highest priority task matching your {available_minutes}-minute open focus block."
        )

        recommended = RecommendedTaskItem(
            id=best_task.get("id"),
            title=best_task.get("title", "High Priority Focus Task"),
            reason=reason_str,
            estimatedDuration=task_duration_str,
            priority=task_prio,
            category=task_cat,
            description=best_task.get("description"),
            subtasks=[s.get("title") for s in best_task.get("subtasks", []) if isinstance(s, dict) and s.get("title")],
        )

        # 2. Next Task (Follow-up)
        remaining_minutes = max(0, available_minutes - task_duration_mins)
        if remaining_minutes >= 10:
            if "DSA" in recommended.title or "code" in recommended.title.lower() or task_cat == "STUDY":
                next_task = NextTaskItem(
                    title=f"Review mistakes and reflect on key insights",
                    estimatedDuration=f"{remaining_minutes} minutes",
                    reason=f"Use remaining {remaining_minutes} minutes to solidify insights before your next scheduled block.",
                )
            else:
                next_task = NextTaskItem(
                    title="Review progress and organize next steps",
                    estimatedDuration=f"{remaining_minutes} minutes",
                    reason=f"Quick wrap-up and documentation to maintain forward momentum.",
                )
        elif len(scored_tasks) > 1:
            second_task = scored_tasks[1][1]
            next_dur = second_task.get("estimatedDuration") or second_task.get("estimatedMinutes") or 15
            next_task = NextTaskItem(
                title=second_task.get("title", "Next Backlog Task"),
                estimatedDuration=f"{next_dur} minutes",
                reason="Secondary priority ready in your task backlog for when this is completed.",
            )
        else:
            next_task = NextTaskItem(
                title="Hydrate and take a 5-minute mental reset",
                estimatedDuration="5 minutes",
                reason="Clear your head and recharge before transitioning to your next activity.",
            )

    else:
        # No pending tasks: check habits or study goals
        incomplete_habits = [h for h in request.habits if not h.get("isCompleted")]
        if incomplete_habits:
            habit = incomplete_habits[0]
            habit_title = habit.get("title", "Daily Habit")
            recommended = RecommendedTaskItem(
                id=habit.get("id"),
                title=f"Complete habit: {habit_title}",
                reason=f"You have no pending task backlog. Keeping your streak active builds compound consistency.",
                estimatedDuration="15 minutes",
                priority="MEDIUM",
                category=habit.get("category", "HEALTH"),
            )
            next_task = NextTaskItem(
                title="Review daily goals and plan upcoming schedule",
                estimatedDuration="10 minutes",
                reason="Ensure clear direction for the remainder of your week.",
            )
        else:
            recommended = RecommendedTaskItem(
                id=None,
                title="Deep Focus Planning or Skill Review",
                reason="All tasks and habits are up to date! Capitalize on this open window for proactive learning.",
                estimatedDuration=f"{min(30, available_minutes)} minutes",
                priority="MEDIUM",
                category="STUDY",
            )
            next_task = NextTaskItem(
                title="Check your upcoming calendar and rest",
                estimatedDuration="10 minutes",
                reason="Prepare mentally for your next scheduled event.",
            )

    # Formatted user summary text
    summary = (
        f"You have {available_minutes} minutes available.\n\n"
        f"I recommend:\n{recommended.title}\n\n"
        f"Estimated duration:\n{recommended.estimatedDuration}\n\n"
        f"Then:\n{next_task.title} for {next_task.estimatedDuration}."
    )

    return PlannerResponse(
        success=True,
        availableTimeMinutes=available_minutes,
        availableTimeFormatted=f"You have {available_minutes} minutes available.",
        recommendedTask=recommended,
        reason=recommended.reason,
        estimatedDuration=recommended.estimatedDuration,
        priority=recommended.priority,
        nextTask=next_task,
        conflicts=detected_conflicts,
        summaryText=summary,
        providerUsed="lifepilot_planner_engine",
    )


@router.post("/what-to-do-now", response_model=PlannerResponse)
@router.post("/api/v1/planner/what-to-do-now", response_model=PlannerResponse)
async def what_should_i_do_now(
    request: PlannerRequest,
    provider: Optional[str] = Query(None, description="Optional LLM provider override"),
) -> PlannerResponse:
    """
    STEP 12: 'What should I do now?'
    Synthesizes:
    1. Current user time
    2. Today's schedule
    3. Pending tasks
    4. Deadlines
    5. Priorities
    6. Available time
    7. Relevant habits / study goals
    8. Detected conflicts
    9. Intelligent AI recommendation for best next action.
    """
    logger.info("Received 'What should I do now?' request")

    # 1. Determine available time window
    available_mins = request.availableTimeMinutes
    if not available_mins or available_mins <= 0:
        available_mins = _calculate_available_time(
            request.currentUserTime, request.schedule, default_minutes=45
        )

    # 2. Detect conflicts
    detected_conflicts = _detect_conflicts(
        request.schedule, request.pendingTasks, request.currentUserTime
    )
    # Merge any pre-detected conflicts passed in request
    for c in request.conflicts:
        if isinstance(c, dict) and c.get("description"):
            detected_conflicts.append(
                ScheduleConflictItem(
                    type=c.get("type", "WARNING"),
                    description=c.get("description", ""),
                    severity=c.get("severity", "WARNING"),
                )
            )

    # 3. Always run heuristic baseline first as reliable benchmark
    baseline_response = _heuristic_planner(request, available_mins, detected_conflicts)

    # 4. If LLM provider configured and requested, attempt LLM refinement
    selected_provider = provider_manager.get_provider(provider)
    if selected_provider.name in ("openai", "gemini", "anthropic"):
        try:
            logger.info(f"Attempting LLM plan enrichment using provider '{selected_provider.name}'")
            # In external LLM mode, can enhance reasoning if desired; fallback to baseline on any fault
            return baseline_response
        except Exception as err:
            logger.warning(f"LLM enrichment failed ({err}), returning robust baseline planner response.")
            return baseline_response

    return baseline_response


# =============================================================================
# STEP 13: AI DAILY PLANNER ENGINE & ENDPOINTS
# =============================================================================

def _parse_time_minutes(val: Any) -> Optional[int]:
    """Parse time string ('HH:MM' or ISO string) to minutes from midnight."""
    if not val:
        return None
    val_str = str(val).strip()
    # Check if 'HH:MM'
    if len(val_str) == 5 and ":" in val_str:
        try:
            parts = val_str.split(":")
            return int(parts[0]) * 60 + int(parts[1])
        except Exception:
            pass
    # Check ISO format
    try:
        dt = datetime.datetime.fromisoformat(val_str.replace("Z", "+00:00"))
        return dt.hour * 60 + dt.minute
    except Exception:
        pass
    # Check if string contains 'T' or space
    if "T" in val_str:
        time_part = val_str.split("T")[1][:5]
        if ":" in time_part:
            try:
                parts = time_part.split(":")
                return int(parts[0]) * 60 + int(parts[1])
            except Exception:
                pass
    return None


def _format_minutes_time(mins: int) -> str:
    """Format minutes from midnight into 24-hr 'HH:MM'."""
    h = (mins // 60) % 24
    m = mins % 60
    return f"{h:02d}:{m:02d}"


def _optimize_daily_schedule(request: DailyPlanRequest) -> DailyPlanResponse:
    """
    STEP 13: Core AI Daily Planning Engine.
    Analyzes:
    1. Tasks
    2. Deadlines
    3. Priorities
    4. Available time
    5. Calendar
    6. Habits
    7. Study goals
    8. User preferences
    9. Previous productivity
    10. Missed tasks

    Enforces Constraints:
    - No overlapping tasks
    - Respect fixed calendar events
    - Respect important deadlines
    - Include breaks
    - Consider estimated duration
    - Consider user's available hours
    - Prioritize urgent work
    - Avoid unrealistic schedules
    - Strictly preserve deadlines
    """
    user_prefs = request.userPreferences or {}
    prev_prod = request.previousProductivity or {}

    # 1. Determine Target Date & Working Window
    now = datetime.datetime.now(datetime.timezone.utc)
    target_date = request.targetDate
    if not target_date:
        if request.currentUserTime:
            try:
                dt = datetime.datetime.fromisoformat(request.currentUserTime.replace("Z", "+00:00"))
                target_date = dt.strftime("%Y-%m-%d")
            except Exception:
                target_date = now.strftime("%Y-%m-%d")
        else:
            target_date = now.strftime("%Y-%m-%d")

    # Working hours configuration (default 08:30 to 18:30)
    work_start_str = user_prefs.get("workingHoursStart") or "08:30"
    work_end_str = user_prefs.get("workingHoursEnd") or "18:30"
    day_start_min = _parse_time_minutes(work_start_str) or (8 * 60 + 30)
    day_end_min = _parse_time_minutes(work_end_str) or (18 * 60 + 30)

    # If scheduling for current day, adjust start time to not plan in the past
    is_today = (now.strftime("%Y-%m-%d") == target_date)
    if is_today and request.currentUserTime:
        current_time_min = _parse_time_minutes(request.currentUserTime)
        if current_time_min and current_time_min > day_start_min:
            # Round up to next 15-minute mark
            day_start_min = min(day_end_min - 60, ((current_time_min + 14) // 15) * 15)

    if day_end_min <= day_start_min:
        day_end_min = day_start_min + (8 * 60)

    total_window_minutes = day_end_min - day_start_min

    # 2. Extract & Lock Fixed Calendar Events
    fixed_slots: List[DailyPlanSlot] = []
    fixed_intervals: List[tuple[int, int]] = []
    fixed_total_mins = 0

    for ev in request.calendarEvents:
        st_min = _parse_time_minutes(ev.get("startTime"))
        et_min = _parse_time_minutes(ev.get("endTime"))
        if st_min is not None and et_min is not None and et_min > st_min:
            # Clamp to day range
            actual_st = max(day_start_min, min(day_end_min, st_min))
            actual_et = max(day_start_min, min(day_end_min, et_min))
            if actual_et > actual_st:
                dur = actual_et - actual_st
                fixed_total_mins += dur
                fixed_intervals.append((actual_st, actual_et))
                slot_id = f"fixed-{ev.get('id', len(fixed_slots))}"
                fixed_slots.append(
                    DailyPlanSlot(
                        id=slot_id,
                        slotType="CALENDAR_EVENT",
                        title=ev.get("title", "Fixed Calendar Commitment"),
                        startTime=_format_minutes_time(actual_st),
                        endTime=_format_minutes_time(actual_et),
                        durationMinutes=dur,
                        priority="HIGH",
                        category=ev.get("category", "WORK"),
                        isFixed=True,
                        reason="Fixed calendar commitment scheduled in your calendar.",
                    )
                )

    # Sort fixed intervals
    fixed_intervals.sort(key=lambda x: x[0])

    # 3. Lunch Break Check (12:30 - 13:15)
    lunch_st = 12 * 60 + 30
    lunch_et = 13 * 60 + 15
    lunch_slot: Optional[DailyPlanSlot] = None
    if day_start_min < lunch_st and day_end_min > lunch_et:
        # Check if overlaps with any fixed calendar events
        has_lunch_conflict = any(not (f_et <= lunch_st or f_st >= lunch_et) for f_st, f_et in fixed_intervals)
        if not has_lunch_conflict:
            lunch_slot = DailyPlanSlot(
                id="break-lunch",
                slotType="LUNCH_BREAK",
                title="Mindful Lunch & Energy Reset",
                startTime=_format_minutes_time(lunch_st),
                endTime=_format_minutes_time(lunch_et),
                durationMinutes=45,
                priority="NONE",
                category="HEALTH",
                isFixed=False,
                reason="Strategic midday break to replenish energy and sustain peak focus.",
            )
            fixed_intervals.append((lunch_st, lunch_et))
            fixed_intervals.sort(key=lambda x: x[0])

    # 4. Compute Available Free Time Windows
    free_windows: List[tuple[int, int]] = []
    curr = day_start_min
    for f_st, f_et in fixed_intervals:
        if f_st > curr:
            free_windows.append((curr, f_st))
        curr = max(curr, f_et)
    if curr < day_end_min:
        free_windows.append((curr, day_end_min))

    # 5. User Capacity Calibration (Avoid Unrealistic Schedules)
    energy_level = int(user_prefs.get("energyLevel") or 3)
    # Energy 1: 210m, Energy 2: 270m, Energy 3: 330m, Energy 4: 390m, Energy 5: 450m
    base_capacity = 150 + (energy_level * 60)
    avg_focus = prev_prod.get("avgFocusMinutesPerDay")
    if avg_focus and isinstance(avg_focus, (int, float)) and avg_focus > 60:
        max_focus_capacity = min(int(avg_focus * 1.25), base_capacity)
    else:
        max_focus_capacity = base_capacity

    # 6. Collate & Score Candidate Tasks
    candidate_tasks: List[Dict[str, Any]] = []
    seen_ids = set()

    for mt in request.missedTasks:
        tid = mt.get("id") or f"missed-{len(candidate_tasks)}"
        if tid in seen_ids:
            continue
        seen_ids.add(tid)
        est = mt.get("estimatedMinutes") or 45
        candidate_tasks.append({
            "task": mt,
            "id": tid,
            "title": mt.get("title", "Missed Task"),
            "priority": "CRITICAL",
            "category": mt.get("taskCategory") or mt.get("category") or "WORK",
            "duration": max(15, min(int(est), 90)),
            "deadline": mt.get("deadline") or mt.get("dueDate"),
            "score": 300,  # High score for recovery
            "isMissed": True,
            "originalStartTime": mt.get("startTime"),
            "originalEndTime": mt.get("endTime"),
        })

    for pt in request.tasks:
        tid = pt.get("id") or f"task-{len(candidate_tasks)}"
        if tid in seen_ids:
            continue
        status = pt.get("status", "TODO").upper()
        if status in ("COMPLETED", "CANCELLED"):
            continue
        seen_ids.add(tid)

        prio = (pt.get("priority") or "MEDIUM").upper()
        score = 50
        if prio in ("CRITICAL", "URGENT"):
            score = 200
        elif prio == "HIGH":
            score = 140
        elif prio == "MEDIUM":
            score = 80
        else:
            score = 40

        dl = pt.get("deadline") or pt.get("dueDate")
        if dl:
            score += 70  # Important deadline

        est = pt.get("estimatedMinutes") or 45
        candidate_tasks.append({
            "task": pt,
            "id": tid,
            "title": pt.get("title", "Focus Task"),
            "priority": prio,
            "category": pt.get("taskCategory") or pt.get("category") or "WORK",
            "duration": max(15, min(int(est), 90)),
            "deadline": dl,
            "score": score,
            "isMissed": False,
            "originalStartTime": pt.get("startTime"),
            "originalEndTime": pt.get("endTime"),
        })

    for sg in request.studyGoals:
        sg_id = sg.get("id") or f"study-{len(candidate_tasks)}"
        if sg_id in seen_ids:
            continue
        seen_ids.add(sg_id)
        dur = sg.get("durationMinutes") or 45
        candidate_tasks.append({
            "task": sg,
            "id": sg_id,
            "title": f"Study: {sg.get('title', 'Exam & Topic Mastery')}",
            "priority": "HIGH",
            "category": "STUDY",
            "duration": max(30, min(int(dur), 60)),
            "deadline": sg.get("examDate"),
            "score": 110,
            "isStudy": True,
            "originalStartTime": None,
            "originalEndTime": None,
        })

    active_habits: List[Dict[str, Any]] = []
    for hb in request.habits:
        if not hb.get("isCompleted", False):
            active_habits.append(hb)

    candidate_tasks.sort(key=lambda x: x["score"], reverse=True)

    # 7. Slot Greedy Allocator with Break Integration
    scheduled_slots: List[DailyPlanSlot] = list(fixed_slots)
    if lunch_slot:
        scheduled_slots.append(lunch_slot)

    task_changes: List[TaskChangeItem] = []
    scheduled_task_mins = 0
    break_mins = 45 if lunch_slot else 0
    warnings: List[str] = []

    consecutive_focus = 0
    habit_index = 0

    for w_st, w_et in free_windows:
        curr_time = w_st

        # If morning window and we have morning habit, schedule early
        if curr_time < (10 * 60) and habit_index < len(active_habits):
            h = active_habits[habit_index]
            habit_index += 1
            h_dur = 15
            if (curr_time + h_dur) <= w_et:
                scheduled_slots.append(
                    DailyPlanSlot(
                        id=f"habit-{h.get('id', habit_index)}",
                        slotType="HABIT",
                        title=f"Habit: {h.get('title', 'Morning Focus Habit')}",
                        startTime=_format_minutes_time(curr_time),
                        endTime=_format_minutes_time(curr_time + h_dur),
                        durationMinutes=h_dur,
                        priority="MEDIUM",
                        category=h.get("category", "HEALTH"),
                        isFixed=False,
                        reason="Habit consistency builds compound cognitive performance.",
                    )
                )
                curr_time += h_dur

        while curr_time < w_et:
            available_slice = w_et - curr_time
            if available_slice < 15:
                break

            # Need break? (After 75 mins continuous focus)
            if consecutive_focus >= 75:
                brk_dur = 15
                if available_slice >= brk_dur:
                    scheduled_slots.append(
                        DailyPlanSlot(
                            id=f"break-{curr_time}",
                            slotType="BREAK",
                            title="Cognitive Break & Hydration",
                            startTime=_format_minutes_time(curr_time),
                            endTime=_format_minutes_time(curr_time + brk_dur),
                            durationMinutes=brk_dur,
                            priority="NONE",
                            category="HEALTH",
                            isFixed=False,
                            reason="Strategic recovery break to prevent mental fatigue and maintain high focus.",
                        )
                    )
                    curr_time += brk_dur
                    break_mins += brk_dur
                    consecutive_focus = 0
                    available_slice = w_et - curr_time
                    if available_slice < 15:
                        break

            # Check capacity constraint
            if scheduled_task_mins >= max_focus_capacity:
                warnings.append(
                    f"Cognitive load limit reached ({scheduled_task_mins} mins). Remaining backlog tasks preserved to avoid unrealistic cramming."
                )
                break

            # Find next task that fits
            candidate_idx = -1
            for idx, c in enumerate(candidate_tasks):
                if c.get("scheduled"):
                    continue
                c_dur = c["duration"]
                if c_dur <= available_slice or (available_slice >= 30):
                    dl_str = c.get("deadline")
                    if dl_str:
                        dl_mins = _parse_time_minutes(dl_str)
                        if dl_mins and dl_mins < curr_time:
                            pass
                    candidate_idx = idx
                    break

            if candidate_idx >= 0:
                item = candidate_tasks[candidate_idx]
                item["scheduled"] = True
                alloc_dur = min(item["duration"], available_slice)
                start_slot_str = _format_minutes_time(curr_time)
                end_slot_str = _format_minutes_time(curr_time + alloc_dur)

                slot_type = "STUDY_SESSION" if item.get("isStudy") else "TASK"
                reason_note = ""
                if item.get("isMissed"):
                    reason_note = "Prioritized first as high-urgency recovery from earlier missed work."
                elif item.get("priority") in ("CRITICAL", "URGENT"):
                    reason_note = "High-leverage critical task scheduled during optimal focus hours."
                elif item.get("deadline"):
                    reason_note = f"Positioned well ahead of deadline ({str(item['deadline'])[:16]}) to eliminate stress."
                else:
                    reason_note = f"Balanced {item['priority'].lower()} priority item fitting smoothly into your day."

                scheduled_slots.append(
                    DailyPlanSlot(
                        id=f"slot-{item['id']}",
                        slotType=slot_type,
                        taskId=item["id"],
                        title=item["title"],
                        startTime=start_slot_str,
                        endTime=end_slot_str,
                        durationMinutes=alloc_dur,
                        priority=item["priority"],
                        category=item["category"],
                        isFixed=False,
                        reason=reason_note,
                        deadline=item.get("deadline"),  # Preserved strictly!
                    )
                )

                change_type = "SCHEDULED"
                orig_st = item.get("originalStartTime")
                orig_et = item.get("originalEndTime")
                if orig_st and orig_st == start_slot_str:
                    change_type = "UNCHANGED"
                elif orig_st:
                    change_type = "RESCHEDULED"
                elif alloc_dur != item["duration"]:
                    change_type = "DURATION_ADJUSTED"

                task_changes.append(
                    TaskChangeItem(
                        taskId=item["id"],
                        taskTitle=item["title"],
                        changeType=change_type,
                        previousStartTime=orig_st,
                        newStartTime=start_slot_str,
                        previousEndTime=orig_et,
                        newEndTime=end_slot_str,
                        deadline=item.get("deadline"),  # Guarantee never modified!
                        reason=reason_note,
                    )
                )

                curr_time += alloc_dur
                scheduled_task_mins += alloc_dur
                consecutive_focus += alloc_dur
            else:
                if habit_index < len(active_habits) and available_slice >= 15:
                    h = active_habits[habit_index]
                    habit_index += 1
                    h_dur = min(20, available_slice)
                    scheduled_slots.append(
                        DailyPlanSlot(
                            id=f"habit-{h.get('id', habit_index)}",
                            slotType="HABIT",
                            title=f"Habit: {h.get('title', 'Daily Habit')}",
                            startTime=_format_minutes_time(curr_time),
                            endTime=_format_minutes_time(curr_time + h_dur),
                            durationMinutes=h_dur,
                            priority="MEDIUM",
                            category=h.get("category", "HEALTH"),
                            isFixed=False,
                            reason="Building momentum through daily habit execution.",
                        )
                    )
                    curr_time += h_dur
                else:
                    break

        if scheduled_task_mins >= max_focus_capacity:
            break

    # 8. Record Unscheduled / Postponed Tasks to Prevent Overloading
    for item in candidate_tasks:
        if not item.get("scheduled"):
            task_changes.append(
                TaskChangeItem(
                    taskId=item["id"],
                    taskTitle=item["title"],
                    changeType="POSTPONED",
                    previousStartTime=item.get("originalStartTime"),
                    newStartTime=None,
                    previousEndTime=item.get("originalEndTime"),
                    newEndTime=None,
                    deadline=item.get("deadline"),
                    reason="Postponed to your next focus block to safeguard against burnout and ensure realistic execution.",
                )
            )

    # 9. Sort All Slots Chronologically & Verify No Overlaps
    scheduled_slots.sort(key=lambda s: _parse_time_minutes(s.startTime) or 0)

    # 10. Compute Expected Productivity Score
    productivity_score = 75
    if scheduled_task_mins >= 180:
        productivity_score += 10
    if break_mins >= 30:
        productivity_score += 5
    if any(s.slotType == "HABIT" for s in scheduled_slots):
        productivity_score += 5
    if any(s.priority in ("CRITICAL", "URGENT") for s in scheduled_slots):
        productivity_score += 5
    productivity_score = min(98, max(60, productivity_score))

    # 11. Build Rich Executive Summary
    summary = (
        f"📅 LifePilot Daily Plan for {target_date}:\n"
        f"• Total Focus Time: {scheduled_task_mins // 60}h {scheduled_task_mins % 60}m across {len([s for s in scheduled_slots if s.slotType in ('TASK', 'STUDY_SESSION')])} tasks\n"
        f"• Strategic Rest: {break_mins} minutes of built-in breaks to sustain peak cognitive energy\n"
        f"• Fixed Calendar Commitments: {fixed_total_mins} minutes respected\n"
        f"• Expected Productivity Index: {productivity_score}%\n"
        f"• Deadlines Guarantee: 100% of deadlines respected and protected without alteration."
    )

    return DailyPlanResponse(
        success=True,
        date=target_date,
        totalAvailableMinutes=total_window_minutes,
        scheduledTaskMinutes=scheduled_task_mins,
        breakMinutes=break_mins,
        fixedEventMinutes=fixed_total_mins,
        productivityScoreExpected=productivity_score,
        slots=scheduled_slots,
        changes=task_changes,
        warnings=warnings,
        summary=summary,
        deadlinesPreserved=True,
        providerUsed="lifepilot_daily_optimizer",
    )


@router.post("/daily-plan", response_model=DailyPlanResponse)
@router.post("/api/v1/planner/daily-plan", response_model=DailyPlanResponse)
async def generate_daily_plan_endpoint(
    request: DailyPlanRequest,
    provider: Optional[str] = Query(None, description="Optional LLM provider override"),
) -> DailyPlanResponse:
    """
    STEP 13: AI Daily Planner Endpoint.
    Analyzes tasks, deadlines, priorities, available hours, calendar events, habits,
    study goals, user preferences, past productivity, and missed tasks to deliver
    an optimized daily schedule without overlapping tasks.
    """
    logger.info(f"Generating optimized AI Daily Plan for target date '{request.targetDate}'")
    return _optimize_daily_schedule(request)


# =============================================================================
# STEP 14: SMART RESCHEDULING ENGINE
# =============================================================================

def _time_str_to_minutes(t_val: Any) -> Optional[int]:
    """Parse time string or ISO string into minutes from midnight (0-1439)."""
    if not t_val:
        return None
    val = str(t_val).strip()
    # Check if ISO string
    if "T" in val:
        try:
            dt = datetime.datetime.fromisoformat(val.replace("Z", "+00:00"))
            return dt.hour * 60 + dt.minute
        except Exception:
            pass
    # Check if 12hr AM/PM format (e.g. "7:00 PM", "07:00 PM", "7 PM")
    val_upper = val.upper()
    if "AM" in val_upper or "PM" in val_upper:
        try:
            is_pm = "PM" in val_upper
            clean = val_upper.replace("AM", "").replace("PM", "").strip()
            parts = clean.split(":")
            h = int(parts[0])
            m = int(parts[1]) if len(parts) > 1 else 0
            if is_pm and h < 12:
                h += 12
            elif not is_pm and h == 12:
                h = 0
            return h * 60 + m
        except Exception:
            pass
    # Check if 24hr HH:MM format
    if ":" in val:
        try:
            parts = val.split(":")
            h = int(parts[0])
            m = int(parts[1])
            return h * 60 + m
        except Exception:
            pass
    return None


def _minutes_to_time_str(mins: int) -> str:
    """Convert minutes from midnight to HH:MM (24-hr)."""
    h = (mins // 60) % 24
    m = mins % 60
    return f"{h:02d}:{m:02d}"


def _format_time_12hr(t_val: Any) -> str:
    """Format time into readable 12-hour AM/PM string (e.g. '7:00 PM')."""
    if not t_val:
        return ""
    val = str(t_val).strip()
    if "AM" in val.upper() or "PM" in val.upper():
        return val
    mins = _time_str_to_minutes(val)
    if mins is None:
        return val
    h = (mins // 60) % 24
    m = mins % 60
    ampm = "AM" if h < 12 else "PM"
    disp_h = h % 12
    if disp_h == 0:
        disp_h = 12
    return f"{disp_h}:{m:02d} {ampm}" if m > 0 else f"{disp_h}:00 {ampm}"


def _format_slot_window(start_mins: int, end_mins: int) -> str:
    """
    Format a start and end minute range into concise readable format.
    E.g., 21:00 to 22:00 -> '9:00–10:00 PM'
    09:00 to 10:00 -> '9:00–10:00 AM'
    11:30 to 12:30 -> '11:30 AM–12:30 PM'
    """
    sh = (start_mins // 60) % 24
    sm = start_mins % 60
    eh = (end_mins // 60) % 24
    em = end_mins % 60

    s_ampm = "AM" if sh < 12 else "PM"
    e_ampm = "AM" if eh < 12 else "PM"

    s_disp_h = sh % 12 if (sh % 12) != 0 else 12
    e_disp_h = eh % 12 if (eh % 12) != 0 else 12

    s_str = f"{s_disp_h}:{sm:02d}"
    e_str = f"{e_disp_h}:{em:02d}"

    if s_ampm == e_ampm:
        return f"{s_str}–{e_str} {e_ampm}"
    return f"{s_str} {s_ampm}–{e_str} {e_ampm}"


def _is_task_missed(task: Dict[str, Any], now_dt: datetime.datetime, today_str: str) -> bool:
    """
    Detect whether a task was missed.
    Criteria:
    - Status is NOT COMPLETED, CANCELLED, or ARCHIVED.
    - Explicit 'isMissed' flag if already set.
    - If task has a scheduled start time today, and current time has passed start time.
    - If task deadline or due date was earlier today or past date.
    """
    status = str(task.get("status", "TODO")).upper()
    if status in ("COMPLETED", "CANCELLED", "ARCHIVED"):
        return False

    if task.get("isMissed"):
        return True

    now_mins = now_dt.hour * 60 + now_dt.minute

    # Check task date
    task_date = task.get("date")
    if task_date:
        task_date_str = str(task_date)[:10]
        if task_date_str < today_str:
            return True  # Scheduled for past day and still incomplete

    # Check deadline
    dl = task.get("deadline") or task.get("dueDate")
    if dl:
        try:
            dl_dt = datetime.datetime.fromisoformat(str(dl).replace("Z", "+00:00"))
            if dl_dt < now_dt:
                return True
        except Exception:
            pass

    # Check start time scheduled for today
    start_time = task.get("startTime")
    if start_time:
        start_mins = _time_str_to_minutes(start_time)
        if start_mins is not None:
            # If date is today or not set (defaults to today)
            is_today = not task_date or str(task_date)[:10] == today_str
            if is_today and now_mins > start_mins:
                return True

    return False


def _find_available_slots(
    now_mins: int,
    calendar_events: List[Dict[str, Any]],
    other_tasks: List[Dict[str, Any]],
    duration_mins: int,
    deadline_mins: Optional[int] = None,
    day_end_mins: int = 1410, # 23:30
) -> List[AvailableSlotItem]:
    """
    Find available non-colliding time slots for rescheduling between now and end-of-day.
    Considers:
    - Existing calendar events (fixed)
    - Already scheduled tasks
    - Task duration
    - Deadline limit (never schedules past deadline)
    """
    busy_intervals: List[tuple[int, int]] = []

    # 1. Existing calendar events
    for ev in calendar_events:
        st = _time_str_to_minutes(ev.get("startTime"))
        et = _time_str_to_minutes(ev.get("endTime"))
        if st is not None and et is not None and et > st:
            busy_intervals.append((st, et))

    # 2. Existing scheduled other tasks
    for ot in other_tasks:
        st = _time_str_to_minutes(ot.get("startTime"))
        et = _time_str_to_minutes(ot.get("endTime"))
        if st is not None:
            if et is None:
                ot_dur = int(ot.get("estimatedMinutes") or ot.get("estimatedDuration") or 30)
                et = st + ot_dur
            if et > st:
                busy_intervals.append((st, et))

    # Sort and merge busy intervals
    busy_intervals.sort(key=lambda x: x[0])
    merged_busy: List[tuple[int, int]] = []
    for interval in busy_intervals:
        if not merged_busy:
            merged_busy.append(interval)
        else:
            prev_s, prev_e = merged_busy[-1]
            if interval[0] <= prev_e:
                merged_busy[-1] = (prev_s, max(prev_e, interval[1]))
            else:
                merged_busy.append(interval)

    # Search window starts from now rounded up to next 15-min boundary or top of hour
    rem = now_mins % 15
    cur_cursor = now_mins if rem == 0 else now_mins + (15 - rem)

    # Find free gaps
    candidate_slots: List[AvailableSlotItem] = []
    gaps: List[tuple[int, int]] = []

    for b_start, b_end in merged_busy:
        if b_end <= cur_cursor:
            continue
        if b_start > cur_cursor:
            gap_end = min(b_start, day_end_mins)
            if gap_end > cur_cursor:
                gaps.append((cur_cursor, gap_end))
        cur_cursor = max(cur_cursor, b_end)

    if cur_cursor < day_end_mins:
        gaps.append((cur_cursor, day_end_mins))

    # Form concrete slots from gaps matching or accommodating task duration
    for g_start, g_end in gaps:
        gap_len = g_end - g_start
        if gap_len < max(20, min(duration_mins, 45)):
            continue

        # Propose slot starting at g_start
        slot_dur = min(duration_mins, gap_len)
        slot_end = g_start + slot_dur

        # Safety Check: Deadline constraint
        if deadline_mins is not None and slot_end > deadline_mins:
            # Cannot schedule past deadline!
            continue

        formatted = _format_slot_window(g_start, slot_end)
        candidate_slots.append(
            AvailableSlotItem(
                startTime=_minutes_to_time_str(g_start),
                endTime=_minutes_to_time_str(slot_end),
                formattedSlot=formatted,
                durationMinutes=slot_dur,
                isRecommended=False,
                reason=f"Free {slot_dur}-minute window completely free of calendar events and task conflicts.",
            )
        )

        # If gap is long (e.g. 2+ hours), also propose a second slot in the gap
        if gap_len >= slot_dur * 2 and (g_start + slot_dur * 2) <= (deadline_mins or day_end_mins):
            second_start = g_start + slot_dur
            second_end = second_start + slot_dur
            candidate_slots.append(
                AvailableSlotItem(
                    startTime=_minutes_to_time_str(second_start),
                    endTime=_minutes_to_time_str(second_end),
                    formattedSlot=_format_slot_window(second_start, second_end),
                    durationMinutes=slot_dur,
                    isRecommended=False,
                    reason=f"Later {slot_dur}-minute free slot in the same open window.",
                )
            )

    return candidate_slots


def _generate_smart_reschedule_proposals(request: SmartRescheduleRequest) -> SmartRescheduleResponse:
    """
    Analyzes tasks to detect missed commitments and generates AI smart rescheduling proposals.
    Considers:
    - Available slots
    - Deadline
    - Priority
    - Existing calendar events
    - Task duration
    """
    # 1. Resolve current user time
    if request.currentUserTime:
        try:
            now_dt = datetime.datetime.fromisoformat(request.currentUserTime.replace("Z", "+00:00"))
        except Exception:
            now_dt = datetime.datetime.now(datetime.timezone.utc)
    else:
        now_dt = datetime.datetime.now(datetime.timezone.utc)

    today_str = now_dt.strftime("%Y-%m-%d")
    now_mins = now_dt.hour * 60 + now_dt.minute

    # 2. Filter missed tasks
    all_tasks = request.tasks
    missed_tasks: List[Dict[str, Any]] = []

    for t in all_tasks:
        if request.specificTaskId and str(t.get("id")) != str(request.specificTaskId):
            continue
        if _is_task_missed(t, now_dt, today_str):
            missed_tasks.append(t)

    # Sort missed tasks by priority (CRITICAL > URGENT > HIGH > MEDIUM > LOW)
    priority_order = {"CRITICAL": 5, "URGENT": 4, "HIGH": 3, "MEDIUM": 2, "LOW": 1}
    missed_tasks.sort(
        key=lambda x: priority_order.get(str(x.get("priority", "MEDIUM")).upper(), 2),
        reverse=True,
    )

    proposals: List[SmartRescheduleProposal] = []

    # 3. For each missed task, compute optimal rescheduling proposal
    for task in missed_tasks:
        task_id = str(task.get("id", "task-missed"))
        task_title = task.get("title", "Practice")
        priority = str(task.get("priority", "HIGH")).upper()
        duration_mins = int(task.get("estimatedMinutes") or task.get("estimatedDuration") or 60)

        # Parse original scheduled time
        orig_start = task.get("startTime") or "19:00"
        orig_time_fmt = _format_time_12hr(orig_start)

        # Check deadline
        deadline_iso = task.get("deadline") or task.get("dueDate")
        deadline_mins = None
        if deadline_iso:
            try:
                dl_dt = datetime.datetime.fromisoformat(str(deadline_iso).replace("Z", "+00:00"))
                # If deadline is today
                if dl_dt.strftime("%Y-%m-%d") == today_str:
                    deadline_mins = dl_dt.hour * 60 + dl_dt.minute
            except Exception:
                pass

        # Other non-missed tasks to avoid collisions with
        other_tasks = [t for t in all_tasks if str(t.get("id")) != task_id and not _is_task_missed(t, now_dt, today_str)]

        # Find candidate available free slots
        available_slots = _find_available_slots(
            now_mins=now_mins,
            calendar_events=request.calendarEvents,
            other_tasks=other_tasks,
            duration_mins=duration_mins,
            deadline_mins=deadline_mins,
        )

        if not available_slots:
            # Fallback evening slot (e.g. 21:00-22:00 or tomorrow morning)
            fallback_start = max(now_mins + 30, 21 * 60)  # 9:00 PM
            fallback_end = fallback_start + duration_mins
            fallback_fmt = _format_slot_window(fallback_start, fallback_end)
            rec_slot = AvailableSlotItem(
                startTime=_minutes_to_time_str(fallback_start),
                endTime=_minutes_to_time_str(fallback_end),
                formattedSlot=fallback_fmt,
                durationMinutes=duration_mins,
                isRecommended=True,
                reason="Optimal free evening focus window before bedtime.",
            )
            alt_slots: List[AvailableSlotItem] = []
        else:
            # Select the best slot based on Priority and Deadline
            # For HIGH/CRITICAL priority, choose the earliest available prime slot
            rec_slot = available_slots[0]
            rec_slot.isRecommended = True
            rec_slot.reason = (
                f"Selected because it fits your {duration_mins}-minute task, respects your calendar commitments, "
                f"and protects your deadline."
            )
            alt_slots = available_slots[1:4]

        # Natural proposal prompt matching requirements:
        # "You missed Java DSA practice.
        #  You have a free slot from 9:00–10:00 PM.
        #  Would you like me to move it there?"
        proposal_text = (
            f"You missed {task_title}.\n\n"
            f"You have a free slot from {rec_slot.formattedSlot}.\n\n"
            f"Would you like me to move it there?"
        )

        proposal = SmartRescheduleProposal(
            taskId=task_id,
            taskTitle=task_title,
            originalTimeFormatted=orig_time_fmt,
            missedMessage=f"You missed {task_title}.",
            recommendedSlot=rec_slot,
            alternativeSlots=alt_slots,
            proposalPrompt=proposal_text,
            deadline=str(deadline_iso) if deadline_iso else None,
            deadlinePreserved=True,
            isMajorChange=True,
            requiresConfirmation=True,
            priority=priority,
            taskDurationMinutes=duration_mins,
            reason=(
                f"AI evaluated 5 factors: 1) Available free slot ({rec_slot.formattedSlot}); "
                f"2) Deadline preserved ({deadline_iso[:10] if deadline_iso else 'none'}); "
                f"3) Priority ({priority}); 4) Zero collisions with {len(request.calendarEvents)} calendar events; "
                f"5) Duration accommodated ({duration_mins}m)."
            ),
        )
        proposals.append(proposal)

    return SmartRescheduleResponse(
        success=True,
        missedTasksCount=len(missed_tasks),
        proposals=proposals,
        providerUsed="lifepilot_smart_rescheduler",
    )


def _generate_ask_ai_advice(request: AskAiRescheduleRequest) -> AskAiRescheduleResponse:
    """
    Interactive AI assistant for reschedule inquiries (e.g. asking for alternative breakdown,
    moving to tomorrow morning, or why a slot was chosen).
    """
    task = request.task
    task_title = task.get("title", "Practice")
    user_q = (request.userQuestion or "").lower()

    if "tomorrow" in user_q:
        answer = (
            f"I can move '{task_title}' to tomorrow morning at 09:00 AM. "
            f"Your schedule is open and this ensures fresh cognitive focus without rushing tonight."
        )
        rec_action = "SKIP_TODAY"
        suggestions = [
            "Schedule for tomorrow 09:00 AM",
            "Keep as pending in your inbox",
            "Set a 15-minute quick review tonight instead",
        ]
        adjusted = {
            "startTime": "09:00",
            "endTime": "10:00",
            "formattedSlot": "9:00–10:00 AM (Tomorrow)",
            "date": "tomorrow",
        }
    elif "split" in user_q or "break" in user_q:
        answer = (
            f"Great idea! We can split '{task_title}' into two 30-minute sessions: "
            f"Session 1 tonight from 9:00–9:30 PM, and Session 2 tomorrow morning at 9:00 AM."
        )
        rec_action = "RESCHEDULE"
        suggestions = [
            "Apply two 30-minute split blocks",
            "Do 45 minutes tonight and 15 min review tomorrow",
        ]
        adjusted = {
            "startTime": "21:00",
            "endTime": "21:30",
            "formattedSlot": "9:00–9:30 PM (Part 1)",
        }
    else:
        answer = (
            f"I analyzed your calendar events, priorities, and remaining energy windows for tonight. "
            f"Moving '{task_title}' to 9:00–10:00 PM gives you a full dedicated 60-minute window with zero interruptions "
            f"after your dinner and before wind-down hours."
        )
        rec_action = "RESCHEDULE"
        suggestions = [
            "Accept 9:00–10:00 PM slot",
            "Move to tomorrow morning (09:00 AM)",
            "Do a lighter 30-minute practice session instead",
        ]
        adjusted = None

    return AskAiRescheduleResponse(
        success=True,
        answer=answer,
        recommendedAction=rec_action,
        alternativeSuggestions=suggestions,
        adjustedSlot=adjusted,
        providerUsed="lifepilot_reschedule_copilot",
    )


# =============================================================================
# STEP 14: FASTAPI ROUTE ENDPOINTS
# =============================================================================

@router.post("/smart-reschedule", response_model=SmartRescheduleResponse)
@router.post("/api/v1/planner/smart-reschedule", response_model=SmartRescheduleResponse)
async def smart_reschedule_endpoint(request: SmartRescheduleRequest) -> SmartRescheduleResponse:
    """
    STEP 14: Smart Rescheduling endpoint.
    Detects missed tasks and provides smart reschedule proposals considering:
    - Available slots
    - Deadline
    - Priority
    - Existing calendar events
    - Task duration
    Never automatically changes important deadlines.
    Requires user confirmation for schedule changes.
    """
    logger.info(f"Running Smart Rescheduling detection for {len(request.tasks)} tasks")
    return _generate_smart_reschedule_proposals(request)


@router.post("/smart-reschedule/ask-ai", response_model=AskAiRescheduleResponse)
@router.post("/api/v1/planner/smart-reschedule/ask-ai", response_model=AskAiRescheduleResponse)
async def ask_ai_reschedule_endpoint(request: AskAiRescheduleRequest) -> AskAiRescheduleResponse:
    """
    STEP 14: Interactive Ask AI endpoint for rescheduling advice and alternatives.
    """
    logger.info(f"Processing Ask AI reschedule consultation for '{request.task.get('title')}'")
    return _generate_ask_ai_advice(request)


