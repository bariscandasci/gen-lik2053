# SurHattı 2053 — Küresel İklim Dayanıklılık Platformu

> **1453'ten 2053'e Küresel İklim Kalkanı.**
> 1453'te Theodosius Surları ve Haliç zinciri İstanbul'u dış tehditlere karşı koruyordu. Fethin 600. yılı olan **2053 Net Sıfır** hedefine giderken ortak düşmanımız iklim krizi. SurHattı, surları bu kez sele, kuraklığa, aşırı sıcaklara ve deniz seviyesi yükselmesine karşı **açıklanabilir ve yeşil bir yapay zekâ** ile örüyor.

![SurHattı 2053 Komuta Merkezi](docs/screenshot.png)

---

## İçindekiler

1. [Ne yapar?](#ne-yapar)
2. [Kurulum](#kurulum)
3. [Mimari ve klasör yapısı](#mimari-ve-klasör-yapısı)
4. [Veri kaynakları ve akıllı yedek](#veri-kaynakları-ve-akıllı-yedek)
5. [Dayanıklılık skoru formülü (XAI)](#dayanıklılık-skoru-formülü-xai)
6. [2053 senaryoları](#2053-senaryoları)
7. [YZ Savunma Planı üreteci](#yz-savunma-planı-üreteci)
8. [Yeşil YZ ve su ayak izi sayacı](#yeşil-yz-ve-su-ayak-izi-sayacı)
9. [SKH 11, SKH 13 ve COP31 uyumu](#skh-11-skh-13-ve-cop31-uyumu)
10. [Sınırlamalar ve yol haritası](#sınırlamalar-ve-yol-haritası)

---

## Ne yapar?

Tek ekranlık bir **Komuta Merkezi** dört modülden oluşur:

| Modül | İçerik |
| --- | --- |
| **Üst Kontrol Barı** | Logo, **2026 → 2053 Zaman & Senaryo Anahtarı** (Mevcut · Kriz · Dirençli) ve **Yeşil YZ su/enerji tasarruf sayacı** |
| **Küresel Savunma Haritası** | Karanlık tema Leaflet haritası, 6 hazır şehir, **haritada herhangi bir noktaya tıklayarak anlık analiz**, skora göre renk değiştiren ve nabız atan **Sur Kalkanı** çemberleri |
| **XAI Skor Motoru + Savunma Planı** | 0–100 Dayanıklılık Skoru, 4 alt riskin ağırlıklı katkısı, iklim normali/canlı sinyal ayrıştırması, tarihsel ilhamlı 3 maddelik eylem planı, SKH/COP31 etiketleri ve maddelerin puan katkısı |
| **Şehir Karşılaştırma Arenası** | İki şehir (varsayılan **İstanbul vs. Cakarta**) için 4 eksenli **Radar Grafiği** ve 2026 → 2053 **Dayanıklılık Projeksiyon Eğrisi** |

Senaryo anahtarı değiştiğinde skorlar, harita kalkan renkleri, radar ve projeksiyon grafikleri anında güncellenir.

Sur Kalkanı renkleri: **Kırmızı < 45** (Kritik gedik) · **Turuncu 45–70** (Baskı altında) · **Zümrüt > 70** (Sur sağlam). Skor düştükçe nabız hızlanır.

---

## Kurulum

Gereksinim: **Node.js 18.17+** (20 veya 22 önerilir).

```bash
git clone <repo-url> surhatti-2053
cd surhatti-2053
npm install
npm run dev          # http://localhost:3000
```

Projeyi sıfırdan kurmak isterseniz kullanılan paketler:

```bash
npm install next@14 react@18 react-dom@18 leaflet react-leaflet@4 recharts lucide-react
npm install -D typescript @types/node @types/react @types/react-dom @types/leaflet \
  tailwindcss@3 postcss autoprefixer eslint@8 eslint-config-next@14
```

Diğer komutlar:

```bash
npm run build      # production derlemesi
npm start          # production sunucusu
npm run lint       # ESLint
npm run typecheck  # TypeScript kontrolü
```

### Harita karoları

CARTO Dark Matter karoları artık bir API anahtarı istiyor. Anahtarınız varsa `.env.local` dosyasına ekleyin:

```bash
cp .env.example .env.local
# NEXT_PUBLIC_CARTO_API_KEY=anahtarınız
```

Anahtar yoksa uygulama otomatik olarak anahtarsız **Esri Dark Gray Canvas** karanlık katmanını kullanır; kurulum için ek adım gerekmez. Open-Meteo için anahtar gerekmez.

---

## Mimari ve klasör yapısı

**Stack:** Next.js 14 (App Router) · TypeScript · Tailwind CSS · react-leaflet · Recharts · lucide-react

```
src/
├── app/
│   ├── layout.tsx              # Kök yerleşim, metadata
│   ├── globals.css             # Cyber-Eco tema, Leaflet koyu stil, Sur Kalkanı animasyonları
│   └── page.tsx                # Komuta Merkezi: tüm modülleri birleştirir, durum yönetimi
├── components/
│   ├── Header.tsx              # Logo, senaryo anahtarı, Yeşil YZ sayacı
│   ├── DefenseMap.tsx          # SSR güvenli Leaflet harita + animasyonlu Sur Kalkanı katmanı
│   ├── ResilienceScorePanel.tsx# XAI skor göstergesi, formül ve alt risk ayrıştırması
│   ├── DefensePlanCard.tsx     # YZ Savunma Planı, SKH/COP31 eşleşmeleri, Yeşil YZ metrikleri
│   ├── ComparisonArena.tsx     # VS modu: radar + 2026→2053 projeksiyon
│   └── AnimatedNumber.tsx      # Sayaç animasyonu
├── data/
│   └── presetCities.ts         # 6 şehir: koordinat, tarihî savunma metaforu, referans + yedek veri
└── lib/
    ├── climateEngine.ts        # Open-Meteo istemcisi, skor algoritması, plan üreteci, projeksiyon
    └── types.ts                # Ortak tipler
```

Harita `next/dynamic` ile `ssr: false` olarak yüklenir; Leaflet `window` nesnesine ihtiyaç duyduğu için sunucu tarafında hiç çalıştırılmaz.

---

## Veri kaynakları ve akıllı yedek

**Canlı veri (anahtarsız):**

- `https://api.open-meteo.com/v1/forecast`: anlık sıcaklık, nem ve rüzgâr; son 30 gün + 7 günlük tahmin için günlük `temperature_2m_max`, `precipitation_sum`, `wind_speed_10m_max`, `et0_fao_evapotranspiration`.
- `https://api.open-meteo.com/v1/elevation`: noktanın deniz seviyesinden yüksekliği (rakım).

Bu 37 günlük pencereden şu göstergeler türetilir: ortalama/zirve Tmax, 30°C üstü gün sayısı, toplam ve en yüksek günlük yağış, 20 mm üstü yağışlı gün sayısı, toplam evapotranspirasyon (ET₀), en yüksek rüzgâr ve rakım.

**Akıllı yedek:** Her istek 7 saniyelik zaman aşımına sahiptir. Hazır şehirler için `presetCities.ts` içinde temsili bir gözlem penceresi ve iklim normalleri (WMO 1991–2020, WRI Aqueduct su stresi, yer çökmesi literatürü) bulunur.

| Durum | Davranış | Rozet |
| --- | --- | --- |
| Forecast ve Elevation başarılı | Tamamen canlı | **Canlı** |
| Yalnızca biri başarılı | Eksik kısım yedekten (rakım için önce forecast'ın model rakımı denenir) | **Kısmi** |
| İkisi de başarısız | Hazır şehirde referans veri seti; haritada tıklanan noktada **en yakın hazır şehrin** verisi | **Yedek** |

Uygulama açılışta önce yedek veriyle anında çizilir, ardından 6 şehir için canlı veriyi paralel çeker. İnternet yoksa da tam işlevsel kalır.

Haritada tıklanan ve hazır veri seti olmayan noktalar için iklim normalleri şeffaf bir sezgisel modelle tahmin edilir (`estimateReference`):

- Yaz Tmax normali: \|enlem\| < 20° ise 32°C, değilse `36 − 0,25·(|enlem| − 20)`; rakım düzeltmesi `−6,5°C/km`
- Yıllık yağış: canlı penceredeki yağışın yıla ölçeklenmesi
- Su stresi: kuraklık indeksi (yağış / ET₀) üzerinden 0–5
- Kıyı maruziyeti: rakım kademelerinden (0 m → 1,0; 10 m → 0,8; 30 m → 0,55; 100 m → 0,3; 300 m → 0,1)

---

## Dayanıklılık skoru formülü (XAI)

Kara kutu yoktur. Her sayı arayüzde ve aşağıda açıkça görülür.

### Ana formül

```
Dayanıklılık Skoru = 100 − (0,25·H + 0,30·S + 0,20·K + 0,25·R)
```

| Sembol | Alt risk (0–100, yüksek = kötü) | Ağırlık |
| --- | --- | --- |
| **H** | Aşırı Sıcak | 0,25 |
| **S** | Sel & Taşkın | 0,30 |
| **K** | Kuraklık & Su Stresi | 0,20 |
| **R** | Kıyı & Rakım Riski | 0,25 |

Isı, sel ve kuraklık riskleri **%75 iklim normali + %25 canlı Open-Meteo sinyali** olarak harmanlanır. Böylece skor hem uzun dönemli iklimi yansıtır hem de canlı veriye tepki verir. Ardından senaryonun maruziyet çarpanı uygulanır ve sonuç 0–100 aralığına kırpılır.

### Alt risk formülleri

**Aşırı Sıcak (H)**

```
normal = 5·(Tyaz + ΔT − 22) + 10·KIA
canlı  = 3·(Tzirve + ΔT − 18) + 40·(sıcak_gün_oranı + 0,05·ΔT)
H      = (0,75·normal + 0,25·canlı) · maruziyet
```

`Tyaz`: en sıcak ayın ortalama maksimumu, `KIA`: kentsel ısı adası (0–1), `sıcak_gün_oranı`: Tmax ≥ 30°C olan günlerin oranı.

**Sel & Taşkın (S)**

```
normal = 0,35·Rx1gün·Y + 0,015·Yıllık_yağış + 15·Geçirimsizlik
canlı  = 1,2·Maks_günlük_yağış·Y + 8·Şiddetli_yağış_günü·Y + 0,01·Yıllıklaştırılmış_yağış
S      = (0,75·normal + 0,25·canlı) · maruziyet
```

`Rx1gün`: yıllık en yüksek 1 günlük yağış, `Y`: senaryo yağış yoğunluk çarpanı.

**Kuraklık & Su Stresi (K)**

```
normal = 17·min(5, SuStresi + ΔSS)                     # WRI Aqueduct 0–5
canlı  = 100·max(0, (ET₀·(1 + 0,04·ΔT) − Yağış) / ET₀)  # su açığı oranı
K      = (0,75·normal + 0,25·canlı) · maruziyet
```

**Kıyı & Rakım Riski (R)**

```
etkin_rakım = rakım − deniz_seviyesi_artışı − çökme_mm/yıl · yıl / 1000
temel       = 100·E·exp(−etkin_rakım / 60) + 0,1·çökme_mm/yıl
fırtına     = 0,4·E·max(0, maks_rüzgâr − 40)
R           = (temel + fırtına) · maruziyet
```

`E`: kıyı maruziyeti (0–1). Rakım Open-Meteo Elevation API'sinden canlı alınır.

### Örnek: İstanbul (2026, canlı veri)

| Alt risk | Değer | × Ağırlık | Katkı |
| --- | --- | --- | --- |
| Aşırı Sıcak | 36 | 0,25 | −8,9 |
| Sel & Taşkın | 54 | 0,30 | −16,3 |
| Kuraklık | 48 | 0,20 | −9,7 |
| Kıyı & Rakım | 33 | 0,25 | −8,3 |
| **Skor** | | | **100 − 43 = 57** |

Değerler canlı veriye göre küçük farklılıklar gösterebilir.

---

## 2053 senaryoları

| Parametre | 2026 | 2053 Kriz (≈ SSP5-8.5) | 2053 Net Sıfır yolu (≈ SSP1-2.6) |
| --- | --- | --- | --- |
| Sıcaklık artışı ΔT | 0 | +2,4°C | +1,1°C |
| Aşırı yağış çarpanı Y | 1,00 | 1,25 | 1,10 |
| Su stresi artışı ΔSS | 0 | +0,8 | +0,35 |
| Deniz seviyesi artışı | 0 | +0,40 m | +0,20 m |
| Yer çökmesi birikimi | 0 | 27 yıl | 27 yıl |
| Kentleşme (KIA/geçirimsizlik) | 0 | +0,10 | +0,03 |
| Maruziyet çarpanı | 1,00 | 1,12 | 1,04 |

- **2026 (Mevcut Durum):** canlı veri ve iklim normalleri.
- **2053 (Önlem Alınmazsa):** kriz parametreleri.
- **2053 (SurHattı YZ Planı):** Net Sıfır iklim yolu ve şehre özel 3 eylemin risk azaltımları.

Dirençli senaryo skoru şeffaf biçimde toplanır:

```
Dirençli 2053 = Kriz 2053 + Net Sıfır katkısı + Eylem₁ + Eylem₂ + Eylem₃
```

Örnek, İstanbul: `43 + 8 + 11 + 6 + 4 = 72`

Projeksiyon eğrisi 2026 ile 2053 arasında 3 yıllık adımlarla çizilir. Her yıl için iklim değişkenleri (sıcaklık, yağış, deniz seviyesi vb.) bugünden senaryo uç değerine `t^1,3` ile hızlanarak ilerler. Plan yolunda eylemlerin etkisi ayrıca erken yatırımla hızla artar (`1 − (1 − t)²`) ve 2053'te tam olur.

### Zaman Makinesi (1453 → 2053)

Üstteki kaydırıcıyla 1453 ile 2053 arasında herhangi bir yıl seçilir; skorlar, harita kalkanları, radar ve plan kartı o yıla göre güncellenir. 2026'dan sonra **Önlem Alınmazsa** ve **SurHattı YZ Planı** yolları arasında geçiş yapılır. "Geçmişle karşılaştır" paneli seçilen yılı, bugünü ve seçtiğiniz bir karşılaştırma yılını skor ve dört alt risk bazında yan yana koyar.

**Önemli:** 1453–2026 arası değerler **ölçüm değildir**. Skor motoru bugünün hava sinyalini aynen kullanır, üzerine tarihsel bir kayma uygular:

| Değişken | Geçmiş modeli (`climateEngine.ts`) |
| --- | --- |
| Sıcaklık | Küçük Buzul Çağı'ndan bugüne küresel anomali çapaları (1850–1900'e göre), kara için ×1,2 |
| Aşırı yağış | Sıcaklıkla birlikte ~%8/°C |
| Deniz seviyesi | 1453'te yaklaşık −40 cm, bugüne doğru doğrusal çapalar |
| Nüfus ve geçirimsiz yüzey | Dünya nüfusu çapalarından türetilen maruziyet, su stresi ve kentleşme katsayıları |
| Yer çökmesi | Yalnızca son ~56 yılda (≈1970 sonrası) birikmiş sayılır |

Çapalar literatürdeki eğilimlerin yuvarlanmış hâlidir; 1850 öncesi belirsizlik yüksektir ve arayüzde bu şekilde etiketlenir. 2026 ve 2053 uçları hazır senaryo skorlarıyla birebir aynıdır.

---

## YZ Savunma Planı üreteci

Plan üreteci `climateEngine.ts` içindeki `buildScenarios` fonksiyonu ve `ACTION_LIBRARY` eylem kütüphanesidir:

1. 2053 kriz senaryosunda **en yüksek iki alt risk** belirlenir.
2. Her biri için eylem kütüphanesinden ilgili savunma seçilir. Üçüncü madde her zaman **YZ Erken Uyarı Sistemi**dir.
3. Eylemler Net Sıfır risklerine sırayla uygulanır. Her eylemin **puan katkısı** bir önceki adıma göre skor farkıdır, bu yüzden katkılar toplamı tam olarak dirençli skoru verir.
4. Açıklamalar şehrin kendi verisiyle doldurulur (ör. 2053 yaz maksimumu, Rx1gün, etkin rakım, su stresi).

| Risk | Eylem | Tarihsel ilham | Risk azaltımı |
| --- | --- | --- | --- |
| Aşırı Sıcak | **Serin Sur Koridorları & Kent Ormanı** (Yeşil Altyapı) | Osmanlı külliye bahçeleri, Safranbolu avluları | Isı −%45, sel −%8 |
| Sel & Taşkın | **Sünger Şehir Kalkanı** (Yeşil Altyapı) | Bozdoğan Su Kemeri, dere taşkın yatakları | Sel −%50, ısı −%10 |
| Kuraklık | **Dijital Sarnıç Ağı** (Akıllı Su Yönetimi) | Yerebatan ve Binbirdirek sarnıçları | Kuraklık −%50, ısı −%5 |
| Kıyı & Rakım | **Haliç Zinciri 2.0: Akıllı Kıyı Kalkanı** | 1453 Haliç zinciri | Kıyı −%50, sel −%12 |
| Her şehir | **Sur Gözcüleri: YZ Erken Uyarı Ağı** | Galata ve Beyazıt yangın kuleleri | Isı −%15, sel −%18, kuraklık −%8, kıyı −%12 |

---

## Yeşil YZ ve su ayak izi sayacı

SurHattı her analizde büyük bir dil modeli (LLM) çağırmaz. Fizik temelli göstergeler ve kural tabanlı açıklanabilir bir uzman sistemden oluşan **hafif hibrit motor** tarayıcıda çalışır. Üst bardaki rozet, her analizde ve her senaryo simülasyonunda tasarruf edilen kaynağı biriktirir.

| Varsayım | Değer |
| --- | --- |
| Büyük LLM ile çok adımlı analiz | 2,9 Wh / analiz |
| SurHattı hibrit motoru (tarayıcı + 2 API çağrısı) | 0,04 Wh / analiz |
| Su yoğunluğu (veri merkezi soğutması + elektrik üretimi) | 4,5 L / kWh |
| Şebeke emisyon faktörü | 0,42 kg CO₂e / kWh |

Analiz başına tasarruf: **≈ 2,86 Wh enerji**, **≈ 12,9 ml su** ve **≈ 1,2 g CO₂e**. Bu değerler, literatürdeki LLM çıkarım tahminleriyle (yanıt başına yaklaşık 10–25 ml su) tutarlı tutulmuş temsili büyüklüklerdir. Tüm sabitler `GREEN_AI` nesnesinde düzenlenebilir.

---

## SKH 11, SKH 13 ve COP31 uyumu

| Çerçeve | SurHattı'ndaki karşılığı |
| --- | --- |
| **SKH 11: Sürdürülebilir Şehirler ve Topluluklar** | 11.5 afet kayıplarının azaltılması (sünger şehir, erken uyarı) · 11.6 kentsel kaynak verimliliği (dijital sarnıç) · 11.7 yeşil alan erişimi (serin koridorlar) · 11.b entegre afet risk planlaması (kıyı kalkanı) |
| **SKH 13: İklim Eylemi** | 13.1 iklim tehlikelerine dirençlilik ve uyum kapasitesi · 13.2 iklim önlemlerinin şehir politikalarına entegrasyonu · 13.3 farkındalık ve erken uyarı |
| **COP31 Antalya Yapay Zekâ Taahhüdü (Green AI)** | Düşük su ve enerji ayak izli YZ: LLM yerine hafif hibrit motor, canlı tasarruf sayacı, uç cihazda çalışabilen erken uyarı modeli. Antalya da hazır şehirler arasında yer alır. |
| **2053 Net Sıfır** | Dirençli senaryonun ilk bileşeni Net Sıfır iklim yolunun katkısıdır. Uyum ve azaltım birlikte gösterilir. |

Plan kartındaki her eylem, ilgili SKH hedefi ve COP31 bağlantısıyla etiketlenir.

---

## Sınırlamalar ve yol haritası

- Formüller hackathon ölçeğinde sadeleştirilmiş, açıklanabilir sezgisel modellerdir. Resmî risk değerlendirmesi yerine geçmez.
- Canlı pencere 37 gündür, bu yüzden canlı sinyal mevsime duyarlıdır (ör. aralıkta ısı sinyali düşüktür). Bu bilinçli bir tercihtir; iklim normali ağırlığı %75'tir.
- Tıklanan noktalarda kıyı maruziyeti rakımdan tahmin edilir; iç bölgelerdeki alçak noktalar abartılı kıyı riski gösterebilir.

**Sonraki adımlar:** Open-Meteo Climate API (CMIP6) ile senaryo parametrelerinin bölgeselleştirilmesi · Copernicus kıyı çizgisi verisiyle gerçek kıyı mesafesi · belediye açık verileriyle mahalle ölçeği · PDF/paylaşılabilir şehir raporu.

---

**Veri ve atıflar:** [Open-Meteo](https://open-meteo.com) (CC BY 4.0) · © OpenStreetMap katkıcıları · CARTO / Esri harita karoları · WMO iklim normalleri · WRI Aqueduct · IPCC AR6.
