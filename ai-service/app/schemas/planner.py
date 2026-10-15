from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class RecommendedTaskItem(BaseModel):
    id: Optional[str] = Field(None, description="Task ID if mapped from existing pending tasks")
    title: str = Field(..., description="Actionable title of the recommended task")
    reason: str = Field(..., description="Clear explanation why this is the highest leverage action now")
    estimatedDuration: str = Field(..., description="Estimated duration (e.g. '30 minutes')")
    priority: str = Field("HIGH", description="Priority level: CRITICAL, HIGH, MEDIUM, LOW")
    category: str = Field("OTHER", description="Category: STUDY, WORK, HEALTH, FITNESS, PERSONAL, OTHER")
    description: Optional[str] = Field(None, description="Optional description or details")
    subtasks: List[str] = Field(default_factory=list, description="Subtasks or steps")


class NextTaskItem(BaseModel):
    title: str = Field(..., description="Actionable follow-up task title")
    estimatedDuration: str = Field(..., description="Estimated duration for follow-up (e.g. '15 minutes')")
    reason: str = Field(..., description="Why this follows the recommended task")


class ScheduleConflictItem(BaseModel):
    type: str = Field(..., description="Type of conflict: OVERLAP, OVERDUE_DEADLINE, TIME_CRUNCH")
    description: str = Field(..., description="Human-readable description of the detected conflict")
    severity: str = Field("WARNING", description="WARNING, CRITICAL, INFO")


class PlannerRequest(BaseModel):
    currentUserTime: Optional[str] = Field(None, description="Current user timestamp (ISO 8601)")
    timezone: Optional[str] = Field("UTC", description="User's local timezone")
    availableTimeMinutes: Optional[int] = Field(None, description="Calculated minutes available before next event")
    schedule: List[Dict[str, Any]] = Field(default_factory=list, description="Today's scheduled calendar items")
    pendingTasks: List[Dict[str, Any]] = Field(default_factory=list, description="User's pending tasks")
    deadlines: List[Dict[str, Any]] = Field(default_factory=list, description="Impending deadlines and exams")
    habits: List[Dict[str, Any]] = Field(default_factory=list, description="Relevant habits and streaks")
    studyGoals: List[Dict[str, Any]] = Field(default_factory=list, description="Active study plans, topics, or goals")
    conflicts: List[Dict[str, Any]] = Field(default_factory=list, description="Detected schedule conflicts")
    userEnergyLevel: Optional[int] = Field(3, description="User's energy level (1-5)")


class PlannerResponse(BaseModel):
    success: bool = Field(True, description="Whether planning succeeded")
    availableTimeMinutes: int = Field(..., description="Calculated free time window in minutes")
    availableTimeFormatted: str = Field(..., description="E.g. 'You have 45 minutes available.'")
    recommendedTask: RecommendedTaskItem = Field(..., description="Top recommended task")
    reason: str = Field(..., description="Primary reason for this recommendation")
    estimatedDuration: str = Field(..., description="Duration string, e.g. '30 minutes'")
    priority: str = Field(..., description="Priority string, e.g. 'HIGH'")
    nextTask: NextTaskItem = Field(..., description="Follow-up task to do after the recommended task")
    conflicts: List[ScheduleConflictItem] = Field(default_factory=list, description="Detected conflicts")
    summaryText: str = Field(..., description="Formatted user-friendly recommendation summary")
    providerUsed: str = Field(..., description="LLM provider or planner engine used")


# =============================================================================
# STEP 13: AI DAILY PLANNER SCHEMAS
# =============================================================================

class DailyPlanSlot(BaseModel):
    id: str = Field(..., description="Unique ID for this slot")
    slotType: str = Field(
        ...,
        description="TASK, CALENDAR_EVENT, HABIT, STUDY_SESSION, BREAK, LUNCH_BREAK, REVIEW",
    )
    taskId: Optional[str] = Field(None, description="Associated task ID if applicable")
    title: str = Field(..., description="Title of the scheduled item or break")
    startTime: str = Field(..., description="24-hour start time (HH:MM)")
    endTime: str = Field(..., description="24-hour end time (HH:MM)")
    durationMinutes: int = Field(..., description="Duration in minutes")
    priority: str = Field("MEDIUM", description="CRITICAL, HIGH, MEDIUM, LOW, NONE")
    category: str = Field("WORK", description="Category: STUDY, WORK, HEALTH, PERSONAL, OTHER")
    isFixed: bool = Field(False, description="True for fixed calendar commitments that cannot move")
    reason: str = Field(..., description="Why this slot is scheduled at this time")
    deadline: Optional[str] = Field(None, description="Task deadline (preserved strictly without modification)")
    status: Optional[str] = Field("TODO", description="Task status")


class TaskChangeItem(BaseModel):
    taskId: str = Field(..., description="ID of the task")
    taskTitle: str = Field(..., description="Title of the task")
    changeType: str = Field(
        ...,
        description="SCHEDULED, RESCHEDULED, DURATION_ADJUSTED, UNCHANGED, POSTPONED",
    )
    previousStartTime: Optional[str] = Field(None, description="Original start time if any")
    newStartTime: Optional[str] = Field(None, description="Proposed start time")
    previousEndTime: Optional[str] = Field(None, description="Original end time if any")
    newEndTime: Optional[str] = Field(None, description="Proposed end time")
    deadline: Optional[str] = Field(None, description="Task deadline (strictly preserved)")
    reason: str = Field(..., description="Why this change was recommended")


class DailyPlanRequest(BaseModel):
    targetDate: Optional[str] = Field(None, description="Target planning date (YYYY-MM-DD)")
    currentUserTime: Optional[str] = Field(None, description="Current ISO timestamp")
    timezone: Optional[str] = Field("UTC", description="User's timezone")
    tasks: List[Dict[str, Any]] = Field(default_factory=list, description="Pending and scheduled tasks")
    missedTasks: List[Dict[str, Any]] = Field(default_factory=list, description="Overdue or missed tasks")
    calendarEvents: List[Dict[str, Any]] = Field(default_factory=list, description="Fixed calendar commitments")
    habits: List[Dict[str, Any]] = Field(default_factory=list, description="Daily habits to integrate")
    studyGoals: List[Dict[str, Any]] = Field(default_factory=list, description="Study goals and exam targets")
    userPreferences: Optional[Dict[str, Any]] = Field(default_factory=dict, description="Working hours, energy, breaks")
    previousProductivity: Optional[Dict[str, Any]] = Field(default_factory=dict, description="Historical productivity metrics")


class DailyPlanResponse(BaseModel):
    success: bool = Field(True, description="Whether plan generation succeeded")
    date: str = Field(..., description="Target date for the plan (YYYY-MM-DD)")
    totalAvailableMinutes: int = Field(..., description="Total minutes in working window")
    scheduledTaskMinutes: int = Field(..., description="Total focus minutes scheduled")
    breakMinutes: int = Field(..., description="Total break minutes included")
    fixedEventMinutes: int = Field(..., description="Total fixed calendar event minutes")
    productivityScoreExpected: int = Field(..., description="Predicted productivity score (0-100)")
    slots: List[DailyPlanSlot] = Field(default_factory=list, description="Optimized schedule slots")
    changes: List[TaskChangeItem] = Field(default_factory=list, description="Changes against existing tasks")
    warnings: List[str] = Field(default_factory=list, description="Schedule warnings or advice")
    summary: str = Field(..., description="Overview and synthesis of the daily plan")
    deadlinesPreserved: bool = Field(True, description="Guarantee that no deadlines were modified")
    providerUsed: str = Field("lifepilot_daily_optimizer", description="Provider or engine used")


# =============================================================================
# STEP 14: SMART RESCHEDULING SCHEMAS
# =============================================================================

class AvailableSlotItem(BaseModel):
    startTime: str = Field(..., description="Start time (HH:MM 24-hr)")
    endTime: str = Field(..., description="End time (HH:MM 24-hr)")
    formattedSlot: str = Field(..., description="Formatted time window, e.g. '9:00–10:00 PM'")
    durationMinutes: int = Field(..., description="Slot duration in minutes")
    isRecommended: bool = Field(False, description="Whether this slot is the top recommended")
    reason: str = Field(..., description="Why this slot is available or recommended")


class SmartRescheduleProposal(BaseModel):
    taskId: str = Field(..., description="Task ID")
    taskTitle: str = Field(..., description="Task title")
    originalTimeFormatted: str = Field(..., description="Original scheduled time, e.g. '7:00 PM'")
    missedMessage: str = Field(..., description="E.g. 'You missed Java DSA practice.'")
    recommendedSlot: AvailableSlotItem = Field(..., description="Optimal free slot")
    alternativeSlots: List[AvailableSlotItem] = Field(default_factory=list, description="Alternative available slots")
    proposalPrompt: str = Field(..., description="Full text prompt for the user card")
    deadline: Optional[str] = Field(None, description="Task deadline (preserved strictly without automatic modification)")
    deadlinePreserved: bool = Field(True, description="Guarantee that important deadline was preserved")
    isMajorChange: bool = Field(False, description="Flag indicating if change requires user confirmation")
    requiresConfirmation: bool = Field(True, description="Always requires explicit confirmation")
    priority: str = Field("HIGH", description="Task priority")
    taskDurationMinutes: int = Field(60, description="Task duration in minutes")
    reason: str = Field(..., description="AI explanation considering slots, deadline, priority, calendar, duration")


class SmartRescheduleRequest(BaseModel):
    currentUserTime: Optional[str] = Field(None, description="Current user timestamp (ISO 8601)")
    timezone: Optional[str] = Field("UTC", description="User's local timezone")
    tasks: List[Dict[str, Any]] = Field(default_factory=list, description="All tasks or candidate tasks")
    calendarEvents: List[Dict[str, Any]] = Field(default_factory=list, description="Existing calendar events")
    specificTaskId: Optional[str] = Field(None, description="Optional single task to reschedule")


class SmartRescheduleResponse(BaseModel):
    success: bool = Field(True, description="Whether detection and proposal generation succeeded")
    missedTasksCount: int = Field(..., description="Number of missed tasks detected")
    proposals: List[SmartRescheduleProposal] = Field(default_factory=list, description="Proposals for missed tasks")
    providerUsed: str = Field("lifepilot_smart_rescheduler", description="Provider used")


class AskAiRescheduleRequest(BaseModel):
    task: Dict[str, Any] = Field(..., description="Task details")
    proposal: Optional[Dict[str, Any]] = Field(None, description="Existing reschedule proposal")
    userQuestion: Optional[str] = Field(None, description="Specific user question or request")
    calendarEvents: List[Dict[str, Any]] = Field(default_factory=list, description="Existing calendar events")
    availableSlots: List[Dict[str, Any]] = Field(default_factory=list, description="Available slots")
    currentUserTime: Optional[str] = Field(None, description="Current ISO timestamp")
    timezone: Optional[str] = Field("UTC", description="User's timezone")


class AskAiRescheduleResponse(BaseModel):
    success: bool = Field(True, description="Whether AI advice was generated")
    answer: str = Field(..., description="AI guidance response")
    recommendedAction: str = Field(..., description="RESCHEDULE, SKIP_TODAY, KEEP_ORIGINAL, or CUSTOM")
    alternativeSuggestions: List[str] = Field(default_factory=list, description="List of smart suggestions")
    adjustedSlot: Optional[Dict[str, Any]] = Field(None, description="Optional newly tailored slot")
    providerUsed: str = Field("lifepilot_reschedule_copilot", description="Provider used")

