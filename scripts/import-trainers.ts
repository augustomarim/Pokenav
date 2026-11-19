import type { Prisma } from "../generated/prisma/client";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { parse } from 'csv-parse/sync';
import { prisma } from "../src/db";
import type { TrainerRole } from "../generated/prisma/enums";

const source = "https://github.com/Scotts-Thoughts/pokemon-data";
const games = {
  red_blue: ["red", "blue"], yellow: ["yellow"], gold_silver: ["gold", "silver"], crystal: ["crystal"],
  ruby: ["ruby"], sapphire: ["sapphire"], emerald: ["emerald"],
  firered_leafgreen: ["firered", "leafgreen"], diamond_pearl: ["diamond", "pearl"], platinum: ["platinum"],
  heartgold_soulsilver: ["heartgold", "soulsilver"], black_white: ["black", "white"],
  black2_white2: ["black-2", "white-2"],
};

type Member = { species: string; level: number; moves?: (string | null)[]; ability?: string; held_item?: string; nature?: string | number };
type Entry = { name?: string; trainer_class?: string; location?: string; money?: number;
  is_double_battle?: boolean; battle_type?: string; party?: Member[] };

const key = (name: string) => name.toLowerCase().replace(/♀/g, "-f").replace(/♂/g, "-m").replace(/[^a-z0-9]/g, "");
const stableId = (...parts: unknown[]) => createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 32);
const nullable = (value: string | undefined) => value?.trim() || null;

function role(entry: Entry): TrainerRole {
  const trainerClass = entry.trainer_class?.toLowerCase() ?? "";
  const location = entry.location?.toLowerCase() ?? "";
  if (/champion|rival3/.test(trainerClass)) return "CHAMPION";
  if (/elite four|^agatha$|^lorelei$|^bruno$|^lance$/.test(trainerClass)) return "ELITE_FOUR";
  if (/leader|^brock$|^misty$|^lt[. ]*surge$|^erika$|^koga$|^sabrina$|^blaine$/.test(trainerClass) ||
      (trainerClass === "giovanni" && /gym/.test(location))) return "GYM_LEADER";
  if (/rival/.test(trainerClass)) return "RIVAL";
  if (/^route\b/.test(location)) return "ROUTE";
  return "OTHER";
}

async function importTrainers() {
  const [versions, pokemon, moves, abilities, items, natures, locations, appearances] = await Promise.all([
    prisma.gameVersion.findMany({ include: { group: { include: { regions: true } } } }),
    prisma.pokemon.findMany({ include: { species: { select: { identifier: true } } } }), prisma.move.findMany(), prisma.ability.findMany(), prisma.item.findMany(),
    prisma.nature.findMany(), prisma.location.findMany(), prisma.versionLocation.findMany(),
  ]);
  const index = (records: { id: number; identifier: string }[]) =>
    new Map(records.map((entry) => [key(entry.identifier), entry.id]));
  const pokemonIds = index(pokemon);
  // A source entry that names only the species uses PokéAPI's default variety.
  for (const entry of pokemon) {
    const speciesKey = key(entry.species.identifier);
    if (entry.isDefault && !pokemonIds.has(speciesKey)) pokemonIds.set(speciesKey, entry.id);
  }
  const moveIds = index(moves);
  const viceGrip = moveIds.get("vicegrip");
  if (viceGrip !== undefined) moveIds.set("visegrip", viceGrip);
  const abilityIds = index(abilities);
  const itemIds = index(items);
  const natureIds = index(natures);
  const natureRows = parse<Record<string, string>>(
    await readFile(new URL("../data/raw/pokeapi/natures.csv", import.meta.url), "utf8"), { columns: true },
  );
  const natureGameIds = new Map(natureRows.filter((row) => row.game_index !== "")
    .map((row) => [Number(row.game_index), Number(row.id)]));
  const existing = new Set(appearances.map((entry) => `${entry.versionId}:${entry.locationId}`));
  let battlesCreated = 0;
  let missingPokemon = 0;
  let missingMoves = 0;
  for (const [file, gameNames] of Object.entries(games)) {
    const input = (await readFile(new URL(`../data/raw/scotts-thoughts/trainers/${file}.js`, import.meta.url), "utf8")).trim();
    const parsed: Record<string, Entry> = JSON.parse(input.replace(/^export const trainers\s*=\s*/, "").replace(/;$/, ""));
    for (const game of gameNames) {
      const version = versions.find((candidate) => candidate.identifier === game);
      if (!version) throw new Error(`Versão não cadastrada: ${game}`);
      const trainers: Prisma.TrainerCreateManyInput[] = [];
      const battles: Prisma.TrainerBattleCreateManyInput[] = [];
      const members: Prisma.TrainerPartyMemberCreateManyInput[] = [];
      const partyMoves: Prisma.TrainerPartyMoveCreateManyInput[] = [];
      const newLocations = new Map<number, { locationId: number; versionId: number }>();
      for (const [sourceKey, entry] of Object.entries(parsed)) {
        const trainerId = stableId(source, file, sourceKey);
        const battleId = stableId(trainerId, version.id);
        const locationName = nullable(entry.location);
        const route = locationName?.match(/^route\s+0*(\d+)$/i);
        const candidates = locations.filter((candidate) =>
          key(candidate.identifier) === key(locationName ?? "") ||
          (route && candidate.identifier.endsWith(`-route-${route[1]}`) &&
            version.group.regions.some((region) => region.id === candidate.regionId)),
        );
        const confirmed = candidates.filter((location) => existing.has(`${version.id}:${location.id}`));
        const locationId = confirmed.length === 1 ? confirmed[0].id : candidates.length === 1 ? candidates[0].id : null;
        if (locationId !== null) newLocations.set(locationId, { locationId, versionId: version.id });
        trainers.push({ id: trainerId, name: nullable(entry.name), trainerClass: nullable(entry.trainer_class) });
        battles.push({ id: battleId, trainerId, versionId: version.id, role: role(entry),
          location: locationName, locationId, source, sourceKey: file + "/" + sourceKey,
          battleFormat: nullable(entry.battle_type) ?? (entry.is_double_battle ? "double" : "single"),
          prizeMoney: Number.isInteger(entry.money) ? entry.money : null });
        for (const [offset, member] of (entry.party ?? []).entries()) {
          const pokemonId = pokemonIds.get(key(member.species));
          if (pokemonId === undefined) { missingPokemon++; continue; }
          const id = stableId(battleId, offset);
          members.push({ id, battleId, slot: offset + 1, pokemonId,
            level: Number.isInteger(member.level) ? member.level : null,
            abilityId: abilityIds.get(key(member.ability ?? "")),
            itemId: itemIds.get(key(member.held_item ?? "")),
            natureId: typeof member.nature === "number" ? natureGameIds.get(member.nature) : natureIds.get(key(member.nature ?? "")) });
          for (const [index, move] of (member.moves ?? []).entries()) {
            if (move == null) continue;
            const moveId = moveIds.get(key(move));
            if (moveId === undefined) { missingMoves++; continue; }
            partyMoves.push({ memberId: id, slot: index + 1, moveId });
          }
        }
      }
      battlesCreated += await prisma.$transaction(async (db) => {
        await db.versionLocation.createMany({ data: [...newLocations.values()], skipDuplicates: true });
        await db.trainer.createMany({ data: trainers, skipDuplicates: true });
        const created = await db.trainerBattle.createMany({ data: battles, skipDuplicates: true });
        for (let start = 0; start < members.length; start += 1500) {
          await db.trainerPartyMember.createMany({ data: members.slice(start, start + 1500), skipDuplicates: true });
        }
        for (let start = 0; start < partyMoves.length; start += 4500) {
          await db.trainerPartyMove.createMany({ data: partyMoves.slice(start, start + 4500), skipDuplicates: true });
        }
        return created.count;
      }, { timeout: 45_000 });
      console.log(game, battles.length);
    }
  }
  console.log({ battlesCreated, missingPokemon, missingMoves });
}

importTrainers().catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
