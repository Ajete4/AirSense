# Arkitektura e AirSense

## Domeni

AirSense mbledh matje PM2.5/PM10 nga 1,000 sensorë në Mitrovicë. Sensorët dërgojnë një matje çdo 5 sekonda, pra sistemi duhet të përballojë rreth 200 mesazhe/s. Gateway-t në edge mund të bëjnë buffering dhe para-agregim kur lidhja është e paqëndrueshme; matja individuale ruhet ende nga rrjedha e ingest-it kur dërgohet.

## Statusi i implementimit

Ky dokument përmban si kufijtë e synuar të arkitekturës, ashtu edhe gjendjen e implementuar deri në F4. Kjo ndarje shmang paraqitjen e funksionaliteteve të planifikuara si të përfunduara.

**E implementuar tani:** `ingest-service` ruan matjen raw dhe ngjarjen `measurement.received` në Outbox; `alert-service` e konsumon ngjarjen dhe ruan alarmet në databazën e vet; `dashboard-service` merr alarmet përmes thirrjes sinkrone `GET /alerts` te `alert-service`, me timeout 1 sekondë. Endpoint-i `GET /map` është ende skelet dhe kthen listë bosh.

**E planifikuar:** `dashboard-service` do të konsumojë `measurement.received` dhe `alert.created`, do të ruajë agregate një-minutëshe në databazën e vet dhe do të zbatojë retention 90-ditor. Retention 7-ditor për matjet raw dhe publikimi i `alert.created` gjithashtu mbeten punë e ardhshme.

## C4 · Niveli 1: System Context

```mermaid
flowchart LR
    resident["Qytetari / zyrtari i qytetit"]
    sensor["Sensor PM2.5/PM10 + Edge Gateway"]
    system["AirSense\nSistem për monitorimin e cilësisë së ajrit"]
    resident -->|"Shikon hartën, agregatet dhe alarmet"| system
    sensor -->|"Dërgon matje çdo 5 sekonda"| system
```

AirSense u jep qytetarëve dhe zyrtarëve pamje të përditësuar të cilësisë së ajrit. Sensorët ose gateway-t dërgojnë matje me `sensorId`, `timestamp`, `pm25`, `pm10` dhe një `eventId` unik.

## C4 · Niveli 2: Container Diagram · dizajni i synuar

```mermaid
flowchart LR
    sensor["Sensor / Edge Gateway"]
    user["Qytetar ose zyrtar"]

    subgraph AirSense
      ingest["ingest-service\nHTTP API\nPranon dhe validon matje"]
      rawdb[("Raw measurements DB\nPronari: ingest-service\nretention 7 ditë")]
      broker[("Message broker\nmeasurement.received")]
      alerts["alert-service\nEvent consumer + HTTP API\nVlerëson pragjet"]
      alertdb[("Alerts DB\nPronari: alert-service")]
      dashboard["dashboard-service\nHTTP API\nPërgatit pamjen e hartës"]
      dashboarddb[("Dashboard DB\nPronari: dashboard-service\nagregate 1-min, 90 ditë")]
    end

    sensor -->|"POST /measurements"| ingest
    ingest -->|"raw measurement"| rawdb
    ingest -->|"publikon measurement.received"| broker
    broker -->|"konsumon"| alerts
    broker -->|"konsumon"| dashboard
    alerts -->|"alarme dhe eventId"| alertdb
    alerts -->|"publikon alert.created"| broker
    dashboard -->|"agregate"| dashboarddb
    dashboard -->|"konsumon alert.created"| broker
    user -->|"GET /map, /alerts"| dashboard
```

## Shërbimet dhe pronësia e të dhënave

### Gjendja e implementuar

| Shërbimi | Zotëron tani | Ekspozon tani | Konsumon tani |
|---|---|---|---|
| `ingest-service` | Matjet raw, Outbox dhe metadata e pranimit | `POST /measurements`, `POST /outbox/{eventId}/replay`, `GET /health`, `GET /ready`, `measurement.received` | — |
| `alert-service` | Alarmet dhe `eventId`-të e përpunuara | `GET /alerts`, `GET /health`, `GET /ready` | `measurement.received` |
| `dashboard-service` | Nuk ruan ende të dhëna | `GET /map`, `GET /alerts`, `GET /health`, `GET /ready` | `GET /alerts` nga `alert-service` përmes HTTP |

### Pronësia e synuar

| Shërbimi | Zotëron | Ekspozon | Konsumon |
|---|---|---|---|
| `ingest-service` | Matjet raw dhe metadata e pranimit; retention 7 ditë | `POST /measurements`, `GET /health`, ngjarjen `measurement.received` | Asgjë në F1 |
| `alert-service` | Pragjet e ndotjes, alarmet dhe `eventId`-të e përpunuara | `GET /alerts`, `GET /health`, ngjarjen `alert.created` | `measurement.received` |
| `dashboard-service` | Agregatet për sensor/zonë në interval 1-minutësh, retention 90 ditë | `GET /map`, `GET /alerts`, `GET /health` | `measurement.received`, `alert.created` |

Rregull: asnjë shërbim nuk e lexon databazën e tjetrit. Në implementimin aktual `dashboard-service` përdor vetëm API-në e `alert-service`; në dizajnin e synuar ai do të marrë ngjarje, jo query në databazën e një shërbimi tjetër.

## Ngjarjet sipas shërbimit · dizajni i synuar

### ingest-service

1. Gateway u regjistrua.
2. Matja u pranua.
3. Matja u refuzua për payload të pavlefshëm.
4. Matja raw u ruajt.
5. `measurement.received` u publikua.

### alert-service

6. Pragu PM2.5 ose PM10 u tejkalua.
7. Alarmi u krijua.
8. E njëjta ngjarje u pranua për herë të dytë dhe u injorua nga deduplikimi.
9. `alert.created` u publikua.

### dashboard-service

10. Agregati 1-minutësh u përditësua.
11. Alarmi u shfaq në hartë.
12. Agregati i vjetruar u fshi pas 90 ditësh.

## Rrjedha kritike e alarmit · gjendja e implementuar

1. Sensor/gateway dërgon `POST /measurements` te `ingest-service`.
2. Ingest e validon, e ruan matjen raw dhe publikon `measurement.received` me `eventId`.
3. `alert-service` e konsumon ngjarjen, kontrollon pragun dhe ruan alarmin vetëm një herë për `eventId`.
4. Nëse pragu është tejkaluar, `alert-service` ruan alarmin.
5. `dashboard-service` e merr alarmin me `GET /alerts` nga `alert-service` dhe e kthen për klientin.

Hapat 2–3 janë asynchronous. Kjo shmang pritjen e sensorit për vlerësimin e alarmit, por kërkon monitoring të vonesës së ngjarjeve për të mbajtur SLO-në prej 10 sekondash.

Në dizajnin e synuar, pas krijimit të alarmit `alert-service` do të publikojë `alert.created`, ndërsa `dashboard-service` do ta konsumojë dhe do ta shfaqë nga datastore-i i vet.
