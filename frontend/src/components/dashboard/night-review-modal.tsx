'use client';

import React, { useState, useEffect } from 'react';
import {
  Moon,
  Sparkles,
  X,
  Clock,
  BookOpen,
  Flame,
  CheckCircle2,
  AlertCircle,
  Calendar,
  ArrowRight,
  CheckSquare,
  Square,
  RotateCw,
  Send,
  HelpCircle,
  Check,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';
import {
  briefingApi,
  NightReviewData,
  NightReviewTaskItem,
  NightReviewHabitItem,
} from '@/lib/briefing-api';
import { PriorityBadge, CategoryBadge } from '@/components/ui/badge';

interface NightReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTasksUpdated?: () => void;
  initialData?: NightReviewData | null;
}

export function NightReviewModal({
  isOpen,
  onClose,
  onTasksUpdated,
  initialData,
}: NightReviewModalProps) {
  const [data, setData] = useState<NightReviewData | null>(initialData || null);
  const [loading, setLoading] = useState(!initialData);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [isRescheduling, setIsRescheduling] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [rescheduleSuccessMessage, setRescheduleSuccessMessage] = useState<string | null>(null);

  // Reflection form states
  const [reflectionNotes, setReflectionNotes] = useState('');
  const [selectedMood, setSelectedMood] = useState<string>('Accomplished');

  // Load review data
  const loadReview = async () => {
    try {
      setLoading(true);
      const res = await briefingApi.getNightReview();
      setData(res);
      // Pre-select missed tasks by default for user convenience
      if (res?.missedTasks) {
        setSelectedTaskIds(res.missedTasks.map((t) => t.id));
      }
      if (res?.existingReview?.notes) {
        setReflectionNotes(res.existingReview.notes);
      }
      if (res?.existingReview?.mood) {
        setSelectedMood(res.existingReview.mood);
      }
    } catch (err) {
      console.error('Failed to load night review:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadReview();
      setRescheduleSuccessMessage(null);
      setSaveSuccess(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Task selection helpers
  const toggleSelectTask = (taskId: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId],
    );
  };

  const selectAllMissed = () => {
    if (!data?.missedTasks) return;
    if (selectedTaskIds.length === data.missedTasks.length) {
      setSelectedTaskIds([]);
    } else {
      setSelectedTaskIds(data.missedTasks.map((t) => t.id));
    }
  };

  // Reschedule handler requiring confirmation
  const handleRequestReschedule = () => {
    if (selectedTaskIds.length === 0) return;
    setShowConfirmDialog(true);
  };

  const handleConfirmReschedule = async () => {
    if (!data) return;
    setIsRescheduling(true);
    try {
      const res = await briefingApi.rescheduleNightTasks(
        selectedTaskIds,
        true, // Explicit confirmation!
        data.tomorrowDate,
      );

      if (res.success) {
        setRescheduleSuccessMessage(
          `Successfully rescheduled ${res.rescheduledCount} task(s) to tomorrow (${data.tomorrowDate})`,
        );
        setShowConfirmDialog(false);
        setSelectedTaskIds([]);
        // Refresh data
        await loadReview();
        if (onTasksUpdated) onTasksUpdated();
      }
    } catch (err) {
      console.error('Failed to reschedule tasks:', err);
    } finally {
      setIsRescheduling(false);
    }
  };

  // Save review for analytics
  const handleSaveReview = async () => {
    if (!data) return;
    setIsSaving(true);
    try {
      await briefingApi.saveNightReview({
        date: data.date,
        completedTasksCount: data.completedTasksCount,
        missedTasksCount: data.missedTasksCount,
        rescheduledTasksCount: data.missedTasksCount - (data.missedTasks?.length || 0),
        rescheduledTaskIds: selectedTaskIds,
        studyMinutes: data.studyTime.minutes,
        focusMinutes: data.focusTime.minutes,
        habitCompletedCount: data.habitCompletion.completedHabits,
        habitTotalCount: data.habitCompletion.totalHabits,
        habitCompletionRate: data.habitCompletion.completionRate,
        notes: reflectionNotes,
        mood: selectedMood,
        data: {
          completedTasks: data.completedTasks.map((t) => ({ id: t.id, title: t.title })),
          missedTasks: data.missedTasks.map((t) => ({ id: t.id, title: t.title })),
        },
      });
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
      }, 4000);
    } catch (err) {
      console.error('Failed to save night review:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const moods = [
    { label: 'Energized', icon: '⚡' },
    { label: 'Accomplished', icon: '🏆' },
    { label: 'Steady', icon: '🌱' },
    { label: 'Exhausted', icon: '😴' },
  ];

  return (
    <div
      id="night-review-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-fade-in"
    >
      <div
        id="night-review-modal"
        className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-slate-900 border border-indigo-500/30 text-white shadow-2xl shadow-indigo-950/50 overflow-hidden"
      >
        {/* Header Hero */}
        <div className="relative p-6 sm:p-8 bg-gradient-to-r from-indigo-950 via-purple-950/60 to-slate-900 border-b border-indigo-500/20 overflow-hidden">
          {/* Subtle celestial background glows */}
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-1/3 -mb-12 w-48 h-48 bg-purple-500/10 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 flex items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold">
                <Moon className="w-3.5 h-3.5 text-indigo-300" />
                <span>STEP 23: Night Review</span>
                <span className="text-slate-400 font-mono">· {data?.formattedDate || 'Tonight'}</span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2.5">
                <span>{data?.greeting || 'Good evening!'}</span>
                <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
              </h2>

              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl font-light leading-relaxed">
                Reflect on today&apos;s momentum, celebrate accomplishments, and line up tomorrow
                for victory before winding down.
              </p>
            </div>

            <button
              id="close-night-review-modal-button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer border border-slate-700/60"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-8 divide-y divide-slate-800/60">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center space-y-4">
              <RotateCw className="w-8 h-8 text-indigo-400 animate-spin" />
              <p className="text-xs sm:text-sm text-slate-400 font-medium">
                Synthesizing your day&apos;s achievements...
              </p>
            </div>
          ) : (
            <>
              {/* ------------------------------------------------------------- */}
              {/* 1. TOP METRICS SUMMARY TILES                                   */}
              {/* ------------------------------------------------------------- */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {/* Completed Tasks */}
                <div className="p-4 rounded-2xl bg-slate-800/50 border border-emerald-500/30 shadow-xs space-y-1">
                  <div className="flex items-center justify-between text-xs text-emerald-400">
                    <span className="font-semibold">Completed</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="text-2xl font-extrabold text-white font-mono">
                    {data?.completedTasksCount ?? 0}
                  </div>
                  <p className="text-[11px] text-slate-400">Crushed today</p>
                </div>

                {/* Missed Tasks */}
                <div className="p-4 rounded-2xl bg-slate-800/50 border border-amber-500/30 shadow-xs space-y-1">
                  <div className="flex items-center justify-between text-xs text-amber-400">
                    <span className="font-semibold">Missed / Unfinished</span>
                    <Clock className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-extrabold text-white font-mono">
                    {data?.missedTasksCount ?? 0}
                  </div>
                  <p className="text-[11px] text-slate-400">Ready to reschedule</p>
                </div>

                {/* Study Time */}
                <div className="p-4 rounded-2xl bg-slate-800/50 border border-purple-500/30 shadow-xs space-y-1">
                  <div className="flex items-center justify-between text-xs text-purple-400">
                    <span className="font-semibold">Study Time</span>
                    <BookOpen className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="text-2xl font-extrabold text-white font-mono">
                    {data?.studyTime.formatted || '0m'}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {data?.studyTime.sessionsCount || 0} study sessions
                  </p>
                </div>

                {/* Focus Time */}
                <div className="p-4 rounded-2xl bg-slate-800/50 border border-indigo-500/30 shadow-xs space-y-1">
                  <div className="flex items-center justify-between text-xs text-indigo-400">
                    <span className="font-semibold">Focus Time</span>
                    <Flame className="w-4 h-4 text-indigo-400" />
                  </div>
                  <div className="text-2xl font-extrabold text-white font-mono">
                    {data?.focusTime.formatted || '0m'}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {data?.focusTime.completedSessionsCount || 0} deep focus blocks
                  </p>
                </div>
              </div>

              {/* ------------------------------------------------------------- */}
              {/* 2. HABIT COMPLETION SECTION                                    */}
              {/* ------------------------------------------------------------- */}
              <div className="pt-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                    <CheckSquare className="w-4 h-4 text-cyan-400" />
                    <span>Habit Completion Today</span>
                  </h3>
                  <span className="text-xs font-semibold text-cyan-400 font-mono">
                    {data?.habitCompletion.completedHabits} of {data?.habitCompletion.totalHabits} (
                    {data?.habitCompletion.completionRate}%)
                  </span>
                </div>

                {/* Progress bar */}
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden border border-slate-700/50">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all duration-500"
                    style={{ width: `${data?.habitCompletion.completionRate || 0}%` }}
                  />
                </div>

                {/* Habit Pills */}
                {data?.habitCompletion.habits && data.habitCompletion.habits.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {data.habitCompletion.habits.map((habit) => (
                      <div
                        key={habit.id}
                        className={`p-3 rounded-xl border flex items-center justify-between transition-colors ${
                          habit.isCompleted
                            ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200'
                            : 'bg-slate-800/40 border-slate-700/60 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {habit.isCompleted ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                          )}
                          <span className="text-xs font-medium truncate">{habit.title}</span>
                        </div>
                        <span className="text-[11px] font-mono shrink-0 ml-2">
                          {habit.completedCount}/{habit.targetCount}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic">No daily habits scheduled today.</p>
                )}
              </div>

              {/* ------------------------------------------------------------- */}
              {/* 3. COMPLETED TASKS LIST                                        */}
              {/* ------------------------------------------------------------- */}
              <div className="pt-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Completed Tasks ({data?.completedTasksCount ?? 0})</span>
                  </h3>
                </div>

                {data?.completedTasks && data.completedTasks.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {data.completedTasks.map((task) => (
                      <div
                        key={task.id}
                        className="p-3 rounded-xl bg-slate-800/40 border border-slate-700/50 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span className="font-medium text-slate-200 line-through truncate">
                            {task.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <PriorityBadge priority={task.priority as any} />
                          <CategoryBadge category={task.category as any} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-slate-800/30 border border-slate-700/40 text-xs text-slate-400 italic">
                    No completed tasks logged for today yet. Tomorrow is a fresh canvas!
                  </div>
                )}
              </div>

              {/* ------------------------------------------------------------- */}
              {/* 4. INTERACTIVE RESCHEDULING SECTION                            */}
              {/* "What would you like to move to tomorrow?"                      */}
              {/* ------------------------------------------------------------- */}
              <div className="pt-6 space-y-4">
                <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-indigo-950/60 via-slate-800/80 to-purple-950/40 border border-indigo-500/40 shadow-inner space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-1">
                      <h3
                        id="reschedule-prompt-title"
                        className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2"
                      >
                        <span>{data?.reschedulePrompt || 'What would you like to move to tomorrow?'}</span>
                      </h3>
                      <p className="text-xs text-indigo-300">
                        Select unfinished tasks you wish to push to tomorrow ({data?.tomorrowFormattedDate}).
                      </p>
                    </div>

                    {data?.missedTasks && data.missedTasks.length > 0 && (
                      <button
                        onClick={selectAllMissed}
                        className="self-start sm:self-auto text-xs text-indigo-300 hover:text-white font-semibold underline underline-offset-4 cursor-pointer"
                      >
                        {selectedTaskIds.length === data.missedTasks.length
                          ? 'Deselect All'
                          : 'Select All'}
                      </button>
                    )}
                  </div>

                  {/* Reschedule success alert */}
                  {rescheduleSuccessMessage && (
                    <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2 animate-fade-in">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{rescheduleSuccessMessage}</span>
                    </div>
                  )}

                  {/* Missed Tasks Selectable List */}
                  {data?.missedTasks && data.missedTasks.length > 0 ? (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {data.missedTasks.map((task) => {
                        const isSelected = selectedTaskIds.includes(task.id);
                        return (
                          <div
                            key={task.id}
                            onClick={() => toggleSelectTask(task.id)}
                            className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs cursor-pointer transition-all ${
                              isSelected
                                ? 'bg-indigo-900/40 border-indigo-500 text-white shadow-xs'
                                : 'bg-slate-800/40 border-slate-700/60 text-slate-300 hover:bg-slate-800/70'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="text-indigo-400">
                                {isSelected ? (
                                  <CheckSquare className="w-4 h-4 text-indigo-400" />
                                ) : (
                                  <Square className="w-4 h-4 text-slate-500" />
                                )}
                              </div>
                              <span className="font-semibold truncate">{task.title}</span>
                              {task.startTime && (
                                <span className="text-[11px] text-slate-400 font-mono">
                                  · {task.startTime}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <PriorityBadge priority={task.priority as any} />
                              <CategoryBadge category={task.category as any} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/60 text-xs text-slate-300 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>All planned tasks for today have been completed or rescheduled!</span>
                    </div>
                  )}

                  {/* Reschedule Button */}
                  {data?.missedTasks && data.missedTasks.length > 0 && (
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-xs text-slate-400 font-medium">
                        {selectedTaskIds.length} of {data.missedTasks.length} task(s) selected
                      </span>

                      <button
                        id="reschedule-to-tomorrow-button"
                        onClick={handleRequestReschedule}
                        disabled={selectedTaskIds.length === 0 || isRescheduling}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold shadow-md shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-95"
                      >
                        <span>Move Selected to Tomorrow</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* ------------------------------------------------------------- */}
              {/* 5. TOMORROW'S IMPORTANT TASKS PREVIEW                          */}
              {/* ------------------------------------------------------------- */}
              <div className="pt-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-blue-400" />
                    <span>Tomorrow&apos;s Important Tasks ({data?.tomorrowFormattedDate})</span>
                  </h3>
                  <span className="text-xs text-slate-400 font-mono">
                    {data?.tomorrowImportantTasks?.length || 0} scheduled
                  </span>
                </div>

                {data?.tomorrowImportantTasks && data.tomorrowImportantTasks.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {data.tomorrowImportantTasks.map((task) => (
                      <div
                        key={task.id}
                        className="p-3 rounded-xl bg-slate-800/40 border border-slate-700/50 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0" />
                          <span className="font-semibold text-slate-200 truncate">{task.title}</span>
                          {task.startTime && (
                            <span className="text-[11px] text-slate-400 font-mono">
                              ({task.startTime})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <PriorityBadge priority={task.priority as any} />
                          <CategoryBadge category={task.category as any} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-slate-800/30 border border-slate-700/40 text-xs text-slate-400 italic">
                    No tasks currently scheduled for tomorrow yet.
                  </div>
                )}
              </div>

              {/* ------------------------------------------------------------- */}
              {/* 6. STORE REVIEW FOR ANALYTICS (NOTES & MOOD)                   */}
              {/* ------------------------------------------------------------- */}
              <div className="pt-6 space-y-4">
                <div className="space-y-1">
                  <h3 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-amber-400" />
                    <span>Store Review for Analytics</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Capture your end-of-day reflection and mood to unlock long-term productivity
                    analytics and AI habit recommendations.
                  </p>
                </div>

                {/* Mood Picker */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-300 font-medium mr-1">Daily Mood:</span>
                  {moods.map((m) => (
                    <button
                      key={m.label}
                      type="button"
                      onClick={() => setSelectedMood(m.label)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        selectedMood === m.label
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-sm'
                          : 'bg-slate-800/60 text-slate-400 border-slate-700/70 hover:bg-slate-700 hover:text-white'
                      }`}
                    >
                      <span>{m.icon}</span>
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>

                {/* Notes Input */}
                <textarea
                  id="night-review-reflection-notes"
                  value={reflectionNotes}
                  onChange={(e) => setReflectionNotes(e.target.value)}
                  placeholder="Evening reflection: What went well today? What will you do differently tomorrow?"
                  rows={3}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/70 text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 resize-none"
                />

                <div className="flex items-center justify-between">
                  {saveSuccess ? (
                    <div className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5 animate-fade-in">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Review stored for analytics! Rest well tonight.</span>
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-500">
                      Stores habits, focus time, and tasks in your analytics history.
                    </span>
                  )}

                  <button
                    id="save-night-review-button"
                    onClick={handleSaveReview}
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-indigo-500/30 text-indigo-300 hover:text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? (
                      <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Save Review</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 bg-slate-950/60 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Moon className="w-4 h-4 text-indigo-400" />
            <span>Night Review · LifePilot</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>

        {/* --------------------------------------------------------------- */}
        {/* CONFIRMATION MODAL BEFORE RESCHEDULING                          */}
        {/* --------------------------------------------------------------- */}
        {showConfirmDialog && (
          <div
            id="reschedule-confirm-dialog-overlay"
            className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fade-in"
          >
            <div
              id="reschedule-confirm-dialog"
              className="w-full max-w-md p-6 rounded-2xl bg-slate-900 border border-indigo-500/40 text-white shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3 text-indigo-400">
                <HelpCircle className="w-6 h-6 text-indigo-400 shrink-0" />
                <h4 className="text-base font-bold text-white">Require Confirmation</h4>
              </div>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Are you sure you want to move the{' '}
                <span className="font-bold text-white">{selectedTaskIds.length} selected task(s)</span>{' '}
                to tomorrow ({data?.tomorrowFormattedDate})?
              </p>

              {/* Preview of chosen tasks */}
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 max-h-36 overflow-y-auto space-y-1.5">
                {data?.missedTasks
                  .filter((t) => selectedTaskIds.includes(t.id))
                  .map((t) => (
                    <div key={t.id} className="text-xs text-slate-200 flex items-center gap-2 truncate">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                      <span className="truncate">{t.title}</span>
                    </div>
                  ))}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  id="cancel-reschedule-confirmation-button"
                  onClick={() => setShowConfirmDialog(false)}
                  disabled={isRescheduling}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  id="confirm-reschedule-button"
                  onClick={handleConfirmReschedule}
                  disabled={isRescheduling}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold shadow-md shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isRescheduling ? (
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>Yes, Move to Tomorrow</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
