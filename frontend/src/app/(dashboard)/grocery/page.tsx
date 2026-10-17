'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ShoppingCart,
  Sparkles,
  Plus,
  Trash2,
  Check,
  CheckSquare,
  Square,
  RefreshCw,
  Filter,
  Utensils,
  Droplets,
  AlertCircle,
  X,
  Edit2,
  Minus,
  CheckCircle2,
} from 'lucide-react';
import {
  groceryApi,
  GroceryItem,
  GroceryCategory,
  GROCERY_CATEGORIES,
  CATEGORY_ICONS,
  CATEGORY_COLORS,
  GroceryListResponse,
} from '@/lib/grocery-api';
import { dietApi, DietMealPlan } from '@/lib/diet-api';

export default function GroceryPage() {
  const [data, setData] = useState<GroceryListResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [savedPlans, setSavedPlans] = useState<DietMealPlan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');

  // Add Item Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemQuantity, setNewItemQuantity] = useState('1');
  const [newItemUnit, setNewItemUnit] = useState('pcs');
  const [newItemCategory, setNewItemCategory] = useState<GroceryCategory>('Vegetables');

  // Edit Quantity Modal State
  const [editingItem, setEditingItem] = useState<GroceryItem | null>(null);
  const [editQuantity, setEditQuantity] = useState<string>('1');
  const [editUnit, setEditUnit] = useState<string>('pcs');

  const showToast = (msg: string) => {
    setActionMessage(msg);
    setTimeout(() => setActionMessage(null), 4000);
  };

  // Load Groceries & Meal Plans
  const loadGroceries = useCallback(async () => {
    setLoading(true);
    try {
      const [groceryData, mealPlans] = await Promise.all([
        groceryApi.getItems().catch(() => null),
        dietApi.getMealPlans().catch(() => []),
      ]);

      if (groceryData) setData(groceryData);
      if (mealPlans && mealPlans.length > 0) {
        setSavedPlans(mealPlans);
        if (!selectedPlanId) setSelectedPlanId(mealPlans[0].id);
      }
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  }, [selectedPlanId]);

  useEffect(() => {
    loadGroceries();
  }, [loadGroceries]);

  // Action: Auto-generate from meal plan
  const handleGenerateFromMealPlan = async () => {
    setGenerating(true);
    try {
      const result = await groceryApi.generateFromMealPlan(
        selectedPlanId || undefined,
        false,
      );
      setData(result);
      showToast(
        `✨ Successfully generated grocery items from your meal plan! Classified into 7 categories.`,
      );
    } catch (err: any) {
      showToast(err.message || 'Failed to generate groceries from meal plan');
    } finally {
      setGenerating(false);
    }
  };

  // Action: Check item
  const handleCheck = async (id: string) => {
    try {
      const updated = await groceryApi.checkItem(id);
      setData((prev) => {
        if (!prev) return null;
        const newItems = prev.items.map((i) => (i.id === id ? updated : i));
        return {
          ...prev,
          items: newItems,
          boughtItems: newItems.filter((i) => i.isBought).length,
          pendingItems: newItems.filter((i) => !i.isBought).length,
        };
      });
    } catch {
      // optimistic fallback
      setData((prev) => {
        if (!prev) return null;
        const newItems = prev.items.map((i) => (i.id === id ? { ...i, isBought: true } : i));
        return {
          ...prev,
          items: newItems,
          boughtItems: newItems.filter((i) => i.isBought).length,
          pendingItems: newItems.filter((i) => !i.isBought).length,
        };
      });
    }
  };

  // Action: Uncheck item
  const handleUncheck = async (id: string) => {
    try {
      const updated = await groceryApi.uncheckItem(id);
      setData((prev) => {
        if (!prev) return null;
        const newItems = prev.items.map((i) => (i.id === id ? updated : i));
        return {
          ...prev,
          items: newItems,
          boughtItems: newItems.filter((i) => i.isBought).length,
          pendingItems: newItems.filter((i) => !i.isBought).length,
        };
      });
    } catch {
      // optimistic fallback
      setData((prev) => {
        if (!prev) return null;
        const newItems = prev.items.map((i) => (i.id === id ? { ...i, isBought: false } : i));
        return {
          ...prev,
          items: newItems,
          boughtItems: newItems.filter((i) => i.isBought).length,
          pendingItems: newItems.filter((i) => !i.isBought).length,
        };
      });
    }
  };

  // Action: Delete item
  const handleDelete = async (id: string, name: string) => {
    try {
      await groceryApi.deleteItem(id);
      setData((prev) => {
        if (!prev) return null;
        const newItems = prev.items.filter((i) => i.id !== id);
        return {
          ...prev,
          items: newItems,
          totalItems: newItems.length,
          boughtItems: newItems.filter((i) => i.isBought).length,
          pendingItems: newItems.filter((i) => !i.isBought).length,
        };
      });
      showToast(`Removed "${name}" from grocery list.`);
    } catch (err: any) {
      showToast(err.message || 'Failed to delete grocery item');
    }
  };

  // Action: Add Item
  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;

    try {
      const qty = parseFloat(newItemQuantity) || 1.0;
      const created = await groceryApi.addItem({
        name: newItemName.trim(),
        quantity: qty,
        unit: newItemUnit.trim() || 'pcs',
        category: newItemCategory,
      });

      setData((prev) => {
        if (!prev) {
          return {
            totalItems: 1,
            boughtItems: 0,
            pendingItems: 1,
            categories: [],
            items: [created],
          };
        }
        const newItems = [created, ...prev.items];
        return {
          ...prev,
          items: newItems,
          totalItems: newItems.length,
          pendingItems: newItems.filter((i) => !i.isBought).length,
        };
      });

      setNewItemName('');
      setNewItemQuantity('1');
      setNewItemUnit('pcs');
      setIsAddModalOpen(false);
      showToast(`Added "${created.name}" to ${created.category}!`);
    } catch (err: any) {
      showToast(err.message || 'Failed to add item');
    }
  };

  // Action: Edit Quantity
  const handleSaveQuantity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    try {
      const newQty = Math.max(0.1, parseFloat(editQuantity) || 1.0);
      const updated = await groceryApi.updateItem(editingItem.id, {
        quantity: newQty,
        unit: editUnit.trim() || 'pcs',
      });

      setData((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          items: prev.items.map((i) => (i.id === editingItem.id ? updated : i)),
        };
      });

      setEditingItem(null);
      showToast(`Updated quantity for ${updated.name} to ${newQty} ${updated.unit}.`);
    } catch (err: any) {
      showToast(err.message || 'Failed to update quantity');
    }
  };

  // Quick Inline Quantity adjust
  const handleQuickQtyAdjust = async (item: GroceryItem, delta: number) => {
    const newQty = Math.max(0.5, Math.round((item.quantity + delta) * 10) / 10);
    try {
      const updated = await groceryApi.updateItem(item.id, { quantity: newQty });
      setData((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          items: prev.items.map((i) => (i.id === item.id ? updated : i)),
        };
      });
    } catch {
      // optimistic fallback
      setData((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          items: prev.items.map((i) => (i.id === item.id ? { ...i, quantity: newQty } : i)),
        };
      });
    }
  };

  // Action: Clear bought
  const handleClearBought = async () => {
    try {
      const res = await groceryApi.clearBought();
      setData((prev) => {
        if (!prev) return null;
        const newItems = prev.items.filter((i) => !i.isBought);
        return {
          ...prev,
          items: newItems,
          totalItems: newItems.length,
          boughtItems: 0,
          pendingItems: newItems.length,
        };
      });
      showToast(`Cleared ${res.deletedCount || 'checked'} completed items.`);
    } catch (err: any) {
      showToast(err.message || 'Failed to clear bought items');
    }
  };

  // Action: Clear All
  const handleClearAll = async () => {
    if (!window.confirm('Are you sure you want to clear your entire grocery list?')) return;
    try {
      await groceryApi.clearAll();
      setData({
        totalItems: 0,
        boughtItems: 0,
        pendingItems: 0,
        categories: [],
        items: [],
      });
      showToast('Cleared all items from grocery list.');
    } catch (err: any) {
      showToast(err.message || 'Failed to clear list');
    }
  };

  const allItems = data?.items || [];
  const filteredItems =
    selectedCategory === 'ALL'
      ? allItems
      : allItems.filter((i) => i.category.toLowerCase() === selectedCategory.toLowerCase());

  const totalCount = allItems.length;
  const boughtCount = allItems.filter((i) => i.isBought).length;
  const pendingCount = totalCount - boughtCount;
  const progressPct = totalCount > 0 ? Math.round((boughtCount / totalCount) * 100) : 0;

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
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-sm"
        >
          <ShoppingCart className="w-4 h-4" />
          Grocery List
          {pendingCount > 0 && (
            <span className="ml-1 px-1.5 py-0.5 text-[10px] rounded-full bg-emerald-500 text-white font-bold">
              {pendingCount}
            </span>
          )}
        </Link>
        <Link
          href="/water"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-all"
        >
          <Droplets className="w-4 h-4 text-blue-500" />
          Water Tracking
        </Link>
      </div>

      {/* =================================================================== */}
      {/* 2. HEADER & QUICK STATS                                             */}
      {/* =================================================================== */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-3xl bg-gradient-to-r from-emerald-600/15 via-teal-600/10 to-blue-600/15 dark:from-emerald-950/40 dark:via-slate-900/60 dark:to-teal-950/40 border border-emerald-500/20 dark:border-emerald-500/30 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-inner">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                Smart Grocery List
                <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  Step 18
                </span>
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Automatically generated from meal plans across 7 nutrient categories
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {savedPlans.length > 1 && (
            <select
              value={selectedPlanId}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              {savedPlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={handleGenerateFromMealPlan}
            disabled={generating}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-50"
          >
            {generating ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            Auto-Generate from Meal Plan
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 shadow-md transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </div>
      </div>

      {/* Toast Banner */}
      {actionMessage && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center justify-between animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
            <span>{actionMessage}</span>
          </div>
          <button
            onClick={() => setActionMessage(null)}
            className="text-emerald-600 dark:text-emerald-400 hover:opacity-75"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Quick Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Total Items</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{totalCount}</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
          <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            Bought / Checked
          </p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {boughtCount}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
          <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">Pending</p>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
            {pendingCount}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>List Progress</span>
            <span className="font-bold text-slate-900 dark:text-white">{progressPct}%</span>
          </div>
          <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full mt-2 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500 rounded-full"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 3. CATEGORY FILTER PILLS (7 Specific Categories)                    */}
      {/* =================================================================== */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <button
          onClick={() => setSelectedCategory('ALL')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
            selectedCategory === 'ALL'
              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm'
              : 'bg-white dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-slate-300'
          }`}
        >
          <span>📋 All Items</span>
          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/10">
            {totalCount}
          </span>
        </button>

        {GROCERY_CATEGORIES.map((cat) => {
          const catCount = allItems.filter((i) => i.category === cat).length;
          const isSelected = selectedCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <span>
                {CATEGORY_ICONS[cat]} {cat}
              </span>
              {catCount > 0 && (
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/10 dark:bg-white/10 font-bold">
                  {catCount}
                </span>
              )}
            </button>
          );
        })}

        {/* Right side utility buttons */}
        <div className="ml-auto flex items-center gap-2 flex-shrink-0">
          {boughtCount > 0 && (
            <button
              onClick={handleClearBought}
              className="text-xs px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:border-rose-500/30 transition-all cursor-pointer whitespace-nowrap"
            >
              Clear Checked ({boughtCount})
            </button>
          )}

          {totalCount > 0 && (
            <button
              onClick={handleClearAll}
              className="text-xs px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:border-rose-500/30 transition-all cursor-pointer whitespace-nowrap"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* 4. GROCERY ITEMS LIST (Grouped & Filtered)                         */}
      {/* =================================================================== */}
      {totalCount === 0 ? (
        /* Empty State */
        <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900/60 border border-dashed border-slate-300 dark:border-slate-800 space-y-4">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <ShoppingCart className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Your grocery list is empty
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
              Generate shopping items automatically from your wellness meal plans or add custom
              groceries categorized into vegetables, fruits, grains, protein, and more!
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={handleGenerateFromMealPlan}
              disabled={generating}
              className="px-5 py-2.5 rounded-2xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
            >
              ⚡ Auto-Generate from Meal Plan
            </button>
            <button
              onClick={() => setIsAddModalOpen(true)}
              className="px-5 py-2.5 rounded-2xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-all cursor-pointer"
            >
              + Add First Item
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Display Categories */}
          {GROCERY_CATEGORIES.filter(
            (cat) => selectedCategory === 'ALL' || selectedCategory === cat,
          ).map((cat) => {
            const catItems = filteredItems.filter((i) => i.category === cat);
            if (catItems.length === 0) return null;

            const catColor = CATEGORY_COLORS[cat];
            const catBought = catItems.filter((i) => i.isBought).length;

            return (
              <div
                key={cat}
                className="rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm overflow-hidden"
              >
                {/* Category Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-800/20">
                  <div className="flex items-center gap-3">
                    <span className="text-xl">{CATEGORY_ICONS[cat]}</span>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        {cat}
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${catColor.bg} ${catColor.text} ${catColor.border}`}
                        >
                          {catItems.length} items
                        </span>
                      </h2>
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {catBought} / {catItems.length} bought
                  </div>
                </div>

                {/* Items Grid */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {catItems.map((item) => (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between p-4 transition-all ${
                        item.isBought
                          ? 'bg-slate-50/70 dark:bg-slate-950/20 opacity-70'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/30'
                      }`}
                    >
                      {/* Left: Checkbox + Name */}
                      <div className="flex items-center gap-3.5 flex-1 min-w-0 pr-4">
                        <button
                          type="button"
                          onClick={() =>
                            item.isBought ? handleUncheck(item.id) : handleCheck(item.id)
                          }
                          className="flex-shrink-0 cursor-pointer text-slate-400 hover:text-emerald-500 transition-all"
                          title={item.isBought ? 'Click to uncheck' : 'Click to check'}
                        >
                          {item.isBought ? (
                            <div className="w-5 h-5 rounded-lg bg-emerald-500 text-white flex items-center justify-center shadow-sm">
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </div>
                          ) : (
                            <div className="w-5 h-5 rounded-lg border-2 border-slate-300 dark:border-slate-600 hover:border-emerald-500 transition-all" />
                          )}
                        </button>

                        <div className="min-w-0">
                          <p
                            className={`text-xs font-bold leading-snug truncate transition-all ${
                              item.isBought
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {item.name}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {item.quantity} {item.unit || 'pcs'}
                            </span>
                            <span>•</span>
                            <span>{item.category}</span>
                          </p>
                        </div>
                      </div>

                      {/* Right: Quantity Controls & Delete */}
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {/* Inline Quantity Steppers */}
                        <div className="flex items-center bg-slate-100 dark:bg-slate-800/80 rounded-xl p-0.5 border border-slate-200 dark:border-slate-700/60">
                          <button
                            type="button"
                            onClick={() => handleQuickQtyAdjust(item, -1)}
                            className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-all cursor-pointer"
                            title="Decrease quantity"
                          >
                            <Minus className="w-3 h-3" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem(item);
                              setEditQuantity(item.quantity.toString());
                              setEditUnit(item.unit || 'pcs');
                            }}
                            className="px-2 text-xs font-bold text-slate-800 dark:text-slate-200 hover:text-emerald-500 transition-all cursor-pointer"
                            title="Click to edit quantity & unit"
                          >
                            {item.quantity} {item.unit}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleQuickQtyAdjust(item, 1)}
                            className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-all cursor-pointer"
                            title="Increase quantity"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Edit Button */}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
                            setEditQuantity(item.quantity.toString());
                            setEditUnit(item.unit || 'pcs');
                          }}
                          className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                          title="Edit Quantity"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id, item.name)}
                          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all cursor-pointer"
                          title="Delete item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* =================================================================== */}
      {/* 5. ADD ITEM MODAL                                                  */}
      {/* =================================================================== */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add Grocery Item</h3>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddItem} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Item Name
                </label>
                <input
                  type="text"
                  required
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="e.g. Baby Spinach, Greek Yogurt, Quinoa"
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Quantity
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={newItemQuantity}
                    onChange={(e) => setNewItemQuantity(e.target.value)}
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={newItemUnit}
                    onChange={(e) => setNewItemUnit(e.target.value)}
                    placeholder="e.g. pcs, g, kg, pack"
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Category (7 Standard Categories)
                </label>
                <select
                  value={newItemCategory}
                  onChange={(e) => setNewItemCategory(e.target.value as GroceryCategory)}
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none cursor-pointer"
                >
                  {GROCERY_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_ICONS[cat]} {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  Add to List
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 6. EDIT QUANTITY MODAL                                             */}
      {/* =================================================================== */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-sm p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Edit Quantity</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {editingItem.name}
                </p>
              </div>
              <button
                onClick={() => setEditingItem(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveQuantity} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Quantity
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={editQuantity}
                    onChange={(e) => setEditQuantity(e.target.value)}
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={editUnit}
                    onChange={(e) => setEditUnit(e.target.value)}
                    className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
