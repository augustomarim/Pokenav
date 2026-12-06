import { readFile } from "node:fs/promises";
import { prisma } from "../src/db";

const mapSource = "https://blog.vjeux.com/2023/project/pokemon-red-blue-map.html";
const graphSource = "https://github.com/pret/pokered/tree/master/data/maps/headers";

async function importMaps() {
  const edges: [string, string][] = JSON.parse(await readFile(
    new URL("../data/raw/pret/red-blue-connections.json", import.meta.url), "utf8",
  ));
  const [region, versions] = await Promise.all([
    prisma.region.findUniqueOrThrow({ where: { identifier: "kanto" }, include: { locations: true } }),
    prisma.gameVersion.findMany({ where: { identifier: { in: ["red", "blue"] } } }),
  ]);
  const normalize = (value: string) => value.toLowerCase().replace(/^kanto-/, "").replace(/[^a-z0-9]/g, "");
  const locations = new Map(region.locations.map((location) => [normalize(location.identifier), location.id]));
  const connections = edges.flatMap(([from, to]) => {
    const fromLocationId = locations.get(normalize(from));
    const toLocationId = locations.get(normalize(to));
    if (!fromLocationId || !toLocationId) return [];
    return versions.map((version) => ({ versionId: version.id, fromLocationId, toLocationId, source: graphSource }));
  });
  const appearances = new Map<string, { versionId: number; locationId: number }>();
  for (const edge of connections) {
    for (const locationId of [edge.fromLocationId, edge.toLocationId]) {
      appearances.set(`${edge.versionId}:${locationId}`, { versionId: edge.versionId, locationId });
    }
  }

  await prisma.$transaction(async (db) => {
    await db.versionLocation.createMany({ data: [...appearances.values()], skipDuplicates: true });
    await db.mapConnection.createMany({ data: connections, skipDuplicates: true });
    await db.mapAsset.createMany({
      data: versions.map((version) => ({
        id: `vjeux-kanto-${version.identifier}`, versionId: version.id, regionId: region.id,
        label: "Mapa de Kanto · Red/Blue", uri: mapSource, sourceUrl: mapSource,
      })),
      skipDuplicates: true,
    });
  }, { timeout: 20_000 });
  console.log({ versoes: versions.length, conexoes: connections.length, fonte: graphSource });
}

importMaps().catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
