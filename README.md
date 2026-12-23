# AirSense – Sistemi për monitorimin e cilësisë së ajrit në Mitrovicë

AirSense është një sistem IoT i bazuar në arkitekturën e mikroshërbimeve, i projektuar për mbledhjen, përpunimin dhe monitorimin e matjeve të cilësisë së ajrit në Mitrovicë.

Sistemi përpunon matjet e PM2.5 dhe PM10, identifikon tejkalimet e pragjeve dhe mundëson paraqitjen e alarmeve përmes një API-je për dashboard.

## 1. Objektivat e sistemit

- Mbështetja e 1,000 sensorëve që dërgojnë matje çdo 5 sekonda.
- Përpunimi i rreth 200 mesazheve në sekondë pa humbje.
- Publikimi i alarmeve brenda 10 sekondash në p95.
- Ndarja e përgjegjësive ndërmjet mikroshërbimeve.
- Automatizimi i testimit dhe vendosjes së sistemit.
- Mbështetja e mekanizmave të rikuperimit pas dështimeve.
- Monitorimi i performancës dhe disponueshmërisë së mikroshërbimeve.
- Identifikimi dhe diagnostikimi i dështimeve përmes mekanizmave të observability.

Objektivat e performancës përfaqësojnë kërkesat e projektuara të sistemit dhe kërkojnë verifikim eksperimental për të konfirmuar përmbushjen e tyre.

## 2. Arkitektura e sistemit

AirSense përbëhet nga tri mikroshërbime:

| Shërbimi | Porta | Përgjegjësia |
|---|---:|---|
| ingest-service | 3001 | Pranimi dhe ruajtja e matjeve |
| alert-service | 3002 | Vlerësimi i pragjeve dhe krijimi i alarmeve |
| dashboard-service | 3003 | Ofrimi i të dhënave dhe alarmeve për dashboard |

Komunikimi ndërmjet shërbimeve realizohet përmes REST API dhe RabbitMQ, ndërsa PostgreSQL përdoret për ruajtjen e të dhënave.

### Rrjedha e komunikimit

Sensor → Ingest Service → RabbitMQ → Alert Service

Dashboard Service → REST API → Alert Service

### Observability

Monitorimi i mikroshërbimeve në ambientin lokal Docker Compose realizohet përmes Prometheus, Grafana, OpenTelemetry dhe Jaeger.

Rrjedha e metrikave:

Mikroshërbimet → Prometheus → Grafana

Rrjedha e gjurmëve:

Mikroshërbimet → OpenTelemetry → Jaeger

## 3. Teknologjitë e përdorura

| Teknologjia | Përdorimi |
|---|---|
| Node.js | Ekzekutimi i mikroshërbimeve |
| TypeScript | Zhvillimi i aplikacionit |
| REST API | Komunikimi sinkron |
| RabbitMQ | Komunikimi asinkron |
| PostgreSQL | Ruajtja e të dhënave |
| Docker | Kontejnerizimi i shërbimeve |
| Docker Compose | Orkestrimi lokal i kontejnerëve |
| Kubernetes | Menaxhimi i vendosjes së sistemit |
| kind | Cluster lokal Kubernetes |
| GitHub Actions | Automatizimi i CI/CD |
| GHCR | Publikimi dhe ruajtja e imazheve Docker |
| Git dhe GitHub | Menaxhimi i versioneve |
| Prometheus v2.54.1 | Mbledhja e metrikave dhe monitorimi i shërbimeve |
| Grafana v11.1.5 | Vizualizimi i metrikave përmes dashboard-it |
| prom-client v15.1.3 | Ekspozimi i metrikave të aplikacionit |
| OpenTelemetry | Instrumentimi dhe gjurmimi i kërkesave |
| Jaeger v1.76.0 | Mbledhja dhe vizualizimi i gjurmëve të shpërndara |

## 4. Fazat e zhvillimit

### F1 – Arkitektura

Në këtë fazë është projektuar arkitektura e sistemit dhe janë përcaktuar përgjegjësitë e mikroshërbimeve.

- Ndarja e sistemit në tri mikroshërbime.
- Përcaktimi i kërkesave funksionale dhe jofunksionale.
- Përcaktimi i objektivave të performancës dhe SLO-ve.
- Dokumentimi i arkitekturës përmes diagrameve C4.
- Dokumentimi i vendimeve arkitekturore.

Versioni: `f1`

### F2 – Komunikimi

Në këtë fazë janë implementuar mekanizmat e komunikimit sinkron dhe asinkron ndërmjet mikroshërbimeve.

- Komunikimi sinkron përmes REST API.
- Komunikimi asinkron përmes RabbitMQ.
- Integrimi i PostgreSQL.
- Implementimi i Transactional Outbox.
- Përdorimi i Publisher Confirms.
- Implementimi i idempotencës për shmangien e përpunimit të dyfishtë të ngjarjeve.
- Testimi i kontratave ndërmjet shërbimeve.

Versioni: `f2`

### F3 – Kontejnerizimi dhe Kubernetes

Në këtë fazë është realizuar kontejnerizimi dhe vendosja e sistemit në Kubernetes.

- Krijimi i Dockerfile për secilin mikroshërbim.
- Përdorimi i përdoruesit jo-root në kontejnerët e aplikacionit.
- Konfigurimi i Docker Compose dhe health checks.
- Krijimi i manifesteve Kubernetes.
- Konfigurimi i Deployment dhe Service.
- Implementimi i readiness dhe liveness probes.
- Përcaktimi i kërkesave dhe kufizimeve të resurseve.
- Përdorimi i ConfigMap dhe Secrets.
- Vendosja e sistemit në cluster lokal kind.
- Testimi i Rolling Update.

#### Rezultatet e Rolling Update

| Treguesi | Rezultati |
|---|---:|
| Kërkesa gjithsej | 329 |
| Përgjigje të suksesshme (2xx) | 326 |
| Gabime HTTP 5xx | 0 |
| Gabime të lidhjes | 3 |
| Përqindja e përgjigjeve të suksesshme | 99.09% |

Rezultatet dhe kufizimet e testimit janë dokumentuar në [Rolling Update](docs/rolling-update.md).

Versioni: `f3`

### F4 – CI/CD dhe Rollback

Në këtë fazë është automatizuar procesi i testimit, ndërtimit, publikimit dhe vendosjes së sistemit.

#### CI/CD Pipeline

Workflow-i ndodhet në:

`.github/workflows/ci-cd.yml`

Pipeline-i përbëhet nga tri job-e:

1. **Contract Tests**
   - Instalimi i varësive.
   - Kontrollimi i TypeScript.
   - Ekzekutimi i testeve të kontratave.

2. **Build and Push Images**
   - Ndërtimi i imazheve Docker.
   - Publikimi i tri imazheve në GHCR.
   - Versionimi i imazheve sipas commit SHA.

3. **Deploy to kind and Smoke Test**
   - Krijimi i cluster-it Kubernetes.
   - Vendosja e PostgreSQL dhe RabbitMQ.
   - Vendosja e mikroshërbimeve.
   - Verifikimi i gjendjes së Deployment-eve.
   - Ekzekutimi i smoke test-it.

#### Rezultatet e CI/CD

| Treguesi | Rezultati |
|---|---|
| Commit | `0e05d78` |
| Kohëzgjatja | 3 minuta dhe 46 sekonda |
| Job-e të suksesshme | 3/3 |
| Statusi | Success |

[Ekzekutimi i suksesshëm i CI/CD në GitHub Actions](https://github.com/Ajete4/AirSense/actions/runs/48073175951)

#### Smoke Test

Skripti `scripts/smoke.sh` verifikon funksionimin e rrugës së plotë të sistemit:

Ingest Service → RabbitMQ → Alert Service → Dashboard Service.

Testimi është realizuar me sukses në mjedisin lokal dhe në pipeline-in CI/CD.

#### Rollback

Mekanizmi i rollback-ut është testuar duke simuluar një konfigurim të gabuar të readiness probe në dashboard-service.

| Treguesi | Rezultati |
|---|---|
| Revision me konfigurim të gabuar | 11 |
| Revision funksional i rikthyer | 10 |
| Rollout i gabuar | Timeout pas 45 sekondave |
| Rollback | Me sukses |
| Readiness probe pas rikthimit | `/ready` |
| Deployment-et funksionale | 5/5 |

Dokumentimi i plotë: [Rollback](docs/rollback.md).

#### Mbrojtja e degës main

Është konfiguruar ruleset-i `Protect main branch` me status Active dhe me rregullat:

- Ndalimi i fshirjes së degës.
- Ndalimi i force push.
- Përdorimi i Pull Request para bashkimit të ndryshimeve.
- Kalimi i detyrueshëm i Contract Tests.
- Përditësimi i degës para bashkimit.

Numri i aprovimeve të detyrueshme është vendosur në 0, pasi projekti zhvillohet individualisht.

### F5 – Resilience & Observability

Në këtë fazë janë zhvilluar mekanizmat për përmirësimin e qëndrueshmërisë së sistemit, monitorimin e mikroshërbimeve dhe identifikimin e dështimeve.

#### Resilience

Mekanizmat e qëndrueshmërisë synojnë të kufizojnë ndikimin e dështimeve të përkohshme dhe të shmangin përhapjen e tyre ndërmjet mikroshërbimeve.

| Mekanizmi | Qëllimi |
|---|---|
| Timeout | Kufizimi i kohës së pritjes për një përgjigje |
| Retry | Riprovimi i operacioneve në rast të dështimeve të përkohshme |
| Backoff | Menaxhimi i intervaleve ndërmjet riprovimeve |
| Circuit Breaker | Kufizimi i kërkesave drejt një shërbimi që po dështon |

Mekanizmat e resilience dokumentohen dhe testohen në kuadër të komunikimit ndërmjet shërbimeve.

#### Observability

Observability e sistemit mbështetet në tri shtylla kryesore:

- **Logging:** përdorimi i Structured Logging për regjistrimin e ngjarjeve dhe diagnostikimin e problemeve.
- **Metrics:** mbledhja e metrikave përmes Prometheus dhe vizualizimi i tyre në Grafana.
- **Tracing:** gjurmimi i operacioneve të shpërndara përmes OpenTelemetry dhe Jaeger.

#### Structured Logging

Structured Logging mundëson regjistrimin e ngjarjeve të aplikacionit në një format të strukturuar, duke lehtësuar analizimin e sjelljes së mikroshërbimeve dhe identifikimin e gabimeve.

Implementimi i përbashkët ndodhet në:

`shared/src/logger.ts`

#### Metrics dhe Monitoring

Metrikat e aplikacionit ekspozohen përmes bibliotekës `prom-client` dhe mblidhen nga Prometheus.

Për monitorimin e kërkesave HTTP përdoret metodologjia RED:

| Metrika | Përshkrimi |
|---|---|
| Rate | Numri i kërkesave për njësi kohe |
| Errors | Përqindja e kërkesave me gabime |
| Duration | Kohëzgjatja e përpunimit të kërkesave |

Grafana përdoret për vizualizimin e metrikave përmes dashboard-it AirSense RED.

Gjithashtu, monitorohet disponueshmëria e mikroshërbimeve dhe gjendja e lidhjes së RabbitMQ consumer.

Skedarët kryesorë të konfigurimit:

- `shared/src/metrics.ts`
- `observability/prometheus/prometheus.yml`
- `observability/prometheus/alerts.yml`
- `observability/grafana/dashboards/airsense-red.json`

#### Distributed Tracing

Distributed Tracing përdoret për të gjurmuar operacionet që përfshijnë komponentë të ndryshëm të sistemit.

OpenTelemetry përdoret për instrumentimin e mikroshërbimeve, ndërsa Jaeger për mbledhjen dhe vizualizimin e gjurmëve.

Gjurmët eksportohen përmes protokollit OTLP/HTTP, duke përdorur rrjetin e brendshëm të Docker Compose.

Implementimi i përbashkët ndodhet në:

`shared/src/tracing.ts`

#### Alerting

Prometheus është konfiguruar me:

- Scrape interval: 5 sekonda.
- Evaluation interval: 5 sekonda.
- Rregulla për monitorimin e disponueshmërisë së mikroshërbimeve.

Rregulli `AirSenseServiceUnavailable` aktivizon një alarm me severity `critical` kur kushti i padisponueshmërisë mbetet aktiv për 30 sekonda.

Koha faktike e aktivizimit varet edhe nga intervalet e mbledhjes dhe vlerësimit të metrikave.

Alarmet monitorohen përmes Prometheus Alerts UI.

#### Chaos Experiment

Është realizuar një eksperiment i kontrolluar duke ndërprerë përkohësisht `dashboard-service` në ambientin lokal Docker Compose.

Qëllimi i eksperimentit ishte të verifikohej nëse sistemi mund ta identifikojë ndërprerjen e mikroshërbimit, të aktivizojë një alarm dhe të rikthehet në gjendje të shëndetshme pas rikthimit të shërbimit.

##### Rezultatet e eksperimentit

| Treguesi | Rezultati |
|---|---|
| Prometheus Targets para ndërprerjes | 3/3 UP |
| HTTP Error Rate para ndërprerjes | 0% |
| HTTP Duration p95 para ndërprerjes | 157.5 ms |
| RabbitMQ consumer connected para ndërprerjes | 1 |
| Kohëzgjatja e ndërprerjes | 45 sekonda |
| Rregulli i aktivizuar | AirSenseServiceUnavailable |
| Statusi i alarmit gjatë ndërprerjes | FIRING |
| Severity | critical |
| Health dhe Readiness pas rikthimit | HTTP 200 |
| Kontejnerë aktivë pas rikthimit | 8/8 |
| Targets DOWN pas rikthimit | 0 |
| Alarme aktive pas rikthimit | 0 |

Eksperimenti konfirmon se mekanizmat e observability identifikojnë ndërprerjen e dashboard-service dhe pasqyrojnë rikthimin e tij në gjendje të shëndetshme.

Dokumentimi i plotë: [Chaos Experiment](docs/chaos/dashboard-failure.md).

#### Kufizimet e verifikimit

- Eksperimenti nuk mat kohën e saktë të rikuperimit.
- HTTP Duration p95 nuk përfaqëson alarm latency p95.
- Objektivi prej 200 mesazhesh në sekondë pa humbje kërkon testim të dedikuar të ngarkesës.
- Objektivi i publikimit të alarmeve brenda 10 sekondash në p95 kërkon matje të dedikuara end-to-end.
- Dërgimi i njoftimeve përmes Alertmanager nuk është testuar.
- Konfigurimi i observability në këtë fazë është realizuar në ambientin lokal Docker Compose.

## 5. Struktura e projektit

    AirSense/
    ├── .github/
    │   └── workflows/
    │       └── ci-cd.yml
    ├── services/
    │   ├── ingest-service/
    │   ├── alert-service/
    │   └── dashboard-service/
    │       └── src/
    │           └── resilience.ts
    ├── shared/
    │   └── src/
    │       ├── backoff.ts
    │       ├── logger.ts
    │       ├── metrics.ts
    │       └── tracing.ts
    ├── contracts/
    ├── db/
    ├── k8s/
    ├── observability/
    │   ├── prometheus/
    │   │   ├── prometheus.yml
    │   │   └── alerts.yml
    │   └── grafana/
    │       ├── dashboards/
    │       │   └── airsense-red.json
    │       └── provisioning/
    │           ├── dashboards/
    │           │   └── dashboard.yml
    │           └── datasources/
    │               └── prometheus.yml
    ├── tests/
    │   ├── contract/
    │   ├── resilience/
    │   └── tracing/
    ├── scripts/
    │   ├── deploy-kind.sh
    │   └── smoke.sh
    ├── docs/
    │   ├── journal/
    │   ├── chaos/
    │   │   └── dashboard-failure.md
    │   ├── rolling-update.md
    │   └── rollback.md
    ├── kontrolli/
    ├── compose.yaml
    ├── package.json
    ├── package-lock.json
    └── README.md

Struktura paraqet direktoriumet dhe skedarët kryesorë të projektit.

## 6. Ekzekutimi lokal

### Përmes Node.js

```bash
npm install
npm run start:all
npm run smoke:health
```

Për funksionimin e plotë të mikroshërbimeve kërkohet që varësitë e nevojshme, përfshirë PostgreSQL dhe RabbitMQ, të jenë të disponueshme dhe të konfiguruara.

### Përmes Docker Compose

```bash
docker compose up --build --wait
```

Kontrollimi i kontejnerëve:

```bash
docker compose ps
```

### Shërbimet dhe komponentët e observability

Pas nisjes së sistemit përmes Docker Compose, shërbimet dhe komponentët janë të qasshëm në adresat:

| Komponenti | Adresa |
|---|---|
| Ingest Service | http://localhost:3001 |
| Alert Service | http://localhost:3002 |
| Dashboard Service | http://localhost:3003 |
| RabbitMQ Management | http://localhost:15672 |
| Prometheus | http://localhost:9090 |
| Prometheus Targets | http://localhost:9090/targets |
| Prometheus Alerts | http://localhost:9090/alerts |
| Grafana | http://localhost:3000 |
| Jaeger | http://localhost:16686 |

Grafana konfigurohet automatikisht me Prometheus si burim të të dhënave dhe me dashboard-in AirSense RED.

Qasja anonime në Grafana me rolin Viewer është konfiguruar për ambientin lokal të zhvillimit.

Gjurmët eksportohen nga mikroshërbimet drejt Jaeger përmes endpoint-it të brendshëm:

`http://jaeger:4318/v1/traces`

### Përmes Kubernetes

```bash
bash scripts/deploy-kind.sh
```

Kontrollimi i gjendjes së sistemit:

```bash
kubectl get nodes
kubectl get pods
kubectl get deployments
kubectl get services
```

Për ekzekutimin e skriptit të vendosjes kërkohen Docker, kind, kubectl dhe konfigurimi i nevojshëm i Secrets.

Vendosja e komponentëve të observability e dokumentuar në F5 i referohet ambientit Docker Compose.

## 7. Testimi

### Kontrollimi i TypeScript

```bash
npm run typecheck
```

### Testet e kontratave

```bash
npm run test:contract
```

### Testet e mekanizmave të qëndrueshmërisë

```bash
npm run test:resilience
```

### Testet e Distributed Tracing

```bash
npm run test:tracing
```

### Health Test

```bash
npm run smoke:health
```

### Smoke Test

Smoke test ekzekutohet pasi sistemi të jetë funksional dhe portat 3001 dhe 3003 të jenë të qasshme:

```bash
bash scripts/smoke.sh
```

Për smoke test kërkohen curl dhe jq.

### Chaos Experiment

Për riprodhimin e eksperimentit të ndërprerjes së dashboard-service, ndiq udhëzimet në:

[Chaos Experiment – Dashboard Service Failure](docs/chaos/dashboard-failure.md)

Eksperimenti duhet të realizohet në ambientin lokal të testimit.

## 8. Dokumentimi

Dokumentimi teknik dhe arkitekturor gjendet në direktoriumin `docs/`.

- [Dokumentimi i projektit](docs/)
- [Rolling Update – F3](docs/rolling-update.md)
- [Rollback – F4](docs/rollback.md)
- [Chaos Experiment – F5](docs/chaos/dashboard-failure.md)
- [Ditarët e inxhinierit](docs/journal/)
- [Kontratat OpenAPI](contracts/)
- [Konfigurimet e Observability](observability/)
- [GitHub Actions](https://github.com/Ajete4/AirSense/actions)

## 9. Informacion akademik

- **Universiteti:** Universiteti i Mitrovicës "Isa Boletini"
- **Programi:** Master – Cloud and Edge Computing
- **Lënda:** Inxhinieri Softuerike për Sisteme në Shkallë Cloud (104CEC)
- **Studentja:** Ajete Ibishi
- **Viti akademik:** 2026/2027
- **Projekti:** AirSense
