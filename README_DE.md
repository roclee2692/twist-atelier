# Twist Atelier

**[简体中文](README.md) · [English](README_EN.md) · [Deutsch](README_DE.md)**

Eine 3D-Werkstatt im Browser für Drehpuzzles mit 12, 24, 36 oder 48 Segmenten. Einzelne Gelenke lassen sich drehen, Faltfolgen abspielen und Formen unter einem Namen speichern. Ein Build-Schritt ist nicht nötig.

## Lokal starten

Im Hauptverzeichnis mit Python 3:

```bash
python3 -m http.server 5198 --bind 127.0.0.1
```

Öffne <http://127.0.0.1:5198> in einem WebGL-fähigen Browser. Three.js und Schriftarten werden über CDNs geladen; Offline-Nutzung ist nicht garantiert.

## Kurzes Beispiel

Beginne mit der geraden 24-Segment-Form. Wähle in der Vorlagensammlung „Blitz“ (闪电), warte das Ende der Animation ab und exportiere oder speichere die Form. Eine Drehung kann unterwegs kollidieren, obwohl die Zielpose gültig ist. Findet die App keinen schrittweisen Weg, kann sie die Zielpose direkt aufbauen. Das belegt weder eine abspielbare Faltfolge noch die Machbarkeit mit einem echten Puzzle.

## Import und Speicherung

Eine JSON-Datei enthält Winkel, Farben und gegebenenfalls die Ausrichtung einer einzelnen Form. Sie ist kein Backup des gesamten Arbeitsbereichs. Gespeicherte Formen sind an Browser und Website-Adresse gebunden. Exportiere sie einzeln, bevor du Browser, Hostnamen oder Port wechselst. Importiere im Ruhezustand, warte auf das Ende der Animation, prüfe Form, Ausrichtung und Farbe und speichere sie ausdrücklich. Fehlt die Ausrichtung in der Datei, kann die bisherige Ausrichtung erhalten bleiben. Die Importmeldung bestätigt keine dauerhafte Speicherung.

## Vorlagen und Lizenz

Einige klassische Faltfolgen stammen aus [Thomas Wolters Galerie](https://thomas-wolter.de/index_en.html). Die Quellen sind angegeben; die Rechte zur Weitergabe der Drittinhalte wurden nicht bestätigt. Siehe [Hinweise zu Drittinhalten](THIRD_PARTY_NOTICES.md). Die [MIT-Lizenz](LICENSE) für den eigenen Quellcode gilt nicht für diese Faltfolgen.
