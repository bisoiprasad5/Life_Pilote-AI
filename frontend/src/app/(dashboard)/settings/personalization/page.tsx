'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  personalizationApi,
  PersonalizationProfile,
  UpdatePersonalizationDto,
  MissedTaskPattern,
} from '@/lib/personalization-api';
import {
  Sparkles,
  Clock,
  Hourglass,
  GraduationCap,
  AlertTriangle,
  Zap,
  Flame,
  Utensils,
  Calendar,
  ShieldCheck,
  RotateCcw,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Sliders,
  Plus,
  Trash2,
  Info,
  BrainCircuit,
  Eye,
  Check,
} from 'lucide-react';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function PersonalizationSettingsPage() {
  const [profile, setProfile] = useState<PersonalizationProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [learning, setLearning] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [insights, setInsights] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form edit states
  const [enabled, setEnabled] = useState(true);
  const [workingHours, setWorkingHours] = useState({
    start: '09:00',
    end: '18:00',
    activeDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  });
  const [taskDuration, setTaskDuration] = useState({
    defaultMinutes: 45,
    quickTaskMinutes: 15,
    deepWorkMinutes: 90,
  });
  const [studyPreferences, setStudyPreferences] = useState({
    sessionDurationMinutes: 50,
    breakDurationMinutes: 10,
    preferredStudyTime: 'MORNING' as 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT',
    technique: 'POMODORO' as 'POMODORO' | 'FEYNMAN' | 'ACTIVE_RECALL' | 'SPACED_REPETITION' | 'DEEP_DIVE',
    dailyTargetHours: 3,
  });
  const [commonlyMissedTasks, setCommonlyMissedTasks] = useState<MissedTaskPattern[]>([]);
  const [productivePeriods, setProductivePeriods] = useState({
    chronotype: 'EARLY_BIRD' as 'EARLY_BIRD' | 'NIGHT_OWL' | 'BALANCED_INTERMEDIATE',
    peakEnergyHours: ['09:00 - 12:00', '15:30 - 17:30'],
    lowEnergyHours: ['13:30 - 14:30', '22:00 - 00:00'],
  });
  const [habitPatterns, setHabitPatterns] = useState({
    preferredHabitTime: 'MORNING' as 'MORNING' | 'AFTERNOON' | 'EVENING',
    habitStackingAnchor: 'Right after morning tea or coffee',
    targetHabitsPerDay: 4,
    weekendHabitsActive: true,
  });
  const [foodPreferences, setFoodPreferences] = useState({
    dietType: 'BALANCED' as 'VEGETARIAN' | 'NON_VEGETARIAN' | 'VEGAN' | 'PESCATARIAN' | 'BALANCED',
    mealsPerDay: 3,
    calorieTarget: 2200,
    allergiesOrDislikes: ['Excessive refined sugar', 'Late night heavy snacking'],
  });
  const [schedulePreferences, setSchedulePreferences] = useState({
    bufferMinutesBetweenTasks: 15,
    maxTasksPerDay: 8,
    autoRescheduleMissed: true,
    allowWeekendPlanning: false,
    focusDay: 'Wednesday' as string | null,
  });

  // New missed task pattern draft
  const [newMissedPattern, setNewMissedPattern] = useState('');
  const [newMissedMitigation, setNewMissedMitigation] = useState('');
  const [newMissedFreq, setNewMissedFreq] = useState<'FREQUENT' | 'OCCASIONAL' | 'RARE'>('OCCASIONAL');

  // Allergy / dislike draft
  const [newDislike, setNewDislike] = useState('');

  // Initial fetch
  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const data = await personalizationApi.getProfile();
      populateState(data);
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Failed to load personalization preferences.',
      });
    } finally {
      setLoading(false);
    }
  };

  const populateState = (data: PersonalizationProfile) => {
    setProfile(data);
    setEnabled(data.enabled ?? true);
    if (data.workingHours) setWorkingHours(data.workingHours);
    if (data.taskDuration) setTaskDuration(data.taskDuration);
    if (data.studyPreferences) setStudyPreferences(data.studyPreferences);
    if (data.commonlyMissedTasks) setCommonlyMissedTasks(data.commonlyMissedTasks);
    if (data.productivePeriods) setProductivePeriods(data.productivePeriods);
    if (data.habitPatterns) setHabitPatterns(data.habitPatterns);
    if (data.foodPreferences) setFoodPreferences(data.foodPreferences);
    if (data.schedulePreferences) setSchedulePreferences(data.schedulePreferences);
  };

  // Master toggle
  const handleToggle = async (newVal: boolean) => {
    try {
      setEnabled(newVal);
      const res = await personalizationApi.toggle(newVal);
      setProfile(res.data);
      setFeedback({
        type: 'success',
        message: res.message,
      });
    } catch (err: any) {
      setEnabled(!newVal);
      setFeedback({
        type: 'error',
        message: 'Could not toggle AI personalization.',
      });
    }
  };

  // Save all preferences
  const handleSaveAll = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setSaving(true);
      setFeedback(null);
      const payload: UpdatePersonalizationDto = {
        enabled,
        workingHours,
        taskDuration,
        studyPreferences,
        commonlyMissedTasks,
        productivePeriods,
        habitPatterns,
        foodPreferences,
        schedulePreferences,
      };
      const updated = await personalizationApi.updateProfile(payload);
      populateState(updated);
      setFeedback({
        type: 'success',
        message: 'Personalization preferences saved and synced with planning engine!',
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Failed to update preferences.',
      });
    } finally {
      setSaving(false);
    }
  };

  // Reset to factory defaults
  const handleReset = async () => {
    try {
      setResetting(true);
      const res = await personalizationApi.reset();
      populateState(res.data);
      setShowResetModal(false);
      setInsights([]);
      setFeedback({
        type: 'success',
        message: 'Personalization preferences have been reset to factory defaults.',
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: 'Failed to reset personalization preferences.',
      });
    } finally {
      setResetting(false);
    }
  };

  // Re-learn from activity
  const handleLearnFromActivity = async () => {
    try {
      setLearning(true);
      setFeedback(null);
      const res = await personalizationApi.learnFromActivity();
      populateState(res.data);
      setInsights(res.insights || []);
      setFeedback({
        type: 'success',
        message: 'AI successfully analyzed recent completed tasks, streaks, and routines.',
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: 'Failed to trigger activity calibration.',
      });
    } finally {
      setLearning(false);
    }
  };

  const toggleDayOfWeek = (day: string) => {
    setWorkingHours((prev) => {
      const active = prev.activeDays.includes(day)
        ? prev.activeDays.filter((d) => d !== day)
        : [...prev.activeDays, day];
      return { ...prev, activeDays: active };
    });
  };

  const addMissedPattern = () => {
    if (!newMissedPattern.trim()) return;
    setCommonlyMissedTasks((prev) => [
      ...prev,
      {
        categoryOrPattern: newMissedPattern.trim(),
        frequency: newMissedFreq,
        suggestedMitigation: newMissedMitigation.trim() || 'Schedule earlier with proactive buffer.',
      },
    ]);
    setNewMissedPattern('');
    setNewMissedMitigation('');
  };

  const removeMissedPattern = (idx: number) => {
    setCommonlyMissedTasks((prev) => prev.filter((_, i) => i !== idx));
  };

  const addDislikeTag = () => {
    if (!newDislike.trim()) return;
    if (!foodPreferences.allergiesOrDislikes.includes(newDislike.trim())) {
      setFoodPreferences((prev) => ({
        ...prev,
        allergiesOrDislikes: [...prev.allergiesOrDislikes, newDislike.trim()],
      }));
    }
    setNewDislike('');
  };

  const removeDislikeTag = (tag: string) => {
    setFoodPreferences((prev) => ({
      ...prev,
      allergiesOrDislikes: prev.allergiesOrDislikes.filter((t) => t !== tag),
    }));
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-medium">Loading personalization profile...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16">
      {/* Breadcrumb & Navigation */}
      <div className="flex items-center justify-between">
        <Link
          href="/settings"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to General Settings
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLearnFromActivity}
            disabled={learning || !enabled}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60 hover:bg-purple-100 dark:hover:bg-purple-900/60 disabled:opacity-50 transition-all cursor-pointer"
          >
            {learning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BrainCircuit className="w-3.5 h-3.5" />}
            Re-learn from Activity
          </button>
          <button
            type="button"
            onClick={() => setShowResetModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700/60 transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Data
          </button>
        </div>
      </div>

      {/* Main Header with Master Toggle */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-blue-900/10 via-indigo-900/5 to-purple-900/10 dark:from-blue-950/40 dark:via-indigo-950/30 dark:to-purple-950/40 border border-blue-200/60 dark:border-blue-900/40 backdrop-blur-md shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100/80 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              Adaptive LifePilot Engine
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              AI Personalization Settings
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
              Fine-tune how LifePilot learns and adapts your daily schedule, focus blocks, habit anchors, and study
              timings. All preferences are strictly locked to personal planning optimization.
            </p>
          </div>

          {/* Toggle Switch */}
          <div className="flex flex-col items-end gap-2 bg-white/70 dark:bg-slate-900/80 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {enabled ? 'Personalization Active' : 'Personalization Disabled'}
              </span>
              <button
                type="button"
                onClick={() => handleToggle(!enabled)}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
                role="switch"
                aria-checked={enabled}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    enabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {enabled
                ? `Confidence Score: ${profile?.learningConfidence ?? 85}%`
                : 'Using generic defaults'}
            </span>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl flex items-center gap-3 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-600/30'
              : 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-600/30'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Fresh Activity Insights Box (if learned) */}
      {insights.length > 0 && (
        <div className="p-5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-900 dark:text-indigo-200 uppercase tracking-wider">
            <BrainCircuit className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Fresh Learning Insights Generated
          </div>
          <ul className="space-y-1.5 text-xs text-indigo-800 dark:text-indigo-300">
            {insights.map((insight, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-indigo-500 font-bold">•</span>
                <span>{insight}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Strict Privacy Notice Badge */}
      <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/40 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
          <p className="font-bold">Strict Planning-Only Privacy Guarantee</p>
          <p className="text-emerald-700 dark:text-emerald-300/90 leading-relaxed">
            {profile?.privacyNotice ||
              'This information is used strictly and exclusively to optimize your personal daily planning and schedule. It is never used for advertising, profiling, or shared with third parties.'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSaveAll} className="space-y-8">
        {/* ========================================================================= */}
        {/* 1. PREFERRED WORKING HOURS & ACTIVE DAYS */}
        {/* ========================================================================= */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  1. Preferred Working Hours
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sets the daily window for scheduling primary work sessions and meetings.
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
              {workingHours.start} - {workingHours.end}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Workday Start Time
              </label>
              <input
                type="time"
                value={workingHours.start}
                onChange={(e) => setWorkingHours((prev) => ({ ...prev, start: e.target.value }))}
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Workday End Time
              </label>
              <input
                type="time"
                value={workingHours.end}
                onChange={(e) => setWorkingHours((prev) => ({ ...prev, end: e.target.value }))}
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Active Working Days
            </label>
            <div className="flex flex-wrap gap-2">
              {DAYS_OF_WEEK.map((day) => {
                const isActive = workingHours.activeDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDayOfWeek(day)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                    }`}
                  >
                    {day.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 2. TYPICAL TASK DURATION */}
        {/* ========================================================================= */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Hourglass className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  2. Typical Task Duration
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Calibrates calendar slot sizes when creating or automatically scheduling tasks.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Default Task Duration
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="5"
                  max="240"
                  value={taskDuration.defaultMinutes}
                  onChange={(e) =>
                    setTaskDuration((prev) => ({ ...prev, defaultMinutes: parseInt(e.target.value) || 30 }))
                  }
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 pr-12"
                />
                <span className="absolute right-3 top-2 text-xs text-slate-400 font-medium">min</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Quick Task / Admin Slot
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="5"
                  max="60"
                  value={taskDuration.quickTaskMinutes}
                  onChange={(e) =>
                    setTaskDuration((prev) => ({ ...prev, quickTaskMinutes: parseInt(e.target.value) || 15 }))
                  }
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 pr-12"
                />
                <span className="absolute right-3 top-2 text-xs text-slate-400 font-medium">min</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Deep Work Session
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="30"
                  max="240"
                  value={taskDuration.deepWorkMinutes}
                  onChange={(e) =>
                    setTaskDuration((prev) => ({ ...prev, deepWorkMinutes: parseInt(e.target.value) || 90 }))
                  }
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 pr-12"
                />
                <span className="absolute right-3 top-2 text-xs text-slate-400 font-medium">min</span>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 3. STUDY PREFERENCES */}
        {/* ========================================================================= */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  3. Study & Learning Preferences
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Guides study session pacing, Pomodoro intervals, and academic target planning.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Session Duration
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="15"
                  max="120"
                  value={studyPreferences.sessionDurationMinutes}
                  onChange={(e) =>
                    setStudyPreferences((prev) => ({
                      ...prev,
                      sessionDurationMinutes: parseInt(e.target.value) || 50,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 pr-12"
                />
                <span className="absolute right-3 top-2 text-xs text-slate-400 font-medium">min</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Break Duration
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="2"
                  max="45"
                  value={studyPreferences.breakDurationMinutes}
                  onChange={(e) =>
                    setStudyPreferences((prev) => ({
                      ...prev,
                      breakDurationMinutes: parseInt(e.target.value) || 10,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 pr-12"
                />
                <span className="absolute right-3 top-2 text-xs text-slate-400 font-medium">min</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Daily Study Target
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="14"
                  value={studyPreferences.dailyTargetHours}
                  onChange={(e) =>
                    setStudyPreferences((prev) => ({
                      ...prev,
                      dailyTargetHours: parseFloat(e.target.value) || 3,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 pr-12"
                />
                <span className="absolute right-3 top-2 text-xs text-slate-400 font-medium">hours</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Preferred Study Time
              </label>
              <select
                value={studyPreferences.preferredStudyTime}
                onChange={(e) =>
                  setStudyPreferences((prev) => ({
                    ...prev,
                    preferredStudyTime: e.target.value as any,
                  }))
                }
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="MORNING">Morning (07:00 - 11:30)</option>
                <option value="AFTERNOON">Afternoon (12:30 - 16:30)</option>
                <option value="EVENING">Evening (17:00 - 20:30)</option>
                <option value="NIGHT">Late Night (21:00+)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Primary Learning Technique
              </label>
              <select
                value={studyPreferences.technique}
                onChange={(e) =>
                  setStudyPreferences((prev) => ({
                    ...prev,
                    technique: e.target.value as any,
                  }))
                }
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="POMODORO">Pomodoro Technique (Timeboxed intervals)</option>
                <option value="FEYNMAN">Feynman Technique (Teach-to-learn)</option>
                <option value="ACTIVE_RECALL">Active Recall Testing</option>
                <option value="SPACED_REPETITION">Spaced Repetition System</option>
                <option value="DEEP_DIVE">Deep Dive Extended Block</option>
              </select>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 4. COMMONLY MISSED TASKS & PATTERNS */}
        {/* ========================================================================= */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  4. Commonly Missed Tasks & Fallbacks
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Learned friction patterns and automatic mitigation strategies to avoid repeated delays.
                </p>
              </div>
            </div>
          </div>

          {/* Stored patterns list */}
          <div className="space-y-3">
            {commonlyMissedTasks.map((pattern, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {pattern.categoryOrPattern}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        pattern.frequency === 'FREQUENT'
                          ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                          : pattern.frequency === 'OCCASIONAL'
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {pattern.frequency}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-semibold text-slate-500">Mitigation: </span>
                    {pattern.suggestedMitigation}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeMissedPattern(idx)}
                  className="text-slate-400 hover:text-rose-500 p-1 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Add new pattern draft */}
          <div className="p-4 rounded-2xl bg-slate-50/60 dark:bg-slate-800/30 border border-dashed border-slate-300 dark:border-slate-700 space-y-3">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              + Register Known Missed Pattern or Bottleneck
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="e.g. Late night admin tasks"
                value={newMissedPattern}
                onChange={(e) => setNewMissedPattern(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
              />
              <input
                type="text"
                placeholder="Mitigation (e.g. Schedule before 15:00)"
                value={newMissedMitigation}
                onChange={(e) => setNewMissedMitigation(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <select
                  value={newMissedFreq}
                  onChange={(e) => setNewMissedFreq(e.target.value as any)}
                  className="w-full px-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
                >
                  <option value="OCCASIONAL">Occasional</option>
                  <option value="FREQUENT">Frequent</option>
                  <option value="RARE">Rare</option>
                </select>
                <button
                  type="button"
                  onClick={addMissedPattern}
                  className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer flex-shrink-0"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 5. PRODUCTIVE PERIODS & ENERGY LEVELS */}
        {/* ========================================================================= */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-yellow-100 dark:bg-yellow-900/40 text-yellow-600 dark:text-yellow-400 flex items-center justify-center">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  5. Productive Periods & Chronotype
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Aligns high-impact cognitive tasks with your biological peak performance hours.
                </p>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Biological Chronotype
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'EARLY_BIRD', label: 'Early Bird', desc: 'Peak focus in morning (08:00 - 12:00)' },
                { id: 'BALANCED_INTERMEDIATE', label: 'Balanced', desc: 'Midday rhythm (10:00 - 16:00)' },
                { id: 'NIGHT_OWL', label: 'Night Owl', desc: 'Peak energy late afternoon / evening' },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setProductivePeriods((prev) => ({ ...prev, chronotype: c.id as any }))
                  }
                  className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                    productivePeriods.chronotype === c.id
                      ? 'bg-yellow-50 dark:bg-yellow-950/20 border-yellow-500 text-yellow-900 dark:text-yellow-200'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-yellow-400'
                  }`}
                >
                  <p className="text-xs font-bold">{c.label}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{c.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Peak Energy Hours (Comma-separated)
              </label>
              <input
                type="text"
                value={productivePeriods.peakEnergyHours.join(', ')}
                onChange={(e) =>
                  setProductivePeriods((prev) => ({
                    ...prev,
                    peakEnergyHours: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                  }))
                }
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Low Energy / Recharge Hours (Comma-separated)
              </label>
              <input
                type="text"
                value={productivePeriods.lowEnergyHours.join(', ')}
                onChange={(e) =>
                  setProductivePeriods((prev) => ({
                    ...prev,
                    lowEnergyHours: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                  }))
                }
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-yellow-500"
              />
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 6. HABIT PATTERNS */}
        {/* ========================================================================= */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Flame className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  6. Habit Stacking & Routine Patterns
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configures habit cue anchors and automated streak reminders.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Preferred Habit Window
              </label>
              <select
                value={habitPatterns.preferredHabitTime}
                onChange={(e) =>
                  setHabitPatterns((prev) => ({ ...prev, preferredHabitTime: e.target.value as any }))
                }
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="MORNING">Morning Routine Stack</option>
                <option value="AFTERNOON">Midday Reset Stack</option>
                <option value="EVENING">Evening Wind-Down Stack</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Habit Stacking Anchor Cue
              </label>
              <input
                type="text"
                value={habitPatterns.habitStackingAnchor}
                onChange={(e) =>
                  setHabitPatterns((prev) => ({ ...prev, habitStackingAnchor: e.target.value }))
                }
                placeholder="e.g. Right after morning coffee"
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Target Habits Per Day
              </label>
              <input
                type="number"
                min="1"
                max="15"
                value={habitPatterns.targetHabitsPerDay}
                onChange={(e) =>
                  setHabitPatterns((prev) => ({
                    ...prev,
                    targetHabitsPerDay: parseInt(e.target.value) || 4,
                  }))
                }
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 mt-auto">
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">Active on Weekends</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Keep habit streak reminders on Saturday & Sunday</p>
              </div>
              <input
                type="checkbox"
                checked={habitPatterns.weekendHabitsActive}
                onChange={(e) =>
                  setHabitPatterns((prev) => ({ ...prev, weekendHabitsActive: e.target.checked }))
                }
                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 7. FOOD PREFERENCES */}
        {/* ========================================================================= */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <Utensils className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  7. Food & Meal Planning Preferences
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Used exclusively to suggest appropriate meal breaks and nutritional targets in your day.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Dietary Pattern
              </label>
              <select
                value={foodPreferences.dietType}
                onChange={(e) =>
                  setFoodPreferences((prev) => ({ ...prev, dietType: e.target.value as any }))
                }
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                <option value="BALANCED">Balanced Nutrition</option>
                <option value="VEGETARIAN">Vegetarian</option>
                <option value="NON_VEGETARIAN">Non-Vegetarian</option>
                <option value="VEGAN">Vegan</option>
                <option value="PESCATARIAN">Pescatarian</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Meals Per Day
              </label>
              <input
                type="number"
                min="1"
                max="6"
                value={foodPreferences.mealsPerDay}
                onChange={(e) =>
                  setFoodPreferences((prev) => ({ ...prev, mealsPerDay: parseInt(e.target.value) || 3 }))
                }
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Target Calorie Intake (kcal)
              </label>
              <input
                type="number"
                min="1000"
                max="5000"
                value={foodPreferences.calorieTarget}
                onChange={(e) =>
                  setFoodPreferences((prev) => ({
                    ...prev,
                    calorieTarget: parseInt(e.target.value) || 2200,
                  }))
                }
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Allergies & Dietary Dislikes
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {foodPreferences.allergiesOrDislikes.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeDislikeTag(tag)}
                    className="text-rose-400 hover:text-rose-600 cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2 max-w-md">
              <input
                type="text"
                placeholder="Add allergen or item to avoid..."
                value={newDislike}
                onChange={(e) => setNewDislike(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addDislikeTag();
                  }
                }}
                className="w-full px-3.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={addDislikeTag}
                className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300 transition-colors cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 8. SCHEDULE PREFERENCES */}
        {/* ========================================================================= */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-cyan-100 dark:bg-cyan-900/40 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  8. Scheduling & Pacing Preferences
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Buffer time between tasks, maximum daily task density, and auto-reschedule behavior.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Buffer Between Tasks
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={schedulePreferences.bufferMinutesBetweenTasks}
                  onChange={(e) =>
                    setSchedulePreferences((prev) => ({
                      ...prev,
                      bufferMinutesBetweenTasks: parseInt(e.target.value) || 15,
                    }))
                  }
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500 pr-12"
                />
                <span className="absolute right-3 top-2 text-xs text-slate-400 font-medium">min</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Maximum Tasks Per Day
              </label>
              <input
                type="number"
                min="1"
                max="25"
                value={schedulePreferences.maxTasksPerDay}
                onChange={(e) =>
                  setSchedulePreferences((prev) => ({
                    ...prev,
                    maxTasksPerDay: parseInt(e.target.value) || 8,
                  }))
                }
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Weekly Deep Focus Day
              </label>
              <select
                value={schedulePreferences.focusDay || ''}
                onChange={(e) =>
                  setSchedulePreferences((prev) => ({
                    ...prev,
                    focusDay: e.target.value ? e.target.value : null,
                  }))
                }
                className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              >
                <option value="">None</option>
                {DAYS_OF_WEEK.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">Auto-Reschedule Missed</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Suggest rescheduling during night review</p>
              </div>
              <input
                type="checkbox"
                checked={schedulePreferences.autoRescheduleMissed}
                onChange={(e) =>
                  setSchedulePreferences((prev) => ({ ...prev, autoRescheduleMissed: e.target.checked }))
                }
                className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">Allow Weekend Planning</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Schedule regular tasks on Saturday & Sunday</p>
              </div>
              <input
                type="checkbox"
                checked={schedulePreferences.allowWeekendPlanning}
                onChange={(e) =>
                  setSchedulePreferences((prev) => ({ ...prev, allowWeekendPlanning: e.target.checked }))
                }
                className="w-4 h-4 rounded text-cyan-600 focus:ring-cyan-500 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SUBMIT BUTTON BAR */}
        {/* ========================================================================= */}
        <div className="sticky bottom-4 z-20 flex items-center justify-between p-4 rounded-2xl bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-xl">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {profile?.updatedAt ? (
              <span>Last updated: {new Date(profile.updatedAt).toLocaleString()}</span>
            ) : (
              <span>Unsaved changes will be stored securely.</span>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-md hover:shadow-lg disabled:opacity-50 transition-all cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Personalization Preferences
          </button>
        </div>
      </form>

      {/* Reset Confirmation Modal */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <RotateCcw className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Reset Personalization Data?
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                This will delete your learned preferences across all 8 dimensions and restore the factory default
                planning template. This action cannot be undone.
              </p>
            </div>
            <div className="flex items-center justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                disabled={resetting}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={resetting}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow transition-colors cursor-pointer"
              >
                {resetting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                Yes, Reset All Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
