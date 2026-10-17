'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Droplets,
  Droplet,
  Utensils,
  ShoppingCart,
  Plus,
  Trash2,
  Bell,
  BellRing,
  Clock,
  Sparkles,
  CheckCircle2,
  Check,
  Target,
  Edit2,
  X,
  TrendingUp,
  Calendar,
  AlertCircle,
  Volume2,
} from 'lucide-react';
import {
  waterApi,
  WaterDailySummary,
  WaterLog,
  QUICK_ADD_AMOUNTS,
  WaterReminderSettings,
} from '@/lib/water-api';

const TARGET_PRESETS = [2000, 2500, 3000, 3500, 4000];
const REMINDER_INTERVALS = [
  { value: 30, label: 'Every 30 mins' },
  { value: 60, label: 'Every 1 hour' },
  { value: 90, label: 'Every 1.5 hours' },
  { value: 120, label: 'Every 2 hours (Recommended)' },
  { value: 180, label: 'Every 3 hours' },
];

export default function WaterPage() {
  const [summary, setSummary] = useState<WaterDailySummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Custom logging input
  const [customMl, setCustomMl] = useState<string>('');

  // Target editing state
  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState<string>('2500');

  // Reminders state
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [reminderInterval, setReminderInterval] = useState(120);
  const [reminderChannel, setReminderChannel] = useState('IN_APP');
  const [savingReminders, setSavingReminders] = useState(false);

  const showToast = (msg: string) => {
    setActionMessage(msg);
    setTimeout(() => setActionMessage(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await waterApi.getTodaySummary();
      if (data) {
        setSummary(data);
        setTargetInput(data.dailyTarget.toString());
        if (data.reminderSettings) {
          setRemindersEnabled(data.reminderSettings.enabled);
          setReminderInterval(data.reminderSettings.intervalMinutes || 120);
          setReminderChannel(data.reminderSettings.channel || 'IN_APP');
        }
      }
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Log water intake
  const handleLogAmount = async (amount: number) => {
    if (amount <= 0) return;
    try {
      const updated = await waterApi.logIntake(amount);
      setSummary(updated);
      showToast(`💧 Added ${amount} ml of water. Keep hydrating!`);
    } catch (err: any) {
      showToast(err.message || 'Failed to log water intake');
    }
  };

  // Custom log submit
  const handleCustomLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseInt(customMl, 10);
    if (val > 0) {
      handleLogAmount(val);
      setCustomMl('');
    }
  };

  // Delete water log
  const handleDeleteLog = async (id: string, amount: number) => {
    try {
      const updated = await waterApi.deleteLog(id);
      setSummary(updated);
      showToast(`Removed ${amount} ml intake record.`);
    } catch (err: any) {
      showToast(err.message || 'Failed to delete record');
    }
  };

  // Update target
  const handleSaveTarget = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const newTarget = parseInt(targetInput, 10);
    if (!newTarget || newTarget < 500) return;

    try {
      const updated = await waterApi.setDailyTarget(newTarget);
      setSummary(updated);
      setIsEditingTarget(false);
      showToast(`Daily water target updated to ${newTarget} ml.`);
    } catch (err: any) {
      showToast(err.message || 'Failed to update target');
    }
  };

  // Toggle/Update reminders
  const handleToggleReminders = async (enabled: boolean) => {
    setRemindersEnabled(enabled);
    setSavingReminders(true);
    try {
      const updated = await waterApi.updateReminderSettings({
        enabled,
        intervalMinutes: reminderInterval,
        channel: reminderChannel,
      });
      setRemindersEnabled(updated.enabled);
      showToast(
        enabled
          ? `💧 Water reminders enabled (every ${reminderInterval} mins).`
          : 'Water reminders disabled.',
      );
    } catch (err: any) {
      showToast(err.message || 'Failed to update reminder settings');
    } finally {
      setSavingReminders(false);
    }
  };

  const handleUpdateReminderInterval = async (intervalMinutes: number) => {
    setReminderInterval(intervalMinutes);
    try {
      await waterApi.updateReminderSettings({
        enabled: remindersEnabled,
        intervalMinutes,
        channel: reminderChannel,
      });
      showToast(`Reminder frequency set to every ${intervalMinutes} minutes.`);
    } catch {
      // offline fallback
    }
  };

  const dailyTarget = summary?.dailyTarget || 2500;
  const currentIntake = summary?.currentIntake || 0;
  const remainingAmount = summary?.remainingAmount !== undefined ? summary.remainingAmount : Math.max(0, dailyTarget - currentIntake);
  const percentage = summary?.percentage !== undefined ? summary.percentage : Math.min(100, Math.round((currentIntake / dailyTarget) * 100));
  const isTargetMet = currentIntake >= dailyTarget;
  const logs = summary?.logs || [];
  const history7Days = summary?.history7Days || [];

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* =================================================================== */}
      {/* 1. TOP SUB-NAVIGATION TABS (Diet, Grocery, Water)                     */}
      {/* =================================================================== */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-3">
        <Link
          href="/diet"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-all"
        >
          <Utensils className="w-4 h-4 text-emerald-500" />
          Meal Plans
        </Link>
        <Link
          href="/grocery"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-all"
        >
          <ShoppingCart className="w-4 h-4 text-emerald-500" />
          Grocery List
        </Link>
        <Link
          href="/water"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-sm"
        >
          <Droplets className="w-4 h-4" />
          Water Tracking
          <span className="ml-1 px-1.5 py-0.5 text-[10px] rounded-full bg-blue-500 text-white font-bold">
            {percentage}%
          </span>
        </Link>
      </div>

      {/* =================================================================== */}
      {/* 2. HEADER                                                           */}
      {/* =================================================================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-3xl bg-gradient-to-r from-blue-600/15 via-cyan-600/10 to-teal-600/15 dark:from-blue-950/40 dark:via-slate-900/60 dark:to-cyan-950/40 border border-blue-500/20 dark:border-blue-500/30 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-inner">
            <Droplets className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              Smart Water Tracking
              <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                Step 18
              </span>
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Monitor daily intake, remaining quota &amp; optional smart hydration reminders
            </p>
          </div>
        </div>

        {/* Target Action */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsEditingTarget(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-blue-500 transition-all cursor-pointer shadow-sm"
          >
            <Target className="w-3.5 h-3.5 text-blue-500" />
            Target: {dailyTarget} ml
            <Edit2 className="w-3 h-3 text-slate-400 ml-1" />
          </button>
        </div>
      </div>

      {/* Toast Banner */}
      {actionMessage && (
        <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-blue-800 dark:text-blue-300 text-xs font-semibold flex items-center justify-between animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-500 flex-shrink-0" />
            <span>{actionMessage}</span>
          </div>
          <button
            onClick={() => setActionMessage(null)}
            className="text-blue-600 dark:text-blue-400 hover:opacity-75"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* 3. CORE METRICS HERO: Daily Target, Current Intake, Remaining       */}
      {/* =================================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Metric 1: Daily Target */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 dark:bg-blue-500/10 rounded-full blur-2xl group-hover:scale-125 transition-all" />
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Daily Target
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              {dailyTarget.toLocaleString()}
            </span>
            <span className="text-sm font-bold text-slate-500 dark:text-slate-400">ml</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
            Standard recommended wellness baseline for optimal cellular hydration.
          </p>
        </div>

        {/* Metric 2: Current Intake (with progress) */}
        <div className="p-6 rounded-3xl bg-gradient-to-br from-blue-500/10 via-cyan-500/5 to-transparent bg-white dark:bg-slate-900/60 border border-blue-500/30 dark:border-blue-500/40 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
              Current Intake
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-500 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
              <Droplet className="w-4 h-4 fill-white" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black text-blue-600 dark:text-blue-400 tracking-tight">
              {currentIntake.toLocaleString()}
            </span>
            <span className="text-sm font-bold text-slate-500 dark:text-slate-400">ml</span>
            <span className="ml-auto text-xs font-extrabold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-700 dark:text-blue-300">
              {percentage}%
            </span>
          </div>
          {/* Progress Bar */}
          <div className="w-full h-2.5 bg-blue-100 dark:bg-slate-800 rounded-full mt-3 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                isTargetMet
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                  : 'bg-gradient-to-r from-blue-500 to-cyan-400'
              }`}
              style={{ width: `${Math.min(100, percentage)}%` }}
            />
          </div>
        </div>

        {/* Metric 3: Remaining Amount */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm relative overflow-hidden group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Remaining Amount
            </span>
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                isTargetMet
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
              }`}
            >
              {isTargetMet ? <Check className="w-4 h-4 stroke-[3]" /> : <TrendingUp className="w-4 h-4" />}
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            {isTargetMet ? (
              <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
                Goal Reached! 🎉
              </span>
            ) : (
              <>
                <span className="text-3xl font-black text-amber-600 dark:text-amber-400 tracking-tight">
                  {remainingAmount.toLocaleString()}
                </span>
                <span className="text-sm font-bold text-slate-500 dark:text-slate-400">ml</span>
              </>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
            {isTargetMet
              ? 'Awesome job! You reached 100% of your daily water intake goal.'
              : `${Math.ceil(remainingAmount / 250)} more glasses (~250ml each) to reach your target.`}
          </p>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 4. QUICK LOG ACTION BAR                                             */}
      {/* =================================================================== */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Quick Log Intake</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tap a volume preset or enter a custom amount
              </p>
            </div>
          </div>
        </div>

        {/* Presets Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {QUICK_ADD_AMOUNTS.map((preset) => (
            <button
              key={preset.amount}
              type="button"
              onClick={() => handleLogAmount(preset.amount)}
              className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 hover:border-blue-500 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-blue-50/50 dark:hover:bg-blue-950/20 text-left transition-all cursor-pointer group shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-2xl group-hover:scale-110 transition-transform">
                  {preset.icon}
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400">
                  +{preset.amount} ml
                </span>
              </div>
              <p className="text-xs font-bold text-slate-900 dark:text-white mt-2">
                {preset.label}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {preset.amount} milliliters
              </p>
            </button>
          ))}
        </div>

        {/* Custom Amount Logger Form */}
        <form
          onSubmit={handleCustomLogSubmit}
          className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/60"
        >
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Custom Amount:
          </span>
          <div className="flex items-center gap-2 flex-1 max-w-xs">
            <input
              type="number"
              min="1"
              max="5000"
              value={customMl}
              onChange={(e) => setCustomMl(e.target.value)}
              placeholder="e.g. 400"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
            <span className="text-xs font-bold text-slate-500">ml</span>
          </div>
          <button
            type="submit"
            disabled={!customMl || parseInt(customMl) <= 0}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            + Log Intake
          </button>
        </form>
      </div>

      {/* =================================================================== */}
      {/* 5. OPTIONAL WATER REMINDERS & NOTIFICATIONS CONFIGURATION          */}
      {/* =================================================================== */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Hydration Reminders
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20">
                  Optional
                </span>
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Periodic smart nudges to drink water throughout your daily routine
              </p>
            </div>
          </div>

          {/* Toggle Switch */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {remindersEnabled ? 'Reminders Active' : 'Reminders Disabled'}
            </span>
            <button
              type="button"
              onClick={() => handleToggleReminders(!remindersEnabled)}
              disabled={savingReminders}
              className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                remindersEnabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 left-1 ${
                  remindersEnabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Reminder Settings (shown when enabled) */}
        {remindersEnabled && (
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/30 border border-slate-200/60 dark:border-slate-700/60 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-500" />
                Reminder Frequency
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-2">
                {REMINDER_INTERVALS.map((ri) => (
                  <button
                    key={ri.value}
                    type="button"
                    onClick={() => handleUpdateReminderInterval(ri.value)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer text-left ${
                      reminderInterval === ri.value
                        ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {ri.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/40 dark:border-slate-700/40">
              <span className="flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-slate-400" />
                Quiet hours respected (No notifications during sleeping hours)
              </span>
              <span className="font-semibold text-blue-600 dark:text-blue-400">
                Channel: In-App Toast &amp; Web Push
              </span>
            </div>
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* 6. 7-DAY HYDRATION HISTORY & CHARTS                                 */}
      {/* =================================================================== */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-teal-500/10 text-teal-500 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">7-Day Hydration History</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Daily consistency and target attainment
              </p>
            </div>
          </div>
        </div>

        {/* History Bar Chart */}
        <div className="grid grid-cols-7 gap-2 pt-2">
          {history7Days.map((day) => {
            const isToday = day.date === new Date().toISOString().slice(0, 10);
            const heightPct = Math.min(100, Math.max(10, day.percentage));

            return (
              <div
                key={day.date}
                className={`p-3 rounded-2xl flex flex-col items-center justify-between text-center transition-all ${
                  isToday
                    ? 'bg-blue-50/80 dark:bg-blue-950/20 border border-blue-500/30'
                    : 'bg-slate-50/60 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/60'
                }`}
              >
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  {day.dayName}
                </span>

                {/* Vertical Bar */}
                <div className="w-6 h-24 bg-slate-100 dark:bg-slate-800 rounded-full my-2 flex items-end p-0.5 overflow-hidden">
                  <div
                    className={`w-full rounded-full transition-all duration-500 ${
                      day.isMet
                        ? 'bg-emerald-500'
                        : day.totalMl > 0
                        ? 'bg-blue-500'
                        : 'bg-transparent'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>

                <div className="space-y-0.5">
                  <span className="text-xs font-black text-slate-900 dark:text-white block">
                    {day.totalMl}
                  </span>
                  <span className="text-[9px] text-slate-400 block">ml</span>
                  {day.isMet && (
                    <span className="inline-block text-[9px] font-bold text-emerald-600 dark:text-emerald-400">
                      ✓ Done
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* =================================================================== */}
      {/* 7. TODAY'S WATER LOGS TIMELINE                                      */}
      {/* =================================================================== */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>Today&apos;s Intake Log</span>
            <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
              {logs.length} entries
            </span>
          </h2>
        </div>

        {logs.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-4 text-center">
            No water logged yet today. Click one of the quick add buttons above to start tracking!
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {logs.map((log) => {
              const time = new Date(log.loggedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <div
                  key={log.id}
                  className="flex items-center justify-between py-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 px-2 rounded-xl transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                      <Droplet className="w-4 h-4 fill-blue-500" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        +{log.amountMl} ml
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">{time}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteLog(log.id, log.amountMl)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all cursor-pointer"
                    title="Undo / Delete record"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* 8. EDIT DAILY TARGET MODAL                                          */}
      {/* =================================================================== */}
      {isEditingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-sm p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-blue-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Set Daily Target
                </h3>
              </div>
              <button
                onClick={() => setIsEditingTarget(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTarget} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Target Intake (Milliliters)
                </label>
                <input
                  type="number"
                  step="50"
                  min="500"
                  max="10000"
                  required
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                  autoFocus
                />
              </div>

              {/* Quick Presets */}
              <div>
                <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Common Presets
                </label>
                <div className="grid grid-cols-3 gap-2 mt-1">
                  {TARGET_PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setTargetInput(p.toString())}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        targetInput === p.toString()
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {p} ml
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditingTarget(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/20 cursor-pointer"
                >
                  Save Target
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
