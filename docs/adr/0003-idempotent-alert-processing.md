# ADR 0003: Deduplikim me eventId në alert-service

- **Statusi:** pranuar
- **Data:** 2026-11-17

## Konteksti

Gateway-i mund ta ridërgojë një matje pas një timeout-i dhe message broker-i mund të përdorë at-least-once delivery. Një matje e njëjtë nuk duhet të krijojë dy alarme për të njëjtin tejkalim.

## Alternativat

1. **At-most-once delivery.** Parandalon disa duplikime, por mund të humbë matje; bie ndesh me kërkesën “0 humbje”.
2. **Deduplikim vetëm në gateway.** Nuk është i besueshëm kur dështimi ndodh mes gateway-t dhe broker-it ose kur gateway-t janë të ndryshëm.

## Vendimi

Çdo payload ka `eventId` unik. `alert-service` ruan `eventId` e përpunuara me unique constraint dhe e injoron eventin e përsëritur. Dashboard-i përdor të njëjtin identifikues kur përditëson agregatet ose alarmet e shfaqura.

## Pasojat

- Sistemi mund të pranojë at-least-once delivery pa krijuar alarme të dyfishta.
- Duhet ruajtur një indeks i eventeve të përpunuara dhe duhet zgjidhur retention i tij.
- Një `eventId` i gabuar ose i ricikluar nga sensorët mund të fshehë një matje të re; validimi dhe observability duhet ta zbulojnë këtë.
