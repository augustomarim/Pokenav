// Media for a Pokémon in the context of the selected game. Everything is hotlinked on demand:
// sprites from the PokeAPI/sprites repo on GitHub (jsDelivr refuses parts of that repo),
// cries from the small PokeAPI/cries repo through jsDelivr, animations from Pokémon Showdown.
const POKEMON = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon";
const CRIES = "https://cdn.jsdelivr.net/gh/PokeAPI/cries@main/cries/pokemon";

/** Highest national number with a sprite in each generation's games. */
const LAST_IN_GENERATION = [0, 151, 251, 386, 493, 649, 721, 809];

/** Sprite folder per game, and whether that folder has back sprites. */
const FOLDERS: Record<string, [string, boolean]> = {
  red: ["generation-i/red-blue/transparent", true], blue: ["generation-i/red-blue/transparent", true],
  "red-japan": ["generation-i/red-blue/transparent", true], "green-japan": ["generation-i/red-blue/transparent", true],
  "blue-japan": ["generation-i/red-blue/transparent", true], yellow: ["generation-i/yellow/transparent", true],
  gold: ["generation-ii/gold/transparent", true], silver: ["generation-ii/silver/transparent", true],
  crystal: ["generation-ii/crystal/transparent", true],
  ruby: ["generation-iii/ruby-sapphire", true], sapphire: ["generation-iii/ruby-sapphire", true],
  emerald: ["generation-iii/emerald", false], firered: ["generation-iii/firered-leafgreen", true],
  leafgreen: ["generation-iii/firered-leafgreen", true], colosseum: ["generation-iii/emerald", false],
  xd: ["generation-iii/emerald", false],
  diamond: ["generation-iv/diamond-pearl", true], pearl: ["generation-iv/diamond-pearl", true],
  platinum: ["generation-iv/platinum", true], heartgold: ["generation-iv/heartgold-soulsilver", true],
  soulsilver: ["generation-iv/heartgold-soulsilver", true],
  black: ["generation-v/black-white", true], white: ["generation-v/black-white", true],
  "black-2": ["generation-v/black-white", true], "white-2": ["generation-v/black-white", true],
  x: ["generation-vi/x-y", false], y: ["generation-vi/x-y", false],
  "omega-ruby": ["generation-vi/omegaruby-alphasapphire", false], "alpha-sapphire": ["generation-vi/omegaruby-alphasapphire", false],
};
/** Emerald has no back sprites of its own; Ruby/Sapphire's are the same art. */
const BACK_FALLBACK: Record<string, string> = { "generation-iii/emerald": "generation-iii/ruby-sapphire" };

export type SpriteStyle = "pixel" | "home" | "animated";

/** True when the game has era-correct 2D sprites (generations 1–6; later games are 3D only). */
export function hasPixelSprites(game: string, generation: number) {
  return generation <= 6 && game in FOLDERS;
}

/** Shiny Pokémon arrived in generation 2; the generation 1 sprite folders have no shiny art. */
export const hasShinyPixel = (generation: number) => generation >= 2;

export function gameSprite(pokemonId: number, game: string, generation: number, back = false, shiny = false) {
  const inEra = pokemonId <= (LAST_IN_GENERATION[generation] ?? 0);
  const folder = FOLDERS[game]?.[0];
  const tone = shiny ? "shiny/" : "";
  if (!inEra || !folder || (shiny && !hasShinyPixel(generation))) {
    return back ? `${POKEMON}/back/${tone}${pokemonId}.png` : `${POKEMON}/${tone}${pokemonId}.png`;
  }
  if (!back) return `${POKEMON}/versions/${folder}/${tone}${pokemonId}.png`;
  const backFolder = BACK_FALLBACK[folder] ?? (FOLDERS[game]?.[1] ? folder : undefined);
  return backFolder ? `${POKEMON}/versions/${backFolder}/back/${tone}${pokemonId}.png` : `${POKEMON}/back/${tone}${pokemonId}.png`;
}

/** Card/grid image: always the Pokémon HOME 3D render (the same art in every game). */
export function contextSprite(pokemonId: number, _game?: string, _generation?: number, shiny = false) {
  return homeRender(pokemonId, shiny);
}
/** PokeAPI item pictures that load but are scrambled noise; the Let's Go candies reuse their "L" art. */
const SCRAMBLED_ITEMS: Record<string, string | null> = {
  "health-candy": "health-candy-l", "mighty-candy": "mighty-candy-l", "tough-candy": "tough-candy-l",
  "smart-candy": "smart-candy-l", "courage-candy": "courage-candy-l", "quick-candy": "quick-candy-l",
  "pewter-crunchies": null, tm40: null,
};
export const itemSprite = (identifier: string) => {
  const art = identifier in SCRAMBLED_ITEMS ? SCRAMBLED_ITEMS[identifier] : identifier;
  return art ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${art}.png` : MISSING;
};

export const homeRender = (pokemonId: number, shiny = false) => `${POKEMON}/other/home/${shiny ? "shiny/" : ""}${pokemonId}.png`;
export const showdownAnimated = (pokemonId: number, back = false, shiny = false) =>
  `${POKEMON}/other/showdown/${back ? "back/" : ""}${shiny ? "shiny/" : ""}${pokemonId}.gif`;
/** Generation 7 party icons stop at Melmetal (809); newer Pokémon use the HOME render. */
export const partyIcon = (pokemonId: number) => pokemonId > 809 && pokemonId < 10000
  ? `${POKEMON}/other/home/${pokemonId}.png` : `${POKEMON}/versions/generation-vii/icons/${pokemonId}.png`;

/** Classic cries exist for older species; games up to generation 5 play those. */
export const cryUrl = (pokemonId: number, generation: number) =>
  `${CRIES}/${generation <= 5 ? "legacy" : "latest"}/${pokemonId}.ogg`;
export const latestCryUrl = (pokemonId: number) => `${CRIES}/latest/${pokemonId}.ogg`;

/* ---------- broken images ---------- */
// PokeAPI does not have every picture: party icons stop at generation 7, newer items and some forms
// have no art. A single capture listener walks each broken <img> down a fallback chain and ends on
// a neutral placeholder instead of the browser's broken-image box.
const MISSING = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="none" stroke="#8A94A6" stroke-width="2.5"/>' +
  '<path d="M4 16h24" stroke="#8A94A6" stroke-width="2.5"/><circle cx="16" cy="16" r="4" fill="#fff" stroke="#8A94A6" stroke-width="2.5"/></svg>');

export function fallbackImage(src: string): string | null {
  if (src.startsWith("data:")) return null;
  let match = src.match(/\/sprites\/pokemon\/versions\/generation-vii\/icons\/(\d+)\.png$/);
  if (match) return `${POKEMON}/other/home/${match[1]}.png`;
  match = src.match(/\/sprites\/pokemon\/(?:versions\/.+\/|other\/showdown\/)?(?:back\/)?shiny\/(\d+)\.(?:png|gif)$/);
  if (match) return `${POKEMON}/other/home/shiny/${match[1]}.png`;
  match = src.match(/\/sprites\/pokemon\/other\/home\/shiny\/(\d+)\.png$/);
  if (match) return `${POKEMON}/other/home/${match[1]}.png`;
  match = src.match(/\/sprites\/pokemon\/other\/home\/(\d+)\.png$/);
  if (match) return `${POKEMON}/other/official-artwork/${match[1]}.png`;
  match = src.match(/\/sprites\/pokemon\/other\/official-artwork\/(\d+)\.png$/);
  if (match) return `${POKEMON}/${match[1]}.png`;
  match = src.match(/\/sprites\/pokemon\/(?:versions\/.+\/|other\/showdown\/(?:back\/)?|back\/)(\d+)\.(?:png|gif)$/);
  if (match) return `${POKEMON}/other/home/${match[1]}.png`;
  match = src.match(/\/sprites\/pokemon\/(\d+)\.png$/);
  if (match) return `${POKEMON}/other/home/${match[1]}.png`;
  match = src.match(/\/sprites\/items\/(.+)--(?:held|bag)\.png$/);
  if (match) return itemSprite(match[1]);
  return MISSING;
}

export function installImageFallback() {
  window.addEventListener("error", (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement)) return;
    // Remember every URL already tried so the chain (HOME → artwork → default → HOME…) cannot loop.
    const tried = (image.dataset.tried ?? "").split(" ").filter(Boolean);
    let next = fallbackImage(image.currentSrc || image.src);
    if (!next) return;
    if (tried.includes(next)) next = MISSING;
    image.dataset.tried = [...tried, image.currentSrc || image.src].join(" ");
    if (next === MISSING) image.classList.add("img-missing");
    else image.style.imageRendering = "auto";
    image.src = next;
  }, true);
}
