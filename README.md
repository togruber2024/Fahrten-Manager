# Fahrten-Manager

Offline-Web-App, die Schritt für Schritt durch Planung, Anmeldung, Zahlungen und Abrechnung einer Schulfahrt führt und dabei die Excel-Planungsdatei (Schulfahrtentool) ausfüllt.

- Die App rechnet mit den Formeln der geöffneten Excel-Datei (eigene kleine Formel-Engine) – Ergebnisse und Elternbrieftexte entsprechen Excel.
- „Excel speichern“ schreibt nur in die Eingabezellen der Originaldatei; Formeln, Blattschutz, Auswahllisten und Layout bleiben unverändert. Excel rechnet beim Öffnen neu.
- Alle Daten bleiben lokal im Browser (IndexedDB). Dieses Repository enthält **keine** Schul- oder Schülerdaten und keine Vorlage.
- Versionsnummer = `VERSION` in `sw.js` (1 = 0.01). Quelltext in `src/`, `python3 build.py` erzeugt `index.html`.
