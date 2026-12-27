'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  searchApi,
  SearchResultItem,
  GlobalSearchResponse,
  SearchResultType,
} from '@/lib/search-api';
import {
  Search,
  X,
  CheckSquare,
  StickyNote,
  Target,
  Flame,
  BookOpen,
  Utensils,
  Calendar as CalendarIcon,
  SearchX,
  CornerDownLeft,
  ArrowRight,
  Clock,
  Sparkles,
  Command,
  ChevronRight,
  Filter,
} from 'lucide-react';

interface GlobalSearchDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

type CategoryTab = 'all' | 'tasks' | 'notes' | 'goals' | 'habits' | 'study' | 'meals' | 'calendar';

export function GlobalSearchDialog({ isOpen, onClose }: GlobalSearchDialogProps) {
  const router = useRouter();

  // State
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryTab>('all');
  const [isLoading, setIsLoading] = useState(false);
  const [results, setResults] = useState<GlobalSearchResponse | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Debounce query input by 250ms
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 250);

    return () => clearTimeout(handler);
  }, [query]);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      setSelectedIndex(0);
    } else {
      setQuery('');
      setDebouncedQuery('');
      setResults(null);
      setSearchError(null);
      setActiveCategory('all');
    }
  }, [isOpen]);

  // Global Ctrl+K / Cmd+K and ESC listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          // Open handled by parent, but if inside, toggle
        }
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Fetch search results when debounced query or category changes
  useEffect(() => {
    if (!debouncedQuery) {
      setResults(null);
      setSearchError(null);
      setIsLoading(false);
      setSelectedIndex(0);
      return;
    }

    let isCurrent = true;
    setIsLoading(true);
    setSearchError(null);

    searchApi
      .search(debouncedQuery, {
        category: activeCategory,
        limit: 12,
      })
      .then((data) => {
        if (isCurrent) {
          setResults(data);
          setIsLoading(false);
          setSelectedIndex(0);
        }
      })
      .catch((err: unknown) => {
        if (isCurrent) {
          setResults(null);
          setSearchError(
            err instanceof Error ? err.message : 'Unable to complete search. Please try again.',
          );
          setIsLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [debouncedQuery, activeCategory]);

  // Flattened visible items list for keyboard navigation
  const flatItems: SearchResultItem[] = useMemo(() => {
    if (!results) return [];

    if (activeCategory === 'tasks') return results.categories.tasks;
    if (activeCategory === 'notes') return results.categories.notes;
    if (activeCategory === 'goals') return results.categories.goals;
    if (activeCategory === 'habits') return results.categories.habits;
    if (activeCategory === 'study') return results.categories.study;
    if (activeCategory === 'meals') return results.categories.meals;
    if (activeCategory === 'calendar') return results.categories.calendar;

    // 'all': combine all categories in sequence
    return [
      ...results.categories.tasks,
      ...results.categories.notes,
      ...results.categories.goals,
      ...results.categories.habits,
      ...results.categories.study,
      ...results.categories.meals,
      ...results.categories.calendar,
    ];
  }, [results, activeCategory]);

  // Handle keyboard navigation: ArrowUp, ArrowDown, Enter
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (flatItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (flatItems[selectedIndex]) {
        handleNavigate(flatItems[selectedIndex]);
      }
    }
  };

  // Navigate to item target URL
  const handleNavigate = (item: SearchResultItem) => {
    onClose();
    if (item.url) {
      router.push(item.url);
    }
  };

  // Helper for category badge icons
  const getCategoryIcon = (type: SearchResultType) => {
    switch (type) {
      case 'TASK':
        return <CheckSquare className="w-4 h-4 text-blue-500" />;
      case 'NOTE':
        return <StickyNote className="w-4 h-4 text-amber-500" />;
      case 'GOAL':
        return <Target className="w-4 h-4 text-emerald-500" />;
      case 'HABIT':
        return <Flame className="w-4 h-4 text-orange-500" />;
      case 'STUDY':
        return <BookOpen className="w-4 h-4 text-indigo-500" />;
      case 'MEAL':
        return <Utensils className="w-4 h-4 text-teal-500" />;
      case 'CALENDAR':
        return <CalendarIcon className="w-4 h-4 text-rose-500" />;
      default:
        return <Sparkles className="w-4 h-4 text-purple-500" />;
    }
  };

  const getCategoryColor = (type: SearchResultType) => {
    switch (type) {
      case 'TASK':
        return 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'NOTE':
        return 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'GOAL':
        return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'HABIT':
        return 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 border-orange-200 dark:border-orange-800';
      case 'STUDY':
        return 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
      case 'MEAL':
        return 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800';
      case 'CALENDAR':
        return 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      default:
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  const sampleSuggestions = [
    'Java DSA practice',
    'Final Exam Project',
    'Client meeting note',
    'Daily reading habit',
    'Healthy breakfast meal',
    'Mentorship calendar call',
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-20 p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      {/* Main Search Palette */}
      <div className="relative w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden z-10 text-slate-900 dark:text-slate-100 flex flex-col max-h-[82vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Top Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-slate-200/80 dark:border-slate-800/80 gap-3">
          <Search
            className={`w-5 h-5 shrink-0 ${
              isLoading
                ? 'text-indigo-600 dark:text-indigo-400 animate-pulse'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search tasks, notes, goals, habits, study topics, meals, calendar..."
            className="flex-1 bg-transparent text-sm sm:text-base outline-none text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 font-medium"
          />

          {query && (
            <button
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
            <span>ESC</span>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-slate-100 dark:border-slate-800/60 overflow-x-auto no-scrollbar bg-slate-50/50 dark:bg-slate-950/30">
          {(
            [
              { id: 'all', label: 'All', count: results?.totalCount },
              { id: 'tasks', label: 'Tasks', count: results?.countsByCategory?.tasks },
              { id: 'notes', label: 'Notes', count: results?.countsByCategory?.notes },
              { id: 'goals', label: 'Goals', count: results?.countsByCategory?.goals },
              { id: 'habits', label: 'Habits', count: results?.countsByCategory?.habits },
              { id: 'study', label: 'Study', count: results?.countsByCategory?.study },
              { id: 'meals', label: 'Meals', count: results?.countsByCategory?.meals },
              { id: 'calendar', label: 'Calendar', count: results?.countsByCategory?.calendar },
            ] as const
          ).map((tab) => {
            const isTabActive = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveCategory(tab.id)}
                className={`px-2.5 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  isTabActive
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      isTabActive
                        ? 'bg-white/25 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Content Area: Empty State, Loading, Results, or No Results */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-3 space-y-2">
          {/* 1. Empty State (No query entered) */}
          {!debouncedQuery && (
            <div className="py-8 px-4 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto shadow-sm">
                <Search className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  Global LifePilot Search
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                  Fast search across tasks, notes, goals, daily habits, study plans, meals, and your calendar events.
                </p>
              </div>

              {/* Suggestions */}
              <div className="pt-2">
                <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-2">
                  Try searching for:
                </span>
                <div className="flex flex-wrap justify-center gap-1.5 max-w-md mx-auto">
                  {sampleSuggestions.map((item) => (
                    <button
                      key={item}
                      onClick={() => {
                        setQuery(item);
                        inputRef.current?.focus();
                      }}
                      className="text-xs px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300 border border-slate-200/50 dark:border-slate-700/50 transition-colors cursor-pointer"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. Loading State */}
          {isLoading && (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
              <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p>Searching across your personal records...</p>
            </div>
          )}

          {/* 3. Error State */}
          {!isLoading && searchError && (
            <div className="py-10 px-4 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto shadow-sm">
                <SearchX className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Search unavailable
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                {searchError}
              </p>
            </div>
          )}

          {/* 4. No Results State */}
          {!isLoading && !searchError && debouncedQuery && flatItems.length === 0 && (
            <div className="py-10 px-4 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto shadow-sm">
                <SearchX className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  No results found for "{debouncedQuery}"
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto leading-relaxed">
                  No matching items found in your account. Check for spelling errors, try broader keywords, or select "All" categories.
                </p>
              </div>
            </div>
          )}

          {/* 4. Results List with Keyboard Navigation */}
          {!isLoading && flatItems.length > 0 && (
            <div className="space-y-1">
              {flatItems.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <div
                    key={`${item.type}-${item.id}`}
                    onClick={() => handleNavigate(item)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`flex items-start justify-between p-3 rounded-2xl transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-blue-50/80 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700/60 shadow-sm'
                        : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      {/* Icon */}
                      <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 shrink-0 mt-0.5">
                        {getCategoryIcon(item.type)}
                      </div>

                      {/* Content */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h5 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {item.title}
                          </h5>
                          {item.badge && (
                            <span
                              className={`px-1.5 py-0.2 rounded-md text-[9px] font-mono font-bold uppercase tracking-wider border shrink-0 ${getCategoryColor(
                                item.type,
                              )}`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>

                        {item.subtitle && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate font-medium">
                            {item.subtitle}
                          </p>
                        )}

                        {item.snippet && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300/80 mt-1 line-clamp-1 leading-snug">
                            {item.snippet}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right action indicator */}
                    <div className="flex items-center gap-2 shrink-0 ml-3 self-center">
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 hidden sm:inline">
                        {item.categoryName}
                      </span>
                      {isSelected ? (
                        <div className="flex items-center gap-1 px-1.5 py-1 rounded-md bg-blue-600 text-white text-[10px] font-bold shadow-xs">
                          <span>Open</span>
                          <CornerDownLeft className="w-3 h-3" />
                        </div>
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer with Performance and Keyboard Hints */}
        <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[9px]">
                ↑
              </kbd>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[9px]">
                ↓
              </kbd>
              <span>Navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[9px]">
                ↵
              </kbd>
              <span>Select</span>
            </span>
          </div>

          <div>
            {results && results.totalCount > 0 ? (
              <span>
                Found <strong className="text-slate-800 dark:text-slate-200">{results.totalCount}</strong> results in{' '}
                <strong className="text-slate-800 dark:text-slate-200">{results.tookMs}ms</strong>
              </span>
            ) : (
              <span>Quick Search</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
