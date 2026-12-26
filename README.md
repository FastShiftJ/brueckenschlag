# Brückenschlag

Ein Physik-Bauspiel für den Browser von Fast-Shift_J Studios. Baue eine Brücke über die Schlucht, bleib im Budget und lass den Laster darüberfahren.

- 100 Level in 10 Kapiteln mit bis zu 3 Sternen für gespartes Geld
- Laster, Bus, Eiswagen, Panzer und eine Elefantenherde, jeweils mit eigenem Gewicht
- Straße, Holz, Stahl, Seile und Hydraulikzylinder, damit auch Zugbrücken, unter denen Schiffe durchfahren
- Wind, Erdbeben und Hochwasser in den schweren Leveln
- Nach jedem Einsturz eine Wiederholung in Zeitlupe mit Kamerafahrt und Markierung am zuerst gebrochenen Teil
- Sandbox ohne Budget und Brücken-Codes zum Teilen
- Teile färben sich nach Belastung von Grün über Gelb nach Rot und brechen bei Überlast, der Einsturz läuft in Zeitlupe
- Maus und Touch, Rückgängig, Löschen, Fortschritt wird im Browser gespeichert

## Spielen

Repository herunterladen und `index.html` im Browser öffnen. Es gibt keinen Build-Schritt. Die Schriften kommen von Google Fonts, ohne Internet wird eine Systemschrift benutzt.

## Bedienung

| Aktion | Maus und Tastatur | Touch |
| --- | --- | --- |
| Bauen | Von Punkt zu Punkt ziehen oder beide anklicken | Ziehen oder antippen |
| Material wählen | `1` bis `6` | Knöpfe |
| Material tauschen | Teil anklicken | Teil antippen |
| Löschen | Rechtsklick oder `E` | Löschen-Knopf |
| Rückgängig, Wiederholen | `Strg+Z`, `Strg+Y` | Knöpfe |
| Zoomen | Mausrad | Zwei Finger |
| Testen | Leertaste | Testen-Knopf |

## Dateien

- `physik.js`: Physikkern, Materialien und Fahrzeuge
- `level.js`: Level, Budgets, Sterngrenzen, geprüfte Baupläne, Sandbox und Brücken-Code
- `level-mehr.js`: Level 16 bis 100
- `spiel.js`, `stil.css`, `index.html`: Oberfläche, Zeichnung, Ton und Speichern

## Tests

Mit Node.js:

```bash
node test/level-test.js      # alle 100 Level mit 3 Sternen schaffbar?
node test/physik-test.js     # Kräfte, Ruhe, Zittern, Einstürze
node test/bedienung-test.js  # Maus und Touch, braucht Playwright mit Chromium
```
