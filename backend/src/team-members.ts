import { gameFamily } from "./game-expansions";
import { Router } from "express";
import { activeSession, HttpError } from "./auth";
import { prisma } from "./db";

export const teamMembers = Router();
/** Pokéballs a member can be shown in, with the generation each first appears. */
const BALLS: Record<string, { from: number; absentIn?: number[] }> = {
  "poke-ball": { from: 1 }, "great-ball": { from: 1 }, "ultra-ball": { from: 1 }, "master-ball": { from: 1 }, "safari-ball": { from: 1 },
  "fast-ball": { from: 2, absentIn: [3, 5] }, "level-ball": { from: 2, absentIn: [3, 5] }, "lure-ball": { from: 2, absentIn: [3, 5] },
  "heavy-ball": { from: 2, absentIn: [3, 5] }, "love-ball": { from: 2, absentIn: [3, 5] }, "friend-ball": { from: 2, absentIn: [3, 5] },
  "moon-ball": { from: 2, absentIn: [3, 5] }, "net-ball": { from: 3 }, "dive-ball": { from: 3 }, "nest-ball": { from: 3 },
  "repeat-ball": { from: 3 }, "timer-ball": { from: 3 }, "luxury-ball": { from: 3 }, "premier-ball": { from: 3 },
  "dusk-ball": { from: 4 }, "heal-ball": { from: 4 }, "quick-ball": { from: 4 }, "cherish-ball": { from: 4 },
  "dream-ball": { from: 5 }, "beast-ball": { from: 7 },
};
const detail = {
  members: {
    orderBy: { slot: "asc" as const },
    include: { pokemon: { include: { species: true } }, stats: true, item: true, ability: true, nature: true,
      moves: { orderBy: { slot: "asc" as const }, include: { move: { include: { type: true } } } } },
  },
};

function integer(value: unknown, min: number, max: number, field: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new HttpError(400, `Valor inválido para ${field}.`);
  }
  return value;
}
const id = (value: unknown, field: string) => integer(value, 1, 2147483647, field);
const optionalId = (value: unknown, field: string) => value == null ? null : id(value, field);

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "Informe um objeto JSON.");
  }
  return value as Record<string, unknown>;
}

teamMembers.get("/:teamId", async (req, res) => {
  const { userId } = await activeSession(req);
  const team = await prisma.team.findFirst({
    where: { id: req.params.teamId, ownerId: userId },
    include: detail,
  });
  if (!team) throw new HttpError(404, "Time não encontrado.");
  res.json(team);
});

teamMembers.put("/:teamId/members/:slot", async (req, res) => {
  const { userId } = await activeSession(req);
  const slot = integer(Number(req.params.slot), 1, 6, "slot");
  const { pokemonId: rawId, nickname, level, gender, shiny, ball, abilityId, itemId, natureId,
    moveIds = [], stats = [] } = record(req.body);
  if (nickname != null && (typeof nickname !== "string" || nickname.length > 40)) {
    throw new HttpError(400, "Apelido inválido.");
  }
  if (gender != null && gender !== "MALE" && gender !== "FEMALE" && gender !== "GENDERLESS") {
    throw new HttpError(400, "Sexo inválido.");
  }
  if (ball != null && typeof ball !== "string") throw new HttpError(400, "Pokébola inválida.");
  if (shiny != null && typeof shiny !== "boolean") throw new HttpError(400, "Valor shiny inválido.");
  if (!Array.isArray(moveIds) || moveIds.length > 4 || new Set(moveIds).size !== moveIds.length) {
    throw new HttpError(400, "Escolha até quatro golpes diferentes.");
  }
  if (!Array.isArray(stats) || stats.length > 6) throw new HttpError(400, "Informe até seis atributos.");
  const moves = moveIds.map((moveId, index) => ({ slot: index + 1, moveId: id(moveId, "golpe") }));
  const values = stats.map((value) => {
    const { statId, iv, ev } = record(value);
    return { statId: integer(statId, 1, 6, "atributo"), iv: iv == null ? null : integer(iv, 0, 31, "IV"),
      ev: ev == null ? null : integer(ev, 0, 252, "EV") };
  });
  if (new Set(values.map((value) => value.statId)).size !== values.length ||
      values.reduce((total, value) => total + (value.ev ?? 0), 0) > 510) {
    throw new HttpError(400, "Use atributos distintos e até 510 EVs no total.");
  }
  const data = {
    pokemonId: id(rawId, "Pokémon"),
    level: level == null ? null : integer(level, 1, 100, "nível"),
    nickname: nickname?.trim() || null,
    gender: gender ?? null,
    shiny: shiny ?? false,
    ball: typeof ball === "string" ? ball : null,
    abilityId: optionalId(abilityId, "habilidade"),
    itemId: optionalId(itemId, "item"),
    natureId: optionalId(natureId, "natureza"),
  } as const;

  const member = await prisma.$transaction(async (db) => {
    const edited = await db.team.updateMany({
      where: { id: req.params.teamId, ownerId: userId }, data: { updatedAt: new Date() },
    });
    if (!edited.count) throw new HttpError(404, "Time não encontrado.");
    const team = await db.team.findUniqueOrThrow({
      where: { id: req.params.teamId }, include: { version: { include: { group: true } } },
    });
    const generation = team.version.group.generationId;
    const pokemon = await db.pokemon.findUnique({
      where: { id: data.pokemonId },
      include: {
        species: true,
        forms: { where: { isDefault: true }, include: { introducedIn: true } },
        abilities: true,
        abilityHistory: { where: { throughGenerationId: { gte: generation } },
          orderBy: { throughGenerationId: "asc" } },
      },
    });
    if (!pokemon || pokemon.species.generationId > generation ||
        pokemon.forms.some((form) => (form.introducedIn?.generationId ?? 0) > generation)) {
      throw new HttpError(422, "Pokémon incompatível com a geração selecionada.");
    }
    const rate = pokemon.species.genderRate;
    if (rate != null && data.gender && (
      (rate === -1 && data.gender !== "GENDERLESS") ||
      (rate !== -1 && data.gender === "GENDERLESS") ||
      (rate === 0 && data.gender === "FEMALE") || (rate === 8 && data.gender === "MALE")
    )) throw new HttpError(422, "Sexo incompatível com a espécie.");

    if (data.abilityId !== null) {
      const slots = new Map<number, number | null>();
      for (const history of pokemon.abilityHistory) {
        if (!slots.has(history.slot)) slots.set(history.slot, history.abilityId);
      }
      for (const ability of pokemon.abilities) {
        if (!slots.has(ability.slot)) slots.set(ability.slot, ability.abilityId);
      }
      if (generation < 3 || ![...slots.values()].includes(data.abilityId)) {
        throw new HttpError(422, "Habilidade incompatível com o Pokémon nessa geração.");
      }
    }
    if (data.ball !== null) {
      const rule = Object.hasOwn(BALLS, data.ball) ? BALLS[data.ball] : undefined;
      if (!rule || rule.from > generation || rule.absentIn?.includes(generation)) {
        throw new HttpError(422, "Pokébola incompatível com o jogo.");
      }
    }
    if (data.natureId !== null && (generation < 3 ||
        !await db.nature.findUnique({ where: { id: data.natureId } }))) {
      throw new HttpError(422, "Natureza incompatível com o jogo.");
    }
    if (data.itemId !== null && (generation < 2 ||
        !await db.item.findUnique({ where: { id: data.itemId } }))) {
      throw new HttpError(422, "Item incompatível com o jogo.");
    }
    if (moves.length) {
      const available = await db.learnset.findMany({
        where: { pokemonId: pokemon.id, versionGroup: { identifier: { in: gameFamily(team.version.group.identifier) } },
          moveId: { in: moves.map((move) => move.moveId) } },
        distinct: ["moveId"], select: { moveId: true },
      });
      if (available.length !== moves.length) {
        throw new HttpError(422, "O catálogo não confirma todos os golpes nesse jogo.");
      }
    }

    const where = { teamId_slot: { teamId: team.id, slot } };
    const existing = await db.teamMember.findUnique({ where, select: { id: true } });
    if (existing) {
      await db.teamMove.deleteMany({ where: { memberId: existing.id } });
      await db.teamMemberStat.deleteMany({ where: { memberId: existing.id } });
    }
    const children = { moves: { create: moves }, stats: { create: values } };
    return db.teamMember.upsert({
      where, create: { teamId: team.id, slot, ...data, ...children },
      update: { ...data, ...children }, include: { moves: true, stats: true },
    });
  });
  res.json(member);
});

teamMembers.delete("/:teamId/members/:slot", async (req, res) => {
  const { userId } = await activeSession(req);
  const slot = integer(Number(req.params.slot), 1, 6, "slot");
  await prisma.$transaction(async (db) => {
    const team = await db.team.updateMany({
      where: { id: req.params.teamId, ownerId: userId }, data: { updatedAt: new Date() },
    });
    if (!team.count) throw new HttpError(404, "Time não encontrado.");
    await db.teamMember.deleteMany({ where: { teamId: req.params.teamId, slot } });
  });
  res.sendStatus(204);
});


teamMembers.patch("/:teamId", async (req, res) => {
  const { userId } = await activeSession(req);
  const { name } = record(req.body);
  if (typeof name !== "string" || !name.trim() || name.trim().length > 80) {
    throw new HttpError(400, "Informe um nome de até 80 caracteres.");
  }
  const [team] = await prisma.team.updateManyAndReturn({
    where: { id: req.params.teamId, ownerId: userId },
    data: { name: name.trim() },
  });
  if (!team) throw new HttpError(404, "Time não encontrado.");
  res.json(team);
});

teamMembers.delete("/:teamId", async (req, res) => {
  const { userId } = await activeSession(req);
  const deleted = await prisma.team.deleteMany({ where: { id: req.params.teamId, ownerId: userId } });
  if (!deleted.count) throw new HttpError(404, "Time não encontrado.");
  res.sendStatus(204);
});
