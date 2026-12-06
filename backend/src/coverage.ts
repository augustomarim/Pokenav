import { Router } from "express";
import { HttpError } from "./auth";
import { prisma } from "./db";

export const coverage = Router();

coverage.get("/versions/:version/coverage", async (req, res) => {
  const version = await prisma.gameVersion.findUnique({ where: { identifier: req.params.version } });
  if (!version) throw new HttpError(404, "Versão não encontrada.");
  const [speciesEntries, learnsets, locations, encounters, trainerBattles, maps, mapConnections] = await Promise.all([
    prisma.speciesEntry.count({ where: { versionId: version.id } }),
    prisma.learnset.count({ where: { versionGroupId: version.groupId } }),
    prisma.versionLocation.count({ where: { versionId: version.id } }),
    prisma.wildEncounter.count({ where: { versionId: version.id } }),
    prisma.trainerBattle.count({ where: { versionId: version.id } }),
    prisma.mapAsset.count({ where: { versionId: version.id } }),
    prisma.mapConnection.count({ where: { versionId: version.id } }),
  ]);
  res.json({ version: version.identifier, speciesEntries, learnsets, locations, encounters, trainerBattles, maps, mapConnections });
});

