# Eksperimenti Chaos – Ndërprerja e RabbitMQ

**Data:** 23.12.2026

## Hipoteza

Ndërprerja e RabbitMQ do të shkaktojë humbjen e lidhjes së konsumatorit, kthimin e HTTP 503 nga endpoint-i `/ready` dhe aktivizimin e alarmit në Prometheus. Pas rikthimit të broker-it, konsumatori pritet të rilidhet automatikisht.

## Rezultatet

| Treguesi | Para | Gjatë | Pas |
|---|---|---|---|
| RabbitMQ | Aktiv | Ndalur | Aktiv |
| Readiness | HTTP 200 | HTTP 503 | HTTP 200 |
| Konsumatori | Connected | Disconnected | Connected |
| Alarmi RabbitMQ | Inactive | Firing | Inactive |

## Koha e rikuperimit

- Në 45.48 s: HTTP 503.
- Në 46.54 s: HTTP 200.
- Koha e matur e rikuperimit: 46.54 s.
- Koha totale deri në ndalimin e kronometrit: 46.85 s.
- Restart manual i alert-service: nuk u nevojit.
- Alarme aktive pas stabilizimit: 0 nga 4.

Matja përfshin nisjen e RabbitMQ dhe rilidhjen e konsumatorit.

## Përfundimi

Hipoteza u konfirmua. Sistemi identifikoi ndërprerjen, aktivizoi alarmin dhe u rikuperua automatikisht. Alarmi i përkohshëm për HTTP Error Rate gjithashtu u çaktivizua pas stabilizimit.

Kohëzgjatja e saktë e ndërprerjes së broker-it nuk u mat. Ky eksperiment nuk verifikon humbjen e mesazheve apo throughput-in gjatë ndërprerjes.