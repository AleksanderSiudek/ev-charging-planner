# Energy Mix App — wymagania projektu

Aplikacja webowa — miks energetyczny UK (Carbon Intensity API) + optymalne okno ładowania EV.

Frontend: React + TypeScript. Backend: Spring Boot (Java), Maven.

## Zewnętrzne API

`GET https://api.carbonintensity.org.uk/generation/{from}/{to}` (ISO8601 UTC), zwraca:
```json
{"data":[{"from","to","generationmix":[{"fuel","perc"}]}]}
```
Paliwa: gas, coal, biomass, nuclear, hydro, imports, other, wind, solar.
Czyste: biomass, nuclear, hydro, wind, solar.

## Backend — 2 endpointy

1. **Miks energetyczny**: dane z API dla 3 dni (dziś/jutro/pojutrze), grupowanie interwałów wg daty, średnie per paliwo + % czystej energii per dzień. `EnergyService.getEnergyMix() -> List<DayMixDto>`.
2. **Optymalne okno ładowania**: parametr `durationHours` (1-6), dane na 2 kolejne dni, sliding window szukający maks. średniego % czystej energii, okno może przechodzić przez północ. `EnergyService.findOptimalChargingWindow() -> ChargingWindowDto`.

## Frontend

3 wykresy kołowe (dziś/jutro/pojutrze) + % czystej energii per dzień, formularz 1-6h, wywołanie backendu, wyświetlenie wyniku (start, koniec, średni % czystej energii).

## Testy

Kluczowe dla logiki agregacji i algorytmu okna.

## Deploy

Dockerfile backend + Render.com (backend jako Docker Web Service, frontend jako Static Site/Web Service).
