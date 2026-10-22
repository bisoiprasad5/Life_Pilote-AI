'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  StickyNote,
  Plus,
  Pin,
  Search,
  Sparkles,
  Tag as TagIcon,
  Trash2,
  Edit3,
  CheckCircle2,
  Clock,
  Link2,
  X,
  RotateCcw,
  Check,
  Copy,
  Brain,
  ListTodo,
  FileText,
  Bookmark,
} from 'lucide-react';
import {
  notesApi,
  NoteEntity,
  NoteSummaryResponse,
} from '@/lib/notes-api';
import { tasksApi, Task } from '@/lib/tasks-api';

export default function NotesPage() {
  const [notes, setNotes] = useState<NoteEntity[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [tags, setTags] = useState<{ tag: string; count: number }[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [showPinnedOnly, setShowPinnedOnly] = useState<boolean>(false);

  // Modals state
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(false);
  const [editingNote, setEditingNote] = useState<NoteEntity | null>(null);

  // Form fields
  const [formTitle, setFormTitle] = useState<string>('');
  const [formContent, setFormContent] = useState<string>('');
  const [formTags, setFormTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState<string>('');
  const [formIsPinned, setFormIsPinned] = useState<boolean>(false);
  const [formTaskId, setFormTaskId] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  // AI Summary Modal state
  const [isSummaryOpen, setIsSummaryOpen] = useState<boolean>(false);
  const [summaryData, setSummaryData] = useState<NoteSummaryResponse | null>(null);
  const [summarizingNoteId, setSummarizingNoteId] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // Load Notes, Tags & User Tasks
  const loadNotes = useCallback(async () => {
    setLoading(true);
    try {
      const [notesRes, tagsRes, tasksRes] = await Promise.all([
        notesApi.getNotes({
          search: searchQuery || undefined,
          tag: selectedTag || undefined,
          isPinned: showPinnedOnly ? true : undefined,
        }),
        notesApi.getTags(),
        tasksApi.getTasks({ limit: 100 }),
      ]);
      setNotes(notesRes.data || []);
      setTags(tagsRes || []);
      setTasks(tasksRes.data || []);
    } catch (err) {
      console.error('Failed to load notes data:', err);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedTag, showPinnedOnly]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  // Open Create Modal
  const handleOpenCreate = () => {
    setEditingNote(null);
    setFormTitle('');
    setFormContent('');
    setFormTags([]);
    setTagInput('');
    setFormIsPinned(false);
    setFormTaskId('');
    setIsEditorOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (note: NoteEntity) => {
    setEditingNote(note);
    setFormTitle(note.title);
    setFormContent(note.content);
    setFormTags([...note.tags]);
    setTagInput('');
    setFormIsPinned(note.isPinned);
    setFormTaskId(note.taskId || '');
    setIsEditorOpen(true);
  };

  // Add tag chip in editor
  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement> | React.MouseEvent) => {
    if ('key' in e && e.key !== 'Enter' && e.key !== ',') return;
    e.preventDefault();
    const clean = tagInput.trim().toLowerCase().replace(/^#/, '');
    if (clean && !formTags.includes(clean)) {
      setFormTags([...formTags, clean]);
      setTagInput('');
    }
  };

  // Remove tag chip
  const handleRemoveTag = (tagToRemove: string) => {
    setFormTags(formTags.filter((t) => t !== tagToRemove));
  };

  // Save Note (Create or Update)
  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formContent.trim()) return;

    setSaving(true);
    try {
      if (editingNote) {
        await notesApi.updateNote(editingNote.id, {
          title: formTitle.trim(),
          content: formContent.trim(),
          tags: formTags,
          isPinned: formIsPinned,
          taskId: formTaskId || undefined,
        });
      } else {
        await notesApi.createNote({
          title: formTitle.trim(),
          content: formContent.trim(),
          tags: formTags,
          isPinned: formIsPinned,
          taskId: formTaskId || undefined,
        });
      }
      setIsEditorOpen(false);
      await loadNotes();
    } catch (err) {
      console.error('Failed to save note:', err);
    } finally {
      setSaving(false);
    }
  };

  // Delete Note
  const handleDeleteNote = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this note?')) return;
    try {
      await notesApi.deleteNote(id);
      await loadNotes();
    } catch (err) {
      console.error('Failed to delete note:', err);
    }
  };

  // Toggle Pin
  const handleTogglePin = async (note: NoteEntity) => {
    try {
      await notesApi.togglePin(note.id, !note.isPinned);
      await loadNotes();
    } catch (err) {
      console.error('Failed to toggle pin:', err);
    }
  };

  // AI Summarize Note
  const handleSummarize = async (note: NoteEntity) => {
    setSummarizingNoteId(note.id);
    try {
      const summary = await notesApi.summarizeNote({ noteId: note.id });
      setSummaryData(summary);
      setIsSummaryOpen(true);
    } catch (err) {
      console.error('Failed to summarize note:', err);
      // Fallback local summary preview
      setSummaryData({
        summary: note.content.slice(0, 150) + '...',
        keyPoints: [note.title, `Word count: ${note.content.split(/\s+/).length} words`],
        actionItems: ['Review and integrate takeaways into upcoming tasks'],
        suggestedTags: note.tags.length > 0 ? note.tags : ['notes', 'general'],
        wordCount: note.content.split(/\s+/).length,
        readingTimeMinutes: Math.max(1, Math.round(note.content.split(/\s+/).length / 200)),
        originalTitle: note.title,
        noteId: note.id,
      });
      setIsSummaryOpen(true);
    } finally {
      setSummarizingNoteId(null);
    }
  };

  // Copy AI summary to clipboard
  const handleCopySummary = () => {
    if (!summaryData) return;
    const text = `Title: ${summaryData.originalTitle || 'Note Summary'}
Summary: ${summaryData.summary}

Key Points:
${summaryData.keyPoints.map((k) => `• ${k}`).join('\n')}

Action Items:
${summaryData.actionItems.map((a) => `[ ] ${a}`).join('\n')}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Categorize notes into pinned vs others
  const pinnedNotes = notes.filter((n) => n.isPinned);
  const otherNotes = notes.filter((n) => !n.isPinned);

  const renderNoteCard = (note: NoteEntity) => {
    const isSummarizing = summarizingNoteId === note.id;
    const attachedTask = tasks.find((t) => t.id === note.taskId);

    return (
      <div
        key={note.id}
        className={`p-5 rounded-3xl bg-white dark:bg-slate-900/60 border transition-all duration-200 flex flex-col justify-between group shadow-sm hover:shadow-md ${
          note.isPinned
            ? 'border-amber-500/30 dark:border-amber-500/20 shadow-amber-500/5'
            : 'border-slate-200 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700'
        }`}
      >
        <div className="space-y-3">
          {/* Header: Title & Pin Toggle */}
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
              {note.title}
            </h3>
            <button
              onClick={() => handleTogglePin(note)}
              title={note.isPinned ? 'Unpin note' : 'Pin note'}
              className={`p-1.5 rounded-xl transition-all cursor-pointer shrink-0 ${
                note.isPinned
                  ? 'bg-amber-500/10 text-amber-500 fill-amber-500 hover:bg-amber-500/20'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Pin className={`w-3.5 h-3.5 ${note.isPinned ? 'fill-amber-500' : ''}`} />
            </button>
          </div>

          {/* Attached Task Badge */}
          {(note.taskId || note.task) && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-500/10 border border-blue-500/15 text-blue-600 dark:text-blue-400 text-[11px] font-medium max-w-full truncate">
              <Link2 className="w-3 h-3 shrink-0" />
              <span className="truncate">
                Task: {note.task?.title || attachedTask?.title || 'Attached Task'}
              </span>
            </div>
          )}

          {/* Note Content Preview */}
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-4 whitespace-pre-line">
            {note.content}
          </p>

          {/* Tags */}
          {note.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {note.tags.map((t) => (
                <span
                  key={t}
                  onClick={() => setSelectedTag(t)}
                  className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-500 dark:text-slate-400 hover:text-blue-500 cursor-pointer transition-colors"
                >
                  #{t}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Card Footer: Metadata & Actions */}
        <div className="pt-4 mt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
          <span className="font-mono">
            {new Date(note.updatedAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            })}
          </span>

          <div className="flex items-center gap-1">
            {/* AI Summarize Button */}
            <button
              onClick={() => handleSummarize(note)}
              disabled={isSummarizing}
              title="Summarize with AI"
              className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold transition-all cursor-pointer disabled:opacity-50"
            >
              <Sparkles className={`w-3 h-3 ${isSummarizing ? 'animate-spin' : ''}`} />
              <span>{isSummarizing ? 'Thinking...' : 'AI Summary'}</span>
            </button>

            {/* Edit Button */}
            <button
              onClick={() => handleOpenEdit(note)}
              title="Edit note"
              className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>

            {/* Delete Button */}
            <button
              onClick={() => handleDeleteNote(note.id)}
              title="Delete note"
              className="p-1.5 rounded-xl hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 transition-all cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
              <StickyNote className="w-4 h-4" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Notes & Knowledge Studio
            </h1>
            <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-500 dark:text-slate-400">
              {notes.length} {notes.length === 1 ? 'Note' : 'Notes'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Capture thoughts, organize by tags, attach to tasks, and generate instant AI summaries
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={loadNotes}
            disabled={loading}
            title="Refresh notes"
            className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-500' : ''}`} />
          </button>

          <button
            onClick={handleOpenCreate}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Note</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="p-4 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800/80 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search notes by keyword, title, or tags..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-9 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border-none text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Pinned filter toggle button */}
          <button
            onClick={() => setShowPinnedOnly(!showPinnedOnly)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold transition-all cursor-pointer ${
              showPinnedOnly
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
            <span>Pinned Only</span>
          </button>
        </div>

        {/* Tags Row */}
        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1 mr-1">
              <TagIcon className="w-3 h-3" />
              Tags:
            </span>
            <button
              onClick={() => setSelectedTag(null)}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-all cursor-pointer ${
                selectedTag === null
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All
            </button>
            {tags.map((t) => (
              <button
                key={t.tag}
                onClick={() => setSelectedTag(selectedTag === t.tag ? null : t.tag)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-medium transition-all cursor-pointer ${
                  selectedTag === t.tag
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                #{t.tag} <span className="opacity-60 text-[10px]">({t.count})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Empty State */}
      {!loading && notes.length === 0 && (
        <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-800 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 mx-auto flex items-center justify-center">
            <StickyNote className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {searchQuery || selectedTag ? 'No matching notes found' : 'No notes created yet'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            {searchQuery || selectedTag
              ? 'Try adjusting your search query or clear the active tag filters.'
              : 'Capture research notes, architectural specs, and meeting minutes with instant AI summarization.'}
          </p>
          <button
            onClick={handleOpenCreate}
            className="px-4 py-2 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
          >
            Create Your First Note
          </button>
        </div>
      )}

      {/* 1. Pinned Notes Section */}
      {pinnedNotes.length > 0 && !showPinnedOnly && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Pin className="w-4 h-4 text-amber-500 fill-amber-500" />
            <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Pinned Notes
            </h2>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 font-mono">
              {pinnedNotes.length}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pinnedNotes.map((note) => renderNoteCard(note))}
          </div>
        </div>
      )}

      {/* 2. All / Other Notes Section */}
      {otherNotes.length > 0 && (
        <div className="space-y-3">
          {pinnedNotes.length > 0 && !showPinnedOnly && (
            <div className="flex items-center gap-2 pt-2">
              <FileText className="w-4 h-4 text-slate-400" />
              <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                All Notes
              </h2>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {otherNotes.map((note) => renderNoteCard(note))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* NOTE EDITOR MODAL (CREATE / EDIT) */}
      {/* ========================================================================= */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-5 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center">
                  <StickyNote className="w-4 h-4" />
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingNote ? 'Edit Note' : 'Create New Note'}
                </h2>
              </div>
              <button
                onClick={() => setIsEditorOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNote} className="space-y-4">
              {/* Note Title */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Distributed System Architecture RFC"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border-none text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 font-semibold"
                />
              </div>

              {/* Note Content */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Content (Markdown & plain text supported)
                </label>
                <textarea
                  required
                  rows={8}
                  placeholder="Capture ideas, architecture guidelines, meeting takeaways, and key insights..."
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  className="w-full p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border-none text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 leading-relaxed font-sans"
                />
              </div>

              {/* Tags Input */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tags (Press Enter or Comma to add)
                </label>
                <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-2xl bg-slate-100 dark:bg-slate-800 min-h-[42px]">
                  {formTags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[11px] font-mono"
                    >
                      #{t}
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(t)}
                        className="hover:text-rose-500 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    placeholder={formTags.length === 0 ? 'Type tag and press Enter...' : ''}
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={handleAddTag}
                    className="flex-1 min-w-[120px] bg-transparent border-none text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Attach to Task & Pin Checkbox Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {/* Task Picker */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Attach to Task (Optional)
                  </label>
                  <select
                    value={formTaskId}
                    onChange={(e) => setFormTaskId(e.target.value)}
                    className="w-full px-3 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 border-none text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="">None (Independent Note)</option>
                    {tasks.map((task) => (
                      <option key={task.id} value={task.id}>
                        {task.title} ({task.category})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Pin Checkbox */}
                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="pinCheckbox"
                    checked={formIsPinned}
                    onChange={(e) => setFormIsPinned(e.target.checked)}
                    className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 bg-slate-100 dark:bg-slate-800 cursor-pointer"
                  />
                  <label
                    htmlFor="pinCheckbox"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer flex items-center gap-1.5"
                  >
                    <Pin className="w-3.5 h-3.5 text-amber-500" />
                    <span>Pin note to top</span>
                  </label>
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="px-4 py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-500/20 cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingNote ? 'Save Changes' : 'Create Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* AI SUMMARY DRAWER / MODAL */}
      {/* ========================================================================= */}
      {isSummaryOpen && summaryData && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl border border-indigo-500/30 shadow-2xl p-6 space-y-5 animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                  <Brain className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    AI Note Summarization
                  </h2>
                  <p className="text-[11px] text-slate-400 font-mono">
                    {summaryData.originalTitle || 'Executive Overview'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsSummaryOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Metrics Strip */}
            <div className="flex items-center gap-3 text-[11px] font-mono text-slate-500 dark:text-slate-400 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
              <span>Word Count: <strong>{summaryData.wordCount}</strong></span>
              <span>•</span>
              <span>Reading Time: <strong>{summaryData.readingTimeMinutes} min</strong></span>
            </div>

            {/* Executive Summary */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                Executive Summary
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed p-3.5 rounded-2xl bg-indigo-500/5 border border-indigo-500/15">
                {summaryData.summary}
              </p>
            </div>

            {/* Key Points */}
            {summaryData.keyPoints.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Key Points
                </span>
                <div className="space-y-1">
                  {summaryData.keyPoints.map((point, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{point}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action Items */}
            {summaryData.actionItems.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1">
                  <ListTodo className="w-3.5 h-3.5 text-amber-500" />
                  Action Items & Takeaways
                </span>
                <div className="space-y-1">
                  {summaryData.actionItems.map((act, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300"
                    >
                      <span className="w-3.5 h-3.5 rounded bg-amber-500/20 text-amber-500 flex items-center justify-center text-[10px] shrink-0 font-bold mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{act}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Suggested Smart Tags */}
            {summaryData.suggestedTags.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Suggested Smart Tags
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {summaryData.suggestedTags.map((t) => (
                    <span
                      key={t}
                      className="px-2.5 py-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-300"
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={handleCopySummary}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Summary</span>
                  </>
                )}
              </button>

              <button
                onClick={() => setIsSummaryOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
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
