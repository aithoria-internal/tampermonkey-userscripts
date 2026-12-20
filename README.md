# Userscripts

Sammlung kleiner Browser-Erweiterungen als Userscripts für [Tampermonkey](https://www.tampermonkey.net/).
*A collection of small userscripts for Tampermonkey. English notes below.*

## Scripts

| Script | Wofür | Version | Installieren |
|---|---|---|---|
| GitHub: Organisationen-Breadcrumb | Setzt in der GitHub-Kopfleiste „aithoria / Organisationen ▾“ vor den Org-Namen. „aithoria“ führt zur Organisationsliste des Enterprise. Ein Klick auf „Organisationen ▾“ öffnet eine filterbare Liste aller eigenen Organisationen, Auswahl mit ↑/↓ und Enter. Tastenkürzel: `g`, dann `o`. Deutsch/Englisch. | 1.4.1 | [installieren](https://raw.githubusercontent.com/aithoria-internal/tampermonkey-userscripts/main/scripts/github-org-breadcrumb.user.js) |
| HubSpot: Dark Mode | Dunkles Design für die HubSpot-App (app.hubspot.com, app-eu1.hubspot.com), bis HubSpot ein eigenes liefert. Bilder, Diagramme und E-Mail-Vorschauen behalten ihre Farben. Umschalten mit `Alt`+`Umschalt`+`D` oder über das Tampermonkey-Menü. | 1.1.0 | [installieren](https://raw.githubusercontent.com/aithoria-internal/tampermonkey-userscripts/main/scripts/hubspot-dark-mode.user.js) |
| sevdesk: Dunkler Modus | Dunkles Design für die sevdesk-App (my.sevdesk.de). Folgt standardmäßig der Systemeinstellung; Auto/An/Aus über das Tampermonkey-Menü oder `Alt`+`Umschalt`+`D`. Bilder, Belege und PDF-Vorschauen behalten ihre Farben, leicht abgedunkelt. | 1.1.0 | [installieren](https://raw.githubusercontent.com/aithoria-internal/tampermonkey-userscripts/main/scripts/sevdesk-dark-mode.user.js) |
| Taxmaro: Dunkler Modus | Dunkles Design für die Taxmaro-App (HR-System, digitale Personalakte). Folgt standardmäßig der Systemeinstellung; Auto/An/Aus über das Tampermonkey-Menü oder `Alt`+`Umschalt`+`D`. Bilder, Dokumente und PDF-Vorschauen behalten ihre Farben. | 1.2.0 | [installieren](https://raw.githubusercontent.com/aithoria-internal/tampermonkey-userscripts/main/scripts/taxmaro-dark-mode.user.js) |

## Einmalig einrichten

1. Tampermonkey für Edge, Chrome oder Firefox installieren.
2. Nur Edge und Chrome: `edge://extensions` bzw. `chrome://extensions` öffnen → Tampermonkey → **Details** → **„Benutzerskripts zulassen“** einschalten. Ohne diesen Schalter laufen dort keine Userscripts. In Firefox entfällt der Schritt.
3. In der Tabelle oben auf **installieren** klicken und in Tampermonkey bestätigen.

In Firefox funktioniert statt Tampermonkey auch Violentmonkey. Ist dort „Beim Tippen sofort suchen“ eingeschaltet, öffnen Buchstabentasten die Seitensuche, und Tastenkürzel wie `g` dann `o` greifen nicht.

Updates holt Tampermonkey danach selbst (standardmäßig einmal am Tag). Sofort aktualisieren: Tampermonkey-Dashboard → **Nach Updates suchen**.

## Ein Script ändern oder hinzufügen

- Jedes Script liegt als `scripts/<name>.user.js`. Die Endung `.user.js` ist nötig, damit Tampermonkey den Link als Installation erkennt.
- Im Kopf jedes Scripts stehen `@updateURL` und `@downloadURL` mit dem Raw-Link auf genau diese Datei im Branch `main`.
- **Bei jeder Änderung `@version` erhöhen** (z. B. 1.2.0 → 1.2.1). Sonst bemerkt Tampermonkey das Update nicht. Die neue Versionsnummer auch in der Tabelle oben eintragen.
- Neues Script in die Tabelle oben eintragen.
- Keine Zugangsdaten, Tokens oder Kundendaten in Scripts: Das Repo ist öffentlich lesbar, damit Tampermonkey ohne Anmeldung aktualisieren kann.

## English

Install Tampermonkey (Edge, Chrome or Firefox; Violentmonkey also works in Firefox). In Edge and Chrome, enable **"Allow user scripts"** in the extension details; Firefox does not need this. Then click an install link above. Tampermonkey checks for updates daily. When changing a script, always bump `@version`.
