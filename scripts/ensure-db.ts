// Zero-touch database setup: runs before `npm run dev` / `npm run build`.
// Creates prisma/dev.db and syncs the schema (non-destructive), then loads the
// Detroit demo data only if the database is empty. Safe to run every time.
import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const run = (cmd: string) => execSync(cmd, { stdio: "inherit" });

async function main() {
  run("npx prisma db push --skip-generate");
  const prisma = new PrismaClient();
  try {
    const count = await prisma.contractorProfile.count();
    if (count === 0) {
      console.log("[ensure-db] Empty database — loading Detroit demo data…");
      run("npx tsx prisma/seed.ts");
    } else {
      console.log(`[ensure-db] Database ready (${count} contractor profiles).`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error("[ensure-db] failed:", e);
  process.exit(1);
});
