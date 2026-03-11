import { useState } from 'react';
import { LayoutGrid, Calendar, List, Pencil, Inbox, Users } from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import { ViewType } from '../types';
import UserManagement from './UserManagement';

export default function Header() {
  const { currentBoard, currentView, setView, updateBoardTitle } = useBoardStore();
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [showUserManagement, setShowUserManagement] = useState(false);
  const [title, setTitle] = useState(currentBoard?.title || '');

  const handleSaveTitle = () => {
    if (title.trim()) {
      updateBoardTitle(title.trim());
    }
    setIsEditingTitle(false);
  };

  const views: { type: ViewType; icon: typeof LayoutGrid; label: string }[] = [
    { type: 'backlog', icon: Inbox, label: 'Backlog' },
    { type: 'kanban', icon: LayoutGrid, label: 'Kanban' },
    { type: 'calendar', icon: Calendar, label: 'Kalender' },
    { type: 'list', icon: List, label: 'Liste' },
  ];

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          {isEditingTitle ? (
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={handleSaveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveTitle();
                if (e.key === 'Escape') {
                  setTitle(currentBoard?.title || '');
                  setIsEditingTitle(false);
                }
              }}
              className="text-2xl font-bold text-gray-800 border-b-2 border-blue-500 outline-none bg-transparent"
              autoFocus
            />
          ) : (
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-800">
                {currentBoard?.title || 'Kanban Board'}
              </h1>
              <button
                onClick={() => {
                  setTitle(currentBoard?.title || '');
                  setIsEditingTitle(true);
                }}
                className="p-1 hover:bg-gray-100 rounded transition-colors"
              >
                <Pencil className="w-4 h-4 text-gray-500" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowUserManagement(true)}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            title="Team-Mitglieder verwalten"
          >
            <Users className="w-4 h-4" />
            <span className="text-sm font-medium">Team ({currentBoard?.users.length || 0})</span>
          </button>

          <div className="flex bg-gray-100 rounded-lg p-1">
            {views.map(({ type, icon: Icon, label }) => (
              <button
                key={type}
                onClick={() => setView(type)}
                className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors ${
                  currentView === type
                    ? 'bg-white shadow-sm text-blue-600'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-sm font-medium">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {showUserManagement && (
        <UserManagement onClose={() => setShowUserManagement(false)} />
      )}
    </header>
  );
}
