'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Moon,
  Sparkles,
  Clock,
  BookOpen,
  Flame,
  CheckCircle2,
  AlertCircle,
  Calendar,
  ArrowRight,
  TrendingUp,
  RotateCw,
} from 'lucide-react';
import { briefingApi, NightReviewData } from '@/lib/briefing-api';
import { NightReviewModal } from './night-review-modal';

interface NightReviewCardProps {
  onTaskUpdated?: () => void;
}

export function NightReviewCard({ onTaskUpdated }: NightReviewCardProps) {
  const [reviewData, setReviewData] = useState<NightReviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const fetchNightReview = useCallback(async () => {
    try {
      setLoading(true);
      const data = await briefingApi.getNightReview();
      setReviewData(data);
    } catch (err) {
      console.error('Failed to load night review card data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNightReview();
  }, [fetchNightReview]);

  const handleUpdated = () => {
    fetchNightReview();
    if (onTaskUpdated) onTaskUpdated();
  };

  if (loading && !reviewData) {
    return (
      <div className="p-6 rounded-3xl bg-slate-900/60 border border-indigo-500/20 animate-pulse">
        <div className="flex items-center justify-between mb-4">
          <div className="h-6 w-48 bg-slate-800 rounded-lg" />
          <div className="h-6 w-24 bg-slate-800 rounded-lg" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 bg-slate-800/60 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        id="night-review-card"
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950/70 via-purple-950/40 to-slate-900 border border-indigo-500/30 p-6 sm:p-7 shadow-lg shadow-indigo-950/30 transition-all hover:border-indigo-400/50"
      >
        {/* Glow Effects */}
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-56 h-56 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 -mb-12 w-48 h-48 bg-purple-600/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 space-y-5">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold">
                <Moon className="w-3.5 h-3.5 text-indigo-300" />
                <span>STEP 23: Night Review</span>
                <span className="text-slate-400 font-mono">· {reviewData?.formattedDate}</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
                <span>End-of-Day Review & Reflection</span>
                <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
              </h3>
            </div>

            <button
              id="open-night-review-modal-button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white text-xs sm:text-sm font-bold shadow-md shadow-indigo-600/30 transition-all cursor-pointer hover:scale-[1.03] active:scale-95"
            >
              <Moon className="w-4 h-4" />
              <span>Start Night Review</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* Completed */}
            <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-emerald-500/20 flex flex-col justify-between">
              <span className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Completed
              </span>
              <span className="text-xl font-extrabold text-white font-mono mt-1">
                {reviewData?.completedTasksCount ?? 0}
              </span>
              <span className="text-[10px] text-slate-400">tasks finished today</span>
            </div>

            {/* Missed */}
            <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-amber-500/20 flex flex-col justify-between">
              <span className="text-[11px] text-amber-400 font-semibold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                Missed / Incomplete
              </span>
              <span className="text-xl font-extrabold text-white font-mono mt-1">
                {reviewData?.missedTasksCount ?? 0}
              </span>
              <span className="text-[10px] text-slate-400">can move to tomorrow</span>
            </div>

            {/* Study & Focus */}
            <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-purple-500/20 flex flex-col justify-between">
              <span className="text-[11px] text-purple-400 font-semibold flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                Study & Focus
              </span>
              <span className="text-xl font-extrabold text-white font-mono mt-1">
                {reviewData?.focusTime.formatted || '0m'}
              </span>
              <span className="text-[10px] text-slate-400">
                {reviewData?.studyTime.formatted || '0m'} study
              </span>
            </div>

            {/* Habits */}
            <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-cyan-500/20 flex flex-col justify-between">
              <span className="text-[11px] text-cyan-400 font-semibold flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                Habits Rate
              </span>
              <span className="text-xl font-extrabold text-white font-mono mt-1">
                {reviewData?.habitCompletion.completionRate ?? 0}%
              </span>
              <span className="text-[10px] text-slate-400">
                {reviewData?.habitCompletion.completedHabits ?? 0}/
                {reviewData?.habitCompletion.totalHabits ?? 0} checked
              </span>
            </div>
          </div>

          {/* Tomorrow peek / rescheduling prompt teaser */}
          {reviewData?.missedTasks && reviewData.missedTasks.length > 0 ? (
            <div className="p-3.5 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 flex items-center justify-between text-xs text-indigo-200">
              <div className="flex items-center gap-2 truncate">
                <AlertCircle className="w-4 h-4 text-indigo-400 shrink-0" />
                <span className="truncate">
                  <strong>What would you like to move to tomorrow?</strong> You have{' '}
                  <span className="font-bold text-white">{reviewData.missedTasks.length}</span> missed task(s).
                </span>
              </div>
              <button
                onClick={() => setModalOpen(true)}
                className="text-xs text-indigo-300 hover:text-white font-bold underline shrink-0 ml-3 cursor-pointer"
              >
                Select Tasks →
              </button>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-slate-900/40 border border-slate-700/50 flex items-center justify-between text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>All tasks for today completed! Ready for a restful evening.</span>
              </div>
              <button
                onClick={() => setModalOpen(true)}
                className="text-xs text-slate-400 hover:text-white font-medium underline cursor-pointer"
              >
                Log Reflection →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Full Modal Experience */}
      <NightReviewModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onTasksUpdated={handleUpdated}
        initialData={reviewData}
      />
    </>
  );
}
