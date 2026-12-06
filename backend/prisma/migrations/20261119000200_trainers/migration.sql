-- CreateEnum
CREATE TYPE "pokenav"."TrainerRole" AS ENUM ('ROUTE', 'GYM_LEADER', 'ELITE_FOUR', 'CHAMPION', 'RIVAL', 'OTHER');

-- CreateTable
CREATE TABLE "pokenav"."Trainer" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "trainerClass" TEXT,

    CONSTRAINT "Trainer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."TrainerBattle" (
    "id" TEXT NOT NULL,
    "trainerId" TEXT NOT NULL,
    "versionId" INTEGER NOT NULL,
    "role" "pokenav"."TrainerRole" NOT NULL,
    "location" TEXT,
    "stage" TEXT,
    "battleFormat" TEXT,
    "prizeMoney" INTEGER,
    "source" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,

    CONSTRAINT "TrainerBattle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."TrainerPartyMember" (
    "id" TEXT NOT NULL,
    "battleId" TEXT NOT NULL,
    "slot" INTEGER NOT NULL,
    "pokemonId" INTEGER NOT NULL,
    "level" INTEGER,
    "gender" "pokenav"."PokemonGender",
    "shiny" BOOLEAN,
    "abilityId" INTEGER,
    "itemId" INTEGER,
    "natureId" INTEGER,

    CONSTRAINT "TrainerPartyMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."TrainerPartyMove" (
    "memberId" TEXT NOT NULL,
    "slot" INTEGER NOT NULL,
    "moveId" INTEGER NOT NULL,

    CONSTRAINT "TrainerPartyMove_pkey" PRIMARY KEY ("memberId","slot")
);

-- CreateIndex
CREATE INDEX "Trainer_name_idx" ON "pokenav"."Trainer"("name");

-- CreateIndex
CREATE INDEX "TrainerBattle_trainerId_versionId_idx" ON "pokenav"."TrainerBattle"("trainerId", "versionId");

-- CreateIndex
CREATE INDEX "TrainerBattle_versionId_role_location_idx" ON "pokenav"."TrainerBattle"("versionId", "role", "location");

-- CreateIndex
CREATE UNIQUE INDEX "TrainerBattle_versionId_source_sourceKey_key" ON "pokenav"."TrainerBattle"("versionId", "source", "sourceKey");

-- CreateIndex
CREATE INDEX "TrainerPartyMember_pokemonId_idx" ON "pokenav"."TrainerPartyMember"("pokemonId");

-- CreateIndex
CREATE UNIQUE INDEX "TrainerPartyMember_battleId_slot_key" ON "pokenav"."TrainerPartyMember"("battleId", "slot");

-- AddForeignKey
ALTER TABLE "pokenav"."TrainerBattle" ADD CONSTRAINT "TrainerBattle_trainerId_fkey" FOREIGN KEY ("trainerId") REFERENCES "pokenav"."Trainer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TrainerBattle" ADD CONSTRAINT "TrainerBattle_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "pokenav"."GameVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TrainerPartyMember" ADD CONSTRAINT "TrainerPartyMember_battleId_fkey" FOREIGN KEY ("battleId") REFERENCES "pokenav"."TrainerBattle"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TrainerPartyMember" ADD CONSTRAINT "TrainerPartyMember_pokemonId_fkey" FOREIGN KEY ("pokemonId") REFERENCES "pokenav"."Pokemon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TrainerPartyMember" ADD CONSTRAINT "TrainerPartyMember_abilityId_fkey" FOREIGN KEY ("abilityId") REFERENCES "pokenav"."Ability"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TrainerPartyMember" ADD CONSTRAINT "TrainerPartyMember_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "pokenav"."Item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TrainerPartyMember" ADD CONSTRAINT "TrainerPartyMember_natureId_fkey" FOREIGN KEY ("natureId") REFERENCES "pokenav"."Nature"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TrainerPartyMove" ADD CONSTRAINT "TrainerPartyMove_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "pokenav"."TrainerPartyMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TrainerPartyMove" ADD CONSTRAINT "TrainerPartyMove_moveId_fkey" FOREIGN KEY ("moveId") REFERENCES "pokenav"."Move"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

