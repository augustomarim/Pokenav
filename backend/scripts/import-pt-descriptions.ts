// Fills Move.descriptionPt and Ability.descriptionPt with the original Portuguese summaries kept in
// data/pt/. Moves share effects (moves.csv effect_id), so one text per effect covers every move that
// uses it; "$effect_chance" is replaced by that move's own chance.
import { readFile } from "node:fs/promises";
import { parse } from "csv-parse/sync";
import { prisma } from "../src/db";

const read = async (path: string) => readFile(new URL(path, import.meta.url), "utf8");

async function main() {
  const effects: Record<string, string> = JSON.parse(await read("../data/pt/move-effects.json"));
  const abilities: Record<string, string> = JSON.parse(await read("../data/pt/abilities.json"));
  const moves = parse<Record<string, string>>(await read("../data/raw/pokeapi/moves.csv"), { columns: true, skip_empty_lines: true, bom: true });

  const moveUpdates = moves.flatMap((row) => {
    const text = effects[row.effect_id];
    if (!text) return [];
    const chance = row.effect_chance || "";
    // A move with no listed chance keeps the sentence readable ("tem chance de…" instead of "tem % de chance").
    const filled = chance ? text.replaceAll("$effect_chance", chance) : text.replace(/\s*\$effect_chance%\s*de chance/g, " chance").replaceAll("$effect_chance", "");
    return [{ identifier: row.identifier, text: filled.replace(/\s+/g, " ").trim() }];
  });

  const known = new Set((await prisma.move.findMany({ select: { identifier: true } })).map((move) => move.identifier));
  const knownAbilities = new Set((await prisma.ability.findMany({ select: { identifier: true } })).map((ability) => ability.identifier));
  const moveRows = moveUpdates.filter((row) => known.has(row.identifier));
  const abilityRows = Object.entries(abilities).filter(([identifier]) => knownAbilities.has(identifier));

  // Small batches keep each transaction short on the remote database.
  for (let start = 0; start < moveRows.length; start += 100) {
    await prisma.$transaction(moveRows.slice(start, start + 100).map((row) =>
      prisma.move.update({ where: { identifier: row.identifier }, data: { descriptionPt: row.text } })));
  }
  for (let start = 0; start < abilityRows.length; start += 100) {
    await prisma.$transaction(abilityRows.slice(start, start + 100).map(([identifier, text]) =>
      prisma.ability.update({ where: { identifier }, data: { descriptionPt: text } })));
  }
  console.log(`Golpes: ${moveRows.length} · Habilidades: ${abilityRows.length}`);
  await prisma.$disconnect();
}

main().catch(async (error) => { console.error(error); await prisma.$disconnect(); process.exit(1); });
