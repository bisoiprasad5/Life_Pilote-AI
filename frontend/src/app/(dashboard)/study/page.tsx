'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpen,
  Calendar,
  Clock,
  Award,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Flame,
  ArrowRight,
  Plus,
  RefreshCw,
  Target,
  BrainCircuit,
  Sliders,
  Check,
  ChevronRight,
  ShieldAlert,
  GraduationCap,
  FileText,
  RotateCcw,
  Zap,
} from 'lucide-react';
import {
  studyApi,
  GeneratedStudyPlan,
  GeneratedExamPlan,
  PlanAdjustmentSuggestion,
  StudyDashboardStats,
  KnowledgeLevel,
  ExamDifficulty,
  StudySessionItem,
} from '@/lib/study-api';

export default function StudyPage() {
  const [activeTab, setActiveTab] = useState<'study-planner' | 'exam-planner' | 'catch-up' | 'plans'>('study-planner');
  const [stats, setStats] = useState<StudyDashboardStats | null>(null);
  const [studyPlans, setStudyPlans] = useState<GeneratedStudyPlan[]>([]);
  const [examPlans, setExamPlans] = useState<GeneratedExamPlan[]>([]);
  const [adjustment, setAdjustment] = useState<PlanAdjustmentSuggestion | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // --- Study Planner Form State ---
  const [course, setCourse] = useState('Computer Science Engineering');
  const [subjectsText, setSubjectsText] = useState('Data Structures & Algorithms, Operating Systems, Database Management');
  const [chaptersText, setChaptersText] = useState('Binary Trees & Heaps, Processes & Threads, SQL & Normalization, Cache Memory, Indexing & B-Trees');
  const [studyExamDate, setStudyExamDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 25);
    return d.toISOString().slice(0, 10);
  });
  const [availableHours, setAvailableHours] = useState<number>(3);
  const [knowledgeLevel, setKnowledgeLevel] = useState<KnowledgeLevel>('INTERMEDIATE');
  const [generatedStudyPlan, setGeneratedStudyPlan] = useState<GeneratedStudyPlan | null>(null);

  // --- Exam Planner Form State ---
  const [examName, setExamName] = useState('Full Stack & Systems Engineering Midterm');
  const [examDate, setExamDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [examSubjectsText, setExamSubjectsText] = useState('Computer Networks, Distributed Systems, Cloud Architecture');
  const [examTopicsText, setExamTopicsText] = useState('Unit 1: OSI & TCP/IP, Unit 2: Congestion Control, Unit 3: Raft & Paxos Consensus, Unit 4: Microservices & Event Streams');
  const [examDifficulty, setExamDifficulty] = useState<ExamDifficulty>('HARD');
  const [generatedExamPlan, setGeneratedExamPlan] = useState<GeneratedExamPlan | null>(null);

  // Load initial data
  const loadData = useCallback(async () => {
    try {
      const [statsData, plansData, examsData] = await Promise.all([
        studyApi.getDashboardStats().catch(() => null),
        studyApi.getStudyPlans().catch(() => []),
        studyApi.getExamPlans().catch(() => []),
      ]);
      if (statsData) setStats(statsData);
      if (plansData.length > 0) {
        setStudyPlans(plansData);
        if (!generatedStudyPlan) setGeneratedStudyPlan(plansData[0]);
      }
      if (examsData.length > 0) {
        setExamPlans(examsData);
        if (!generatedExamPlan) setGeneratedExamPlan(examsData[0]);
      }

      // Check for adjustments
      const adj = await studyApi.checkAdjustment().catch(() => null);
      if (adj && 'requiresUserConfirmation' in adj) {
        setAdjustment(adj as PlanAdjustmentSuggestion);
      }
    } catch {
      // offline fallback
    }
  }, [generatedStudyPlan, generatedExamPlan]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle Study Plan Generation
  const handleGenerateStudyPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setActionMessage(null);
    try {
      const subList = subjectsText.split(',').map((s) => s.trim()).filter(Boolean);
      const chapList = chaptersText.split(',').map((c) => ({
        name: c.trim(),
        difficulty: c.toLowerCase().includes('tree') || c.toLowerCase().includes('index') ? 4 : 3,
        currentKnowledgeLevel: knowledgeLevel,
      })).filter((c) => c.name);

      const plan = await studyApi.generateStudyPlan({
        course,
        subjects: subList,
        chapters: chapList,
        examDate: new Date(studyExamDate).toISOString(),
        availableStudyHours: availableHours,
        currentKnowledgeLevel: knowledgeLevel,
        autoSave: true,
      });

      setGeneratedStudyPlan(plan);
      setStudyPlans((prev) => [plan, ...prev]);
      setActionMessage('AI Study Plan generated and synchronized to database!');
      loadData();
    } catch (err: any) {
      setActionMessage('Failed to generate study plan: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  // Handle Exam Plan Generation
  const handleGenerateExamPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setActionMessage(null);
    try {
      const subList = examSubjectsText.split(',').map((s) => s.trim()).filter(Boolean);
      const topicList = examTopicsText.split(',').map((t, idx) => ({
        name: t.trim(),
        unit: t.includes(':') ? t.split(':')[0].trim() : `Unit ${idx + 1}`,
        difficulty: examDifficulty,
      })).filter((t) => t.name);

      const plan = await studyApi.generateExamPlan({
        examName,
        examDate: new Date(examDate).toISOString(),
        subjects: subList,
        topics: topicList,
        difficulty: examDifficulty,
        autoSave: true,
      });

      setGeneratedExamPlan(plan);
      setExamPlans((prev) => [plan, ...prev]);
      setActionMessage('AI 4-Week Exam Preparation Plan created and saved!');
      loadData();
    } catch (err: any) {
      setActionMessage('Failed to generate exam plan: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  // Handle Session Toggle
  const handleToggleSession = async (sessionId: string) => {
    try {
      const updated = await studyApi.toggleSession(sessionId);
      if (generatedStudyPlan) {
        setGeneratedStudyPlan((prev) => {
          if (!prev) return prev;
          const updatedTt = prev.timetable.map((s) => (s.id === sessionId ? updated : s));
          const completedCount = updatedTt.filter((s) => s.isCompleted).length;
          const progressPercent = Math.round((completedCount / updatedTt.length) * 100);
          return { ...prev, timetable: updatedTt, progressPercent };
        });
      }
      loadData();
    } catch (err: any) {
      console.error('Session toggle failed', err);
    }
  };

  // Handle Apply Adjustment
  const handleApplyAdjustment = async (optionId: string) => {
    if (!adjustment) return;
    setLoading(true);
    try {
      const res = await studyApi.applyAdjustment({
        adjustmentOptionId: optionId,
        confirmedByUser: true, // Safety rule: explicit user confirmation
      });
      setActionMessage(res.message);
      setAdjustment(null);
      loadData();
    } catch (err: any) {
      setActionMessage('Failed to apply adjustment: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-purple-500/20">
              <BrainCircuit className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Study & Exam Planner
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                AI timetables, spaced revision, practice sets, 4-week exam roadmaps & catch-up adjustments
              </p>
            </div>
          </div>
        </div>

        {/* Global Stats Pills */}
        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-2 text-xs">
            <BookOpen className="w-4 h-4 text-purple-500" />
            <span className="text-slate-500 dark:text-slate-400">Weekly Target:</span>
            <span className="font-bold font-mono text-slate-900 dark:text-white">
              {stats?.weeklyHoursLogged || 14}/{stats?.weeklyHoursTarget || 20} hrs
            </span>
          </div>
          <div className="px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-2 text-xs">
            <Calendar className="w-4 h-4 text-rose-500" />
            <span className="text-slate-500 dark:text-slate-400">Next Exam:</span>
            <span className="font-bold text-rose-600 dark:text-rose-400 font-mono">
              {stats?.nextExamDaysRemaining ? `${stats.nextExamDaysRemaining}d remaining` : '25d remaining'}
            </span>
          </div>
        </div>
      </div>

      {/* Action Notification Banner */}
      {actionMessage && (
        <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-700 dark:text-purple-300 text-xs flex items-center justify-between">
          <span>{actionMessage}</span>
          <button onClick={() => setActionMessage(null)} className="text-purple-400 hover:text-purple-200 text-xs font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* Catch-Up Lag Banner Alert if detected */}
      {adjustment && (
        <div className="p-4 rounded-3xl bg-amber-50 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-500/30 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center flex-shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                {adjustment.title}
              </h3>
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                {adjustment.description}
              </p>
              <div className="flex items-center gap-2 mt-2">
                <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-[10px] font-mono font-bold text-amber-800 dark:text-amber-300">
                  {adjustment.daysRemainingToExam} days remaining
                </span>
                <span className="text-[11px] text-amber-600 dark:text-amber-400">
                  Requires confirmation — schedules are never modified silently.
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('catch-up')}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-all shadow-md shadow-amber-500/20 flex-shrink-0 cursor-pointer"
          >
            Review Catch-Up Options
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 w-fit">
        <button
          onClick={() => setActiveTab('study-planner')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'study-planner'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Study Planner</span>
        </button>

        <button
          onClick={() => setActiveTab('exam-planner')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'exam-planner'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>Exam Planner (30-Day Plan)</span>
        </button>

        <button
          onClick={() => setActiveTab('catch-up')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'catch-up'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Catch-Up Advisor</span>
          {adjustment && (
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('plans')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'plans'
              ? 'bg-purple-600 text-white shadow-md shadow-purple-600/20'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Saved Plans ({studyPlans.length + examPlans.length})</span>
        </button>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: STUDY PLANNER                                                  */}
      {/* ===================================================================== */}
      {activeTab === 'study-planner' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Input Form Column */}
          <div className="lg:col-span-1 p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm dark:shadow-lg space-y-5 h-fit">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Generate Study Plan</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">AI builds timetable, revision & targets</p>
              </div>
            </div>

            <form onSubmit={handleGenerateStudyPlan} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Course / Degree</label>
                <input
                  type="text"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  placeholder="e.g. Computer Science, Medicine, CFA"
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-purple-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Subjects (comma-separated)</label>
                <input
                  type="text"
                  value={subjectsText}
                  onChange={(e) => setSubjectsText(e.target.value)}
                  placeholder="e.g. Data Structures, Operating Systems"
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-purple-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Chapters / Topics</label>
                <textarea
                  rows={3}
                  value={chaptersText}
                  onChange={(e) => setChaptersText(e.target.value)}
                  placeholder="e.g. Binary Trees, Paxos Consensus, Cache Optimization"
                  className="mt-1 w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-purple-500 focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Exam Date</label>
                  <input
                    type="date"
                    value={studyExamDate}
                    onChange={(e) => setStudyExamDate(e.target.value)}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-purple-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Daily Study Hours</label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    step="0.5"
                    value={availableHours}
                    onChange={(e) => setAvailableHours(parseFloat(e.target.value))}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-purple-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Current Knowledge Level</label>
                <div className="grid grid-cols-3 gap-2 mt-1">
                  {(['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as KnowledgeLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setKnowledgeLevel(lvl)}
                      className={`py-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        knowledgeLevel === lvl
                          ? 'bg-purple-600 text-white border-purple-500 shadow-md shadow-purple-600/20'
                          : 'bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-purple-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>Generate AI Study Timetable</span>
              </button>
            </form>
          </div>

          {/* Generated Outputs Column */}
          <div className="lg:col-span-2 space-y-6">
            {generatedStudyPlan ? (
              <>
                {/* Plan Metadata Card */}
                <div className="p-6 rounded-3xl bg-gradient-to-r from-purple-900/30 via-indigo-900/20 to-slate-900/40 border border-purple-500/20 backdrop-blur-xl space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="px-2.5 py-1 rounded-full bg-purple-500/20 border border-purple-500/30 text-[10px] font-mono font-bold text-purple-300 uppercase tracking-wider">
                        Active Study Plan
                      </span>
                      <h2 className="text-xl font-extrabold text-white mt-1">{generatedStudyPlan.course}</h2>
                      <p className="text-xs text-slate-400">
                        Exam Date: {new Date(generatedStudyPlan.examDate).toLocaleDateString()} • {generatedStudyPlan.totalStudyDays} days • {generatedStudyPlan.totalPlannedHours} planned study hours
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="text-2xl font-black text-purple-400 font-mono">
                        {generatedStudyPlan.progressPercent}%
                      </div>
                      <span className="text-[10px] text-slate-400 uppercase font-semibold">Syllabus Mastered</span>
                    </div>
                  </div>

                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden border border-slate-700/50">
                    <div
                      className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full transition-all duration-300 shadow-md shadow-purple-500/20"
                      style={{ width: `${Math.max(5, generatedStudyPlan.progressPercent)}%` }}
                    />
                  </div>
                </div>

                {/* 1. Study Timetable & Daily Targets */}
                <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm dark:shadow-lg space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-purple-500" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">1. Study Timetable & Daily Targets</h3>
                    </div>
                    <span className="text-xs font-mono text-purple-500 dark:text-purple-400 font-semibold">
                      {generatedStudyPlan.timetable.filter((s) => s.isCompleted).length}/{generatedStudyPlan.timetable.length} Sessions Done
                    </span>
                  </div>

                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {generatedStudyPlan.timetable.slice(0, 8).map((session) => (
                      <div
                        key={session.id}
                        onClick={() => handleToggleSession(session.id)}
                        className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                          session.isCompleted
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-500/30'
                            : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-700/60 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-all ${
                              session.isCompleted
                                ? 'bg-emerald-500 border-emerald-400 text-white'
                                : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                            }`}
                          >
                            {session.isCompleted && <Check className="w-4 h-4 stroke-[3]" />}
                          </div>
                          <div>
                            <p className={`text-xs font-bold ${session.isCompleted ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                              {session.title}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {session.date} • {session.startTime} - {session.endTime} ({session.durationMinutes}m) • {session.subject}
                            </p>
                          </div>
                        </div>

                        <span className={`px-2 py-0.5 rounded-md text-[9px] font-mono font-bold uppercase ${
                          session.type === 'WEAK_TOPIC'
                            ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                            : session.type === 'REVISION'
                            ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                            : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                        }`}>
                          {session.type}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Spaced Revision Schedule */}
                <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm dark:shadow-lg space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <RotateCcw className="w-4 h-4 text-indigo-500" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">2. Spaced Revision Schedule</h3>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Memory retention intervals</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {generatedStudyPlan.revisionSchedule.slice(0, 6).map((rev, idx) => (
                      <div key={idx} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-500 text-[10px] font-mono font-bold">
                            Day +{rev.spacedIntervalDay} Interval
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">{rev.scheduledDate}</span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{rev.chapterOrTopic}</h4>
                        <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/60 dark:border-slate-700/40">
                          <span>{rev.reviewType.replace('_', ' ')}</span>
                          <span>{rev.durationMinutes} mins</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Practice Sessions & Mock Tests */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Practice Sessions */}
                  <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm dark:shadow-lg space-y-3">
                    <div className="flex items-center gap-2">
                      <Zap className="w-4 h-4 text-amber-500" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">3. Practice Sessions</h3>
                    </div>
                    <div className="space-y-2">
                      {generatedStudyPlan.practiceSessions.slice(0, 4).map((prac, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/50 flex items-center justify-between text-xs">
                          <div>
                            <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{prac.chapterOrTopic}</p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">{prac.practiceType} • {prac.targetQuestionsCount} questions</p>
                          </div>
                          <span className="text-[10px] font-mono text-amber-500 font-semibold">{prac.estimatedMinutes}m</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Mock Tests */}
                  <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm dark:shadow-lg space-y-3">
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4 text-rose-500" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">4. Mock Tests</h3>
                    </div>
                    <div className="space-y-2">
                      {generatedStudyPlan.mockTests.map((mock, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/50 space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-800 dark:text-slate-200">{mock.title}</span>
                            <span className="text-[10px] font-mono text-rose-500 font-bold">{mock.date}</span>
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">{mock.durationMinutes} mins • {mock.diagnosticFocus}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 4. Weak-Topic Revision */}
                {generatedStudyPlan.weakTopicRevision.length > 0 && (
                  <div className="p-6 rounded-3xl bg-rose-50/50 dark:bg-rose-950/10 border border-rose-200 dark:border-rose-500/20 shadow-sm space-y-3">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-rose-500" />
                      <h3 className="text-sm font-bold text-rose-900 dark:text-rose-200">5. Weak-Topic Priority Revisions</h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {generatedStudyPlan.weakTopicRevision.map((wt, idx) => (
                        <div key={idx} className="p-3 rounded-2xl bg-white dark:bg-slate-900/80 border border-rose-200 dark:border-rose-500/20 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-900 dark:text-white">{wt.chapterOrTopic}</span>
                            <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-500">
                              Difficulty {wt.difficulty}/5
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-600 dark:text-slate-400">{wt.recommendedAction}</p>
                          <div className="flex items-center justify-between text-[10px] text-rose-600 dark:text-rose-400 pt-1">
                            <span>Booster Date: {wt.scheduledBoosterDate}</span>
                            <span>+{wt.extraRevisionMinutes}m Drill</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-400">
                <BookOpen className="w-10 h-10 mx-auto text-slate-500 mb-3" />
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Study Plan Generated Yet</h3>
                <p className="text-xs text-slate-500 mt-1">Fill in your course details on the left and let AI build your timetable.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: EXAM PLANNER (30-Day Week-by-Week Prep Roadmap)               */}
      {/* ===================================================================== */}
      {activeTab === 'exam-planner' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Input Form Column */}
          <div className="lg:col-span-1 p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm dark:shadow-lg space-y-5 h-fit">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">Exam Preparation Planner</h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">AI creates 4-week preparation plan</p>
              </div>
            </div>

            <form onSubmit={handleGenerateExamPlan} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Exam Title</label>
                <input
                  type="text"
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  placeholder="e.g. Distributed Systems Midterm"
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Exam Date</label>
                <input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Subjects</label>
                <input
                  type="text"
                  value={examSubjectsText}
                  onChange={(e) => setExamSubjectsText(e.target.value)}
                  placeholder="e.g. Computer Networks, Cloud Architecture"
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Topics / Units (e.g. Unit 1..4)</label>
                <textarea
                  rows={3}
                  value={examTopicsText}
                  onChange={(e) => setExamTopicsText(e.target.value)}
                  placeholder="Unit 1: Fundamentals, Unit 2: Algorithms, Unit 3: Protocols, Unit 4: System Design"
                  className="mt-1 w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none resize-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Exam Difficulty</label>
                <div className="grid grid-cols-4 gap-1.5 mt-1">
                  {(['EASY', 'MEDIUM', 'HARD', 'CRITICAL'] as ExamDifficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setExamDifficulty(d)}
                      className={`py-2 rounded-xl text-[10px] font-bold border transition-all cursor-pointer ${
                        examDifficulty === d
                          ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/20'
                          : 'bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <GraduationCap className="w-4 h-4" />}
                <span>Create 4-Week Prep Plan</span>
              </button>
            </form>
          </div>

          {/* Generated Exam Roadmap Column */}
          <div className="lg:col-span-2 space-y-6">
            {generatedExamPlan ? (
              <>
                <div className="p-6 rounded-3xl bg-gradient-to-r from-indigo-950/40 via-purple-900/30 to-slate-900/60 border border-indigo-500/30 backdrop-blur-xl flex items-center justify-between">
                  <div>
                    <span className="px-2.5 py-1 rounded-full bg-indigo-500/20 border border-indigo-500/30 text-[10px] font-mono font-bold text-indigo-300 uppercase tracking-wider">
                      Target Exam
                    </span>
                    <h2 className="text-xl font-extrabold text-white mt-1">{generatedExamPlan.examName}</h2>
                    <p className="text-xs text-slate-400">
                      Exam Date: {new Date(generatedExamPlan.examDate).toLocaleDateString()} • {generatedExamPlan.daysRemaining} days remaining
                    </p>
                  </div>
                  <div className="px-4 py-2 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-center">
                    <div className="text-2xl font-black font-mono text-indigo-400">{generatedExamPlan.daysRemaining}d</div>
                    <span className="text-[9px] uppercase font-bold text-slate-400">Remaining</span>
                  </div>
                </div>

                {/* Week-by-Week Cards (Example: Week 1: Unit 1 + Unit 2, Week 2: Unit 3 + Unit 4, Week 3: Revision + Practice, Week 4: Mock tests + Weak areas) */}
                <div className="space-y-4">
                  {generatedExamPlan.weeklyPlan.map((week) => (
                    <div
                      key={week.weekNumber}
                      className="p-5 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm dark:shadow-lg space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-mono font-bold text-xs ${
                            week.focusArea === 'FOUNDATION'
                              ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                              : week.focusArea === 'CORE_UNITS'
                              ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                              : week.focusArea === 'REVISION_PRACTICE'
                              ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                              : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                          }`}>
                            W{week.weekNumber}
                          </div>
                          <div>
                            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                              {week.weekTitle}
                            </h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {week.startDate} to {week.endDate} • {week.totalPlannedHours} planned hours • {week.sessionsCount} sessions
                            </p>
                          </div>
                        </div>

                        <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300">
                          {week.focusArea.replace('_', ' ')}
                        </span>
                      </div>

                      {/* Deliverables Checklist */}
                      <div className="space-y-1.5 pt-1 pl-11">
                        {week.keyDeliverables.map((deliv, idx) => (
                          <div key={idx} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                            <CheckCircle2 className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                            <span>{deliv}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-400">
                <GraduationCap className="w-10 h-10 mx-auto text-slate-500 mb-3" />
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Exam Preparation Plan Yet</h3>
                <p className="text-xs text-slate-500 mt-1">Configure your exam target on the left to generate the 4-week preparation plan.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: CATCH-UP ADVISOR (Plan Adjustment with Safety Constraints)      */}
      {/* ===================================================================== */}
      {activeTab === 'catch-up' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm dark:shadow-lg space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                <Sliders className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">AI Catch-Up Advisor</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Detects schedule lag and suggests plan adjustments without altering your calendar silently
                </p>
              </div>
            </div>

            {adjustment ? (
              <div className="space-y-6 pt-2">
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      {adjustment.missedSessionsCount} Missed Study Sessions Detected
                    </span>
                    <span className="text-[11px] font-mono font-bold text-amber-700 dark:text-amber-400">
                      {Math.round(adjustment.detectedLagMinutes / 60)}h Lag
                    </span>
                  </div>
                  <p className="text-xs text-amber-800 dark:text-amber-300">{adjustment.description}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {adjustment.missedChapters.map((c, i) => (
                      <span key={i} className="px-2 py-0.5 rounded-md bg-amber-500/20 text-[10px] font-mono text-amber-900 dark:text-amber-200">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Proposed Adjustment Options (Select One):
                  </h4>

                  <div className="grid grid-cols-1 gap-3">
                    {adjustment.catchUpOptions.map((opt) => (
                      <div
                        key={opt.optionId}
                        className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 hover:border-purple-500 dark:hover:border-purple-500 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <h5 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <span>{opt.label}</span>
                            <span className="text-[10px] text-purple-600 dark:text-purple-400 font-mono font-normal">({opt.impact})</span>
                          </h5>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400">{opt.description}</p>
                        </div>

                        <button
                          onClick={() => handleApplyAdjustment(opt.optionId)}
                          disabled={loading}
                          className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-all shadow-md shadow-purple-600/20 flex-shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          Confirm & Apply
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Safety Guarantee Notice */}
                <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex items-center gap-2.5 text-[11px] text-slate-600 dark:text-slate-400">
                  <ShieldAlert className="w-4 h-4 text-purple-500 flex-shrink-0" />
                  <span>
                    <strong>Safety Guarantee:</strong> LifePilot AI will never modify your schedule silently. Changes are only applied when you click &apos;Confirm &amp; Apply&apos;.
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/40 space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">You Are On Track!</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                  No missed sessions or syllabus lag detected. Keep up the consistent study routine!
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: SAVED PLANS                                                    */}
      {/* ===================================================================== */}
      {activeTab === 'plans' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Active Study Plans */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm dark:shadow-lg space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-purple-500" />
                <span>Active Study Plans ({studyPlans.length})</span>
              </h3>

              {studyPlans.length === 0 ? (
                <p className="text-xs text-slate-400">No active study plans yet.</p>
              ) : (
                <div className="space-y-3">
                  {studyPlans.map((p) => (
                    <div key={p.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">{p.course}</span>
                        <span className="text-[10px] font-mono text-purple-400 font-bold">{p.progressPercent}%</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {p.subjects.join(', ')} • Exam: {new Date(p.examDate).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active Exam Plans */}
            <div className="p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm dark:shadow-lg space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-indigo-500" />
                <span>Active Exam Roadmaps ({examPlans.length})</span>
              </h3>

              {examPlans.length === 0 ? (
                <p className="text-xs text-slate-400">No active exam plans yet.</p>
              ) : (
                <div className="space-y-3">
                  {examPlans.map((e) => (
                    <div key={e.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">{e.examName}</span>
                        <span className="text-[10px] font-mono text-rose-500 font-bold">{e.daysRemaining}d left</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {e.subjects.join(', ')} • {e.weeklyPlan.length} weeks planned
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
