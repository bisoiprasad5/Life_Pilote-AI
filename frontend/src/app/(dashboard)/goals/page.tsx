'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Target,
  Plus,
  CheckCircle2,
  Circle,
  TrendingUp,
  Calendar,
  Sparkles,
  Bot,
  Edit2,
  Trash2,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Check,
  X,
  Loader2,
  Award,
  ListTodo,
  ArrowRight,
  Zap,
} from 'lucide-react';
import {
  goalsApi,
  GoalItem,
  CreateGoalPayload,
  GoalMilestoneItem,
  AiConvertGoalResult,
} from '@/lib/goals-api';

const PRESET_GOAL_TEMPLATES: Array<{
  title: string;
  category: string;
  priority: string;
  timeframe: 'SHORT_TERM' | 'LONG_TERM';
  milestones: string[];
}> = [
  {
    title: 'Become a Full Stack Developer',
    category: 'CAREER',
    priority: 'HIGH',
    timeframe: 'LONG_TERM',
    milestones: ['HTML', 'CSS', 'JavaScript', 'React', 'Node.js', 'MongoDB', 'Projects'],
  },
  {
    title: 'Master Data Structures & Algorithms',
    category: 'LEARNING',
    priority: 'HIGH',
    timeframe: 'SHORT_TERM',
    milestones: ['Arrays & Strings', 'Linked Lists', 'Trees & Graphs', 'Dynamic Programming', '50 LeetCode Mediums'],
  },
  {
    title: 'Launch SaaS Platform MVP',
    category: 'CAREER',
    priority: 'CRITICAL',
    timeframe: 'SHORT_TERM',
    milestones: ['Database & Auth', 'Core AI Feature', 'Billing & Stripe', 'Landing Page', '100 Beta Users'],
  },
  {
    title: 'Run a 10km Endurance Race',
    category: 'FITNESS',
    priority: 'MEDIUM',
    timeframe: 'SHORT_TERM',
    milestones: ['Run 3km without stopping', '5km pace testing', '8km long run', 'Sub-50min 10k race'],
  },
];

export default function GoalsPage() {
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTimeframe, setSelectedTimeframe] = useState<'ALL' | 'SHORT_TERM' | 'LONG_TERM'>('ALL');
  const [expandedGoalIds, setExpandedGoalIds] = useState<Set<string>>(new Set());

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [formData, setFormData] = useState<CreateGoalPayload>({
    title: '',
    description: '',
    category: 'CAREER',
    priority: 'HIGH',
    timeframe: 'SHORT_TERM',
    targetDate: '',
    initialMilestones: [],
  });
  const [milestonesInput, setMilestonesInput] = useState('');

  // Add Milestone to existing goal state
  const [newMilestoneGoalId, setNewMilestoneGoalId] = useState<string | null>(null);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState('');

  // AI Convert to Tasks State
  const [aiConvertingGoalId, setAiConvertingGoalId] = useState<string | null>(null);
  const [aiResultModal, setAiResultModal] = useState<AiConvertGoalResult | null>(null);

  const loadGoals = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await goalsApi.getGoals({
        timeframe: selectedTimeframe !== 'ALL' ? selectedTimeframe : undefined,
      });
      setGoals(data);
      // Auto-expand first goal if present
      if (data.length > 0) {
        setExpandedGoalIds((prev) => (prev.size === 0 ? new Set([data[0].id]) : prev));
      }
    } catch {
      // Graceful
    } finally {
      setIsLoading(false);
    }
  }, [selectedTimeframe]);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  const toggleExpand = (id: string) => {
    setExpandedGoalIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Open Create with optional preset template
  const handleOpenCreate = (tmpl?: (typeof PRESET_GOAL_TEMPLATES)[0]) => {
    if (tmpl) {
      setFormData({
        title: tmpl.title,
        description: `Strategic goal to achieve: ${tmpl.title}`,
        category: tmpl.category,
        priority: tmpl.priority,
        timeframe: tmpl.timeframe,
        targetDate: new Date(Date.now() + (tmpl.timeframe === 'LONG_TERM' ? 180 : 60) * 86400000)
          .toISOString()
          .slice(0, 10),
        initialMilestones: tmpl.milestones,
      });
      setMilestonesInput(tmpl.milestones.join('\n'));
    } else {
      setFormData({
        title: '',
        description: '',
        category: 'CAREER',
        priority: 'HIGH',
        timeframe: 'SHORT_TERM',
        targetDate: '',
        initialMilestones: [],
      });
      setMilestonesInput('');
    }
    setEditingGoal(null);
    setModalOpen(true);
  };

  // Open Edit
  const handleOpenEdit = (goal: GoalItem) => {
    setEditingGoal(goal);
    setFormData({
      title: goal.title,
      description: goal.description || '',
      category: goal.category,
      priority: goal.priority,
      timeframe: goal.timeframe,
      targetDate: goal.targetDate ? goal.targetDate.slice(0, 10) : '',
    });
    setMilestonesInput('');
    setModalOpen(true);
  };

  // Submit Goal
  const handleSubmitGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) return;

    setIsSubmitting(true);
    try {
      const parsedMilestones = milestonesInput
        .split('\n')
        .map((m) => m.trim())
        .filter(Boolean);

      const payload: CreateGoalPayload = {
        ...formData,
        initialMilestones: parsedMilestones.length > 0 ? parsedMilestones : undefined,
      };

      if (editingGoal) {
        await goalsApi.updateGoal(editingGoal.id, payload);
      } else {
        await goalsApi.createGoal(payload);
      }
      setModalOpen(false);
      await loadGoals();
    } catch {
      // Error handling
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Goal
  const handleDeleteGoal = async (id: string) => {
    if (!confirm('Are you sure you want to delete this goal and its milestones?')) return;
    try {
      await goalsApi.deleteGoal(id);
      setGoals((prev) => prev.filter((g) => g.id !== id));
    } catch {
      loadGoals();
    }
  };

  // Toggle Milestone Completion
  const handleToggleMilestone = async (goalId: string, milestone: GoalMilestoneItem) => {
    try {
      const nextDone = !milestone.isCompleted;
      const updated = await goalsApi.updateMilestone(goalId, milestone.id, {
        isCompleted: nextDone,
      });
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
    } catch {
      loadGoals();
    }
  };

  // Add Milestone to Existing Goal
  const handleAddMilestone = async (goalId: string) => {
    if (!newMilestoneTitle.trim()) return;
    try {
      const updated = await goalsApi.addMilestone(goalId, { title: newMilestoneTitle.trim() });
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
      setNewMilestoneTitle('');
      setNewMilestoneGoalId(null);
    } catch {
      loadGoals();
    }
  };

  // Delete Milestone
  const handleDeleteMilestone = async (goalId: string, milestoneId: string) => {
    try {
      const updated = await goalsApi.deleteMilestone(goalId, milestoneId);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? updated : g)));
    } catch {
      loadGoals();
    }
  };

  // AI Convert Goal to Actionable Tasks
  const handleAiConvertToTasks = async (goal: GoalItem) => {
    setAiConvertingGoalId(goal.id);
    try {
      const res = await goalsApi.convertGoalToTasks(goal.id, {
        autoSave: true,
        tasksPerMilestone: 2,
      });
      setAiResultModal(res);
      await loadGoals();
    } catch (err: any) {
      alert(`AI Task Generation failed: ${err?.message || 'Error converting goal'}`);
    } finally {
      setAiConvertingGoalId(null);
    }
  };

  const shortTermGoals = goals.filter((g) => g.timeframe === 'SHORT_TERM');
  const longTermGoals = goals.filter((g) => g.timeframe === 'LONG_TERM');
  const completedGoals = goals.filter((g) => g.status === 'COMPLETED' || g.progress === 100);
  const averageProgress =
    goals.length > 0 ? Math.round(goals.reduce((acc, g) => acc + g.progress, 0) / goals.length) : 0;

  return (
    <div className="space-y-7 max-w-7xl mx-auto pb-12">
      {/* ------------------------------------------------------------- */}
      {/* 1. HEADER & ACTION BAR                                         */}
      {/* ------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Goal Manager
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
              STEP 15
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Short-term & long-term goals broken into milestones, auto-converted into tasks with AI
          </p>
        </div>

        <button
          id="create-goal-btn"
          onClick={() => handleOpenCreate()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-blue-500/25 transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>New Goal</span>
        </button>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 2. STATS ROW                                                   */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Goals */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Total Goals</span>
            <Target className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-mono">
            {goals.length}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {completedGoals.length} completed
          </p>
        </div>

        {/* Average Progress */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Average Progress</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">
            {averageProgress}%
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
              style={{ width: `${averageProgress}%` }}
            />
          </div>
        </div>

        {/* Short-term Goals */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Short-Term (&lt; 3 mo)</span>
            <Zap className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400 font-mono">
            {shortTermGoals.length}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Tactical execution targets</p>
        </div>

        {/* Long-term Goals */}
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Long-Term (&gt; 3 mo)</span>
            <Award className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-purple-600 dark:text-purple-400 font-mono">
            {longTermGoals.length}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Strategic vision milestones</p>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 3. QUICK STARTER PRESET TEMPLATES BAR                          */}
      {/* ------------------------------------------------------------- */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-blue-500/5 via-indigo-500/5 to-purple-500/5 border border-blue-200/60 dark:border-blue-500/20 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
            <Sparkles className="w-4 h-4 text-blue-500" />
            <span>Preset Goal Blueprints (Includes Milestones):</span>
          </div>
          <span className="text-[11px] text-slate-400">1-click create with milestones</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESET_GOAL_TEMPLATES.map((tmpl, idx) => (
            <button
              key={idx}
              id={`preset-goal-${tmpl.title.toLowerCase().replace(/\s+/g, '-')}`}
              onClick={() => handleOpenCreate(tmpl)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800/80 hover:bg-blue-50 dark:hover:bg-blue-950/30 border border-slate-200 dark:border-slate-700/80 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 shadow-2xs transition-all cursor-pointer hover:scale-105"
            >
              <Plus className="w-3 h-3 text-blue-500" />
              <span>{tmpl.title}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 4. TIMEFRAME TABS & GOALS LIST                                 */}
      {/* ------------------------------------------------------------- */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Timeframe Filter Tabs */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-2xl text-xs font-semibold self-start">
            {[
              { id: 'ALL', label: `All Goals (${goals.length})` },
              { id: 'SHORT_TERM', label: `Short-Term (${shortTermGoals.length})` },
              { id: 'LONG_TERM', label: `Long-Term (${longTermGoals.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                id={`goals-tab-${tab.id.toLowerCase()}`}
                onClick={() => setSelectedTimeframe(tab.id as any)}
                className={`px-3.5 py-1.5 rounded-xl transition-all cursor-pointer ${
                  selectedTimeframe === tab.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
            <span>Loading goals & milestones...</span>
          </div>
        ) : goals.length === 0 ? (
          <div className="py-16 text-center rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 bg-white/40 dark:bg-slate-900/40 p-8 space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-500/10 flex items-center justify-center text-blue-500">
              <Target className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">No goals found</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Click &quot;Become a Full Stack Developer&quot; above to load the blueprint with 7 milestones!
            </p>
            <button
              onClick={() => handleOpenCreate(PRESET_GOAL_TEMPLATES[0])}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Load Full Stack Blueprint</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {goals.map((goal) => {
              const isExpanded = expandedGoalIds.has(goal.id);
              const isConverting = aiConvertingGoalId === goal.id;

              return (
                <div
                  key={goal.id}
                  id={`goal-card-${goal.id}`}
                  className="rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-xs hover:border-blue-500/30 transition-all overflow-hidden"
                >
                  {/* Goal Header Row */}
                  <div className="p-5 sm:p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        {/* Timeframe Pill */}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                            goal.timeframe === 'LONG_TERM'
                              ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20'
                              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                          }`}
                        >
                          {goal.timeframe === 'LONG_TERM' ? 'Long-Term' : 'Short-Term'}
                        </span>

                        {/* Category Pill */}
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          {goal.category}
                        </span>

                        {/* Priority */}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400">
                          {goal.priority}
                        </span>

                        {/* Status */}
                        {goal.progress === 100 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            <Check className="w-3 h-3" />
                            Completed
                          </span>
                        )}
                      </div>

                      {/* Header Actions */}
                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        {/* AI Convert to Tasks Button */}
                        <button
                          id={`ai-convert-goal-${goal.id}`}
                          onClick={() => handleAiConvertToTasks(goal)}
                          disabled={isConverting}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs font-extrabold shadow-sm shadow-indigo-600/20 transition-all cursor-pointer hover:scale-105 active:scale-95 disabled:opacity-50"
                          title="Generate actionable tasks from goal milestones using AI"
                        >
                          {isConverting ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Bot className="w-3.5 h-3.5 text-amber-300" />
                          )}
                          <span>AI Convert to Tasks</span>
                        </button>

                        <button
                          onClick={() => handleOpenEdit(goal)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                          title="Edit Goal"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteGoal(goal.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 transition-colors"
                          title="Delete Goal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Title & Description */}
                    <div>
                      <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                        {goal.title}
                      </h2>
                      {goal.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {goal.description}
                        </p>
                      )}
                    </div>

                    {/* Progress Bar & Target Date */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {goal.milestonesCompleted} of {goal.milestonesTotal} milestones completed
                        </span>
                        <span className="font-mono font-extrabold text-blue-600 dark:text-blue-400">
                          {goal.progress}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full transition-all duration-500"
                          style={{ width: `${goal.progress}%` }}
                        />
                      </div>
                      {goal.targetDate && (
                        <div className="flex items-center gap-1 text-[11px] text-slate-400 pt-0.5">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          <span>Target Date: {goal.targetDate.slice(0, 10)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Toggle Milestones Accordion Bar */}
                  <div
                    onClick={() => toggleExpand(goal.id)}
                    className="px-5 py-3 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-blue-500" />
                      <span>Milestones ({goal.milestones.length})</span>
                    </div>
                    <div className="flex items-center gap-1 text-slate-400">
                      <span>{isExpanded ? 'Hide' : 'Show Milestones'}</span>
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                  </div>

                  {/* Expanded Milestones Content */}
                  {isExpanded && (
                    <div className="p-5 sm:p-6 bg-slate-50/50 dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                      {goal.milestones.length === 0 ? (
                        <div className="py-4 text-center text-xs text-slate-400">
                          No milestones added yet. Add one below to track progress!
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {goal.milestones.map((m, idx) => (
                            <div
                              key={m.id}
                              className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${
                                m.isCompleted
                                  ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-500/20 text-slate-700 dark:text-slate-300'
                                  : 'bg-white dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/60 text-slate-900 dark:text-white'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <button
                                  id={`milestone-toggle-${m.id}`}
                                  onClick={() => handleToggleMilestone(goal.id, m)}
                                  className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                                    m.isCompleted
                                      ? 'bg-emerald-500 text-white shadow-xs'
                                      : 'border border-slate-300 dark:border-slate-600 text-transparent hover:border-emerald-500'
                                  }`}
                                  title={m.isCompleted ? 'Mark incomplete' : 'Mark completed'}
                                >
                                  <Check className="w-4 h-4 stroke-[3]" />
                                </button>

                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-mono text-slate-400 font-bold">
                                      #{idx + 1}
                                    </span>
                                    <span
                                      className={`text-xs sm:text-sm font-semibold ${
                                        m.isCompleted ? 'line-through text-slate-400 dark:text-slate-500' : ''
                                      }`}
                                    >
                                      {m.title}
                                    </span>
                                  </div>
                                  {m.dueDate && (
                                    <span className="text-[10px] text-slate-400 block font-mono">
                                      Due: {m.dueDate.slice(0, 10)}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <button
                                onClick={() => handleDeleteMilestone(goal.id, m.id)}
                                className="p-1 rounded-md text-slate-300 hover:text-rose-500 dark:text-slate-600 dark:hover:text-rose-400 transition-colors"
                                title="Remove milestone"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Add Milestone Inline Bar */}
                      {newMilestoneGoalId === goal.id ? (
                        <div className="flex items-center gap-2 pt-2">
                          <input
                            type="text"
                            value={newMilestoneTitle}
                            onChange={(e) => setNewMilestoneTitle(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleAddMilestone(goal.id)}
                            placeholder="Milestone title (e.g. Master React Hooks)..."
                            className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                            autoFocus
                          />
                          <button
                            onClick={() => handleAddMilestone(goal.id)}
                            className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                          >
                            Add
                          </button>
                          <button
                            onClick={() => {
                              setNewMilestoneGoalId(null);
                              setNewMilestoneTitle('');
                            }}
                            className="p-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setNewMilestoneGoalId(goal.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline pt-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Milestone</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 5. CREATE / EDIT GOAL MODAL                                    */}
      {/* ------------------------------------------------------------- */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                  <Target className="w-4 h-4" />
                </div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {editingGoal ? 'Edit Goal' : 'Create New Goal'}
                </h3>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitGoal} className="space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Goal Title *
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Become a Full Stack Developer, Run 10k Marathon..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Timeframe
                  </label>
                  <select
                    value={formData.timeframe}
                    onChange={(e) => setFormData({ ...formData, timeframe: e.target.value as any })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="SHORT_TERM">Short-Term (&lt; 3 mo)</option>
                    <option value="LONG_TERM">Long-Term (&gt; 3 mo)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="CAREER">Career</option>
                    <option value="LEARNING">Learning</option>
                    <option value="FITNESS">Fitness</option>
                    <option value="FINANCE">Finance</option>
                    <option value="PERSONAL">Personal</option>
                    <option value="HEALTH">Health</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Priority
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="CRITICAL">Critical</option>
                    <option value="HIGH">High</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="LOW">Low</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Target Date
                  </label>
                  <input
                    type="date"
                    value={formData.targetDate || ''}
                    onChange={(e) => setFormData({ ...formData, targetDate: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description / Vision
                </label>
                <textarea
                  rows={2}
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Why is this goal high leverage for your life?"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>

              {/* Milestones Input (1 per line) */}
              {!editingGoal && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Initial Milestones (1 per line)
                  </label>
                  <textarea
                    rows={4}
                    value={milestonesInput}
                    onChange={(e) => setMilestonesInput(e.target.value)}
                    placeholder="HTML&#10;CSS&#10;JavaScript&#10;React&#10;Node.js&#10;MongoDB&#10;Projects"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-xs"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Tip: Enter your stepping stones. AI will convert each milestone into actionable tasks!
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition-all shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : editingGoal ? 'Save Changes' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* 6. AI CONVERT GOAL TO TASKS RESULT MODAL                       */}
      {/* ------------------------------------------------------------- */}
      {aiResultModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-2xl space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    AI Goal Breakdown Complete!
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Goal: &quot;{aiResultModal.goalTitle}&quot;
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAiResultModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Success Summary Pill */}
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
              <span>{aiResultModal.message}</span>
            </div>

            {/* Generated Actionable Tasks List */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Actionable Tasks Added to Your Database:
              </h4>

              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {aiResultModal.tasks.map((task, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400">
                          Milestone: {task.milestoneTitle}
                        </span>
                        <h5 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                          {task.title}
                        </h5>
                      </div>
                      <span className="text-[11px] font-mono font-semibold text-slate-400">
                        {task.estimatedMinutes}m · {task.priority}
                      </span>
                    </div>

                    {task.subtasks && task.subtasks.length > 0 && (
                      <div className="space-y-1 pl-2 border-l-2 border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-400">
                        {task.subtasks.map((s, sIdx) => (
                          <div key={sIdx} className="flex items-center gap-1.5">
                            <span className="w-1 h-1 rounded-full bg-blue-500" />
                            <span>{s}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end pt-2">
              <button
                onClick={() => setAiResultModal(null)}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
