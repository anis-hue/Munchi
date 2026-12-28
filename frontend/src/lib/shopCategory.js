// Shop categories. Must match the database rule vendors_category_check.
export const SHOP_CATEGORIES = [
  { key: 'cafe', label: 'Cafe', icon: 'coffee-outline' },
  { key: 'coop_mart', label: 'Co-op mart', icon: 'store-outline' },
  { key: 'stall', label: 'Stall', icon: 'food-outline' },
];

// "coop_mart" -> "Co-op mart" (unknown values are shown as they are).
export function categoryLabel(key) {
  return SHOP_CATEGORIES.find((c) => c.key === key)?.label ?? key;
}
