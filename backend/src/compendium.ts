import { gameFamily } from "./game-expansions";
import { Router } from 'express';
import { TrainerRole } from '../generated/prisma/enums';
import { HttpError } from "./auth";
import { prisma } from "./db";
import { Dex } from "@pkmn/dex";

export const compendium = Router();

function page(offset: unknown) {
  if (offset === undefined) return { skip: 0, take: 50 };
  if (typeof offset !== "string" || !/^\d{1,6}$/.test(offset)) throw new HttpError(400, "Offset inválido.");
  return { skip: Number(offset), take: 50 };
}

compendium.get("/pokemon", async (req, res) => {
  const search = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : undefined;
  res.json(await prisma.species.findMany({
    where: search ? { identifier: { contains: search, mode: "insensitive" } } : undefined,
    orderBy: { id: "asc" }, ...page(req.query.offset),
  }));
});
const searchOf = (value: unknown) => typeof value === "string" && value.trim() ? value.trim().slice(0, 80) : undefined;
function generationOf(value: unknown) {
  const generation = Number(value);
  return Number.isInteger(generation) && generation >= 1 && generation <= 9 ? generation : undefined;
}
/** Items and abilities have no debut column; one exists in a generation once its games describe it.
 *  The catalog has no generation 1–2 descriptions, so those games keep the full list. */
function describedBy(value: unknown) {
  const upTo = generationOf(value);
  // Colosseum/XD rows are skipped: the source tags some later descriptions with those games.
  return upTo && upTo >= 3 ? { descriptions: { some: { versionGroup: {
    generationId: { lte: upTo }, identifier: { notIn: ["colosseum", "xd"] } } } } } : {};
}
const describedIn = { orderBy: [{ versionGroupId: "asc" as const }, { language: "asc" as const }],
  include: { versionGroup: { select: { identifier: true, generationId: true } } } };

compendium.get("/moves", async (req, res) => {
  const search = searchOf(req.query.q);
  const type = searchOf(req.query.type);
  const upTo = generationOf(req.query.upTo);
  const moves = await prisma.move.findMany({
    where: {
      identifier: search ? { contains: search.replace(/\s+/g, "-"), mode: "insensitive" } : undefined,
      type: type ? { identifier: type } : undefined,
      generationId: upTo ? { lte: upTo } : undefined,
    },
    include: { type: true }, orderBy: { identifier: "asc" }, ...page(req.query.offset),
  });
  const dex = Dex.forGen((upTo ?? 9) as 1);
  res.json(moves.map((move) => {
    const data = dex.moves.get(move.identifier.replace(/-/g, ""));
    return { ...move, category: data.exists ? data.category : null };
  }));
});
compendium.get("/items", async (req, res) => {
  const categories = searchOf(req.query.category)?.split(",").slice(0, 10);
  const search = searchOf(req.query.q);
  res.json(await prisma.item.findMany({
    where: {
      ...describedBy(req.query.upTo),
      category: categories ? { identifier: { in: categories } } : undefined,
      identifier: search ? { contains: search, mode: "insensitive" } : undefined,
      // held=1: things a Pokémon can hold; drops bag-only duplicates and unused entries.
      ...(req.query.held === "1" ? { NOT: [{ identifier: { endsWith: "--bag" } }, { category: { identifier: "unused" } }] } : {}),
    },
    include: { berry: true, category: true }, orderBy: { id: "asc" }, ...page(req.query.offset),
  }));
});
compendium.get("/berries", async (_req, res) => {
  res.json(await prisma.berry.findMany({
    include: { item: true, flavors: { include: { flavor: true } } }, orderBy: { id: "asc" },
  }));
});
compendium.get("/pokemon/:identifier/learnset/:version", async (req, res) => {
  const version = await prisma.gameVersion.findUnique({ where: { identifier: req.params.version }, include: { group: true } });
  const pokemon = await prisma.pokemon.findUnique({ where: { identifier: req.params.identifier } });
  if (!version || !pokemon) throw new HttpError(404, "Pokémon ou versão não encontrado.");
  const moves = Dex.forGen(Math.min(version.group.generationId, 9) as 1);
  const learnset = await prisma.learnset.findMany({
    where: {
      pokemonId: pokemon.id,
      ...(req.query.includeDlc === "1"
        ? { versionGroup: { identifier: { in: gameFamily(version.group.identifier) } } }
        : { versionGroupId: version.groupId }),
    },
    include: { method: true, move: { include: { type: true } } },
    orderBy: [{ level: "asc" }, { moveId: "asc" }, { id: "asc" }],
  });
  // Physical/Special/Status isn't in the catalog tables; @pkmn/dex knows it per generation.
  res.json(learnset.map((entry) => {
    const data = moves.moves.get(entry.move.identifier.replace(/-/g, ""));
    return { ...entry, category: data.exists ? data.category : null };
  }));
});
compendium.get("/versions/:version/locations", async (req, res) => {
  res.json(await prisma.versionLocation.findMany({
    where: { version: { identifier: req.params.version } },
    include: { location: { include: { region: true } } },
    orderBy: { locationId: "asc" }, ...page(req.query.offset),
  }));
});
compendium.get("/versions/:version/locations/:identifier", async (req, res) => {
  const version = await prisma.gameVersion.findUnique({ where: { identifier: req.params.version }, include: { group: true } });
  if (!version) throw new HttpError(404, "Versão não encontrada.");
  const location = await prisma.versionLocation.findFirst({
    where: { versionId: version.id, location: { identifier: req.params.identifier } },
    include: {
      maps: true, incoming: true, outgoing: true,
      trainerBattles: { include: { trainer: true } },
      location: { include: { areas: { include: { encounters: {
        where: { versionId: version.id }, orderBy: { id: "asc" },
        include: { pokemon: { include: {
          types: { include: { type: true }, orderBy: { slot: "asc" } },
          typeHistory: { include: { type: true }, orderBy: [{ throughGenerationId: "asc" }, { slot: "asc" }] },
        } } },
      } } } } },
    },
  });
  if (!location) throw new HttpError(404, "Local sem registro nessa versão.");
  res.json(location);
});
compendium.get("/versions/:version/trainers", async (req, res) => {
  const role = req.query.role;
  if (role !== undefined && (typeof role !== "string" || !Object.hasOwn(TrainerRole, role))) {
    throw new HttpError(400, "Função de treinador inválida.");
  }
  res.json(await prisma.trainerBattle.findMany({
    where: { version: { identifier: req.params.version }, role: role as TrainerRole | undefined },
    include: { trainer: true }, orderBy: { id: "asc" }, ...page(req.query.offset),
  }));
});
compendium.get("/versions/:version/maps", async (req, res) => {
  res.json(await prisma.mapAsset.findMany({
    where: { version: { identifier: req.params.version } },
    orderBy: { id: "asc" }, ...page(req.query.offset),
  }));
});


compendium.get("/moves/:identifier", async (req, res) => {
  const move = await prisma.move.findUnique({
    where: { identifier: req.params.identifier }, include: { type: true, machines: true, descriptions: describedIn },
  });
  if (!move) throw new HttpError(404, "Golpe não encontrado.");
  res.json(move);
});

compendium.get("/items/:identifier", async (req, res) => {
  const item = await prisma.item.findUnique({
    where: { identifier: req.params.identifier },
    include: { category: true, berry: { include: { flavors: { include: { flavor: true } } } }, machines: true, descriptions: describedIn },
  });
  if (!item) throw new HttpError(404, "Item não encontrado.");
  res.json(item);
});

compendium.get("/versions/:version/trainers/:battleId", async (req, res) => {
  const battle = await prisma.trainerBattle.findFirst({
    where: { id: req.params.battleId, version: { identifier: req.params.version } },
    include: { trainer: true, versionLocation: { include: { location: true } }, party: {
      orderBy: { slot: "asc" },
      include: { pokemon: true, ability: true, item: true, nature: true,
        moves: { orderBy: { slot: "asc" }, include: { move: true } } },
    } },
  });
  if (!battle) throw new HttpError(404, "Batalha não encontrada.");
  res.json(battle);
});

compendium.get("/item-categories", async (_req, res) => {
  res.json(await prisma.itemCategory.findMany({ orderBy: { identifier: "asc" } }));
});

compendium.get("/abilities", async (req, res) => {
  const search = searchOf(req.query.q);
  res.json(await prisma.ability.findMany({
    where: { ...describedBy(req.query.upTo), identifier: search ? { contains: search.replace(/s+/g, "-"), mode: "insensitive" } : undefined },
    orderBy: { identifier: "asc" }, ...page(req.query.offset),
  }));
});

compendium.get("/abilities/:identifier", async (req, res) => {
  const ability = await prisma.ability.findUnique({
    where: { identifier: req.params.identifier },
    include: { descriptions: describedIn, pokemon: {
      where: { pokemon: { isDefault: true } }, orderBy: { pokemonId: "asc" },
      select: { isHidden: true, pokemon: { select: { id: true, identifier: true, species: { select: { generationId: true } } } } },
    } },
  });
  if (!ability) throw new HttpError(404, "Habilidade não encontrada.");
  res.json(ability);
});

compendium.get("/regions", async (_req, res) => {
  res.json(await prisma.region.findMany({ include: { pokedexes: true }, orderBy: { id: "asc" } }));
});

compendium.get("/pokedexes/:identifier", async (req, res) => {
  const pokedex = await prisma.pokedex.findUnique({
    where: { identifier: req.params.identifier },
    include: {
      region: true, groups: { include: { versions: true } },
      entries: { include: { species: true }, orderBy: { number: "asc" }, ...page(req.query.offset) },
    },
  });
  if (!pokedex) throw new HttpError(404, "Pokédex não encontrada.");
  res.json(pokedex);
});

compendium.get("/pokemon/:identifier/history", async (req, res) => {
  const pokemon = await prisma.pokemon.findUnique({
    where: { identifier: req.params.identifier },
    include: {
      statHistory: { include: { stat: true }, orderBy: [{ throughGenerationId: "asc" }, { statId: "asc" }] },
      typeHistory: { include: { type: true }, orderBy: [{ throughGenerationId: "asc" }, { slot: "asc" }] },
      abilityHistory: { include: { ability: true }, orderBy: [{ throughGenerationId: "asc" }, { slot: "asc" }] },
      stats: { include: { stat: true } }, types: { include: { type: true } },
      abilities: { include: { ability: true } },
    },
  });
  if (!pokemon) throw new HttpError(404, "Variedade não encontrada.");
  res.json(pokemon);
});

const regionalOrigins: Record<string, readonly [number, number]> = {
  kanto: [1, 151], johto: [152, 251], hoenn: [252, 386], sinnoh: [387, 493],
  unova: [494, 649], kalos: [650, 721], alola: [722, 807],
  galar: [810, 898], hisui: [899, 905], paldea: [906, 1010],
};

compendium.get("/catalog/pokemon", async (req, res) => {
  const { q, type, dex, origin, offset, upTo } = req.query;
  const lastGeneration = typeof upTo === "string" && /^[1-9]$/.test(upTo) ? Number(upTo) : undefined;
  const query = typeof q === "string" ? q.trim().slice(0, 80) : "";
  const number = /^\d{1,6}$/.test(query) ? Number(query) : undefined;
  const dexIdentifier = typeof dex === "string" && dex ? dex : undefined;
  const typeIdentifier = typeof type === "string" && type ? type : undefined;
  // The Pokédex grid asks for everything at once (about 1,000 small rows); other callers page by 50.
  const pagination = req.query.limit === "all" ? { skip: 0, take: 2000 } : page(offset);
  const region = typeof origin === "string" && origin ? origin : undefined;
  const boundaries = region && Object.hasOwn(regionalOrigins, region) ? regionalOrigins[region] : undefined;
  if (region && !boundaries) throw new HttpError(400, "Região de origem sem classificação.");
  const where = {
    identifier: query && number === undefined ? { contains: query, mode: "insensitive" as const } : undefined,
    id: boundaries ? { gte: boundaries[0], lte: boundaries[1], equals: dexIdentifier ? undefined : number } : number !== undefined && !dexIdentifier ? number : undefined,
    pokemon: typeIdentifier ? { some: { isDefault: true, types: { some: { type: { identifier: typeIdentifier } } } } } : undefined,
    generationId: lastGeneration ? { lte: lastGeneration } : undefined,
  };
  const select = {
    id: true, identifier: true, generationId: true,
    pokemon: { where: { isDefault: true }, select: {
      id: true, identifier: true, types: { select: { type: { select: { identifier: true } } }, orderBy: { slot: "asc" as const } },
    } },
  };
  if (dexIdentifier) {
    // Regional Pokédex: ordered (and searched) by the regional number.
    const entryWhere = { pokedex: { identifier: dexIdentifier }, number, species: where };
    const [total, rows] = await Promise.all([
      prisma.dexEntry.count({ where: entryWhere }),
      prisma.dexEntry.findMany({ where: entryWhere, orderBy: { number: "asc" }, ...pagination, select: { number: true, species: { select } } }),
    ]);
    const entries = rows.map((row) => ({ ...row.species, dexEntries: [{ number: row.number }] }));
    res.json({ total, offset: pagination.skip, limit: pagination.take, entries });
    return;
  }
  const [total, entries] = await Promise.all([
    prisma.species.count({ where }),
    prisma.species.findMany({ where, orderBy: { id: "asc" }, ...pagination, select }),
  ]);
  res.json({ total, offset: pagination.skip, limit: pagination.take, entries });
});

compendium.get("/types", async (_req, res) => {
  res.json(await prisma.type.findMany({ where: { id: { lte: 18 } }, orderBy: { id: "asc" } }));
});

compendium.get("/natures", async (_req, res) => {
  res.json(await prisma.nature.findMany({ orderBy: { identifier: "asc" } }));
});

compendium.get("/catalog/origins", async (_req, res) => {
  res.json(await prisma.region.findMany({
    where: { identifier: { in: Object.keys(regionalOrigins) } }, orderBy: { id: "asc" },
  }));
});

compendium.get("/versions/:version/pokedexes", async (req, res) => {
  const version = await prisma.gameVersion.findUnique({
    where: { identifier: req.params.version },
    select: { group: { select: { pokedexes: {
      orderBy: { id: "asc" },
      select: { id: true, identifier: true, region: { select: { identifier: true } } },
    } } } },
  });
  if (!version) throw new HttpError(404, "Versão não encontrada.");
  res.json(version.group.pokedexes);
});
