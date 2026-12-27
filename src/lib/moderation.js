// src/lib/moderation.js 
const BANNED = [
  "porn", "porno", "escort", "cocaine", "heroine", "cannabis", "drogue",
  "arme a feu", "firearm", "connard", "connasse", "encule", "salope", "pute",
  "nique", "fuck", "bitch", "asshole",
];

const normalize = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export const hasBannedWords = (...texts) => {
  const all = normalize(texts.join(" "));
  return BANNED.some((w) => new RegExp(`(^|[^a-z])${w}s?([^a-z]|$)`).test(all));
};