# Chaos Experiment · Dështimi i dashboard-service

## 1. Qëllimi dhe hipoteza

Qëllimi ishte të verifikohej nëse observability e AirSense zbulon ndërprerjen e `dashboard-service` dhe nëse sistemi kthehet në gjendje të shëndetshme pas rikthimit të shërbimit.

**Hipoteza:** kur `dashboard-service` ndalet për të paktën 30 sekonda, Prometheus e vendos target-in në gjendje `DOWN` dhe rregulli `AirSenseServiceUnavailable` kalon në `FIRING` me severity `critical`.

## 2. Ambienti dhe metodologjia

Eksperimenti u krye në ambientin lokal Docker Compose të AirSense, me Prometheus, Grafana, RabbitMQ dhe tri mikroshërbimet. Prometheus përdor scrape dhe evaluation interval prej 5 sekondash; rregulli i disponueshmërisë ka `for: 30s`.

U vëzhguan Prometheus Targets, panelet RED dhe Alerts para ndërprerjes, gjatë ndalimit të dashboard-it dhe pas rikthimit të tij. RabbitMQ consumer u kontrollua si metrikë e pavarur e `alert-service`.

## 3. Komandat për riprodhim

```bash
docker compose stop dashboard-service
# prit të paktën 30 sekonda dhe kontrollo Prometheus Alerts
docker compose start dashboard-service

curl -i http://localhost:3003/health
curl -i http://localhost:3003/ready
docker compose ps
```

Prometheus hapet në `http://localhost:9090`, ndërsa Grafana në `http://localhost:3000`.

## 4. Matjet e vëzhguara

| Gjendja | Targets / shërbimet | RED metrics | Alert / Consumer |
|---|---|---|---|
| Para ndërprerjes | Prometheus: 3/3 `UP` | HTTP Error Rate: 0%; HTTP Duration p95: 157.5 ms | RabbitMQ consumer connected = 1 |
| Gjatë eksperimentit | `dashboard-service` u ndal për 45 sekonda | Nuk u regjistrua matje shtesë për p95 gjatë ndërprerjes | `AirSenseServiceUnavailable` = `FIRING`, severity `critical` |
| Pas rikthimit | Dashboard healthy; `/health` dhe `/ready` kthyen HTTP 200; 8/8 containerë aktivë | Zero targets `DOWN` | Zero alarme aktive |

## 5. Rezultatet dhe kufizimet

Hipoteza u mbështet nga eksperimenti: ndalimi 45-sekondësh tejkaloi pragun 30-sekondësh të rregullit dhe Prometheus aktivizoi alarm kritik për shërbimin e padisponueshëm. Pas rikthimit, target-et u kthyen në gjendje të shëndetshme dhe alarmet aktive u pastruan.

Eksperimenti verifikon zbulimin dhe rikuperimin e disponueshmërisë së dashboard-it. Ai nuk mat kohën e saktë të rikuperimit, throughput-in, alarm latency p95 ose përmbushjen e SLO-ve të projektit. Nuk u testua dërgimi i njoftimeve nga Alertmanager, sepse konfigurimi aktual i përdor rregullat në Prometheus Alerts UI.

## 6. Përfundimi

Observability e AirSense zbuloi një dështim të kontrolluar të `dashboard-service` dhe e paraqiti atë si alarm `critical`. Pas rikthimit të shërbimit, health/readiness dhe target-et u rikthyen në gjendje normale. Eksperimenti jep evidencë për resilience dhe alerting bazë, por jo provë të plotë të SLO-ve të performancës.
