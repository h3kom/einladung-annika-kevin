# Annika & Kevin · Hochzeitseinladung

Einladungsseite mit Briefumschlag, Countdown, Tagesablauf, Kalender-Eintrag, Trauzeugen und Online-Zusage.

- **Seite:** `docs/` wird über GitHub Pages veröffentlicht:
  https://h3kom.github.io/einladung-annika-kevin/
- **Übersicht aller Rückmeldungen:** `…/uebersicht.html` (Passwort-geschützt)
- **API:** `worker/` ist ein Cloudflare Worker mit D1-Datenbank. Jede Zu- oder Absage wird gespeichert
  und per E-Mail (Brevo) an das Brautpaar geschickt.

## Texte ändern
Alle Inhalte stehen in `docs/index.html`. Stellen mit `✏️` sind Platzhalter, die ihr später ergänzen könnt
(Tagesablauf, Einladungstext, Übernachtung).

## E-Mail-Benachrichtigung einschalten
Im Cloudflare-Dashboard unter *Workers & Pages → hochzeit-rsvp → Einstellungen → Variablen und Geheimnisse*
ein Secret `BREVO_API_KEY` mit einem API-Key aus Brevo (*SMTP & API → API-Schlüssel*) anlegen.

## Worker neu veröffentlichen
```bash
cd worker
npx wrangler deploy
```
