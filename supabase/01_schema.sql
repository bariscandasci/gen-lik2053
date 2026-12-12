-- SurHattı 2053 · Supabase şeması (genel okuma, yazma kapalı)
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
