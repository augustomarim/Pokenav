import { app } from "./app";
import { prisma } from "./db";

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
const server = app.listen(port, host, () => {
  console.log("PokéNav API disponível em http://" + host + ":" + port);
});

function shutdown() {
  server.close(() => {
    void prisma.$disconnect().catch(() => { process.exitCode = 1; });
  });
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

