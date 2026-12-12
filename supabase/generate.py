#!/usr/bin/env python3
"""data/*.csv ve src/data/turkeyProvinces.ts -> supabase/*.sql (şema + veri aktarımı) ve public/data/iklim-yedek.json (uygulamanın statik yedeği).

Çalıştırma:  python3 supabase/generate.py
Üretilen dosyalar numara sırasıyla Supabase SQL Editor'de çalıştırılır (bkz. supabase/README.md).
Tekrar çalıştırılabilir (idempotent): satırlar `on conflict ... do update` ile yazılır.
"""
import csv, collections, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "supabase")
D = lambda f: os.path.join(ROOT, "data", f)

TR = str.maketrans("çğıöşüâîûÇĞİÖŞÜÂÎÛ", "cgiosuaiuCGIOSUAIU")
fold = lambda s: s.translate(TR).lower()

geo = open(os.path.join(ROOT, "src/data/turkeyProvinces.ts"), encoding="utf-8").read()
NAMES = re.findall(r'"properties":\{"name":"([^"]+)"', geo)
CANON = {fold(n): n for n in NAMES}
assert len(NAMES) == 81
il = lambda s: CANON[fold(s)]
q = lambda s: "'" + s.replace("'", "''") + "'"


def read(path):
    return csv.DictReader(open(path, encoding="utf-8-sig"))


rows = collections.defaultdict(dict)  # (il, yil) -> kolonlar

# Sıcaklık (geniş: yil, il1, il2 ...). 2026 tamamlanmamış yıl.
for r in read(D("sicaklik_era5_81_il_1980_2026_genis.csv")):
    y = int(r["yil"])
    for k, v in r.items():
        if k in ("yil", "TURKIYE_81_IL_ORTALAMASI"):
            continue
        rows[(il(k), y)].update(sicaklik_c=float(v), sicaklik_kismi_yil=(y == 2026))

# Kuraklık (SPI-12): NA = geçerli ay yok
for r in read(D("kuraklik_chirps_spi12_81_il_1980_2026_uzun.csv")):
    v = r["siddetli_kurak_ay_sayisi"]
    rows[(il(r["il"]), int(r["yil"]))].update(
        siddetli_kuraklik_ay=None if v == "NA" else int(v),
        kuraklik_kismi_yil=(r["kismi_yil"] == "True"),
    )

# Sel: NA = kayıt yok (2021–2026)
for r in read(D("sel_taskin_81_il_1980_2026_uzun.csv")):
    v = r["kayitli_sel_sayisi"]
    rows[(il(r["il"]), int(r["yil"]))].update(kayitli_sel_sayisi=None if v == "NA" else int(v))

# Rüzgar: aylık -> yıllık ortalama ve yıl içi en yüksek aylık maksimum
mean, peak = collections.defaultdict(list), collections.defaultdict(list)
for r in read(D("ruzgar_il_aylik_uzun.csv")):
    k = (il(r["il"]), int(r["tarih"][:4]))
    mean[k].append(float(r["ws10_mean_ms"]))
    peak[k].append(float(r["ws10_max_ms"]))
for k in mean:
    assert len(mean[k]) == 12
    rows[k].update(ruzgar_ort_ms=round(sum(mean[k]) / 12, 3), ruzgar_tepe_ms=round(max(peak[k]), 2))

COLS = ["sicaklik_c", "sicaklik_kismi_yil", "siddetli_kuraklik_ay", "kuraklik_kismi_yil", "kayitli_sel_sayisi", "ruzgar_ort_ms", "ruzgar_tepe_ms"]


def lit(v):
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    return repr(v) if isinstance(v, float) else str(v)


def files_for(name, header, vals, conflict, updates, per_stmt=400, max_bytes=300_000):
    """Satırları INSERT ifadelerine, ifadeleri de boyut sınırlı dosyalara böler."""
    stmts = []
    for i in range(0, len(vals), per_stmt):
        chunk = ",\n".join(vals[i : i + per_stmt])
        stmts.append(f"{header}\n{chunk}\non conflict {conflict} do update set {updates};\n")
    out, cur, size = [], [], 0
    for s in stmts:
        if cur and size + len(s) > max_bytes:
            out.append(cur); cur, size = [], 0
        cur.append(s); size += len(s)
    if cur:
        out.append(cur)
    return out


def write(path, text):
    open(os.path.join(OUT, path), "w", encoding="utf-8").write(text)
    print(path, len(text) // 1024, "KB")


# ---- 01 şema --------------------------------------------------------------
write("01_schema.sql", """-- SurHattı 2053 · Supabase şeması (genel okuma, yazma kapalı)
-- Supabase SQL Editor'de ilk bu dosyayı çalıştırın.

create table if not exists public.il_iklim_yillik (
  il text not null,
  yil smallint not null,
  -- ERA5 yıllık ortalama sıcaklık (°C). 2026 tamamlanmamış yıldır.
  sicaklik_c numeric(4,1),
  sicaklik_kismi_yil boolean not null default false,
  -- CHIRPS SPI-12: yıl içindeki şiddetli kuraklık ayı sayısı (0–12). null = geçerli SPI ayı yok; 1981 ve 2026 kısmi yıldır.
  siddetli_kuraklik_ay smallint,
  kuraklik_kismi_yil boolean not null default false,
  -- Kayıtlı sel/taşkın olayı sayısı. 2021–2026 kayıt yok (null).
  kayitli_sel_sayisi smallint,
  -- ERA5 10 m rüzgar: yıllık ortalama ve yıl içi en yüksek aylık maksimum (m/s). 2026 verisi 7 Aralık'a kadardır.
  ruzgar_ort_ms numeric(6,3),
  ruzgar_tepe_ms numeric(6,2),
  primary key (il, yil)
);

create table if not exists public.pm25_aylik (
  il text not null,
  yil smallint not null,
  ay smallint not null check (ay between 1 and 12),
  pm25_ugm3 numeric(7,3) not null,
  primary key (il, yil, ay)
);

create table if not exists public.il_sinirlari (
  il text primary key,
  geometry jsonb not null
);

comment on table public.il_iklim_yillik is 'İl bazlı yıllık iklim göstergeleri (sıcaklık, kuraklık, sel, rüzgar), 81 il x 1980-2026.';
comment on table public.pm25_aylik is 'İl bazlı aylık PM2.5 (µg/m³), 81 il x 12 ay x 2013-2026.';
comment on table public.il_sinirlari is 'Türkiye il sınırları (GeoJSON geometry), ülke sınırına kırpılmış.';

-- Satır düzeyinde güvenlik: herkes okur, kimse yazamaz (yazma için policy yok).
alter table public.il_iklim_yillik enable row level security;
alter table public.pm25_aylik enable row level security;
alter table public.il_sinirlari enable row level security;

drop policy if exists "herkes okuyabilir" on public.il_iklim_yillik;
drop policy if exists "herkes okuyabilir" on public.pm25_aylik;
drop policy if exists "herkes okuyabilir" on public.il_sinirlari;
create policy "herkes okuyabilir" on public.il_iklim_yillik for select to anon, authenticated using (true);
create policy "herkes okuyabilir" on public.pm25_aylik for select to anon, authenticated using (true);
create policy "herkes okuyabilir" on public.il_sinirlari for select to anon, authenticated using (true);

grant select on public.il_iklim_yillik, public.pm25_aylik, public.il_sinirlari to anon, authenticated;
""")

# ---- 05 görünümler (uygulama tek istekte dizi olarak okur) ----------------
write("05_views.sql", """-- Uygulamanın okuduğu özet görünümler: il başına dizi (yıl/ay sırasıyla). 2 istek tüm veriyi getirir.
-- Dizi uzunlukları uygulamadaki gömülü veriyle birebir aynıdır; uyuşmazsa uygulama gömülü veriye döner.
create or replace view public.il_iklim_seri with (security_invoker = true) as
select
  il,
  array_agg(sicaklik_c order by yil) as sicaklik,                                                   -- 1980–2026 (47)
  array_agg(siddetli_kuraklik_ay order by yil) filter (where yil between 1982 and 2025) as kuraklik, -- 1982–2025 (44)
  array_agg(kayitli_sel_sayisi order by yil) filter (where yil <= 2020) as sel,                      -- 1980–2020 (41)
  array_agg(ruzgar_ort_ms order by yil) as ruzgar_ort,                                               -- 1980–2026 (47)
  array_agg(ruzgar_tepe_ms order by yil) as ruzgar_tepe                                              -- 1980–2026 (47)
from public.il_iklim_yillik
group by il;

create or replace view public.pm25_il_seri with (security_invoker = true) as
select il, array_agg(pm25_ugm3 order by yil, ay) as seri  -- 2013-01 → 2026-12 (168)
from public.pm25_aylik
group by il;

grant select on public.il_iklim_seri, public.pm25_il_seri to anon, authenticated;
""")

# ---- 02 il_iklim_yillik ---------------------------------------------------
vals = []
for (name, y) in sorted(rows):
    r = rows[(name, y)]
    vals.append("(" + ", ".join([q(name), str(y)] + [lit(r.get(c, False if c.endswith("kismi_yil") else None)) for c in COLS]) + ")")
assert len(vals) == 81 * 47, len(vals)
header = "insert into public.il_iklim_yillik (il, yil, " + ", ".join(COLS) + ") values"
upd = ", ".join(f"{c} = excluded.{c}" for c in COLS)
for i, parts in enumerate(files_for("iklim", header, vals, "(il, yil)", upd), 1):
    write(f"02_il_iklim_yillik_{i}.sql", "-- il_iklim_yillik verisi (%d)\n" % i + "\n".join(parts))

# ---- 03 pm25_aylik --------------------------------------------------------
pm = []
for r in read(D("pm25_il_aylik_uzun.csv")):
    y, m = r["tarih"].split("-")
    pm.append((il(r["il"]), int(y), int(m), float(r["pm25_ugm3"])))
pm.sort()
assert len(pm) == 81 * 12 * 14, len(pm)
vals = [f"({q(a)}, {b}, {c}, {d})" for a, b, c, d in pm]
for i, parts in enumerate(files_for("pm25", "insert into public.pm25_aylik (il, yil, ay, pm25_ugm3) values", vals, "(il, yil, ay)", "pm25_ugm3 = excluded.pm25_ugm3"), 1):
    write(f"03_pm25_aylik_{i}.sql", "-- pm25_aylik verisi (%d)\n" % i + "\n".join(parts))

# ---- 04 il_sinirlari ------------------------------------------------------
fc = json.loads(re.search(r"=\s*(\{.*\});?\s*$", geo, re.S).group(1))
vals = []
for f in fc["features"]:
    vals.append("(%s, %s::jsonb)" % (q(f["properties"]["name"]), q(json.dumps(f["geometry"], ensure_ascii=False, separators=(",", ":")))))
assert len(vals) == 81
for i, parts in enumerate(files_for("sinir", "insert into public.il_sinirlari (il, geometry) values", vals, "(il)", "geometry = excluded.geometry", per_stmt=10, max_bytes=400_000), 1):
    write(f"04_il_sinirlari_{i}.sql", "-- il_sinirlari verisi (%d)\n" % i + "\n".join(parts))

# ---- Statik yedek: public/data/iklim-yedek.json ---------------------------
# Uygulama veriyi önce Supabase görünümlerinden (il_iklim_seri, pm25_il_seri) okur; erişilemezse bu dosyaya döner.
# Biçim görünümlerle birebir aynıdır (il başına dizi, yıl/ay sırasıyla). Gömülü TS verisinin yerini alır.
def series(name, years, col):
    out = []
    for y in years:
        v = rows[(name, y)].get(col)
        assert v is not None, (name, y, col)
        out.append(v)
    return out


climate = []
for name in sorted(NAMES):
    climate.append({
        "il": name,
        "sicaklik": series(name, range(1980, 2027), "sicaklik_c"),
        "kuraklik": series(name, range(1982, 2026), "siddetli_kuraklik_ay"),
        "sel": series(name, range(1980, 2021), "kayitli_sel_sayisi"),
        "ruzgar_ort": series(name, range(1980, 2027), "ruzgar_ort_ms"),
        "ruzgar_tepe": series(name, range(1980, 2027), "ruzgar_tepe_ms"),
    })
pm_by = collections.defaultdict(list)
for a, b, c, d in pm:  # (il, yil, ay) sıralı
    pm_by[a].append(d)
backup = {"climate": climate, "pm25": [{"il": n, "seri": pm_by[n]} for n in sorted(NAMES)]}
os.makedirs(os.path.join(ROOT, "public", "data"), exist_ok=True)
text = json.dumps(backup, ensure_ascii=False, separators=(",", ":"))
open(os.path.join(ROOT, "public", "data", "iklim-yedek.json"), "w", encoding="utf-8").write(text)
print("public/data/iklim-yedek.json", len(text) // 1024, "KB")
