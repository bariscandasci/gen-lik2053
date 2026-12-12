# SurHattı 2053 · Supabase

Projedeki 81 il verisinin Supabase'e aktarılması için şema ve veri dosyaları. Proje: `https://motigjyuxbecbcdumsaz.supabase.co`

## Tablolar

| Tablo | Satır | İçerik |
|---|---|---|
| `il_iklim_yillik` | 3.807 (81 il × 1980–2026) | Sıcaklık (ERA5), şiddetli kuraklık ayı (CHIRPS SPI-12), kayıtlı sel sayısı, rüzgar ortalama/tepe (ERA5 10 m) |
| `pm25_aylik` | 13.608 (81 il × 12 ay × 2013–2026) | Aylık PM2.5 (µg/m³) |
| `il_sinirlari` | 81 | İl poligonları (GeoJSON geometry) |

Boş değerler `null`: sel 2021–2026, kuraklık 1980 ve kısmi yıllar (1981, 2026), sıcaklık 2026 `sicaklik_kismi_yil = true`.
Tüm tablolarda RLS açık; yalnızca `select` politikası var (anon + authenticated). Yazma için politika yoktur, anahtar sızsa bile veri değiştirilemez.

## Çalıştırma (Supabase → SQL Editor, sırayla)

1. `01_schema.sql`
2. `02_il_iklim_yillik_1.sql`
3. `03_pm25_aylik_1.sql`, ardından `03_pm25_aylik_2.sql`
4. `04_il_sinirlari_1.sql`

Dosyalar tekrar çalıştırılabilir (`on conflict ... do update`). Bir dosya editörde hata verirse içindeki `insert` ifadelerini gruplar halinde çalıştırın.

## Doğrulama

```sql
select count(*) from il_iklim_yillik;   -- 3807
select count(*) from pm25_aylik;        -- 13608
select count(*) from il_sinirlari;      -- 81
select il, yil, sicaklik_c, siddetli_kuraklik_ay, kayitli_sel_sayisi, ruzgar_ort_ms
from il_iklim_yillik where il = 'Ankara' and yil in (2000, 2025);
```

## Dosyaları yeniden üretme

`data/*.csv` veya il sınırları değişirse: `python3 supabase/generate.py`

## Notlar

- PM2.5 değerleri CSV'deki 3 ondalıkla saklanır; uygulamanın gömülü yedeği 1 ondalıktır (fark < 0,05 µg/m³).
- Uygulama bağlantısı için yalnızca proje URL'si ve **anon / publishable** anahtar gerekir. `service_role` anahtarını depoya veya sohbete koymayın.
