import "dotenv/config";
import { defineConfig } from "prisma/config";

const databaseUrl = process.env.DATABASE_URL;
const migrationUrl = databaseUrl ? new URL(databaseUrl) : undefined;
migrationUrl?.searchParams.set("schema", "pokenav");

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    url: migrationUrl?.toString() ?? "",
  },
});
