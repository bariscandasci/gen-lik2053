import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DB_TABLES, dbCommentsSql } from "@/data/dbSources";
import { SOURCES } from "@/data/sources";

const schema = readFileSync("supabase/01_schema.sql", "utf8");

function schemaColumns(table: string): string[] {
  const m = schema.match(new RegExp(`create table if not exists public\\.${table} \\(([\\s\\S]*?)\\n\\);`));
  if (!m) throw new Error(`şemada ${table} yok`);
  return m[1]
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("--") && !l.startsWith("primary key"))
    .map((l) => l.split(/\s+/)[0]);
}

describe("veritabanı kaynakçası", () => {
  it("şemadaki her tablo ve sütun kaynakça kaydında var, fazlası yok", () => {
    const tables = [...schema.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);
    expect(DB_TABLES.map((t) => t.name).sort()).toEqual([...tables].sort());
    for (const t of DB_TABLES) expect(t.columns.map((c) => c.name), t.name).toEqual(schemaColumns(t.name));
  });
  it("her veri sütunu bir kaynağa bağlıdır (yıl/ay gibi anahtarlar hariç)", () => {
    const keys = new Set(["yil", "ay"]);
    for (const t of DB_TABLES) for (const c of t.columns) if (!keys.has(c.name)) expect(c.sourceIds.length, `${t.name}.${c.name}`).toBeGreaterThan(0);
  });
  it("başvurulan kaynak kimlikleri kaynak listesinde vardır", () => {
    const ids = new Set<string>(SOURCES.map((s) => s.id));
    for (const t of DB_TABLES) for (const c of t.columns) for (const id of c.sourceIds) expect(ids.has(id), `${t.name}.${c.name} → ${id}`).toBe(true);
  });
  it("her gerçek veri sütununun veri aralığı ve varsayımı yazılıdır", () => {
    for (const t of DB_TABLES) for (const c of t.columns) expect(c.observed.length, `${t.name}.${c.name}`).toBeGreaterThan(0);
  });
  it("supabase/06_kaynakca_yorumlari.sql kaynakça kaydıyla eşleşir (üretilmiş dosya güncel)", () => {
    const titles = new Map<string, string>(SOURCES.map((s) => [s.id, s.title]));
    expect(readFileSync("supabase/06_kaynakca_yorumlari.sql", "utf8")).toBe(dbCommentsSql((id) => titles.get(id) ?? id));
  });
});
