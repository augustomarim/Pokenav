import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Router, type Request } from "express";
import rateLimit from "express-rate-limit";
import { jwtVerify, SignJWT } from "jose";
import { Prisma } from "../generated/prisma/client";
import { prisma } from "./db";

const jwtSecret = process.env.AUTH_SECRET;
if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32) {
  throw new Error("Defina AUTH_SECRET com pelo menos 32 bytes no .env.");
}

const secret = Buffer.from(jwtSecret);
const deriveKey = promisify(scrypt);
const sessionDuration = 30 * 24 * 60 * 60 * 1000;
const userFields = { id: true, email: true, name: true, avatar: true, theme: true, game: true, createdAt: true } as const;

export const auth = Router();

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function passwordHash(password: string, salt = randomBytes(16).toString("hex")) {
  const key = (await deriveKey(password, salt, 64)) as Buffer;
  return salt + ":" + key.toString("hex");
}

const dummyHash = passwordHash(randomBytes(32).toString("hex"));

async function validPassword(password: string, stored: string) {
  const [salt] = stored.split(":");
  const candidate = await passwordHash(password, salt);
  const expected = Buffer.from(stored);
  const actual = Buffer.from(candidate);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function credentials(body: unknown) {
  const { email, password } = (body ?? {}) as Record<string, unknown>;
  if (typeof email !== "string" || email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== "string" || password.length < 12 || password.length > 128) {
    throw new HttpError(400, "Informe um e-mail válido e uma senha de 12 a 128 caracteres.");
  }
  return { email: email.trim().toLowerCase(), password };
}

function newRefreshToken() {
  return randomBytes(32).toString("base64url");
}

async function accessToken(userId: string, sessionId: string) {
  return new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer("pokenav")
    .setAudience("pokenav-api")
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(secret);
}

async function createSession(db: Prisma.TransactionClient, userId: string) {
  const refreshToken = newRefreshToken();
  const expiresAt = new Date(Date.now() + sessionDuration);
  const session = await db.session.create({
    data: {
      userId,
      expiresAt,
      refreshTokens: { create: { tokenHash: digest(refreshToken), expiresAt } },
    },
  });
  return { accessToken: await accessToken(userId, session.id), refreshToken };
}

export async function activeSession(req: Request) {
  const token = req.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
  const unauthorized = new HttpError(401, "Sessão inválida ou expirada.");
  if (!token) throw unauthorized;

  const verified = await jwtVerify(token, secret, {
    algorithms: ["HS256"], issuer: "pokenav", audience: "pokenav-api",
  }).catch(() => null);
  const { sid, sub } = verified?.payload ?? {};
  if (typeof sid !== "string" || typeof sub !== "string") throw unauthorized;

  const session = await prisma.session.findFirst({
    where: { id: sid, userId: sub, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true, userId: true, user: { select: userFields } },
  });
  if (!session) throw unauthorized;
  return session;
}

const attempts = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Muitas tentativas. Tente novamente mais tarde." },
});

auth.post("/register", attempts, async (req, res) => {
  const { email, password } = credentials(req.body);
  const hash = await passwordHash(password);
  try {
    const result = await prisma.$transaction(async (db) => {
      const user = await db.user.create({
        data: { email, passwordHash: hash },
        select: userFields,
      });
      return { user, ...await createSession(db, user.id) };
    });
    res.status(201).json(result);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new HttpError(409, "E-mail já cadastrado.");
    }
    throw error;
  }
});

auth.post("/login", attempts, async (req, res) => {
  const { email, password } = credentials(req.body);
  const user = await prisma.user.findUnique({
    where: { email },
    select: { ...userFields, passwordHash: true },
  });
  const valid = await validPassword(password, user?.passwordHash ?? await dummyHash);
  if (!user?.passwordHash || !valid) throw new HttpError(401, "E-mail ou senha inválidos.");
  res.json({
    user: { id: user.id, email: user.email, name: user.name, avatar: user.avatar, theme: user.theme, game: user.game, createdAt: user.createdAt },
    ...await createSession(prisma, user.id),
  });
});

auth.post("/refresh", async (req, res) => {
  const value: unknown = req.body?.refreshToken;
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(value)) {
    throw new HttpError(400, "Informe um refresh token válido.");
  }

  const result = await prisma.$transaction(async (db) => {
    const token = await db.refreshToken.findUnique({
      where: { tokenHash: digest(value) },
      include: { session: true },
    });
    const now = new Date();
    if (!token || token.revokedAt || token.expiresAt <= now ||
        token.session.revokedAt || token.session.expiresAt <= now) return null;

    const claimed = await db.refreshToken.updateMany({
      where: { id: token.id, usedAt: null },
      data: { usedAt: now },
    });
    if (claimed.count === 0) {
      await db.session.updateMany({
        where: { id: token.sessionId, revokedAt: null },
        data: { revokedAt: now },
      });
      return null;
    }

    const refreshToken = newRefreshToken();
    await db.refreshToken.create({
      data: {
        sessionId: token.sessionId,
        previousId: token.id,
        tokenHash: digest(refreshToken),
        expiresAt: token.session.expiresAt,
      },
    });
    return { accessToken: await accessToken(token.session.userId, token.sessionId), refreshToken };
  });

  if (!result) throw new HttpError(401, "Sessão inválida ou expirada.");
  res.json(result);
});

auth.get("/me", async (req, res) => {
  res.json((await activeSession(req)).user);
});

auth.patch("/me", async (req, res) => {
  const session = await activeSession(req);
  const { name, avatar, theme, game } = (req.body ?? {}) as Record<string, unknown>;
  const data: { name?: string | null; avatar?: number | null; theme?: string | null; game?: string | null } = {};
  if (name !== undefined) {
    if (name !== null && (typeof name !== "string" || name.trim().length > 40)) throw new HttpError(400, "Nome inválido.");
    data.name = typeof name === "string" && name.trim() ? name.trim() : null;
  }
  if (avatar !== undefined) {
    if (avatar !== null && (typeof avatar !== "number" || !Number.isInteger(avatar) ||
        !await prisma.pokemon.findUnique({ where: { id: avatar }, select: { id: true } }))) throw new HttpError(400, "Avatar inválido.");
    data.avatar = avatar;
  }
  if (theme !== undefined) {
    if (theme !== null && theme !== "light" && theme !== "dark") throw new HttpError(400, "Tema inválido.");
    data.theme = theme;
  }
  if (game !== undefined) {
    if (game !== null && (typeof game !== "string" ||
        !await prisma.gameVersion.findUnique({ where: { identifier: game }, select: { id: true } }))) throw new HttpError(400, "Jogo inválido.");
    data.game = game;
  }
  res.json(await prisma.user.update({ where: { id: session.userId }, data, select: userFields }));
});

auth.get("/me/stats", async (req, res) => {
  const session = await activeSession(req);
  const [teams, members] = await Promise.all([
    prisma.team.count({ where: { ownerId: session.userId } }),
    prisma.teamMember.count({ where: { team: { ownerId: session.userId } } }),
  ]);
  res.json({ teams, members });
});

auth.post("/password", attempts, async (req, res) => {
  const session = await activeSession(req);
  const { current, next } = (req.body ?? {}) as Record<string, unknown>;
  if (typeof current !== "string" || typeof next !== "string" || next.length < 12 || next.length > 128) {
    throw new HttpError(400, "A nova senha precisa ter de 12 a 128 caracteres.");
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.userId }, select: { passwordHash: true } });
  if (!user.passwordHash || !await validPassword(current, user.passwordHash)) throw new HttpError(401, "Senha atual incorreta.");
  // A new password signs out every other device; this one stays.
  await prisma.$transaction([
    prisma.user.update({ where: { id: session.userId }, data: { passwordHash: await passwordHash(next) } }),
    prisma.session.updateMany({ where: { userId: session.userId, id: { not: session.id }, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  res.sendStatus(204);
});

auth.post("/logout-others", async (req, res) => {
  const session = await activeSession(req);
  const { count } = await prisma.session.updateMany({
    where: { userId: session.userId, id: { not: session.id }, revokedAt: null }, data: { revokedAt: new Date() },
  });
  res.json({ revoked: count });
});

auth.post("/logout", async (req, res) => {
  const session = await activeSession(req);
  await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
  res.sendStatus(204);
});

