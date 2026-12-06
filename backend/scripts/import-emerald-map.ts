// Hoenn region map from Pokémon Emerald, rebuilt from the pret/pokeemerald disassembly:
// the 8bpp tiles (graphics/pokenav/region_map/map.png), the 64×64 affine tilemap (map.bin) and the
// map sections with their grid squares (src/data/region_map/region_map_sections.json).
// Run with --dry to only write the image and print the matches.
import { readFile, writeFile } from "node:fs/promises";
import { PNG } from "pngjs";
import { prisma } from "../src/db";

const raw = (name: string) => new URL(`../data/raw/pret/pokeemerald/${name}`, import.meta.url);
const sourceUrl = "https://github.com/pret/pokeemerald/tree/master/graphics/pokenav/region_map";
const VERSIONS = ["ruby", "sapphire", "emerald", "omega-ruby", "alpha-sapphire"];
const WIDTH = 240, HEIGHT = 160; // the GBA screen: 30×20 tiles of the 64×64 tilemap
const dry = process.argv.includes("--dry");

/** Section name → location identifier, where the kebab-case name is not the database's. */
const SPECIAL: Record<string, string[]> = {
  "AQUA HIDEOUT": ["team-aqua-hideout"], "{AQUA} HIDEOUT": ["team-aqua-hideout"], "MAGMA HIDEOUT": ["magma-hideout", "team-magma-hideout"],
  "SAFARI ZONE": ["hoenn-safari-zone"], "VICTORY ROAD": ["hoenn-victory-road"], "BATTLE FRONTIER": ["hoenn-battle-frontier"],
  "ALTERING CAVE": ["hoenn-altering-cave"],
};
const kebab = (name: string) => name.toLowerCase().replace(/[{}.]/g, "").trim().replace(/\s+/g, "-");
const title = (name: string) => name.replace(/[{}]/g, "").toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
/** Places every version of the region has, even without wild encounters. */
const alwaysThere = (identifier: string) => /-(town|city)$|route-\d+$/.test(identifier);

async function main() {
  const [tileImage, tilemap, sectionsText] = await Promise.all([
    readFile(raw("map.png")), readFile(raw("map.bin")), readFile(raw("region_map_sections.json"), "utf8"),
  ]);
  const tiles = PNG.sync.read(tileImage);
  if (tiles.width !== 128 || tilemap.length !== 64 * 64) throw new Error("Formato inesperado nos gráficos do Emerald.");
  const image = new PNG({ width: WIDTH, height: HEIGHT });
  for (let ty = 0; ty < HEIGHT / 8; ty++) for (let tx = 0; tx < WIDTH / 8; tx++) {
    const tile = tilemap[ty * 64 + tx];
    PNG.bitblt(tiles, image, (tile % 16) * 8, Math.floor(tile / 16) * 8, 8, 8, tx * 8, ty * 8);
  }
  await writeFile(new URL("../assets/maps/hoenn-emerald.png", import.meta.url), PNG.sync.write(image));

  const region = await prisma.region.findUniqueOrThrow({ where: { identifier: "hoenn" }, include: { locations: true } });
  const locations = new Map(region.locations.map((location) => [location.identifier, location]));
  const sections = (JSON.parse(sectionsText) as { map_sections: { name: string; x?: number; y?: number; width?: number; height?: number }[] })
    .map_sections.filter((section) => section.width && section.name !== "UNDERWATER");
  const missing: string[] = [];
  const seen = new Set<number>();
  const points = sections.flatMap(({ name, x = 0, y = 0, width = 1, height = 1 }) => {
    const route = name.match(/^ROUTE (\d+)$/);
    const candidates = route ? [`hoenn-route-${route[1]}`] : [...(SPECIAL[name] ?? []), kebab(name), `hoenn-${kebab(name)}`];
    const location = candidates.map((candidate) => locations.get(candidate)).find(Boolean);
    if (!location || seen.has(location.id)) { if (!location) missing.push(name); return []; }
    seen.add(location.id);
    // Map squares start one tile right and two tiles down from the screen corner (MAPCURSOR_X_MIN/Y_MIN).
    return [{
      locationId: location.id, identifier: location.identifier,
      name: route ? `Rota ${route[1]}` : title(name), kind: route ? "route" : "place",
      x: (x + width / 2 + 1) * 8 / WIDTH, y: (y + height / 2 + 2) * 8 / HEIGHT,
    }];
  });
  console.log(`hoenn: ${points.length} marcadores; sem local no banco: ${missing.join(", ") || "nenhum"}`);
  if (dry) return;

  const versions = await prisma.gameVersion.findMany({ where: { identifier: { in: VERSIONS } } });
  for (const version of versions) {
    await prisma.$transaction(async (db) => {
      // Only towns, cities and routes are added to a version; other places must already be in that game.
      const existing = new Set((await db.versionLocation.findMany({
        where: { versionId: version.id, locationId: { in: points.map((point) => point.locationId) } }, select: { locationId: true },
      })).map((row) => row.locationId));
      const own = points.filter((point) => existing.has(point.locationId) || alwaysThere(point.identifier));
      await db.versionLocation.createMany({
        data: own.map((point) => ({ locationId: point.locationId, versionId: version.id, displayName: point.name })),
        skipDuplicates: true,
      });
      const previews = await db.versionLocation.findMany({
        where: { versionId: version.id, locationId: { in: own.map((point) => point.locationId) } },
        select: {
          locationId: true, _count: { select: { trainerBattles: true } },
          location: { select: { areas: { select: { _count: { select: { encounters: { where: { versionId: version.id } } } } } } } },
        },
      });
      const byLocation = new Map(previews.map((preview) => [preview.locationId, preview]));
      const markers = own.map((point) => {
        const preview = byLocation.get(point.locationId);
        return {
          ...point, trainers: preview?._count.trainerBattles ?? 0,
          encounters: preview?.location.areas.reduce((total, area) => total + area._count.encounters, 0) ?? 0,
        };
      });
      const id = `original-hoenn-${version.identifier}`;
      const map = { label: "Mapa original de Hoenn (Emerald)", uri: "/api/assets/maps/hoenn-emerald.png", sourceUrl, markers };
      await db.mapAsset.upsert({ where: { id }, create: { id, versionId: version.id, regionId: region.id, ...map }, update: map });
      console.log(`  ${version.identifier}: ${markers.length} marcadores`);
    }, { timeout: 20_000 });
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
