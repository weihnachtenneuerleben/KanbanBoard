export type SocialPlatform = 'instagram' | 'tiktok' | 'linkedin' | 'facebook' | 'twitter' | 'youtube';

export type TaskStatus = 'backlog' | 'active';

export type Priority = 'low' | 'medium' | 'high';

export type Role = 'admin' | 'member';

// Entspricht einer Zeile in Supabase `profiles`
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  color: string;
  avatar?: string; // Public-URL des Profilbilds (Supabase Storage)
  settings?: UserSettings | null;
  createdAt: Date;
}

// Pro Nutzer gespeicherte Ansichts-Einstellungen (profiles.settings).
// Die Default-Ansicht liegt fest im Code (DEFAULT_VIEW_SETTINGS im Store).
export interface UserSettings {
  view?: ViewType;
  filter?: Filter;
  listGroupByAssignee?: boolean;
}

export interface Task {
  id: string;
  boardId: string;
  columnId?: string; // undefined = Backlog-Idee ohne Spalte
  status: TaskStatus;
  title: string;
  description: string; // HTML (Rich Text)
  postText?: string; // HTML (Rich Text)
  color?: string; // frei wählbare Task-Farbe
  priority: Priority;
  publishDate?: Date; // wann geht der Post live (Kalender)
  dueDate?: Date; // interne Deadline
  tags: string[];
  hashtags: string[];
  platforms: SocialPlatform[];
  mediaUrls: string[]; // Google-Drive-Links (Bilder/Audio)
  assigneeIds: string[];
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Column {
  id: string;
  boardId: string;
  title: string;
  color?: string;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface BoardSummary {
  id: string;
  title: string;
  description?: string;
}

export interface Board {
  id: string;
  title: string;
  description?: string;
  columns: Column[];
  tasks: Task[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Comment {
  id: string;
  taskId: string;
  authorId?: string;
  text: string;
  createdAt: Date;
}

export interface ProfileComment {
  id: string;
  profileId: string;
  authorId?: string;
  text: string;
  createdAt: Date;
}

export type ViewType = 'kanban' | 'calendar' | 'list' | 'backlog';

export interface Filter {
  searchQuery?: string;
  priorities?: Priority[];
  tags?: string[];
  assigneeIds?: string[];
  platforms?: SocialPlatform[];
  dateRange?: {
    start: Date;
    end: Date;
  }; // filtert auf publishDate
}
