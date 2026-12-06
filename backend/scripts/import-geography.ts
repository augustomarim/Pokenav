import { readFile } from "node:fs/promises";
import { parse } from "csv-parse/sync";
import { prisma } from "../src/db";

async function rows(table: string) {
  const contents = await readFile(new URL(`../data/raw/pokeapi/${table}.csv`, import.meta.url), "utf8");
  return parse<Record<string, string>>(contents, { columns: true, skip_empty_lines: true });
}

async function importGeography() {
  const [locationRows, areaRows, encounterRows, slotRows, methodRows, valueRows, conditionRows] =
    await Promise.all(["locations", "location_areas", "encounters", "encounter_slots", "encounter_methods",
      "encounter_condition_values", "encounter_condition_value_map"].map(rows));
  const locations = locationRows.map((row) => ({
    id: Number(row.id), identifier: row.identifier,
    regionId: row.region_id ? Number(row.region_id) : null,
    kind: /(?:^|-)route-(?:\d|[a-z]+-)/.test(row.identifier) ? "ROUTE" as const : null,
  }));
  const areas = areaRows.map((row) => ({
    id: Number(row.id), locationId: Number(row.location_id), identifier: row.identifier,
  }));
  const areasById = new Map(areas.map((area) => [area.id, area]));
  const slots = new Map(slotRows.map((row) => [row.id, row]));
  const methods = new Map(methodRows.map((row) => [row.id, row.identifier]));
  const values = new Map(valueRows.map((row) => [row.id, row.identifier]));
  const conditions = new Map<string, string[]>();
  for (const row of conditionRows) {
    const value = values.get(row.encounter_condition_value_id);
    if (!value) throw new Error("Condição de encontro desconhecida.");
    const list = conditions.get(row.encounter_id) ?? [];
    list.push(value);
    conditions.set(row.encounter_id, list);
  }
  const versionLocations = new Map<string, { versionId: number; locationId: number }>();
  const encounters = encounterRows.map((row) => {
    const versionId = Number(row.version_id);
    const areaId = Number(row.location_area_id);
    const area = areasById.get(areaId);
    const slot = slots.get(row.encounter_slot_id);
    const method = slot && methods.get(slot.encounter_method_id);
    if (!area || !slot || !method) throw new Error(`Referência ausente no encontro ${row.id}.`);
    versionLocations.set(`${versionId}:${area.locationId}`, { versionId, locationId: area.locationId });
    return {
      id: Number(row.id), versionId, areaId, pokemonId: Number(row.pokemon_id), method,
      minLevel: Number(row.min_level), maxLevel: Number(row.max_level),
      rarity: slot.rarity ? Number(slot.rarity) : null, conditions: conditions.get(row.id) ?? [],
    };
  });
  const summary = await prisma.$transaction(async (db) => {
    await db.$queryRaw`SELECT 1::int FROM pg_advisory_xact_lock(923815)`;
    const locationsCreated = await db.location.createMany({ data: locations, skipDuplicates: true });
    const areasCreated = await db.locationArea.createMany({ data: areas, skipDuplicates: true });
    const appearances = await db.versionLocation.createMany({
      data: [...versionLocations.values()], skipDuplicates: true,
    });
    let encountersCreated = 0;
    for (let start = 0; start < encounters.length; start += 3000) {
      const result = await db.wildEncounter.createMany({
        data: encounters.slice(start, start + 3000), skipDuplicates: true,
      });
      encountersCreated += result.count;
    }
    return { locais: locationsCreated.count, subareas: areasCreated.count,
      locaisPorVersao: appearances.count, encontros: encountersCreated };
  }, { timeout: 180_000 });
  console.log(summary);
}

importGeography().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
