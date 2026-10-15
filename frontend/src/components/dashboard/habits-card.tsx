'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Flame, Check, Trophy, ArrowRight, Sparkles } from 'lucide-react';
import { habitsApi, HabitItem as LiveHabitItem } from '@/lib/habits-api';
import { dashboardApi, HabitItem as FallbackHabitItem } from '@/lib/dashboard-api';

interface NormalizedHabit {
  id: string;
  title: string;
  isCompleted: boolean;
  streak: number;
  icon?: string;
}

export function HabitsCard() {
  const [habits, setHabits] = useState<NormalizedHabit[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHabits = useCallback(async () => {
    try {
      const live = await habitsApi.getHabits();
      if (live && live.length > 0) {
        setHabits(
          live.map((h) => ({
            id: h.id,
            title: h.title,
            isCompleted: !!h.isCompletedToday,
            streak: h.currentStreak || 0,
            icon: h.icon,
          })),
        );
        return;
      }
    } catch {
      // Fallback to local dashboard mock
    }
    const fallback = dashboardApi.getHabits();
    setHabits(
      fallback.map((h) => ({
        id: h.id,
        title: h.title,
        isCompleted: h.isCompleted,
        streak: h.streak,
        icon: h.icon,
      })),
    );
  }, []);

  useEffect(() => {
    fetchHabits().finally(() => setLoading(false));
  }, [fetchHabits]);

  const handleToggle = async (id: string) => {
    // Optimistic local update
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id === id) {
          const isCompleted = !h.isCompleted;
          const streak = isCompleted ? h.streak + 1 : Math.max(0, h.streak - 1);
          return { ...h, isCompleted, streak };
        }
        return h;
      }),
    );

    try {
      await habitsApi.toggleHabit(id);
    } catch {
      dashboardApi.toggleHabit(id);
    }
  };

  const completedCount = habits.filter((h) => h.isCompleted).length;
  const progressPercent = habits.length > 0 ? Math.round((completedCount / habits.length) * 100) : 0;

  return (
    <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm dark:shadow-lg space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-500 dark:text-orange-400">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Habit Progress</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {completedCount} of {habits.length} habits completed ({progressPercent}%)
            </p>
          </div>
        </div>

        <Link
          href="/habits"
          className="flex items-center gap-1 text-xs text-orange-500 dark:text-orange-400 hover:text-orange-600 dark:hover:text-orange-300 font-semibold transition-colors group"
        >
          <span>View All</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden border border-slate-200 dark:border-slate-700/50">
        <div
          className="h-full bg-gradient-to-r from-orange-500 to-amber-500 rounded-full transition-all duration-300 shadow-md shadow-orange-500/20"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Habits Checklist */}
      <div className="space-y-2 pt-1">
        {loading && habits.length === 0 ? (
          <div className="py-4 text-center text-xs text-slate-400">Loading habits...</div>
        ) : (
          habits.slice(0, 4).map((habit) => (
            <div
              key={habit.id}
              onClick={() => handleToggle(habit.id)}
              className={`flex items-center justify-between p-2.5 rounded-xl border transition-all cursor-pointer select-none ${
                habit.isCompleted
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-500/30 text-slate-700 dark:text-slate-300'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700/60 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-5 h-5 rounded-lg border flex items-center justify-center transition-all ${
                    habit.isCompleted
                      ? 'bg-emerald-500 border-emerald-400 text-white'
                      : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900/50'
                  }`}
                >
                  {habit.isCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>
                <span
                  className={`text-xs font-medium ${
                    habit.isCompleted ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {habit.title}
                </span>
              </div>

              <div className="flex items-center gap-1 text-[11px] font-mono font-semibold text-orange-500 dark:text-orange-400">
                <Flame className="w-3 h-3 fill-orange-500 dark:fill-orange-400" />
                <span>{habit.streak || 0}d</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

