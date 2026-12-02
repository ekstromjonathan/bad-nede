# Badet nede – plan til jul

Statisk side for dusj og WC nede, 3.–20. desember 2026. Ingen byggesteg: `index.html` ligger i roten og kan serveres rett fra GitHub Pages.

## Oppdatere status

Kryss av oppgaver ved å redigere bare `status.json`:

```json
{
  "done": ["2026-12-03-1"],
  "oppdatert": "2026-12-03"
}
```

- `done` er oppgave-id-ene som er ferdige. Tom liste betyr at ingenting er gjort.
- `oppdatert` er datoen statusen sist ble endret, på formen `YYYY-MM-DD`.
- Id-ene står i `plan.json`. Formen er `YYYY-MM-DD-N`: datoen, så rekkefølgen den dagen (1, 2, …). Eksempel: `2026-12-03-1` er første oppgave torsdag 3.12, `2026-12-15-2` er andre oppgave tirsdag 15.12.
- Søndagene 6.12, 13.12 og 20.12 er tørkedager uten oppgaver, og har ingen id.

Lagre, commit og push til `main`. Workflowen `.github/workflows/pages.yml` publiserer siden. Under innstillinger for Pages må kilden være GitHub Actions.

## Se en annen dag

Legg `?dato=2026-12-10` til i adressen for å se hva «I dag» og «Neste» viser den dagen. Uten parameter brukes dagens dato i Europe/Oslo.
