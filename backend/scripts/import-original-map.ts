import { readFile, writeFile } from "node:fs/promises";
import { PNG } from "pngjs";
import { prisma } from "../src/db";

const raw = (name: string) => new URL(`../data/raw/pret/${name}`, import.meta.url);
const sourceUrl = "https://github.com/pret/pokered/tree/master/gfx/town_map";
const width = 160;
const height = 144;

async function generateMap() {
  const [graphics, rle, entries] = await Promise.all([
    readFile(raw("town_map.png")), readFile(raw("town_map.rle")), readFile(raw("town_map_entries.asm"), "utf8"),
  ]);
  const tileset = PNG.sync.read(graphics);
  const tiles: number[] = [];
  for (const byte of rle) {
    if (byte === 0) break;
    tiles.push(...Array<number>(byte & 15).fill(byte >> 4));
  }
  if (tileset.width !== 32 || tileset.height !== 32 || tiles.length !== 360) {
    throw new Error("Formato inesperado nos gráficos originais.");
  }
  const image = new PNG({ width, height });
  tiles.forEach((tile, index) => {
    PNG.bitblt(tileset, image, (tile % 4) * 8, Math.floor(tile / 4) * 8, 8, 8,
      (index % 20) * 8, Math.floor(index / 20) * 8);
  });
  await writeFile(new URL("../assets/maps/kanto-rby.png", import.meta.url), PNG.sync.write(image));

  const region = await prisma.region.findUniqueOrThrow({ where: { identifier: "kanto" }, include: { locations: true } });
  const locations = new Map(region.locations.map((location) => [location.identifier, location]));
  const positions = [...entries.matchAll(/^\s*outdoor_map\s+(\d+),\s*(\d+),\s*(\w+)Name\s*$/gm)];
  const points = positions.flatMap(([, tileX, tileY, name]) => {
    const route = name.match(/^Route(\d+)$/);
    let identifier = route ? `kanto-route-${route[1]}` : name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
    if (route && !locations.has(identifier)) identifier = `kanto-sea-route-${route[1]}`;
    const location = locations.get(identifier);
    if (!location) throw new Error(`Local de Kanto não encontrado: ${identifier}`);
    return [{
      locationId: location.id, identifier, name: route ? `Rota ${route[1]}` : name.replace(/([a-z])([A-Z])/g, "$1 $2"),
      kind: route ? "route" : "place",
      x: (Number(tileX) * 8 + 20) / width, y: (Number(tileY) * 8 + 12) / height,
    }];
  });
  const versions = await prisma.gameVersion.findMany({ where: { identifier: { in: ["red", "blue"] } } });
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
      const map = { label: "Mapa original de Kanto", uri: "/api/assets/maps/kanto-rby.png", sourceUrl, markers };
      await db.mapAsset.upsert({
        where: { id: `original-kanto-${version.identifier}` },
        create: { id: `original-kanto-${version.identifier}`, versionId: version.id, regionId: region.id, ...map },
        update: map,
      });
    }, { timeout: 20_000 });
  }
  console.log(`${points.length} marcadores por versão em Red e Blue.`);
}

generateMap().catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());

