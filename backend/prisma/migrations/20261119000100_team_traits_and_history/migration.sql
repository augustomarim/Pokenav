-- CreateEnum
CREATE TYPE "pokenav"."PokemonGender" AS ENUM ('MALE', 'FEMALE', 'GENDERLESS');

-- AlterTable
ALTER TABLE "pokenav"."TeamMember" ADD COLUMN     "gender" "pokenav"."PokemonGender",
ADD COLUMN     "shiny" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "pokenav"."Species" ADD COLUMN     "genderRate" INTEGER;

-- CreateTable
CREATE TABLE "pokenav"."TeamMemberStat" (
    "memberId" TEXT NOT NULL,
    "statId" INTEGER NOT NULL,
    "iv" INTEGER,
    "ev" INTEGER,

    CONSTRAINT "TeamMemberStat_pkey" PRIMARY KEY ("memberId","statId")
);

-- CreateTable
CREATE TABLE "pokenav"."PokemonStatHistory" (
    "pokemonId" INTEGER NOT NULL,
    "throughGenerationId" INTEGER NOT NULL,
    "statId" INTEGER NOT NULL,
    "baseStat" INTEGER NOT NULL,
    "effort" INTEGER NOT NULL,

    CONSTRAINT "PokemonStatHistory_pkey" PRIMARY KEY ("pokemonId","throughGenerationId","statId")
);

-- CreateTable
CREATE TABLE "pokenav"."PokemonTypeHistory" (
    "pokemonId" INTEGER NOT NULL,
    "throughGenerationId" INTEGER NOT NULL,
    "typeId" INTEGER NOT NULL,
    "slot" INTEGER NOT NULL,

    CONSTRAINT "PokemonTypeHistory_pkey" PRIMARY KEY ("pokemonId","throughGenerationId","slot")
);

-- CreateTable
CREATE TABLE "pokenav"."PokemonAbilityHistory" (
    "pokemonId" INTEGER NOT NULL,
    "throughGenerationId" INTEGER NOT NULL,
    "abilityId" INTEGER,
    "slot" INTEGER NOT NULL,
    "isHidden" BOOLEAN NOT NULL,

    CONSTRAINT "PokemonAbilityHistory_pkey" PRIMARY KEY ("pokemonId","throughGenerationId","slot")
);

-- AddForeignKey
ALTER TABLE "pokenav"."TeamMemberStat" ADD CONSTRAINT "TeamMemberStat_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "pokenav"."TeamMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."TeamMemberStat" ADD CONSTRAINT "TeamMemberStat_statId_fkey" FOREIGN KEY ("statId") REFERENCES "pokenav"."Stat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonStatHistory" ADD CONSTRAINT "PokemonStatHistory_pokemonId_fkey" FOREIGN KEY ("pokemonId") REFERENCES "pokenav"."Pokemon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonStatHistory" ADD CONSTRAINT "PokemonStatHistory_throughGenerationId_fkey" FOREIGN KEY ("throughGenerationId") REFERENCES "pokenav"."Generation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonStatHistory" ADD CONSTRAINT "PokemonStatHistory_statId_fkey" FOREIGN KEY ("statId") REFERENCES "pokenav"."Stat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonTypeHistory" ADD CONSTRAINT "PokemonTypeHistory_pokemonId_fkey" FOREIGN KEY ("pokemonId") REFERENCES "pokenav"."Pokemon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonTypeHistory" ADD CONSTRAINT "PokemonTypeHistory_throughGenerationId_fkey" FOREIGN KEY ("throughGenerationId") REFERENCES "pokenav"."Generation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonTypeHistory" ADD CONSTRAINT "PokemonTypeHistory_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "pokenav"."Type"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonAbilityHistory" ADD CONSTRAINT "PokemonAbilityHistory_pokemonId_fkey" FOREIGN KEY ("pokemonId") REFERENCES "pokenav"."Pokemon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonAbilityHistory" ADD CONSTRAINT "PokemonAbilityHistory_throughGenerationId_fkey" FOREIGN KEY ("throughGenerationId") REFERENCES "pokenav"."Generation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pokenav"."PokemonAbilityHistory" ADD CONSTRAINT "PokemonAbilityHistory_abilityId_fkey" FOREIGN KEY ("abilityId") REFERENCES "pokenav"."Ability"("id") ON DELETE SET NULL ON UPDATE CASCADE;


ALTER TABLE "pokenav"."TeamMemberStat"
  ADD CONSTRAINT "TeamMemberStat_iv_range" CHECK ("iv" BETWEEN 0 AND 31),
  ADD CONSTRAINT "TeamMemberStat_ev_range" CHECK ("ev" BETWEEN 0 AND 252);
