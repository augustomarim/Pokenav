import { translateProblem } from "./validator-pt";
import { Router } from "express";
import { Dex as CatalogDex } from "@pkmn/dex";
import { Dex, TeamValidator, type PokemonSet } from "@pkmn/sim";
import { activeSession, HttpError } from "./auth";
import { prisma } from "./db";

export const competitive = Router();

const groupMods: Record<string, `gen${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`> = {
  "red-blue": "gen1", yellow: "gen1", "red-green-japan": "gen1", "blue-japan": "gen1",
  "gold-silver": "gen2", crystal: "gen2", emerald: "gen3",
  platinum: "gen4", "heartgold-soulsilver": "gen4", "black-2-white-2": "gen5",
  "omega-ruby-alpha-sapphire": "gen6", "ultra-sun-ultra-moon": "gen7",
  "sword-shield": "gen8", "the-crown-tundra": "gen8",
  "scarlet-violet": "gen9", "the-indigo-disk": "gen9",
};
const supported = ["ou", "ubers", "uu", "ru", "nu", "pu", "zu", "lc", "monotype", "doublesou", "doublesuu", "doublesubers"];

function formatsFor(group: string) {
  const mod = groupMods[group];
  if (!mod || !Object.hasOwn(groupMods, group)) return [];
  return supported.map((suffix) => Dex.formats.get(mod + suffix)).filter((format) => format.exists && format.mod === mod);
}

export function acceptsFormat(group: string, value: string) {
  return formatsFor(group).some((format) => format.id === value);
}

async function versionFor(identifier: string) {
  const version = await prisma.gameVersion.findUnique({
    where: { identifier }, include: { group: true },
  });
  if (!version) throw new HttpError(404, "Versão não encontrada.");
  return version;
}

function resolveSpecies<T extends { exists: boolean; num: number }>(
  lookup: (name: string) => T,
  pokemon: { identifier: string; isDefault: boolean; species: { id: number; identifier: string } },
) {
  const direct = lookup(pokemon.identifier);
  if (direct.exists && direct.num === pokemon.species.id) return direct;
  if (pokemon.isDefault) {
    const base = lookup(pokemon.species.identifier);
    if (base.exists && base.num === pokemon.species.id) return base;
  }
  return null;
}

competitive.get("/versions/:version/formats", async (req, res) => {
  const version = await versionFor(req.params.version);
  res.json(formatsFor(version.group.identifier).map((format) => ({
    id: format.id, name: format.name, battleType: format.gameType, generation: version.group.generationId,
    source: "Pokémon Showdown",
  })));
});

competitive.get("/versions/:version/tiers", async (req, res) => {
  const version = await versionFor(req.params.version);
  const raw = req.query.pokemon;
  if (typeof raw !== "string" || raw.length > 3000) throw new HttpError(400, "Informe os Pokémon separados por vírgula.");
  const identifiers = [...new Set(raw.split(","))];
  if (identifiers.length > 100 || identifiers.some((value) => !/^[a-z0-9][a-z0-9-]{0,79}$/.test(value))) {
    throw new HttpError(400, "Informe até 100 identificadores válidos.");
  }
  const mod = formatsFor(version.group.identifier).length ? groupMods[version.group.identifier] : undefined;
  const dex = mod ? CatalogDex.mod(mod) : null;
  const pokemon = await prisma.pokemon.findMany({
    where: { identifier: { in: identifiers } }, include: { species: true },
  });
  const byIdentifier = new Map(pokemon.map((entry) => [entry.identifier, entry]));
  res.json({
    version: version.identifier, generation: version.group.generationId, source: "Pokémon Showdown",
    tiers: identifiers.map((identifier) => {
      const entry = byIdentifier.get(identifier);
      const data = dex && entry ? resolveSpecies((name) => dex.species.get(name), entry) : null;
      return {
        identifier, singles: data && !data.isNonstandard ? data.tier || null : null,
        doubles: data && !data.isNonstandard && version.group.generationId >= 3 ? data.doublesTier || null : null,
      };
    }),
  });
});

const statKeys = ["hp", "atk", "def", "spa", "spd", "spe"] as const;

competitive.post("/teams/:teamId/validate", async (req, res) => {
  const { userId } = await activeSession(req);
  const team = await prisma.team.findFirst({
    where: { id: req.params.teamId, ownerId: userId },
    include: {
      version: { include: { group: true } },
      members: { orderBy: { slot: "asc" }, include: {
        pokemon: { include: { species: true } }, ability: true, item: true, nature: true, stats: true,
        moves: { orderBy: { slot: "asc" }, include: { move: true } },
      } },
    },
  });
  if (!team) throw new HttpError(404, "Time não encontrado.");
  if (!team.formatId || !acceptsFormat(team.version.group.identifier, team.formatId)) {
    throw new HttpError(422, "Escolha um formato competitivo compatível para validar.");
  }
  const validator = TeamValidator.get(team.formatId);
  const problems: string[] = [];
  const sets: PokemonSet[] = [];
  for (const member of team.members) {
    const species = resolveSpecies((name) => validator.dex.species.get(name), member.pokemon);
    if (!species) {
      problems.push(`Slot ${member.slot}: a variedade ${member.pokemon.identifier} não foi identificada no Showdown.`);
      continue;
    }
    const evs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    const ivs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };
    for (const stat of member.stats) {
      const key = statKeys[stat.statId - 1];
      if (key && stat.ev !== null) evs[key] = stat.ev;
      if (key && stat.iv !== null) ivs[key] = stat.iv;
    }
    sets.push({
      name: member.nickname ?? species.name,
      species: species.name,
      item: member.item?.identifier.replace(/--(held|bag)$/, "") ?? "",
      ability: member.ability?.identifier ?? species.abilities[0] ?? "",
      nature: member.nature?.identifier ?? "",
      moves: member.moves.map(({ move }) => move.identifier),
      level: member.level ?? 100, shiny: member.shiny,
      gender: member.gender === "MALE" ? "M" : member.gender === "FEMALE" ? "F" :
        member.gender === "GENDERLESS" ? "N" : "",
      evs, ivs,
    });
  }
  if (!problems.length) problems.push(...(validator.validateTeam(sets) ?? []).map(translateProblem));
  res.json({ formatId: team.formatId, valid: problems.length === 0, problems });
});

