// Johto and Kanto town maps from Pokémon Crystal, rebuilt from the pret/pokecrystal disassembly:
// the Pokégear tiles (gfx/pokegear/town_map.png), each region's tilemap (johto.bin, kanto.bin),
// the per-tile palettes (town_map_palette_map.asm + pokegear.pal) and the landmark coordinates
// (data/maps/landmarks.asm). Run with --dry to only write the images and print the matches.
import { readFile, writeFile } from "node:fs/promises";
import { PNG } from "pngjs";
import { prisma } from "../src/db";

const raw = (name: string) => new URL(`../data/raw/pret/pokecrystal/${name}`, import.meta.url);
const sourceUrl = "https://github.com/pret/pokecrystal/tree/master/gfx/pokegear";
const VERSIONS = ["gold", "silver", "crystal", "heartgold", "soulsilver"];
const PALETTES = ["BORDER", "EARTH", "MOUNTAIN", "CITY", "POI", "POI_MTN"];
const dry = process.argv.includes("--dry");

/** Landmark label → location identifier, where the plain kebab-case name is not the database's. */
const SPECIAL: Record<string, string[]> = {
  TinTower: ["bell-tower"], SilverCave: ["mt-silver"], Lighthouse: ["olivine-lighthouse"],
  PowerPlant: ["kanto-power-plant"], VictoryRoad: ["kanto-victory-road-1", "victory-road"],
  Underground: ["kanto-underground-path"], LavRadioTower: ["lavender-radio-tower"], FastShip: ["s-s-aqua"],
};

function readPalettes(text: string) {
  const colours = [...text.matchAll(/RGB\s+(\d+),\s*(\d+),\s*(\d+)/g)]
    .map(([, r, g, b]) => [r, g, b].map((value) => Math.round(Number(value) * 255 / 31)));
  return PALETTES.map((_, index) => colours.slice(index * 4, index * 4 + 4));
}

function readTilePalettes(text: string) {
  const section = text.split("; gfx/pokegear/town_map.png")[1].split("; gfx/pokegear/pokegear.png")[0];
  return [...section.matchAll(/townmappals\s+(.+)/g)].flatMap(([, list]) => list.split(",").map((name) => PALETTES.indexOf(name.trim())));
}

function render(tilemap: Buffer, tiles: PNG, tilePalettes: number[], palettes: number[][][]) {
  const image = new PNG({ width: 160, height: 144 });
  for (let index = 0; index < 360; index++) {
    const tile = tilemap[index];
    const palette = palettes[tilePalettes[tile] ?? 0];
    const sx = (tile % 16) * 8, sy = Math.floor(tile / 16) * 8;
    const dx = (index % 20) * 8, dy = Math.floor(index / 20) * 8;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const from = ((sy + y) * tiles.width + sx + x) * 4;
      const shade = 3 - Math.round(tiles.data[from] / 85); // white = colour 0 … black = colour 3
      const [r, g, b] = palette[shade];
      const to = ((dy + y) * 160 + dx + x) * 4;
      image.data[to] = r; image.data[to + 1] = g; image.data[to + 2] = b; image.data[to + 3] = 255;
    }
  }
  return PNG.sync.write(image);
}

const kebab = (name: string) => name.replace(/([a-z])([A-Z0-9])/g, "$1-$2").replace(/([A-Z])([A-Z][a-z])/g, "$1-$2").toLowerCase();
const title = (label: string) => label.replace(/<BSP>/g, " ").replace(/@$/, "").toLowerCase()
  .replace(/\b[a-z]/g, (letter) => letter.toUpperCase()).replace(/\bMt\b/, "Mt.").replace(/^S\.s\./, "S.S.");

async function main() {
  const [tileImage, palText, mapText, landmarkText, johto, kanto] = await Promise.all([
    readFile(raw("town_map.png")), readFile(raw("pokegear.pal"), "utf8"), readFile(raw("town_map_palette_map.asm"), "utf8"),
    readFile(raw("landmarks.asm"), "utf8"), readFile(raw("johto.bin")), readFile(raw("kanto.bin")),
  ]);
  const tiles = PNG.sync.read(tileImage);
  const palettes = readPalettes(palText);
  const tilePalettes = readTilePalettes(mapText);
  if (tiles.width !== 128 || tilePalettes.length !== 48) throw new Error("Formato inesperado nos gráficos do Crystal.");

  const labels = new Map([...landmarkText.matchAll(/^(\w+)Name:\s+db\s+"(.+)"/gm)].map(([, key, label]) => [key, title(label)]));
  const body = landmarkText.split("Landmarks:")[1];
  const all = [...body.matchAll(/^\s*landmark\s+(-?\d+),\s*(-?\d+),\s*(\w+)Name/gm)].map(([, x, y, key]) => ({ x: Number(x), y: Number(y), key }));
  const kantoStart = all.findIndex((entry) => entry.key === "PalletTown");
  const regions = [
    { identifier: "johto", file: "johto-gsc.png", tilemap: johto, landmarks: all.slice(1, kantoStart), label: "Mapa original de Johto (Crystal)" },
    { identifier: "kanto", file: "kanto-gsc.png", tilemap: kanto, landmarks: all.slice(kantoStart), label: "Mapa original de Kanto (Crystal)" },
  ];

  for (const region of regions) {
    await writeFile(new URL(`../assets/maps/${region.file}`, import.meta.url), render(region.tilemap, tiles, tilePalettes, palettes));
    const row = await prisma.region.findUniqueOrThrow({ where: { identifier: region.identifier }, include: { locations: true } });
    // Both regions: Tohjo Falls sits between them and is filed under Johto.
    const locations = new Map((await prisma.location.findMany({ where: { region: { identifier: { in: ["johto", "kanto"] } } } }))
      .map((location) => [location.identifier, location]));
    const missing: string[] = [];
    const seen = new Set<number>();
    const points = region.landmarks.flatMap(({ x, y, key }) => {
      const route = key.match(/^Route(\d+)$/);
      const candidates = route
        ? [`${region.identifier}-route-${route[1]}`, `${region.identifier}-sea-route-${route[1]}`]
        : [...(SPECIAL[key] ?? []), kebab(key), `${region.identifier}-${kebab(key)}`];
      const location = candidates.map((candidate) => locations.get(candidate)).find(Boolean);
      if (!location || seen.has(location.id)) { if (!location) missing.push(key); return []; }
      seen.add(location.id);
      return [{
        locationId: location.id, identifier: location.identifier,
        name: route ? `Rota ${route[1]}` : labels.get(key) ?? key,
        kind: route ? "route" : "place", x: x / 160, y: y / 144,
      }];
    });
    console.log(`${region.identifier}: ${points.length} marcadores; sem local no banco: ${missing.join(", ") || "nenhum"}`);
    if (dry) continue;

    const versions = await prisma.gameVersion.findMany({ where: { identifier: { in: VERSIONS } } });
    for (const version of versions) {
      await prisma.$transaction(async (db) => {
        await db.versionLocation.createMany({
          data: points.map((point) => ({ locationId: point.locationId, versionId: version.id, displayName: point.name })),
          skipDuplicates: true,
        });
        const previews = await db.versionLocation.findMany({
          where: { versionId: version.id, locationId: { in: points.map((point) => point.locationId) } },
          select: {
            locationId: true, _count: { select: { trainerBattles: true } },
            location: { select: { areas: { select: { _count: { select: { encounters: { where: { versionId: version.id } } } } } } } },
          },
        });
        const byLocation = new Map(previews.map((preview) => [preview.locationId, preview]));
        const markers = points.map((point) => {
          const preview = byLocation.get(point.locationId);
          return {
            ...point, trainers: preview?._count.trainerBattles ?? 0,
            encounters: preview?.location.areas.reduce((total, area) => total + area._count.encounters, 0) ?? 0,
          };
        });
        const id = `original-${region.identifier}-${version.identifier}`;
        const map = { label: region.label, uri: `/api/assets/maps/${region.file}`, sourceUrl, markers };
        await db.mapAsset.upsert({ where: { id }, create: { id, versionId: version.id, regionId: row.id, ...map }, update: map });
      }, { timeout: 20_000 });
    }
    console.log(`  gravado em ${versions.map((version) => version.identifier).join(", ")}`);
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
