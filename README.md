# SurHattı 2053 — Türkiye İklim Dayanıklılık Platformu

> **1453'ten 2053'e Küresel İklim Kalkanı.**
> 1453'te Theodosius Surları ve Haliç zinciri İstanbul'u dış tehditlere karşı koruyordu. Fethin 600. yılı olan **2053 Net Sıfır** hedefine giderken ortak düşmanımız iklim krizi. SurHattı, surları bu kez sele, kuraklığa, aşırı sıcaklara ve deniz seviyesi yükselmesine karşı **açıklanabilir ve yeşil bir yapay zekâ** ile örüyor.

## Hackathon özeti (Gençlik 2053 · Yapay Zeka ile Sürdürülebilir Gelecek Tasarlamak)

**Ne yaptık?** Türkiye'nin 81 ili ve haritadan seçilen herhangi bir nokta için iklim ve afet riskini (sıcak, sel, kuraklık, rüzgâr, hava kirliliği, heyelan, deprem) 0–100 **açıklanabilir bir dayanıklılık skoruna** çevirip, şehre özel uyum ve afet savunma planı, bütçe/ROI, maliyet keşfi ve karbon azaltım önceliği üreten bir karar destek aracı. 1453'ten 2053'e uzanan zaman ekseni, kararın 2053 Net Sıfır hedefine etkisini gösterir.

**Temaya uygunluk ve sürdürülebilir etki.** Belediyeler ve yerel yönetimler için "hangi riske, nereye, ne kadar bütçeyle, hangi eylemle" sorusunu veriye dayalı yanıtlar. SKH 11 (Sürdürülebilir Şehirler) ve SKH 13 (İklim Eylemi) hedeflerine eşlenir; her eylemde su, enerji ve karbon etkisi gösterilir. Gerçek açık veri kullanır (AFAD, TÜİK, ERA5/Open-Meteo, CHIRPS, DSÖ eşikleri); varsayımlar "ekip varsayımı" diye, doğrulanmamış kaynaklar `check` ile işaretlenir.

**Yapay zekâ nerede ve nasıl?**
- **Bilge-9B (TÜBİTAK BİLGEM) ve Google Gemini:** Strateji danışmanı, her savunma eylemi için soru-cevap ve yönetici özeti. Motorun hesapladığı rakamlar modele bağlam olarak verilir; modelin rakam uydurmasına karşı istem kısıtları vardır. Gemini ulaşılamazsa yerel Bilge-9B'ye düşülür (`/api/bilge`).
- **Açıklanabilir skor motoru (XAI):** Dayanıklılık skoru kural tabanlı ve ağırlıkları açık bir formüldür; kara kutu yoktur, her alt risk kaynağıyla gösterilir.
- **YZ plan üreteci ve bütçe optimizatörü:** İlin nüfus, ekonomi, liman, kıyı ve arazi profilinden eylem seçer; bütçeyi azalan getirili fayda eğrisiyle dağıtır.
- **Yeşil YZ:** Her analizde büyük bir LLM çağırmak yerine hafif hibrit motor; tasarruf sayacı temsili varsayımlara dayanır.

**Teknik özet:** Next.js 14, TypeScript, Tailwind, MapLibre GL (3D arazi), Recharts; Supabase + çevrimdışı yedek veri; 180 birim testi, Playwright e2e, CI. Ayrıntılar aşağıda.

**Nasıl çalıştırılır:** `npm install` ardından `npm run dev` (bkz. [Kurulum](#kurulum)). Canlı demo: https://gen-lik2053-production.up.railway.app

**Takım: BCD Technologies** — Barış Can Daşcı, Rabia Göbek, Mehmet Başar Tunç, Esma Kılıçsokan

---

![SurHattı 2053 · Odak modu: 81 il, gerçek PM2.5 ölçümleriyle boyalı](docs/screenshot.png)

<p align="center">
  <img src="docs/screenshot-analiz.png" alt="İklim ve Afet Analizi sekmesi: XAI skor motoru ve PM2.5 paneli" width="49%">
  <img src="docs/screenshot-rapor.png" alt="PDF rapor sayfası (A4)" width="31%">
</p>

<sub>Ekran görüntüleri çevrimdışı (demo) modda alınmıştır: harita altlığı görünmez, il renkleri 81 ilin gerçek PM2.5 ölçümlerinden gelir; skor panelindeki değerler referans veri setindendir.</sub>

---

## İçindekiler

1. [Ne yapar?](#ne-yapar)
2. [Kurulum](#kurulum)
3. [Mimari ve klasör yapısı](#mimari-ve-klasör-yapısı)
   - [Harita, koroplet, odak modu, tema ve paylaşılabilir URL](#harita-türkiye-odağı-altlıklar-3d-arazi-ve-sky-zoom-geçişi)
4. [Veri kaynakları ve akıllı yedek](#veri-kaynakları-ve-akıllı-yedek)
5. [Dayanıklılık skoru formülü (XAI)](#dayanıklılık-skoru-formülü-xai)
6. [2053 senaryoları](#2053-senaryoları)
7. [YZ Savunma Planı üreteci](#yz-savunma-planı-üreteci)
8. [Afet Savunma Planı (deprem ve heyelan)](#afet-savunma-planı-deprem-ve-heyelan) · [Karbon ayak izi](#karbon-ayak-izi) · [Sürdürülebilirlik, maliyet keşfi ve kaynakça](#sürdürülebilirlik-maliyet-keşfi-ve-kaynakça)
   - [İklim Uyum Proje Bütçesi ve ROI motoru](#iklim-uyum-proje-bütçesi-ve-roi-motoru)
9. [Nokta atışı mikro bölge hedefleme](#nokta-atışı-mikro-bölge-hedefleme)
10. [600 Yıllık Zaman İkizi (1453–2053)](#600-yıllık-zaman-ikizi-14532053)
11. [Proje Teklif Özeti](#proje-teklif-özeti) · [PDF Rapor](#pdf-rapor-rapor)
12. [Yeşil YZ ve su ayak izi sayacı](#yeşil-yz-ve-su-ayak-izi-sayacı)
13. [SKH 11, SKH 13 ve Yeşil YZ uyumu](#skh-11-skh-13-ve-yeşil-yz-uyumu)
14. [Sınırlamalar ve yol haritası](#sınırlamalar-ve-yol-haritası)

---

## Ne yapar?

> **Not:** SurHattı 2053, COP31 Antalya'dan esinlenmiştir; ancak amaç tek bir organizasyon değil, Türkiye'nin iklim geleceği için şehirlere karar desteği sunmaktır.

Tek ekranlık bir **Komuta Merkezi**, iklim riskini ölçmekten bunu bir **İklim Uyum Finansmanı** teklifine dönüştürmeye kadar tüm akışı kapsar:

| Modül | İçerik |
| --- | --- |
| **Üst Kontrol Barı** | Logo, **1453 / 2026 / 2053 dönem seçici**, Yeşil YZ rozeti (tıklayınca su/enerji tasarruf sayacı) ve açık/koyu tema düğmesi |
| **Türkiye İklim Savunma Haritası** | MapLibre 3D arazi + açık/koyu/uydu altlık, Türkiye odaklı kamera (`maxBounds`) ve Türkiye dışını soluklaştıran maske, şehir geçişlerinde GTA V tarzı **Sky-Zoom**, 8 hazır şehir, **haritada herhangi bir noktaya tıklayarak anlık analiz**, skora göre renk değiştiren ve nabız atan **Sur Kalkanı** çemberleri; yakınlaştırınca mikro bölge pinleri |
| **İl Bazlı Koroplet** | 81 il, dayanıklılık skoruna göre kırmızı/turuncu/yeşil boyanır; yıl kaydırıcısı ve senaryo seçimiyle anında değişir, il sıralaması çekmecesi (bkz. [Koroplet](#il-bazlı-koroplet-81-il)) |
| **Odak Modu** | Tek tıkla tam ekran harita; üstte şehir seçici, altta zaman paneli ve dock (İller, XAI skor, Plan, Bütçe, Mikro bölge, 600 Yıl, Karşılaştır, Teklif), yan çekmece panelleri · `Esc` ile çıkış |
| **Açık / Koyu Tema** | İlk açılış her zaman açık mod; sağ üstteki Güneş/Ay düğmesiyle koyu moda geçilir ve tercih `localStorage` (`surhatti-theme`) içinde kalıcıdır. Harita altlığı da temaya uyar |
| **Paylaşılabilir URL** | Şehir/nokta, yıl, senaryo, bütçe ve görünüm adrese yazılır; **Paylaş** düğmesi bağlantıyı kopyalar (bkz. [Paylaşılabilir URL](#paylaşılabilir-url)) |
| **Harita Arama Çubuğu** | 81 il + öne çıkan ilçeler ve hazır şehirler üzerinde **çevrimdışı arama** (aksan duyarsız: "gumushane" → Gümüşhane); seçince harita oraya uçar ve merkez noktasını anlık analiz eder · `/` kısayolu |
| **Bilgem AI Dayanıklılık Skor Motoru (XAI) + Savunma Planı** | 0–100 Dayanıklılık Skoru, 7 alt riskin (sıcak, sel, kuraklık, rüzgar, hava kirliliği, heyelan, **deprem**) ağırlıklı katkısı, iklim normali/canlı sinyal ayrıştırması, tarihsel ilhamlı 3 maddelik eylem planı, SKH/Yeşil YZ etiketleri, maddelerin puan katkısı ve bütçe tutarı. Skor kural tabanlıdır ve her sayısı açıklanır (kara kutu yok) |
| **Afet Savunma Planı** | Deprem ve heyelan için ayrı plan: afet bütçesi kaydırıcısı, ile özgü eylemler, keşif dökümü, kazanılan **afet dayanıklılık puanı**, tarihsel depremler (bkz. [Afet Savunma Planı](#afet-savunma-planı-deprem-ve-heyelan)) |
| **Karbon Ayak İzi** | Her şehir ve haritadan seçilen nokta için şehir salımı, TEPAV/Climate TRACE karbon yoğunluğu (kaynaklı olduğu illerde) ve kural tabanlı azaltım öncelikleri (bkz. [Karbon ayak izi](#karbon-ayak-izi)) |
| **Sürdürülebilirlik ve Maliyet** | Eylem başına su/enerji/karbon etiketleri, kalem kalem keşif dökümü, "ekip varsayımı" / "kaynaklı" etiketleri, eylem başına Bilge/Gemini soru-cevap ve `/kaynaklar` kaynakça sayfası |
| **İklim Uyum Proje Bütçesi** | **$10M – $150M** kaydırıcı, YZ bütçe optimizatörü, canlı **önlenen hasar / ROI (1$ = X$)**, yıllık su (m³) ve CO₂ (t) etkisi, kazanılan dayanıklılık puanı |
| **Nokta Atışı Mikro Bölge Hedefleme** | Her şehrin en kritik 3 mikro bölgesi, bölgeye özgü mühendislik müdahalesi, Faz-1 bütçe payı ve "Haritada göster" |
| **600 Yıllık İklim & Dayanıklılık Eğrisi** | 1453–2053: tarihsel yeniden yapılandırma, 1940–2025 **ERA5 yeniden analizi** ve 2026–2053 SSP5-8.5 / SurHattı Planı projeksiyonu; il'e özgü kaynaklı olay kartları ve 8 küresel referans (bkz. *Tarihsel olaylar*) |
| **Şehir Karşılaştırma Arenası** | İki şehir (varsayılan **İstanbul vs. Ankara**) için **Radar Grafiği** ve 2026 → 2053 **Dayanıklılık Projeksiyon Eğrisi** |
| **Proje Teklif Özeti** | Tek tıkla kurumsal fizibilite özeti; panoya kopyalanabilir ve yazdırılabilir / PDF |

Senaryo anahtarı veya bütçe değiştiğinde skorlar, harita kalkan renkleri, plan, ROI, mikro bölge bütçeleri, zaman ikizi ve karşılaştırma grafikleri anında güncellenir. Bütçe değişimi yeni API çağrısı yapmaz; aynı veri üzerinde tarayıcıda yeniden hesaplanır.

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
npm install next@14 react@18 react-dom@18 maplibre-gl recharts lucide-react
npm install -D typescript @types/node @types/react @types/react-dom \
  tailwindcss@3 postcss autoprefixer eslint@8 eslint-config-next@14
```

Diğer komutlar:

```bash
npm run build      # production derlemesi
npm start          # production sunucusu
npm run lint       # ESLint
npm run typecheck  # TypeScript kontrolü
```

### Harita: Türkiye odağı, altlıklar, 3D arazi ve Sky-Zoom geçişi

Harita **MapLibre GL JS** ile çizilir; kendi `style` objesini (`DefenseMap.tsx`) kullanır ve hiçbir API anahtarı gerektirmez:

- **Altlık (temaya göre):** Açık modda Esri *World Light Gray*, koyu modda Esri *World Dark Gray*; **Uydu** düğmesi seçiliyse Esri World Imagery (+ ince etiket katmanı). Tema ya da Uydu değişince katman görünürlüğü sayfa yenilenmeden anında güncellenir. Atıf harita köşesinde görünür.
- **3D arazi:** AWS Terrarium DEM (`raster-dem`) ile arazi yükseltisi ve hillshade.
- **Türkiye odağı:** Açılış `center [35.2433, 38.9637]`, `zoom 5.6`; `minZoom 5.2` ve `maxBounds [[24.5,34.5],[46,43.5]]` ile kamera Türkiye ve yakın çevresine kilitlidir. Türkiye dışı, il sınırlarının birleşiminden kurulan bir maskeyle soluklaştırılır; sınır çizgisi vurgulanır.
- **Savunma hattı:** Seçili şehrin etrafında skor rengiyle dolgulu bölge, kesikli dış sur halkası ve ince iç halka.

Şehir seçildiğinde (listeden ya da haritadan) kamera GTA V tarzı **3 aşamalı Sky-Zoom** sekansı çalıştırır: *yükseliş* (pitch 0, stratosfere) → *bölgeler arası geçiş* (yay çizerek) → *kademeli dalış* (zoom 8, 11, 14; pitch 0°, 20°, 45°; her kademede kısa kilitlenme ve HUD çerçevesi). Sekans boyunca sağdaki analiz paneli gizlenir, kamera şehre kilitlenince geri gelir. Tüm süre, kademe ve irtifa değerleri tek bir yerden ayarlanır: `SKY_ZOOM` nesnesi, `src/lib/cameraSequence.ts`. Kullanıcı işletim sisteminde "hareketi azalt" seçtiyse sekans atlanır, kamera doğrudan hedefe konur. Haritadaki **SES** düğmesi telemetri seslerini açar (WebAudio ile sentezlenir, varsayılan kapalı).

> **Not:** MapLibre 6'nın worker dosyası Next/webpack ile paketlenince kendi adresini bulamaz. Bu yüzden `prebuild` ve `predev` betiği (`scripts/copy-maplibre-worker.mjs`) worker'ı `public/maplibre/` altına kopyalar (git'e girmez) ve `DefenseMap.tsx` `setWorkerUrl` ile onu gösterir. Tarayıcıda WebGL kapalıysa harita yerine açıklayıcı bir uyarı görünür.

### İl bazlı koroplet (81 il)

81 il dayanıklılık skoruna göre boyanır. **Sınır doğruluğu:** harita, `public/data/tr-provinces.json` dosyasını (geoBoundaries gbOpen TUR ADM1, CC BY 4.0; ~5 m toleransla basitleştirilmiş, ~1 MB gzip) sayfa açıldıktan sonra yükler ve il dolguları, kıyı/sınır çizgisi ile Türkiye-dışı maskesini bu tek geometriden çizer; böylece üçü birbirine, kıyılar da altlık haritaya oturur (Boğaz, Marmara adaları, Edremit Körfezi dahil). Dosya gelene kadar `src/data/turkeyProvinces.ts` ve `turkeyBorder.ts` içindeki düşük çözünürlüklü yedek çizilir; indirme başarısız olursa yedekle çalışmaya devam eder. İl renkleri geometriden ayrıdır (`feature-state`): skor, yıl ya da katman değişince yalnızca renk güncellenir, geometri yeniden işlenmez. Dosyayı yeniden üretmek için: `python3 -I scripts/build_provinces.py <geoBoundaries-TUR-ADM1.geojson>` (kaynak adresi betiğin başında).

- **Veri:** `src/lib/provinceScores.ts` 81 il merkezi için yalnızca Open-Meteo *arşivini* (son tam takvim yılının günlük verisi) **toplu** sorgular (27'şerli 3 istek). Anlık hava ve son haftalar kullanılmaz; bu yüzden sonuç herkes için ve günün her saatinde aynıdır. Başarısız istekler 2 kez yeniden denenir; hâlâ başarısız iller tahminle tamamlanır ve eksik sonuç önbelleğe yazılmaz. Tam sonuç 6 saat `localStorage`'da (`surhatti-provinces-v2`) tutulur. İlin analizi, hazır şehir olmayan noktalarla aynı `estimateReference` modeliyle kurulur. Hazır şehirlerin kendi illeri, pinle tutarlı kalmak için o şehrin canlı analiz skorunu kullanır.
- **Yedek:** Ağ yoksa ya da Demo modunda en yakın hazır şehrin yedek verisiyle tahmin edilir (aynı hazır şehre yakın iller aynı skoru alabilir; canlı veride ayrışır).
- **Tutarlılık:** 8 hazır şehrin ilinde canlı analiz skoru kullanılır, böylece pin ve il rengi aynıdır.
- **Zaman:** Yıl kaydırıcısı ve "Önlem alınmazsa / SurHattı YZ Planı" seçimi renkleri `scoreForYear` ile anında günceller. Koroplet varsayılan bütçeyle hesaplanır.
- **Arayüz:** Harita araç çubuğunda ve Odak modu dock'unda *İl renkleri* anahtarı; üzerine gelince ad + skor balonu; Odak modunda *İller* çekmecesi 81 ili sıralar, satıra tıklayınca ile uçar ve analiz eder.

**Katmanlar:** `Skor`, `Sıcak`, `Sel`, `Kuraklık`, `Rüzgâr`, `Hava` (hava kirliliği riski, yıl ve yola göre; 2013–2026 ölçüm, diğer yıllar tahmin) ve `PM2.5` (yalnızca 2013–2026 gerçek ölçüm: yıl ve ay seçici, µg/m³; ≤10 yeşil · 10–20 turuncu · >20 kırmızı). `PM2.5` katmanı seçilince harita altında il seçimli **Hava Kalitesi** paneli açılır: aylık seri, Türkiye ortalaması, DSÖ/AB eşikleri ve 2013–2053 yıllık ölçüm + tahmin grafiği.

### Sekmeli arayüz

Üst çubukta (sabit) solda BCD Technologies logosu ve aktif il/skor, ortada dört sekme, sağda il/ilçe araması, Yeşil YZ rozeti, **Bilge AI** düğmesi ve tema anahtarı bulunur. Dar ekranlarda sekmeler alt gezinti çubuğuna dönüşür. Zaman Makinesi tüm sekmelerde ortak (kompakt) şerittir; *İklim ve Afet Analizi*'nde tam hâliyle görünür.

| Sekme | İçerik |
| --- | --- |
| **Harita** | Türkiye haritası, katman seçici, şehir hapları, Odak modu; üstte daraltılabilir özet kart (skor + en kritik 4 risk). Harita sekme değişince kapatılmaz, yalnızca gizlenir: kamera, katman ve uydu durumu korunur |
| **İklim ve Afet Analizi** | XAI skor motoru, PM2.5 paneli, 600 yıllık eğri ve tarihsel olaylar |
| **Savunma Planları** | SKH 11 / SKH 13 / Yeşil YZ kartları; akordeon: *İklim Savunma Planı* (bütçe kaydırıcısı burada), *Afet Savunma Planı* (deprem + heyelan, kendi afet bütçesi kaydırıcısıyla), *Karbon Ayak İzi*, *Proje Bütçesi* (bütçe + mikro bölgeler), *Maliyet ve Fayda*; proje teklif özeti |
| **Karşılaştırma** | 2–3 şehir: radar, 2026 → 2053 projeksiyonu ve yan yana tablo (skor, riskler, deprem tehlikesi, 2053 önlem yok / plan, plan kazancı); yıl seçici 1453–2053 tüm yılları içerir |

**Bilge AI** sağdan açılan çekmecedir (`BilgeDrawer.tsx`); her sekmede açılıp kapanır (`Esc`), seçili şehir, yıl, yol ve sekmeyi bağlam olarak gösterir ve sekmeye göre hızlı sorular önerir. Bilge istemi ve motor mantığı değişmedi.

### Odak modu

Harita başlığındaki **Odak** düğmesi aynı harita örneğini tam ekrana alır (yeniden yükleme yok; `ResizeObserver` tuvali yeniden ölçer). `MapFocusHud.tsx` şeffaf kontrol katmanını çizer: şehir seçici, zaman paneli (yıl, hızlı yıllar, yol seçimi, renk anahtarı), dock ve sağ çekmece. `Esc` önce çekmeceyi, sonra odak modunu kapatır.

### Tema (açık / koyu)

- Varsayılan **açık** moddur; sistem tercihi ilk açılışı etkilemez. Seçim `localStorage`'a (`surhatti-theme`) yazılır ve `<head>` içindeki senkron script ile ilk boyamadan önce uygulanır (FOUC yok).
- `tailwind.config.ts` palet renklerini CSS değişkenlerine bağlar: koyu modda özgün palet, açık modda ters çevrilmiş palet kullanılır. Böylece `text-slate-400`, `bg-emerald-400/15` gibi sınıflar her iki temada yüksek kontrastlı kalır. Grafik ve harita renkleri `src/lib/theme.tsx` içindeki yardımcılarla (`useChartColors`, `useInk`) uyarlanır.

### Paylaşılabilir URL

Durum `history.replaceState` ile adrese yazılır ve açılışta okunur; yalnızca varsayılandan farklı değerler eklenir.

| Parametre | Anlam |
| --- | --- |
| `city` | Hazır şehir kimliği (`istanbul`, `antalya`, `karabuk`, `ankara`, `izmir`, `trabzon`, `konya`, `hatay`) |
| `pt`, `label` | Haritadan seçilen nokta / il / ilçe: `pt=40.1234,30.5000&label=Bolu`. Türkiye sınırları dışındaki noktalar yok sayılır |
| `year`, `path` | Zaman Makinesi yılı (1453–2053) ve `crisis` / `resilient` yolu |
| `budget` | Proje bütçesi (10–150 M$) |
| `layer`, `py`, `pm`, `pp` | Harita katmanı (`heat`, `flood`, `drought`, `wind`, `air`, `pm25`); PM2.5 için yıl (2013–2026), ay (1–12; yoksa yıllık ortalama) ve il |
| `section` | Açık sekme: `climate`, `plans`, `compare` (yoksa harita) |
| `cmp` | Karşılaştırma şehirleri: `cmp=istanbul,ankara,antalya` (2–3 hazır şehir) |
| `tab` | Savunma Planları akordeonunda açık bölüm: `plan` (varsayılan), `budget`, `cost`, `none` |
| `view=focus`, `sat=1`, `prov=0` | Odak modu · uydu · il renkleri kapalı |

Örnek: `/?city=izmir&year=2053&path=resilient&budget=90&view=focus`. **Paylaş** düğmesi bağlantıyı panoya kopyalar; `demo=1` paylaşılan bağlantıdan çıkarılır.

### Yerel Bilge-9B (TÜBİTAK BİLGEM) — isteğe bağlı

`local-ai/bilge-9b/` klasöründe, yerel Bilge-9B modelini OpenAI uyumlu bir uç noktayla (`http://localhost:8000/v1/chat/completions`) sunan bir FastAPI sunucusu (`server.py`) bulunur. 6 GB VRAM'li kartlar (ör. RTX 3050) için model **4-bit NF4** ile yüklenir. GPU'ya en fazla `4500MiB` verilir, sığmayan katmanlar CPU belleğine (`16GiB`) ve `./offload` klasörüne taşınır.

Windows'ta tek komutla kurulum (repo klasöründe, PowerShell):

```powershell
powershell -ExecutionPolicy Bypass -File .\local-ai\bilge-9b\setup-windows.ps1
# Model başka bir yerdeyse: ... -ModelDir "D:\modeller\Bilge-9B-base"
```

Betik sırasıyla şunları yapar:

1. `server.py` dosyasını model klasörüne kopyalar (varsayılan `%USERPROFILE%\Desktop\Bilge-9B-base`).
2. Model klasöründe `.venv` oluşturur. `nvidia-smi`'deki sürücü CUDA sürümüne göre uygun PyTorch indeksini seçer (cu130, cu126, cu124 veya cu121) ve CUDA destekli `torch` kurar. Sürümü sabitler, böylece `accelerate` onu PyPI'daki CPU sürümüyle değiştiremez. Ardından `fastapi`, `uvicorn`, `transformers`, `accelerate` ve `bitsandbytes` paketlerini kurar ve GPU'nun görüldüğünü doğrular.
3. Projenin `.env.local` dosyasına `BILGEM_AI_API_URL`, `BILGEM_AI_API_KEY` ve `BILGEM_AI_MODEL` değişkenlerini yazar. Dosyadaki diğer değişkenler korunur.
4. Sunucuyu ayrı bir pencerede başlatır, `/health` uç noktası `ready` olana kadar bekler ve örnek bir sohbet isteğiyle doğrular.

Sonraki açılışlarda sunucuyu elle başlatmak için:

```powershell
C:\Users\<kullanıcı>\Desktop\Bilge-9B-base\.venv\Scripts\python.exe C:\Users\<kullanıcı>\Desktop\Bilge-9B-base\server.py
```

Next.js tarafında `/api/bilge` rotası anahtarı tarayıcıya göstermeden yerel sunucuya bağlanır:

- `GET /api/bilge`: sunucu durumu (`ready`, `offline`, `not-configured`).
- `POST /api/bilge`: `{"messages":[{"role":"user","content":"..."}],"max_tokens":400}` gövdesiyle sohbet isteği. Yanıt `{content, finishReason, usage}` biçimindedir. Gövdeye `"stream": true` eklenirse yanıt, model ürettikçe gelen düz metin akışıdır (`text/plain`). Tarayıcı isteği iptal ederse sunucu üretimi durdurur.

**Uygulamada kullanımı:** Proje Teklif Özeti penceresinde, Bilge çalışıyorsa **"Bilge ile Yönetici Özeti Yaz"** düğmesi görünür. Motorun hesapladığı rakamlar (skorlar, en yüksek riskler, bütçe kalemleri, ROI, mikro bölgeler, 600 yıllık trend) hazır bir istemle Bilge'ye verilir (`src/lib/bilgePrompt.ts`). Bilge bunlardan iki paragraflık resmî bir Türkçe yönetici özeti yazar. Metin geldikçe ekranda belirir, istenirse durdurulabilir; tamamlanan metin panoya kopyalanan ve yazdırılan teklife eklenir. Bilge kapalıysa düğme "Bilge çevrimdışı" olarak pasifleşir. Model yalnızca onu çalıştıran bilgisayardadır. Railway'deki site bu `localhost` adresine erişemez; orada Strateji Danışmanı `GEMINI_API_KEY` ile yanıt verir.

`server.py` güncellendiğinde yeni sürümü model klasörüne kopyalamak için kurulumu atlayarak betiği yeniden çalıştırın: `powershell -ExecutionPolicy Bypass -File .\local-ai\bilge-9b\setup-windows.ps1 -SkipInstall`.

`.env.local` değiştiğinde `npm run dev` yeniden başlatılmalıdır.

Notlar:

- 9B parametreli bir model 4-bit'te yaklaşık 5–6 GB tutar. 4500 MiB sınırında bazı katmanlar CPU'da çalışacağı için yanıt hızı saniyede birkaç token düzeyinde olabilir. İlk yükleme birkaç dakika sürer.
- `Bilge-9B-base` bir **base** (talimatla ince ayar yapılmamış) model olabilir. Modelin sohbet şablonu varsa o kullanılır; yoksa sunucu `### Kullanıcı / ### Asistan` biçiminde bir istem kurar. Base modeller sohbette talimat modelleri kadar tutarlı yanıt vermeyebilir.
- Ayarlar ortam değişkenleriyle değiştirilebilir: `BILGE_GPU_MAX_MEMORY`, `BILGE_CPU_MAX_MEMORY`, `BILGE_PORT`, `BILGE_API_KEY`, `BILGE_MODEL_PATH`.

---

## Test ve CI

```bash
npm test          # vitest run (140 birim test, ~1 sn)
npm run test:watch
```

`tests/` altındaki testler Node ortamında çalışır (tarayıcı gerekmez):

| Dosya | Kapsam |
| --- | --- |
| `climateEngine.test.ts` | Ağırlık toplamı = 1, skor bantları, 8 hazır şehirde skor/risk aralıkları ve `100 − Σ ağırlık·risk` uyumu, yıl/yol senaryoları, bütçe, Yeşil YZ sayacı |
| `datasets.test.ts` | 81 il × 5 veri seti: il adları, dizi uzunlukları, değer aralıkları; sıcaklık/kuraklık/sel/rüzgar/PM2.5 yıl türleri (ölçüm, geri tahmin, projeksiyon) ve formüller |
| `geo.test.ts` | `provinceAt` (kıyı toleransı dahil), Türkçe arama, `tr-provinces.json` çözme ve doğrulama |
| `remoteData.test.ts` | Supabase yük doğrulaması: eksik il, yanlış uzunluk, sayı olmayan değer reddedilir (statik yedeğe düşme güvencesi), yedek dosyanın geçerliliği, veri depolarının pakete gömülmemesi ve veri yüklenince türetilmiş değerlerin tazelenmesi |
| `provinceScores.test.ts` | İl katmanları, 81 il tahmini ve koroplet verisi tutarlılığı (yalnızca arşiv, yeniden deneme, eksik sonuç önbelleğe yazılmaz) |
| `inTurkey.test.ts` | Türkiye sınırı denetimi: iç ve dış noktalar (komşu ülkeler, deniz), tüm hazır şehirler ve yer adları içeride, yüksek çözünürlüklü sınır yüklüyken de aynı sonuç |
| `planProfile.test.ts` | 81 il profil bütünlüğü (28 kıyı ili, sektör payları), seçim kuralları (baca/ısınma, damla sulama/sarnıç, türbin/perde, sünger/dere yatağı, liman) ve İstanbul'a özgü atıfların başka ilde çıkmaması |
| `dbSources.test.ts` | Veritabanı kaynakçası: şema–kayıt uyumu, her veri sütununun kaynağı, kaynak kimlikleri, 06 SQL dosyasının güncelliği |
| `reportUrl.test.ts` | `/rapor` adresinin parametreleri (hazır şehir, özel nokta, `print`, `demo`) |

### Veri yükleme ve paket boyutu

İl bazlı veri setleri (sıcaklık, kuraklık, sel, rüzgar, PM2.5; ~150 KB ham) JavaScript paketine gömülü değildir. `src/data/{temperature,drought,flood,wind,pm25}.ts` yalnızca sabitleri ve boş veri depolarını tutar; `src/lib/remoteData.ts` açılışta bunları şu sırayla doldurur: tarayıcı önbelleği → Supabase (ilk ziyarette en fazla 1,5 sn) → statik yedek `public/data/iklim-yedek.json`. Hiçbiri yanıt vermezse uygulama sahte veriyle çalışmaz, "Veri yüklenemedi" ekranı gösterir. Ana sayfanın ilk yük JS'i 403 kB → 359 kB, `/rapor` 324 kB → 280 kB oldu.

Yedek dosya Supabase görünümleriyle aynı biçimdedir ve `python3 supabase/generate.py` ile CSV'lerden üretilir; CSV değişince hem SQL dosyalarını hem yedeği yeniden üretin.

### Uçtan uca testler (Playwright)

`e2e/` altındaki testler üretim derlemesini (`next start`) gerçek bir Chromium'da sürer; dış ağ (harita karoları, Open-Meteo, Supabase) kesilir ve uygulama `?demo=1` ile statik yedek veriyle açılır, yani testler ağdan bağımsızdır.

```bash
npm run build
npm run test:e2e
```

| Dosya | Kapsam |
|---|---|
| `app.spec.ts` | Varsayılan açık tema ve kalıcı koyu tema; 4 sekme ve adres güncellemesi; sekmeler arası durum korunumu; paylaşılan bağlantıyla açılış ve geçersiz parametreler; şehir/yıl/katman seçimi; arena 3→2→3 şehir; Bilge çekmecesi; Odak modu; PDF Rapor düğmesi; `/kaynaklar` |
| `report.spec.ts` | `/rapor`: 6 bölüm, 4 tablo, grafikler; özel nokta; geçersiz parametreler; gerçek PDF üretimi; temadan bağımsız açık zemin |
| `responsive.spec.ts` | Mobilde alt gezinti çubuğu ve yatay kaydırma olmaması |

Chromium başka bir yoldaysa `E2E_CHROMIUM=/yol/chromium npm run test:e2e`. Kurulum: `npx playwright install chromium`. Bu testler CI'da birim testlerin ve derlemenin ardından çalışır; hata olursa rapor ve izler artifact olarak yüklenir.

`.github/workflows/ci.yml` her PR'da ve `main`'e push'ta `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` ve `npm run test:e2e` çalıştırır; biri başarısız olursa PR kırmızı olur. Veri dosyalarını (CSV → `src/data/*`) ya da skor formüllerini değiştirirsen testler ilgili sabitleri (dizi uzunlukları, ağırlıklar) yakalar.

## Mimari ve klasör yapısı

**Stack:** Next.js 14 (App Router) · TypeScript · Tailwind CSS · MapLibre GL JS · Recharts · lucide-react

```
src/
├── app/
│   ├── api/bilge/route.ts      # Yerel Bilge-9B sunucusuna sunucu tarafı köprü (durum + sohbet)
│   ├── layout.tsx              # Kök yerleşim, metadata
│   ├── globals.css             # Açık/koyu tema değişkenleri, MapLibre stilleri, Sur Kalkanı ve HUD animasyonları
│   └── page.tsx                # Komuta Merkezi: tüm modülleri birleştirir, durum yönetimi
├── components/
│   ├── Header.tsx              # Sabit üst çubuk: logo + aktif il, sekmeler, arama, Yeşil YZ, Bilge, tema
│   ├── BilgeDrawer.tsx         # Sağdan açılan Bilge AI çekmecesi (bağlam çipleri, sekmeye göre sorular)
│   ├── MapSummaryCard.tsx      # Harita üstü daraltılabilir özet kart
│   ├── ThemeToggle.tsx         # Güneş/Ay düğmesi
│   ├── InfoTip.tsx             # (i) tooltip bileşeni
│   ├── MapFocusHud.tsx         # Odak modu: şehirler, zaman paneli, dock, yan çekmece
│   ├── ProvinceRanking.tsx     # 81 il sıralaması (koroplet)
│   ├── Pm25Panel.tsx           # PM2.5: aylık seri, DSÖ/AB eşikleri, 2013–2053 ölçüm + tahmin
│   ├── Pm25Controls.tsx        # PM2.5 katmanı yıl/ay seçici
│   ├── MapSearch.tsx           # İl/ilçe + hazır şehir araması
│   ├── DefenseMap.tsx          # MapLibre altlıklar + 3D arazi, Türkiye maskesi, koroplet, Sur Kalkanı, Sky-Zoom
│   ├── map/TransitionHud.tsx   # Geçiş katmanı: vinyet, kilitlenme çerçevesi, telemetri, SES düğmesi
│   ├── ResilienceScorePanel.tsx# XAI skor göstergesi, formül ve alt risk ayrıştırması
│   ├── DefensePlanCard.tsx     # YZ Savunma Planı, SKH/Yeşil YZ eşleşmeleri, eylem başına fon
│   ├── DisasterPlanCard.tsx    # Afet Savunma Planı: deprem + heyelan eylemleri, afet bütçesi, keşif dökümü
│   ├── CarbonCard.tsx          # Karbon ayak izi kutusu, il karbon yoğunluğu, azaltım öncelikleri
│   ├── CostEstimate.tsx        # Maliyet ve Fayda: keşif dökümü, 2053'e kadar sahip olma maliyeti
│   ├── SustainabilityParts.tsx # Eylem başına su/enerji/karbon/yan etki çipleri
│   ├── BudgetOptimizer.tsx     # bütçe kaydırıcısı, YZ dağıtımı, ROI / su / CO₂ kartları
│   ├── HotspotTargets.tsx      # En kritik 3 mikro bölge ve mühendislik müdahaleleri
│   ├── ClimateTimeline.tsx     # 600 yıllık iklim & dayanıklılık eğrisi (1453–2053)
│   ├── ProposalModal.tsx       # Proje Teklif Özeti: kopyala / yazdır
│   ├── ComparisonArena.tsx     # VS modu: radar + 2026→2053 projeksiyon
│   └── AnimatedNumber.tsx      # Sayaç animasyonu
├── data/
│   ├── turkeyBorder.ts         # Geçici Türkiye sınırı (Natural Earth 1:50m); ayrıntılı sınır yüklenene kadar
│   ├── turkeyProvinces.ts      # Düşük çözünürlüklü 81 il (nokta-il eşleştirme, ilk boyama)
│   ├── earthquake.ts           # 81 il deprem tehlikesi (AFAD PGA) + katalog özeti (earthquakeStats.json)
│   ├── provinceProfile.ts      # 81 il konum profili (nüfus, ekonomi, liman, kıyı, arazi)
│   ├── carbon.ts               # Türkiye sera gazı serisi, il karbon yoğunluğu
│   ├── sources.ts              # Kaynak kayıt defteri (/kaynaklar sayfasını besler)
│   ├── sustainability.ts       # Eylem başına sürdürülebilirlik değerlendirmeleri (ekip değerlendirmesi)
│   ├── disasterCosts.ts        # Afet eylemleri için maliyet reçeteleri
│   ├── eventDetails.ts         # Zaman çizelgesi olay ayrıntıları (neden / amaç / ihtiyaç / kaynak)
│   ├── pm25.ts                 # İl bazlı aylık PM2.5 (µg/m³), 2013–2026, 81 il × 12 ay
│   ├── temperature.ts          # İl bazlı yıllık ortalama sıcaklık (°C, ERA5), 1980–2026, 81 il
│   ├── drought.ts              # İl bazlı yıllık şiddetli kuraklık ayı sayısı (CHIRPS SPI-12), 1982–2025
│   ├── flood.ts                # İl bazlı yıllık kayıtlı sel/taşkın sayısı, 1980–2020
│   ├── trPlaces.ts             # İl merkezleri + öne çıkan ilçeler (arama)
│   └── presetCities.ts         # 8 şehir: koordinat, tarihî metafor, referans + yedek veri,
│                               # maliyet endeksi, tarihsel olaylar, mikro bölgeler
└── lib/
    ├── cameraSequence.ts       # Sky-Zoom sekansı ve tek konfigürasyon objesi (SKY_ZOOM)
    ├── sfx.ts                  # WebAudio ile sentezlenen telemetri sesleri (varsayılan kapalı)
    ├── climateEngine.ts        # Open-Meteo istemcisi, skor algoritması, bütçe optimizatörü, plan üreteci
    ├── disasterPlan.ts         # Afet Savunma Planı üreteci (deprem + heyelan)
    ├── costModel.ts            # Maliyet keşfi: kalemler, birim fiyat dayanağı (kaynak / türetme / varsayım)
    ├── carbonPriorities.ts     # Kural tabanlı karbon azaltım öncelikleri
    ├── planProfile.ts          # Konum profili eşikleri ve olgu cümleleri
    ├── bilgePrompt.ts          # Bilge/Gemini istemleri (analiz ve eylem soru-cevabı)
    ├── provinceScores.ts       # 81 il için toplu Open-Meteo verisi, il analizleri, koroplet skorları
    ├── flood.ts                # Kayıtlı sel sapması: 2007–2020 referansı, 1980–1999 geri tahmin düzeyi
    ├── drought.ts              # Gözlenen kuraklık sapması: 2021–2025 referansı, 1982–2011 iklim normali
    ├── temperature.ts          # Gözlenen ΔT: ilin yıllık sıcaklığı, 2021–2025 referansı, geri tahmin ofseti
    ├── pm25.ts                 # PM2.5 yardımcıları: ölçüm, geri tahmin, projeksiyon, il bulma (`provinceAt`)
    ├── search.ts               # Aksan duyarsız il/ilçe/şehir araması
    ├── theme.tsx               # ThemeProvider, FOUC scripti, grafik/vurgu renk yardımcıları
    ├── hotspots.ts             # Mikro bölge önceliklendirme ve genel şablonlar
    ├── timeline.ts             # ERA5 arşiv istemcisi, 600 yıllık seri ve tarihsel endeks
    └── types.ts                # Ortak tipler
```

Harita `next/dynamic` ile `ssr: false` olarak yüklenir; MapLibre `window` ve WebGL'e ihtiyaç duyduğu için sunucu tarafında hiç çalıştırılmaz.

---

## Veri kaynakları ve akıllı yedek

**Canlı veri (anahtarsız):**

- `https://api.open-meteo.com/v1/forecast`: anlık sıcaklık, nem ve rüzgâr; son 30 gün + 7 günlük tahmin için günlük `temperature_2m_max`, `precipitation_sum`, `wind_speed_10m_max`, `et0_fao_evapotranspiration`.
- `https://api.open-meteo.com/v1/elevation`: noktanın deniz seviyesinden yüksekliği (rakım).
- `https://archive-api.open-meteo.com/v1/archive`: 1940'tan geçen yıla **ERA5** yeniden analizi; günlük `temperature_2m_mean` ve `precipitation_sum` (600 yıllık zaman ikizinin gözlem dönemi). Seri yılda bir değiştiği için tarayıcıda `localStorage`'a yazılır; bu, ücretsiz kotanın (HTTP 429) tekrar tekrar harcanmasını önler. Arşive ulaşılamazsa rozet **Trend modeli (yedek)** olur.

**Veri seti (pakete gömülü değil):** `public/data/iklim-yedek.json` (yedek) ve Supabase, il bazlı aylık PM2.5 ortalamalarını içerir (2013–2026, 81 il × 12 ay, µg/m³). Kaynak: WUSTL ACAG (Washington University in St. Louis, Atmospheric Composition Analysis Group) uydu tabanlı yüzey PM2.5 ürünü; ürün sürümü dosyada yazmıyor, il aylık serileri ekip tarafından işlendi. Kaynak dosya `data/pm25_il_aylik_uzun.csv` olarak depoda tutulur. Hava Kirliliği alt riski ve PM2.5 katmanı bu veriyi kullanır; ölçüm olmayan yıllar tahminle doldurulur ve arayüzde `TAHMİN` etiketiyle işaretlenir.

Bu 37 günlük pencereden şu göstergeler türetilir: ortalama/zirve Tmax, 30°C üstü gün sayısı, toplam ve en yüksek günlük yağış, 20 mm üstü yağışlı gün sayısı, toplam evapotranspirasyon (ET₀), en yüksek rüzgâr ve rakım.

**Akıllı yedek:** Her istek 7 saniyelik zaman aşımına sahiptir. Hazır şehirler için `presetCities.ts` içinde temsili bir gözlem penceresi ve iklim normalleri (WMO 1991–2020, WRI Aqueduct su stresi, yer çökmesi literatürü) bulunur.

| Durum | Davranış | Rozet |
| --- | --- | --- |
| Forecast ve Elevation başarılı | Tamamen canlı | **Canlı** |
| Yalnızca biri başarılı | Eksik kısım yedekten (rakım için önce forecast'ın model rakımı denenir) | **Kısmi** |
| İkisi de başarısız | Hazır şehirde referans veri seti; haritada tıklanan noktada **en yakın hazır şehrin** verisi | **Yedek** |

Uygulama açılışta önce yedek veriyle anında çizilir, ardından 8 şehir için canlı veriyi paralel (81 il için toplu) çeker. İnternet yoksa da tam işlevsel kalır.

Haritada tıklanan ve hazır veri seti olmayan noktalar için iklim normalleri şeffaf bir sezgisel modelle tahmin edilir (`estimateReference`):

- Yaz Tmax normali: \|enlem\| < 20° ise 32°C, değilse `36 − 0,25·(|enlem| − 20)`; rakım düzeltmesi `−6,5°C/km`
- Yıllık yağış: canlı penceredeki yağışın yıla ölçeklenmesi
- Su stresi: kuraklık indeksi (yağış / ET₀) üzerinden 0–5
- Kıyı maruziyeti: rakım kademelerinden (0 m → 1,0; 10 m → 0,8; 30 m → 0,55; 100 m → 0,3; 300 m → 0,1)

---

### Veritabanı kaynakçası (Supabase)

Supabase'deki her tablo ve sütunun kaynağı, gerçek veri aralığı ve varsayımı `/kaynaklar` sayfasındaki **Veritabanı** bölümünde listelenir. Kayıt `src/data/dbSources.ts` dosyasındadır; kaynak kimlikleri `src/data/sources.ts`'e bağlıdır. `tests/dbSources.test.ts` şemadaki (`supabase/01_schema.sql`) her tablo ve sütunun kayıtta bulunduğunu, her veri sütununun bir kaynağa bağlandığını ve `supabase/06_kaynakca_yorumlari.sql` dosyasının güncel olduğunu denetler. Bu SQL, aynı bilgiyi veritabanına tablo ve sütun yorumu olarak yazar; çalıştırmak isteğe bağlıdır ve veriyi değiştirmez.

## Dayanıklılık skoru formülü (XAI)

Kara kutu yoktur. Her sayı arayüzde ve aşağıda açıkça görülür.

### Ana formül

```
Dayanıklılık Skoru = 100 − (0,15·H + 0,18·S + 0,13·K + 0,14·R + 0,11·A + 0,14·L + 0,15·D)
```

| Sembol | Alt risk (0–100, yüksek = kötü) | Ağırlık |
| --- | --- | --- |
| **H** | Aşırı Sıcak | 0,15 |
| **S** | Sel & Taşkın | 0,18 |
| **K** | Kuraklık & Su Stresi | 0,13 |
| **R** | Rüzgar Hızı (il bazlı 10 m rüzgar, 1980–2026) | 0,14 |
| **A** | Hava Kirliliği (PM2.5) | 0,11 |
| **L** | Heyelan (AFAD 2015, 1959–2013) | 0,14 |
| **D** | Deprem (AFAD Deprem Tehlike Haritası, PGA) | 0,15 |

Heyelan ve deprem afet tarafını temsil eder: AFAD yerleşim kayıtlarında (1950–2008) afet olaylarının %45'i ve hasarlı yapıların %21'i heyelandır. Deprem ağırlığı (0,15) ekip kararıdır; diğer ağırlıklar eski paylarını koruyacak şekilde ölçeklenip iki ondalığa yuvarlandı. Toplam 1'dir (`RISK_WEIGHTS`, `climateEngine.ts`). Deprem tehlikesi iklim senaryosuna ve yıla göre değişmez; her senaryoda ve yılda aynı değerle girer. İklim planı yalnızca iklim risklerine (D hariç) bakar; deprem ve heyelan için ayrı bir [Afet Savunma Planı](#afet-savunma-planı-deprem-ve-heyelan) vardır.

Isı, sel ve kuraklık riskleri **%75 iklim normali + %25 canlı Open-Meteo sinyali** olarak harmanlanır. Böylece skor hem uzun dönemli iklimi yansıtır hem de canlı veriye tepki verir. Ardından senaryonun maruziyet çarpanı uygulanır ve sonuç 0–100 aralığına kırpılır.

### Alt risk formülleri

**Aşırı Sıcak (H)**

```
normal = 5·(Tyaz + ΔT − 22) + 10·KIA
canlı  = 3·(Tzirve + ΔT − 18) + 40·(sıcak_gün_oranı + 0,05·ΔT)
H      = (0,75·normal + 0,25·canlı) · maruziyet
```

`Tyaz`: en sıcak ayın ortalama maksimumu, `KIA`: kentsel ısı adası (0–1), `sıcak_gün_oranı`: Tmax ≥ 30°C olan günlerin oranı.

**ΔT (ısınma sapması) kaynağı** (`src/lib/temperature.ts`, `src/data/temperature.ts`; ham CSV: `data/sicaklik_era5_81_il_1980_2026_genis.csv`)

| Yıl aralığı | Tür | Yöntem |
|---|---|---|
| 1980–2025 | **Gerçek (ERA5)** | `ΔT = T(yıl) − T(2021–2025 ort.)`, ilin kendi yıllık ortalama sıcaklığı. İl bilinmiyorsa Türkiye (81 il) ortalaması |
| < 1980 | Geri tahmin | Küresel anomali çapa eğrisi, ilin 1980–1989 gözlenen ortalamasına süreklilik ofsetiyle bağlanır |
| 2026 | Güncel düzey | `ΔT = 0` (dosyadaki 2026 satırı tamamlanmamış yıldır, tüm illerde ~4 °C düşük; yıllık değer olarak kullanılmaz) |
| 2027–2053 | Senaryo tahmini | Kriz (+2,4 °C) / Net Sıfır (+1,1 °C) senaryolarına doğrusal-üstel geçiş |

Yağış çarpanı `1 + 0,08·ΔT` olduğundan sel ve kuraklık riskleri de gözlenen sıcaklık sapmasını izler.

**Sel & Taşkın (S)**

```
normal = 0,35·Rx1gün·Y + 0,015·Yıllık_yağış + 15·Geçirimsizlik + ΔS_kayıt
canlı  = 1,2·Maks_günlük_yağış·Y + 8·Şiddetli_yağış_günü·Y + 0,01·Yıllıklaştırılmış_yağış
S      = (0,75·normal + 0,25·canlı) · maruziyet
```

`Rx1gün`: yıllık en yüksek 1 günlük yağış, `Y`: senaryo yağış yoğunluk çarpanı.

**ΔS_kayıt (kayıtlı sel sapması)** (`src/lib/flood.ts`, `src/data/flood.ts`; ham CSV: `data/sel_taskin_81_il_1980_2026_uzun.csv`) — kaynak kurum: DSİ (Devlet Su İşleri Genel Müdürlüğü)

`ΔS_kayıt = 18 · (min(kayıt(yıl), 6) − min(kayıt, 6)(2007–2020 ort.)) / 6` puan; il bilinmiyorsa 81 il ortalaması.

| Yıl aralığı | Tür | Yöntem |
|---|---|---|
| 1980–2020 | **Gerçek (il bazlı kayıt)** | İlin o yılki kayıtlı sel/taşkın olayı sayısı (üst sınır 6, İstanbul 1997 = 32 gibi uçları sınırlamak için) |
| < 1980 | Geri tahmin | İlin 1980–1999 ortalaması |
| 2021–2026 | Tahmin | Dosyada bu yıllar `NA` (kayıt yok); referans düzey kullanılır, sapma 0 |
| 2027–2053 | Senaryo tahmini | Mevcut senaryo yağış çarpanı (`Y`); sapma 0 |

Kayıt sayısı zamanla belirgin artar (1980'lerde ulusal toplam yılda ~3–20, 2009–2015'te ~90–230). Bu artışın bir kısmı gerçek sel sıklığı, bir kısmı kayıt kapsamının genişlemesidir (2016'dan sonra kayıtlar yeniden düşer, 2018–2020'de neredeyse yoktur). Bu yüzden sapma ham kayıt sayısına göre değil, **kapsama göre beklenen sayıya** göre hesaplanır:

`kapsam(yıl) = min(1, ulusal kayıt düzeyi(yıl) / 2007–2020 ortalaması)`, `beklenen = il referansı × kapsam`, `sapma = 18 · (kayıt − beklenen) / 6`.

Tam kapsamlı yıllarda (2009–2015) sonuç değişmez; kapsamın düşük olduğu yıllarda (1980'ler, 2018–2020) kayıt yokluğu riski düşürmez, kayıtlı bir olay ise tam sayılır. İstanbul'un 2018 sel sapması −10,5 puandan −0,5'e çıkar.

**Kuraklık & Su Stresi (K)**

```
normal = 17·min(5, SuStresi + ΔSS)                     # WRI Aqueduct 0–5
canlı  = 100·max(0, (ET₀·(1 + 0,04·ΔT) − Yağış) / ET₀)  # su açığı oranı
K      = (0,75·normal + 0,25·canlı) · maruziyet
```

**ΔSS (su stresi sapması) kaynağı** (`src/lib/drought.ts`, `src/data/drought.ts`; ham CSV: `data/kuraklik_chirps_spi12_81_il_1980_2026_uzun.csv`)

`ΔSS = nüfus etkisi + 0,2 · (şiddetli_kuraklık_ayı(yıl) − şiddetli_kuraklık_ayı(2021–2025 ort.))`

| Yıl aralığı | Tür | Yöntem |
|---|---|---|
| 1982–2025 | **Gerçek (CHIRPS SPI-12)** | İlin o yılki şiddetli kuraklık ayı sayısı (0–12). İl bilinmiyorsa 81 il ortalaması |
| < 1982 | Geri tahmin | İlin 1982–2011 iklim normali (SPI-12 ilk 12 aydan sonra geçerli; 1980 veri yok, 1981 yalnızca 1 ay) |
| 2026 | Güncel düzey | Sapma 0 (dosyadaki 2026 yalnızca 6 geçerli ay içerir, kısmi yıl) |
| 2027–2053 | Senaryo tahmini | Mevcut senaryo `ΔSS` parametreleri (+0,8 / +0,35) |

**Rüzgar Hızı (R)** (`src/lib/wind.ts`, `src/data/wind.ts`; ham CSV'ler: `data/ruzgar_il_aylik_uzun.csv`, `data/ruzgar_il_yillik_ortalama_genis.csv`)

```
ortalama = 100·clamp((Rüzgar_yıllık_ort − 1) / (4 − 1))    # 10 m, m/s
tepe     = 100·clamp((Rüzgar_aylık_maks_yıl − 5) / (25 − 5))
R        = (0,75·ortalama + 0,25·tepe) · maruziyet
```

| Yıl aralığı | Tür | Yöntem |
|---|---|---|
| 1980–2026 | **Gerçek (il bazlı 10 m rüzgar)** | İlin yıllık ortalama hızı ve yıl içi en yüksek aylık maksimumu. 2026 verisi 7 Aralık'a kadardır. İl bilinmiyorsa 81 il ortalaması |
| < 1980 | Geri tahmin | İlin 1980–1999 ortalaması |
| 2027–2053 | Tahmin | İlin son 10 yıllık ortalaması. Rüzgar için senaryo trendi yoktur (veri bunu desteklemez); skor yalnızca maruziyet çarpanıyla değişir |

Uç değerler (ör. Trabzon Nisan 1997: 71,6 m/s) olduğu gibi saklanır; tepe riski 25 m/s'de doyar, projeksiyon ortalamasında 30 m/s ile sınırlanır. Günlük (41 MB) ve il bazlı dosyalar depoya eklenmedi; aylık dosya tüm sonuçları içerir.

**Hava Kirliliği (A)** — PM2.5, il bazlı gerçek ölçüm veri setinden (`src/data/pm25.ts`)

```
yıllık = (PM2.5_yıllık_ort − 5) / (35 − 5) · 100       # DSÖ 2021 rehberi 5 → 0, DSÖ ara hedef-1 (35) → 100
tepe   = (PM2.5_en_yüksek_ay − 10) / (60 − 10) · 100
A      = (0,75·yıllık + 0,25·tepe) · maruziyet
```

Koordinat, düştüğü ilin serisiyle eşleşir (`provinceAt`); il dışındaki noktalar Türkiye (81 il) ortalamasını kullanır. Değerler 0–100'e kırpılır.

#### PM2.5 verisi ve tahmin modeli

| Dönem | Kaynak | Arayüzde |
| --- | --- | --- |
| **2013–2026** | Gerçek ölçüm: 81 il × 12 ay, kullanıcının sağladığı aylık veri seti | etiket yok |
| **2013 öncesi** (Zaman Makinesi) | **Geri tahmin:** 2013 düzeyi × tarihsel oran (1453: 0,42 · 1800: 0,50 · 1900: 0,65 · 1950: 0,95 · 1980: 1,40 · 2000: 1,30), doğal arka plan alt sınırı 3 µg/m³ | `TAHMİN` etiketi |
| **2026 sonrası** | **Projeksiyon:** son 3 yıl ortalaması + doygunluğa giden il trendi (`eğim · 8 · (1 − e^(−t/8))`, eğim ±0,5 µg/m³/yıl ile sınırlı) × iklim cezası (`1 + 0,05·ΔT`) × politika çarpanı (Net Sıfır yolu 2053'te 0,80) | `TAHMİN` etiketi |

Tarihsel oranlar ve trend uzatması ölçüm değildir; yalnızca ölçüm verisi olmayan yıllarda görünürlük için kullanılan şeffaf varsayımlardır. Aylık tepe, ilin ölçüm yıllarındaki ortalama tepe/yıllık oranıyla tahmin edilir.

**Heyelan (L)** (`src/lib/landslide.ts`, `src/data/landslide.ts`)

```
envanter = 100 · √(olay / 409)          # 1959–2013, Trabzon 409 → 100
yağış    = 1 + 0,25 · (Y − 1)           # Y senaryo yağış çarpanı; 2026'da 1,00
L        = envanter · yağış · maruziyet
```

| Dönem | Tür | Yöntem |
| --- | --- | --- |
| 1959–2013 | **Gerçek il sayımı (grafik)** | ÇEM *Heyelanlar* (2016) kitabındaki AFAD 2015 çubuk grafiği, 81 il. Çubuk yüksekliği 0–400 ekseninden okundu |
| Her yıl | Aynı envanter | Yıllık seri yoktur. Grafikte seçilemeyen kısa çubuklar 0 yazıldı (kabaca 8 olayın altı); bu, sıfır olay iddiası değildir |
| 2027–2053 | Senaryo | Yağış çarpanı riski sınırlı büyütür. Katsayı yayımlanmış değildir; ÇEM yağışın sığ kaymayı tetiklediğini yazar |

En yüksek çubuklar, aynı grafiğin yayımlanmış okumasıyla ±2 olay içindedir: Trabzon 409, Rize 356, Giresun 226, Artvin 194, Ordu 184, Kastamonu 157, Bartın 157, Zonguldak 141. 1950–2008 yerleşim envanteri (Demir; 13.494 olay, Trabzon 1.123) ayrı bir sayım olduğu için bu tabloya karıştırılmadı. NASA Global Landslide Catalog'un Türkiye kesiti 21 medya kaydıdır ve il skoruna girmedi.

**Deprem (D)** (`src/data/earthquake.ts`, `scripts/process-earthquake-data.mjs`, `scripts/lib/eq-pga.mjs`)

```
b = 0,6 · PGA_yerleşim + 0,4 · PGA_maks          # g
D = parçalı doğrusal eğri(b):  0 g → 8 · 0,1 → 24 · 0,2 → 40 · 0,3 → 62 · 0,4 → 82 · 0,5 → 98
```

- **Tehlike:** AFAD Türkiye Deprem Tehlike Haritası (PGA, 50 yılda %10 aşılma olasılığı, 475 yıl dönüş). Harita görselinden `scripts/digitize-afad-pga.py` ile yaklaşık 0,05° ızgaraya (`public/data/afad-pga-grid.json`) sayısallaştırılmıştır; **resmî değer değil, yaklaşık okumadır**.
- **PGA_yerleşim:** il sınırı içindeki ızgara hücrelerinin *yerleşim ağırlıklı* medyanı. Depoda nüfus ızgarası olmadığından ağırlık bir vekildir: hücrenin il merkezine uzaklığıyla Gauss biçiminde azalır (σ = 20 km, tabanda %10 kırsal ağırlık). **PGA_maks** il içindeki %98 yüzdelik hücredir.
- **Katalog (bilgi amaçlı, skora girmez):** AFAD Deprem Kataloğu (591 bin kayıt) ile M≥4, M≥5, M≥6 sayıları, en büyük deprem ve enerji endeksi. Ham CSV depoda yoktur; `node scripts/process-earthquake-data.mjs --pga-only` yalnızca PGA ve skoru yeniden hesaplar.
- **Sınır:** Skor ilin yerleşim ağırlıklı tehlikesidir; bina stoğu, zemin ve yapı kalitesini içermez. **Katalog uyarısı:** `maxMagnitude`, M≥4 sayıları vb. AFAD'la birebir doğrulanmadı. Bağımsız kaynaklarla karşılaştırma: Erzincan 1992 katalogda 7,0 (USGS Mw 6,7); 2003 Bingöl depremi (Mw 6,3–6,4) katalogda Tunceli'ye yazılmış görünüyor; Van 2011 katalogda 6,7 (Mw 7,1); Antalya 2021 (ML 6,0) ve Ardahan 2009 (6,2) açık deniz / sınır ötesi olaylar olabilir. Büyüklükler ML/Mw karışık olabilir. Bu yüzden arayüzde "ML/Mw karışık, açık deniz olayları dahil olabilir" notu yer alır. Skoru etkilemez (yalnızca PGA kullanılır). Düzeltme için AFAD CSV'si ve büyüklük türü sütunu gerekir.

### Örnek: İstanbul (2026, çevrimdışı yedek)

| Alt risk | Değer | × Ağırlık | Katkı |
| --- | --- | --- | --- |
| Aşırı Sıcak | 33 | 0,15 | −4,9 |
| Sel & Taşkın | 53 | 0,18 | −9,6 |
| Kuraklık | 48 | 0,13 | −6,3 |
| Rüzgar Hızı | 69 | 0,14 | −9,7 |
| Hava Kirliliği | 46 | 0,11 | −5,1 |
| Heyelan | 32 | 0,14 | −4,5 |
| Deprem | 47 | 0,15 | −7,1 |
| **Skor** | | | **100 − 47 = 53** |

Örnek, paketteki çevrimdışı yedekle hesaplanmıştır. Canlı veride sıcak, sel ve kuraklık küçük farklılıklar gösterebilir. Hava kirliliği ölçümden, heyelan 1959–2013 il sayımından, deprem AFAD tehlike haritasından gelir (İstanbul 43 olay → 32; yerleşim ağırlıklı PGA 0,18 g, il içi maks. 0,31 g → 47).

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
| Hava politikası çarpanı (PM2.5) | 1,00 | 1,00 | 0,80 |

- **2026 (Mevcut Durum):** canlı veri ve iklim normalleri.
- **2053 (Önlem Alınmazsa):** kriz parametreleri.
- **2053 (SurHattı YZ Planı):** Net Sıfır iklim yolu ve şehre özel 3 eylemin risk azaltımları.

Dirençli senaryo skoru şeffaf biçimde toplanır:

```
Dirençli 2053 = Kriz 2053 + Net Sıfır katkısı + Eylem₁ + Eylem₂ + Eylem₃
```

Eylem katkıları seçilen proje bütçesine bağlıdır. Örnek, İstanbul ve varsayılan 60 M$ bütçe: `Kriz 49 + Net Sıfır 9 + Eylemler 14 = 72`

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

Çapalar literatürdeki eğilimlerin yuvarlanmış hâlidir; 1850 öncesi belirsizlik yüksektir ve arayüzde bu şekilde etiketlenir. 2026 ve 2053 uçları hazır senaryo skorlarıyla (seçili proje bütçesi dahil) birebir aynıdır.

Aşağıdaki **600 Yıllık İklim & Dayanıklılık Eğrisi** paneli farklı bir yöntemdir: ERA5 yeniden analizi ve il'e özgü tarihsel olay kayıtlarına dayanır. Zaman Makinesi ise tüm panoyu (harita, skor, radar, plan) seçilen yıla göre değiştiren iklim fiziği kaymasıdır. Geçmiş yıllarda iki panelin skorları birebir aynı çıkmaz; seçilen yıl 600 yıllık eğride dikey çizgiyle işaretlenir.

---

## YZ Savunma Planı üreteci

Plan üreteci `climateEngine.ts` içindeki `buildScenarios` ve `chooseIdeas` fonksiyonlarıdır. Plan yalnızca risk puanlarından değil, **seçili ilin konum profilinden** de beslenir, böylece her şehre aynı kartlar verilmez.

1. 2053 kriz senaryosunda eşiği (25) aşan riskler belirlenir; en yüksek **üçü** kart alır, dördüncü madde her zaman **YZ Erken Uyarı Sistemi**dir.
2. Her risk için eylem, ilin profiline göre **varyantlar** arasından seçilir (aşağıdaki kurallar). Haritadan seçilen nokta, bulunduğu ilin profilini alır.
3. Proje bütçesi eylemlere [bütçe optimizatörüyle](#iklim-uyum-proje-bütçesi-ve-roi-motoru) dağıtılır; her eylem aldığı fonun doygunluk oranı kadar risk azaltır.
4. Eylemler Net Sıfır risklerine sırayla uygulanır; **puan katkısı** bir önceki adıma göre skor farkıdır, katkılar toplamı dirençli skoru verir.
5. Açıklamalar ilin kendi verisiyle doldurulur: nüfus, sektör payı, liman yükü, rakım, deniz, 2053 yaz maksimumu, Rx1gün.

### Konum profili (81 il)

`src/data/provinceProfile.ts` dosyası `scripts/build_profile.py` ile üretilir. Elle yazılmış değer yoktur; tek elle girilen tablo liman başkanlığından ile eşlemedir.

| Alan | Kaynak |
| --- | --- |
| Alan (km²), kıyı uzunluğu, deniz | geoBoundaries il poligonları (alan Lambert eş-alan izdüşümüyle), Natural Earth ile komşu ülke sınırı ayrımı; deniz adı `planProfile.ts` içindeki `SEAS_OF` |
| Nüfus ve yoğunluk | TÜİK ADNKS il nüfus yoğunluğu (2025) × il alanı. Resmî nüfusa göre toplamda yaklaşık %2 yukarıdadır (87,25 M, göller alana dahil). **Nüfus tabanı tek kaynaktır:** karbon kutusu ve maliyet modeli hazır şehirlerde de bu il nüfusunu kullanır; `presetCities.ts` içindeki nüfus metni yalnızca tanıtım yazısıdır ve il bulunamazsa yedektir |
| Sektör payları (tarım, sanayi, imalat, inşaat, ticaret-ulaştırma-konaklama) | TÜİK bölgesel GSYH, İBBS-3, 2023–2025 ortalama katma değer payları |
| Liman yükü (Mt) | Denizcilik GM liman başkanlığı bazında yük elleçleme (2025), merkez ile yazılır |
| Rakım (ortalama, medyan, P90, >1500 m payı, <200 m payı) | AWS Terrain Tiles, z8 örnekleme (yaklaşık 4 km ızgara) |

### Seçim kuralları

Eşikler `planProfile.ts` içindedir ve testlerle kilitlidir.

| Risk | Koşul | Eylem |
| --- | --- | --- |
| Sel | Yoğun il (≥150 kişi/km² ya da ≥1 M nüfus) | **Sünger Şehir Kalkanı** |
| Sel | Yoğun değil | **Dere Yatağı ve Taşkın Ovası Rehabilitasyonu** |
| Sel + kuraklık | İkisi de eşikte | **Taşkın Suyu Hasadı** (sinerji, sabit) |
| Kuraklık | Tarım payı ≥%12 | **Damla Sulama ve Kayıp-Kaçak** |
| Kuraklık | Tarım payı <%12 | **Dijital Sarnıç Ağı** |
| Aşırı sıcak | Her il | **Serin Sur Koridorları** (açıklama il nüfusu ve yoğunluğuna göre) |
| Hava | Sanayi payı ≥%30 ya da imalat ≥%25 | **Baca Filtresi ve YZ Yer Seçimi** |
| Hava | Sanayi değil | **Temiz Isınma ve Düşük Emisyon Bölgesi** (yalıtım ve ısıtma dönüşümü) |
| Rüzgar | 10 m ortalama ≥4,3 m/s (≈6 m/s göbek yüksekliği) | **Rüzgâr Kalkanı ve Türbin** |
| Rüzgar | Eşiğin altı | **Rüzgâr Perdesi ve Çatı Sabitleme** (türbin önerilmez) |
| Liman | Yıllık yük ≥5 Mt ve sel ya da rüzgar eşikte | **Liman ve Lojistik Hattı Dayanıklılığı** |

Tarihî ilham yalnızca ilgili ilde yazılır (ör. Yerebatan ve Galata yalnızca İstanbul, Safranbolu avluları yalnızca Karabük); diğer illerde genel Anadolu referansları kullanılır. Yeni eylemlerin birim fiyatları **ekip varsayımıdır** ve maliyet bölümünde böyle etiketlenir; kapsam, yerel envanter olmadığı için bütçe payından geri hesaplanır.

**Sınırlamalar:** Enerji dosyaları ulusal toplamdır, il bazlı jeotermal, güneş ve rüzgar kapasitesi plan kurallarına bağlı **değildir** (il bazlı EPDK/TEİAŞ/TÜREB tablosu gelince eklenebilir). Turizm verisi yoktur; ticaret, ulaştırma ve konaklama payı vekil olarak okunur. Kıyı uzunluğu çözünürlüğe bağlıdır, yalnızca eşik olarak kullanılır.

---

## Afet Savunma Planı (deprem ve heyelan)

*Savunma Planları → Afet Savunma Planı* akordeonu, iklim planıyla aynı mantıkla **deprem ve heyelan** için ayrı bir plan üretir (`src/lib/disasterPlan.ts`, `DisasterPlanCard.tsx`). İklim planından bağımsız kendi bütçe kaydırıcısı vardır (**5–150 M$**, varsayılan 30).

- **Afet dayanıklılık puanı:** `100 − (Wq·deprem + Wl·heyelan)`; ağırlıklar skor motorundaki deprem ve heyelan ağırlıklarının toplamı 1 olacak biçimde normalize edilmiş hâlidir. Kart "X → Y (+N)" olarak planın katkısını gösterir.
- **Eylem seçimi (ile özgü):** Deprem riski ≥ 25 ise *Bina Güçlendirme ve Kentsel Dönüşüm* (yüksek bantta; orta bantta *Bina Güçlendirme Taraması*) her zaman açılır. Yoğun illerde *Acil Toplanma Alanı ve Can Hattı Altyapısı*, yoğun olmayanlarda *Köy ve Yığma Yapıların Güçlendirilmesi*, sanayi/limanı güçlü illerde *Sanayi ve Liman Tesislerinde Deprem Dayanıklılığı*, yerleşim ağırlıklı PGA ≥ 0,30 g olan illerde *Yüksek Tehlike Bölgesinde Arazi Kullanımı ve Mikrobölgeleme*, kıyı + yüksek riskte (Karadeniz hariç) *Kıyı Tsunami Tahliye ve Uyarı Hazırlığı* eklenir. Heyelan riski ≥ 25 ise *Yamaç Islahı ve Heyelan İzleme* (orta bantta *Yamaç Drenajı ve Yapılaşma Denetimi*) için yer ayrılır: en çok 3 deprem kartı + garantili heyelan kartı. *Afet Hazırlık, Erken Uyarı ve Tatbikat* sabit %10 paydır.
- **Bütçe ve puan katkısı:** Paylar risk ağırlığıyla orantılıdır; her eylemin katkısı `1 − e^(−tutar / (ölçek · maliyet endeksi))` doygunluk eğrisiyle, sırayla uygulanarak hesaplanır. Doygunluk ölçekleri ve azaltım üst sınırları ekip varsayımıdır.
- **Keşif dökümü:** `src/data/disasterCosts.ts` her eylem için kalemleri, birimi ve birim fiyat dayanağını (*kaynaklı / türetme / ekip varsayımı*) tutar. Konut güçlendirme (30.000 $/daire) ve yeniden yapma (90.000 $/daire) haber aralığından, erken uyarı istasyonu USGS ShakeAlert bütçesinden **türetilmiştir**; diğer birim fiyatlar ekip varsayımıdır ve kartta öyle etiketlenir.
- **Tarihsel depremler:** İlin `provinceHistory.ts` kaydındaki yerel deprem olayları kartta listelenir.
- **Yapay zekâ:** Her eylemin altındaki soru-cevap alanı (Bilge/Gemini) afet bağlamıyla çalışır.

---

## Karbon ayak izi

*Savunma Planları → Karbon Ayak İzi* her hazır şehir ve haritadan seçilen nokta için gösterilir (`CarbonCard.tsx`, `src/data/carbon.ts`).

- **Ulusal seri:** TÜİK sera gazı bültenleri ve 7. Türkiye Çevre Durum Raporu (LULUCF hariç, Mt CO₂e); yalnızca kaynakta bulunan yıllar (1990–2024). Aradaki yıllar uydurulmaz, doğrusal ara değer olarak işaretlenir.
- **İl düzeyi:** Resmî il düzeyi sera gazı envanteri bulunamadı. Kaynaklı olduğu illerde TEPAV/Climate TRACE **karbon yoğunluğu** (kg CO₂/USD GSYH, 2023) gösterilir: İstanbul 0,05, Ankara 0,08, İzmir 0,14, Karabük 1,26 (ulusal ≈ 0,2). Diğer illerde kutu "kaynaklı il düzeyinde veri bulunamadı" der; değer uydurulmaz.
- **Nüfus tabanı:** İl nüfusu (ADNKS yoğunluğu × il alanı), hazır şehirlerde de aynı kaynaktır.
- **Azaltım öncelikleri (kural tabanlı):** `src/lib/carbonPriorities.ts`, ilin konum profilinden (sanayi/imalat payı, liman yükü, yoğunluk, rakım, rüzgâr, tarım, turizm) neden-sonuç cümleleriyle öncelik listesi üretir. Bu bir hesaplama değil, kural tabanlı bir yönlendirmedir; yapay zekâ kullanılmaz.
- **Plan etkisi:** Plan eylemlerinin karbon yönü ve tahmini azaltımı ayrıca gösterilir (`actionCarbon`).

---

## Sürdürülebilirlik, maliyet keşfi ve kaynakça

- **Sürdürülebilirlik çipleri:** `src/data/sustainability.ts` her eylem için su, enerji, karbon yönü, yan etki ve bakım yükünü gösterir. Bunlar **ekip değerlendirmesidir**, ölçülmüş rakam değildir; rakamlı hesaplar kaynaklarıyla ayrıca gösterilir.
- **Maliyet ve Fayda:** `src/lib/costModel.ts` keşif dökümünü kalem, miktar ve birim fiyat olarak çıkarır; her fiyatın dayanağı *kaynak*, *türetme* veya *varsayım* diye etiketlenir. 2053'e kadar sahip olma maliyeti (yatırım + işletme) ayrı gösterilir. Nüfus tabanlı kapsam il nüfusunu kullanır.
- **Kaynakça (`/kaynaklar`):** `src/data/sources.ts` tek kayıt defteridir; sayfa buradan otomatik üretilir. `check: true` işareti, arama özetinden alınmış ve birincil metni doğrulanmamış kaynakları gösterir. Olay ayrıntıları `src/data/eventDetails.ts` içindedir.
- **Yapay zekâ sohbeti:** Strateji danışmanı ve eylem soru-cevabı `/api/bilge` üzerinden çalışır. `GEMINI_API_KEY` tanımlıysa önce Google Gemini denenir, ulaşılamazsa yerel Bilge-9B'ye düşülür. Anahtar yalnızca sunucuda okunur (`.env.local` veya barındırma sağlayıcısının ortam değişkenleri), depoya asla eklenmez; bkz. `.env.example`.

---

## İklim Uyum Proje Bütçesi ve ROI motoru

Sağ paneldeki kaydırıcı, şehre ayrılacak uyum bütçesini **$10M – $150M** aralığında (varsayılan 60 M$) belirler. YZ optimizatörü parayı şehrin baskın risklerine göre dağıtır (`optimizeBudget`, `climateEngine.ts`).

**Azalan getirili fayda eğrisi.** Her eylemin etkisi aldığı fonla doygunluğa ulaşır:

```
C          = maliyet_ölçeği · maliyet_endeksi            # bir eylemin "karakteristik" maliyeti
doygunluk  = 1 − e^(−b / C)                             # b: eyleme ayrılan fon (M$)
risk_çarpanı = Σ (azaltımₖ · kriz_riskiₖ) / Σ azaltımₖ / 60
önlenen_hasar = FMO · risk_çarpanı · C · doygunluk       # FMO: fayda-maliyet oranı
```

**Açgözlü optimum dağıtım.** Bütçe 0,5 M$'lık dilimlerle, o anda marjinal faydası `FMO · risk_çarpanı · e^(−b/C)` en yüksek olan eyleme verilir. Fayda fonksiyonu içbükey olduğu için bu yöntem optimum dağıtımı bulur. Bir sonraki doların getirisi (marjinal ROI) 1,5'in altına düşerse panel "doygunluk" uyarısı gösterir.

**Hangi kart açılır.** 2053 kriz riski 0–100'dür. 25'in altı plana girmez: %10'luk bir rüzgar için türbin kartı açılmaz. 25–54 orta banttır (sokak ağacı, mevcut bacaya filtre, çatı tipi küçük türbin, sade sarnıç, yalnızca geçirgen kaplama veya yamaç drenajı). 55 ve üzeri yüksek banttır (kent ormanı, filtre ile birlikte YZ tesis yer seçimi, türbin ve fırtına kalkanı, tam sünger şehir, gri su veya ıslah sekisi ve eğimölçer). Heyelan 25–54'te çevirme hendeği ve yağış eşiği açılır; 55 ve üzerinde ıslah sekisi, eğimölçer ve yamaç ormanının korunması eklenir. Sel ve kuraklık birlikte 25'in üstündeyse iki ayrı kart açılmaz; taşkın suyu çökeltmeden sonra kuraklık deposuna bağlanır ve bu kart üçlüye her zaman girer. Kalan yerlere en yüksek riskler gelir. En fazla üç önlem ve bir erken uyarı vardır. Uyarı yalnızca eşiği geçen başlıklara bakılır.

| Eylem | Maliyet ölçeği (M$) | FMO | Su (m³/yıl, M$ başına) | CO₂ (t/yıl, M$ başına) |
| --- | --- | --- | --- | --- |
| Serin Sur Koridorları | 35 | 3,2 | 6.000 | 140 |
| Sünger Şehir Kalkanı | 35 | 4,5 | 22.000 | 35 |
| Dijital Sarnıç Ağı | 30 | 3,8 | 55.000 | 18 |
| Haliç Zinciri 2.0 | 50 | 5,5 | 9.000 | 85 |
| YZ Erken Uyarı Ağı | 8 | 9,0 | — | 2 |
| Yamaç Islahı ve Heyelan İzleme | 22 (orta bant 12) | 3,6 | — | 40 |

FMO değerleri, uyum yatırımları için literatürdeki aralıklarla (erken uyarı ≈ 1:9–10, doğa temelli çözümler ≈ 1:3–6; GCA *Adapt Now* 2019, UNDRR) tutarlı temsili büyüklüklerdir. Su ve CO₂ etkileri de aynı doygunluk eğrisini izler.

**Maliyet endeksi** (aynı işin yerel maliyeti, İstanbul = 1): Antalya 0,6 · Karabük 0,35 · Ankara 0,55 · İzmir 0,6 · Trabzon 0,4 · Konya 0,4 · Hatay 0,4 · haritada tıklanan nokta 0,6. Düşük maliyetli şehirlerde aynı bütçe daha hızlı doygunluğa ulaşır.

Plandaki **Tahmini hesap özeti** ayrı bir hesaptır. Kartta görünen bütçe payı, kaydırıcıdaki fonun eyleme düşen dilimidir; şehrin fiziksel ihtiyacını fiyatlamaz. Tahmini tutar = kapsam × birim fiyat × maliyet endeksi. Kapsam, mikro bölge kaydındaki km², km, m³, ağaç sayısı veya şehir nüfusundan okunur. Kayıtta sayı yoksa geçirimsizlik, ekstrem yağış, ısı adası, su stresi ve kıyı maruziyeti, İstanbul'daki kayıtlı örneklere (Ayamama 40 km², Tarihi Yarımada 12 bin ağaç, Haliç yaklaşık 7 km) oranlanır. Birim fiyatlar `src/lib/costModel.ts` içindedir.

Her kartın altında **keşif dökümü** vardır. Bütçe payı iş kalemlerine bölünür ve her kalem miktar × birim fiyat olarak yazılır. Toplam, fon payına eşittir. Sünger şehirde miktarlar 22 M$/km² referansının altı işe ayrılmasından gelir. Diğer önlemlerde paylar ekip varsayımıdır. Bütçe kaydırıcısı değişince adetler de değişir.

**Canlı çıktılar:**

- **2053'e kadar önlenen hasar** ve **ROI** (`1$ = önlenen_hasar / bütçe $`)
- Yıllık tutulan / tasarruf edilen **su (m³)** ve azaltılan / emilen **CO₂ (t)**
- Yatırımla kazanılan **dayanıklılık puanı** (Net Sıfır skorundan dirençli skora fark)

---

## Nokta atışı mikro bölge hedefleme

Her hazır şehir için 4 mikro bölge tanımlıdır (ör. İstanbul: Haliç Kıyı Hattı, Ayamama Dere Havzası, Tarihi Yarımada Isı Adası, Ömerli–Elmalı Baraj Havzası; Karabük: Araç Çayı Havzası, Sanayi Isı Koridoru, Tarihi Çarşı Su Havzası, Bulak Karst Kaynakları). Her bölgede baskın risk, yerel şiddet katsayısı (1,0–1,35), alan, etkilenen nüfus ve bölgeye özgü mühendislik müdahalesi bulunur.

```
öncelik = 2053_kriz_riski(bölge riski) · şiddet / 1,35        # 0–100
Faz-1 payı = bütçe · %70 · (bölgenin ham önceliği / ilk 3'ün toplamı)
```

En yüksek öncelikli 3 bölge listelenir; bütçenin kalan %30'u şehir geneli sistemlere (erken uyarı, veri altyapısı) ayrılır. "Haritada göster" haritayı bölgeye yakınlaştırır. Elmas pinler yalnızca yakınlaştırma seviyesi 8 ve üzerindeyken görünür, böylece dünya görünümünde şehir kalkanlarının üstünü örtmez. Haritada tıklanan noktalarda, en yüksek kriz risklerine göre genel şablon bölgeler üretilir.

---

## 600 Yıllık Zaman İkizi (1453–2053)

Karşılaştırma alanının üstündeki eğri; **Sıcaklık**, **Ekstrem Yağış** ve **Dayanıklılık** sekmeleriyle şehrin 600 yıllık hikâyesini tek grafikte gösterir. Yatay eksen parçalıdır: 1453–1940 genişliğin %40'ını, 1940–2026 %35'ini, 2026–2053 %25'ini kaplar. Böylece veri yoğunluğu yüksek modern dönem okunaklı kalır.

| Dönem | Kaynak | Yöntem |
| --- | --- | --- |
| **1453–1940 · Tarihsel dönem** | Kuzey Yarımküre sıcaklık yeniden yapılandırmaları (PAGES 2k, Mann vd.) | Küçük Buz Çağı düğüm noktaları (ör. 1680 ≈ −0,6°C, 1815 Tambora ≈ −0,55°C) × şehrin bölgesel katsayısı (İstanbul 1,3) |
| **1940–2025 · Modern gözlem** | Open-Meteo Historical (**ERA5**) | Yıllık ortalama sıcaklık anomalisi ve Rx1day ekstrem yağış endeksi (1940–1970 = 100), 9 yıllık hareketli ortalama |
| **2026–2053 · Projeksiyon** | Senaryo parametreleri | Kırmızı kesikli **SSP5-8.5 · Önlemsiz** (ΔT +2,4°C, yağış ×1,25) ve yeşil **SurHattı Uyum Planı** (Net Sıfır ΔT +1,1°C, skor seçilen bütçeye göre) |

**Tarihsel dayanıklılık endeksi**, kayıtlı olaylara dayanan anlatı temelli bir modeldir:

```
endeks(y) = taban + Σ olay_etkisi(y)
  altyapı (vakıf su yolu, bent, şebeke):  +δ · min(1, Δt / 15)     # kalıcı
  afet (deprem, yangın, sel, don):        −δ · e^(−Δt / 12)        # zamanla toparlanır
  baskı (plansız kentleşme, rezervuar):   −δ · min(1, Δt / 20)     # kalıcı
```

1940 sonrasında endeks, 2026'daki canlı XAI skoruna doğrusal bir düzeltmeyle bağlanır; böylece tarihsel eğri ile bugünkü ölçüm kesintisiz birleşir. İstanbul için işaretli olaylar arasında 1509 Kıyamet-i Suğra, 1563 Kırkçeşme Su Yolu (Mimar Sinan), 1621'de Haliç ve Boğaz'ın donması, 1732 Taksim Maksemi ve Belgrad Ormanı bentleri, 1766 depremi, 1883 Terkos, 1955 sonrası plansız kentleşme, 2009 Ayamama seli ve 2021'de baraj doluluğunun %20'nin altına düşmesi yer alır.

---

## Proje Teklif Özeti

Sağ panelin altındaki **"Proje Teklif Özeti Oluştur"** düğmesi, kurumsal fizibilite raporu formatında bir özet açar:

1. Yönetici özeti (bugünkü skor, talep edilen fon, beklenen 2053 skoru, önlenen hasar)
2. Mevcut risk profili (7 alt risk, Open-Meteo canlı + PM2.5 veri seti + AFAD heyelan envanteri + AFAD deprem tehlike haritası)
3. 600 yıllık trend analizi (Küçük Buz Çağı dibi, 1453 ve 1940'tan bugüne ısınma, 2053 projeksiyonu)
4. Bütçe dağılımı (YZ ROI optimizasyonu)
5. Öncelikli mikro bölgeler (Faz-1)
6. Beklenen etki: 2053 skoru, ROI, su ve CO₂
7. Yeşil YZ metrikleri (bu oturumda tasarruf edilen enerji, su, CO₂)
8. SKH 11 / SKH 13 / Yeşil YZ uyumu ve varsayımlar

**Panoya kopyala** düz metin sürümünü kopyalar. **Yazdır / PDF** yalnızca rapor alanını açık renkli bir sayfa düzeniyle yazdırır (`@media print`). Escape tuşu pencereyi kapatır.


### PDF Rapor (`/rapor`)

**Savunma Planları** sekmesindeki **"PDF Rapor"** düğmesi, seçili şehir (ya da haritadan seçilen nokta), yıl, yol ve bütçe için A4 düzeninde, tema bağımsız (her zaman açık zemin) bir rapor sayfasını yeni sekmede açar ve yazdırma penceresini kendiliğinden getirir; hedef olarak **PDF olarak kaydet** seçilir. Ek bağımlılık yoktur (tarayıcının yazdırma motoru kullanılır; Türkçe karakterler ve vektör grafikler korunur).

1. Özet: seçili yıl skoru, 2026 / 2053 kriz / 2053 plan skorları, plan kazancı, önlenen hasar
2. Risk dökümü: 7 risk, ağırlık, skora katkı ve her riskin veri niteliği (ölçüm / geri tahmin / senaryo tahmini)
3. Projeksiyon (2026 → 2053), risk radarı ve ilin PM2.5 serisi
4. Savunma planı eylemleri, SKH uyumu ve öncelikli mikro bölgeler
5. Maliyet tahmini (düşük / beklenen / yüksek, işletme-bakım)
6. Yöntem, sınırlamalar ve skoru besleyen veri kaynakları

Adres parametreleri uygulamanınkilerle aynıdır: `/rapor?city=izmir&year=2053&path=resilient&budget=90` ya da `/rapor?pt=37.03,27.43&label=Bodrum`. `print=1` yazdırma penceresini açar, `demo=1` ağ çağrısı yapmaz. Rapor önce önbellek/çevrimdışı veriyle çizilir, ardından (en çok 6 sn) canlı Open-Meteo verisiyle yenilenir.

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

## SKH 11, SKH 13 ve Yeşil YZ uyumu

| Çerçeve | SurHattı'ndaki karşılığı |
| --- | --- |
| **SKH 11: Sürdürülebilir Şehirler ve Topluluklar** | 11.5 afet kayıplarının azaltılması (sünger şehir, erken uyarı) · 11.6 kentsel kaynak verimliliği (dijital sarnıç) · 11.7 yeşil alan erişimi (serin koridorlar) · 11.b entegre afet risk planlaması (kıyı kalkanı) |
| **SKH 13: İklim Eylemi** | 13.1 iklim tehlikelerine dirençlilik ve uyum kapasitesi · 13.2 iklim önlemlerinin şehir politikalarına entegrasyonu · 13.3 farkındalık ve erken uyarı |
| **Yeşil YZ · COP31 Antalya Yapay Zekâ Taahhüdü'nden esinlenildi (Green AI)** | Düşük su ve enerji ayak izli YZ: LLM yerine hafif hibrit motor, canlı tasarruf sayacı, uç cihazda çalışabilen erken uyarı modeli. Antalya da hazır şehirler arasında yer alır. |
| **2053 Net Sıfır** | Dirençli senaryonun ilk bileşeni Net Sıfır iklim yolunun katkısıdır. Uyum ve azaltım birlikte gösterilir. |

Plan kartındaki her eylem, ilgili SKH hedefi ve Yeşil YZ bağlantısıyla etiketlenir.

---

## Sınırlamalar ve yol haritası

- **Deprem:** Skor AFAD tehlike haritasının görselden sayısallaştırılmış yaklaşık okumasına dayanır; yerleşim ağırlığı bir nüfus vekilidir (gerçek nüfus ızgarası yoktur) ve bina stoğunu, zemini ve yapı kalitesini içermez. Katalogdaki en büyük deprem büyüklükleri AFAD ile doğrulanmadı (ML/Mw karışık, açık deniz ve sınır ötesi olaylar illere yazılmış olabilir).
- **Karbon:** Resmî il düzeyi envanter yoktur; yalnızca dört ilde kaynaklı karbon yoğunluğu gösterilir. Azaltım öncelikleri kural tabanlıdır.
- **Nüfus:** İl nüfusu yoğunluk × poligon alanıdır; resmî toplamdan yaklaşık %2 yüksektir.
- **Doğrulanmamış kaynaklar:** Kayıt defterinde bir kısım kaynak `check: true` işaretlidir; birincil metinle doğrulanmalıdır. Bağımlılık denetiminde (`npm audit`) `next` ve `postcss` için uyarı vardır.
- Formüller hackathon ölçeğinde sadeleştirilmiş, açıklanabilir sezgisel modellerdir. Resmî risk değerlendirmesi yerine geçmez.
- Canlı pencere 37 gündür, bu yüzden canlı sinyal mevsime duyarlıdır (ör. aralıkta ısı sinyali düşüktür). Bu bilinçli bir tercihtir; iklim normali ağırlığı %75'tir.
- Rüzgar riski il düzeyindedir; tıklanan nokta ilin değerini alır. Kıyı/deniz seviyesi riski skordan çıkarılmıştır (rakım yalnızca bilgi kutusunda gösterilir). Haliç Zinciri 2.0 eylemi ve kıyı mikro bölgesi planlardan kalktı; eski kıyı mikro bölgeleri sel riskine bağlandı.
- Bütçe modelindeki fayda-maliyet oranları, maliyet ölçekleri ve su/CO₂ katsayıları literatürle tutarlı temsili değerlerdir; gerçek bir fon başvurusunda proje bazlı fizibilite ile değiştirilmelidir.
- 1453–1940 sıcaklık eğrisi bölgesel değil, yarımküre ölçeğindeki yeniden yapılandırmanın ölçeklenmiş hâlidir. Tarihsel dayanıklılık endeksi ölçüm değil, olay kayıtlarına dayanan bir anlatı modelidir.
- İl koroplet skorları il merkezi koordinatından hesaplanır (ilin tamamını temsil etmez); ilçe koordinatları yaklaşık merkezlerdir. Yeni şehirlerin (Ankara, İzmir, Trabzon, Konya, Hatay) referans değerleri ve tarihçeleri de temsili hackathon ölçeğindedir.
- Open-Meteo ücretsiz katmanında arşiv istekleri kotayı hızlı tüketir; kısa sürede çok sayıda yeni şehir açılırsa HTTP 429 alınabilir ve eğri geçici olarak trend modeline düşer.

**Sonraki adımlar:** Open-Meteo Climate API (CMIP6) ile senaryo parametrelerinin bölgeselleştirilmesi · Copernicus kıyı çizgisi verisiyle gerçek kıyı mesafesi · belediye açık verileriyle mahalle ölçeği · mikro bölgelerin uydu tabanlı (Sentinel) otomatik tespiti.

---

**Veri ve atıflar:** [Open-Meteo](https://open-meteo.com) (CC BY 4.0) · Esri World Imagery / Light Gray / Dark Gray altlıkları · geoBoundaries (il ve ülke sınırları, CC BY 4.0) · Natural Earth · cihadturhan/tr-geojson · AWS / Mapzen arazi verisi · ERA5 (Copernicus / ECMWF) · WMO iklim normalleri · WRI Aqueduct · IPCC AR6 · PAGES 2k · GCA *Adapt Now*.


## Tarihsel olaylar (600 yıllık eğri)

Olaylar `src/data/provinceHistory.ts` içindedir; ekibin sağladığı *iklim_tarihsel_olaylar_birlesik.pdf* ve *sehir_bilgiler* dosyalarından derlenmiştir.

- **Kapsam:** Toplam 40 il için yerel olaylar (İstanbul, İzmir, Karabük, Konya, Trabzon ve PDF'teki 35 il); diğer illerde yalnızca küresel referanslar gösterilir ("yerel olay henüz eklenmedi" uyarısıyla). Yeni il eklemek için `PROVINCE_HISTORY`'ye kayıt yeterlidir.
- **Küresel referanslar (8):** ~1750 sanayileşme, 1850–1900 sanayi öncesi referans, 1940 ERA5, 1958 CO₂ (Mauna Loa), 1988 IPCC, 1992 BMİDÇS, 1997 Kyoto, 2015 Paris. Tüm illerde ve haritadan seçilen noktalarda görünür, numarasızdır.
- **Dil kuralları:** 1940 sonrası çizgi "gözlem" değil "ERA5 yeniden analizi"; 1453–1939 ölçüm değil tarihsel yeniden yapılandırma; 2053 senaryodur. Küçük Buzul Çağı için tek yıl veya sıcaklık değeri verilmez. Bölgesel olaylar (ör. 1591–1596 kuraklığı) yerel ölçüm gibi sunulmaz.
- **Kaynaklar:** Her olay en az bir kaynak taşır. Bağlantısı olmayanlar "bağlantı eklenecek" diye işaretlenir. Tüm liste `/kaynaklar` sayfasındadır; bilerek eklenmeyen kartlar (`EXCLUDED_EVENTS`) ve nedenleri de orada.
- **Endeks:** Olayların `kind`/`delta` değerleri anlatı tabanlı tarihsel dayanıklılık endeksi için ekip varsayımıdır, ölçüm değildir. 1453 öncesi olaylar grafikte sol kenarda gösterilir, endekse girmez.
