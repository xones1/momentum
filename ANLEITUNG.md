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

Web-Apps haben keinen Zugriff auf Apple Health. Der Umweg führt über die **Kurzbefehle-App**: Ein Kurzbefehl liest die Werte deines Laufs bzw. Schwimmens aus Health, baut daraus einen Import-Link und legt ihn in die **Zwischenablage**. In Momentum tippst du dann auf **Aus Kurzbefehl einfügen**, prüfst die Werte und tippst auf **Übernehmen**.

### 9.1 Was geht und was nicht (ehrlich)

- **Geht zuverlässig:** Kurzbefehle können **Health-Samples** lesen (z. B. „Gehen + Laufen (Distanz)“, „Schwimmdistanz“, „Herzfrequenz“), nach Datum und **Quelle** (App) filtern und daraus Summe bzw. Durchschnitt berechnen. Strava, adidas Running und die Apple Watch schreiben ihre Läufe als solche Samples nach Health.
- **Geht nicht zuverlässig:** Ein ganzes **Workout** (mit Gesamtdauer, Durchschnittspuls) direkt auszulesen, unterstützt die Kurzbefehle-App je nach iOS-Version nicht oder nur eingeschränkt. Deshalb rekonstruiert der Kurzbefehl das Training aus den Samples: Startzeit des ersten und Endzeit des letzten Distanz-Samples, Summe der Distanz, Durchschnittspuls in diesem Zeitfenster. Pausen mitten im Lauf zählen dadurch zur Dauer.
- **Link öffnet Safari statt der App:** iOS öffnet Web-Links in Safari, nicht in der Home-Bildschirm-App. Safari und die installierte App haben **getrennte Speicher**. Darum ist der empfohlene Weg die **Zwischenablage**. Öffnest du den Link trotzdem in Safari, zeigt Momentum dort einen Hinweis und du gehst wie unten beschrieben über die Zwischenablage.
- Alle Werte kannst du vor dem Übernehmen in Momentum **prüfen und ändern**. Ein zweiter Import desselben Laufs wird als Duplikat erkannt.

> Ich konnte den Kurzbefehl nicht selbst auf einem iPhone testen. Die Aktionsnamen unten entsprechen der deutschen Kurzbefehle-App (iOS 17/18); in neueren Versionen können sie leicht anders heißen. Wenn etwas nicht passt, gib mir Bescheid, was du siehst.

### 9.2 Kurzbefehl „Momentum Lauf“ anlegen

Öffne die **Kurzbefehle**-App → Tab **Kurzbefehle** → oben rechts **+**. Oben auf den Namen tippen → **Umbenennen** → `Momentum Lauf`. Dann die folgenden Aktionen über das Suchfeld **„Aktion suchen“** unten hinzufügen, in genau dieser Reihenfolge. Blaue Felder in einer Aktion sind antippbar.

**Aktion 1 – Health-Samples suchen** (Suchbegriff: „Health-Samples“)

- Tippe auf **Samples** und wähle als Typ **Gehen + Laufen (Distanz)**.
- **Filter hinzufügen** → **Startdatum** → **ist heute**.
- Noch einmal **Filter hinzufügen** → **Quelle** → **ist** → die App, mit der du läufst (z. B. **Strava** oder **adidas Running**). *Wichtig:* Ohne diesen Filter würden auch alle Schritte des Tages vom iPhone mitgezählt. Wenn du mit der **Apple Watch** aufzeichnest, siehe 9.4.
- **Sortieren nach:** **Startdatum**, **Reihenfolge:** **Älteste zuerst**.
- **Limit:** aus.

**Aktion 2 – Statistik berechnen** (Suchbegriff: „Statistik“)

- Erscheint als „**Summe** von **Health-Samples**“. Falls dort etwas anderes steht: auf das blaue Feld tippen und **Summe** bzw. die Variable **Health-Samples** aus Aktion 1 wählen.
- Das Ergebnis heißt **Statistiken**. Tippe es an → **Umbenennen** → `Distanz`.

**Aktion 3 – Objekt aus Liste abrufen**

- „**Erstes Objekt** aus **Health-Samples**“ (Variable aus Aktion 1).

**Aktion 4 – Details von Health-Samples abrufen**

- „**Startdatum** von **Objekt aus Liste**“.

**Aktion 5 – Datum formatieren**

- Eingabe: **Startdatum** (aus Aktion 4).
- **Datumsformat:** **ISO 8601**, **Zeit einschließen** einschalten.

**Aktion 6 – URL codieren** (Suchbegriff: „URL codieren“)

- Eingabe: **Formatiertes Datum** (aus Aktion 5), Modus **Codieren**.
- Danach auf das Ergebnis tippen → **Umbenennen** → `Start`. (Das Codieren ist nötig, weil das „+“ der Zeitzone sonst verloren geht.)

**Aktion 7 – Objekt aus Liste abrufen**

- „**Letztes Objekt** aus **Health-Samples**“ (Variable aus Aktion 1).

**Aktion 8 – Details von Health-Samples abrufen**

- „**Enddatum** von **Objekt aus Liste**“ (das aus Aktion 7).

**Aktion 9 – Datum formatieren** wie Aktion 5 (ISO 8601, mit Zeit), Eingabe **Enddatum**.

**Aktion 10 – URL codieren** wie Aktion 6, Eingabe das formatierte Datum aus Aktion 9 → Ergebnis umbenennen in `Ende`.

**Aktion 11 – Health-Samples suchen** (Puls)

- Typ **Herzfrequenz**.
- **Filter hinzufügen** → **Startdatum** → **ist nach** → als Datum die Variable **Startdatum** aus Aktion 4 wählen (Feld lang drücken bzw. **Variable auswählen**).
- **Filter hinzufügen** → **Enddatum** → **ist vor** → Variable **Enddatum** aus Aktion 8.

**Aktion 12 – Statistik berechnen**

- „**Durchschnitt** von **Health-Samples**“ (die aus Aktion 11).

**Aktion 13 – Runden** (Suchbegriff: „Zahl runden“)

- Eingabe: Ergebnis aus Aktion 12, **Ganze Zahlen** → Ergebnis umbenennen in `Puls`.

**Aktion 14 – Text**

Tippe den folgenden Text ein und setze an den markierten Stellen die Variablen über die Leiste über der Tastatur ein (nicht abtippen):

```
https://xones1.github.io/momentum/#/import?type=run&start=[Start]&end=[Ende]&distanceKm=[Distanz]&avgHr=[Puls]&source=health
```

- `[Start]`, `[Ende]`, `[Puls]` = die umbenannten Variablen.
- `[Distanz]` = die Distanzsumme aus Aktion 2. Momentum erwartet hier **Kilometer**. Zeigt Health deine Distanzen in Meilen an, ersetze `distanceKm=` durch `distance=` und hänge im Text direkt dahinter ` mi` an (also `distance=[Distanz] mi`).

**Aktion 15 – In Zwischenablage kopieren**

- Eingabe: **Text** (aus Aktion 14).

**Aktion 16 – Mitteilung anzeigen** (optional)

- Text: `Lauf kopiert – Momentum öffnen und „Aus Kurzbefehl einfügen“ tippen.`

Oben rechts **Fertig**. Beim ersten Ausführen fragt iOS, ob der Kurzbefehl auf Health-Daten zugreifen darf → **Erlauben** (für Gehen + Laufen und Herzfrequenz).

### 9.3 Variante „Momentum Schwimmen“

Kurzbefehl „Momentum Lauf“ lange drücken → **Duplizieren** → umbenennen in `Momentum Schwimmen`. Dann ändern:

- **Aktion 1:** Typ **Schwimmdistanz**; Quelle = die App bzw. Uhr, mit der du schwimmst.
- **Aktion 14:** `type=run` → `type=swim` und `distanceKm=` → `distanceM=`, weil Health Schwimmstrecken in **Metern** liefert. Zeigt dein Health Yards an, nimm stattdessen `distance=[Distanz] yd`; Momentum rechnet in Meter um.

Puls beim Schwimmen ist oft lückenhaft; fehlt er, bleibt das Feld in Momentum einfach leer.

### 9.4 Apple Watch als Quelle

Die Apple Watch schreibt **den ganzen Tag** Gehen-Distanzen nach Health, nicht nur während des Laufs. Ein Filter „Quelle ist Apple Watch“ würde deshalb auch Spaziergänge mitzählen. Zwei Möglichkeiten:

1. **Zeitfenster abfragen:** Vor Aktion 1 die Aktion **Nach Eingabe fragen** einfügen (Eingabetyp **Datum und Uhrzeit**, Frage: `Wann bist du losgelaufen?`), danach noch einmal für `Wann warst du fertig?`. In Aktion 1 statt „Startdatum ist heute“ die Filter **Startdatum ist nach [Eingabe 1]** und **Enddatum ist vor [Eingabe 2]** setzen.
2. Den Lauf zusätzlich mit **Strava** aufzeichnen bzw. Strava mit Health verbinden und Strava als Quelle filtern.

### 9.5 Ablauf nach dem Training

1. Kurzbefehl starten (Home-Bildschirm, Widget, Action-Taste oder „Hey Siri, Momentum Lauf“).
2. Momentum vom Home-Bildschirm öffnen → **Verlauf** → **+** (oben rechts) → **Aus Kurzbefehl einfügen**. Beim ersten Mal fragt iOS, ob Momentum die Zwischenablage lesen darf → **Einfügen erlauben**.
3. Momentum zeigt Distanz, Dauer, Pace und Puls an und schlägt das passende geplante Training des Tages vor. Werte prüfen → **Übernehmen** → kurz bewerten. Fertig.

**Nur wenn du Momentum in Safari statt als Home-Bildschirm-App nutzt:** Am Ende des Kurzbefehls zusätzlich die Aktionen **URL** (Eingabe: Text aus Aktion 14) und **URLs öffnen** anfügen. Dann öffnet sich der Import direkt.

### 9.6 Kurzbefehl schneller erreichbar machen

- **Home-Bildschirm:** Kurzbefehl öffnen → unten **Teilen**-Symbol → **Zum Home-Bildschirm** → Symbol/Name anpassen → **Hinzufügen**.
- **Widget:** Home-Bildschirm lange drücken → **Bearbeiten** → **Widget hinzufügen** → **Kurzbefehle** → Größe wählen → im Widget den Kurzbefehl bzw. Ordner auswählen.
- **Action-Taste** (iPhone 15 Pro und neuer): **Einstellungen → Action-Taste** → zu **Kurzbefehl** wischen → **Kurzbefehl auswählen** → „Momentum Lauf“.
- **Automatisch nach dem Watch-Training** (optional): Kurzbefehle-App → **Automation** → **+** → **Apple Watch-Training** (falls angeboten) → **Endet** → **Sofort ausführen** → Kurzbefehl „Momentum Lauf“. Danach liegt der Link bereits in der Zwischenablage, wenn du Momentum öffnest.

### 9.7 Kurzbefehl per iCloud-Link weitergeben

Ein fertiger Kurzbefehl lässt sich über **Teilen → iCloud-Link kopieren** als Link speichern (z. B. für ein zweites iPhone). Der Link enthält keine Gesundheitsdaten, nur die Aktionen. Beim Importieren fragt iOS die Health-Berechtigungen neu ab; prüfe danach in Aktion 1 den Quellen-Filter.
