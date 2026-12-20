/**
 * Salin semua data dari database SQLite lama (prisma/dev.db) ke PostgreSQL
 * yang ada di DATABASE_URL. Cukup dijalankan SEKALI oleh satu orang.
 *
 *   npx tsx scripts/sqlite-to-postgres.ts               # pakai prisma/dev.db
 *   npx tsx scripts/sqlite-to-postgres.ts path/ke/lain.db
 *   npx tsx scripts/sqlite-to-postgres.ts --force       # timpa data yang sudah ada
 *
 * Syarat: tabel di Postgres sudah dibuat (`npx prisma migrate deploy`).
 * Butuh Node 22.5+ (pakai modul bawaan node:sqlite).
 */
// @ts-ignore -- @types/node di project ini belum punya tipe node:sqlite (modul bawaan Node 22.5+).
import { DatabaseSync } from "node:sqlite";
import { PrismaClient } from "@prisma/client";

const args = process.argv.slice(2);
const force = args.includes("--force");
const sqlitePath = args.find((a) => !a.startsWith("--")) ?? "prisma/dev.db";

// Urutan penting: tabel induk dulu, baru tabel yang punya foreign key.
const TABLES = [
  "User",
  "Product",
  "Material",
  "Finishing",
  "ProductMaterial",
  "Order",
  "OrderFinishing",
  "OrderStatusHistory",
  "MaterialUsage",
  "Transaction",
  "Review",
] as const;

const DATE_COLUMNS = new Set(["createdAt", "updatedAt", "date"]);

function toDelegate(table: string) {
  return table.charAt(0).toLowerCase() + table.slice(1);
}

function convertRow(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (DATE_COLUMNS.has(key) && value !== null && value !== undefined) {
      // Prisma menyimpan DateTime di SQLite sebagai milidetik (angka) atau teks ISO.
      out[key] = new Date(typeof value === "bigint" ? Number(value) : (value as any));
    } else if (typeof value === "bigint") {
      out[key] = Number(value);
    } else {
      out[key] = value;
    }
  }
  return out;
}

async function main() {
  if (!process.env.DATABASE_URL?.startsWith("postgres")) {
    throw new Error(
      "DATABASE_URL di .env belum berisi URL PostgreSQL (harus diawali postgres:// atau postgresql://)."
    );
  }

  const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });
  const prisma = new PrismaClient();
  const db = prisma as any;

  try {
    const existing = await prisma.user.count();
    if (existing > 0 && !force) {
      throw new Error(
        `Postgres sudah berisi ${existing} user. Batal supaya data tidak dobel.\n` +
          "Kalau memang mau menimpa semuanya, jalankan ulang dengan --force."
      );
    }

    await prisma.$transaction(async (tx: any) => {
      if (force) {
        for (const table of [...TABLES].reverse()) {
          await tx[toDelegate(table)].deleteMany();
        }
      }

      for (const table of TABLES) {
        const rows = sqlite.prepare(`SELECT * FROM "${table}"`).all() as Record<string, unknown>[];
        if (rows.length > 0) {
          await tx[toDelegate(table)].createMany({ data: rows.map(convertRow) });
        }
        console.log(`  ${table.padEnd(20)} ${rows.length} baris`);
      }
    }, { timeout: 120_000 });

    console.log("\nSelesai. Cek jumlahnya:");
    for (const table of TABLES) {
      console.log(`  ${table.padEnd(20)} ${await db[toDelegate(table)].count()}`);
    }
  } finally {
    sqlite.close();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("\nGagal:", err.message ?? err);
  process.exit(1);
});
