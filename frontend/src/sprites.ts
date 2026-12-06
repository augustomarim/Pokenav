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

export function gameSprite(pokemonId: number, game: string, generation: number, back = false) {
  const inEra = pokemonId <= (LAST_IN_GENERATION[generation] ?? 0);
  const folder = FOLDERS[game]?.[0];
  if (!inEra || !folder) return back ? `${POKEMON}/back/${pokemonId}.png` : `${POKEMON}/${pokemonId}.png`;
  if (!back) return `${POKEMON}/versions/${folder}/${pokemonId}.png`;
  const backFolder = BACK_FALLBACK[folder] ?? (FOLDERS[game]?.[1] ? folder : undefined);
  return backFolder ? `${POKEMON}/versions/${backFolder}/back/${pokemonId}.png` : `${POKEMON}/back/${pokemonId}.png`;
}

/** Card/grid sprite: era pixel art when the game has it, otherwise the HOME render. */
export function contextSprite(pokemonId: number, game: string, generation: number, shiny = false) {
  const pixel = hasPixelSprites(game, generation) && pokemonId <= (LAST_IN_GENERATION[generation] ?? 0);
  if (!shiny) return pixel ? gameSprite(pokemonId, game, generation) : homeRender(pokemonId);
  const folder = FOLDERS[game]?.[0];
  return pixel && generation >= 2 && folder ? `${POKEMON}/versions/${folder}/shiny/${pokemonId}.png` : `${POKEMON}/other/home/shiny/${pokemonId}.png`;
}
export const itemSprite = (identifier: string) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/${identifier}.png`;

export const homeRender = (pokemonId: number) => `${POKEMON}/other/home/${pokemonId}.png`;
export const showdownAnimated = (pokemonId: number, back = false) =>
  `${POKEMON}/other/showdown/${back ? "back/" : ""}${pokemonId}.gif`;
export const partyIcon = (pokemonId: number) => `${POKEMON}/versions/generation-vii/icons/${pokemonId}.png`;

/** Classic cries exist for older species; games up to generation 5 play those. */
export const cryUrl = (pokemonId: number, generation: number) =>
  `${CRIES}/${generation <= 5 ? "legacy" : "latest"}/${pokemonId}.ogg`;
export const latestCryUrl = (pokemonId: number) => `${CRIES}/latest/${pokemonId}.ogg`;
