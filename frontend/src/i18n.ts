// Interface language. Every visible string is written as tr("português", "English").
// Changing the language reloads the page, so module-level labels (maps, constants) pick it up too.
// Game texts and Pokémon, move and item names come from the database and do not change.
export type Lang = "pt" | "en";

const KEY = "pokenav-lang";

function initial(): Lang {
  try { return localStorage.getItem(KEY) === "en" ? "en" : "pt"; } catch { return "pt"; }
}

export const lang: Lang = initial();
document.documentElement.lang = lang === "en" ? "en" : "pt-BR";

export const tr = (pt: string, en: string) => (lang === "en" ? en : pt);

export function setLang(next: Lang) {
  if (next === lang) return;
  try { localStorage.setItem(KEY, next); } catch { /* private mode: keep the current language */ }
  location.reload();
}

/** Formats numbers and dates in the interface language. */
export const locale = lang === "en" ? "en-US" : "pt-BR";
