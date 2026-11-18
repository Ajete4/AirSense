# ADR 0002: Database per service dhe retention sipas nevojës

- **Statusi:** pranuar
- **Data:** 2026-11-17

## Konteksti

Raw measurements ruhen vetëm 7 ditë, ndërsa agregatet 1-minutëshe 90 ditë. Alarmet kanë lifecycle tjetër nga matjet. F1 kërkon që çdo shërbim të jetë pronar i të dhënave të veta.

## Alternativat

1. **Një database e përbashkët.** Është e shpejtë për t'u krijuar, por i lejon shërbimet të lexojnë tabela që nuk i zotërojnë dhe krijon coupling të skemës.
2. **Kopjimi i raw measurements në secilin shërbim.** Heq thirrjet ndërmjet databazave, por rrit shumë storage-in dhe komplikon retention.

## Vendimi

`ingest-service` zotëron raw measurements me retention 7 ditë. `alert-service` zotëron pragjet, alarmet dhe eventet e përpunuara. `dashboard-service` zotëron agregatet 1-minutëshe me retention 90 ditë. Shërbimet shkëmbejnë evente ose API, jo query në databazën e njëri-tjetrit.

## Pasojat

- Retention, schema dhe scaling administrohen në mënyrë të pavarur.
- Dashboard-i mund të ketë eventual consistency të vogël pas një matjeje.
- Kërkohet pipeline për agregim dhe observability për të gjetur mospërputhje mes eventeve dhe agregateve.
