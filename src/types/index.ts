export type SocialPlatform = 'instagram' | 'tiktok' | 'linkedin' | 'facebook' | 'twitter' | 'youtube';

export type TaskStatus = 'backlog' | 'active';

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string; // URL zu einem Avatar-Bild
  role?: string; // z.B. "Content Creator", "Manager", "Designer"
  color?: string; // Farbe für Avatar-Badge
  createdAt: Date;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  columnId: string;
  position: number;
  priority: 'low' | 'medium' | 'high';
  status: TaskStatus; // 'backlog' = im Backlog, 'active' = auf Kanban Board
  dueDate?: Date;
  publishDate?: Date; // Wann soll der Post veröffentlicht werden?
  createdAt: Date;
  updatedAt: Date;
  tags: string[];
  assigneeId?: string; // User ID
  platforms: SocialPlatform[]; // Welche Social Media Plattformen
  mediaUrls?: string[]; // Links zu Bildern/Videos
  postText?: string; // Der eigentliche Post-Text
  hashtags?: string[]; // Hashtags für den Post
}

export interface Column {
  id: string;
  title: string;
  position: number;
  color?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Board {
  id: string;
  title: string;
  description?: string;
  columns: Column[];
  tasks: Task[];
  users: User[];
  createdAt: Date;
  updatedAt: Date;
}

export type ViewType = 'kanban' | 'calendar' | 'list' | 'backlog';

export interface Filter {
  searchQuery?: string;
  priorities?: ('low' | 'medium' | 'high')[];
  tags?: string[];
  assigneeIds?: string[]; // User IDs
  platforms?: SocialPlatform[];
  dateRange?: {
    start: Date;
    end: Date;
  };
}
