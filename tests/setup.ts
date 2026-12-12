import { readFileSync } from "node:fs";
import { applyRemotePayload, validateRemotePayload } from "@/lib/remoteData";

/**
 * Veri setleri pakete gömülü değildir (src/data/*.ts boş depolardır). Tarayıcıda Supabase ya da yedek dosya doldurur;
 * testlerde yedek dosya (public/data/iklim-yedek.json) aynı doğrulamayla doğrudan yüklenir.
 */
const payload = validateRemotePayload(JSON.parse(readFileSync("public/data/iklim-yedek.json", "utf8")));
if (!payload) throw new Error("public/data/iklim-yedek.json doğrulamadan geçmedi");
applyRemotePayload(payload);
