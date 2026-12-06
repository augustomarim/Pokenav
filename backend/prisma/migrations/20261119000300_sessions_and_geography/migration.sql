-- CreateEnum
CREATE TYPE "pokenav"."LocationKind" AS ENUM ('ROUTE', 'CITY', 'TOWN', 'CAVE', 'DUNGEON', 'OTHER');

-- AlterTable
ALTER TABLE "pokenav"."Session" ADD COLUMN     "revokedAt" TIMESTAMP(3),
ALTER COLUMN "tokenHash" DROP NOT NULL;

-- AlterTable
ALTER TABLE "pokenav"."TrainerBattle" ADD COLUMN     "locationId" INTEGER;

-- CreateTable
CREATE TABLE "pokenav"."RefreshToken" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "previousId" TEXT,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."Location" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,
    "regionId" INTEGER,
    "kind" "pokenav"."LocationKind",

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."LocationArea" (
    "id" INTEGER NOT NULL,
    "locationId" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,

    CONSTRAINT "LocationArea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."VersionLocation" (
    "versionId" INTEGER NOT NULL,
    "locationId" INTEGER NOT NULL,
    "displayName" TEXT,
    "summary" TEXT,

    CONSTRAINT "VersionLocation_pkey" PRIMARY KEY ("versionId","locationId")
);

-- CreateTable
CREATE TABLE "pokenav"."MapConnection" (
    "versionId" INTEGER NOT NULL,
    "fromLocationId" INTEGER NOT NULL,
    "toLocationId" INTEGER NOT NULL,
    "requirement" TEXT,
    "source" TEXT,

    CONSTRAINT "MapConnection_pkey" PRIMARY KEY ("versionId","fromLocationId","toLocationId")
);

-- CreateTable
CREATE TABLE "pokenav"."MapAsset" (
    "id" TEXT NOT NULL,
    "versionId" INTEGER NOT NULL,
    "regionId" INTEGER,
    "locationId" INTEGER,
    "label" TEXT NOT NULL,
    "uri" TEXT NOT NULL,
    "sourceUrl" TEXT,

    CONSTRAINT "MapAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."WildEncounter" (
    "id" INTEGER NOT NULL,
    "versionId" INTEGER NOT NULL,
    "areaId" INTEGER NOT NULL,
    "pokemonId" INTEGER NOT NULL,
    "method" TEXT NOT NULL,
    "minLevel" INTEGER NOT NULL,
    "maxLevel" INTEGER NOT NULL,
    "rarity" INTEGER,
    "conditions" TEXT[],

    CONSTRAINT "WildEncounter_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "pokenav"."RefreshToken"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "RefreshToken_sessionId_id_key" ON "pokenav"."RefreshToken"("sessionId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "RefreshToken_sessionId_previousId_key" ON "pokenav"."RefreshToken"("sessionId", "previousId");

-- CreateIndex
CREATE UNIQUE INDEX "Location_identifier_key" ON "pokenav"."Location"("identifier");

-- CreateIndex
CREATE INDEX "Location_regionId_kind_idx" ON "pokenav"."Location"("regionId", "kind");

-- CreateIndex
CREATE INDEX "LocationArea_locationId_idx" ON "pokenav"."LocationArea"("locationId");

-- CreateIndex
CREATE INDEX "VersionLocation_locationId_idx" ON "pokenav"."VersionLocation"("locationId");

-- CreateIndex
CREATE INDEX "MapAsset_versionId_regionId_idx" ON "pokenav"."MapAsset"("versionId", "regionId");

-- CreateIndex
CREATE INDEX "MapAsset_versionId_locationId_idx" ON "pokenav"."MapAsset"("versionId", "locationId");

-- CreateIndex
CREATE INDEX "WildEncounter_versionId_areaId_idx" ON "pokenav"."WildEncounter"("versionId", "areaId");

-- CreateIndex
CREATE INDEX "WildEncounter_pokemonId_versionId_idx" ON "pokenav"."WildEncounter"("pokemonId", "versionId");

-- AddForeignKey
ALTER TABLE "pokenav"."TrainerBattle" ADD CONSTRAINT "TrainerBattle_versionId_locationId_fkey" FOREIGN KEY ("versionId", "locationId") REFERENCES "pokenav"."VersionLocation"("versionId", "locationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."RefreshToken" ADD CONSTRAINT "RefreshToken_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "pokenav"."Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."RefreshToken" ADD CONSTRAINT "RefreshToken_sessionId_previousId_fkey" FOREIGN KEY ("sessionId", "previousId") REFERENCES "pokenav"."RefreshToken"("sessionId", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "pokenav"."Location" ADD CONSTRAINT "Location_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "pokenav"."Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."LocationArea" ADD CONSTRAINT "LocationArea_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "pokenav"."Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."VersionLocation" ADD CONSTRAINT "VersionLocation_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "pokenav"."GameVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."VersionLocation" ADD CONSTRAINT "VersionLocation_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "pokenav"."Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."MapConnection" ADD CONSTRAINT "MapConnection_versionId_fromLocationId_fkey" FOREIGN KEY ("versionId", "fromLocationId") REFERENCES "pokenav"."VersionLocation"("versionId", "locationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."MapConnection" ADD CONSTRAINT "MapConnection_versionId_toLocationId_fkey" FOREIGN KEY ("versionId", "toLocationId") REFERENCES "pokenav"."VersionLocation"("versionId", "locationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."MapAsset" ADD CONSTRAINT "MapAsset_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "pokenav"."GameVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."MapAsset" ADD CONSTRAINT "MapAsset_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "pokenav"."Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."MapAsset" ADD CONSTRAINT "MapAsset_versionId_locationId_fkey" FOREIGN KEY ("versionId", "locationId") REFERENCES "pokenav"."VersionLocation"("versionId", "locationId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."WildEncounter" ADD CONSTRAINT "WildEncounter_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "pokenav"."GameVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."WildEncounter" ADD CONSTRAINT "WildEncounter_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "pokenav"."LocationArea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."WildEncounter" ADD CONSTRAINT "WildEncounter_pokemonId_fkey" FOREIGN KEY ("pokemonId") REFERENCES "pokenav"."Pokemon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

