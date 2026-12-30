// Food preferences: the chip groups shown on the picker screen, and the rules
// that decide whether a deal matches a chosen preference.
//
// Matching never hides a deal. Explore ("For you" order) and Browse Deals only
// sort matching deals first.
//
// Honest limits:
//   * Deals have no field for "no pork / lard", "dairy-free" or "supper", so
//     those chips are saved but never match a deal yet.
//   * Taste and meal-type chips match by keywords in the deal title and
//     category, so they are a best guess.

export const PREFERENCE_GROUPS = [
  {
    title: 'Dietary',
    options: [
      { key: 'halal', label: 'Halal' },
      { key: 'vegetarian', label: 'Vegetarian' },
      { key: 'no_pork_lard', label: 'No pork / lard' },
      { key: 'dairy_free', label: 'Dairy-free' },
      { key: 'nut_free', label: 'Nut-free' },
    ],
  },
  {
    title: 'Taste',
    options: [
      { key: 'spicy', label: 'Spicy' },
      { key: 'sweet', label: 'Sweet / dessert' },
      { key: 'savory', label: 'Savory' },
      { key: 'comfort_food', label: 'Comfort food' },
    ],
  },
  {
    title: 'Meal type',
    options: [
      { key: 'rice_mains', label: 'Rice & mains' },
      { key: 'noodles', label: 'Noodles' },
      { key: 'snacks_pastries', label: 'Snacks & pastries' },
      { key: 'drinks_coffee', label: 'Drinks & coffee' },
      { key: 'ready_to_eat', label: 'Ready-to-eat' },
      { key: 'groceries', label: 'Groceries' },
    ],
  },
  {
    title: 'Budget & time',
    options: [
      { key: 'under_rm5', label: 'Under RM5' },
      { key: 'half_off_plus', label: '50% off+' },
      { key: 'supper', label: 'Supper' },
    ],
  },
];

export const PREFERENCE_LABELS = Object.fromEntries(
  PREFERENCE_GROUPS.flatMap((group) => group.options.map((option) => [option.key, option.label]))
);

// Keyword rules for chips that depend on the deal's title or category.
const KEYWORDS = {
  sweet: /\b(sweet|dessert|cake|kuih|donut|ice cream|cendol|chocolate)\b/,
  savory: /\b(savory|savoury|goreng|nasi|rice|curry)\b/,
  comfort_food: /\b(comfort|soup|bubur|porridge|nasi|curry)\b/,
  rice_mains: /\b(nasi|rice|mains?)\b/,
  noodles: /\b(noodles?|mee|laksa|kuey teow|bihun|pasta|mee goreng)\b/,
  snacks_pastries: /\b(pastry|pastries|bread|roti|bun|buns|snack|puff|croissant|cookies?|biscuits?|loaf)\b/,
  drinks_coffee: /\b(drinks?|coffee|kopi|teh|tea|juice|beverage)\b/,
  groceries: /\b(grocery|groceries|mart|pantry|pack)\b/,
};

// Category values from the deal form (free text is allowed too).
const CATEGORY_MATCH = {
  ready_to_eat: ['ready-to-eat', 'ready to eat', 'surplus meal'],
  snacks_pastries: ['bakery'],
  groceries: ['near-expiry grocery', 'grocery'],
  rice_mains: ['rice & mains', 'rice and mains'],
};

// Halal is not stored in deal.tags any more. It comes from the deal's own
// halal_choice ('halal' / 'not_halal'), or else from the shop's is_halal flag.
// Backend lists that already add a 'halal' tag are also accepted.
export function isHalalDeal(deal) {
  if (deal.halal_choice === 'halal') return true;
  if (deal.halal_choice === 'not_halal') return false;
  if (typeof deal.is_halal === 'boolean') return deal.is_halal;
  if ((deal.tags || []).includes('halal')) return true;
  return Boolean(deal.vendor?.is_halal ?? deal.vendors?.is_halal);
}

// Returns true if this deal matches one preference key.
export function dealMatchesPreference(deal, key) {
  const title = (deal.title || '').toLowerCase();
  const category = (deal.category || '').toLowerCase();
  const text = `${title} ${category}`;
  const tags = deal.tags || [];

  switch (key) {
    case 'halal':
      return isHalalDeal(deal);
    case 'vegetarian':
      return tags.includes('veg');
    case 'nut_free':
      return tags.includes('no_nuts');
    case 'spicy':
      return tags.includes('spicy');
    case 'under_rm5':
      return Number(deal.current_price) < 5;
    case 'half_off_plus':
      return Number(deal.discount_pct) >= 50;
    case 'no_pork_lard':
    case 'dairy_free':
    case 'supper':
      return false; // no data on deals yet
    default: {
      if ((CATEGORY_MATCH[key] || []).includes(category)) return true;
      const rule = KEYWORDS[key];
      return rule ? rule.test(text) : false;
    }
  }
}

// The preferences a deal matches, out of the student's picks.
export function matchedPreferences(deal, preferences) {
  return (preferences || []).filter((key) => dealMatchesPreference(deal, key));
}

const SUPPORTED_DIETARY_KEYS = new Set(['halal', 'vegetarian', 'nut_free']);
const UNSUPPORTED_KEYS = new Set(['no_pork_lard', 'dairy_free', 'supper']);

// Strict preference filter for "For you":
//   * Any chosen supported dietary tags (halal, vegetarian, nut_free) must all match.
//   * If any matchable taste/meal-type/budget tags were chosen, at least one must match.
export function matchesUserPreferences(deal, preferences) {
  if (!preferences || preferences.length === 0) return true;
  const chosenDietary = preferences.filter((key) => SUPPORTED_DIETARY_KEYS.has(key));
  if (chosenDietary.some((key) => !dealMatchesPreference(deal, key))) {
    return false;
  }
  const chosenOther = preferences.filter(
    (key) => !SUPPORTED_DIETARY_KEYS.has(key) && !UNSUPPORTED_KEYS.has(key)
  );
  if (chosenOther.length > 0) {
    return chosenOther.some((key) => dealMatchesPreference(deal, key));
  }
  return true;
}

const DIETARY_KEYS = PREFERENCE_GROUPS.find((group) => group.title === 'Dietary').options.map(
  (option) => option.key
);

// Stable sort: deals matching more dietary picks (e.g. halal) come first, then
// deals with more matches overall. The rest keep their order.
export function sortByPreferences(deals, preferences) {
  if (!preferences || preferences.length === 0) return deals;
  return deals
    .map((deal, index) => {
      const matches = matchedPreferences(deal, preferences);
      const dietary = matches.filter((key) => DIETARY_KEYS.includes(key)).length;
      return { deal, index, dietary, score: matches.length };
    })
    .sort((a, b) => b.dietary - a.dietary || b.score - a.score || a.index - b.index)
    .map((entry) => entry.deal);
}
