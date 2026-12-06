import { readFile } from "node:fs/promises";
import { parse } from "csv-parse/sync";
import { prisma } from "../src/db";

async function csv(name: string) {
  const buffer = await readFile(new URL(`../data/raw/pokeapi/${name}.csv`, import.meta.url));
  return parse<Record<string, string>>(buffer, { columns: true, skip_empty_lines: true, bom: true });
}

async function seed() {
  const [languages, categories, items, itemText, moveText, abilityText] = await Promise.all(
    ["languages", "item_categories", "items", "item_flavor_text", "move_flavor_text", "ability_flavor_text"].map(csv),
  );
  const languageCodes = new Map(languages.map((row) => [row.id, row.identifier]));
  function description(row: Record<string, string>) {
    const language = languageCodes.get(row.language_id);
    if (!language) throw new Error(`Idioma desconhecido: ${row.language_id}`);
    return { language, versionGroupId: Number(row.version_group_id), text: row.flavor_text };
  }
  const itemRows = itemText.map((row) => ({
    ...description(row), itemId: row.item_id === "2279" ? 723 : Number(row.item_id),
  }));
  const moveRows = moveText.map((row) => ({ ...description(row), moveId: Number(row.move_id) }));
  const abilityRows = abilityText.map((row) => ({ ...description(row), abilityId: Number(row.ability_id) }));
  await prisma.$transaction(async (db) => {
    await db.itemCategory.createMany({
      data: categories.map((row) => ({ id: Number(row.id), identifier: row.identifier })),
      skipDuplicates: true,
    });
    for (const category of categories) {
      const ids = items.filter((row) => row.category_id === category.id && row.id !== "2279")
        .map((row) => Number(row.id));
      if (ids.length) await db.item.updateMany({ where: { id: { in: ids } }, data: { categoryId: Number(category.id) } });
    }
    for (let index = 0; index < itemRows.length; index += 2000) {
      await db.itemDescription.createMany({ data: itemRows.slice(index, index + 2000), skipDuplicates: true });
    }
    for (let index = 0; index < moveRows.length; index += 2000) {
      await db.moveDescription.createMany({ data: moveRows.slice(index, index + 2000), skipDuplicates: true });
    }
    for (let index = 0; index < abilityRows.length; index += 2000) {
      await db.abilityDescription.createMany({ data: abilityRows.slice(index, index + 2000), skipDuplicates: true });
    }
  }, { timeout: 180_000 });
  console.log({
    categories: await prisma.itemCategory.count(),
    itemDescriptions: await prisma.itemDescription.count(),
    moveDescriptions: await prisma.moveDescription.count(),
    abilityDescriptions: await prisma.abilityDescription.count(),
  });
}

seed().catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());

