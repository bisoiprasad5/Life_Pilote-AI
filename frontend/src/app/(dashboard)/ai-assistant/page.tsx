'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Bot,
  Sparkles,
  Send,
  User,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Clock,
  Calendar,
  Layers,
  Copy,
  Check,
  RotateCw,
  Terminal,
  ExternalLink,
  MessageSquare,
  ShieldCheck,
  ChevronRight,
  Loader2,
  X,
  Flame,
  BookOpen,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth-store';
import { tasksApi } from '@/lib/tasks-api';
import {
  aiChatApi,
  OllamaStatus,
  ChatMessageItem,
  ConversationItem,
  TaskProposal,
} from '@/lib/ai-chat-api';
import { PriorityBadge, CategoryBadge } from '@/components/ui/badge';

export default function AiAssistantPage() {
  const user = useAuthStore((s) => s.user);

  // Conversation & Message State
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [input, setInput] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // Ollama Connection State
  const [ollamaStatus, setOllamaStatus] = useState<OllamaStatus | null>(null);
  const [checkingOllama, setCheckingOllama] = useState<boolean>(false);
  const [selectedModel, setSelectedModel] = useState<string>('llama3.2:1b');
  const [showSetupModal, setShowSetupModal] = useState<boolean>(false);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  // Task creation confirmation states (mapping proposal index/key -> added boolean)
  const [confirmedTasks, setConfirmedTasks] = useState<Record<string, boolean>>({});
  const [confirmingTaskKey, setConfirmingTaskKey] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Scroll to bottom on new messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isGenerating]);

  // Check Ollama health
  const checkHealth = useCallback(async () => {
    setCheckingOllama(true);
    try {
      const status = await aiChatApi.getOllamaStatus();
      setOllamaStatus(status);
      if (status.activeModel) {
        setSelectedModel(status.activeModel);
      }
    } catch {
      // ignore
    } finally {
      setCheckingOllama(false);
    }
  }, []);

  // Load conversations list on initial mount
  const loadConversations = useCallback(async () => {
    try {
      const list = await aiChatApi.getConversations();
      setConversations(list);
      if (list.length > 0 && !activeConversationId) {
        // Load first conversation
        loadConversation(list[0].id);
      }
    } catch {
      // offline
    }
  }, [activeConversationId]);

  // Load messages for a single conversation
  const loadConversation = async (id: string) => {
    try {
      setActiveConversationId(id);
      const conv = await aiChatApi.getConversation(id);
      if (conv?.messages) {
        setMessages(conv.messages);
      }
    } catch (err) {
      console.error('Failed to load conversation:', err);
    }
  };

  useEffect(() => {
    checkHealth();
    loadConversations();
  }, [checkHealth, loadConversations]);

  // Start new conversation
  const handleNewConversation = async () => {
    try {
      const created = await aiChatApi.createConversation('New Chat');
      setConversations((prev) => [created, ...prev]);
      setActiveConversationId(created.id);
      setMessages([]);
    } catch {
      setActiveConversationId(null);
      setMessages([]);
    }
  };

  // Delete conversation
  const handleDeleteConversation = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await aiChatApi.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        setActiveConversationId(null);
        setMessages([]);
      }
    } catch {
      // ignore
    }
  };

  // Send message
  const handleSend = async (customPrompt?: string) => {
    const textToSend = customPrompt || input;
    if (!textToSend.trim() || isGenerating) return;

    const userMessageText = textToSend.trim();
    setInput('');
    setIsGenerating(true);

    // Optimistically add user message to UI
    const tempUserMsg: ChatMessageItem = {
      id: 'temp-' + Date.now(),
      conversationId: activeConversationId || 'temp',
      role: 'USER',
      content: userMessageText,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const result = await aiChatApi.sendMessage({
        conversationId: activeConversationId || undefined,
        message: userMessageText,
        model: selectedModel,
      });

      if (result) {
        // Update active conversation ID if it was newly created
        if (!activeConversationId && result.conversationId) {
          setActiveConversationId(result.conversationId);
          loadConversations();
        }

        // Replace temp message with server messages
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempUserMsg.id),
          result.userMessage,
          result.assistantMessage,
        ]);
      }
    } catch (err: any) {
      // Display user-friendly error from Ollama
      const errorMsg =
        err.message || 'Unable to communicate with local Ollama model.';
      const errorReply: ChatMessageItem = {
        id: 'err-' + Date.now(),
        conversationId: activeConversationId || 'temp',
        role: 'ASSISTANT',
        content: `⚠️ **Local AI Engine Error**\n\n${errorMsg}\n\n*Make sure Ollama is running locally on your computer with \`ollama run ${selectedModel}\`.*`,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorReply]);
    } finally {
      setIsGenerating(false);
    }
  };

  // Confirm & Save Proposed Task (Security constraint: AI never mutates without user confirmation)
  const handleConfirmTask = async (proposal: TaskProposal, proposalKey: string) => {
    setConfirmingTaskKey(proposalKey);
    try {
      await tasksApi.createTask({
        title: proposal.title,
        category: (proposal.category as any) || 'OTHER',
        priority: (proposal.priority as any) || 'MEDIUM',
        estimatedDuration: proposal.estimatedMinutes,
        date: proposal.date,
        startTime: proposal.startTime,
        notes: proposal.notes || 'Created via LifePilot AI Assistant',
        status: 'TODO',
      });
      setConfirmedTasks((prev) => ({ ...prev, [proposalKey]: true }));
    } catch (err: any) {
      alert(`Could not save task: ${err.message}`);
    } finally {
      setConfirmingTaskKey(null);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCmd(id);
    setTimeout(() => setCopiedCmd(null), 2500);
  };

  const quickPrompts = [
    {
      title: 'Plan My Day',
      desc: 'Organize schedule around high-priority items',
      prompt: 'Review my active tasks and suggest an optimal, collision-free schedule for today with breaks.',
    },
    {
      title: 'Study Schedule',
      desc: 'Structure deep focus exam timetable',
      prompt: 'Help me create a structured 3-day study schedule with 45-minute revision blocks and mock test drills.',
    },
    {
      title: 'Suggest Daily Habits',
      desc: 'Build consistent routines',
      prompt: 'Suggest 3 high-leverage daily wellness habits that will support my focus and cognitive endurance.',
    },
    {
      title: 'Prioritize Tasks',
      desc: 'Identify critical deadlines',
      prompt: 'Analyze all my pending tasks and categorize them by urgency and leverage so I know what to tackle first.',
    },
  ];

  return (
    <div className="h-[calc(100vh-6.5rem)] flex flex-col md:flex-row gap-4 max-w-7xl mx-auto overflow-hidden">
      {/* Sidebar: Conversation History & Ollama Status */}
      <div className="w-full md:w-72 lg:w-80 flex flex-col shrink-0 bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl shadow-sm overflow-hidden">
        {/* New Chat Button */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800/80">
          <button
            onClick={handleNewConversation}
            className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-md shadow-blue-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Conversation</span>
          </button>
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <span className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Conversation History
          </span>
          {conversations.length > 0 ? (
            conversations.map((conv) => {
              const isActive = activeConversationId === conv.id;
              return (
                <div
                  key={conv.id}
                  onClick={() => loadConversation(conv.id)}
                  className={`group w-full p-2.5 rounded-2xl text-xs flex items-center justify-between cursor-pointer transition-all ${
                    isActive
                      ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold border border-blue-500/20'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate pr-2">
                    <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    <span className="truncate">{conv.title || 'Conversation'}</span>
                  </div>
                  <button
                    onClick={(e) => handleDeleteConversation(e, conv.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-all"
                    title="Delete Conversation"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })
          ) : (
            <div className="py-8 text-center text-xs text-slate-400">
              No previous chats found.
            </div>
          )}
        </div>

        {/* Ollama Connection Card in Sidebar Footer */}
        <div className="p-3.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-950/40 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  ollamaStatus?.online ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                }`}
              />
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                {ollamaStatus?.online ? 'Local Ollama Online' : 'Ollama Offline'}
              </span>
            </div>
            <button
              onClick={checkHealth}
              disabled={checkingOllama}
              className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-all cursor-pointer"
              title="Refresh Ollama Connection"
            >
              <RotateCw className={`w-3.5 h-3.5 ${checkingOllama ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span className="truncate font-mono">Model: {selectedModel}</span>
            <button
              onClick={() => setShowSetupModal(true)}
              className="text-blue-500 hover:text-blue-400 font-medium underline text-[10px]"
            >
              Setup Guide
            </button>
          </div>
        </div>
      </div>

      {/* Main Chat Interface */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 rounded-3xl shadow-sm overflow-hidden">
        {/* Chat Header Bar */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/50 dark:bg-slate-950/20">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  LifePilot AI Copilot
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-[10px] font-mono font-semibold">
                  100% Free • Local
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Contextual task organizer, study schedule builder, and habit assistant
              </p>
            </div>
          </div>

          {/* Model Selector & Status Badge */}
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-mono text-slate-600 dark:text-slate-300">
              <Terminal className="w-3.5 h-3.5 text-blue-500" />
              <span>{selectedModel}</span>
            </div>

            <button
              onClick={() => setShowSetupModal(true)}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all cursor-pointer"
              title="Windows Setup Guide"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Ollama Offline Warning Banner (if offline) */}
        {!ollamaStatus?.online && (
          <div className="p-4 bg-amber-500/10 border-b border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Ollama is not running locally.</span>
                <p className="text-[11px] text-amber-700 dark:text-amber-300/80 mt-0.5">
                  To chat for free, install Ollama and run:{' '}
                  <code className="px-1.5 py-0.5 rounded bg-amber-500/20 font-mono">
                    ollama run llama3.2:1b
                  </code>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={checkHealth}
                className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold text-xs cursor-pointer transition-all"
              >
                Test Connection
              </button>
              <button
                onClick={() => setShowSetupModal(true)}
                className="px-3 py-1 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium text-xs hover:bg-slate-100 cursor-pointer transition-all"
              >
                Setup Guide
              </button>
            </div>
          </div>
        )}

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {messages.length === 0 ? (
            /* Welcome / Empty State */
            <div className="h-full flex flex-col justify-center items-center text-center max-w-xl mx-auto py-8">
              <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-xl shadow-indigo-500/25 mb-4">
                <Bot className="w-8 h-8" />
              </div>

              <h3 className="text-xl font-extrabold text-slate-900 dark:text-white">
                How can I assist your workflow today, {user?.fullName || 'Pilot'}?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 max-w-md leading-relaxed">
                I am your free, private AI assistant running locally via Ollama. I have access to your tasks, study goals, and habits to give contextual advice.
              </p>

              {/* Quick Prompts Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full mt-8">
                {quickPrompts.map((q, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleSend(q.prompt)}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-blue-50/60 dark:hover:bg-blue-500/10 border border-slate-200/80 dark:border-slate-800 text-left cursor-pointer transition-all hover:border-blue-500/40 group"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-blue-500">
                      <span>{q.title}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      {q.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Messages List */
            messages.map((msg, idx) => {
              const isUser = msg.role === 'USER';
              const proposedTasks = msg.metadata?.proposedTasks || [];

              return (
                <div
                  key={msg.id || idx}
                  className={`flex gap-3.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-md">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}

                  <div className={`max-w-2xl space-y-3 ${isUser ? 'items-end' : 'items-start'}`}>
                    {/* Message Bubble */}
                    <div
                      className={`p-4 rounded-3xl text-xs leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? 'bg-blue-600 text-white rounded-tr-none shadow-md shadow-blue-500/20'
                          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 rounded-tl-none border border-slate-200/60 dark:border-slate-700/60 shadow-xs'
                      }`}
                    >
                      {msg.content}
                    </div>

                    {/* Interactive Task Proposal Confirmation Cards */}
                    {proposedTasks.length > 0 && (
                      <div className="space-y-2 pt-1 animate-in fade-in">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block px-1">
                          Proposed Action Required
                        </span>
                        {proposedTasks.map((proposal, pIdx) => {
                          const proposalKey = `${msg.id || idx}-${pIdx}`;
                          const isConfirmed = confirmedTasks[proposalKey];
                          const isConfirming = confirmingTaskKey === proposalKey;

                          return (
                            <div
                              key={pIdx}
                              className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-amber-500/30 shadow-md space-y-2.5"
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                                    {proposal.title}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {proposal.category && (
                                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                      {proposal.category}
                                    </span>
                                  )}
                                  {proposal.priority && (
                                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-500 font-bold">
                                      {proposal.priority}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center justify-between pt-1">
                                <span className="text-[11px] text-slate-400 flex items-center gap-1 font-mono">
                                  <Clock className="w-3 h-3 text-slate-400" />
                                  <span>{proposal.estimatedMinutes || 30} mins</span>
                                </span>

                                {isConfirmed ? (
                                  <span className="text-xs font-bold text-emerald-500 flex items-center gap-1">
                                    <CheckCircle2 className="w-4 h-4" />
                                    <span>Added to Tasks</span>
                                  </span>
                                ) : (
                                  <button
                                    onClick={() => handleConfirmTask(proposal, proposalKey)}
                                    disabled={isConfirming}
                                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm shadow-emerald-600/30 transition-all cursor-pointer disabled:opacity-50"
                                  >
                                    {isConfirming ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Check className="w-3.5 h-3.5" />
                                    )}
                                    <span>Confirm & Add Task</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Timestamp */}
                    <div className="text-[10px] text-slate-400 px-2">
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                      {msg.metadata?.modelUsed && (
                        <span className="ml-2 font-mono opacity-70">
                          • {msg.metadata.modelUsed}
                        </span>
                      )}
                    </div>
                  </div>

                  {isUser && (
                    <div className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* Typing Indicator */}
          {isGenerating && (
            <div className="flex gap-3.5 items-start">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-md">
                <Bot className="w-4 h-4" />
              </div>
              <div className="p-3.5 rounded-3xl bg-slate-100 dark:bg-slate-800/80 rounded-tl-none border border-slate-200/60 dark:border-slate-700/60 flex items-center gap-2">
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce" />
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:0.2s]" />
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-bounce [animation-delay:0.4s]" />
                </div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Thinking with {selectedModel}...
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/20">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-end gap-3"
          >
            <div className="flex-1 relative">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Ask your assistant to plan tasks, schedule study blocks, or suggest habits..."
                rows={2}
                className="w-full p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none shadow-xs"
              />
            </div>

            <button
              type="submit"
              disabled={!input.trim() || isGenerating}
              className="h-12 w-12 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center justify-center transition-all shadow-md shadow-blue-500/20 shrink-0 cursor-pointer"
            >
              {isGenerating ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Send className="w-5 h-5 ml-0.5" />
              )}
            </button>
          </form>

          <div className="flex items-center justify-between text-[10px] text-slate-400 mt-2 px-1">
            <span>Free & Open Source • Runs locally on your machine • Press Enter to send</span>
            <button
              onClick={() => setShowSetupModal(true)}
              className="hover:text-blue-500 transition-colors"
            >
              Configure Model
            </button>
          </div>
        </div>
      </div>

      {/* Windows Ollama Setup Guide Modal */}
      {showSetupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                  <Terminal className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Local Ollama AI Setup Guide (Windows)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    100% Free • No Paid API Keys • Complete Privacy
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowSetupModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-5 text-xs max-h-[75vh] overflow-y-auto">
              {/* Step 1 */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">
                    1
                  </span>
                  <span>Download & Install Ollama on Windows</span>
                </div>
                <p className="text-slate-500 dark:text-slate-400 pl-7 leading-relaxed">
                  Download the official installer for Windows. Run the setup and follow the prompts.
                </p>
                <div className="pl-7">
                  <a
                    href="https://ollama.com/download/windows"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                  >
                    <span>Download Ollama for Windows</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* Step 2 */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">
                    2
                  </span>
                  <span>Download Lightweight Open-Source Model</span>
                </div>
                <p className="text-slate-500 dark:text-slate-400 pl-7 leading-relaxed">
                  Open <strong>PowerShell</strong> or <strong>Command Prompt</strong> and run this command:
                </p>
                <div className="pl-7">
                  <div className="p-3 rounded-2xl bg-slate-950 text-slate-100 font-mono flex items-center justify-between text-xs border border-slate-800">
                    <span>ollama run llama3.2:1b</span>
                    <button
                      onClick={() => copyToClipboard('ollama run llama3.2:1b', 'c1')}
                      className="p-1 rounded text-slate-400 hover:text-white"
                      title="Copy"
                    >
                      {copiedCmd === 'c1' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Meta&apos;s Llama 3.2 1B is ~1.3 GB, super lightweight, extremely fast, and free.
                  </span>
                </div>
              </div>

              {/* Step 3: Model Configuration */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">
                    3
                  </span>
                  <span>Select Active Model</span>
                </div>
                <p className="text-slate-500 dark:text-slate-400 pl-7 leading-relaxed">
                  You can use any open model supported by Ollama. Choose or type your installed model:
                </p>
                <div className="pl-7 flex gap-2">
                  <input
                    type="text"
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    placeholder="e.g. llama3.2:1b, llama3.2:3b, qwen2.5:1.5b"
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border-none font-mono text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    onClick={() => {
                      checkHealth();
                      setShowSetupModal(false);
                    }}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold cursor-pointer"
                  >
                    Save & Test
                  </button>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                Ollama runs on port 11434 by default.
              </span>
              <button
                onClick={() => {
                  checkHealth();
                  setShowSetupModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold cursor-pointer hover:bg-slate-300 dark:hover:bg-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
