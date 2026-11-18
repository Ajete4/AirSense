# Skenari i videos · F1 · AirSense

**Kohëzgjatja e synuar:** 4 minuta.  
**Regjistrimi:** vetëm ekran + zëri i Ajete Ibishi; kamera nuk kërkohet.

## Para se të shtypësh Record

1. Hape folderin `AirSense` në VS Code.
2. Mbyll njoftimet dhe tab-et personale.
3. Rrite madhësinë e shkronjave në VS Code me `Ctrl` + `+` dy herë.
4. Hape `docs/architecture.md` dhe shtyp `Ctrl + Shift + V` për Markdown Preview.
5. Hape një terminal të parë në VS Code dhe një terminal të dytë, por mos shkruaj ende komandat.
6. Hap Clipchamp: `Record & create` → `Screen`, lejo mikrofonin dhe zgjidh ekranin e VS Code.

---

## Ekrani 1 · README.md · 0:00–0:30

**Hape:** `README.md`.

**Lexoje / thuaje:**

> Përshëndetje. Unë jam Ajete Ibishi dhe ky është projekti im AirSense për fazën F1, Arkitektura, në lëndën Inxhinieri Softuerike për Sisteme në Shkallë Cloud. AirSense është një sistem IoT që monitoron cilësinë e ajrit në Mitrovicë duke përdorur sensorë për PM2.5 dhe PM10. Sfida kryesore është se 1,000 sensorë dërgojnë matje çdo 5 sekonda, që janë afërsisht 200 mesazhe në sekondë. Sistemi duhet t'i pranojë këto matje pa humbje dhe të shfaqë alarm kur tejkalohet pragu i ndotjes.

**Mos lexo çdo rresht të README-së.** Lëviz pak te seksioni “Sfida kryesore”.

---

## Ekrani 2 · C4 Level 1 · 0:30–1:00

**Hape:** `docs/architecture.md` në Markdown Preview. Ndalu te **C4 · Niveli 1: System Context**.

**Lexoje / thuaje:**

> Ky është diagrami C4 Level 1. Ai tregon kufirin e sistemit dhe aktorët e jashtëm. Në njërën anë kemi sensorët PM2.5/PM10 dhe edge gateway-t që dërgojnë matje. Në anën tjetër kemi qytetarët dhe zyrtarët e qytetit që shohin hartën dhe alarmet. AirSense është sistemi në mes: pranon të dhënat nga sensorët dhe i paraqet ato si informacion të kuptueshëm për përdoruesit.

---

## Ekrani 3 · C4 Level 2 · 1:00–1:55

**Lëviz te:** **C4 · Niveli 2: Container Diagram** dhe tabela “Shërbimet dhe pronësia e të dhënave”.

**Lexoje / thuaje:**

> Në C4 Level 2 e hapim AirSense nga brenda. E kam ndarë në tri mikroshërbime. I pari është ingest-service. Ai pranon matjen me POST /measurements, e validon dhe ruan raw measurements për 7 ditë. I dyti është alert-service. Ai merr ngjarjen measurement.received, kontrollon pragjet e PM2.5 dhe PM10, pastaj krijon alarm kur pragu tejkalohet. I treti është dashboard-service. Ai përgatit agregatet një-minutëshe për 90 ditë dhe ekspozon API për hartën dhe alarmet.

> Vendimi kryesor është që çdo shërbim zotëron të dhënat e veta. Asnjë shërbim nuk lexon direkt database-in e tjetrit. Shërbimet komunikojnë me API ose me ngjarje në message broker. Kjo e mbron ingest-service, sepse ai nuk pret që alert-service ose dashboard-service të përfundojnë punën.

---

## Ekrani 4 · SLO · 1:55–2:30

**Hape:** `docs/slo.md`, pastaj shtyp `Ctrl + Shift + V`. Ndalu te **SLO 1** dhe **SLO 2**.

**Lexoje / thuaje:**

> Kam përcaktuar dy SLO. SLO-ja e parë është koha e alarmit: për 95 për qind të matjeve që kalojnë pragun, alarmi duhet të jetë i dukshëm në dashboard brenda 10 sekondash. Kjo matet nga koha kur ingest-service e pranon matjen deri te koha kur dashboard-service e shfaq alarmin.

> SLO-ja e dytë lidhet me pranimin e matjeve. Në ngarkesën reale prej 200 mesazhe në sekondë, 99.9 për qind e kërkesave valide POST /measurements duhet të marrin përgjigje 2xx me p95 maksimumi 500 milisekonda. Në fazat e ardhshme këtë do ta mas me load test.

---

## Ekrani 5 · ADR i ndryshuar · 2:30–3:05

**Hape:** `docs/adr/0001-event-driven-measurement-flow.md` në Markdown Preview.

**Lexoje / thuaje:**

> ADR-ja kryesore është vendimi për event-driven flow. Alternativa e refuzuar ishte që ingest-service ta thërrasë alert-service me HTTP dhe të presë përgjigje. Kjo do të ishte e rrezikshme: nëse alert-service bie ose ngadalësohet, ingest mund të bllokohet dhe sensorët mund të humbin matje.

> Gjatë punës e korrigjova edhe idenë fillestare për dashboard-in. Në vend që dashboard-service të lexojë direkt database-in e alert-service, alert-service publikon ngjarjen alert.created dhe dashboard-service e konsumon atë. Kjo ruan pronësinë e të dhënave dhe shmang coupling mes shërbimeve.

---

## Ekrani 6 · Tri health checks · 3:05–3:45

**Hape terminalin e parë dhe shkruaj:**

```powershell
npm run start:all
```

**Prit derisa të shfaqen tri rreshtat `listening on`. Pastaj thuaj:**

> Tani po i nis tri shërbimet. Këtu shihet që ingest-service përdor portin 3001, alert-service portin 3002 dhe dashboard-service portin 3003.

**Hape terminalin e dytë dhe shkruaj:**

```powershell
npm run smoke:health
```

**Lexoje / thuaje pasi të dalin tri rezultatet:**

> Smoke test-i konfirmon që të tri shërbimet përgjigjen me status 200 në endpoint-in e tyre /health. Kjo është prova funksionale e skeleteve të kërkuara në F1.

---

## Ekrani 7 · Përfundimi · 3:45–4:10

**Hape:** `docs/journal/f1.md` në Markdown Preview ose kthehu te `README.md`.

**Lexoje / thuaje:**

> Në F1 përfundova arkitekturën e AirSense: kufijtë e tri shërbimeve, pronësinë e të dhënave, kontratat OpenAPI, SLO-të, ADR-të, rreziqet dhe skeleton services. Hapi teknik i ardhshëm është implementimi i komunikimit me broker, rrjedha asinkrone, transactional outbox dhe idempotenca. Faleminderit.

## Pas regjistrimit

1. Shiko videon dhe kontrollo që zëri dëgjohet qartë.
2. Preje vetëm fillimin ose fundin e panevojshëm në Clipchamp.
3. Eksportoje si MP4, 720p ose 1080p.
4. Ngarkoje në YouTube si **Unlisted** ose në Google Drive me **Anyone with the link → Viewer**.
5. Hape linkun në dritare private/incognito për të provuar që funksionon pa login.
