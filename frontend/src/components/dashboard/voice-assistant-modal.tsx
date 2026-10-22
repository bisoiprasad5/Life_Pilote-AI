'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Modal } from '@/components/ui/modal';
import { voiceApi, VoiceCommandResult } from '@/lib/voice-api';
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
  AlertTriangle,
  CheckCircle,
  Clock,
  Sparkles,
  Trash2,
  Calendar,
  Keyboard,
  RotateCcw,
  Bot,
  User,
  Info,
} from 'lucide-react';

interface VoiceAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onActionSuccess?: () => void;
}

interface MessageItem {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  result?: VoiceCommandResult;
}

export function VoiceAssistantModal({
  isOpen,
  onClose,
  onActionSuccess,
}: VoiceAssistantModalProps) {
  // Speech recognition & fallback state
  const [speechSupported, setSpeechSupported] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [isFallbackMode, setIsFallbackMode] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  // Input & pipeline state
  const [transcript, setTranscript] = useState('');
  const [typedInput, setTypedInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  // Confirmation state
  const [pendingConfirmation, setPendingConfirmation] = useState<VoiceCommandResult | null>(null);

  // Message chat history inside modal
  const [messages, setMessages] = useState<MessageItem[]>([]);

  // Recognition ref
  const recognitionRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Check speech recognition support on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

      if (!SpeechRecognition) {
        setSpeechSupported(false);
        setIsFallbackMode(true);
      }
    }
  }, []);

  // Scroll to bottom of chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isListening, isProcessing]);

  // Stop listening and speech synthesis when modal closes
  useEffect(() => {
    if (!isOpen) {
      stopListening();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setIsSpeaking(false);
    } else {
      // Add initial greeting if first time open
      if (messages.length === 0) {
        setMessages([
          {
            id: 'init',
            sender: 'assistant',
            text: 'Hello! I am your LifePilot Voice Assistant. Try saying "What\'s my next task?" or "Remind me to study at 7 PM."',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    }
  }, [isOpen]);

  // Text to speech helper
  const speakResponse = useCallback(
    (text: string) => {
      if (isMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
      }
    },
    [isMuted],
  );

  // Start listening via Web Speech API
  const startListening = () => {
    setMicError(null);
    if (typeof window === 'undefined') return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechSupported(false);
      setIsFallbackMode(true);
      setMicError('Speech recognition is not supported in this browser.');
      return;
    }

    try {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }

      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      recognition.onstart = () => {
        setIsListening(true);
        setTranscript('');
      };

      recognition.onresult = (event: any) => {
        let interim = '';
        let final = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        const currentTranscript = final || interim;
        setTranscript(currentTranscript);

        if (final) {
          handleExecuteCommand(final);
        }
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setMicError('Microphone permission denied. Switching to text fallback.');
          setIsFallbackMode(true);
        } else if (event.error !== 'no-speech') {
          setMicError(`Voice error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      setIsListening(false);
      setMicError(err.message || 'Failed to start microphone');
      setIsFallbackMode(true);
    }
  };

  // Stop listening
  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setIsListening(false);
  };

  // Process command through pipeline
  const handleExecuteCommand = async (commandText: string) => {
    const text = commandText.trim();
    if (!text) return;

    stopListening();
    setTranscript('');
    setTypedInput('');
    setIsProcessing(true);
    setMicError(null);

    // Add user message to UI
    const userMsgId = 'msg-' + Date.now();
    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        sender: 'user',
        text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);

    try {
      const result = await voiceApi.processCommand(text);

      // Check if action requires confirmation
      if (result.requiresConfirmation) {
        setPendingConfirmation(result);
      } else {
        setPendingConfirmation(null);
        if (onActionSuccess) {
          onActionSuccess();
        }
      }

      // Add assistant response to UI
      setMessages((prev) => [
        ...prev,
        {
          id: 'res-' + Date.now(),
          sender: 'assistant',
          text: result.spokenResponse,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          result,
        },
      ]);

      // Speak aloud
      speakResponse(result.spokenResponse);
    } catch (err: any) {
      const errorMsg =
        err?.response?.data?.message || err.message || 'Failed to process voice command';

      setMessages((prev) => [
        ...prev,
        {
          id: 'err-' + Date.now(),
          sender: 'assistant',
          text: `Error: ${errorMsg}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      speakResponse('Sorry, an error occurred while processing your request.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle confirmation action
  const handleConfirmAction = async (confirmed: boolean) => {
    if (!pendingConfirmation) return;

    setIsProcessing(true);
    try {
      const result = await voiceApi.confirmAction(
        confirmed,
        pendingConfirmation.actionPayload,
        pendingConfirmation.intent,
      );

      setPendingConfirmation(null);

      setMessages((prev) => [
        ...prev,
        {
          id: 'conf-' + Date.now(),
          sender: 'assistant',
          text: result.spokenResponse,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          result,
        },
      ]);

      speakResponse(result.spokenResponse);

      if (confirmed && onActionSuccess) {
        onActionSuccess();
      }
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.message || err.message || 'Failed to confirm action';
      setMessages((prev) => [
        ...prev,
        {
          id: 'conf-err-' + Date.now(),
          sender: 'assistant',
          text: `Confirmation failed: ${errMsg}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  const sampleCommands = [
    'Remind me to study at 7 PM.',
    "What's my next task?",
    'Create a task for tomorrow.',
    'Move my Java task to 9 PM.',
    'Delete my Java task',
    'Delete my meeting note',
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Voice Assistant"
      description="Speak or type commands to manage tasks, reminders, and your daily schedule."
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Top Controls: Voice/Type toggle + Mute toggle */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (isListening) stopListening();
                setIsFallbackMode(!isFallbackMode);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                isFallbackMode
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              {isFallbackMode ? 'Typing Mode Active' : 'Type Instead'}
            </button>

            {!speechSupported && (
              <span className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200/50 dark:border-amber-900/50">
                <Info className="w-3 h-3" /> Speech API unavailable (Fallback active)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsMuted(!isMuted)}
              title={isMuted ? 'Unmute voice' : 'Mute voice'}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />}
            </button>
          </div>
        </div>

        {/* Error notification */}
        {micError && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{micError}</span>
          </div>
        )}

        {/* Chat / Transcript Stream */}
        <div className="h-[280px] overflow-y-auto rounded-2xl bg-slate-50 dark:bg-slate-950/60 p-4 border border-slate-200/60 dark:border-slate-800/80 space-y-3">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${
                msg.sender === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              {msg.sender === 'assistant' && (
                <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-indigo-600 to-violet-500 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-sm ${
                  msg.sender === 'user'
                    ? 'bg-indigo-600 text-white rounded-tr-none'
                    : 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-none'
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.text}</p>
                <div
                  className={`text-[10px] mt-1 ${
                    msg.sender === 'user' ? 'text-indigo-200 text-right' : 'text-slate-400'
                  }`}
                >
                  {msg.timestamp}
                </div>
              </div>

              {msg.sender === 'user' && (
                <div className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {/* Live listening preview */}
          {isListening && (
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 text-xs italic bg-indigo-50/50 dark:bg-indigo-950/30 p-2.5 rounded-xl border border-indigo-100 dark:border-indigo-900/40 animate-pulse">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
              <span>{transcript ? `"${transcript}"` : 'Listening for your voice command...'}</span>
            </div>
          )}

          {/* Processing spinner */}
          {isProcessing && (
            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-xs py-1">
              <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
              <span>Processing action...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Sensitive Action Confirmation Card */}
        {pendingConfirmation && (
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-400 dark:border-amber-600 shadow-md space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-200">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-amber-900 dark:text-amber-300">
                  Confirmation Required
                </h4>
                <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-0.5 leading-relaxed">
                  {pendingConfirmation.confirmationPrompt}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-amber-200 dark:border-amber-900/60">
              <button
                disabled={isProcessing}
                onClick={() => handleConfirmAction(false)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                disabled={isProcessing}
                onClick={() => handleConfirmAction(true)}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                Yes, Confirm Action
              </button>
            </div>
          </div>
        )}

        {/* Voice Microphone Centerpiece OR Text Input */}
        <div className="pt-2">
          {!isFallbackMode && speechSupported ? (
            <div className="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-100/70 dark:bg-slate-950/50 border border-slate-200/60 dark:border-slate-800/60">
              {/* Glowing animated microphone button */}
              <div className="relative">
                {isListening && (
                  <div className="absolute inset-0 rounded-full bg-indigo-500 animate-ping opacity-30" />
                )}
                <button
                  onClick={isListening ? stopListening : startListening}
                  disabled={isProcessing}
                  className={`relative w-16 h-16 rounded-full flex items-center justify-center text-white shadow-lg transition-all duration-300 cursor-pointer ${
                    isListening
                      ? 'bg-gradient-to-tr from-red-600 to-rose-500 shadow-red-500/40 scale-105'
                      : 'bg-gradient-to-tr from-indigo-600 via-violet-600 to-purple-600 hover:scale-105 shadow-indigo-500/30'
                  }`}
                >
                  {isListening ? (
                    <Mic className="w-7 h-7 animate-pulse" />
                  ) : (
                    <Mic className="w-7 h-7" />
                  )}
                </button>
              </div>

              <span className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-2">
                {isListening ? 'Listening... Click to stop' : 'Click to Speak'}
              </span>
            </div>
          ) : (
            /* Fallback Text Input Form */
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleExecuteCommand(typedInput);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                placeholder="Type a voice command (e.g. 'What is my next task?')..."
                className="flex-1 px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={!typedInput.trim() || isProcessing}
                className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          )}
        </div>

        {/* Quick Suggestion Chips */}
        <div>
          <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-1.5">
            Quick Command Examples:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {sampleCommands.map((cmd) => (
              <button
                key={cmd}
                onClick={() => handleExecuteCommand(cmd)}
                disabled={isProcessing}
                className="text-[11px] px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 dark:bg-slate-800/80 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300 text-slate-600 dark:text-slate-300 border border-slate-200/50 dark:border-slate-700/50 transition-colors cursor-pointer"
              >
                "{cmd}"
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
