# Brückenschlag

Ein Physik-Bauspiel für den Browser von Fast-Shift_J Studios. Baue aus Straße, Holz und Stahl eine Brücke über die Schlucht, bleib im Budget und lass den Laster darüberfahren.

- 10 Level mit bis zu 3 Sternen für gespartes Geld
- Teile färben sich nach Belastung von Grün über Gelb nach Rot und brechen bei Überlast, der Einsturz läuft in Zeitlupe
- Maus und Touch, Rückgängig, Löschen, Fortschritt wird im Browser gespeichert

## Spielen

Repository herunterladen und `index.html` im Browser öffnen. Es gibt keinen Build-Schritt. Die Schriften kommen von Google Fonts, ohne Internet wird eine Systemschrift benutzt.

## Bedienung

| Aktion | Maus und Tastatur | Touch |
| --- | --- | --- |
| Bauen | Von Punkt zu Punkt ziehen oder beide anklicken | Ziehen oder antippen |
| Material wählen | `1` `2` `3` | Knöpfe |
| Material tauschen | Teil anklicken | Teil antippen |
| Löschen | Rechtsklick oder `E` | Löschen-Knopf |
| Rückgängig, Wiederholen | `Strg+Z`, `Strg+Y` | Knöpfe |
| Zoomen | Mausrad | Zwei Finger |
| Testen | Leertaste | Testen-Knopf |

## Dateien

- `physik.js`: Physikkern, Materialien und Fahrzeuge
- `level.js`: Level, Budgets, Sterngrenzen und geprüfte Baupläne
- `spiel.js`, `stil.css`, `index.html`: Oberfläche, Zeichnung, Ton und Speichern

## Tests

Mit Node.js:

```bash
node test/level-test.js      # alle 10 Level mit 3 Sternen schaffbar?
node test/physik-test.js     # Kräfte, Ruhe, Zittern, Einstürze
node test/bedienung-test.js  # Maus und Touch, braucht Playwright mit Chromium
```
