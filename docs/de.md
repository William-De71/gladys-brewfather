# Brewfather

## Überblick

Diese Integration bringt Ihre **Brewfather**-Sude in Gladys: die Messwerte Ihrer Spindel (iSpindel, Tilt, RAPT Pill, Float, Plaato…), das Gärprofil des Suds und seine Erinnerungen. Sie nutzt die **offizielle Brewfather-API v2** mit Ihrer Benutzer-ID und einem API-Schlüssel, den Sie in Brewfather anlegen.

- Ein Gladys-Gerät je **Spindel**, das von Sud zu Sud bleibt: Dichte (SG), Würzetemperatur, Alkohol, die Temperatur der aktuellen Stufe des Gärprofils, Sud und Stufe als Text.
- Szenenauslöser (Status eines Suds geändert, Gärung stabil, Gärstufe beginnt, Sud-Erinnerung fällig, Spindel stumm oder wieder da) und Szenenaktionen (Status eines Suds setzen, jetzt abfragen).
- Drei Dashboard-Widgets: die gärenden und reifenden Sude, die Dichtekurve eines Suds und die Verbindung.

**Transport: Cloud.** Ihre Spindel sendet ihre Messwerte an Brewfather; Gladys liest sie dort alle 5 bis 30 Minuten (standardmäßig 10), nie an der Spindel selbst. Ihre Braudaten liegen bereits bei Brewfather; die Integration fügt nur die Kopie hinzu, die Gladys behält.

Nicht mit Brewfather verbunden. Noch nicht mit einem echten Brewfather-Konto getestet: Bitte melden Sie, was funktioniert und was nicht.

![Generierte Illustration der drei Widgets: die Gärungen (Pale Ale bei 1.014, 19,4 °C, 5 % vol.; Oatmeal Stout in Reifung), die Dichtekurve des Pale Ale mit Dichte, Alkohol und Vergärungsgrad, und die Verbindung zur Brewfather-API — kein Screenshot](https://raw.githubusercontent.com/William-De71/gladys-brewfather/main/docs/assets/widgets.de.png)

## Voraussetzungen

- Gladys Assistant **5.3.0** oder neuer.
- Ein Brewfather-Konto, dessen Tarif die API enthält, und eine Spindel, die ihre Messwerte an Brewfather sendet (in Brewfather eingerichtet, Einstellungen → Integrationen).
- Ein **API-Schlüssel**: Öffnen Sie in Brewfather **Einstellungen → API keys**, legen Sie einen Schlüssel mit der Berechtigung **Read Batches** an (**Edit Batches** dazu, wenn eine Szene den Status eines Suds ändern soll) und notieren Sie die dort angezeigte **Benutzer-ID**. Verwenden Sie einen Schlüssel nur für Gladys: Sie können ihn jederzeit widerrufen, ohne Ihre anderen Werkzeuge zu berühren.

## Konfiguration

Öffnen Sie in Gladys **Integrationen → Brewfather**:

| Feld                         | Beschreibung                                                                                        |
| ---------------------------- | --------------------------------------------------------------------------------------------------- |
| Benutzer-ID                  | Angezeigt in Brewfather, Einstellungen → API keys.                                                  |
| API-Schlüssel                | Berechtigung „Read Batches“ (und „Edit Batches“ für die Status-Aktion). Nur an Brewfather gesendet. |
| Abfrageintervall             | Alle 5, 10, 15 oder 30 Minuten (standardmäßig 10). Brewfather erlaubt 500 Aufrufe pro Stunde.       |
| Stabile Dichte nach          | 24, 48 oder 72 Stunden (standardmäßig 48): der Zeitraum des Auslösers „Gärung stabil“.              |
| Kein Messwert nach (Stunden) | 1 bis 48 (standardmäßig 3): der Auslöser „Eine Spindel sendet nicht mehr“.                          |
| Sprache der Gerätetexte      | Funktionsnamen, Texte zu Sud und Stufe; standardmäßig automatisch.                                  |

Klicken Sie auf **Verbindung testen**: Die Integration liest Ihre Sude und listet die laufenden mit ihrer Spindel auf. Öffnen Sie dann den Tab **Entdecken** und fügen Sie Ihre Spindeln hinzu: Ohne Sie wird nichts angelegt. Eine Spindel erscheint, sobald sie einen Messwert an einen gärenden oder reifenden Sud gesendet hat.

## Verwendung

### Geräte

| Funktion         | Gladys-Typ            | Hinweise                                                                 |
| ---------------- | --------------------- | ------------------------------------------------------------------------ |
| Dichte (SG)      | Zähler, ohne Einheit  | Der letzte Messwert, z. B. 1.014 (Gladys hat keine Dichte-Einheit).      |
| Würzetemperatur  | Temperatursensor (°C) | Von der Spindel gemessen.                                                |
| Alkohol (% vol.) | Zähler, ohne Einheit  | (SW − SG) × 131,25, mit der gemessenen Stammwürze (sonst der geplanten). |
| Profiltemperatur | Temperatursensor (°C) | Die Temperatur der aktuellen Stufe des Gärprofils.                       |
| Sud              | Text                  | „#12 Pale Ale · Gärung“ oder „Kein laufender Sud“.                       |
| Gärstufe         | Text                  | „Primary · 19 °C“.                                                       |

Die Stufe des Profils wird aus dem Gärbeginn und der Dauer jeder Stufe (Rampe, dann Dauer) berechnet, wie Brewfather sie plant.

### Dashboard-Widgets

- **Gärungen**: jeder gärende oder reifende Sud mit Dichte, Temperatur und Alkohol, ein Badge (gärt, stabil, Reifung, kein Messwert). Tippen Sie auf einen Sud für die Details: Stil, Stammwürze und erwartete Restdichte, Vergärungsgrad, Gärtage, Stufe bis wann, nächste Stufe, nächste Erinnerung, Spindel und ihre Batterie. **Aktualisieren** fragt jetzt ab.
- **Dichtekurve**: die Dichte eines Suds seit Beginn (höchstens 300 Punkte) mit aktueller Dichte, Alkohol und Vergärungsgrad. Wählen Sie die Spindel in den Widget-Einstellungen; leer: der erste gärende Sud.
- **Brewfather**: gärende und reifende Sude, Zustand der Verbindung, letzte Abfrage, Aufrufe der letzten Stunde gegenüber den 500 erlaubten, eine Schaltfläche **Aktualisieren**.

### Szenen

Auslöser:

- **Der Status eines Suds ändert sich** (auf einen Status beschränkbar): in Brewfather, nie durch Gladys selbst. Variablen: Sud, Nummer, Status, vorheriger Status.
- **Die Gärung ist stabil** (je Spindel): Die Dichte hat sich im Zeitraum der Konfiguration um höchstens 0,001 geändert. Variablen: Dichte, Alkohol, Vergärungsgrad.
- **Eine Gärstufe beginnt** (je Spindel): eine neue Stufe des Profils mit ihrer Temperatur und der vorherigen.
- **Eine Sud-Erinnerung ist fällig** (auf eine Art beschränkbar: Hopfenstopfen, Abfülltag, Gärende…).
- **Eine Spindel sendet nicht mehr** / **sendet wieder** (je Spindel): kein Messwert während der Stunden der Konfiguration, obwohl ihr Sud aktiv ist.

Aktionen:

- **Status eines Suds setzen**: der Sud einer Spindel oder ein neuer Sud über seine Nummer („Edit Batches“ nötig; Ausgaben: Name des Suds, Status).
- **Brewfather jetzt abfragen**: Ausgaben: gärende und reifende Sude.

Beispiele:

- Wenn eine Gärstufe beginnt → das Thermostat der Gärkammer auf {{triggerEvent.data.target_temperature}} °C stellen.
- Wenn die Gärung stabil ist → „{{triggerEvent.data.batch_name}} ist fertig: {{triggerEvent.data.gravity}}, {{triggerEvent.data.abv}} % vol.“ melden und den Sud auf Reifung setzen.
- Wenn eine Erinnerung „Hopfenstopfen“ fällig ist → „Zeit zum Hopfenstopfen: {{triggerEvent.data.batch_name}}“ melden.
- Wenn eine Spindel nicht mehr sendet → Warnung: Ihre Batterie ist wohl leer.

### Transport

Der Katalog zeigt das Badge **Cloud**: Jede Anfrage geht mit Ihrer Benutzer-ID und Ihrem Schlüssel an `api.brewfather.app`. Die Integration liest nur Ihre Sude und Messwerte und ändert den Status eines Suds nur, wenn eine Szene es verlangt; nichts geht an den Autor der Integration oder an einen anderen Dienst, und was sie behält (die Dichte der letzten 7 Tage, für die Auslöser), bleibt in Ihrem Gladys. Die Nutzung der API folgt den [Nutzungsbedingungen der Brewfather-API](https://docs.brewfather.app/legal/api-terms-of-service).

## Fehlerbehebung

- **„Brewfather lehnt Benutzer-ID oder API-Schlüssel ab“**: Prüfen Sie beides unter Einstellungen → API keys oder legen Sie einen neuen Schlüssel an.
- **„Berechtigung fehlt“**: Dem Schlüssel fehlt „Read Batches“; legen Sie einen Schlüssel damit an. Ohne „Edit Batches“ schlägt nur die Status-Aktion fehl.
- **Keine Spindel in Entdecken**: Die Spindel muss einen Messwert an einen gärenden oder reifenden Sud gesendet haben; ein manueller Messwert hat keine Spindel.
- **„Zu viele Anfragen“**: Der Schlüssel wird mit anderen Werkzeugen geteilt; die Integration wartet so lange wie von Brewfather verlangt. Geben Sie Gladys einen eigenen Schlüssel.
- **Badge „Kein Messwert“**: Die Spindel hat seit den Stunden der Konfiguration nichts gesendet (Batterie, WLAN, Logging auf einen anderen Sud eingestellt).
- Melden Sie ein Problem auf [GitHub](https://github.com/William-De71/gladys-brewfather/issues) mit Ihrer Gladys-Version, der Version der Integration und dem Ergebnis von „Verbindung testen“.
