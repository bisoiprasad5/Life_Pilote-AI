'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  Timer,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  BarChart3,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Sparkles,
  Check,
  ChevronDown,
  Plus,
  Flame,
  Clock,
  Layers,
  StickyNote,
  ListTodo,
  TrendingUp,
  X,
  Coffee,
  BatteryCharging,
  Trash2,
} from 'lucide-react';
import { tasksApi, Task } from '@/lib/tasks-api';
import {
  focusApi,
  FocusType,
  FocusSessionEntity,
  FocusTodayStats,
} from '@/lib/focus-api';
import { focusSound } from '@/lib/focus-sound';

type TimerMode = 'POMODORO' | 'SHORT_BREAK' | 'LONG_BREAK' | 'CUSTOM';

interface ModeConfig {
  name: string;
  defaultMinutes: number;
  label: string;
  badgeColor: string;
  ringGradient: [string, string];
}

const MODES: Record<TimerMode, ModeConfig> = {
  POMODORO: {
    name: 'Pomodoro',
    defaultMinutes: 25,
    label: 'Deep Focus Sprint',
    badgeColor: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
    ringGradient: ['#f59e0b', '#ea580c'],
  },
  SHORT_BREAK: {
    name: 'Short Break',
    defaultMinutes: 5,
    label: 'Recharge & Hydrate',
    badgeColor: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
    ringGradient: ['#10b981', '#14b8a6'],
  },
  LONG_BREAK: {
    name: 'Long Break',
    defaultMinutes: 15,
    label: 'Full Cognitive Reset',
    badgeColor: 'bg-cyan-500/10 text-cyan-500 border-cyan-500/20',
    ringGradient: ['#06b6d4', '#3b82f6'],
  },
  CUSTOM: {
    name: 'Custom',
    defaultMinutes: 45,
    label: 'Custom Focus Block',
    badgeColor: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
    ringGradient: ['#a855f7', '#6366f1'],
  },
};

export default function FocusPage() {
  // Mode & Timer settings
  const [mode, setMode] = useState<TimerMode>('POMODORO');
  const [customMinutes, setCustomMinutes] = useState<number>(45);
  const [durationMinutes, setDurationMinutes] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  // Tracking details
  const [sessionStartedAt, setSessionStartedAt] = useState<Date | null>(null);
  const [distractions, setDistractions] = useState<number>(0);
  const [sessionNotes, setSessionNotes] = useState<string>('');
  const [showNotesInput, setShowNotesInput] = useState<boolean>(false);

  // Task selection
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [customTaskTitle, setCustomTaskTitle] = useState<string>('');
  const [taskPickerOpen, setTaskPickerOpen] = useState<boolean>(false);
  const [taskSearch, setTaskSearch] = useState<string>('');
  const [markTaskCompleteOnFinish, setMarkTaskCompleteOnFinish] = useState<boolean>(false);

  // Audio & Ambient settings
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [ambientSound, setAmbientSound] = useState<'none' | 'white_noise' | 'gentle_rain' | 'deep_flow'>('none');
  const [showAmbientMenu, setShowAmbientMenu] = useState<boolean>(false);

  // Zen / Distraction-free Mode
  const [isZenMode, setIsZenMode] = useState<boolean>(false);

  // Today stats & Session history
  const [todayStats, setTodayStats] = useState<FocusTodayStats | null>(null);
  const [history, setHistory] = useState<FocusSessionEntity[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Load today stats, history, and active tasks
  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, historyRes, tasksRes] = await Promise.all([
        focusApi.getTodayStats(),
        focusApi.getSessions({ limit: 30 }),
        tasksApi.getTasks({ status: 'TODO', limit: 25 }),
      ]);
      if (statsRes) setTodayStats(statsRes);
      if (historyRes) setHistory(historyRes.sessions || []);
      if (tasksRes?.data) setTasks(tasksRes.data);
    } catch (err) {
      console.error('Failed to load focus data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Mode change handler
  const handleSelectMode = (newMode: TimerMode) => {
    if (isRunning) {
      if (!window.confirm('A focus timer is currently running. Switch mode and reset?')) {
        return;
      }
      setIsRunning(false);
      focusSound.stopAmbient();
    }

    setMode(newMode);
    let targetMins = MODES[newMode].defaultMinutes;
    if (newMode === 'CUSTOM') {
      targetMins = customMinutes;
    }
    setDurationMinutes(targetMins);
    setSecondsLeft(targetMins * 60);
    setDistractions(0);
    setSessionStartedAt(null);
  };

  // Custom minutes update
  const handleCustomMinutesChange = (mins: number) => {
    const clamped = Math.max(1, Math.min(180, mins));
    setCustomMinutes(clamped);
    if (mode === 'CUSTOM') {
      setDurationMinutes(clamped);
      if (!isRunning) {
        setSecondsLeft(clamped * 60);
      }
    }
  };

  // Toggle Play / Pause
  const toggleTimer = () => {
    if (!isRunning) {
      // Starting
      if (!sessionStartedAt) {
        setSessionStartedAt(new Date());
      }
      setIsRunning(true);
      focusSound.playTick();
      if (ambientSound !== 'none') {
        focusSound.startAmbient(ambientSound);
      }
    } else {
      // Pausing
      setIsRunning(false);
      focusSound.playTick();
      focusSound.stopAmbient();
    }
  };

  // Reset timer
  const resetTimer = () => {
    setIsRunning(false);
    focusSound.stopAmbient();
    setSecondsLeft(durationMinutes * 60);
    setDistractions(0);
    setSessionStartedAt(null);
  };

  // Record completed session
  const completeSession = useCallback(async () => {
    setIsRunning(false);
    focusSound.stopAmbient();
    focusSound.playCompleteChime();

    const actualDuration = durationMinutes;
    const now = new Date();
    const startedAt = sessionStartedAt || new Date(now.getTime() - actualDuration * 60000);

    const taskTitleToDisplay = selectedTask ? selectedTask.title : customTaskTitle || 'Unassigned Session';

    try {
      const recorded = await focusApi.recordSession({
        taskId: selectedTask?.id,
        focusType: mode,
        durationMinutes: actualDuration,
        distractions,
        notes: sessionNotes || (customTaskTitle ? `Task: ${customTaskTitle}` : undefined),
        startedAt: startedAt.toISOString(),
        completedAt: now.toISOString(),
        markTaskCompleted: markTaskCompleteOnFinish && !!selectedTask,
      });

      // Update UI state
      setHistory((prev) => [recorded, ...prev]);
      setTodayStats((prev) => {
        if (!prev) return null;
        const isBreak = mode === 'SHORT_BREAK' || mode === 'LONG_BREAK';
        return {
          ...prev,
          todayMinutes: isBreak ? prev.todayMinutes : prev.todayMinutes + actualDuration,
          completedSessions: isBreak ? prev.completedSessions : prev.completedSessions + 1,
          breakMinutes: isBreak ? prev.breakMinutes + actualDuration : prev.breakMinutes,
          totalDistractions: prev.totalDistractions + distractions,
        };
      });

      showToast(`🎉 Logged ${actualDuration}m ${MODES[mode].name} session! Well done.`);

      // If task was marked complete, update local tasks list
      if (markTaskCompleteOnFinish && selectedTask) {
        setTasks((prev) => prev.filter((t) => t.id !== selectedTask.id));
        setSelectedTask(null);
      }
    } catch (err: any) {
      showToast(err.message || 'Session recorded locally');
    }

    // Reset timer
    setSecondsLeft(durationMinutes * 60);
    setDistractions(0);
    setSessionStartedAt(null);
    setSessionNotes('');
    setShowNotesInput(false);
  }, [
    durationMinutes,
    sessionStartedAt,
    selectedTask,
    customTaskTitle,
    mode,
    distractions,
    sessionNotes,
    markTaskCompleteOnFinish,
  ]);

  // Main countdown ticker
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isRunning) {
      interval = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            completeSession();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, completeSession]);

  // Update browser document tab title with live countdown
  useEffect(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    const formatted = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    const statusText = isRunning ? '⚡' : '⏸️';
    document.title = `${statusText} (${formatted}) Focus Mode • LifePilot`;

    return () => {
      document.title = 'LifePilot • AI Productivity & Wellness';
    };
  }, [secondsLeft, isRunning]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        toggleTimer();
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        resetTimer();
      } else if (e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleLogDistraction();
      } else if (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setIsZenMode((prev) => !prev);
      } else if (e.key === 'Escape' && isZenMode) {
        setIsZenMode(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isRunning, isZenMode, durationMinutes]);

  // Log distraction
  const handleLogDistraction = () => {
    setDistractions((d) => d + 1);
    focusSound.playDistractionSound();
    showToast('Distraction recorded. Refocusing on deep work...');
  };

  // Toggle Sound
  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    focusSound.setMuted(next);
  };

  // Change Ambient Sound
  const handleSelectAmbient = (type: 'none' | 'white_noise' | 'gentle_rain' | 'deep_flow') => {
    setAmbientSound(type);
    setShowAmbientMenu(false);
    if (isRunning) {
      focusSound.startAmbient(type);
    }
  };

  // Delete session from history
  const handleDeleteSession = async (id: string) => {
    try {
      await focusApi.deleteSession(id);
      setHistory((prev) => prev.filter((s) => s.id !== id));
      showToast('Session removed from history.');
    } catch {
      showToast('Could not delete session.');
    }
  };

  // Math for Circular SVG Progress Ring
  const totalSeconds = Math.max(1, durationMinutes * 60);
  const progressFraction = Math.max(0, Math.min(1, (totalSeconds - secondsLeft) / totalSeconds));
  const radius = 120;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - progressFraction * circumference;

  const displayMinutes = Math.floor(secondsLeft / 60);
  const displaySeconds = secondsLeft % 60;
  const formattedTime = `${displayMinutes.toString().padStart(2, '0')}:${displaySeconds.toString().padStart(2, '0')}`;

  const currentConfig = MODES[mode];

  // Filtered task picker list
  const filteredTasks = tasks.filter((t) =>
    t.title.toLowerCase().includes(taskSearch.toLowerCase()),
  );

  return (
    <div
      className={`relative min-h-[calc(100vh-6rem)] transition-all duration-300 ${
        isZenMode
          ? 'fixed inset-0 z-50 bg-slate-950 text-white flex flex-col justify-between p-6 sm:p-12 overflow-y-auto'
          : 'space-y-8 max-w-5xl mx-auto pb-16'
      }`}
    >
      {/* Toast alert */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 bg-slate-900 text-white border border-slate-700/80 px-4 py-2.5 rounded-2xl shadow-xl flex items-center gap-2 text-xs animate-in fade-in slide-in-from-top-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header Bar */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
              <Timer className="w-4 h-4" />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Focus Studio
            </h1>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-500 dark:text-slate-400">
              Distraction-Free
            </span>
          </div>
          {!isZenMode && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Pomodoro cadence, task synchronization, and circadian flow tracking
            </p>
          )}
        </div>

        {/* Action Controls: Sound, Ambient, Zen Mode, Analytics */}
        <div className="flex items-center gap-2">
          {/* Ambient sound dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowAmbientMenu(!showAmbientMenu)}
              className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 text-xs flex items-center gap-1.5 transition-all cursor-pointer"
              title="Ambient Soundscape"
            >
              <Coffee className="w-3.5 h-3.5 text-amber-500" />
              <span className="hidden sm:inline capitalize">
                {ambientSound === 'none' ? 'Ambient Off' : ambientSound.replace('_', ' ')}
              </span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showAmbientMenu && (
              <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-2 z-30 space-y-0.5">
                <div className="px-3 py-1 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  Audio Soundscapes
                </div>
                {[
                  { id: 'none', label: 'Mute / None' },
                  { id: 'white_noise', label: 'White Noise' },
                  { id: 'gentle_rain', label: 'Gentle Rain' },
                  { id: 'deep_flow', label: 'Deep Brown Noise' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleSelectAmbient(item.id as any)}
                    className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-pointer ${
                      ambientSound === item.id ? 'text-amber-500 font-bold' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span>{item.label}</span>
                    {ambientSound === item.id && <Check className="w-3.5 h-3.5 text-amber-500" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Mute button */}
          <button
            onClick={toggleMute}
            className={`p-2 rounded-xl transition-all cursor-pointer ${
              isMuted
                ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {/* Zen Mode toggle */}
          <button
            onClick={() => setIsZenMode(!isZenMode)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
              isZenMode
                ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/20'
                : 'bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
            }`}
            title="Toggle Zen Fullscreen Mode"
          >
            {isZenMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Exit Zen</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Zen Mode</span>
              </>
            )}
          </button>

          {/* Analytics link */}
          {!isZenMode && (
            <Link
              href="/analytics"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:text-amber-500 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
              title="View Focus Analytics"
            >
              <BarChart3 className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>

      {/* Main Mode Tabs (Pomodoro, Short Break, Long Break, Custom) */}
      <div className="flex flex-wrap items-center justify-center gap-2 max-w-md mx-auto p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80">
        {(Object.keys(MODES) as TimerMode[]).map((m) => {
          const cfg = MODES[m];
          const isActive = mode === m;
          return (
            <button
              key={m}
              onClick={() => handleSelectMode(m)}
              className={`flex-1 min-w-[85px] py-2 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                isActive
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm border border-slate-200/60 dark:border-slate-700/60 font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <span>{cfg.name}</span>
              {m !== 'CUSTOM' ? (
                <span className="text-[10px] font-mono opacity-70">
                  {cfg.defaultMinutes}m
                </span>
              ) : (
                <span className="text-[10px] font-mono opacity-70">
                  {customMinutes}m
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Custom Duration Presets Slider (Visible if mode === 'CUSTOM') */}
      {mode === 'CUSTOM' && (
        <div className="max-w-md mx-auto p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-600 dark:text-slate-400">Custom Duration</span>
            <span className="text-purple-600 dark:text-purple-400 font-mono text-sm font-bold">
              {customMinutes} minutes
            </span>
          </div>

          {/* Quick presets */}
          <div className="grid grid-cols-5 gap-1.5">
            {[15, 30, 45, 60, 90].map((preset) => (
              <button
                key={preset}
                onClick={() => handleCustomMinutesChange(preset)}
                className={`py-1 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer ${
                  customMinutes === preset
                    ? 'bg-purple-600 text-white font-bold'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {preset}m
              </button>
            ))}
          </div>

          {/* Range slider */}
          <input
            type="range"
            min="5"
            max="180"
            step="5"
            value={customMinutes}
            onChange={(e) => handleCustomMinutesChange(parseInt(e.target.value, 10))}
            className="w-full accent-purple-500 cursor-pointer"
          />
        </div>
      )}

      {/* Active Task Selector Pill */}
      <div className="max-w-md mx-auto relative">
        <div
          onClick={() => setTaskPickerOpen(!taskPickerOpen)}
          className="p-3.5 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm flex items-center justify-between cursor-pointer hover:border-amber-500/40 transition-all group"
        >
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
              <ListTodo className="w-4 h-4" />
            </div>
            <div className="truncate">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                Focus Objective
              </span>
              <span className="text-xs font-semibold text-slate-900 dark:text-white truncate block">
                {selectedTask
                  ? selectedTask.title
                  : customTaskTitle || 'Select a task or set objective...'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {selectedTask && (
              <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-500">
                {selectedTask.priority}
              </span>
            )}
            <ChevronDown className="w-4 h-4 text-slate-400 group-hover:text-amber-500 transition-colors" />
          </div>
        </div>

        {/* Task Selection Dropdown Popover */}
        {taskPickerOpen && (
          <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-3 z-30 space-y-3">
            {/* Search Input */}
            <input
              type="text"
              placeholder="Search active tasks or type custom..."
              value={taskSearch}
              onChange={(e) => setTaskSearch(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border-none text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
            />

            {/* Custom Task Entry */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Or type custom objective..."
                value={customTaskTitle}
                onChange={(e) => {
                  setCustomTaskTitle(e.target.value);
                  setSelectedTask(null);
                }}
                className="flex-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border-none text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
              />
              {customTaskTitle && (
                <button
                  onClick={() => {
                    setTaskPickerOpen(false);
                    showToast(`Assigned: "${customTaskTitle}"`);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 transition-all cursor-pointer"
                >
                  Set
                </button>
              )}
            </div>

            {/* Tasks list */}
            <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
              {filteredTasks.length > 0 ? (
                filteredTasks.map((task) => {
                  const isSelected = selectedTask?.id === task.id;
                  return (
                    <button
                      key={task.id}
                      onClick={() => {
                        setSelectedTask(task);
                        setCustomTaskTitle('');
                        setTaskPickerOpen(false);
                        showToast(`Linked: "${task.title}"`);
                      }}
                      className={`w-full text-left p-2 rounded-xl text-xs flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-pointer ${
                        isSelected
                          ? 'bg-amber-500/10 border border-amber-500/30 text-amber-500 font-bold'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="truncate pr-2">{task.title}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-400 shrink-0">
                        {task.category}
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className="py-3 text-center text-xs text-slate-400">
                  No active tasks found matching search.
                </div>
              )}
            </div>

            {/* Clear Selection Option */}
            {(selectedTask || customTaskTitle) && (
              <button
                onClick={() => {
                  setSelectedTask(null);
                  setCustomTaskTitle('');
                  setTaskPickerOpen(false);
                }}
                className="w-full py-1 text-[11px] text-slate-400 hover:text-rose-500 text-center transition-colors cursor-pointer"
              >
                Clear Selection (Work Unassigned)
              </button>
            )}
          </div>
        )}

        {/* Mark task complete on session finish checkbox */}
        {selectedTask && (
          <div className="flex items-center gap-2 mt-2 px-1 text-[11px] text-slate-500 dark:text-slate-400">
            <input
              type="checkbox"
              id="markComplete"
              checked={markTaskCompleteOnFinish}
              onChange={(e) => setMarkTaskCompleteOnFinish(e.target.checked)}
              className="rounded accent-amber-500 cursor-pointer"
            />
            <label htmlFor="markComplete" className="cursor-pointer">
              Automatically mark &quot;{selectedTask.title}&quot; as completed when session finishes
            </label>
          </div>
        )}
      </div>

      {/* Main Distraction-Free Circular Timer Card */}
      <div className="flex flex-col items-center justify-center py-4">
        <div className="relative w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center">
          {/* Subtle Ambient Outer Glow */}
          <div
            className={`absolute inset-0 rounded-full blur-3xl opacity-20 transition-all duration-700 pointer-events-none ${
              isRunning ? 'scale-105' : 'scale-95'
            }`}
            style={{
              background: `radial-gradient(circle, ${currentConfig.ringGradient[0]}, ${currentConfig.ringGradient[1]})`,
            }}
          />

          {/* SVG Progress Ring */}
          <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 280 280">
            {/* Background ring */}
            <circle
              cx="140"
              cy="140"
              r={radius}
              className="stroke-slate-200 dark:stroke-slate-800/80 fill-none"
              strokeWidth="10"
            />

            {/* Gradient definition */}
            <defs>
              <linearGradient id="focusGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={currentConfig.ringGradient[0]} />
                <stop offset="100%" stopColor={currentConfig.ringGradient[1]} />
              </linearGradient>
            </defs>

            {/* Animated stroke ring */}
            <circle
              cx="140"
              cy="140"
              r={radius}
              stroke="url(#focusGradient)"
              strokeWidth="10"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="fill-none transition-all duration-1000 ease-linear"
            />
          </svg>

          {/* Center Digital Display */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center select-none">
            {/* Mode Tag */}
            <span
              className={`px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${currentConfig.badgeColor}`}
            >
              {currentConfig.label}
            </span>

            {/* Huge Monospace Countdown */}
            <div className="text-5xl sm:text-6xl font-extrabold font-mono tracking-wider text-slate-900 dark:text-white mt-2 drop-shadow-sm">
              {formattedTime}
            </div>

            {/* Status indicator */}
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  isRunning ? 'bg-emerald-500 animate-ping' : 'bg-slate-400'
                }`}
              />
              <span>
                {isRunning
                  ? 'Flow State in Progress'
                  : secondsLeft === totalSeconds
                  ? 'Ready to Begin'
                  : 'Session Paused'}
              </span>
            </p>

            {/* Distraction counter chip if > 0 */}
            {distractions > 0 && (
              <span className="mt-2 text-[10px] font-mono text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                {distractions} {distractions === 1 ? 'distraction' : 'distractions'} logged
              </span>
            )}
          </div>
        </div>

        {/* Primary Controls Under Ring */}
        <div className="flex items-center gap-4 mt-6">
          {/* Reset button */}
          <button
            onClick={resetTimer}
            className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700/80 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all cursor-pointer shadow-sm"
            title="Reset Timer (R)"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          {/* Big Play / Pause button */}
          <button
            onClick={toggleTimer}
            className={`h-16 px-8 rounded-3xl text-white font-bold text-base flex items-center justify-center gap-2.5 transition-all transform active:scale-95 shadow-xl cursor-pointer ${
              isRunning
                ? 'bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 shadow-orange-500/30 ring-4 ring-orange-500/20'
                : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-blue-500/30'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-6 h-6 fill-white" />
                <span>Pause Session</span>
              </>
            ) : (
              <>
                <Play className="w-6 h-6 fill-white ml-0.5" />
                <span>Start Sprint</span>
              </>
            )}
          </button>

          {/* Complete / Fast-forward button */}
          <button
            onClick={completeSession}
            className="w-12 h-12 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center transition-all cursor-pointer shadow-sm"
            title="Complete Session & Log"
          >
            <CheckCircle2 className="w-5 h-5" />
          </button>
        </div>

        {/* Secondary Distraction Counter & Quick Notes Button */}
        <div className="flex items-center gap-3 mt-4">
          <button
            onClick={handleLogDistraction}
            className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/60 hover:bg-amber-500/10 hover:text-amber-500 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer"
            title="Record an interruption or distraction (Shortcut: D)"
          >
            <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
            <span>Log Distraction</span>
            {distractions > 0 && (
              <span className="font-mono font-bold text-amber-500">({distractions})</span>
            )}
          </button>

          <button
            onClick={() => setShowNotesInput(!showNotesInput)}
            className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/60 hover:bg-slate-200 dark:hover:bg-slate-700/60 border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <StickyNote className="w-3.5 h-3.5 text-indigo-500" />
            <span>{showNotesInput ? 'Hide Notes' : 'Add Note'}</span>
          </button>
        </div>

        {/* Expandable Session Notes input */}
        {showNotesInput && (
          <div className="w-full max-w-md mt-3 animate-in fade-in">
            <textarea
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder="What are you focusing on or noting during this sprint?"
              rows={2}
              className="w-full p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-amber-500 resize-none shadow-sm"
            />
          </div>
        )}

        {/* Minimal keyboard hints in Zen mode */}
        {isZenMode && (
          <div className="mt-8 text-[11px] text-slate-500 flex items-center gap-4">
            <span>[Space] Start/Pause</span>
            <span>[R] Reset</span>
            <span>[D] Log Distraction</span>
            <span>[Esc] Exit Zen</span>
          </div>
        )}
      </div>

      {/* Stats Summary Strip (Non-Zen mode) */}
      {!isZenMode && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {/* Today's Focus */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-1">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Focus Today</span>
              <Clock className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
              {todayStats?.todayMinutes ?? 0}m
            </div>
            <span className="text-[10px] text-slate-400">
              Target: {todayStats?.todayTargetMinutes ?? 120}m
            </span>
          </div>

          {/* Sprints completed */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-1">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Completed Sprints</span>
              <Flame className="w-3.5 h-3.5 text-orange-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
              {todayStats?.completedSessions ?? 0}
            </div>
            <span className="text-[10px] text-slate-400">Deep work blocks</span>
          </div>

          {/* Break Time */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-1">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Break Time</span>
              <Coffee className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {todayStats?.breakMinutes ?? 0}m
            </div>
            <span className="text-[10px] text-slate-400">Cognitive rest</span>
          </div>

          {/* Streak */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-1">
            <div className="flex items-center justify-between text-slate-400 text-xs">
              <span>Focus Streak</span>
              <TrendingUp className="w-3.5 h-3.5 text-indigo-500" />
            </div>
            <div className="text-2xl font-bold font-mono text-indigo-600 dark:text-indigo-400">
              {todayStats?.currentStreak ?? 0} Days
            </div>
            <span className="text-[10px] text-slate-400">Daily consistency</span>
          </div>
        </div>
      )}

      {/* Session History & Connect to Analytics Section (Non-Zen mode) */}
      {!isZenMode && (
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500" />
                <span>Session History</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tracked sprints with timestamps, duration, and associated tasks
              </p>
            </div>

            <Link
              href="/analytics"
              className="text-xs font-semibold text-amber-500 hover:text-amber-400 flex items-center gap-1 transition-colors"
            >
              <span>Detailed Velocity & Insights &rarr;</span>
            </Link>
          </div>

          {/* History List */}
          {history.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {history.map((session) => {
                const dateObj = new Date(session.startedAt);
                const timeStr = dateObj.toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                });
                const dateStr = dateObj.toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                });

                const isBreak =
                  session.focusType === 'SHORT_BREAK' || session.focusType === 'LONG_BREAK';

                return (
                  <div
                    key={session.id}
                    className="py-3.5 flex items-center justify-between gap-4 group hover:bg-slate-50 dark:hover:bg-slate-850 px-2 rounded-xl transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isBreak
                            ? 'bg-emerald-500/10 text-emerald-500'
                            : 'bg-amber-500/10 text-amber-500'
                        }`}
                      >
                        {isBreak ? <Coffee className="w-4 h-4" /> : <Timer className="w-4 h-4" />}
                      </div>

                      <div className="min-w-0 truncate">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {session.task?.title ||
                              session.notes ||
                              (isBreak ? 'Rest & Recharge Break' : 'Deep Focus Sprint')}
                          </span>
                          <span
                            className={`text-[9px] font-mono px-1.5 py-0.5 rounded font-bold uppercase ${
                              isBreak
                                ? 'bg-emerald-500/10 text-emerald-500'
                                : 'bg-amber-500/10 text-amber-500'
                            }`}
                          >
                            {session.focusType}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-0.5">
                          <span>
                            {dateStr} at {timeStr}
                          </span>
                          {session.distractions > 0 && (
                            <span className="text-amber-500 font-mono">
                              {session.distractions} {session.distractions === 1 ? 'distraction' : 'distractions'}
                            </span>
                          )}
                          {session.task?.category && (
                            <span className="font-mono text-[10px] text-slate-500">
                              #{session.task.category}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-mono font-bold text-slate-800 dark:text-slate-200">
                        {session.durationMinutes}m
                      </span>

                      <button
                        onClick={() => handleDeleteSession(session.id)}
                        className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-all cursor-pointer"
                        title="Delete Session"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              <Sparkles className="w-8 h-8 mx-auto mb-2 text-slate-400/40" />
              <p>No focus sessions recorded yet today.</p>
              <p className="text-[11px] text-slate-400 mt-1">
                Hit &quot;Start Sprint&quot; above to log your first deep work session!
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
