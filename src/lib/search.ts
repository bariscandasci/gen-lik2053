import { TR_PLACES } from "@/data/trPlaces";
import type { CityAnalysis } from "@/lib/types";

/**
 * Harita arama sonucu. `kind`: hazır şehir (canlı analiz verisi var), il merkezi ya da ilçe.
 * Seçimde farklı davranış uygulanır. Arama yalnızca Türkiye içindir.
 */
export interface PlaceResult {
  /** Listede anahtar olarak kullanılan benzersiz kimlik. */
  key: string;
  kind: "city" | "province" | "district";
  /** Hazır şehir kimliği (city) ya da "il/ilçe" anahtarı. */
  id: string;
  name: string;
  /** İlçe için bağlı olduğu il; il için "İl"; hazır şehir için ülke. */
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

interface Candidate {
  place: PlaceResult;
  folded: string[];
}

let placeIndex: Candidate[] | null = null;

function placeCandidates(): Candidate[] {
  if (placeIndex) return placeIndex;
  placeIndex = TR_PLACES.map((t) => ({
    place: {
      key: `${t.kind}-${t.province}-${t.name}`,
      kind: t.kind,
      id: `${t.province}/${t.name}`,
      name: t.name,
      subtitle: t.province,
      flag: "🇹🇷",
      lat: t.lat,
      lon: t.lon,
    },
    folded: [foldTr(t.name)],
  }));
  return placeIndex;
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
 * Türkiye il ve ilçeleri + hazır şehirler üzerinde çevrimdışı arama.
 * Hazır şehirler eşit puanda il/ilçelerin önüne geçer (canlı verisi var).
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

  // Hazır şehirle aynı adı taşıyan il merkezi tekrar listelenmesin.
  const presetNames = new Set(cities.map((c) => foldTr(c.shortName)));
  for (const candidate of placeCandidates()) {
    if (candidate.place.kind === "province" && presetNames.has(candidate.folded[0])) continue;
    const score = matchScore(candidate.folded, q);
    if (score === null) continue;
    hits.push({ score: score + (candidate.place.kind === "district" ? 0.1 : 0), place: candidate.place });
  }

  hits.sort((a, b) => a.score - b.score || a.place.name.localeCompare(b.place.name, "tr"));
  return hits.slice(0, limit).map((h) => h.place);
}
