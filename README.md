# AirSense · Cilësia e ajrit në Mitrovicë

AirSense është sistem IoT që mbledh matje të PM2.5 dhe PM10 nga sensorë në Mitrovicë. Qytetarët i shohin matjet, agregatet dhe alarmet në një dashboard me hartë.

## Sfida kryesore

Sistemi duhet të pranojë matje nga **1,000 sensorë çdo 5 sekonda** (rreth **200 mesazhe/s**), pa humbje, dhe të publikojë alarm për tejkalim të pragut brenda **10 sekondash në p95**.

## Arkitektura e F1

Projekti ndahet në tri shërbime me pronësi të ndarë të të dhënave:

- `ingest-service` pranon dhe ruan matjet raw;
- `alert-service` vlerëson pragjet dhe krijon alarmet;
- `dashboard-service` përgatit agregatet dhe API-në për hartë/dashboard.

Detajet, diagramet C4, SLO-të dhe vendimet arkitekturore janë te [`docs/`](docs/).

## Nisja lokale

Pasi të instalohen varësitë, nise projektin me maksimumi këto tri komanda:

```bash
npm install
npm run start:all
npm run smoke:health
```

Secili shërbim përgjigjet me `200 OK` në endpoint-in e tij `/health`.
