# Momentum – Anleitung

Diese Anleitung erklärt Schritt für Schritt, wie du Momentum online stellst, auf dem iPhone installierst und pflegst. Du brauchst dafür keine Programmierkenntnisse. Alles ist kostenlos.

---

## 1. Einmalig: Werkzeuge installieren (am PC)

1. **Node.js** (LTS-Version) von <https://nodejs.org> herunterladen und mit den Standardeinstellungen installieren.
2. **Git** von <https://git-scm.com> herunterladen und mit den Standardeinstellungen installieren.
3. Prüfen: PowerShell öffnen und eingeben:
   ```powershell
   node --version
   ```
   ```powershell
   git --version
   ```
   Beide Befehle sollten eine Versionsnummer anzeigen.

Zum lokalen Ausprobieren im Projektordner:

```powershell
npm install
```
```powershell
npm run dev
```

Dann <http://localhost:5173> im Browser öffnen. Mit `npm test` laufen die automatischen Tests.

---

## 2. Einmalig: Auf GitHub veröffentlichen

1. Auf <https://github.com> ein kostenloses Konto anlegen (falls noch nicht vorhanden).
2. Oben rechts **+ → New repository**. Name z. B. `momentum`. Sichtbarkeit: **Public** (GitHub Pages ist für öffentliche Repos kostenlos). Keine Häkchen bei README o. Ä. setzen. **Create repository**.
3. Im Repo: **Settings → Pages → Build and deployment → Source: „GitHub Actions“** auswählen.
4. Im Projektordner in PowerShell (ersetze `DEIN-NAME`):
   ```powershell
   git init -b main
   ```
   ```powershell
   git add .
   ```
   ```powershell
   git commit -m "Momentum Phase 1"
   ```
   ```powershell
   git remote add origin https://github.com/DEIN-NAME/momentum.git
   ```
   ```powershell
   git push -u origin main
   ```
   Beim ersten Push öffnet sich ein Anmeldefenster von GitHub – dort einloggen.
5. Im Repo unter **Actions** siehst du den Lauf „Deploy“. Nach 1–2 Minuten ist er grün.
6. Deine App ist jetzt erreichbar unter: `https://DEIN-NAME.github.io/momentum/`

> Hinweis: Die Daten (Trainings, Bewertungen …) liegen **nur auf deinem Gerät**, nicht im Repo. Das Repo enthält nur die App selbst.

---

## 3. Auf dem iPhone installieren

1. Die Adresse `https://DEIN-NAME.github.io/momentum/` in **Safari** öffnen.
2. Unten auf **Teilen** (Quadrat mit Pfeil) tippen.
3. **Zum Home-Bildschirm** wählen → **Hinzufügen**.
4. Momentum über das neue Symbol starten. Es läuft jetzt wie eine App, im Vollbild und auch **offline**.

Auf iPad funktioniert es genauso. Am PC (Chrome/Edge) erscheint in der Adressleiste ein Installieren-Symbol.

---

## 4. Updates einspielen

Wenn du (oder Claude) etwas an der App änderst:

```powershell
git add .
```
```powershell
git commit -m "Kurze Beschreibung der Änderung"
```
```powershell
git push
```

GitHub baut die neue Version automatisch. Beim nächsten Öffnen der App erscheint unten der Hinweis **„Neue Version verfügbar – Neu laden“**. Antippen – fertig. Deine Daten bleiben erhalten.

Schlägt ein Lauf unter **Actions** fehl (rotes Kreuz), ist die alte Version weiterhin online. Meist ist ein Test fehlgeschlagen; die Fehlermeldung steht im Lauf.

---

## 5. Backup (wichtig!)

Deine Daten liegen im Speicher des Browsers bzw. der installierten App. Wenn du die App vom Home-Bildschirm löschst, sind sie weg.

- **Einstellungen → Daten → Backup exportieren** speichert alles als JSON-Datei (auf dem iPhone in „Dateien“ ablegen oder per AirDrop sichern).
- **Backup importieren** liest eine solche Datei wieder ein. Vorhandene Daten werden zusammengeführt; bei Konflikten gewinnt der neuere Eintrag.

Empfehlung: etwa einmal im Monat ein Backup exportieren.

---

## 6. Trainingsplan in Apple Kalender übernehmen (.ics)

1. In Momentum: **Kalender → ⋯ (oben rechts) → Kalender exportieren (.ics)**. Zeitraum (Wochen) und Erinnerung legst du unter **Einstellungen → Kalender-Export** fest.
2. Auf dem iPhone die heruntergeladene Datei öffnen → **Alle hinzufügen** → gewünschten Kalender wählen.
3. Am Mac: Datei doppelklicken, Apple Kalender importiert sie.

Der Export ist eine Momentaufnahme. Tipp: Lege in Apple Kalender einen eigenen Kalender „Momentum“ an und importiere dorthin. Wenn du den Plan später änderst, löschst du diesen Kalender, legst ihn neu an und importierst erneut – so entstehen keine doppelten Einträge.

---

## 7. Seed-Dateien (Standard-Inhalte)

Die mitgelieferten Übungen, Workouts und der Wochenplan stehen in:

- `src/data/exercises.ts` – alle Übungen (Name, Beschreibung, Tipps, Equipment, DE/EN)
- `src/data/workouts.ts` – alle Workouts (Blöcke, Sätze, Pausen, Minimalversion, Kraul-Stufen)
- `src/data/plan.ts` – der wiederkehrende Wochenplan und die Ernährungstipps

Diese Dateien werden nur beim **allerersten Start** in die Datenbank auf dem Gerät geladen. Danach änderst du Inhalte bequem in der App unter **Workouts** (bearbeiten, duplizieren, neu anlegen). Änderungen an den Seed-Dateien wirken nur auf neu eingerichtete Geräte.

---

## 8. Synchronisation zwischen iPhone, iPad und PC (GitHub-Gist)

Momentum kann deine Daten über ein **privates (geheimes) GitHub-Gist** zwischen deinen Geräten abgleichen. Die Daten werden **auf dem Gerät verschlüsselt**, bevor sie hochgeladen werden (AES-256, Schlüssel aus deiner Passphrase). GitHub sieht nur unlesbaren Datensalat.

**Wichtig:** Den Token gibst du **niemals weiter** und fügst ihn **nie in Chats** ein, auch nicht bei Claude. Er wird nur in der App auf deinen eigenen Geräten eingetragen und bleibt dort im lokalen Speicher.

### 8.1 Token erstellen (einmalig, am PC am bequemsten)

**Empfohlen: Fine-grained Token (nur Gist-Zugriff)**

1. Auf github.com anmelden → oben rechts auf dein **Profilbild** → **Settings**.
2. Links ganz unten: **Developer settings** → **Personal access tokens** → **Fine-grained tokens**.
3. **Generate new token** klicken (ggf. Passwort oder 2FA bestätigen).
4. Felder ausfüllen:
   - **Token name:** `Momentum Sync`
   - **Expiration:** Empfehlung **1 Jahr** (bzw. „Custom“ mit einem Datum in 12 Monaten). Ein Token ohne Ablaufdatum ist bequemer, aber riskanter. Läuft er ab, zeigt Momentum „Token ungültig“, und du erstellst einfach einen neuen.
   - **Repository access:** **Public repositories** (das ist die kleinste Stufe; Gists sind keine Repositories, Momentum braucht hier nichts).
5. Unter **Permissions** den Bereich **Account permissions** aufklappen → bei **Gists** auf **Read and write** stellen. Sonst nichts ändern.
6. Ganz unten **Generate token** → den Token (beginnt mit `github_pat_`) **sofort kopieren**. GitHub zeigt ihn nur dieses eine Mal.

**Alternative: Classic Token** (falls „Gists“ bei den fine-grained Tokens nicht angeboten wird)

1. **Developer settings** → **Personal access tokens** → **Tokens (classic)** → **Generate new token (classic)**.
2. **Note:** `Momentum Sync`, **Expiration:** 1 Jahr.
3. Bei den Scopes **nur** das Häkchen bei **`gist`** setzen.
4. **Generate token** → Token (beginnt mit `ghp_`) kopieren.

Tipp: Den Token kannst du im iCloud-Schlüsselbund bzw. in der Passwörter-App als Notiz speichern, damit du ihn auf dem zweiten Gerät eintragen kannst, ohne ihn irgendwohin zu schicken.

### 8.2 Passphrase wählen

Die Passphrase verschlüsselt deine Daten. Sie verlässt nie dein Gerät und wird nirgends gespeichert außer lokal in der App.

- Mindestens 8 Zeichen, besser ein Satz aus 4–5 Wörtern.
- **Auf allen Geräten exakt dieselbe Passphrase** verwenden.
- **Vergessene Passphrase = verschlüsselte Daten im Gist sind verloren.** Deine Daten auf den Geräten bleiben aber erhalten; du kannst den Sync dann neu einrichten (altes Gist auf gist.github.com löschen).

### 8.3 In der App einrichten

1. Momentum → **Einstellungen → Sync mit GitHub → Sync einrichten**.
2. Token einfügen, Passphrase zweimal eingeben → **Verbinden**.
3. Momentum prüft den Token, legt beim ersten Gerät das geheime Gist `momentum-sync.json` an und lädt die verschlüsselten Daten hoch. Bei Erfolg steht dort „Zuletzt synchronisiert: gerade eben“.
4. **Auf dem zweiten Gerät** dasselbe mit **demselben Token und derselben Passphrase**. Momentum findet das vorhandene Gist und führt beide Datenstände zusammen. Es geht nichts verloren: Bei Konflikten gewinnt pro Eintrag die neuere Änderung, gelöschte Einträge bleiben gelöscht.

Danach synchronisiert Momentum automatisch: beim Öffnen, beim Zurückkehren in die App, alle 5 Minuten und sobald wieder Internet da ist. Mit **Jetzt synchronisieren** geht es sofort.

Fehlermeldungen:

- **Token ungültig / abgelaufen:** neuen Token erstellen (8.1) und Sync neu einrichten.
- **Token ohne Gist-Berechtigung:** beim Token die Gist-Berechtigung (Read and write bzw. Scope `gist`) setzen.
- **Falsche Passphrase:** Auf dem Gerät eine andere Passphrase als beim ersten Gerät eingegeben.
- **Offline:** kein Problem, es wird nachgeholt.

**Verschlüsseltes Backup:** Unter **Einstellungen → Daten → Verschlüsselt exportieren** bekommst du eine `.enc.json`-Datei, die nur mit der Passphrase lesbar ist. Beim Import erkennt Momentum das und fragt nach ihr.

---

## 9. Apple-Health-Import per Kurzbefehl

Web-Apps haben keinen Zugriff auf Apple Health. Der Umweg führt über die **Kurzbefehle-App**. Ein kleiner Kurzbefehl kopiert die heutigen Distanzwerte aus Health in die Zwischenablage. **Momentum macht den Rest:** Es erkennt darin den Lauf (auch zwischen Spaziergängen des Tages), berechnet Strecke, Dauer, Pace und Durchschnittspuls und schlägt das passende Training vor.

**Warum kein fertiger Download?** Seit iOS 15 lassen sich Kurzbefehl-Dateien nur importieren, wenn sie auf einem Mac signiert wurden. Ohne Mac legst du den Kurzbefehl einmal selbst an. Das sind nur **3 Aktionen** (plus 1 für den Puls) und dauert etwa 5 Minuten. Danach kannst du ihn per iCloud-Link auf weitere Geräte holen (9.6).

### 9.1 So setzt du eine Variable mit Eigenschaft ein (einmal lesen)

Im Text-Baustein (Aktion 2) brauchst du viermal dieselbe Variable, jeweils mit einer anderen **Eigenschaft**:

1. In das Textfeld tippen, damit die Tastatur erscheint.
2. In der Leiste über der Tastatur auf **Health-Samples** tippen. Es erscheint ein blauer Baustein im Text.
3. Auf diesen **blauen Baustein** tippen. Es öffnet sich eine Liste mit Eigenschaften (Typ, Wert, Einheit, Startdatum, Enddatum, …). Die gewünschte antippen. Der Baustein heißt danach z. B. „Startdatum“.

### 9.2 Kurzbefehl „Momentum Lauf“ anlegen

Kurzbefehle-App → Tab **Kurzbefehle** → oben rechts **+**. Oben auf den Namen tippen → **Umbenennen** → `Momentum Lauf`. Aktionen fügst du über das Suchfeld **„Aktion suchen“** unten hinzu.

**Aktion 1: „Health-Samples suchen“**

- Auf das blaue Wort **Samples** (bzw. den Typ) tippen → **Gehen + Laufen (Distanz)** wählen.
- **Filter hinzufügen** → es erscheint „Startdatum ist heute“. Genau so lassen.
- Sonst nichts einstellen (kein Limit, keine Sortierung nötig).

**Aktion 2: „Text“**

Ins Textfeld schreibst du diese fünf Zeilen. Wo `▸ …` steht, setzt du die Variable wie in 9.1 ein und wählst die genannte Eigenschaft:

```
Momentum Lauf
Start: ▸ Startdatum
Ende: ▸ Enddatum
Distanz: ▸ Wert
Einheit: ▸ Einheit
```

Die Wörter vor dem Doppelpunkt müssen so dastehen. Leerzeichen, Groß- und Kleinschreibung sind egal.

**Aktion 3: „In Zwischenablage kopieren“**

- Wird automatisch mit **Text** verbunden. Fertig.

Oben rechts **Fertig**. Beim ersten Ausführen fragt iOS nach dem Zugriff auf Health-Daten → **Erlauben**.

### 9.3 Puls ergänzen (optional, empfohlen mit Apple Watch)

1. Eine **zweite** Aktion **„Health-Samples suchen“** hinzufügen und sie **ganz nach oben** ziehen (über Aktion 1). Typ **Herzfrequenz**, **Filter hinzufügen** → „Startdatum ist heute“.
2. Im **Text** zwei Zeilen anhängen:

```
Puls-Zeit: ▸ Startdatum
Puls: ▸ Wert
```

Wichtig: Hier muss die Variable aus der **Herzfrequenz**-Suche stehen. Dazu in der Leiste über der Tastatur auf **Variable auswählen** tippen und dann oben im Kurzbefehl auf das blaue **Health-Samples** der Herzfrequenz-Aktion tippen. Danach wie gewohnt die Eigenschaft wählen.

Momentum nimmt nur die Pulswerte aus dem Zeitfenster des Laufs.

### 9.4 Variante „Momentum Schwimmen“

Kurzbefehl „Momentum Lauf“ lange drücken → **Duplizieren** → umbenennen in `Momentum Schwimmen`. Dann nur zwei Dinge ändern:

- In der Distanz-Suche den Typ auf **Schwimmdistanz** stellen.
- Im Text die erste Zeile auf `Momentum Schwimmen` ändern.

### 9.5 Ablauf nach dem Training

1. Kurzbefehl starten (Home-Bildschirm, Widget, Action-Taste oder „Hey Siri, Momentum Lauf“). Er läuft in einer Sekunde durch.
2. Momentum öffnen → **Verlauf** → **+** (oben rechts) → **Aus Kurzbefehl einfügen**. Beim ersten Mal fragt iOS, ob Momentum die Zwischenablage lesen darf → **Einfügen erlauben**.
3. Werte prüfen → **Übernehmen** → kurz bewerten. Fertig.

Was Momentum dabei macht:

- Es teilt die Werte des Tages in zusammenhängende Abschnitte (Lücke über 6 Minuten = neuer Abschnitt, beim Schwimmen 10 Minuten) und nimmt den **Abschnitt mit der längsten Strecke**. Weg zur Arbeit oder Spaziergänge stören dadurch nicht. Ob die Werte von iPhone, Apple Watch, Strava oder adidas Running kommen, ist egal.
- Die Dauer ist die Zeit vom ersten bis zum letzten Wert des Abschnitts, auf die Minute genau. Pausen mitten im Lauf zählen mit.
- Liefen zwei Trainings am selben Tag, wird das längere erkannt. Das andere trägst du dann über **+** von Hand ein oder korrigierst die Werte vor dem Übernehmen.
- Derselbe Lauf wird nicht doppelt übernommen; Momentum warnt bei einem Duplikat.

### 9.6 Schneller erreichbar und auf weitere Geräte

- **Home-Bildschirm:** Kurzbefehl öffnen → unten **Teilen**-Symbol → **Zum Home-Bildschirm** → **Hinzufügen**.
- **Widget:** Home-Bildschirm lange drücken → **Bearbeiten** → **Widget hinzufügen** → **Kurzbefehle** → im Widget den Kurzbefehl wählen.
- **Action-Taste** (iPhone 15 Pro und neuer): **Einstellungen → Action-Taste** → zu **Kurzbefehl** wischen → **Kurzbefehl auswählen** → „Momentum Lauf“.
- **Automatisch nach dem Watch-Training** (optional): Kurzbefehle-App → **Automation** → **+** → **Apple Watch-Training** (falls angeboten) → **Endet** → **Sofort ausführen** → „Momentum Lauf“. Dann liegen die Werte schon in der Zwischenablage, wenn du Momentum öffnest.
- **iCloud-Link:** Kurzbefehl → **Teilen** → **iCloud-Link kopieren**. Mit diesem Link lässt er sich auf jedem anderen iPhone mit einem Tipp hinzufügen. Er enthält nur die Aktionen, keine Gesundheitsdaten.

### 9.7 Ehrlich: Grenzen

- Ich konnte den Kurzbefehl nicht selbst auf einem iPhone testen. Die Bezeichnungen entsprechen der deutschen Kurzbefehle-App; in neueren iOS-Versionen können sie leicht abweichen. Wenn Momentum nach dem Einfügen „nichts gefunden“ meldet oder Werte unplausibel sind, schick mir den Text aus der Zwischenablage (der enthält nur Uhrzeiten und Strecken, keinen Token).
- Ein komplettes **Workout** (mit offizieller Dauer und Pausen) kann die Kurzbefehle-App nicht zuverlässig auslesen; deshalb der Weg über die einzelnen Werte.
- Den Puls schreibt nur die Apple Watch (oder ein gekoppelter Brustgurt) nach Health.
- Der früher beschriebene ausführliche Kurzbefehl mit Import-Link funktioniert weiterhin, ist aber nicht mehr nötig.