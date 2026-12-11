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

## 8. GitHub-Token für die Synchronisation *(folgt in Phase 2)*

Die verschlüsselte Synchronisation zwischen iPhone, iPad und PC über ein privates GitHub-Gist kommt in Phase 2. Die Schritte zum Token werden dann hier ergänzt.

**Schon jetzt wichtig:** Einen GitHub-Token gibst du **niemals weiter** und fügst ihn **nie in Chats** (auch nicht bei Claude) ein. Er wird nur in der App auf deinem Gerät eingetragen.

---

## 9. Apple-Health-Import per Kurzbefehl *(folgt in Phase 2)*

Die Übernahme von Werten aus Apple Health (z. B. Distanz, Puls) über die Kurzbefehle-App kommt in Phase 2. Die Anleitung zum Kurzbefehl wird dann hier ergänzt.
