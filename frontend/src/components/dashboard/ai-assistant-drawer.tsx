'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  X,
  Sparkles,
  Send,
  Bot,
  User,
  Zap,
  Calendar,
  CheckSquare,
  RefreshCw,
  ExternalLink,
  Plus,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Task, tasksApi } from '@/lib/tasks-api';
import { aiChatApi, ProposedTask } from '@/lib/ai-chat-api';

interface AiAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: Task[];
  userName?: string;
  onQuickAdd: () => void;
}

interface DrawerMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  time: string;
  isError?: boolean;
  proposedTasks?: ProposedTask[];
}

export function AiAssistantDrawer({
  isOpen,
  onClose,
  tasks,
  userName = 'Pilot',
  onQuickAdd,
}: AiAssistantDrawerProps) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<DrawerMessage[]>([
    {
      id: 'm1',
      role: 'assistant',
      text: `Hello ${userName}! I'm your LifePilot AI Copilot powered by your local open-source model. I can inspect your ${tasks.filter((t) => t.status !== 'COMPLETED').length} pending tasks, help plan your day, optimize your study slots, or suggest productive habits. What would you like to achieve right now?`,
      time: 'Just now',
    },
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [ollamaOnline, setOllamaOnline] = useState<boolean | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [addedTasks, setAddedTasks] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (isOpen) {
      aiChatApi
        .getOllamaStatus()
        .then((status) => {
          setOllamaOnline(status.online);
        })
        .catch(() => {
          setOllamaOnline(false);
        });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const quickPrompts = [
    'How should I structure my remaining hours today?',
    'Summarize my highest-priority critical tasks',
    'Suggest a 25-minute Pomodoro deep work sprint',
    'Propose 2 productive study tasks for this evening',
  ];

  const handleSend = async (textToSend?: string) => {
    const query = textToSend || input;
    if (!query.trim() || isTyping) return;

    const userMsg: DrawerMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: query,
      time: 'Just now',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const response = await aiChatApi.sendMessage({
        message: query,
        conversationId,
      });

      if (response && response.reply) {
        if (!conversationId && response.conversationId) {
          setConversationId(response.conversationId);
        }
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            text: response.reply,
            time: 'Just now',
            proposedTasks: response.proposedTasks,
          },
        ]);
        setOllamaOnline(true);
      }
    } catch (err: any) {
      const errorMsg =
        err?.message ||
        'Could not reach local Ollama. Please make sure Ollama is running (`ollama run llama3.2:1b`).';
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          text: `⚠️ **Ollama Offline or Not Reachable**\n\n${errorMsg}\n\nClick "Studio" in the header for step-by-step setup instructions.`,
          time: 'Just now',
          isError: true,
        },
      ]);
      setOllamaOnline(false);
    } finally {
      setIsTyping(false);
    }
  };

  const handleConfirmTask = async (task: ProposedTask, indexKey: string) => {
    try {
      await tasksApi.createTask({
        title: task.title,
        description: task.description || undefined,
        category: (task.category as any) || 'OTHER',
        priority: (task.priority as any) || 'MEDIUM',
        estimatedDuration: task.estimatedMinutes || 30,
        deadline: task.deadline || undefined,
      });
      setAddedTasks((prev) => ({ ...prev, [indexKey]: true }));
      onQuickAdd();
    } catch (e: any) {
      alert(`Could not create task: ${e.message}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col text-slate-900 dark:text-slate-100 z-10 animate-in slide-in-from-right duration-300">
          {/* Header */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/40">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  LifePilot AI Assistant
                  <span
                    className={`w-2 h-2 rounded-full ${
                      ollamaOnline === true
                        ? 'bg-emerald-500 animate-pulse'
                        : ollamaOnline === false
                        ? 'bg-amber-500'
                        : 'bg-slate-400'
                    }`}
                    title={ollamaOnline ? 'Ollama Online' : 'Ollama Offline'}
                  />
                </h3>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {ollamaOnline ? 'Local Ollama Connected' : 'Local Open-Source Copilot'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Link
                href="/ai-assistant"
                onClick={onClose}
                className="p-1.5 rounded-xl text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 text-[11px] font-medium"
                title="Open Dedicated AI Studio"
              >
                <ExternalLink className="w-4 h-4" />
                <span className="hidden sm:inline">Studio</span>
              </Link>
              <button
                onClick={onClose}
                className="p-1.5 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick Prompts Bar */}
          <div className="p-3 border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/60 overflow-x-auto flex gap-2 no-scrollbar">
            {quickPrompts.map((qp, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(qp)}
                className="whitespace-nowrap px-3 py-1.5 rounded-full bg-white dark:bg-slate-800/80 hover:bg-blue-50 dark:hover:bg-blue-600/20 border border-slate-200 dark:border-slate-700/80 text-[11px] text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-300 transition-all cursor-pointer flex-shrink-0 shadow-xs"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Messages Feed */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-3 text-xs leading-relaxed ${
                  m.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {m.role === 'assistant' && (
                  <div
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      m.isError
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-500'
                        : 'bg-blue-500/10 dark:bg-blue-600/20 border-blue-500/20 dark:border-blue-500/30 text-blue-600 dark:text-blue-400'
                    }`}
                  >
                    {m.isError ? <AlertCircle className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                )}
                <div
                  className={`max-w-[85%] p-3.5 rounded-2xl ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                      : m.isError
                      ? 'bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 text-amber-900 dark:text-amber-200'
                      : 'bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/70 text-slate-800 dark:text-slate-200 shadow-xs'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.text}</p>

                  {/* Proposed Tasks with Confirmation */}
                  {m.proposedTasks && m.proposedTasks.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-slate-200 dark:border-slate-700/60 pt-2.5">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Zap className="w-3 h-3 text-amber-500" />
                        Proposed Tasks (Requires Confirmation)
                      </p>
                      {m.proposedTasks.map((pt, pIdx) => {
                        const key = `${m.id}-${pIdx}`;
                        const isAdded = addedTasks[key];
                        return (
                          <div
                            key={pIdx}
                            className="p-2.5 rounded-xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-2 shadow-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-semibold text-slate-900 dark:text-white truncate">
                                {pt.title}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                {pt.category} • {pt.priority} • {pt.estimatedMinutes || 30}m
                              </p>
                            </div>
                            <button
                              disabled={isAdded}
                              onClick={() => handleConfirmTask(pt, key)}
                              className={`px-2.5 py-1 rounded-lg text-[10px] font-medium flex items-center gap-1 transition-all ${
                                isAdded
                                  ? 'bg-emerald-500/20 text-emerald-400 cursor-default'
                                  : 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer shadow-xs'
                              }`}
                            >
                              {isAdded ? (
                                <>
                                  <CheckCircle2 className="w-3 h-3" />
                                  Added
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3 h-3" />
                                  Confirm & Add
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <span className="block mt-1 text-[9px] opacity-60 text-right">{m.time}</span>
                </div>
                {m.role === 'user' && (
                  <div className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 flex-shrink-0 mt-0.5">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 p-2">
                <Bot className="w-4 h-4 text-blue-500 dark:text-blue-400 animate-spin" />
                <span className="animate-pulse">Thinking with local model...</span>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                placeholder="Ask LifePilot anything or request scheduling advice..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={isTyping}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                disabled={!input.trim() || isTyping}
                className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white shadow-md shadow-blue-600/30 transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
