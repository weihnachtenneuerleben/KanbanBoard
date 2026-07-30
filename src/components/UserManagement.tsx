import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import {
  X,
  Pencil,
  Trash2,
  Users as UsersIcon,
  MessageSquare,
  ChevronDown,
} from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import { ProfileComment, Role, User } from '../types';
import * as repo from '../services/repo';
import { downscaleImage } from '../utils';
import UserAvatar from './UserAvatar';

interface UserManagementProps {
  onClose: () => void;
}

// Admin-Notizen zu einem Profil — lädt beim Aufklappen.
function ProfileNotes({ userId }: { userId: string }) {
  const { currentUser, getUser } = useBoardStore();
  const [comments, setComments] = useState<ProfileComment[]>([]);
  const [text, setText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    repo
      .fetchProfileComments(userId)
      .then(list => {
        if (!cancelled) setComments(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Notizen laden fehlgeschlagen');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !currentUser) return;
    try {
      const comment = await repo.addProfileComment(userId, currentUser.id, text.trim());
      setComments(prev => [...prev, comment]);
      setText('');
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Notiz speichern fehlgeschlagen');
    }
  };

  const handleDelete = async (commentId: string) => {
    try {
      await repo.deleteProfileComment(commentId);
      setComments(prev => prev.filter(c => c.id !== commentId));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Notiz löschen fehlgeschlagen');
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-400">Nur für Admins sichtbar.</p>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {isLoading ? (
        <p className="text-sm text-gray-400">Notizen werden geladen …</p>
      ) : comments.length === 0 ? (
        <p className="text-sm text-gray-400">Noch keine Notizen.</p>
      ) : (
        <div className="space-y-2">
          {comments.map(comment => (
            <div key={comment.id} className="flex items-start justify-between gap-2 bg-white border border-gray-200 rounded-lg p-3">
              <div className="min-w-0">
                <div className="text-xs text-gray-500 mb-1">
                  <span className="font-medium text-gray-700">
                    {getUser(comment.authorId ?? '')?.name ?? 'Unbekannt'}
                  </span>{' '}
                  · {format(comment.createdAt, 'dd.MM.yyyy HH:mm')}
                </div>
                <p className="text-sm text-gray-800 whitespace-pre-wrap break-words">{comment.text}</p>
              </div>
              <button
                onClick={() => void handleDelete(comment.id)}
                className="p-1.5 hover:bg-red-100 rounded-lg transition-colors shrink-0"
                title="Notiz löschen"
              >
                <Trash2 className="w-4 h-4 text-red-600" />
              </button>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          type="text"
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Notiz hinzufügen …"
          className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Senden
        </button>
      </form>
    </div>
  );
}

export default function UserManagement({ onClose }: UserManagementProps) {
  const { users, currentUser, updateProfile, setUserRole } = useBoardStore();
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#3b82f6');
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  if (!currentUser) return null;
  const isAdmin = currentUser.role === 'admin';

  const handleStartEdit = (user: User) => {
    setEditingUser(user);
    setName(user.name);
    setColor(user.color || '#3b82f6');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !name.trim()) return;
    updateProfile(editingUser.id, { name: name.trim(), color });
    setEditingUser(null);
  };

  // Die Storage-Policy erlaubt nur die eigene Datei — deshalb gibt es den
  // Upload nur im eigenen Profil, auch für Admins.
  const handleAvatarUpload = async (file: File) => {
    setAvatarUploading(true);
    setAvatarError(null);
    try {
      const blob = await downscaleImage(file);
      const url = await repo.uploadAvatar(currentUser.id, blob);
      updateProfile(currentUser.id, { avatar: url });
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Upload fehlgeschlagen');
    } finally {
      setAvatarUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white h-full w-full max-w-none rounded-none m-0 p-4 overflow-y-auto sm:h-auto sm:max-h-[90vh] sm:rounded-lg sm:max-w-3xl sm:m-4 sm:p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <UsersIcon className="w-6 h-6 text-gray-700" />
            <h2 className="text-2xl font-semibold">Team-Mitglieder</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-6 px-4 py-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
          Neue Mitglieder lädt ein Admin im Supabase-Dashboard ein (Authentication → Users →
          Invite user).
        </div>

        {editingUser && (
          <form
            onSubmit={handleSubmit}
            className="mb-6 p-4 bg-gray-50 rounded-lg border-2 border-blue-200"
          >
            <h3 className="font-semibold mb-4">Profil bearbeiten</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Max Mustermann"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Avatar-Farbe
                </label>
                <input
                  type="color"
                  value={color}
                  onChange={e => setColor(e.target.value)}
                  className="w-full h-10 border border-gray-300 rounded-lg cursor-pointer"
                />
              </div>

              {editingUser.id === currentUser.id && (
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Profilbild
                  </label>
                  <div className="flex items-center gap-3">
                    <UserAvatar user={currentUser} size="lg" />
                    <label className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer text-sm">
                      {avatarUploading ? 'Lädt hoch…' : 'Bild wählen'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={avatarUploading}
                        onChange={e => {
                          const file = e.target.files?.[0];
                          if (file) void handleAvatarUpload(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <span className="text-xs text-gray-500">
                      Wird auf 256 px verkleinert und sofort gespeichert.
                    </span>
                  </div>
                  {avatarError && <p className="text-sm text-red-600 mt-2">{avatarError}</p>}
                </div>
              )}
            </div>

            <div className="flex gap-3 mt-4">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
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
        )}

        <div className="space-y-3">
          {users.map(user => {
            const isSelf = user.id === currentUser.id;
            const isExpanded = expandedUserId === user.id;
            return (
              <div
                key={user.id}
                className="bg-white border border-gray-200 rounded-lg hover:border-gray-300 transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <UserAvatar user={user} size="lg" />
                    <div className="min-w-0">
                      <h3 className="font-semibold text-gray-900 truncate">{user.name}</h3>
                      <p className="text-sm text-gray-600 truncate">{user.email}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {user.role === 'admin' ? 'Admin' : 'Mitglied'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isAdmin && (
                      <select
                        value={user.role}
                        onChange={e => setUserRole(user.id, e.target.value as Role)}
                        disabled={isSelf}
                        title={
                          isSelf ? 'Eigene Rolle kann nicht geändert werden' : 'Rolle ändern'
                        }
                        className="px-2 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <option value="member">Mitglied</option>
                        <option value="admin">Admin</option>
                      </select>
                    )}
                    {(isAdmin || isSelf) && (
                      <button
                        onClick={() => handleStartEdit(user)}
                        className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                        title="Bearbeiten"
                      >
                        <Pencil className="w-4 h-4 text-gray-600" />
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        onClick={() => setExpandedUserId(isExpanded ? null : user.id)}
                        className="p-2 hover:bg-gray-100 rounded-lg transition-colors flex items-center gap-1"
                        title="Personen-Notizen"
                      >
                        <MessageSquare className="w-4 h-4 text-gray-600" />
                        <ChevronDown
                          className={`w-3 h-3 text-gray-600 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        />
                      </button>
                    )}
                  </div>
                </div>

                {isAdmin && isExpanded && (
                  <div className="border-t border-gray-200 p-4 bg-gray-50 rounded-b-lg">
                    <ProfileNotes userId={user.id} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
