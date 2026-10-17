import { GroceryCategory } from './entities/grocery-item.entity';

export interface ParsedIngredient {
  name: string;
  quantity: number;
  unit: string;
  category: GroceryCategory;
}

/**
 * Smart heuristic classifier for food and grocery items into the exact 7 categories:
 * Vegetables, Fruits, Grains, Protein, Dairy, Spices, Other.
 */
export function classifyIngredient(ingredientText: string): GroceryCategory {
  const text = ingredientText.toLowerCase().trim();

  // 1. VEGETABLES
  if (
    /\b(spinach|kale|lettuce|arugula|greens|collard|mushroom|mushrooms|broccoli|asparagus|asparagus spears|tomato|tomatoes|cherry tomato|cherry tomatoes|onion|onions|grilled onion|grilled onions|shallot|shallots|garlic|bell pepper|bell peppers|red bell pepper|green pepper|cucumber|cucumbers|persian cucumber|zucchini|carrot|carrots|shredded carrots|cabbage|celery|cauliflower|eggplant|leek|leeks|sweet potato|sweet potatoes|potato|potatoes|baby potatoes|radish|beet|beets|beetroot|snap pea|snap peas|green bean|green beans|french green beans|peas|edamame|artichoke|bok choy|brussels sprouts)\b/i.test(
      text,
    )
  ) {
    return GroceryCategory.VEGETABLES;
  }

  // 2. FRUITS
  if (
    /\b(apple|apples|crisp apple|banana|bananas|berry|berries|blueberry|blueberries|strawberry|strawberries|raspberry|raspberries|blackberry|blackberries|avocado|avocados|orange|oranges|lemon|lemons|lime|limes|mango|mangoes|grape|grapes|pineapple|pineapples|peach|peaches|pear|pears|watermelon|melon|papaya|kiwi|cherry|cherries|pomegranate|fig|figs|date|dates|plum|grapefruit)\b/i.test(
      text,
    )
  ) {
    return GroceryCategory.FRUITS;
  }

  // 3. GRAINS
  if (
    /\b(oat|oats|rolled oat|rolled oats|quinoa|tri-color quinoa|cooked quinoa|rice|brown rice|white rice|jasmine rice|basmati|brown basmati rice|bread|whole wheat bread|sourdough|artisan sourdough|rye bread|toast|pasta|noodle|noodles|soba|buckwheat soba noodles|soba noodles|buckwheat|flour|cereal|barley|couscous|tortilla|tortillas|wrap|corn|cornmeal|granola)\b/i.test(
      text,
    )
  ) {
    return GroceryCategory.GRAINS;
  }

  // 4. DAIRY
  if (
    /\b(milk|almond milk|oat milk|soy milk|coconut milk|yogurt|yoghurt|greek yogurt|mint yogurt|cheese|cottage cheese|low-fat cottage cheese|paneer|cottage cheese paneer|fresh cottage cheese|butter|lemon butter|ghee|cream|heavy cream|sour cream|parmesan|cheddar|mozzarella|ricotta|feta|kefir)\b/i.test(
      text,
    )
  ) {
    return GroceryCategory.DAIRY;
  }

  // 5. PROTEIN
  if (
    /\b(chicken|chicken breast|free-range chicken breast|turkey|lean ground turkey|beef|steak|pork|salmon|wild-caught salmon|tuna|cod|pacific cod fillet|fish|fillet|shrimp|prawns|seafood|egg|eggs|whole eggs|pasture-raised eggs|egg white|egg whites|tofu|firm organic tofu|tempeh|fermented tempeh|lentil|lentils|red lentils|chickpea|chickpeas|spiced chickpeas|bean|beans|black beans|kidney beans|edamame beans|dry roasted edamame|peanut butter|almond butter|natural peanut butter|walnut|walnuts|crushed walnuts|almond|almonds|cashew|cashews|peanut|peanuts|chia seed|chia seeds|flaxseed|ground flaxseed|pumpkin seed|raw pumpkin seeds|pumpkin seeds|sunflower seed|hemp seeds|whey|protein powder|casein)\b/i.test(
      text,
    )
  ) {
    return GroceryCategory.PROTEIN;
  }

  // 6. SPICES & SEASONINGS
  if (
    /\b(cinnamon|turmeric|cumin|paprika|smoked paprika|oregano|basil|thyme|rosemary|garam masala|curry|curry powder|ginger|chili|chili flakes|cayenne|parsley|cilantro|fresh cilantro|dill|nutmeg|cardamom|black pepper|cracked black pepper|sea salt|flaky sea salt|salt|sesame seed|sesame seeds|poppy seed|poppy seeds|mustard|vanilla|nutritional yeast|salsa|salsa verde|seasoning|everything bagel seasoning|dried garlic)\b/i.test(
      text,
    )
  ) {
    return GroceryCategory.SPICES;
  }

  // 7. OTHER (Condiments, Oils, Sweeteners, etc.)
  return GroceryCategory.OTHER;
}

/**
 * Parses raw ingredient string like "2 tbsp peanut butter" or "1 medium apple"
 * into structured quantity, unit, name, and GroceryCategory.
 */
export function parseIngredient(raw: string): ParsedIngredient {
  const cleaned = raw.trim();

  // Pattern: [quantity] [unit]? [rest of name]
  // Examples: "2 large eggs", "1.5 cups brown rice", "100g spinach", "1 medium apple"
  const regex =
    /^([\d./]+)?\s*(tbsp|tsp|cup|cups|can|cans|g|kg|ml|oz|lb|lbs|medium|large|small|slices|slice|halves|spears|florets|handful|scoop|scoops|plate|bowl|pack|bunch)?\s*(.*)$/i;

  const match = cleaned.match(regex);

  let quantity = 1;
  let unit = 'item';
  let name = cleaned;

  if (match) {
    if (match[1]) {
      const q = match[1].trim();
      if (q.includes('/')) {
        const [num, den] = q.split('/');
        quantity = parseFloat(num) / (parseFloat(den) || 1);
      } else {
        quantity = parseFloat(q) || 1;
      }
    }
    if (match[2]) {
      unit = match[2].trim().toLowerCase();
    }
    if (match[3] && match[3].trim().length > 0) {
      name = match[3].trim();
    }
  }

  // Clean common noise prefixes like "of", "fresh", etc.
  name = name.replace(/^of\s+/i, '').trim();
  // Capitalize first letter
  if (name.length > 0) {
    name = name.charAt(0).toUpperCase() + name.slice(1);
  } else {
    name = cleaned;
  }

  const category = classifyIngredient(name);

  return {
    name,
    quantity: Math.round(quantity * 10) / 10,
    unit: unit === 'item' ? 'pcs' : unit,
    category,
  };
}
