'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Sparkles,
  Zap,
  Timer,
  BookOpen,
  Flame,
  Target,
  ArrowRight,
  Brain,
  Moon,
  Sun,
  Filter,
  Check,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import {
  analyticsApi,
  ProgressAnalyticsResponse,
  AnalyticsTimeRange,
} from '@/lib/analytics-api';
import { briefingApi } from '@/lib/briefing-api';

export default function AnalyticsPage() {
  const [timeRange, setTimeRange] = useState<AnalyticsTimeRange>('week');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [showCustomInputs, setShowCustomInputs] = useState<boolean>(false);

  const [data, setData] = useState<ProgressAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<'weekly' | 'monthly'>('weekly');
  const [nightAnalytics, setNightAnalytics] = useState<any>(null);

  const loadAnalytics = useCallback(async (range: AnalyticsTimeRange, start?: string, end?: string) => {
    setLoading(true);
    try {
      const res = await analyticsApi.getAnalytics({
        timeRange: range,
        startDate: range === 'custom' ? start : undefined,
        endDate: range === 'custom' ? end : undefined,
      });
      setData(res);
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (timeRange === 'custom') {
      if (customStart && customEnd) {
        loadAnalytics('custom', customStart, customEnd);
      }
    } else {
      loadAnalytics(timeRange);
    }
    briefingApi.getNightReviewAnalytics().then((res) => setNightAnalytics(res)).catch(() => {});
  }, [timeRange, loadAnalytics]);

  const handleSelectRange = (range: AnalyticsTimeRange) => {
    setTimeRange(range);
    if (range === 'custom') {
      setShowCustomInputs(true);
      if (!customStart) {
        const d = new Date();
        d.setDate(d.getDate() - 14);
        setCustomStart(d.toISOString().split('T')[0]);
      }
      if (!customEnd) {
        setCustomEnd(new Date().toISOString().split('T')[0]);
      }
    } else {
      setShowCustomInputs(false);
    }
  };

  const handleApplyCustomRange = () => {
    if (customStart && customEnd) {
      loadAnalytics('custom', customStart, customEnd);
    }
  };

  // Safe data shortcuts
  const summary = data?.summary;
  const aiInsights = data?.aiInsights || [];
  const hourly = data?.hourlyDistribution || [];
  const peakPeriod = data?.peakPeriod;
  const lateNight = data?.lateNightPattern;
  const categories = data?.categoryBreakdown || [];

  const completionInsight = aiInsights.find((i) => i.type === 'completion');
  const peakInsight = aiInsights.find((i) => i.type === 'peak_hour');
  const lateNightInsight = aiInsights.find((i) => i.type === 'postpone_pattern');
  const additionalInsights = aiInsights.filter(
    (i) => !['completion', 'peak_hour', 'postpone_pattern'].includes(i.type),
  );

  const totalFocusStudyHours = (summary?.focusHours || 0) + (summary?.studyHours || 0);
  const focusRatio = totalFocusStudyHours > 0 ? Math.round(((summary?.focusHours || 0) / totalFocusStudyHours) * 100) : 60;
  const studyRatio = 100 - focusRatio;

  // Maximum completions in daily trend for chart scaling
  const maxDailyTasks = Math.max(
    5,
    ...(data?.dailyProductivity?.map((d) => d.tasksCompleted + d.tasksMissed) || [6]),
  );

  // Maximum hourly activity for hourly chart scaling
  const maxHourlyActivity = Math.max(
    4,
    ...(hourly.map((h) => h.completions + Math.round(h.focusMinutes / 30)) || [5]),
  );

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16">
      {/* Top Header & Date Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500">
              <BarChart3 className="w-4 h-4" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Progress Analytics
            </h1>
            <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-500 dark:text-slate-400">
              Descriptive Analytics
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Execution velocity, circadian activity cadence, and deep focus allocation
          </p>
        </div>

        {/* Date Filter Pills & Refresh */}
        <div className="flex items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'week', label: 'This week' },
                { id: 'month', label: 'This month' },
                { id: 'custom', label: 'Custom range' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                onClick={() => handleSelectRange(item.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  timeRange === item.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm border border-slate-200/60 dark:border-slate-700 font-bold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => loadAnalytics(timeRange, customStart, customEnd)}
            disabled={loading}
            title="Refresh analytics data"
            className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-500' : ''}`} />
          </button>
        </div>
      </div>

      {/* Descriptive Analytics Philosophy Banner */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-purple-500/10 border border-blue-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-500 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              Descriptive Analytics Engine
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 font-medium">Non-Judgmental</span>
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              LifePilot presents objective behavioral cadence, circadian rhythms, and focus time allocations rather than an arbitrary or punitive score.
            </p>
          </div>
        </div>
        <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 shrink-0">
          Range: {data?.dateRange?.formatted || 'Active Window'}
        </div>
      </div>

      {/* Custom Date Range Inline Inputs */}
      {showCustomInputs && (
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3 animate-in fade-in">
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">From:</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border-none text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">To:</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border-none text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <button
            onClick={handleApplyCustomRange}
            className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-all cursor-pointer"
          >
            Apply Range
          </button>
          {data?.dateRange.formatted && (
            <span className="text-[11px] font-mono text-slate-400 ml-auto">
              Active: {data.dateRange.formatted}
            </span>
          )}
        </div>
      )}

      {/* AI Weekly Insights Hero Cards (Non-Judgmental Descriptive Findings) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
              <Brain className="w-3.5 h-3.5" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              AI Weekly Progress Insights
            </h2>
          </div>
          <span className="text-[11px] text-slate-400 font-mono">
            Pattern Analysis Engine
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 1. Completion Rate Insight (Exact user quote requirement) */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-emerald-500/5 via-white dark:via-slate-900/60 to-emerald-500/10 border border-emerald-500/20 shadow-sm relative overflow-hidden group">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                Execution Volume
              </span>
              <div className="w-7 h-7 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                &ldquo;{completionInsight?.message || `You completed ${summary?.completionRate ?? 82}% of your planned tasks this week.`}&rdquo;
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                {completionInsight?.actionableTip || `${summary?.tasksCompleted ?? 23} tasks delivered with ${summary?.tasksMissed ?? 5} deferred or rescheduled for upcoming sprints.`}
              </p>
            </div>
          </div>

          {/* 2. Peak Flow Window (Exact user quote requirement) */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-amber-500/5 via-white dark:via-slate-900/60 to-amber-500/10 border border-amber-500/20 shadow-sm relative overflow-hidden group">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                Peak Flow Rhythm
              </span>
              <div className="w-7 h-7 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                <Zap className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                &ldquo;{peakInsight?.message || `Your most productive period was ${peakPeriod?.label || '6 PM–9 PM'}.`}&rdquo;
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                {peakInsight?.actionableTip || (peakPeriod?.description || `Activity velocity peaks during this twilight window, accounting for ${peakPeriod?.percentage ?? 43}% of your completed focus sprints.`)}
              </p>
            </div>
          </div>

          {/* 3. Evening Postponement Cadence (Exact user quote requirement) */}
          <div className="p-5 rounded-3xl bg-gradient-to-br from-indigo-500/5 via-white dark:via-slate-900/60 to-purple-500/10 border border-indigo-500/20 shadow-sm relative overflow-hidden group">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                Evening Cadence Pattern
              </span>
              <div className="w-7 h-7 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                <Moon className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                &ldquo;{lateNightInsight?.message || "You frequently postpone tasks scheduled after 10 PM."}&rdquo;
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
                {lateNightInsight?.actionableTip || (lateNight?.observation || `Tasks set after 22:00 have a ${lateNight?.postponeRate ?? 75}% rollover rate. Reserving late hours for reflection avoids friction.`)}
              </p>
            </div>
          </div>
        </div>

        {/* Additional Dynamic AI Insights */}
        {additionalInsights.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {additionalInsights.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 flex items-start gap-3"
              >
                <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div className="space-y-0.5 flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                      {item.title}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono capitalize">
                      {item.type}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {item.message}
                  </p>
                  {item.actionableTip && (
                    <p className="text-[11px] text-slate-400 italic">
                      Tip: {item.actionableTip}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Core Descriptive Metric KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Tasks Completed & Missed */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Task Velocity</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 dark:text-white font-mono">
                {summary?.tasksCompleted ?? 0}
              </span>
              <span className="text-xs font-semibold text-emerald-500 font-mono">
                / {summary?.totalTasksPlanned ?? 0} planned
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2">
              <span>{summary?.completionRate ?? 0}% completed</span>
              <span className="text-rose-500 font-medium">{summary?.tasksMissed ?? 0} missed/deferred</span>
            </div>
            {/* Progress bar */}
            <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-1.5 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full"
                style={{ width: `${summary?.completionRate ?? 0}%` }}
              />
            </div>
          </div>
        </div>

        {/* 2. Focus Hours */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Deep Focus Time</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <Timer className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-amber-600 dark:text-amber-400 font-mono">
                {summary?.focusHours ?? 0}
              </span>
              <span className="text-xs font-normal text-slate-400">hours</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 flex items-center justify-between">
              <span>{summary?.focusMinutes ?? 0} total minutes</span>
              <Link href="/focus" className="text-amber-500 hover:text-amber-400 font-medium">
                Focus Studio &rarr;
              </Link>
            </p>
          </div>
        </div>

        {/* 3. Study Hours */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Academic / Study Hours</span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-blue-600 dark:text-blue-400 font-mono">
                {summary?.studyHours ?? 0}
              </span>
              <span className="text-xs font-normal text-slate-400">hours</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 flex items-center justify-between">
              <span>{summary?.studyMinutes ?? 0} study minutes</span>
              <Link href="/study" className="text-blue-500 hover:text-blue-400 font-medium">
                Study Planner &rarr;
              </Link>
            </p>
          </div>
        </div>

        {/* 4. Habit Streak & Goal Progress */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Habits & Goal Momentum</span>
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-500 flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-purple-600 dark:text-purple-400 font-mono">
                {summary?.bestHabitStreak ?? 0}
              </span>
              <span className="text-xs font-normal text-slate-400">day streak</span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2">
              <span>Goal progress: {summary?.averageGoalProgress ?? 0}%</span>
              <span>{summary?.habitCheckinsCount ?? 0} check-ins</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Velocity & Task Completion Trend (2 cols) */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-500" />
                <span>Execution Velocity Timeline</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tasks completed vs missed across selected days
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-emerald-500" /> Completed
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-rose-500/70" /> Missed / Postponed
              </span>
            </div>
          </div>

          {/* Bar Chart Visualization */}
          <div className="pt-4">
            <div className="h-48 flex items-end justify-between gap-2 sm:gap-4 px-2 border-b border-slate-100 dark:border-slate-800/80 pb-2">
              {data?.dailyProductivity?.map((day) => {
                const total = day.tasksCompleted + day.tasksMissed;
                const completedHeight = Math.max(6, Math.round((day.tasksCompleted / maxDailyTasks) * 100));
                const missedHeight = day.tasksMissed > 0 ? Math.max(6, Math.round((day.tasksMissed / maxDailyTasks) * 100)) : 0;

                return (
                  <div key={day.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                    {/* Hover tooltip */}
                    <div className="text-[10px] font-mono text-slate-400 group-hover:text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                      {day.tasksCompleted}/{total} ({day.completionRate}%)
                    </div>

                    {/* Stacked bar */}
                    <div className="w-full max-w-[38px] bg-slate-100 dark:bg-slate-800/60 rounded-t-xl overflow-hidden flex flex-col justify-end h-full">
                      {/* Missed segment */}
                      {missedHeight > 0 && (
                        <div
                          style={{ height: `${missedHeight}%` }}
                          className="w-full bg-rose-500/60 transition-all duration-300"
                        />
                      )}
                      {/* Completed segment */}
                      <div
                        style={{ height: `${completedHeight}%` }}
                        className="w-full bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-t-md transition-all duration-300"
                      />
                    </div>

                    {/* Day label */}
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {day.dayName}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Chart 2: Category Effort Distribution (1 col) */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm space-y-6">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-purple-500" />
              <span>Category Allocation</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Task balance across cognitive domains
            </p>
          </div>

          <div className="space-y-4">
            {categories.map((cat, idx) => {
              const gradients = [
                'from-blue-500 to-indigo-500',
                'from-emerald-500 to-teal-500',
                'from-purple-500 to-pink-500',
                'from-amber-500 to-orange-500',
                'from-rose-500 to-red-500',
              ];
              const gradient = gradients[idx % gradients.length];

              return (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {cat.category}
                    </span>
                    <span className="font-mono text-slate-500 text-[11px]">
                      {cat.tasksCompleted} tasks ({cat.percentage}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${gradient} transition-all duration-500`}
                      style={{ width: `${Math.max(6, cat.percentage)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3.5 rounded-2xl bg-blue-500/5 border border-blue-500/15 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            Maintaining a <strong>60/40 balance</strong> between Core Focus (Work/Study) and Wellness (Health/Fitness) prevents burnout.
          </div>
        </div>
      </div>

      {/* Focus & Study Allocation Balance Meter */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-500" />
              <span>Deep Focus vs Academic Study Allocation</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Deep work state volume compared against dedicated course and exam prep time
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono">
            <span className="flex items-center gap-1.5 text-amber-500">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Deep Focus: {summary?.focusHours || 0}h ({focusRatio}%)
            </span>
            <span className="flex items-center gap-1.5 text-blue-500">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> Academic Study: {summary?.studyHours || 0}h ({studyRatio}%)
            </span>
          </div>
        </div>

        {/* Dual Progress Bar */}
        <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
          <div
            style={{ width: `${focusRatio}%` }}
            className="h-full bg-gradient-to-r from-amber-500 to-orange-400 transition-all duration-500"
            title={`Focus: ${summary?.focusHours || 0} hrs`}
          />
          <div
            style={{ width: `${studyRatio}%` }}
            className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
            title={`Study: ${summary?.studyHours || 0} hrs`}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
          <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/10">
            <span className="text-slate-400 text-[11px]">Deep Sessions</span>
            <div className="text-base font-bold text-amber-500 font-mono mt-0.5">
              {summary?.focusMinutes || 0}m
            </div>
          </div>
          <div className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/10">
            <span className="text-slate-400 text-[11px]">Study Minutes</span>
            <div className="text-base font-bold text-blue-500 font-mono mt-0.5">
              {summary?.studyMinutes || 0}m
            </div>
          </div>
          <div className="p-3 rounded-xl bg-purple-500/5 border border-purple-500/10">
            <span className="text-slate-400 text-[11px]">Habit Check-Ins</span>
            <div className="text-base font-bold text-purple-500 font-mono mt-0.5">
              {summary?.habitCheckinsCount || 0}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/10">
            <span className="text-slate-400 text-[11px]">Active Goals Progress</span>
            <div className="text-base font-bold text-emerald-500 font-mono mt-0.5">
              {summary?.averageGoalProgress || 0}%
            </div>
          </div>
        </div>
      </div>

      {/* Chart 3: Circadian 24-Hour Rhythm & Peak Window Analysis */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <span>Circadian Activity Heatmap (24-Hour Distribution)</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Task completions and focus intensity by hour of the day
            </p>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="flex items-center gap-1.5 font-medium text-amber-500">
              <span className="w-2.5 h-2.5 rounded bg-amber-500" /> Peak Window ({peakPeriod?.label || '6 PM–9 PM'})
            </span>
            <span className="flex items-center gap-1.5 font-medium text-indigo-400">
              <span className="w-2.5 h-2.5 rounded bg-indigo-500" /> Post-10 PM Cadence
            </span>
          </div>
        </div>

        {/* 24-Hour Grid Bar Chart */}
        <div className="pt-2">
          <div className="h-40 flex items-end justify-between gap-1 sm:gap-1.5 px-1 border-b border-slate-100 dark:border-slate-800/80 pb-2">
            {hourly.map((item) => {
              const activityScore = item.completions + Math.round(item.focusMinutes / 30);
              const heightPct = Math.max(8, Math.round((activityScore / maxHourlyActivity) * 100));

              return (
                <div key={item.hour} className="flex-1 flex flex-col items-center gap-1 h-full justify-end group">
                  {/* Tooltip on hover */}
                  <span className="text-[9px] font-mono text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                    {item.completions}t
                  </span>

                  {/* Hourly Bar */}
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-t-sm transition-all duration-300 ${
                      item.isPeakPeriod
                        ? 'bg-gradient-to-t from-amber-600 to-amber-400 shadow-md shadow-amber-500/20'
                        : item.isLateNight
                        ? 'bg-gradient-to-t from-indigo-700 to-indigo-500/80'
                        : activityScore > 0
                        ? 'bg-slate-300 dark:bg-slate-700 group-hover:bg-blue-500'
                        : 'bg-slate-100 dark:bg-slate-800/40'
                    }`}
                  />

                  {/* Hour label */}
                  {item.hour % 3 === 0 && (
                    <span className="text-[10px] font-mono text-slate-400">
                      {item.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs text-slate-500 dark:text-slate-400 gap-2">
            <div className="flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>
                <strong>Peak Focus:</strong> {peakPeriod?.description || 'Your most productive period was 6 PM–9 PM.'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Moon className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
              <span>
                <strong>Late Night:</strong> {lateNight?.observation || 'You frequently postpone tasks scheduled after 10 PM.'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Weekly vs Monthly Productivity Cadence Section */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-500" />
              <span>Productivity Cadence Comparison</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Weekly consistency vs Monthly aggregate trends
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
            <button
              onClick={() => setActiveTab('weekly')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer font-semibold ${
                activeTab === 'weekly'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              Weekly View
            </button>
            <button
              onClick={() => setActiveTab('monthly')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer font-semibold ${
                activeTab === 'monthly'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              Monthly View
            </button>
          </div>
        </div>

        {activeTab === 'weekly' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200/60 dark:border-slate-800">
              <div>
                <span className="text-xs text-slate-400">Current Week Aggregate</span>
                <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {data?.weeklyProductivity.tasksCompleted ?? 0} Tasks Completed ({data?.weeklyProductivity.completionRate ?? 0}% Rate)
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400">Deep Work Volume</span>
                <div className="text-lg font-bold text-amber-500 font-mono mt-0.5">
                  {data?.weeklyProductivity.focusHours ?? 0} hrs
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-400">Tasks Missed</span>
                <div className="text-base font-bold text-rose-500 font-mono mt-1">
                  {data?.weeklyProductivity.tasksMissed ?? 0}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-400">Study Volume</span>
                <div className="text-base font-bold text-blue-500 font-mono mt-1">
                  {data?.weeklyProductivity.studyHours ?? 0} hrs
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-400">Habit Check-Ins</span>
                <div className="text-base font-bold text-purple-500 font-mono mt-1">
                  {summary?.habitCheckinsCount ?? 0}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <span className="text-slate-400">Active Goals</span>
                <div className="text-base font-bold text-emerald-500 font-mono mt-1">
                  {summary?.activeGoalsCount ?? 0}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200/60 dark:border-slate-800">
              <div>
                <span className="text-xs text-slate-400">{data?.monthlyProductivity.monthLabel}</span>
                <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  {data?.monthlyProductivity.tasksCompleted ?? 0} Tasks Completed ({data?.monthlyProductivity.completionRate ?? 0}% Rate)
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400">Monthly Focus Volume</span>
                <div className="text-lg font-bold text-amber-500 font-mono mt-0.5">
                  {data?.monthlyProductivity.focusHours ?? 0} hrs
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              {data?.monthlyProductivity.weeklyTrend.map((w) => (
                <div key={w.weekLabel} className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-800 space-y-1">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">{w.weekLabel}</span>
                  <div className="text-base font-bold font-mono text-emerald-500">
                    {w.completionRate}% completion
                  </div>
                  <span className="text-[10px] text-slate-400 block font-mono">
                    {w.completed} tasks • {w.focusHours}h focus
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 6. STEP 23: NIGHT REVIEWS RECAP & ANALYTICS PERSISTENCE       */}
      {/* ------------------------------------------------------------- */}
      <div className="p-6 rounded-3xl bg-slate-900 border border-indigo-500/30 text-white shadow-xl shadow-indigo-950/20 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold">
              <Moon className="w-3.5 h-3.5 text-indigo-300" />
              <span>STEP 23: Night Review Analytics</span>
            </div>
            <h2 className="text-xl font-extrabold text-white">Night Reviews Consistency & Reflections</h2>
            <p className="text-xs text-slate-400">
              Historical evening reflections, rescheduled tasks, and daily momentum logs.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono px-3 py-1.5 rounded-xl bg-slate-800 text-indigo-300 border border-indigo-500/20">
              {nightAnalytics?.totalReviews ?? 0} Reviews Logged
            </span>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-1">
            <span className="text-[11px] text-slate-400 font-medium">Logged Reviews</span>
            <div className="text-xl font-bold font-mono text-indigo-400">{nightAnalytics?.totalReviews ?? 0}</div>
            <span className="text-[10px] text-slate-500">end-of-day reviews</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-1">
            <span className="text-[11px] text-slate-400 font-medium">Avg Habit Rate</span>
            <div className="text-xl font-bold font-mono text-cyan-400">{nightAnalytics?.averageHabitCompletionRate ?? 0}%</div>
            <span className="text-[10px] text-slate-500">completion consistency</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-1">
            <span className="text-[11px] text-slate-400 font-medium">Study Reviewed</span>
            <div className="text-xl font-bold font-mono text-purple-400">{nightAnalytics?.totalStudyHours ?? 0}h</div>
            <span className="text-[10px] text-slate-500">cumulative study</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-1">
            <span className="text-[11px] text-slate-400 font-medium">Tasks Moved</span>
            <div className="text-xl font-bold font-mono text-amber-400">{nightAnalytics?.totalRescheduledTasks ?? 0}</div>
            <span className="text-[10px] text-slate-500">rescheduled to tomorrow</span>
          </div>
        </div>

        {/* Recent Reviews list if available */}
        {nightAnalytics?.reviews && nightAnalytics.reviews.length > 0 && (
          <div className="space-y-2 pt-2">
            <span className="text-xs font-semibold text-slate-300">Recent Evening Reflections:</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {nightAnalytics.reviews.slice(0, 6).map((rev: any) => (
                <div
                  key={rev.id || rev.date}
                  className="p-3 rounded-xl bg-slate-800/40 border border-slate-700/60 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-indigo-300 font-semibold">{rev.date}</span>
                    {rev.mood && (
                      <span className="px-2 py-0.5 rounded-md bg-indigo-950/60 text-[10px] font-semibold text-indigo-300 border border-indigo-500/30">
                        {rev.mood}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 flex items-center gap-2">
                    <span className="text-emerald-400">✓ {rev.completedTasksCount} done</span>
                    <span>•</span>
                    <span className="text-amber-400">↻ {rev.rescheduledTasksCount} moved</span>
                  </div>
                  {rev.notes && (
                    <p className="text-[11px] text-slate-300 italic line-clamp-2">
                      &quot;{rev.notes}&quot;
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
