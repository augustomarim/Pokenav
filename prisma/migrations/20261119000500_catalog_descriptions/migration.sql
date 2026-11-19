-- AlterTable
ALTER TABLE "Item" ADD COLUMN     "categoryId" INTEGER;

-- CreateTable
CREATE TABLE "ItemCategory" (
    "id" INTEGER NOT NULL,
    "identifier" TEXT NOT NULL,

    CONSTRAINT "ItemCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItemDescription" (
    "itemId" INTEGER NOT NULL,
    "versionGroupId" INTEGER NOT NULL,
    "language" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "ItemDescription_pkey" PRIMARY KEY ("itemId","versionGroupId","language")
);

-- CreateTable
CREATE TABLE "MoveDescription" (
    "moveId" INTEGER NOT NULL,
    "versionGroupId" INTEGER NOT NULL,
    "language" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "MoveDescription_pkey" PRIMARY KEY ("moveId","versionGroupId","language")
);

-- CreateTable
CREATE TABLE "AbilityDescription" (
    "abilityId" INTEGER NOT NULL,
    "versionGroupId" INTEGER NOT NULL,
    "language" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "AbilityDescription_pkey" PRIMARY KEY ("abilityId","versionGroupId","language")
);

-- CreateIndex
CREATE UNIQUE INDEX "ItemCategory_identifier_key" ON "ItemCategory"("identifier");

-- CreateIndex
CREATE INDEX "Item_categoryId_idx" ON "Item"("categoryId");

-- AddForeignKey
ALTER TABLE "Item" ADD CONSTRAINT "Item_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ItemCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemDescription" ADD CONSTRAINT "ItemDescription_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemDescription" ADD CONSTRAINT "ItemDescription_versionGroupId_fkey" FOREIGN KEY ("versionGroupId") REFERENCES "VersionGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MoveDescription" ADD CONSTRAINT "MoveDescription_moveId_fkey" FOREIGN KEY ("moveId") REFERENCES "Move"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MoveDescription" ADD CONSTRAINT "MoveDescription_versionGroupId_fkey" FOREIGN KEY ("versionGroupId") REFERENCES "VersionGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbilityDescription" ADD CONSTRAINT "AbilityDescription_abilityId_fkey" FOREIGN KEY ("abilityId") REFERENCES "Ability"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbilityDescription" ADD CONSTRAINT "AbilityDescription_versionGroupId_fkey" FOREIGN KEY ("versionGroupId") REFERENCES "VersionGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

