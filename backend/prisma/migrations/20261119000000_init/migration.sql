-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "pokenav";

-- CreateTable
CREATE TABLE "pokenav"."User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "passwordHash" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."Session" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."Team" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "versionId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Team_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."TeamMember" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "slot" INTEGER NOT NULL,
    "pokemonId" INTEGER NOT NULL,
    "nickname" TEXT,
    "level" INTEGER,
    "abilityId" INTEGER,
    "itemId" INTEGER,
    "natureId" INTEGER,

    CONSTRAINT "TeamMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."TeamMove" (
    "memberId" TEXT NOT NULL,
    "slot" INTEGER NOT NULL,
    "moveId" INTEGER NOT NULL,

    CONSTRAINT "TeamMove_pkey" PRIMARY KEY ("memberId","slot")
);

-- CreateTable
CREATE TABLE "pokenav"."Generation" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,

    CONSTRAINT "Generation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."Region" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,

    CONSTRAINT "Region_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."VersionGroup" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,
    "generationId" INTEGER NOT NULL,

    CONSTRAINT "VersionGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."GameVersion" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,
    "groupId" INTEGER NOT NULL,

    CONSTRAINT "GameVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."Species" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,
    "generationId" INTEGER NOT NULL,
    "parentId" INTEGER,
    "captureRate" INTEGER NOT NULL,
    "isLegendary" BOOLEAN NOT NULL,
    "isMythical" BOOLEAN NOT NULL,

    CONSTRAINT "Species_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."SpeciesEntry" (
    "speciesId" INTEGER NOT NULL,
    "versionId" INTEGER NOT NULL,
    "language" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "SpeciesEntry_pkey" PRIMARY KEY ("speciesId","versionId","language")
);

-- CreateTable
CREATE TABLE "pokenav"."Pokedex" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,
    "regionId" INTEGER,

    CONSTRAINT "Pokedex_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."DexEntry" (
    "speciesId" INTEGER NOT NULL,
    "pokedexId" INTEGER NOT NULL,
    "number" INTEGER NOT NULL,

    CONSTRAINT "DexEntry_pkey" PRIMARY KEY ("speciesId","pokedexId")
);

-- CreateTable
CREATE TABLE "pokenav"."Pokemon" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,
    "speciesId" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "weight" INTEGER NOT NULL,
    "isDefault" BOOLEAN NOT NULL,

    CONSTRAINT "Pokemon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."PokemonForm" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,
    "pokemonId" INTEGER NOT NULL,
    "introducedInId" INTEGER,
    "isDefault" BOOLEAN NOT NULL,
    "isBattleOnly" BOOLEAN NOT NULL,
    "isMega" BOOLEAN NOT NULL,

    CONSTRAINT "PokemonForm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."Type" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,

    CONSTRAINT "Type_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."TypeMatchup" (
    "attackerId" INTEGER NOT NULL,
    "defenderId" INTEGER NOT NULL,
    "damageFactor" INTEGER NOT NULL,

    CONSTRAINT "TypeMatchup_pkey" PRIMARY KEY ("attackerId","defenderId")
);

-- CreateTable
CREATE TABLE "pokenav"."PokemonType" (
    "pokemonId" INTEGER NOT NULL,
    "slot" INTEGER NOT NULL,
    "typeId" INTEGER NOT NULL,

    CONSTRAINT "PokemonType_pkey" PRIMARY KEY ("pokemonId","slot")
);

-- CreateTable
CREATE TABLE "pokenav"."Stat" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,

    CONSTRAINT "Stat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."PokemonStat" (
    "pokemonId" INTEGER NOT NULL,
    "statId" INTEGER NOT NULL,
    "baseStat" INTEGER NOT NULL,
    "effort" INTEGER NOT NULL,

    CONSTRAINT "PokemonStat_pkey" PRIMARY KEY ("pokemonId","statId")
);

-- CreateTable
CREATE TABLE "pokenav"."Ability" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,

    CONSTRAINT "Ability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."PokemonAbility" (
    "pokemonId" INTEGER NOT NULL,
    "slot" INTEGER NOT NULL,
    "abilityId" INTEGER NOT NULL,
    "isHidden" BOOLEAN NOT NULL,

    CONSTRAINT "PokemonAbility_pkey" PRIMARY KEY ("pokemonId","slot")
);

-- CreateTable
CREATE TABLE "pokenav"."Move" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,
    "generationId" INTEGER NOT NULL,
    "typeId" INTEGER NOT NULL,
    "power" INTEGER,
    "accuracy" INTEGER,
    "pp" INTEGER,
    "priority" INTEGER NOT NULL,

    CONSTRAINT "Move_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."LearnMethod" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,

    CONSTRAINT "LearnMethod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."Learnset" (
    "id" SERIAL NOT NULL,
    "pokemonId" INTEGER NOT NULL,
    "versionGroupId" INTEGER NOT NULL,
    "moveId" INTEGER NOT NULL,
    "methodId" INTEGER NOT NULL,
    "level" INTEGER NOT NULL,
    "order" INTEGER,
    "enhancementLevel" INTEGER,

    CONSTRAINT "Learnset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."Item" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,
    "cost" INTEGER NOT NULL,

    CONSTRAINT "Item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."Machine" (
    "number" INTEGER NOT NULL,
    "versionGroupId" INTEGER NOT NULL,
    "moveId" INTEGER NOT NULL,
    "itemId" INTEGER NOT NULL,

    CONSTRAINT "Machine_pkey" PRIMARY KEY ("versionGroupId","number")
);

-- CreateTable
CREATE TABLE "pokenav"."Berry" (
    "id" INTEGER NOT NULL,
    "itemId" INTEGER NOT NULL,
    "growthTime" INTEGER NOT NULL,
    "maxHarvest" INTEGER NOT NULL,
    "size" INTEGER NOT NULL,
    "smoothness" INTEGER NOT NULL,
    "soilDryness" INTEGER NOT NULL,
    "naturalGiftPower" INTEGER NOT NULL,

    CONSTRAINT "Berry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."Flavor" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,

    CONSTRAINT "Flavor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."BerryFlavor" (
    "berryId" INTEGER NOT NULL,
    "flavorId" INTEGER NOT NULL,
    "potency" INTEGER NOT NULL,

    CONSTRAINT "BerryFlavor_pkey" PRIMARY KEY ("berryId","flavorId")
);

-- CreateTable
CREATE TABLE "pokenav"."Nature" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,

    CONSTRAINT "Nature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pokenav"."_RegionToVersionGroup" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_RegionToVersionGroup_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "pokenav"."_PokedexToVersionGroup" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,

    CONSTRAINT "_PokedexToVersionGroup_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "pokenav"."User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "pokenav"."Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "pokenav"."Session"("userId");

-- CreateIndex
CREATE INDEX "Team_ownerId_idx" ON "pokenav"."Team"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamMember_teamId_slot_key" ON "pokenav"."TeamMember"("teamId", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "TeamMove_memberId_moveId_key" ON "pokenav"."TeamMove"("memberId", "moveId");

-- CreateIndex
CREATE UNIQUE INDEX "Generation_identifier_key" ON "pokenav"."Generation"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "Region_identifier_key" ON "pokenav"."Region"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "VersionGroup_identifier_key" ON "pokenav"."VersionGroup"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "GameVersion_identifier_key" ON "pokenav"."GameVersion"("identifier");

-- CreateIndex
CREATE INDEX "GameVersion_groupId_idx" ON "pokenav"."GameVersion"("groupId");

-- CreateIndex
CREATE UNIQUE INDEX "Species_identifier_key" ON "pokenav"."Species"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "Pokedex_identifier_key" ON "pokenav"."Pokedex"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "DexEntry_pokedexId_number_key" ON "pokenav"."DexEntry"("pokedexId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "Pokemon_identifier_key" ON "pokenav"."Pokemon"("identifier");

-- CreateIndex
CREATE INDEX "Pokemon_speciesId_idx" ON "pokenav"."Pokemon"("speciesId");

-- CreateIndex
CREATE UNIQUE INDEX "PokemonForm_identifier_key" ON "pokenav"."PokemonForm"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "Type_identifier_key" ON "pokenav"."Type"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "Stat_identifier_key" ON "pokenav"."Stat"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "Ability_identifier_key" ON "pokenav"."Ability"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "Move_identifier_key" ON "pokenav"."Move"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "LearnMethod_identifier_key" ON "pokenav"."LearnMethod"("identifier");

-- CreateIndex
CREATE INDEX "Learnset_pokemonId_versionGroupId_idx" ON "pokenav"."Learnset"("pokemonId", "versionGroupId");

-- CreateIndex
CREATE INDEX "Learnset_moveId_versionGroupId_idx" ON "pokenav"."Learnset"("moveId", "versionGroupId");

-- CreateIndex
CREATE UNIQUE INDEX "Item_identifier_key" ON "pokenav"."Item"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "Berry_itemId_key" ON "pokenav"."Berry"("itemId");

-- CreateIndex
CREATE UNIQUE INDEX "Flavor_identifier_key" ON "pokenav"."Flavor"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "Nature_identifier_key" ON "pokenav"."Nature"("identifier");

-- CreateIndex
CREATE INDEX "_RegionToVersionGroup_B_index" ON "pokenav"."_RegionToVersionGroup"("B");

-- CreateIndex
CREATE INDEX "_PokedexToVersionGroup_B_index" ON "pokenav"."_PokedexToVersionGroup"("B");

-- AddForeignKey
ALTER TABLE "pokenav"."Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "pokenav"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Team" ADD CONSTRAINT "Team_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "pokenav"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Team" ADD CONSTRAINT "Team_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "pokenav"."GameVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TeamMember" ADD CONSTRAINT "TeamMember_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "pokenav"."Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TeamMember" ADD CONSTRAINT "TeamMember_pokemonId_fkey" FOREIGN KEY ("pokemonId") REFERENCES "pokenav"."Pokemon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TeamMember" ADD CONSTRAINT "TeamMember_abilityId_fkey" FOREIGN KEY ("abilityId") REFERENCES "pokenav"."Ability"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TeamMember" ADD CONSTRAINT "TeamMember_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "pokenav"."Item"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TeamMember" ADD CONSTRAINT "TeamMember_natureId_fkey" FOREIGN KEY ("natureId") REFERENCES "pokenav"."Nature"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TeamMove" ADD CONSTRAINT "TeamMove_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "pokenav"."TeamMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TeamMove" ADD CONSTRAINT "TeamMove_moveId_fkey" FOREIGN KEY ("moveId") REFERENCES "pokenav"."Move"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."VersionGroup" ADD CONSTRAINT "VersionGroup_generationId_fkey" FOREIGN KEY ("generationId") REFERENCES "pokenav"."Generation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."GameVersion" ADD CONSTRAINT "GameVersion_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "pokenav"."VersionGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Species" ADD CONSTRAINT "Species_generationId_fkey" FOREIGN KEY ("generationId") REFERENCES "pokenav"."Generation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Species" ADD CONSTRAINT "Species_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "pokenav"."Species"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."SpeciesEntry" ADD CONSTRAINT "SpeciesEntry_speciesId_fkey" FOREIGN KEY ("speciesId") REFERENCES "pokenav"."Species"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."SpeciesEntry" ADD CONSTRAINT "SpeciesEntry_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "pokenav"."GameVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Pokedex" ADD CONSTRAINT "Pokedex_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "pokenav"."Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."DexEntry" ADD CONSTRAINT "DexEntry_speciesId_fkey" FOREIGN KEY ("speciesId") REFERENCES "pokenav"."Species"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."DexEntry" ADD CONSTRAINT "DexEntry_pokedexId_fkey" FOREIGN KEY ("pokedexId") REFERENCES "pokenav"."Pokedex"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Pokemon" ADD CONSTRAINT "Pokemon_speciesId_fkey" FOREIGN KEY ("speciesId") REFERENCES "pokenav"."Species"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonForm" ADD CONSTRAINT "PokemonForm_pokemonId_fkey" FOREIGN KEY ("pokemonId") REFERENCES "pokenav"."Pokemon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonForm" ADD CONSTRAINT "PokemonForm_introducedInId_fkey" FOREIGN KEY ("introducedInId") REFERENCES "pokenav"."VersionGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TypeMatchup" ADD CONSTRAINT "TypeMatchup_attackerId_fkey" FOREIGN KEY ("attackerId") REFERENCES "pokenav"."Type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TypeMatchup" ADD CONSTRAINT "TypeMatchup_defenderId_fkey" FOREIGN KEY ("defenderId") REFERENCES "pokenav"."Type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonType" ADD CONSTRAINT "PokemonType_pokemonId_fkey" FOREIGN KEY ("pokemonId") REFERENCES "pokenav"."Pokemon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonType" ADD CONSTRAINT "PokemonType_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "pokenav"."Type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonStat" ADD CONSTRAINT "PokemonStat_pokemonId_fkey" FOREIGN KEY ("pokemonId") REFERENCES "pokenav"."Pokemon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonStat" ADD CONSTRAINT "PokemonStat_statId_fkey" FOREIGN KEY ("statId") REFERENCES "pokenav"."Stat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonAbility" ADD CONSTRAINT "PokemonAbility_pokemonId_fkey" FOREIGN KEY ("pokemonId") REFERENCES "pokenav"."Pokemon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonAbility" ADD CONSTRAINT "PokemonAbility_abilityId_fkey" FOREIGN KEY ("abilityId") REFERENCES "pokenav"."Ability"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Move" ADD CONSTRAINT "Move_generationId_fkey" FOREIGN KEY ("generationId") REFERENCES "pokenav"."Generation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Move" ADD CONSTRAINT "Move_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "pokenav"."Type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Learnset" ADD CONSTRAINT "Learnset_pokemonId_fkey" FOREIGN KEY ("pokemonId") REFERENCES "pokenav"."Pokemon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Learnset" ADD CONSTRAINT "Learnset_versionGroupId_fkey" FOREIGN KEY ("versionGroupId") REFERENCES "pokenav"."VersionGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Learnset" ADD CONSTRAINT "Learnset_moveId_fkey" FOREIGN KEY ("moveId") REFERENCES "pokenav"."Move"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Learnset" ADD CONSTRAINT "Learnset_methodId_fkey" FOREIGN KEY ("methodId") REFERENCES "pokenav"."LearnMethod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Machine" ADD CONSTRAINT "Machine_versionGroupId_fkey" FOREIGN KEY ("versionGroupId") REFERENCES "pokenav"."VersionGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Machine" ADD CONSTRAINT "Machine_moveId_fkey" FOREIGN KEY ("moveId") REFERENCES "pokenav"."Move"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Machine" ADD CONSTRAINT "Machine_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "pokenav"."Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."Berry" ADD CONSTRAINT "Berry_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "pokenav"."Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."BerryFlavor" ADD CONSTRAINT "BerryFlavor_berryId_fkey" FOREIGN KEY ("berryId") REFERENCES "pokenav"."Berry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."BerryFlavor" ADD CONSTRAINT "BerryFlavor_flavorId_fkey" FOREIGN KEY ("flavorId") REFERENCES "pokenav"."Flavor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."_RegionToVersionGroup" ADD CONSTRAINT "_RegionToVersionGroup_A_fkey" FOREIGN KEY ("A") REFERENCES "pokenav"."Region"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."_RegionToVersionGroup" ADD CONSTRAINT "_RegionToVersionGroup_B_fkey" FOREIGN KEY ("B") REFERENCES "pokenav"."VersionGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."_PokedexToVersionGroup" ADD CONSTRAINT "_PokedexToVersionGroup_A_fkey" FOREIGN KEY ("A") REFERENCES "pokenav"."Pokedex"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."_PokedexToVersionGroup" ADD CONSTRAINT "_PokedexToVersionGroup_B_fkey" FOREIGN KEY ("B") REFERENCES "pokenav"."VersionGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "pokenav"."TeamMember"
  ADD CONSTRAINT "TeamMember_slot_range" CHECK ("slot" BETWEEN 1 AND 6),
  ADD CONSTRAINT "TeamMember_level_range" CHECK ("level" BETWEEN 1 AND 100);

ALTER TABLE "pokenav"."TeamMove"
  ADD CONSTRAINT "TeamMove_slot_range" CHECK ("slot" BETWEEN 1 AND 4);
