import { Router } from "express";
import { HttpError } from "./auth";
import { prisma } from "./db";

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
compendium.get("/moves", async (req, res) => {
  res.json(await prisma.move.findMany({ include: { type: true }, orderBy: { id: "asc" }, ...page(req.query.offset) }));
});
compendium.get("/items", async (req, res) => {
  res.json(await prisma.item.findMany({ include: { berry: true }, orderBy: { id: "asc" }, ...page(req.query.offset) }));
});
compendium.get("/berries", async (_req, res) => {
  res.json(await prisma.berry.findMany({
    include: { item: true, flavors: { include: { flavor: true } } }, orderBy: { id: "asc" },
  }));
});
compendium.get("/pokemon/:identifier/learnset/:version", async (req, res) => {
  const version = await prisma.gameVersion.findUnique({ where: { identifier: req.params.version } });
  const pokemon = await prisma.pokemon.findUnique({ where: { identifier: req.params.identifier } });
  if (!version || !pokemon) throw new HttpError(404, "Pokémon ou versão não encontrado.");
  res.json(await prisma.learnset.findMany({
    where: { pokemonId: pokemon.id, versionGroupId: version.groupId },
    include: { method: true, move: { include: { type: true } } },
    orderBy: [{ level: "asc" }, { moveId: "asc" }, { id: "asc" }],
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
  const version = await prisma.gameVersion.findUnique({ where: { identifier: req.params.version } });
  if (!version) throw new HttpError(404, "Versão não encontrada.");
  const location = await prisma.versionLocation.findFirst({
    where: { versionId: version.id, location: { identifier: req.params.identifier } },
    include: {
      maps: true, incoming: true, outgoing: true,
      trainerBattles: { include: { trainer: true } },
      location: { include: { areas: { include: { encounters: {
        where: { versionId: version.id }, include: { pokemon: true }, orderBy: { id: "asc" },
      } } } } },
    },
  });
  if (!location) throw new HttpError(404, "Local sem registro nessa versão.");
  res.json(location);
});
compendium.get("/versions/:version/trainers", async (req, res) => {
  res.json(await prisma.trainerBattle.findMany({
    where: { version: { identifier: req.params.version } },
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
    where: { identifier: req.params.identifier }, include: { type: true, machines: true },
  });
  if (!move) throw new HttpError(404, "Golpe não encontrado.");
  res.json(move);
});

compendium.get("/items/:identifier", async (req, res) => {
  const item = await prisma.item.findUnique({
    where: { identifier: req.params.identifier },
    include: { berry: { include: { flavors: { include: { flavor: true } } } }, machines: true },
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
