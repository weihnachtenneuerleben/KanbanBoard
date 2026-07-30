import { useEffect, useRef, useState } from 'react';
import {
  LayoutGrid,
  Calendar,
  List,
  Pencil,
  Inbox,
  Users,
  ChevronDown,
  LogOut,
  RotateCcw,
  KeyRound,
} from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import { ViewType } from '../types';
import UserManagement from './UserManagement';
import UserAvatar from './UserAvatar';

export default function Header() {
  const {
    currentBoard,
    boards,
    currentUser,
    users,
    currentView,
    setView,
    selectBoard,
    updateBoardTitle,
    resetViewSettings,
    signOut,
    updatePassword,
  } = useBoardStore();
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [showUserManagement, setShowUserManagement] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [title, setTitle] = useState(currentBoard?.title || '');
  const menuRef = useRef<HTMLDivElement>(null);

  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    if (!showUserMenu) return;
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [showUserMenu]);

  const handleSaveTitle = () => {
    if (title.trim()) {
      updateBoardTitle(title.trim());
    }
    setIsEditingTitle(false);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setPasswordError('Mindestens 8 Zeichen.');
      return;
    }
    const message = await updatePassword(newPassword);
    if (message) {
      setPasswordError(message);
    } else {
      setShowPasswordModal(false);
      setNewPassword('');
      setPasswordError(null);
    }
  };

  const views: { type: ViewType; icon: typeof LayoutGrid; label: string }[] = [
    { type: 'backlog', icon: Inbox, label: 'Backlog' },
    { type: 'kanban', icon: LayoutGrid, label: 'Kanban' },
    { type: 'calendar', icon: Calendar, label: 'Kalender' },
    { type: 'list', icon: List, label: 'Liste' },
  ];

  return (
    <header className="bg-white border-b border-gray-200 px-3 sm:px-6 py-3 sm:py-4">
      <div className="flex flex-wrap items-center gap-x-2 sm:gap-x-4 gap-y-3">
        <div className="flex items-center gap-2 sm:gap-4 flex-1 min-w-0">
          {boards.length > 1 && (
            <div className="relative min-w-0 shrink">
              <select
                value={currentBoard?.id || ''}
                onChange={e => void selectBoard(e.target.value)}
                className="w-full truncate appearance-none pl-3 pr-8 py-2 border border-gray-300 rounded-lg text-sm font-medium bg-white hover:bg-gray-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
                title="Board wechseln"
              >
                {boards.map(board => (
                  <option key={board.id} value={board.id}>
                    {board.title}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-gray-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}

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
              className="flex-1 min-w-0 text-lg sm:text-2xl font-bold text-gray-800 border-b-2 border-blue-500 outline-none bg-transparent"
              autoFocus
            />
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-lg sm:text-2xl font-bold text-gray-800 truncate">
                {currentBoard?.title || 'Kanban Board'}
              </h1>
              {isAdmin && currentBoard && (
                <button
                  onClick={() => {
                    setTitle(currentBoard.title);
                    setIsEditingTitle(true);
                  }}
                  className="p-2 shrink-0 hover:bg-gray-100 rounded transition-colors"
                >
                  <Pencil className="w-4 h-4 text-gray-500" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* ponytail: display:contents statt DOM-Umbau — Kinder nehmen am äußeren flex-wrap teil, Desktop bleibt identisch */}
        <div className="contents">
          <button
            onClick={() => setShowUserManagement(true)}
            className="flex items-center gap-2 px-3 sm:px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            title="Team-Mitglieder"
          >
            <Users className="w-4 h-4" />
            <span className="text-sm font-medium">
              <span className="hidden sm:inline">Team (</span>
              {users.length}
              <span className="hidden sm:inline">)</span>
            </span>
          </button>

          <div className="order-last w-full sm:order-none sm:w-auto flex bg-gray-100 rounded-lg p-1">
            {views.map(({ type, icon: Icon, label }) => (
              <button
                key={type}
                onClick={() => setView(type)}
                className={`flex flex-1 sm:flex-initial items-center justify-center gap-2 px-4 py-2 rounded-md transition-colors ${
                  currentView === type
                    ? 'bg-white shadow-sm text-blue-600'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-sm font-medium hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          {currentUser && (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-1 p-1 hover:bg-gray-100 rounded-lg transition-colors"
                title={currentUser.name}
              >
                <UserAvatar user={currentUser} size="md" />
                <ChevronDown className="w-4 h-4 text-gray-500" />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-1 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-20">
                  <div className="px-4 py-3 border-b border-gray-100">
                    <p className="font-medium text-gray-900">{currentUser.name}</p>
                    <p className="text-xs text-gray-500">{currentUser.email}</p>
                    <p className="text-xs text-gray-400 mt-1">
                      {currentUser.role === 'admin' ? 'Admin' : 'Mitglied'}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      resetViewSettings();
                      setShowUserMenu(false);
                    }}
                    className="w-full flex items-center gap-2 px-4 py-2 hover:bg-gray-50 text-left text-sm"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Ansicht auf Standard zurücksetzen
                  </button>
                  <button
                    onClick={() => {
                      setShowPasswordModal(true);
                      setShowUserMenu(false);
                    }}
                    className="w-full flex items-center gap-2 px-4 py-2 hover:bg-gray-50 text-left text-sm"
                  >
                    <KeyRound className="w-4 h-4" />
                    Passwort ändern
                  </button>
                  <button
                    onClick={() => void signOut()}
                    className="w-full flex items-center gap-2 px-4 py-2 hover:bg-gray-50 text-left text-sm text-red-600 border-t border-gray-100"
                  >
                    <LogOut className="w-4 h-4" />
                    Abmelden
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {showUserManagement && (
        <UserManagement onClose={() => setShowUserManagement(false)} />
      )}

      {showPasswordModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-full max-w-sm p-6 m-4">
            <h2 className="text-lg font-semibold mb-4">Passwort ändern</h2>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <input
                type="password"
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="Neues Passwort (min. 8 Zeichen)"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
                required
              />
              {passwordError && <p className="text-sm text-red-600">{passwordError}</p>}
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordModal(false);
                    setNewPassword('');
                    setPasswordError(null);
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Speichern
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </header>
  );
}
