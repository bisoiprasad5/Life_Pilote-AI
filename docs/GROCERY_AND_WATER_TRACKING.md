# LifePilot AI — Grocery List & Water Tracking (Step 18)

## 1. Overview

**STEP 18** introduces two interconnected lifestyle and wellness pillars to LifePilot:
1. **Intelligent Grocery List Engine**: Automatically extracts ingredients from saved meal plans, categorizes items into 7 distinct dietary groups, and provides interactive shopping actions (Check, Uncheck, Edit Quantity, Add Item, Delete).
2. **Precision Water Tracking & Hydration System**: Visualizes daily hydration targets, current water intake, and remaining quotas, with one-tap quick loggers, intake history, and optional recurring water reminders.
3. **Robust PostgreSQL Persistence**: Uses Prisma ORM with PostgreSQL models (`GroceryItem`, `WaterLog`, `UserPreference`, `NotificationPreference`, `Reminder`) alongside an in-memory resilient fallback mechanism for reliable offline development and testing.

---

## 2. Grocery List Specifications

### Automatic Meal-Plan Generation
- Users can automatically generate grocery items from their active or selected wellness meal plans.
- The system extracts all whole-food ingredient components from each meal (Breakfast, Lunch, Snacks, Dinner), normalizes measurements, and consolidates quantities across recipes.

### The 7 Dietary Categories
Every grocery item is mapped into one of the following 7 standard categories:

| Category | Icon | Description & Example Items |
| :--- | :---: | :--- |
| **Vegetables** | 🥦 | Spinach, Mushrooms, Broccoli, Asparagus, Sweet Potato, Bell Peppers, Carrots, Cucumbers, Zucchini, Snap Peas. |
| **Fruits** | 🍎 | Blueberries, Strawberries, Orchard Apples, Avocado, Lemons, Oranges, Bananas. |
| **Grains** | 🌾 | Rolled Oats, Tri-color Quinoa, Brown Basmati Rice, Whole Wheat Sourdough, Soba Noodles. |
| **Protein** | 🍗 | Free-range Chicken, Wild Salmon, Pacific Cod, Lean Turkey, Pasture Eggs, Organic Tofu, Tempeh, Lentils. |
| **Dairy** | 🥛 | Probiotic Greek Yogurt, Low-fat Cottage Cheese, Paneer, Almond Milk, Grass-fed Butter. |
| **Spices** | 🧂 | Cinnamon, Turmeric, Cumin, Smoked Paprika, Rosemary, Garam Masala, Flaky Sea Salt, Black Pepper. |
| **Other** | 📦 | Extra Virgin Olive Oil, Raw Honey, Lemon Tahini, Light Coconut Milk, Tamari Soy. |

### Supported Actions
- **Check**: Mark an item as purchased (`isBought = true`). The item transitions with a smooth strikethrough animation.
- **Uncheck**: Uncheck an item (`isBought = false`), returning it to the active shopping queue.
- **Delete**: Remove an item permanently by ID.
- **Edit Quantity**: Increment/decrement or set exact numeric quantities and measurement units (e.g., `4.5 packs`, `500 g`, `6 pcs`).
- **Add Item**: Manually add custom grocery items with name, quantity, unit, and category selection.
- **Clear Bought**: One-click cleanup of all purchased items.
- **Clear All**: Reset the entire grocery list.

---

## 3. Water Tracking Specifications

### Core Hydration Metrics
- **Daily Target**: Configurable hydration goal in milliliters (default: `2500 ml`), persisted in user preferences.
- **Current Intake**: Sum of all water consumed and logged today (in ml).
- **Remaining Amount**: Live calculation (`Math.max(0, dailyTarget - currentIntake)`).
- **Completion Percentage**: Real-time progress with visual fill animations (`Math.round((currentIntake / dailyTarget) * 100)`).
- **Target Achieved Celebration**: Visual indicator when daily target is reached.

### Quick Logging Presets
- 🥛 **Glass**: 250 ml
- ☕ **Mug**: 350 ml
- 🍶 **Bottle**: 500 ml
- 🚴 **Sports Flask**: 750 ml
- 💧 **Large Jug**: 1000 ml
- **Custom Amount**: Milliliter entry for any arbitrary container size.

### Optional Water Reminders
- **Toggle Control**: Enable or disable periodic reminders on demand.
- **Configurable Frequencies**: Every 30 mins, 60 mins, 90 mins, 120 mins (default), or 180 mins.
- **Notification Channels**: In-App toasts, Browser Web Push, or Email.
- **Quiet Hours**: Respects user's quiet hours (e.g., 22:00 – 07:00) so sleep is never interrupted.

---

## 4. PostgreSQL Database Schema (Prisma)

```prisma
// Grocery Item Model
model GroceryItem {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  mealId    String?
  meal      Meal?    @relation(fields: [mealId], references: [id], onDelete: SetNull)
  name      String
  quantity  Float    @default(1.0)
  unit      String?  // e.g. "kg", "g", "pcs", "pack"
  category  String?  // Vegetables, Fruits, Grains, Protein, Dairy, Spices, Other
  isBought  Boolean  @default(false)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([userId, isBought])
  @@index([mealId])
}

// Water Log Model
model WaterLog {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  amountMl  Int      // e.g. 250, 500, 750
  loggedAt  DateTime @default(now())
  createdAt DateTime @default(now())

  @@index([userId, loggedAt])
}

// User Preference (Hydration Target)
model UserPreference {
  id                 String   @id @default(uuid())
  userId             String   @unique
  dailyWaterTargetMl Int      @default(2500)
  ...
}

// Notification Preference (Water Reminder Toggle)
model NotificationPreference {
  id            String   @id @default(uuid())
  userId        String   @unique
  waterReminder Boolean  @default(true)
  ...
}
```

---

## 5. API Endpoints Reference

### Grocery Endpoints (`/api/v1/groceries`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/v1/groceries/generate-from-meal-plan` | Auto-generates items from meal plan across 7 categories. |
| `GET` | `/api/v1/groceries` | List grocery items grouped by categories with completion stats. |
| `POST` | `/api/v1/groceries` | Add a new custom grocery item. |
| `PATCH`| `/api/v1/groceries/:id` | Edit item quantity, unit, name, or category. |
| `PATCH`| `/api/v1/groceries/:id/check` | Check item (`isBought = true`). |
| `PATCH`| `/api/v1/groceries/:id/uncheck` | Uncheck item (`isBought = false`). |
| `DELETE`| `/api/v1/groceries/:id` | Delete grocery item by ID. |
| `DELETE`| `/api/v1/groceries/clear-bought` | Delete all checked/bought items. |
| `DELETE`| `/api/v1/groceries/clear-all` | Delete all items for user. |

### Water Tracking Endpoints (`/api/v1/water`)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/water/today` | Get today's daily target, current intake, remaining amount & logs. |
| `POST` | `/api/v1/water/log` | Log custom water intake amount in milliliters. |
| `POST` | `/api/v1/water/quick-add` | Quick-log preset volume (250, 350, 500, 750, 1000 ml). |
| `DELETE`| `/api/v1/water/log/:id` | Delete/undo a specific water log record. |
| `PATCH`| `/api/v1/water/target` | Update user daily water target (e.g. 3000 ml). |
| `GET` | `/api/v1/water/reminders` | Retrieve water reminder configuration. |
| `POST` | `/api/v1/water/reminders` | Enable/disable optional reminders and configure frequency. |

---

## 6. Verification Test Suite Results

The automated end-to-end test suite (`test_grocery_water_flow.js`) validates all requirements:

```text
================================================================================
🛒💧 STEP 18: GROCERY LIST & WATER TRACKING - VERIFICATION SUITE
   Meal-Plan Generation, 7 Categories, CRUD, Hydration Metrics & Reminders
================================================================================

[1/8] Registering test user: pilot_step18_1792168074880@lifepilot.io...
✅ Test user authenticated successfully.

[2/8] Generating baseline meal plan for grocery extraction...
✅ Meal Plan Created: "Balanced Nutrition Meal Plan" (ID: 7ec92e4d-7b69-494e-ac7e-36a22976aa39)
   Meals: Blueberry Oatmeal with Chia Seeds & Almond Butter | Mediterranean Quinoa Salad with Roasted Chickpeas & Tahini | Apple Slices with Natural Peanut Butter | Lentil & Vegetable Coconut Curry with Jasmine Rice

[3/8] Testing automatic grocery item generation from meal plan & 7 categories...
✅ Grocery Items Generated: 21 total items
   Category Breakdown:
   ▸ [Vegetables] 4 items (0 bought)
   ▸ [Fruits] 3 items (0 bought)
   ▸ [Grains] 3 items (0 bought)
   ▸ [Protein] 3 items (0 bought)
   ▸ [Dairy] 4 items (0 bought)
   ▸ [Spices] 2 items (0 bought)
   ▸ [Other] 2 items (0 bought)
✅ All 7 specified categories verified: Vegetables, Fruits, Grains, Protein, Dairy, Spices, Other.
   Sample item: "Rolled oats" | Qty: 1 pcs | Category: Grains | Bought: false

[4/8] Testing Check and Uncheck actions...
✅ Item Checked: "Rolled oats" (isBought: true)
✅ Item Unchecked: "Rolled oats" (isBought: false)

[5/8] Testing Edit Quantity, Add Item, and Delete actions...
✅ Quantity Edited: "Rolled oats" is now 4.5 packs
✅ Item Added: "Fresh Honeycrisp Apples" (6 pcs) in [Fruits]
✅ Item Deleted: ID b2208a30-9f83-4f6f-b0af-f5dd09cf9d9f successfully removed from grocery list.

[6/8] Testing Water Tracking: Daily Target, Current Intake & Remaining Amount...
   Initial State:
   ▸ Daily Target: 2500 ml
   ▸ Current Intake: 0 ml
   ▸ Remaining Amount: 2500 ml
✅ Daily target, Current intake, and Remaining amount verified successfully.

   Logging water intake: +500 ml...
   Updated Intake: 500 ml / Target: 2500 ml | Remaining: 2000 ml (20%)
   Quick logging water intake: +750 ml...
   Updated Intake: 1250 ml / Target: 2500 ml | Remaining: 1250 ml (50%)

[7/8] Testing Set Daily Water Target & Delete Log...
✅ Daily Target Updated: 3000 ml | Remaining: 1750 ml
✅ Water log deleted: 750ml removed. New current intake: 500 ml

[8/8] Testing Optional Water Reminders & PostgreSQL Persistence...
✅ Water Reminders Enabled:
   ▸ Enabled: true
   ▸ Interval: Every 90 minutes
   ▸ Channel: IN_APP
✅ Water reminder configuration successfully retrieved from persistence.
✅ Optional water reminders toggled off: enabled = false

================================================================================
🎉 STEP 18: GROCERY LIST & WATER TRACKING - ALL VERIFICATION CHECKS PASSED (100%)
================================================================================
```
