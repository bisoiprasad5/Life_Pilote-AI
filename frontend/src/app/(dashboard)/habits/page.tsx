'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Flame,
  Plus,
  Trophy,
  Check,
  Calendar,
  Sparkles,
  Edit2,
  Trash2,
  TrendingUp,
  Activity,
  Dumbbell,
  BookOpen,
  Droplets,
  Brain,
  Moon,
  Code,
  Footprints,
  Clock,
  X,
  Loader2,
  Filter,
} from 'lucide-react';
import {
  habitsApi,
  HabitItem,
  CreateHabitPayload,
  HabitStatsSummary,
} from '@/lib/habits-api';

const HABIT_TEMPLATES: Array<{
  title: string;
  category: string;
  unit: string;
  targetCount: number;
  color: string;
  iconName: string;
}> = [
  { title: 'Exercise / Workout', category: 'FITNESS', unit: 'minutes', targetCount: 45, color: 'emerald', iconName: 'Dumbbell' },
  { title: 'Daily Study Session', category: 'STUDY', unit: 'minutes', targetCount: 60, color: 'blue', iconName: 'Brain' },
  { title: 'Reading Book', category: 'LEARNING', unit: 'pages', targetCount: 20, color: 'amber', iconName: 'BookOpen' },
  { title: 'Hydration (Water)', category: 'HEALTH', unit: 'glasses', targetCount: 8, color: 'cyan', iconName: 'Droplets' },
  { title: 'Mindful Meditation', category: 'HEALTH', unit: 'minutes', targetCount: 15, color: 'purple', iconName: 'Sparkles' },
  { title: 'Sleep 8 Hours', category: 'HEALTH', unit: 'hours', targetCount: 8, color: 'indigo', iconName: 'Moon' },
  { title: 'Daily Coding Practice', category: 'STUDY', unit: 'problems', targetCount: 2, color: 'violet', iconName: 'Code' },
  { title: '10,000 Steps Walking', category: 'FITNESS', unit: 'steps', targetCount: 10000, color: 'orange', iconName: 'Footprints' },
];

function getHabitIcon(iconName?: string) {
  switch (iconName?.toLowerCase()) {
    case 'dumbbell':
    case 'exercise':
      return <Dumbbell className="w-5 h-5 text-emerald-500" />;
    case 'bookopen':
    case 'reading':
      return <BookOpen className="w-5 h-5 text-amber-500" />;
    case 'droplets':
    case 'water':
      return <Droplets className="w-5 h-5 text-cyan-500" />;
    case 'brain':
    case 'study':
      return <Brain className="w-5 h-5 text-blue-500" />;
    case 'moon':
    case 'sleep':
      return <Moon className="w-5 h-5 text-indigo-500" />;
    case 'code':
    case 'coding':
      return <Code className="w-5 h-5 text-violet-500" />;
    case 'footprints':
    case 'walking':
      return <Footprints className="w-5 h-5 text-orange-500" />;
    default:
      return <Flame className="w-5 h-5 text-amber-500" />;
  }
}

export default function HabitsPage() {
  const [habits, setHabits] = useState<HabitItem[]>([]);
  const [stats, setStats] = useState<HabitStatsSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [filterFrequency, setFilterFrequency] = useState<string>('ALL');

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState<CreateHabitPayload>({
    title: '',
    description: '',
    frequency: 'DAILY',
    targetCount: 1,
    unit: 'times',
    color: 'blue',
    icon: 'Flame',
  });

  const loadHabits = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await habitsApi.getHabits({
        frequency: filterFrequency !== 'ALL' ? filterFrequency : undefined,
      });
      setHabits(data);
      const summary = await habitsApi.getStatsSummary();
      setStats(summary);
    } catch {
      // Graceful
    } finally {
      setIsLoading(false);
    }
  }, [filterFrequency]);

  useEffect(() => {
    loadHabits();
  }, [loadHabits]);

  // Daily Toggle
  const handleToggle = async (habitId: string) => {
    try {
      // Optimistic update
      setHabits((prev) =>
        prev.map((h) => {
          if (h.id === habitId) {
            const nextDone = !h.isCompletedToday;
            return {
              ...h,
              isCompletedToday: nextDone,
              currentStreak: nextDone ? h.currentStreak + 1 : Math.max(0, h.currentStreak - 1),
              todayCompletedCount: nextDone ? h.targetCount : 0,
            };
          }
          return h;
        }),
      );

      const res = await habitsApi.toggleHabit(habitId);
      if (res.habit) {
        setHabits((prev) => prev.map((h) => (h.id === habitId ? res.habit : h)));
      }
      const summary = await habitsApi.getStatsSummary();
      setStats(summary);
    } catch {
      loadHabits();
    }
  };

  // Open Create / Edit
  const handleOpenCreate = (template?: (typeof HABIT_TEMPLATES)[0]) => {
    if (template) {
      setFormData({
        title: template.title,
        description: `Daily routine for ${template.title}`,
        frequency: 'DAILY',
        targetCount: template.targetCount,
        unit: template.unit,
        color: template.color,
        icon: template.iconName,
      });
    } else {
      setFormData({
        title: '',
        description: '',
        frequency: 'DAILY',
        targetCount: 1,
        unit: 'times',
        color: 'blue',
        icon: 'Flame',
      });
    }
    setEditingHabit(null);
    setCreateModalOpen(true);
  };

  const handleOpenEdit = (h: HabitItem) => {
    setEditingHabit(h);
    setFormData({
      title: h.title,
      description: h.description || '',
      frequency: h.frequency,
      targetCount: h.targetCount,
      unit: h.unit,
      color: h.color,
      icon: h.icon,
    });
    setCreateModalOpen(true);
  };

  // Submit Habit
  const handleSubmitHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) return;

    setIsSubmitting(true);
    try {
      if (editingHabit) {
        await habitsApi.updateHabit(editingHabit.id, formData);
      } else {
        await habitsApi.createHabit(formData);
      }
      setCreateModalOpen(false);
      await loadHabits();
    } catch {
      // Error handling
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Habit
  const handleDeleteHabit = async (id: string) => {
    if (!confirm('Are you sure you want to delete this habit?')) return;
    try {
      await habitsApi.deleteHabit(id);
      setHabits((prev) => prev.filter((h) => h.id !== id));
      const summary = await habitsApi.getStatsSummary();
      setStats(summary);
    } catch {
      loadHabits();
    }
  };

  const completedTodayCount = habits.filter((h) => h.isCompletedToday).length;
  const progressPercent = habits.length > 0 ? Math.round((completedTodayCount / habits.length) * 100) : 0;
  const weekDays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  return (
    <div className="space-y-7 max-w-7xl mx-auto pb-12">
      {/* ------------------------------------------------------------- */}
      {/* 1. HEADER & QUICK ACTION BAR                                   */}
      {/* ------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Habit Tracker
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
              STEP 15
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Build compounding streaks, monitor weekly & monthly consistency loops
          </p>
        </div>

        <button
          id="create-habit-btn"
          onClick={() => handleOpenCreate()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-orange-500/25 transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>New Habit</span>
        </button>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 2. STATS & PROGRESS OVERVIEW ROW                              */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today's Completion */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Today&apos;s Habits</span>
            <Check className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-mono">
              {completedTodayCount}
            </span>
            <span className="text-xs text-slate-400">/ {habits.length}</span>
            <span className="ml-auto text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {progressPercent}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Longest Active Streak */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Current Best Streak</span>
            <Flame className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-orange-600 dark:text-orange-400 font-mono">
            {stats?.longestActiveStreak || 0} <span className="text-sm font-normal text-slate-400">days</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Longest active streak</p>
        </div>

        {/* Weekly Consistency */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Weekly Consistency</span>
            <Activity className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-blue-600 dark:text-blue-400 font-mono">
            {stats?.averageWeeklyConsistency || 0}%
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Average past 7 days</p>
        </div>

        {/* Monthly Consistency */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Monthly Consistency</span>
            <TrendingUp className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-purple-600 dark:text-purple-400 font-mono">
            {stats?.averageMonthlyConsistency || 0}%
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Average past 30 days</p>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 3. EXAMPLE HABITS TEMPLATES BAR                                */}
      {/* ------------------------------------------------------------- */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-amber-500/5 via-orange-500/5 to-rose-500/5 border border-amber-200/60 dark:border-amber-500/20 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>Popular Habits (1-Click Add):</span>
          </div>
          <span className="text-[11px] text-slate-400">Click to start tracking instantly</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {HABIT_TEMPLATES.map((tmpl, idx) => (
            <button
              key={idx}
              id={`habit-template-${tmpl.title.toLowerCase().replace(/\s+/g, '-')}`}
              onClick={() => handleOpenCreate(tmpl)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800/80 hover:bg-amber-50 dark:hover:bg-amber-950/30 border border-slate-200 dark:border-slate-700/80 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 shadow-2xs transition-all cursor-pointer hover:scale-105"
            >
              <Plus className="w-3 h-3 text-amber-500" />
              <span>{tmpl.title}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 4. MAIN HABITS GRID & CONSISTENCY MATRIX                       */}
      {/* ------------------------------------------------------------- */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Active Habits ({habits.length})
          </h2>

          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl text-xs font-semibold">
            {['ALL', 'DAILY', 'WEEKLY'].map((f) => (
              <button
                key={f}
                onClick={() => setFilterFrequency(f)}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  filterFrequency === f
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-amber-500" />
            <span>Loading habits...</span>
          </div>
        ) : habits.length === 0 ? (
          <div className="py-16 text-center rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 p-8 space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-500">
              <Flame className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">No habits tracked yet</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Choose one of the 8 example habits above or create a custom habit to start building streaks!
            </p>
            <button
              onClick={() => handleOpenCreate(HABIT_TEMPLATES[0])}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Start with Exercise</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {habits.map((habit) => (
              <div
                key={habit.id}
                id={`habit-card-${habit.id}`}
                className="p-5 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-xs hover:border-amber-500/30 transition-all space-y-4"
              >
                {/* Header & Checkbox */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <button
                      id={`habit-toggle-${habit.id}`}
                      onClick={() => handleToggle(habit.id)}
                      className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-all cursor-pointer ${
                        habit.isCompletedToday
                          ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30 hover:bg-emerald-600 scale-105'
                          : 'bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-400 hover:border-emerald-500 hover:text-emerald-500'
                      }`}
                      title={habit.isCompletedToday ? 'Mark as incomplete' : 'Mark as complete for today'}
                    >
                      <Check className={`w-5 h-5 ${habit.isCompletedToday ? 'stroke-[3]' : 'opacity-40'}`} />
                    </button>

                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <h3 className={`text-sm sm:text-base font-bold ${
                          habit.isCompletedToday ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-900 dark:text-white'
                        }`}>
                          {habit.title}
                        </h3>
                        <span className="text-xs">{getHabitIcon(habit.icon)}</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Goal: {habit.targetCount} {habit.unit} · {habit.frequency.toLowerCase()}
                      </p>
                    </div>
                  </div>

                  {/* Actions (Edit / Delete) */}
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEdit(habit)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                      title="Edit Habit"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteHabit(habit.id)}
                      className="p-1.5 rounded-lg hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 transition-colors"
                      title="Delete Habit"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Consistency Metrics Bar */}
                <div className="grid grid-cols-4 gap-2 py-2 px-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 text-center">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Current</span>
                    <span className="text-xs sm:text-sm font-extrabold text-orange-500 font-mono">
                      {habit.currentStreak}d 🔥
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Best</span>
                    <span className="text-xs sm:text-sm font-bold text-amber-500 font-mono">
                      {habit.bestStreak}d 🏆
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Weekly</span>
                    <span className="text-xs sm:text-sm font-bold text-blue-500 font-mono">
                      {habit.weeklyConsistency}%
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Monthly</span>
                    <span className="text-xs sm:text-sm font-bold text-purple-500 font-mono">
                      {habit.monthlyConsistency}%
                    </span>
                  </div>
                </div>

                {/* 7-Day Consistency Week Heatmap (Mon-Sun) */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Weekly Consistency</span>
                    <span>{habit.weekLogs.filter(Boolean).length}/7 days</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5">
                    {habit.weekLogs.map((done, idx) => (
                      <div
                        key={idx}
                        className={`h-7 rounded-xl flex items-center justify-center text-[10px] font-bold transition-all ${
                          done
                            ? 'bg-emerald-500 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200/60 dark:border-slate-700/60'
                        }`}
                        title={`${weekDays[idx]}: ${done ? 'Completed' : 'Not completed'}`}
                      >
                        {weekDays[idx]}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 5. CREATE / EDIT HABIT MODAL                                   */}
      {/* ------------------------------------------------------------- */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                  <Flame className="w-4 h-4" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {editingHabit ? 'Edit Habit' : 'Create New Habit'}
                </h3>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitHabit} className="space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Habit Title *
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Daily Java DSA Practice, 20m Reading..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Frequency
                  </label>
                  <select
                    value={formData.frequency}
                    onChange={(e) => setFormData({ ...formData, frequency: e.target.value as any })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="DAILY">Daily</option>
                    <option value="WEEKLY">Weekly</option>
                    <option value="MONTHLY">Monthly</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Daily Target
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      value={formData.targetCount}
                      onChange={(e) => setFormData({ ...formData, targetCount: parseInt(e.target.value, 10) || 1 })}
                      className="w-20 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={formData.unit}
                      onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                      placeholder="times/mins"
                      className="flex-1 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description / Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Why does this habit matter to your goals?"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold transition-all shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : editingHabit ? (
                    'Save Changes'
                  ) : (
                    'Create Habit'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
