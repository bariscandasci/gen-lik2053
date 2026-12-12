import { COUNTRY_POINTS } from "@/data/countries";
import type { CityAnalysis } from "@/lib/types";

/**
 * Harita arama sonucu. `kind` ile ülke merkezi mi yoksa hazır şehir mi
 * olduğu ayrılır; seçimde farklı davranış uygulanır.
 */
export interface PlaceResult {
  /** Listede anahtar olarak kullanılan benzersiz kimlik. */
  key: string;
  kind: "city" | "country";
  /** Hazır şehir kimliği (city) ya da ISO kodu (country). */
  id: string;
  name: string;
  /** Ülke için İngilizce ad, şehir için ülke adı. */
  subtitle: string;
  flag: string;
  lat: number;
  lon: number;
}

const TR_FOLD: Record<string, string> = {
  ı: "i",
  İ: "i",
  ş: "s",
  Ş: "s",
  ğ: "g",
  Ğ: "g",
  ü: "u",
  Ü: "u",
  ö: "o",
  Ö: "o",
  ç: "c",
  Ç: "c",
  â: "a",
  Â: "a",
  î: "i",
  û: "u",
};

/**
 * Türkçe karakterleri sadeleştirip küçük harfe indirger; böylece "istanbul"
 * yazınca "İstanbul", "gumushane" yazınca "Gümüşhane" bulunur.
 */
export function foldTr(value: string): string {
  return value
    .replace(/[ıİşŞğĞüÜöÖçÇâÂîû]/g, (ch) => TR_FOLD[ch] ?? ch)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Türkçede yaygın kullanılan ama resmî addan farklı ülke adları. */
const COUNTRY_ALIASES: Record<string, string[]> = {
  GB: ["ingiltere", "britanya", "uk", "britain", "england"],
  US: ["abd", "usa", "amerika", "america", "birlesik devletler", "state"],
  AE: ["bae", "dubai"],
  CZ: ["cekya", "czechia"],
  KR: ["guney kore"],
  KP: ["kuzey kore"],
  MM: ["myanmar", "burma"],
  CI: ["fildisi"],
  CD: ["demokratik kongo"],
  CG: ["kongo"],
};

interface Candidate {
  place: PlaceResult;
  folded: string[];
}

let countryIndex: Candidate[] | null = null;

function countryCandidates(): Candidate[] {
  if (countryIndex) return countryIndex;
  countryIndex = COUNTRY_POINTS.map((c) => {
    const name = c.nameTr ?? c.name;
    const subtitle = c.nameTr ? c.name : "Ülke";
    const labels = [name, c.name, c.code, ...(COUNTRY_ALIASES[c.code] ?? [])];
    return {
      place: {
        key: `country-${c.code}`,
        kind: "country" as const,
        id: c.code,
        name,
        subtitle,
        flag: c.flag,
        lat: c.lat,
        lon: c.lon,
      },
      folded: labels.map(foldTr),
    };
  });
  return countryIndex;
}

/**
 * Eşleşme kalitesi: 0 tam ad, 1 adın başında, 2 adın içinde.
 * Bulunamazsa `null`.
 */
function matchScore(folded: string[], query: string): number | null {
  let best: number | null = null;
  for (const text of folded) {
    if (!text) continue;
    const at = text.indexOf(query);
    if (at < 0) continue;
    const score = at === 0 ? (text.length === query.length ? 0 : 1) : 2;
    if (best === null || score < best) best = score;
  }
  return best;
}

/**
 * Ülke adları + hazır şehirler üzerinde çevrimdışı arama.
 * Hazır şehirler eşit puanda ülke merkezlerinin önüne geçer (canlı verisi var).
 */
export function searchPlaces(query: string, cities: CityAnalysis[], limit = 8): PlaceResult[] {
  const q = foldTr(query);
  if (q.length < 1) return [];

  const hits: { place: PlaceResult; score: number }[] = [];

  for (const city of cities) {
    if (city.id === "custom") continue;
    const labels = [city.shortName, city.name, city.country, city.id].map(foldTr);
    const score = matchScore(labels, q);
    if (score === null) continue;
    hits.push({
      score: score - 0.25,
      place: {
        key: `city-${city.id}`,
        kind: "city",
        id: city.id,
        name: city.name,
        subtitle: city.country,
        flag: city.flag,
        lat: city.lat,
        lon: city.lon,
      },
    });
  }

  for (const candidate of countryCandidates()) {
    const score = matchScore(candidate.folded, q);
    if (score === null) continue;
    hits.push({ score, place: candidate.place });
  }

  hits.sort((a, b) => a.score - b.score || a.place.name.localeCompare(b.place.name, "tr"));
  return hits.slice(0, limit).map((h) => h.place);
}
