# Rregullat për agjentin · AirSense

## Qëllimi

Ndihmo në zhvillimin e AirSense pa cenuar kufijtë e shërbimeve dhe pronësinë e të dhënave të dokumentuar në `docs/architecture.md`.

## Stili dhe struktura

- Përdor Node.js dhe TypeScript për shërbimet e këtij repository.
- Mbaj çdo shërbim në `services/<service-name>/`.
- Mbaj kontratat OpenAPI si JSON në `contracts/`.
- Dokumentacioni teknik shkruhet qartë në shqip; termat teknikë në anglisht lejohen.
- Çdo endpoint i ri duhet të dokumentohet në kontratën e shërbimit përkatës.

## Kufijtë që nuk duhen thyer

- Mos lexo ose shkruaj databazën e një shërbimi tjetër.
- `ingest-service` është pronari i matjeve raw; `alert-service` i pragjeve dhe alarmeve; `dashboard-service` i agregateve për dashboard.
- Komunikimi ndërmjet shërbimeve bëhet vetëm me API ose ngjarje të dokumentuara.
- Mos ndrysho SLO, ADR ose kontrata pa përditësuar dokumentet përkatëse.
- Mos vendos secrets, API keys, `node_modules` ose skedarë të gjeneruar në Git.

## Verifikimi

- Ruaj endpoint-in `GET /health` në secilin shërbim dhe kthe `200`.
- Para dorëzimit ekzekuto `npm run smoke:health` dhe `bash kontrolli/check-f1.sh`.
