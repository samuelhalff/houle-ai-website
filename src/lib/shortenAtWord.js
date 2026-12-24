/**
 * Shortens a label to at most `max` characters (ellipsis included) without
 * cutting a word in half. Labels that fit are returned unchanged.
 * Plain CommonJS so scripts/ui-guards.test.js can test it directly.
 *
 * @param {string} label
 * @param {number} max
 * @returns {string}
 */
function shortenAtWord(label, max) {
  const text = String(label || "").trim();
  if (!max || max <= 0 || text.length <= max) return text;
  const room = text.slice(0, max - 1);
  const lastSpace = room.lastIndexOf(" ");
  // A single very long word: keep it whole rather than splitting it.
  if (lastSpace <= 0) return text;
  return room.slice(0, lastSpace).replace(/[\s,;:.–—-]+$/u, "") + "…";
}

module.exports = { shortenAtWord };
