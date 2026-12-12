-- Uygulamanın okuduğu özet görünümler: il başına dizi (yıl/ay sırasıyla). 2 istek tüm veriyi getirir.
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
