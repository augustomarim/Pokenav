import { expansionOf, expansionsFor } from "./game-expansions";
import { fileURLToPath } from "node:url";
import { acceptsFormat, competitive } from "./competitive";
import { coverage } from "./coverage";
import express, { type ErrorRequestHandler } from "express";
import { activeSession, auth, HttpError } from "./auth";
import { prisma } from './db';
import { compendium } from './compendium';
import { teamMembers } from './team-members';
import { publicCache } from "./cache";

export const app = express();
app.disable("x-powered-by");
// Behind Render (and the Vercel rewrite) the client IP comes from X-Forwarded-For; rate limits need it.
if (process.env.TRUST_PROXY) app.set("trust proxy", Number(process.env.TRUST_PROXY));
app.use("/api/assets/maps", express.static(fileURLToPath(new URL("../assets/maps", import.meta.url)), {
  index: false, dotfiles: "deny", maxAge: "1h",
}));
app.use(express.json({ limit: "16kb" }));
app.use("/api", publicCache);
app.get("/health", (_req, res) => { res.json({ status: "ok" }); });
app.use("/api/auth", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
}, auth);

app.get("/api/versions", async (_req, res) => {
  const versions = await prisma.gameVersion.findMany({
    orderBy: { id: "asc" },
    select: { id: true, identifier: true, group: { select: { identifier: true, generationId: true } } },
  });
  res.json(versions.map((version) => ({
    ...version, expansionOf: expansionOf(version.identifier)?.parent ?? null, expansions: expansionsFor(version.identifier),
  })));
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
  let rootId = species.id, parentId = species.parentId;
  for (let hops = 0; parentId && hops < 4; hops++) {
    rootId = parentId;
    parentId = (await prisma.species.findUnique({ where: { id: parentId }, select: { parentId: true } }))?.parentId ?? null;
  }
  const stage = { id: true, identifier: true, pokemon: { where: { isDefault: true }, select: {
    id: true, types: { select: { type: { select: { identifier: true } } }, orderBy: { slot: "asc" as const } },
  } } };
  const chain = await prisma.species.findUnique({ where: { id: rootId }, select: {
    ...stage, evolutions: { orderBy: { id: "asc" }, select: { ...stage, evolutions: { orderBy: { id: "asc" }, select: stage } } },
  } });
  res.json({ ...species, chain });
});

app.get("/api/teams", async (req, res) => {
  const { userId } = await activeSession(req);
  res.json(await prisma.team.findMany({
    where: { ownerId: userId },
    orderBy: { updatedAt: "desc" },
    include: {
      version: { select: { identifier: true, group: { select: { generationId: true } } } },
      members: { select: { slot: true, pokemonId: true }, orderBy: { slot: "asc" } },
      _count: { select: { members: true } },
    },
  }));
});

app.post("/api/teams", async (req, res) => {
  const { userId } = await activeSession(req);
  const { name, versionId, formatId } = req.body ?? {};
  if (typeof name !== "string" || !name.trim() || name.trim().length > 80 ||
      !Number.isInteger(versionId) || versionId < 1 || versionId > 2147483647) {
    throw new HttpError(400, "Informe um nome de até 80 caracteres e uma versão válida.");
  }
  const version = await prisma.gameVersion.findUnique({ where: { id: versionId }, include: { group: true } });
  if (!version) {
    throw new HttpError(404, "Versão do jogo não encontrada.");
  }
  if (expansionOf(version.identifier)) {
    throw new HttpError(422, "Selecione o jogo-base. As expansões já estão incluídas.");
  }
  if (formatId != null && (typeof formatId !== "string" || !acceptsFormat(version.group.identifier, formatId))) {
    throw new HttpError(422, "Formato competitivo incompatível com o jogo.");
  }
  const team = await prisma.team.create({
    data: { name: name.trim(), versionId, ownerId: userId, formatId: formatId ?? null },
  });
  res.status(201).json(team);
});

app.use('/api', compendium);
app.use('/api', competitive);
app.use('/api', coverage);
app.use('/api/teams', teamMembers);

app.use((_req, res) => { res.status(404).json({ error: "Rota não encontrada." }); });

const handleError: ErrorRequestHandler = (error, req, res, next) => {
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
  // Name and Prisma code only: enough to diagnose without logging request data.
  console.error("Falha na API", error instanceof Error ? error.name : "Erro desconhecido",
    typeof error?.code === "string" ? error.code : "", req.method, req.path);
  res.status(500).json({ error: "Erro interno." });
};
app.use(handleError);

