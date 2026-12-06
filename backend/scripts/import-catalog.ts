import "dotenv/config";
import { readFile } from "node:fs/promises";
import { parse } from "csv-parse/sync";
import { Client } from "pg";

const mappings = `
Generation generations id identifier
Region regions id identifier
VersionGroup version_groups id identifier generationId:generation_id
GameVersion versions id identifier groupId:version_group_id
Species pokemon_species id identifier genderRate:gender_rate generationId:generation_id parentId:evolves_from_species_id captureRate:capture_rate isLegendary:is_legendary isMythical:is_mythical
Pokemon pokemon id identifier speciesId:species_id height weight isDefault:is_default
PokemonForm pokemon_forms id identifier pokemonId:pokemon_id introducedInId:introduced_in_version_group_id isDefault:is_default isBattleOnly:is_battle_only isMega:is_mega
Pokedex pokedexes id identifier regionId:region_id
DexEntry pokemon_dex_numbers speciesId:species_id pokedexId:pokedex_id number:pokedex_number
SpeciesEntry pokemon_species_flavor_text speciesId:species_id versionId:version_id language:language_id text:flavor_text
Type types id identifier
TypeMatchup type_efficacy attackerId:damage_type_id defenderId:target_type_id damageFactor:damage_factor
Stat stats id identifier
Ability abilities id identifier
PokemonType pokemon_types pokemonId:pokemon_id slot typeId:type_id
PokemonStat pokemon_stats pokemonId:pokemon_id statId:stat_id baseStat:base_stat effort
PokemonAbility pokemon_abilities pokemonId:pokemon_id slot abilityId:ability_id isHidden:is_hidden
PokemonStatHistory pokemon_stats_past pokemonId:pokemon_id throughGenerationId:generation_id statId:stat_id baseStat:base_stat effort
PokemonTypeHistory pokemon_types_past pokemonId:pokemon_id throughGenerationId:generation_id typeId:type_id slot
PokemonAbilityHistory pokemon_abilities_past pokemonId:pokemon_id throughGenerationId:generation_id abilityId:ability_id slot isHidden:is_hidden
Move moves id identifier generationId:generation_id typeId:type_id power accuracy pp priority
LearnMethod pokemon_move_methods id identifier
Item items id identifier cost
Machine machines number:machine_number versionGroupId:version_group_id itemId:item_id moveId:move_id
Berry berries id itemId:item_id naturalGiftPower:natural_gift_power size maxHarvest:max_harvest growthTime:growth_time soilDryness:soil_dryness smoothness
Flavor contest_types id identifier
BerryFlavor berry_flavors berryId:berry_id flavorId:contest_type_id potency:flavor
Nature natures id identifier
_PokedexToVersionGroup pokedex_version_groups A:pokedex_id B:version_group_id
_RegionToVersionGroup version_group_regions A:region_id B:version_group_id
Learnset pokemon_moves pokemonId:pokemon_id versionGroupId:version_group_id moveId:move_id methodId:pokemon_move_method_id level order enhancementLevel:enhancement_level
`.trim().split("\n");

async function readCsv(name: string) {
  const csv = await readFile(new URL(`../data/raw/pokeapi/${name}.csv`, import.meta.url), "utf8");
  return parse<Record<string, string>>(csv, { columns: true, skip_empty_lines: true, bom: true });
}

const quote = (identifier: string) => '"' + identifier.replaceAll('"', '""') + '"';

async function loadCatalog() {
  const dryRun = process.argv.includes("--dry-run");
  const client = dryRun ? null : new Client({ connectionString: process.env.DATABASE_URL });
  if (client && !process.env.DATABASE_URL) throw new Error("Defina DATABASE_URL no .env.");

  const languages = new Map((await readCsv("languages")).map((row) => [row.id, row.identifier]));
  const results = [];
  await client?.connect();
  try {
    await client?.query("BEGIN");
    await client?.query("SELECT pg_advisory_xact_lock(923814)");
    for (const mapping of mappings) {
      const [table, file, ...fields] = mapping.split(" ");
      const columns = fields.map((field) => field.split(":"));
      const csvRows = await readCsv(file);
      // The upstream files assign two item IDs to Roseli Berry.
      const sourceRows = table === "Item"
        ? csvRows.filter((row) => !(row.id === "2279" && row.identifier === "roseli-berry"))
        : csvRows;
      const rows = sourceRows.map((row) => Object.fromEntries(
        columns.map(([target, source = target]) => {
          if (!(source in row)) throw new Error(`Coluna ausente: ${file}.${source}`);
          if (target === "language") {
            const language = languages.get(row[source]);
            if (!language) throw new Error(`Idioma desconhecido: ${row[source]}`);
            return [target, language];
          }
          if (target === "itemId" && row[source] === "2279") return [target, "723"];
          return [target, row[source] === "" ? null : row[source]];
        }),
      ));
      results.push({ tabela: table, linhasCSV: rows.length });
      if (!client) continue;

      const target = '"pokenav".' + quote(table);
      const names = columns.map(([name]) => quote(name));
      const fieldList = names.join(", ");
      const selectFields = names.map((name) => "incoming." + name).join(", ");
      const destination = table === "Learnset" ? "catalog_learnsets" : target;
      if (table === "Learnset") {
        await client.query(`CREATE TEMP TABLE catalog_learnsets AS SELECT ${fieldList} FROM ${target} WITH NO DATA`);
      }

      for (let start = 0; start < rows.length; start += 2000) {
        const batch = rows.slice(start, start + 2000);
        await client.query(
          `INSERT INTO ${destination} (${fieldList})
           SELECT ${selectFields} FROM json_populate_recordset(NULL::${target}, $1::json) AS incoming
           ON CONFLICT DO NOTHING`,
          [JSON.stringify(batch)],
        );
      }

      if (table === "Learnset") {
        await client.query(
          `INSERT INTO ${target} (${fieldList})
           SELECT ${fieldList} FROM catalog_learnsets
           EXCEPT SELECT ${fieldList} FROM ${target}`,
        );
      }
    }
    await client?.query("COMMIT");
    console.table(results);
  } catch (error) {
    await client?.query("ROLLBACK");
    throw error;
  } finally {
    await client?.end();
  }
}

loadCatalog().catch((error) => {
  console.error("Falha na carga do catálogo.", error);
  process.exitCode = 1;
});
