# SLO-të · AirSense

## Parimi i matjes

SLO-të maten mbi një dritare rolling prej 30 ditësh. Numrat në këtë dokument janë objektiva të arkitekturës; rezultatet reale do të regjistrohen në `docs/journal/f1.md` pasi të ekzekutohen testet.

## SLO 1 · Koha e alarmit

**Objektivi:** për të paktën **95%** të matjeve që tejkalojnë pragun, koha prej pranimit te `ingest-service` deri te momenti kur alarmi është i lexueshëm nga `dashboard-service` është **≤ 10 sekonda**.

**Pse:** ky është premtimi kryesor i problemit. Matja e shpejtë pa alarm të shpejtë nuk i ndihmon qytetarët.

**Si matet:** `ingest-service` vendos `acceptedAt`; `alert-service` vendos `alertCreatedAt`; `dashboard-service` regjistron `visibleAt`. Një job llogarit `visibleAt - acceptedAt` dhe publikon histogramin/p95. Në F1 do të përdoret test i kontrolluar me timestamp-e dhe më vonë Prometheus histogram.

## SLO 2 · Pranimi i matjeve

**Objektivi:** gjatë ngarkesës së synuar prej **200 mesazhe/s**, të paktën **99.9%** e kërkesave valide `POST /measurements` përgjigjen me **2xx brenda 500 ms në p95**, pa humbur asnjë matje të pranuar.

**Pse:** 1,000 sensorë dërgojnë një mesazh çdo 5 sekonda. Pranimi duhet të mbetet stabil edhe kur përpunimi i alarmit ose dashboard-i është i ngarkuar.

**Si matet:** ngarkesa dërgohet me k6 për 60 sekonda me 200 mesazhe/s dhe `eventId` unik. Krahasohen: numri i përgjigjeve 2xx, numri i matjeve të ruajtura dhe numri i eventeve të publikuara. p95 merret nga metrika HTTP e ingest-it.

## SLI dhe alarmim operacional

| SLO | SLI | Sinjal paralajmërues |
|---|---|---|
| Koha e alarmit | p95 e `visibleAt - acceptedAt` | p95 > 8 s për 5 minuta |
| Pranimi i matjeve | 2xx rate, p95 latency dhe numri i eventeve të ruajtura | 2xx < 99.9%, p95 > 400 ms ose mospërputhje në numërim |
