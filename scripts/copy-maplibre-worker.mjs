// MapLibre GL 6, worker adresini kendi import.meta.url değerinden türetir. Next/webpack ile paketlenince
// bu adres http(s) olmaz ve "Worker failed to load" hatası çıkar. Çözüm: worker dosyasını public/ altında
// kendimiz sunmak (DefenseMap.tsx içinde setWorkerUrl ile gösterilir). Sürüm kurulu paketle hep eşleşir.
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs");
const outDir = join(root, "public", "maplibre");

if (!existsSync(src)) {
  console.error("maplibre-gl-worker.mjs bulunamadı; önce `npm install` çalıştırın.");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
copyFileSync(src, join(outDir, "maplibre-gl-worker.mjs"));
console.log("maplibre worker -> public/maplibre/maplibre-gl-worker.mjs");
