// Writes the "About this deal" line on the deal page from the deal's tags and halal status.
// Tags are declared by vendors and are not verified by Munchi, so allergy wording
// always tells the student to check with the vendor.

export function describeDeal(deal) {
  const tags = deal.tags || [];
  const halal = deal.is_halal === true || tags.includes('halal');
  const notHalal = deal.is_halal === false;

  const parts = [];
  if (halal) parts.push('Halal-friendly 🌙');
  if (notHalal) parts.push('Not halal, so check before you order 🚫');
  if (tags.includes('veg')) parts.push('Meat-free 🌿');
  if (tags.includes('no_nuts')) parts.push('No nuts 🥜');
  if (tags.includes('spicy')) parts.push("Brace yourself, it's spicy 🌶️");

  if (parts.length === 0) {
    return "Good food that would otherwise go to waste. Grab it while it's fresh.";
  }
  return `Good to know: ${parts.join(' · ')}.`;
}
