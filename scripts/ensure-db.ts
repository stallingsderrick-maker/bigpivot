// Zero-touch database setup: runs before `npm run dev` / `npm run build`.
// 1) Syncs prisma/dev.db to the current schema.
// 2) If the schema changed in a way that can't be applied in place (e.g. after pulling a new
//    version into an old codespace), it rebuilds the demo database from scratch automatically.
// 3) Loads the Detroit demo data whenever the database is empty. Safe to run every time.
import { execSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

const DB = "prisma/dev.db";
const run = (cmd: string) => execSync(cmd, { stdio: "inherit" });

function push(): boolean {
  try {
    execSync("npx prisma db push --skip-generate", { stdio: "pipe" });
    return true;
  } catch (e) {
    const out = e as { stdout?: Buffer; stderr?: Buffer };
    console.log(`[ensure-db] Schema sync needs a rebuild:\n${String(out.stdout ?? "").slice(-400)}${String(out.stderr ?? "").slice(-400)}`);
    return false;
  }
}

// KEEP_DATA=true (persistent hosting): never wipe — apply schema changes in place and only
// seed a brand-new, empty database.
const KEEP = process.env.KEEP_DATA === "true";

async function main() {
  if (!push()) {
    if (KEEP) {
      console.log("[ensure-db] Applying schema change in place (keeping existing data)…");
      run("npx prisma db push --skip-generate --accept-data-loss");
    } else {
      console.log("[ensure-db] Rebuilding the demo database for this version…");
      for (const f of [DB, `${DB}-journal`]) if (existsSync(f)) rmSync(f);
      run("npx prisma db push --skip-generate");
    }
  }
  const prisma = new PrismaClient();
  try {
    let count = 0;
    try {
      count = await prisma.contractorProfile.count();
    } catch {
      count = 0;
    }
    const want = readFileSync("prisma/seed-version.txt", "utf8").trim();
    const have = await prisma.systemStatus.findUnique({ where: { key: "seed.version" } }).then((r) => (r ? JSON.parse(r.value) : null)).catch(() => null);
    if (count === 0) {
      console.log("[ensure-db] Empty database — loading Detroit demo data…");
      run("npx tsx prisma/seed.ts");
    } else if (have !== want && !KEEP) {
      console.log(`[ensure-db] New demo data for this version (${have ?? "old"} → ${want}) — reloading…`);
      run("npx tsx prisma/seed.ts");
    } else {
      console.log(`[ensure-db] Database ready (${count} contractor profiles)${KEEP ? " — persistent data kept" : ""}.`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error("[ensure-db] failed:", e);
  process.exit(1);
});
