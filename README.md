# Social Media Management Board

Ein Social Media Management Tool für Teams — React, TypeScript, Tailwind CSS und Supabase als Backend (Auth, Datenbank, Realtime). Für die Planung, Organisation und Veröffentlichung von Social Media Content über mehrere Plattformen hinweg.

## Features

### Backend & Kollaboration
- **Supabase-Backend**: PostgreSQL, Row Level Security, Realtime — Änderungen sind sofort für alle Teammitglieder sichtbar
- **Live-Co-Editing (Google-Docs-artig)**: Post-Text und Notizen im Task-Dialog gleichzeitig bearbeiten — mit sichtbaren Cursorn samt Namen, Anwesenheitsanzeige im Dialog-Header und Autosave
- **Auth invite-only**: Kein Self-Signup; Nutzer werden im Supabase-Dashboard eingeladen (Passwort-Reset per E-Mail funktioniert)
- **Multi-Board**: Board-Umschalter im Header; das zweite Board sehen nur berechtigte Nutzer
- **Rollen**: `admin` und `member` (siehe [Berechtigungen](#berechtigungen))
- **Kommentare**: Kommentare an Tasks (alle) und Personen-Notizen an Profilen (nur Admins)
- **Pro Nutzer gespeicherte Ansicht**: Ansicht, Filter und Listen-Gruppierung werden pro Nutzer in Supabase gespeichert; „Zurück zum Standard" setzt auf die fest im Code definierte Default-Ansicht zurück

### Ansichten
- **Backlog**: Post-Ideen ohne Spalte sammeln, per Klick aufs Board schieben
- **Kanban-Board**: Spalten-Ansicht mit Drag & Drop — auch die Spalten selbst lassen sich per Drag & Drop umsortieren
- **Kalender**: Monats- und Tagesansicht auf Basis des Veröffentlichungsdatums (`publishDate`), inkl. Bereich „Ohne Termin"
- **Listen-Ansicht**: Tabellarisch, sortierbar, optional gruppiert nach zugewiesener Person (Arbeitslast-Übersicht)

### Tasks & Social Media
- **Multi-Platform**: Instagram, TikTok, LinkedIn, Facebook, Twitter/X, YouTube
- **Rich Text (Tiptap)**: Post-Text und Notizen/Beschreibung als formatierter Text, mit Zeichenzähler auf Klartext-Basis
- **Multi-Assignee**: Tasks können mehreren Personen zugewiesen werden
- **Zwei Datumsfelder**: `publishDate` (wann geht der Post live — steuert Kalender und Datumsfilter) und `dueDate` (interne Deadline)
- **Task-Farben**: Frei wählbare Farbe pro Task
- **Medien-Links via Google Drive**: Drive-Links werden direkt eingebettet, Audio-Dateien bekommen einen Player
- **Hashtags & Tags**: Getrennt verwaltet

### Filter & Suche
- Volltextsuche in Titel, Notizen und Post-Text
- Filter nach Priorität, Tags, Plattform, zugewiesener Person und Zeitraum (auf `publishDate`)
- Alle Filter kombinierbar, werden pro Nutzer gespeichert

## Setup

1. Dependencies installieren:
   ```bash
   pnpm install
   ```
2. `.env.local` im Projekt-Root anlegen:
   ```
   VITE_SUPABASE_URL=https://<projekt>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-key>
   ```
3. `supabase/schema.sql` im Supabase SQL Editor ausführen (legt Tabellen, RLS-Policies, RPCs und die Default-Boards an).
4. Signup deaktivieren und ersten Nutzer einladen:
   - Dashboard → Authentication → Sign In / Up → „Allow new users to sign up" **ausschalten**
   - Dashboard → Authentication → Users → „Invite user" — der **erste** eingeladene Nutzer wird automatisch Admin
5. Starten:
   ```bash
   pnpm dev
   ```
   Die App öffnet sich unter `http://localhost:5173`.

## Scripts

| Script | Zweck |
|---|---|
| `pnpm dev` | Development-Server (Vite) |
| `pnpm build` | Type-Check + Production-Build nach `dist/` |
| `pnpm preview` | Production-Build lokal testen |
| `pnpm lint` | ESLint (keine Warnungen erlaubt) |
| `pnpm test` | Vitest (Store-Tests) |

## Berechtigungen

- **member**: sieht die Boards, bei denen er in `board_members` eingetragen ist (Board 1 bekommt jeder automatisch beim ersten Login).
- **admin**: sieht alle Boards, kann Rollen ändern und Personen-Notizen an Profilen lesen/schreiben.
- **Rollen ändern**: über die Team-Verwaltung in der UI (ruft die RPC `set_user_role` auf — nur Admins dürfen das, erzwungen in der Datenbank).
- **Board-2-Zugriff für Member**: per SQL im Supabase-Dashboard einen `board_members`-Eintrag anlegen:
  ```sql
  insert into board_members (board_id, user_id)
  values ('<board-id>', '<user-id>');
  ```
  Board-IDs stehen in `boards`, User-IDs in `profiles`.

## Technologie-Stack

- **React 18** + **TypeScript** — UI
- **Vite** — Build Tool & Dev Server
- **Supabase** — Auth, PostgreSQL, Row Level Security, Realtime
- **Tailwind CSS** — Styling
- **Zustand** — State Management
- **dnd-kit** — Drag & Drop
- **Tiptap** — Rich-Text-Editor
- **date-fns** — Datums-Handling
- **Lucide React** — Icons
- **Vitest** — Tests

## Projekt-Struktur

```
src/
├── components/
│   ├── BacklogView.tsx          # Backlog-Ansicht
│   ├── KanbanBoard.tsx          # Kanban-Board (inkl. Spalten-Reorder)
│   ├── KanbanColumn.tsx         # Einzelne Spalte
│   ├── CalendarView.tsx         # Kalender (Monat/Tag, "Ohne Termin")
│   ├── ListView.tsx             # Liste (optional nach Person gruppiert)
│   ├── AddTaskModal.tsx         # Post erstellen
│   ├── EditTaskModal.tsx        # Post bearbeiten (inkl. Kommentare)
│   ├── RichTextEditor.tsx       # Tiptap-Editor
│   ├── LoginScreen.tsx          # Login / Passwort-Reset
│   ├── UserManagement.tsx       # Team, Rollen, Personen-Notizen
│   ├── FilterBar.tsx            # Filter & Suche
│   ├── Header.tsx               # Navigation & Board-Umschalter
│   └── ...
├── store/
│   ├── useBoardStore.ts         # Zustand-Store (Auth, Boards, Tasks, Ansicht)
│   └── useBoardStore.test.ts    # Store-Tests (Vitest)
├── services/
│   ├── supabase.ts              # Supabase-Client
│   └── repo.ts                  # Repository (Queries, Realtime, RPCs)
├── types/
│   └── index.ts                 # TypeScript-Typen
├── utils.ts                     # htmlToText, driveDirectUrl, isAudioUrl, ...
├── App.tsx
└── main.tsx
supabase/
└── schema.sql                   # Tabellen, RLS, RPCs, Seed-Daten
public/
└── _redirects                   # SPA-Fallback für Netlify
```

## Deployment (Netlify)

1. Repo in Netlify verbinden
2. Build-Command: `pnpm build`, Publish-Directory: `dist`
3. Environment-Variablen setzen: `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY`
4. `public/_redirects` liegt im Repo — der SPA-Fallback funktioniert damit ohne weitere Konfiguration

**Hinweis Supabase Free Tier**: Das Projekt pausiert nach ca. einer Woche Inaktivität. Dann im Supabase-Dashboard das Projekt wieder aufwecken („Restore project").

## Lizenz

MIT
