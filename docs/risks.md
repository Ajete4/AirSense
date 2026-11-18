# Rreziqet · AirSense

| Rreziku | Gjasat | Pasoja | Masa parandaluese / reagimi |
|---|---:|---:|---|
| `alert-service` bie ose konsumon më ngadalë se prodhimi | Mesatare | E lartë: alarmet vonohen dhe SLO 10 s mund të shkelet | Message broker durable, consumer lag metric, retry dhe scale-out i consumer-ëve |
| E njëjta matje dërgohet dy herë pas timeout-it të gateway-t | E lartë | Mesatare: alarme/agregate të dyfishta | `eventId` unik, unique constraint dhe processing idempotent (ADR 0003) |
| Message broker nuk është i disponueshëm | Ulët | E lartë: eventet nuk shkojnë te alert/dashboard | Persistim durable, retry me backoff, health check dhe alert për backlog |
| Sensor dërgon vlera jashtë intervalit ose timestamp të gabuar | Mesatare | Mesatare: hartë dhe alarm i pasaktë | Schema validation, kufij fizikë për PM2.5/PM10, ruajtje e payload-it të refuzuar për audit |
| Trafiku rritet 10× gjatë një incidenti ose retry storm | Mesatare | E lartë: ingest mund të mos i pranojë matjet në kohë | Rate limit sipas gateway-t, queue buffering, horizontal scaling dhe load test me 2,000 mesazhe/s |
| Retention job fshin të dhëna para kohe ose nuk i fshin fare | Ulët | Mesatare: humbje e audit-it ose kosto storage e pakontrolluar | Backup, dry-run i job-it, monitorim i moshës së të dhënave dhe policy review |
| API e dashboard-it ekspozon vendndodhje të saktë të sensorëve | Mesatare | Mesatare: rrezik privatësie/sigurie fizike | Role-based access për zyrtarët dhe koordinata të përgjithësuara për publikun |
