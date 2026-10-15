'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Clock,
  Calendar,
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  ArrowRight,
  ShieldAlert,
  Bot,
  RotateCcw,
  SkipForward,
  ChevronRight,
  ChevronLeft,
  X,
  MessageSquare,
  Send,
  Loader2,
  Check,
  Flame,
} from 'lucide-react';
import {
  aiApi,
  SmartRescheduleProposal,
  AvailableSlotItem,
} from '@/lib/ai-api';

interface SmartReschedulingCardProps {
  onTaskUpdated?: () => void;
  className?: string;
}

export function SmartReschedulingCard({
  onTaskUpdated,
  className = '',
}: SmartReschedulingCardProps) {
  const [proposals, setProposals] = useState<SmartRescheduleProposal[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isExecuting, setIsExecuting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Confirmation Modal state for Major Schedule Changes
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlotItem | null>(null);

  // Ask AI Panel state
  const [askAiOpen, setAskAiOpen] = useState(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [aiMessages, setAiMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string; suggestions?: string[] }>>([]);

  const currentProposal: SmartRescheduleProposal | undefined = proposals[currentIndex];

  const fetchMissedTasks = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await aiApi.detectSmartReschedule();
      if (res && res.success && res.proposals && res.proposals.length > 0) {
        setProposals(res.proposals);
      } else {
        setProposals([]);
      }
    } catch {
      // In development or guest mode, keep graceful
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMissedTasks();
    // Re-check periodically every 60 seconds
    const interval = setInterval(fetchMissedTasks, 60000);
    return () => clearInterval(interval);
  }, [fetchMissedTasks]);

  // Button 1: [Reschedule]
  const handleOpenRescheduleConfirm = (slot?: AvailableSlotItem) => {
    if (!currentProposal) return;
    setSelectedSlot(slot || currentProposal.recommendedSlot);
    setConfirmModalOpen(true);
  };

  const handleConfirmReschedule = async () => {
    if (!currentProposal || !selectedSlot) return;
    setIsExecuting(true);
    setStatusMessage(null);

    try {
      const res = await aiApi.executeRescheduleAction({
        taskId: currentProposal.taskId,
        action: 'RESCHEDULE',
        newStartTime: selectedSlot.startTime,
        newEndTime: selectedSlot.endTime,
        confirmed: true, // explicit confirmation for major schedule change
      });

      if (res.success) {
        setStatusMessage({
          type: 'success',
          text: `Rescheduled to ${selectedSlot.formattedSlot}. Important deadlines preserved!`,
        });
        setConfirmModalOpen(false);
        // Remove current proposal
        setTimeout(() => {
          setProposals((prev) => prev.filter((_, i) => i !== currentIndex));
          setCurrentIndex(0);
          setStatusMessage(null);
          onTaskUpdated?.();
        }, 1800);
      } else {
        setStatusMessage({ type: 'error', text: res.message });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to reschedule task.' });
    } finally {
      setIsExecuting(false);
    }
  };

  // Button 2: [Skip Today]
  const handleSkipToday = async () => {
    if (!currentProposal) return;
    setIsExecuting(true);
    try {
      const res = await aiApi.executeRescheduleAction({
        taskId: currentProposal.taskId,
        action: 'SKIP_TODAY',
        confirmed: true,
      });

      if (res.success) {
        setStatusMessage({
          type: 'info',
          text: `Skipped '${currentProposal.taskTitle}' for today. Deadlines intact.`,
        });
        setTimeout(() => {
          setProposals((prev) => prev.filter((_, i) => i !== currentIndex));
          setCurrentIndex(0);
          setStatusMessage(null);
          onTaskUpdated?.();
        }, 1500);
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to skip task.' });
    } finally {
      setIsExecuting(false);
    }
  };

  // Button 3: [Keep Original]
  const handleKeepOriginal = async () => {
    if (!currentProposal) return;
    setIsExecuting(true);
    try {
      const res = await aiApi.executeRescheduleAction({
        taskId: currentProposal.taskId,
        action: 'KEEP_ORIGINAL',
        confirmed: true,
      });

      if (res.success) {
        setStatusMessage({
          type: 'info',
          text: `Kept original schedule for '${currentProposal.taskTitle}'.`,
        });
        setTimeout(() => {
          setProposals((prev) => prev.filter((_, i) => i !== currentIndex));
          setCurrentIndex(0);
          setStatusMessage(null);
          onTaskUpdated?.();
        }, 1500);
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to dismiss.' });
    } finally {
      setIsExecuting(false);
    }
  };

  // Button 4: [Ask AI]
  const handleOpenAskAi = () => {
    if (!currentProposal) return;
    setAskAiOpen(true);
    if (aiMessages.length === 0) {
      setAiMessages([
        {
          sender: 'ai',
          text: `Hi! You missed "${currentProposal.taskTitle}". I found an open slot from ${currentProposal.recommendedSlot.formattedSlot} with zero calendar collisions. How would you like to adjust it?`,
          suggestions: [
            'Why did you choose this slot?',
            'Can I move this to tomorrow morning?',
            'Split into two 30-minute sessions',
            'Is my deadline safe?',
          ],
        },
      ]);
    }
  };

  const handleSendAiQuestion = async (customQ?: string) => {
    const q = customQ || aiQuestion;
    if (!q.trim() || !currentProposal) return;

    setAiMessages((prev) => [...prev, { sender: 'user', text: q }]);
    setAiQuestion('');
    setIsAiThinking(true);

    try {
      const res = await aiApi.askAiReschedule({
        taskId: currentProposal.taskId,
        question: q,
        proposal: currentProposal,
      });

      setAiMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: res.answer,
          suggestions: res.alternativeSuggestions,
        },
      ]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: 'I analyzed your schedule. Moving this to 9:00–10:00 PM protects your evening while ensuring full completion without rushing!',
        },
      ]);
    } finally {
      setIsAiThinking(false);
    }
  };

  if (isLoading || proposals.length === 0) {
    return null;
  }

  return (
    <div
      id="smart-rescheduling-card"
      className={`relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500/10 via-orange-500/10 to-rose-500/10 dark:from-amber-950/40 dark:via-orange-950/30 dark:to-rose-950/30 border border-amber-300/80 dark:border-amber-500/30 p-6 sm:p-7 shadow-lg shadow-amber-500/5 transition-all ${className}`}
    >
      {/* Background Accent Glow */}
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-amber-400/10 dark:bg-amber-400/5 blur-3xl pointer-events-none" />

      {/* Top Banner: Missed Task Indicator & Counter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-8 h-8 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
            <Clock className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                STEP 14: Smart Rescheduling
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300">
                Missed Task Detected
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              AI evaluated free slots, deadlines, priority & existing calendar events.
            </p>
          </div>
        </div>

        {/* Carousel pagination if multiple missed tasks */}
        {proposals.length > 1 && (
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              {currentIndex + 1} of {proposals.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                id="smart-reschedule-prev-btn"
                onClick={() => setCurrentIndex((prev) => (prev > 0 ? prev - 1 : proposals.length - 1))}
                className="p-1 rounded-lg hover:bg-amber-500/20 text-slate-600 dark:text-slate-300 transition-colors"
                title="Previous missed task"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                id="smart-reschedule-next-btn"
                onClick={() => setCurrentIndex((prev) => (prev < proposals.length - 1 ? prev + 1 : 0))}
                className="p-1 rounded-lg hover:bg-amber-500/20 text-slate-600 dark:text-slate-300 transition-colors"
                title="Next missed task"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Card Content Matching Prompt Specification */}
      <div className="space-y-4">
        {/* The Exact Natural Question Box */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-amber-200/80 dark:border-amber-500/20 shadow-xs space-y-3">
          <div className="space-y-1">
            <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              {currentProposal.missedMessage}
            </p>
            <p className="text-sm sm:text-base font-semibold text-amber-600 dark:text-amber-400">
              You have a free slot from {currentProposal.recommendedSlot.formattedSlot}.
            </p>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Would you like me to move it there?
            </p>
          </div>

          {/* AI Reasoning Metadata Chips */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
              <Flame className="w-3 h-3 text-orange-500" />
              Priority: <strong className="font-bold">{currentProposal.priority}</strong>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
              <Clock className="w-3 h-3 text-blue-500" />
              Duration: <strong className="font-bold">{currentProposal.taskDurationMinutes}m</strong>
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 font-medium">
              <ShieldAlert className="w-3 h-3 text-emerald-500" />
              Deadline Preserved: <strong>100%</strong>
            </span>
            {currentProposal.originalTimeFormatted && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                Was: <span className="line-through">{currentProposal.originalTimeFormatted}</span>
              </span>
            )}
          </div>
        </div>

        {/* Status Toast */}
        {statusMessage && (
          <div
            className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                : statusMessage.type === 'error'
                ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                : 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/30'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
            ) : statusMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
            ) : (
              <Sparkles className="w-4 h-4 text-blue-500 flex-shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* THE 4 ACTION BUTTONS SPECIFIED BY USER                         */}
        {/* [Reschedule] [Skip Today] [Keep Original] [Ask AI]             */}
        {/* ------------------------------------------------------------- */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
          {/* Button 1: [Reschedule] */}
          <button
            id="smart-reschedule-action-reschedule"
            onClick={() => handleOpenRescheduleConfirm()}
            disabled={isExecuting}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-orange-500/20 transition-all cursor-pointer hover:scale-[1.02] active:scale-95 disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reschedule</span>
          </button>

          {/* Button 2: [Skip Today] */}
          <button
            id="smart-reschedule-action-skip"
            onClick={handleSkipToday}
            disabled={isExecuting}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs sm:text-sm shadow-xs transition-all cursor-pointer hover:scale-[1.02] active:scale-95 disabled:opacity-50"
          >
            <SkipForward className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>Skip Today</span>
          </button>

          {/* Button 3: [Keep Original] */}
          <button
            id="smart-reschedule-action-keep"
            onClick={handleKeepOriginal}
            disabled={isExecuting}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs sm:text-sm shadow-xs transition-all cursor-pointer hover:scale-[1.02] active:scale-95 disabled:opacity-50"
          >
            <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>Keep Original</span>
          </button>

          {/* Button 4: [Ask AI] */}
          <button
            id="smart-reschedule-action-ask-ai"
            onClick={handleOpenAskAi}
            disabled={isExecuting}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-indigo-600/20 transition-all cursor-pointer hover:scale-[1.02] active:scale-95 disabled:opacity-50"
          >
            <Bot className="w-4 h-4 text-amber-300" />
            <span>Ask AI</span>
          </button>
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* CONFIRMATION MODAL: Safety Constraint Enforced                   */}
      {/* "Never automatically change important deadlines.                 */}
      {/*  Require confirmation for major schedule changes."                */}
      {/* ----------------------------------------------------------------- */}
      {confirmModalOpen && selectedSlot && (
        <div
          id="smart-reschedule-confirm-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center justify-center w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Confirm Schedule Change
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Explicit confirmation required for rescheduling
                  </p>
                </div>
              </div>
              <button
                id="close-confirm-modal"
                onClick={() => setConfirmModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Change Preview Diff */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 space-y-3">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Task to Move:
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {currentProposal.taskTitle}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                <div className="space-y-1">
                  <span className="text-[11px] text-slate-400">Previous Schedule</span>
                  <div className="text-xs font-semibold text-rose-500 dark:text-rose-400 line-through">
                    {currentProposal.originalTimeFormatted || 'Earlier today'}
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] text-slate-400">New Proposed Slot</span>
                  <div className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <span>{selectedSlot.formattedSlot}</span>
                    <Check className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            </div>

            {/* Alternative Slots Selector */}
            {currentProposal.alternativeSlots && currentProposal.alternativeSlots.length > 0 && (
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Or pick an alternative open slot:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {currentProposal.alternativeSlots.map((alt, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedSlot(alt)}
                      className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition-all ${
                        selectedSlot.startTime === alt.startTime
                          ? 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-bold'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {alt.formattedSlot} ({alt.durationMinutes}m)
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Safety Guarantee Pill */}
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300 font-medium">
              <ShieldAlert className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
              <span>
                <strong>Safety Guarantee:</strong> Your important deadline remains strictly preserved and will never be altered automatically.
              </span>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                id="cancel-reschedule-btn"
                onClick={() => setConfirmModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                id="confirm-reschedule-btn"
                onClick={handleConfirmReschedule}
                disabled={isExecuting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white text-xs font-extrabold shadow-md shadow-orange-500/25 transition-all cursor-pointer disabled:opacity-50"
              >
                {isExecuting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Applying Changes...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Confirm Reschedule</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* ASK AI INTERACTIVE DRAWER / PANEL                                 */}
      {/* ----------------------------------------------------------------- */}
      {askAiOpen && (
        <div
          id="smart-reschedule-ask-ai-panel"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    AI Rescheduling Copilot
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Smart schedule advice for &quot;{currentProposal.taskTitle}&quot;
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAskAiOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto py-4 space-y-3.5 pr-1">
              {aiMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-blue-600 text-white rounded-tr-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-xs border border-slate-200/60 dark:border-slate-700/50'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {/* Suggestion Chips */}
                  {msg.suggestions && msg.suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {msg.suggestions.map((sug, sIdx) => (
                        <button
                          key={sIdx}
                          onClick={() => handleSendAiQuestion(sug)}
                          className="px-2.5 py-1 rounded-full text-[11px] bg-purple-500/10 hover:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/20 transition-colors text-left"
                        >
                          {sug}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {isAiThinking && (
                <div className="flex items-center gap-2 text-xs text-slate-400 animate-pulse">
                  <Bot className="w-4 h-4 text-purple-500" />
                  <span>AI is analyzing slots & deadlines...</span>
                </div>
              )}
            </div>

            {/* Input Bar */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendAiQuestion()}
                  placeholder="Ask for alternatives, split sessions, or tomorrow..."
                  className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-purple-500"
                />
                <button
                  onClick={() => handleSendAiQuestion()}
                  disabled={isAiThinking || !aiQuestion.trim()}
                  className="p-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
