import { NextResponse } from "next/server";

/**
 * WHO Global Health Observatory proxy'si.
 *
 * GHO OData uç noktası CORS başlığı göndermediği için tarayıcıdan doğrudan
 * çağrılamaz; bu route sunucu tarafında SDGPM25 (kentsel PM2.5, µg/m³)
 * serisini çekip aynı originden JSON olarak döner.
 *
 * Örnek: /api/air-quality?iso3=TUR
 */

const ENDPOINT = "https://ghoapi.azureedge.net/api/SDGPM25";
const URBAN = "RESIDENCEAREATYPE_URB";

interface GhoRow {
  TimeDim: number;
  NumericValue: number | null;
}

export const revalidate = 86400;

export async function GET(request: Request) {
  const requested = (new URL(request.url).searchParams.get("iso3") ?? "GLOBAL").toUpperCase();
  const scope = /^[A-Z]{3}$/.test(requested) ? requested : "GLOBAL";
  const filter = encodeURIComponent(`SpatialDim eq '${scope}' and Dim1 eq '${URBAN}'`);

  try {
    const res = await fetch(`${ENDPOINT}?$filter=${filter}&$top=200`, {
      next: { revalidate: 86400 },
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`WHO GHO HTTP ${res.status}`);

    const data = (await res.json()) as { value?: GhoRow[] };
    const rows = (data.value ?? [])
      .filter((row) => typeof row.NumericValue === "number")
      .sort((a, b) => a.TimeDim - b.TimeDim);

    if (!rows.length) {
      return NextResponse.json({ error: "WHO verisi bulunamadı", iso3: scope }, { status: 404 });
    }

    return NextResponse.json(
      {
        source: "who",
        iso3: scope === "GLOBAL" ? null : scope,
        years: rows.map((row) => row.TimeDim),
        pm25: rows.map((row) => Math.round((row.NumericValue as number) * 100) / 100),
      },
      { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "WHO GHO erişilemedi" },
      { status: 502 },
    );
  }
}
