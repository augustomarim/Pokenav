import { coverage } from "./coverage";
import express, { type ErrorRequestHandler } from "express";
import { activeSession, auth, HttpError } from "./auth";
import { prisma } from './db';
import { compendium } from './compendium';
import { teamMembers } from './team-members';

export const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "16kb" }));
app.get("/health", (_req, res) => { res.json({ status: "ok" }); });
app.use("/api/auth", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
}, auth);

app.get("/api/versions", async (_req, res) => {
  res.json(await prisma.gameVersion.findMany({
    orderBy: { id: "asc" },
    select: { id: true, identifier: true, group: { select: { identifier: true, generationId: true } } },
  }));
});

app.get("/api/pokemon/:identifier", async (req, res) => {
  const species = await prisma.species.findUnique({
    where: { identifier: req.params.identifier },
    include: {
      dexEntries: { include: { pokedex: true }, orderBy: { pokedexId: "asc" } },
      entries: {
        include: { version: { select: { identifier: true } } },
        orderBy: [{ versionId: "asc" }, { language: "asc" }],
      },
      pokemon: {
        include: {
          forms: true,
          stats: { include: { stat: true } },
          types: { include: { type: true } },
          abilities: { include: { ability: true } },
        },
        orderBy: [{ isDefault: "desc" }, { id: "asc" }],
      },
    },
  });
  if (!species) throw new HttpError(404, "Espécie não encontrada.");
  res.json(species);
});

app.get("/api/teams", async (req, res) => {
  const { userId } = await activeSession(req);
  res.json(await prisma.team.findMany({
    where: { ownerId: userId },
    orderBy: { updatedAt: "desc" },
    include: { version: { select: { identifier: true } }, _count: { select: { members: true } } },
  }));
});

app.post("/api/teams", async (req, res) => {
  const { userId } = await activeSession(req);
  const { name, versionId } = req.body ?? {};
  if (typeof name !== "string" || !name.trim() || name.trim().length > 80 ||
      !Number.isInteger(versionId) || versionId < 1 || versionId > 2147483647) {
    throw new HttpError(400, "Informe um nome de até 80 caracteres e uma versão válida.");
  }
  if (!await prisma.gameVersion.findUnique({ where: { id: versionId }, select: { id: true } })) {
    throw new HttpError(404, "Versão do jogo não encontrada.");
  }
  const team = await prisma.team.create({ data: { name: name.trim(), versionId, ownerId: userId } });
  res.status(201).json(team);
});

app.use('/api', compendium);
app.use('/api', coverage);
app.use('/api/teams', teamMembers);

app.use((_req, res) => { res.status(404).json({ error: "Rota não encontrada." }); });

const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error?.type === "entity.parse.failed" || error?.type === "entity.too.large") {
    const status = error.type === "entity.too.large" ? 413 : 400;
    res.status(status).json({ error: "Corpo da requisição inválido ou grande demais." });
    return;
  }
  console.error("Falha na API", error instanceof Error ? error.name : "Erro desconhecido");
  res.status(500).json({ error: "Erro interno." });
};
app.use(handleError);

