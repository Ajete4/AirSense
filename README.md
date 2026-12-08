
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

Objektivat e performancës përfaqësojnë kërkesat e projektuara të sistemit.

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

## 5. Struktura e projektit

    AirSense/
    ├── .github/
    │   └── workflows/
    │       └── ci-cd.yml
    ├── services/
    │   ├── ingest-service/
    │   ├── alert-service/
    │   └── dashboard-service/
    ├── k8s/
    ├── scripts/
    │   ├── deploy-kind.sh
    │   └── smoke.sh
    ├── docs/
    │   ├── journal/
    │   ├── rolling-update.md
    │   └── rollback.md
    ├── kontrolli/
    ├── compose.yaml
    ├── package.json
    └── README.md

## 6. Ekzekutimi lokal

### Përmes Node.js

```bash
npm install
npm run start:all
npm run smoke:health
```

### Përmes Docker Compose

```bash
docker compose up --build --wait
```

Kontrollimi i kontejnerëve:

```bash
docker compose ps
```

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

## 7. Testimi

Kontrollimi i TypeScript:

```bash
npm run typecheck
```

Testet e kontratave:

```bash
npm run test:contract
```

Smoke test, pasi sistemi të jetë funksional dhe portat 3001 dhe 3003 të jenë të qasshme:

```bash
bash scripts/smoke.sh
```

Për smoke test kërkohen curl dhe jq.

## 8. Dokumentimi

Dokumentimi teknik dhe arkitekturor gjendet në direktoriumin `docs/`.

- [Dokumentimi i projektit](docs/)
- [Rolling Update – F3](docs/rolling-update.md)
- [Rollback – F4](docs/rollback.md)
- [Ditarët e inxhinierit](docs/journal/)
- [GitHub Actions](https://github.com/Ajete4/AirSense/actions)

## 9. Informacion akademik

- **Universiteti:** Universiteti i Mitrovicës "Isa Boletini"
- **Programi:** Master – Cloud and Edge Computing
- **Lënda:** Inxhinieri Softuerike për Sisteme në Shkallë Cloud (104CEC)
- **Studentja:** Ajete Ibishi
- **Viti akademik:** 2026/2027
- **Projekti:** AirSense
