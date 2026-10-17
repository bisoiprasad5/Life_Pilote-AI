'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Utensils,
  Flame,
  Apple,
  Sparkles,
  Check,
  Clock,
  ShieldAlert,
  AlertCircle,
  Coffee,
  Sun,
  Cookie,
  Moon,
  ChevronRight,
  RefreshCw,
  Plus,
  Trash2,
  Sliders,
  DollarSign,
  HeartPulse,
  ShoppingCart,
  Droplets,
} from 'lucide-react';
import {
  dietApi,
  DietMealPlan,
  MealItem,
  DietDashboardStats,
  WellnessGoal,
  DietType,
  BudgetTier,
  CookingTimeAvailability,
  MealCategory,
  MANDATORY_WELLNESS_DISCLAIMER,
} from '@/lib/diet-api';

const WELLNESS_GOALS: Array<{ id: WellnessGoal; title: string; desc: string; icon: string }> = [
  {
    id: 'GENERAL_HEALTHY_EATING',
    title: 'General Healthy Eating',
    desc: 'Wholesome, colorful, nutrient-dense daily meals for sustained vitality',
    icon: '🥗',
  },
  {
    id: 'WEIGHT_MANAGEMENT',
    title: 'Weight Management',
    desc: 'Moderate caloric deficit with high satiety fiber and lean protein',
    icon: '⚖️',
  },
  {
    id: 'MUSCLE_BUILDING_SUPPORT',
    title: 'Muscle-Building Support',
    desc: 'Optimal protein density and complex carbs to support recovery and growth',
    icon: '💪',
  },
  {
    id: 'BALANCED_NUTRITION',
    title: 'Balanced Nutrition',
    desc: 'Harmonious distribution of essential macronutrients and micronutrients',
    icon: '🥑',
  },
];

const DIET_TYPES: Array<{ id: DietType; label: string }> = [
  { id: 'VEGETARIAN', label: 'Vegetarian' },
  { id: 'NON_VEGETARIAN', label: 'Non-Vegetarian' },
  { id: 'VEGAN', label: 'Vegan' },
  { id: 'EGGETARIAN', label: 'Eggetarian' },
  { id: 'PESCATARIAN', label: 'Pescatarian' },
];

const COMMON_ALLERGIES = ['Dairy', 'Peanuts', 'Nuts', 'Gluten', 'Shellfish', 'Soy', 'Eggs'];

export default function DietPage() {
  const [activePlan, setActivePlan] = useState<DietMealPlan | null>(null);
  const [stats, setStats] = useState<DietDashboardStats | null>(null);
  const [savedPlans, setSavedPlans] = useState<DietMealPlan[]>([]);
  const [loading, setLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Form State
  const [goal, setGoal] = useState<WellnessGoal>('BALANCED_NUTRITION');
  const [dietType, setDietType] = useState<DietType>('NON_VEGETARIAN');
  const [dietaryPreference, setDietaryPreference] = useState('Mediterranean-Inspired Whole Foods');
  const [foodPreferencesText, setFoodPreferencesText] = useState('Oats, Salmon, Greek Yogurt, Avocado, Quinoa, Sweet Potato');
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>([]);
  const [mealsPerDay, setMealsPerDay] = useState<number>(4);
  const [budget, setBudget] = useState<BudgetTier>('MODERATE');
  const [cookingAvailability, setCookingAvailability] = useState<CookingTimeAvailability>('MODERATE_30M');

  // Load active plans & stats
  const loadData = useCallback(async () => {
    try {
      const [statsData, plans] = await Promise.all([
        dietApi.getDashboardStats().catch(() => null),
        dietApi.getMealPlans().catch(() => []),
      ]);
      if (statsData) setStats(statsData);
      if (plans.length > 0) {
        setSavedPlans(plans);
        if (!activePlan) setActivePlan(plans[0]);
      }
    } catch {
      // offline fallback
    }
  }, [activePlan]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Toggle allergy chip
  const toggleAllergy = (allergy: string) => {
    setSelectedAllergies((prev) =>
      prev.includes(allergy) ? prev.filter((a) => a !== allergy) : [...prev, allergy],
    );
  };

  // Generate Meal Plan Handler
  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setActionMessage(null);
    try {
      const foods = foodPreferencesText.split(',').map((f) => f.trim()).filter(Boolean);
      const plan = await dietApi.generateMealPlan({
        goal,
        dietType,
        dietaryPreference,
        foodPreferences: foods,
        allergies: selectedAllergies,
        mealsPerDay,
        budget,
        cookingAvailability,
        autoSave: true,
      });

      setActivePlan(plan);
      setSavedPlans((prev) => [plan, ...prev]);
      setActionMessage('General wellness meal plan generated and saved to your database!');
      loadData();
    } catch (err: any) {
      setActionMessage('Failed to generate meal plan: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  // Toggle meal completion
  const handleToggleMeal = async (mealId: string) => {
    try {
      const updated = await dietApi.toggleMeal(mealId);
      if (activePlan) {
        setActivePlan((prev) => {
          if (!prev) return prev;
          const updatedMeals = prev.meals.map((m) => (m.id === mealId ? updated : m));
          return { ...prev, meals: updatedMeals };
        });
      }
      loadData();
    } catch (err: any) {
      console.error('Failed to toggle meal', err);
    }
  };

  const getMealCategoryIcon = (cat: MealCategory) => {
    switch (cat) {
      case 'BREAKFAST':
        return <Coffee className="w-4 h-4 text-amber-500" />;
      case 'LUNCH':
        return <Sun className="w-4 h-4 text-orange-500" />;
      case 'SNACKS':
        return <Cookie className="w-4 h-4 text-teal-500" />;
      case 'DINNER':
        return <Moon className="w-4 h-4 text-indigo-400" />;
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. TOP SUB-NAVIGATION TABS (Diet, Grocery, Water) */}
      <div className="flex items-center gap-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-3">
        <Link
          href="/diet"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-sm"
        >
          <Utensils className="w-4 h-4" />
          Meal Plans
        </Link>
        <Link
          href="/grocery"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-all"
        >
          <ShoppingCart className="w-4 h-4 text-emerald-500" />
          Grocery List
        </Link>
        <Link
          href="/water"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-all"
        >
          <Droplets className="w-4 h-4 text-blue-500" />
          Water Tracking
        </Link>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-600 to-green-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Diet &amp; Meal Planner
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                AI wellness meal guidance, macro distribution, whole-food recipes &amp; portion tracking
              </p>
            </div>
          </div>
        </div>

        {/* Calorie & Macro Target Pills */}
        <div className="flex items-center gap-3">
          <div className="px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-2 text-xs">
            <Flame className="w-4 h-4 text-emerald-500" />
            <span className="text-slate-500 dark:text-slate-400">Daily Target:</span>
            <span className="font-bold font-mono text-slate-900 dark:text-white">
              {stats?.dailyCalorieTarget || activePlan?.totalDailyCalories || 2050} kcal
            </span>
          </div>

          <div className="px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-2 text-xs">
            <HeartPulse className="w-4 h-4 text-blue-500" />
            <span className="text-slate-500 dark:text-slate-400">Protein:</span>
            <span className="font-bold font-mono text-blue-600 dark:text-blue-400">
              {stats?.proteinConsumed || 0} / {stats?.proteinTarget || activePlan?.totalProteinGrams || 135}g
            </span>
          </div>
        </div>
      </div>

      {/* Action Notification Banner */}
      {actionMessage && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs flex items-center justify-between">
          <span>{actionMessage}</span>
          <button onClick={() => setActionMessage(null)} className="text-emerald-400 hover:text-emerald-200 text-xs font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MANDATORY GENERAL WELLNESS DISCLAIMER BANNER                           */}
      {/* ===================================================================== */}
      <div className="p-4 sm:p-5 rounded-3xl bg-blue-50/80 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-500/30 flex items-start gap-3.5">
        <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center flex-shrink-0 mt-0.5">
          <ShieldAlert className="w-4 h-4" />
        </div>
        <div className="space-y-1">
          <h3 className="text-xs font-bold text-blue-900 dark:text-blue-200 uppercase tracking-wider">
            General Wellness Notice
          </h3>
          <p className="text-xs font-medium text-blue-800 dark:text-blue-300 leading-relaxed">
            &ldquo;{MANDATORY_WELLNESS_DISCLAIMER}&rdquo;
          </p>
          <p className="text-[11px] text-blue-700/80 dark:text-blue-400/80">
            This tool provides lifestyle inspiration only. It does not diagnose, treat, or offer medical advice for clinical nutrition conditions.
          </p>
        </div>
      </div>

      {/* Main Grid: Form + Generated Meal Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* =================================================================== */}
        {/* LEFT COLUMN: Input Form                                             */}
        {/* =================================================================== */}
        <div className="lg:col-span-1 p-6 rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm dark:shadow-lg space-y-5 h-fit">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Plan Your Meals</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Customize dietary preferences &amp; goals</p>
            </div>
          </div>

          <form onSubmit={handleGeneratePlan} className="space-y-4">
            {/* 1. Goal Selection */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Wellness Goal</label>
              <div className="grid grid-cols-1 gap-2 mt-1.5">
                {WELLNESS_GOALS.map((g) => (
                  <div
                    key={g.id}
                    onClick={() => setGoal(g.id)}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                      goal === g.id
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-500 text-slate-900 dark:text-white shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-base">{g.icon}</span>
                      <div>
                        <p className="text-xs font-bold leading-tight">{g.title}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">{g.desc}</p>
                      </div>
                    </div>
                    {goal === g.id && <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />}
                  </div>
                ))}
              </div>
            </div>

            {/* 2. Vegetarian / Non-Vegetarian */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Dietary Type</label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                {DIET_TYPES.map((dt) => (
                  <button
                    key={dt.id}
                    type="button"
                    onClick={() => setDietType(dt.id)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer text-left ${
                      dietType === dt.id
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/20'
                        : 'bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {dt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Dietary Preference */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Dietary Preference Style</label>
              <input
                type="text"
                value={dietaryPreference}
                onChange={(e) => setDietaryPreference(e.target.value)}
                placeholder="e.g. Mediterranean, High Fiber, Low Glycemic"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {/* 4. Food Preferences */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Favorite Foods &amp; Ingredients</label>
              <textarea
                rows={2}
                value={foodPreferencesText}
                onChange={(e) => setFoodPreferencesText(e.target.value)}
                placeholder="e.g. Oats, Greek Yogurt, Quinoa, Sweet Potatoes, Berries"
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none resize-none"
              />
            </div>

            {/* 5. Allergies */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Allergies &amp; Intolerances</label>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {COMMON_ALLERGIES.map((allergy) => {
                  const selected = selectedAllergies.includes(allergy);
                  return (
                    <button
                      key={allergy}
                      type="button"
                      onClick={() => toggleAllergy(allergy)}
                      className={`px-3 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                        selected
                          ? 'bg-rose-500 text-white border-rose-600 shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {selected ? `✕ ${allergy}` : `+ ${allergy}`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6. Meals per day, Budget, Cooking availability */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Meals per Day</label>
                <select
                  value={mealsPerDay}
                  onChange={(e) => setMealsPerDay(parseInt(e.target.value))}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none cursor-pointer"
                >
                  <option value={3}>3 Meals</option>
                  <option value={4}>4 Meals (Recommended)</option>
                  <option value={5}>5 Meals</option>
                  <option value={6}>6 Meals</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Budget Tier</label>
                <select
                  value={budget}
                  onChange={(e) => setBudget(e.target.value as BudgetTier)}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none cursor-pointer"
                >
                  <option value="BUDGET_FRIENDLY">Budget-Friendly</option>
                  <option value="MODERATE">Moderate</option>
                  <option value="PREMIUM">Premium / Organic</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Cooking Availability</label>
              <select
                value={cookingAvailability}
                onChange={(e) => setCookingAvailability(e.target.value as CookingTimeAvailability)}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none cursor-pointer"
              >
                <option value="QUICK_UNDER_15M">Quick (under 15 mins)</option>
                <option value="MODERATE_30M">Moderate (20-30 mins)</option>
                <option value="PASSIONATE_COOK">Passionate Cook (30-45+ mins)</option>
                <option value="BATCH_COOKING">Batch Cooking &amp; Prep</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>Generate Wellness Meal Plan</span>
            </button>
          </form>
        </div>

        {/* =================================================================== */}
        {/* RIGHT COLUMN: Generated Meals (Breakfast, Lunch, Snacks, Dinner)    */}
        {/* =================================================================== */}
        <div className="lg:col-span-2 space-y-6">
          {activePlan ? (
            <>
              {/* Daily Overview Card */}
              <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-950/40 via-teal-900/30 to-slate-900/60 border border-emerald-500/30 backdrop-blur-xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-300 uppercase tracking-wider">
                      {activePlan.goal.replace(/_/g, ' ')}
                    </span>
                    <h2 className="text-xl font-extrabold text-white mt-1.5">{activePlan.title}</h2>
                    <p className="text-xs text-slate-300">
                      {activePlan.dietType.replace('_', ' ')} • {activePlan.dietaryPreference} • {activePlan.mealsPerDay} Meals / Day
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <div className="text-2xl font-black text-emerald-400 font-mono">
                      {activePlan.totalDailyCalories} <span className="text-xs font-normal text-slate-300">kcal</span>
                    </div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">Total Estimated Energy</span>
                  </div>
                </div>

                {/* Macronutrient Balance Meter */}
                <div className="grid grid-cols-3 gap-3 pt-2">
                  <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-700/60 text-center">
                    <p className="text-[10px] text-slate-400 font-medium">Protein</p>
                    <p className="text-base font-bold font-mono text-blue-400 mt-0.5">{activePlan.totalProteinGrams}g</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-700/60 text-center">
                    <p className="text-[10px] text-slate-400 font-medium">Carbohydrates</p>
                    <p className="text-base font-bold font-mono text-amber-400 mt-0.5">{activePlan.totalCarbsGrams}g</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-900/80 border border-slate-700/60 text-center">
                    <p className="text-[10px] text-slate-400 font-medium">Fats</p>
                    <p className="text-base font-bold font-mono text-rose-400 mt-0.5">{activePlan.totalFatsGrams}g</p>
                  </div>
                </div>
              </div>

              {/* Meal Cards: Breakfast, Lunch, Snacks, Dinner */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Daily Meals Breakdown
                </h3>

                {activePlan.meals.map((meal) => (
                  <div
                    key={meal.id}
                    className={`p-5 rounded-3xl border transition-all ${
                      meal.isCompleted
                        ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-500/30'
                        : 'bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 shadow-sm dark:shadow-lg'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0 mt-0.5">
                          {getMealCategoryIcon(meal.mealType)}
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300">
                              {meal.mealType}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              ~{meal.preparationMinutes}m prep
                            </span>
                          </div>

                          <h4 className={`text-sm font-extrabold ${meal.isCompleted ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                            {meal.recipeName}
                          </h4>

                          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {meal.foodDescription}
                          </p>

                          <div className="pt-1.5 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">Portion:</span>
                            <span className="font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md text-[11px]">
                              {meal.approximatePortion}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => handleToggleMeal(meal.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 flex-shrink-0 cursor-pointer ${
                          meal.isCompleted
                            ? 'bg-emerald-500 text-white border-emerald-400 shadow-md shadow-emerald-500/20'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {meal.isCompleted ? (
                          <>
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>Eaten</span>
                          </>
                        ) : (
                          <span>Mark Eaten</span>
                        )}
                      </button>
                    </div>

                    {/* Meal Macro Distribution */}
                    <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                        <span className="text-[10px] text-slate-400">Calories</span>
                        <p className="text-xs font-extrabold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
                          {meal.calories} kcal
                        </p>
                      </div>

                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                        <span className="text-[10px] text-slate-400">Protein</span>
                        <p className="text-xs font-extrabold font-mono text-blue-600 dark:text-blue-400 mt-0.5">
                          {meal.proteinGrams}g
                        </p>
                      </div>

                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                        <span className="text-[10px] text-slate-400">Carbs</span>
                        <p className="text-xs font-extrabold font-mono text-amber-600 dark:text-amber-400 mt-0.5">
                          {meal.carbsGrams}g
                        </p>
                      </div>

                      <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                        <span className="text-[10px] text-slate-400">Fats</span>
                        <p className="text-xs font-extrabold font-mono text-rose-600 dark:text-rose-400 mt-0.5">
                          {meal.fatsGrams}g
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Bottom Wellness Disclaimer */}
              <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                <AlertCircle className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span>
                  <strong>Disclaimer:</strong> {MANDATORY_WELLNESS_DISCLAIMER}
                </span>
              </div>
            </>
          ) : (
            <div className="p-12 text-center rounded-3xl bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-400">
              <Apple className="w-10 h-10 mx-auto text-slate-500 mb-3" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Meal Plan Generated Yet</h3>
              <p className="text-xs text-slate-500 mt-1">Select your wellness goal and food preferences on the left to generate your personalized meal plan.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
