# Social Media Management Board

Ein vollwertiges Social Media Management Tool für Teams, entwickelt mit React, TypeScript und Tailwind CSS. Perfekt für die Planung, Organisation und Veröffentlichung von Social Media Content über mehrere Plattformen hinweg.

## Features

### Ansichten
- **Backlog**: Sammlung aller Post-Ideen ohne Zuweisung oder Fortschritt
- **Kanban-Board**: Klassische Spalten-Ansicht für aktive Posts mit Drag & Drop
- **Kalender**: Zeitliche Übersicht nach Veröffentlichungsdatum
- **Listen-Ansicht**: Tabellarische Darstellung mit Sortierung

### Social Media Funktionen
- **Multi-Platform Support**: Instagram, TikTok, LinkedIn, Facebook, Twitter/X, YouTube
- **Post-Text**: Direkter Post-Text mit Zeichenzähler
- **Hashtags**: Separate Hashtag-Verwaltung
- **Veröffentlichungsdatum**: Genaue Planung mit Datum und Uhrzeit
- **Medien-Links**: URLs zu Bildern/Videos für jeden Post
- **Platform-Badges**: Visuelle Kennzeichnung der Zielplattformen

### Team-Management
- **User-Verwaltung**: 
  - Team-Mitglieder anlegen, bearbeiten und löschen
  - Profile mit Name, E-Mail und Rolle
  - Farbige Avatars für visuelle Unterscheidung
  - User-Dropdown in allen Task-Formularen
- **Zuweisungen**: 
  - Posts einzelnen Team-Mitgliedern zuweisen
  - User-Avatars in allen Ansichten sichtbar
  - Filter nach zugewiesenen Personen

### Workflow-Management
- **Backlog-System**: 
  - Ideen sammeln ohne sofortige Zuweisung
  - Mit einem Klick ins Kanban-Board verschieben
  - Nur aktive Posts erscheinen auf dem Board
- **Status-Tracking**: Automatische Unterscheidung zwischen Backlog und aktiven Posts
- **Team-Kollaboration**: Echtzeit-Updates bei Backend-Integration
- **Prioritäten**: Niedrig, Mittel, Hoch

### Spalten-Management
- Vordefinierte Spalten für Social Media Workflow:
  - Idee
  - In Bearbeitung
  - Review
  - Bereit zum Posten
  - Veröffentlicht
- Spalten anpassbar (erstellen, bearbeiten, löschen, umbenennen)
- Farben für visuelle Unterscheidung

### Filter & Suche
- Volltextsuche in Titel, Beschreibung und Post-Text
- Filter nach Priorität
- Filter nach Tags
- Filter nach Social Media Plattform
- Filter nach zugewiesenen Team-Mitgliedern
- Alle Filter kombinierbar

### Datenspeicherung & Echtzeit-Kollaboration
- **Aktuell**: LocalStorage (Daten bleiben im Browser)
- **Vorbereitet für Echtzeit-Updates**: 
  - Firebase Realtime Database Adapter (mit Code-Beispielen)
  - Supabase Realtime Adapter (mit Code-Beispielen)
  - Wenn Backend aktiviert: **Alle Änderungen werden sofort für alle Teammitglieder sichtbar!**

## Installation

```bash
# Dependencies installieren
npm install

# Development-Server starten
npm run dev

# Production-Build erstellen
npm run build

# Production-Build testen
npm run preview
```

Die App öffnet sich unter `http://localhost:5173`

## Technologie-Stack

- **React 18** - UI Framework
- **TypeScript** - Type Safety
- **Vite** - Build Tool & Dev Server
- **Tailwind CSS** - Styling
- **Zustand** - State Management
- **dnd-kit** - Drag & Drop
- **date-fns** - Datums-Handling
- **Lucide React** - Icons

## Projekt-Struktur

```
src/
├── components/          # React-Komponenten
│   ├── BacklogView.tsx          # Backlog-Ansicht
│   ├── KanbanBoard.tsx          # Kanban-Board
│   ├── CalendarView.tsx         # Kalender
│   ├── ListView.tsx             # Listen-Ansicht
│   ├── SocialPlatformBadge.tsx  # Platform-Icons
│   ├── AddTaskModal.tsx         # Post erstellen
│   ├── EditTaskModal.tsx        # Post bearbeiten
│   ├── Header.tsx               # Navigation
│   ├── FilterBar.tsx            # Filter & Suche
│   └── ...
├── store/              # Zustand State Management
│   └── useBoardStore.ts
├── services/           # Storage-Abstraktionsschicht
│   ├── storage.ts              # LocalStorage (aktiv)
│   ├── firebaseAdapter.ts      # Firebase Realtime (Beispiel)
│   └── supabaseAdapter.ts      # Supabase Realtime (Beispiel)
├── types/              # TypeScript Types
│   └── index.ts
├── App.tsx             # Haupt-App-Komponente
└── main.tsx            # Entry Point
```

## Backend-Integration für Echtzeit-Kollaboration

### Option 1: Firebase Realtime Database

**Vorteile:**
- Echtzeit-Updates out of the box
- Einfach zu konfigurieren
- Kostenloser Tier verfügbar

**Setup:**
1. Siehe detaillierte Anleitung in `src/services/firebaseAdapter.ts`
2. `npm install firebase`
3. Firebase-Projekt erstellen und Config in .env eintragen
4. In `src/services/storage.ts`: `export const storageAdapter = new FirebaseAdapter()`

**Echtzeit-Feature:**
```typescript
// Automatische Updates wenn andere Teammitglieder etwas ändern
subscribeToBoard(boardId, (updatedBoard) => {
  // Board wird automatisch aktualisiert!
});
```

### Option 2: Supabase Realtime

**Vorteile:**
- PostgreSQL Backend (sehr robust)
- Row Level Security
- Kostenloser Tier verfügbar
- Open Source

**Setup:**
1. Siehe detaillierte Anleitung in `src/services/supabaseAdapter.ts`
2. `npm install @supabase/supabase-js`
3. Supabase-Projekt erstellen und Datenbank-Schema anlegen
4. Config in .env eintragen
5. In `src/services/storage.ts`: `export const storageAdapter = new SupabaseAdapter()`

**Echtzeit-Feature:**
```typescript
// Ändert User A die Beschreibung, sieht User B es sofort!
channel.on('postgres_changes', { ... }, (payload) => {
  // Automatisches Update!
});
```

### Option 3: Eigener Server

Implementiere das `StorageAdapter` Interface für deine eigene API:

```typescript
class CustomApiAdapter implements StorageAdapter {
  async getBoard(boardId: string): Promise<Board | null> {
    const response = await fetch(`/api/boards/${boardId}`);
    return response.json();
  }
  
  async saveBoard(board: Board): Promise<void> {
    await fetch(`/api/boards/${board.id}`, {
      method: 'PUT',
      body: JSON.stringify(board),
    });
  }
  
  // WebSocket für Echtzeit-Updates
  subscribeToBoard(boardId: string, callback: Function) {
    const ws = new WebSocket(`ws://your-server/boards/${boardId}`);
    ws.onmessage = (event) => callback(JSON.parse(event.data));
    return () => ws.close();
  }
}
```

## Verwendung

### Team-Management

1. **Team-Mitglieder anlegen**
   - Klicke auf "Team (N)" Button im Header
   - Klicke "Neues Team-Mitglied hinzufügen"
   - Name, E-Mail und Rolle eingeben
   - Wähle eine Avatar-Farbe
   - Das System startet mit 2 Beispiel-Usern

2. **User zuweisen**
   - Beim Erstellen oder Bearbeiten eines Posts
   - Dropdown "Zugewiesen an" mit allen Team-Mitgliedern
   - User-Avatar erscheint dann auf dem Task in allen Ansichten

### Workflow für Social Media Posts

1. **Ideen sammeln im Backlog**
   - Klicke auf "Neue Post-Idee" im Backlog
   - Gib Titel, Post-Text, Hashtags ein
   - Wähle Zielplattformen (Instagram, TikTok, etc.)
   - Optional: Weise direkt einem Team-Mitglied zu
   - Idee bleibt im Backlog bis sie bereit ist

2. **Post aktivieren**
   - Klicke auf Play-Button bei einer Idee
   - Post erscheint automatisch in der ersten Spalte des Kanban-Boards
   - Weise Teammitglied zu falls noch nicht geschehen

3. **Durch Workflow bewegen**
   - Drag & Drop zwischen Spalten (Idee → In Bearbeitung → Review → Bereit → Veröffentlicht)
   - Setze Veröffentlichungsdatum
   - Team sieht alle Änderungen (mit Backend) in Echtzeit
   - User-Avatare zeigen wer woran arbeitet

4. **Planung im Kalender**
   - Kalender-Ansicht zeigt alle Posts nach Veröffentlichungsdatum
   - Farbcodierung nach Priorität
   - Schneller Überblick über kommende Posts

5. **Übersicht in der Liste**
   - Alle Posts in tabellarischer Form mit User-Avataren
   - Sortieren nach Datum, Priorität, Spalte
   - Filtern nach Plattform, Tags, Priorität, zugewiesenen Personen

## Lizenz

MIT
