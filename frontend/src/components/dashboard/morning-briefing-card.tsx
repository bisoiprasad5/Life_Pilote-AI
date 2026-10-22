'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Sun,
  Sparkles,
  X,
  Clock,
  BookOpen,
  Briefcase,
  AlertCircle,
  CheckCircle2,
  RotateCw,
  Eye,
  ChevronRight,
  Flame,
  ArrowUpRight,
} from 'lucide-react';
import {
  briefingApi,
  MorningBriefingData,
  BriefingPriorityItem,
  BriefingUpcomingItem,
} from '@/lib/briefing-api';
import { PriorityBadge, CategoryBadge } from '@/components/ui/badge';

interface MorningBriefingCardProps {
  onTaskUpdated?: () => void;
}

export function MorningBriefingCard({ onTaskUpdated }: MorningBriefingCardProps) {
  const [briefing, setBriefing] = useState<MorningBriefingData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDismissing, setIsDismissing] = useState(false);
  const [isDismissedLocally, setIsDismissedLocally] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBriefing = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await briefingApi.getMorningBriefing();
      setBriefing(data);
      if (data?.isDismissed) {
        setIsDismissedLocally(true);
      }
    } catch (err: any) {
      console.error('Failed to load morning briefing:', err);
      setError('Unable to load morning briefing at this moment.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBriefing();
  }, [fetchBriefing]);

  const handleDismiss = async () => {
    try {
      setIsDismissing(true);
      setIsDismissedLocally(true);
      await briefingApi.dismissBriefing();
    } catch (err) {
      console.error('Failed to dismiss briefing:', err);
    } finally {
      setIsDismissing(false);
    }
  };

  const handleRestore = async () => {
    try {
      setIsDismissedLocally(false);
      await briefingApi.resetDismissal();
      await fetchBriefing();
    } catch (err) {
      console.error('Failed to restore briefing:', err);
      setIsDismissedLocally(false);
    }
  };

  // If loading and no briefing yet
  if (isLoading && !briefing) {
    return (
      <div className="p-6 rounded-3xl bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-purple-500/10 border border-amber-200/60 dark:border-amber-500/20 animate-pulse">
        <div className="flex items-center justify-between mb-4">
          <div className="h-6 w-48 bg-amber-200 dark:bg-amber-900/40 rounded-lg" />
          <div className="h-6 w-20 bg-slate-200 dark:bg-slate-800 rounded-lg" />
        </div>
        <div className="space-y-3">
          <div className="h-4 w-full bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
        </div>
      </div>
    );
  }

  // If dismissed, show a subtle banner with option to re-open
  if (isDismissedLocally || briefing?.isDismissed) {
    return (
      <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/5 via-orange-500/5 to-slate-100/50 dark:from-amber-950/20 dark:via-orange-950/10 dark:to-slate-900/40 border border-amber-200/50 dark:border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition-all shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <Sun className="w-4 h-4" />
          </div>
          <div>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Morning briefing dismissed for today
            </span>
            <span className="text-slate-500 dark:text-slate-400 ml-2 hidden sm:inline">
              — Your day is set!
            </span>
          </div>
        </div>

        <button
          onClick={handleRestore}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium transition-all cursor-pointer shadow-xs self-end sm:self-auto"
        >
          <Eye className="w-3.5 h-3.5 text-amber-500" />
          <span>View Briefing</span>
        </button>
      </div>
    );
  }

  if (error || !briefing) {
    return null; // Silently hide or degrade gracefully
  }

  const { greeting, priorities, upcoming, aiRecommendation, date } = briefing;

  return (
    <div
      id="morning-briefing-card"
      className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500/[0.08] via-orange-500/[0.04] to-indigo-500/[0.06] dark:from-amber-950/40 dark:via-slate-900/60 dark:to-indigo-950/40 border border-amber-200/80 dark:border-amber-500/25 p-6 sm:p-7 shadow-sm dark:shadow-xl transition-all"
    >
      {/* Background radial highlight */}
      <div className="absolute top-0 right-0 -mt-12 -mr-12 w-64 h-64 bg-amber-400/10 dark:bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header Row: Good morning! + Date + Dismiss button */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-amber-200/50 dark:border-amber-500/20">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white shadow-md shadow-amber-500/25">
            <Sun className="w-6 h-6 animate-spin-slow" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 text-[11px] font-semibold tracking-wide uppercase">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Daily Morning Briefing</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white mt-0.5">
              {greeting}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {date} · Prepared from your real schedule
            </p>
          </div>
        </div>

        {/* Action button to dismiss the briefing */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            id="refresh-briefing-btn"
            onClick={fetchBriefing}
            title="Refresh briefing"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800/60 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-all cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            id="dismiss-briefing-btn"
            onClick={handleDismiss}
            disabled={isDismissing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200/80 dark:border-slate-700/80 hover:border-rose-300 dark:hover:border-rose-800 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-semibold transition-all shadow-xs cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Dismiss Briefing</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Priorities & Upcoming Schedule */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        {/* LEFT COLUMN: Today's priorities (1. Important, 2. Study, 3. Project) */}
        <div className="lg:col-span-7 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Today&apos;s Priorities
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
              Top 3 Objectives
            </span>
          </div>

          <div className="space-y-2.5">
            {/* 1. Important Task */}
            <div className="p-3.5 rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 hover:border-amber-300 dark:hover:border-amber-500/40 shadow-xs transition-all flex items-start gap-3">
              <div className="w-7 h-7 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5">
                1
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-500 dark:text-rose-400">
                    Important Task
                  </span>
                  {priorities.importantTask && (
                    <PriorityBadge priority={priorities.importantTask.priority as any} />
                  )}
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                  {priorities.importantTask ? priorities.importantTask.title : 'No critical tasks pending'}
                </div>
                {priorities.importantTask && (
                  <div className="flex items-center gap-2 mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <CategoryBadge category={priorities.importantTask.category} />
                    {priorities.importantTask.startTime && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {priorities.importantTask.startTime}
                      </span>
                    )}
                    {priorities.importantTask.estimatedMinutes && (
                      <span>{priorities.importantTask.estimatedMinutes} min</span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 2. Study Task */}
            <div className="p-3.5 rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 hover:border-indigo-300 dark:hover:border-indigo-500/40 shadow-xs transition-all flex items-start gap-3">
              <div className="w-7 h-7 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5">
                2
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    Study Task
                  </span>
                  {priorities.studyTask && (
                    <PriorityBadge priority={priorities.studyTask.priority as any} />
                  )}
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                  {priorities.studyTask ? priorities.studyTask.title : 'No study sessions scheduled'}
                </div>
                {priorities.studyTask && (
                  <div className="flex items-center gap-2 mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <CategoryBadge category={priorities.studyTask.category} />
                    {priorities.studyTask.startTime && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {priorities.studyTask.startTime}
                      </span>
                    )}
                    {priorities.studyTask.estimatedMinutes && (
                      <span>{priorities.studyTask.estimatedMinutes} min</span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* 3. Project Task */}
            <div className="p-3.5 rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 hover:border-blue-300 dark:hover:border-blue-500/40 shadow-xs transition-all flex items-start gap-3">
              <div className="w-7 h-7 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs flex-shrink-0 mt-0.5">
                3
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1">
                    <Briefcase className="w-3 h-3" />
                    Project Task
                  </span>
                  {priorities.projectTask && (
                    <PriorityBadge priority={priorities.projectTask.priority as any} />
                  )}
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5">
                  {priorities.projectTask ? priorities.projectTask.title : 'No project items scheduled'}
                </div>
                {priorities.projectTask && (
                  <div className="flex items-center gap-2 mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <CategoryBadge category={priorities.projectTask.category} />
                    {priorities.projectTask.startTime && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {priorities.projectTask.startTime}
                      </span>
                    )}
                    {priorities.projectTask.estimatedMinutes && (
                      <span>{priorities.projectTask.estimatedMinutes} min</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Upcoming Schedule (- Time + task) */}
        <div className="lg:col-span-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-500" />
              Upcoming
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
              Schedule order
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 space-y-2.5">
            {upcoming.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-4 text-center">
                No upcoming timed tasks for today.
              </p>
            ) : (
              upcoming.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 text-xs py-1.5 border-b border-slate-100 dark:border-slate-800/60 last:border-none"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-slate-400 font-bold">-</span>
                    <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded-lg border border-indigo-200/60 dark:border-indigo-800/40 flex-shrink-0">
                      {item.time}
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {item.task}
                    </span>
                  </div>
                  {item.priority && (
                    <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 flex-shrink-0">
                      {item.priority}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM SECTION: AI Recommendation */}
      <div className="relative z-10 mt-6 pt-5 border-t border-amber-200/50 dark:border-amber-500/20">
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-purple-500/10 via-indigo-500/10 to-blue-500/10 dark:from-purple-950/40 dark:via-indigo-950/30 dark:to-blue-950/30 border border-purple-200/80 dark:border-purple-500/30">
          <div className="flex items-center gap-2 text-purple-700 dark:text-purple-300 font-bold text-xs uppercase tracking-wider mb-2">
            <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
            <span>AI Recommendation</span>
          </div>

          <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-normal">
            {aiRecommendation?.explanation ||
              'Starting with your primary priority will establish strong psychological momentum for the rest of your commitments.'}
          </p>
        </div>
      </div>
    </div>
  );
}
