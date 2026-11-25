
# Komunikimi · F2 · AirSense

## Vendimi

AirSense përdor RabbitMQ si broker për komunikimin asinkron ndërmjet mikroshërbimeve.

`ingest-service` pranon matjet dhe i ruan ato në PostgreSQL, së bashku me një ngjarje përkatëse në tabelën `outbox`, brenda të njëjtit transaksion. Një dispatcher i veçantë lexon ngjarjet e papublikuara dhe i dërgon në RabbitMQ.

`alert-service` konsumon ngjarjen `measurement.received`, e regjistron `eventId` në tabelën `processed_events` dhe krijon alarm nëse matja i tejkalon pragjet e përcaktuara.

RabbitMQ përdor durable exchange, durable queue dhe persistent messages. Publikimi verifikohet përmes publisher confirms, ndërsa konsumatori konfirmon mesazhin pas përfundimit të transaksionit në databazë.

Për komunikimin sinkron, `dashboard-service` thërret `GET /alerts` te `alert-service` përmes HTTP, me timeout prej një sekonde. Nëse shërbimi nuk përgjigjet në kohë, dashboard-i kthen përgjigje `503`.

## Sequence diagram

```mermaid
sequenceDiagram
    participant G as Edge Gateway
    participant I as ingest-service
    participant DB as Ingest DB + Outbox
    participant P as Outbox Dispatcher
    participant R as RabbitMQ
    participant A as alert-service
    participant AD as Alert DB
    participant D as dashboard-service

    G->>I: POST /measurements
    I->>DB: INSERT measurement + outbox
    Note over I,DB: Same database transaction
    I-->>G: 202 Accepted

    P->>DB: Read unpublished events
    P->>R: Publish measurement.received
    R-->>P: Publisher confirm
    P->>DB: Mark event as published

    R->>A: Deliver message
    A->>AD: INSERT processed_event + alert
    Note over A,AD: Same database transaction
    A-->>R: ACK

    D->>A: GET /alerts (HTTP, timeout 1s)
    A-->>D: Alerts JSON
```

## Tabela e ngjarjeve

| Ngjarja | Prodhuesi | Konsumuesi | Fushat / skema | Garancia |
|---|---|---|---|---|
| `measurement.received` | ingest-service | alert-service | `eventId`, `sensorId`, `timestamp`, `pm25`, `pm10` | Durable, at-least-once delivery; deduplikim me `eventId` |
| `alert.created` | alert-service | dashboard-service | `alertId`, `eventId`, `sensorId`, `pollutant`, `value`, `createdAt` | E paraparë në dizajn; jo pjesë e rrjedhës së implementuar në F2 |

## Outbox dhe idempotenca

Kur `ingest-service` pranon një matje, ai ruan matjen në tabelën `raw_measurements` dhe ngjarjen përkatëse në tabelën `outbox`, brenda të njëjtit transaksion PostgreSQL.

Outbox dispatcher kontrollon periodikisht ngjarjet e papublikuara. Ai i publikon në RabbitMQ dhe pret publisher confirm. Pas konfirmimit, ngjarja shënohet si e publikuar në databazë.

Në rast të ndërprerjes së RabbitMQ, dispatcher-i vazhdon të provojë dërgimin. Ngjarjet mbeten në Outbox derisa publikimi të konfirmohet.

Për të parandaluar përpunimin e dyfishtë, `alert-service` përdor tabelën `processed_events`. Identifikuesi `eventId` regjistrohet në të njëjtin transaksion me krijimin e alarmit. Kufizimi unik mbi identifikuesin parandalon regjistrimin e përsëritur të së njëjtës ngjarje.

Nëse mesazhi ridërgohet, konsumatori kontrollon nëse `eventId` është përpunuar më parë dhe shmang krijimin e një alarmi të dytë.

Mesazhi konfirmohet me ACK pas përfundimit të përpunimit dhe transaksionit në databazë.

## Rikuperimi dhe rilidhja

`alert-service` përmban mekanizëm për rilidhje automatike me RabbitMQ. Në rast të humbjes së lidhjes, shërbimi provon përsëri pas një intervali prej pesë sekondash.

Kjo mundëson rikthimin automatik të konsumatorit pas rinisjes ose ndërprerjes së broker-it.

## Contract test

`tests/contract/alert-service.contract.test.ts` verifikon që kontrata OpenAPI e `alert-service` përmban `GET /alerts` dhe që schema `Alert` kërkon fushat e përcaktuara.

Testi ekzekutohet me:

```bash
npm run test:contract
```

## Demonstrimi i F2

1. Niset infrastruktura me `docker compose up -d --build`.
2. Dërgohet një matje përmes `POST /measurements`.
3. Verifikohet krijimi i alarmit përmes `GET /alerts`.
4. Ridërgohet i njëjti `eventId` për të verifikuar deduplikimin në `ingest-service`.
5. Kontrollohen tabelat `outbox` dhe `processed_events` në PostgreSQL.
6. Ndërpritet përkohësisht RabbitMQ dhe dërgohet një matje e re.
7. Rikthehet RabbitMQ dhe verifikohet rilidhja automatike e konsumatorit.
8. Kontrollohet që ngjarja e ruajtur gjatë ndërprerjes është publikuar dhe përpunuar pas rikthimit të broker-it.
