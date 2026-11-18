# ADR 0001: Përpunimi i matjeve me event-driven flow

- **Statusi:** pranuar
- **Data:** 2026-11-17

## Konteksti

AirSense pranon rreth 200 mesazhe/s dhe duhet të shfaqë alarm brenda 10 sekondash në p95. Nëse `ingest-service` pret përgjigje synchronous nga `alert-service` dhe `dashboard-service`, një vonesë ose dështim i tyre e bllokon pranimin e matjes.

## Alternativat

1. **HTTP synchronous ingest → alert → dashboard.** Është e lehtë për t'u ndjekur, por coupling-u i fortë dhe dështimi i një downstream service rrezikojnë ingest-in.
2. **Një monolith me një database.** Është më pak kompleks në fillim, por nuk ndan përgjegjësitë dhe e bën të vështirë shkallëzimin e pjesës kritike të ingest-it.

## Vendimi

`ingest-service` ruan matjen raw dhe publikon `measurement.received` në message broker. `alert-service` dhe `dashboard-service` e konsumojnë në mënyrë asynchronous. Alarmi i krijuar publikohet si `alert.created`.

## Pasojat

- Sensorit i kthehet përgjigje pa pritur alarm ose agregat.
- Shërbimet downstream mund të rikuperohen dhe të ripërpunojnë evente.
- Duhet broker, monitoring i lag-ut dhe deduplikim sepse eventet mund të dorëzohen më shumë se një herë.
- Vendimi rishikohet nëse ngarkesa e vërtetë është shumë nën 200 mesazhe/s dhe kostoja operative e broker-it del më e madhe se përfitimi.
