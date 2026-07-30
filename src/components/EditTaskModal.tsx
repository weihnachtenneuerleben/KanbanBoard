import { useEffect, useState } from 'react';
import { X, Trash2, ArrowLeft, Play } from 'lucide-react';
import { format } from 'date-fns';
import { Comment, Priority, Task, SocialPlatform } from '../types';
import { useBoardStore } from '../store/useBoardStore';
import * as repo from '../services/repo';
import {
  driveDirectUrl,
  htmlToText,
  isAudioUrl,
  isDriveUrl,
  isSafeHttpUrl,
  parseLocalDate,
  PRESET_COLORS,
} from '../utils';
import SocialPlatformBadge from './SocialPlatformBadge';
import RichTextEditor from './RichTextEditor';

const ALL_PLATFORMS: SocialPlatform[] = [
  'instagram',
  'tiktok',
  'linkedin',
  'facebook',
  'twitter',
  'youtube',
];

interface EditTaskModalProps {
  task: Task;
  onClose: () => void;
}

const COMMENTS_LOAD_ERROR = 'Kommentare konnten nicht geladen werden';

// Vergleichshelfer für den Update-Diff (nur geänderte Felder schicken)
const sameDate = (a: Date | undefined, b: Date | undefined) =>
  (a?.getTime() ?? null) === (b?.getTime() ?? null);
const sameArray = (a: readonly string[], b: readonly string[]) =>
  JSON.stringify(a) === JSON.stringify(b);

export default function EditTaskModal({ task, onClose }: EditTaskModalProps) {
  const { updateTask, deleteTask, moveTaskToBacklog, users, currentUser, getUser, realtimeTick } =
    useBoardStore();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [postText, setPostText] = useState(task.postText || '');
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [publishDate, setPublishDate] = useState(
    task.publishDate ? format(task.publishDate, "yyyy-MM-dd'T'HH:mm") : ''
  );
  const [dueDate, setDueDate] = useState(task.dueDate ? format(task.dueDate, 'yyyy-MM-dd') : '');
  const [tags, setTags] = useState(task.tags.join(', '));
  const [hashtags, setHashtags] = useState(task.hashtags.join(', '));
  const [assigneeIds, setAssigneeIds] = useState<string[]>(task.assigneeIds);
  const [platforms, setPlatforms] = useState<SocialPlatform[]>(task.platforms);
  const [color, setColor] = useState<string | undefined>(task.color);
  const [mediaUrls, setMediaUrls] = useState<string[]>(task.mediaUrls);
  const [mediaInput, setMediaInput] = useState('');
  const [mediaError, setMediaError] = useState<string | null>(null);
  // Drive-Links, für die der Audio-Player eingeblendet ist
  const [openAudioUrls, setOpenAudioUrls] = useState<Set<string>>(new Set());

  // Kommentare
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);

  // realtimeTick als Dependency: Kommentare anderer Nutzer erscheinen auch bei
  // offenem Modal. Eingabetext bleibt unberührt; Sende-Fehler werden nicht überschrieben.
  useEffect(() => {
    repo
      .fetchComments(task.id)
      .then(loaded => {
        setComments(loaded);
        setCommentError(prev => (prev === COMMENTS_LOAD_ERROR ? null : prev));
      })
      .catch(() => setCommentError(prev => prev ?? COMMENTS_LOAD_ERROR));
  }, [task.id, realtimeTick]);

  const togglePlatform = (platform: SocialPlatform) => {
    setPlatforms(prev =>
      prev.includes(platform) ? prev.filter(p => p !== platform) : [...prev, platform]
    );
  };

  const toggleAssignee = (userId: string) => {
    setAssigneeIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const addMediaUrl = () => {
    const url = mediaInput.trim();
    if (!url) return;
    // javascript:-URLs in href/src wären Stored XSS — nur http(s) zulassen
    if (!isSafeHttpUrl(url)) {
      setMediaError('Nur http(s)-Links sind erlaubt.');
      return;
    }
    setMediaError(null);
    setMediaUrls(prev => [...prev, url]);
    setMediaInput('');
  };

  const toggleAudio = (url: string) => {
    setOpenAudioUrls(prev => {
      const next = new Set(prev);
      if (next.has(url)) {
        next.delete(url);
      } else {
        next.add(url);
      }
      return next;
    });
  };

  const handleAddComment = async () => {
    const text = newComment.trim();
    if (!text || !currentUser) return;
    try {
      const comment = await repo.addComment(task.id, currentUser.id, text);
      setComments(prev => [...prev, comment]);
      setNewComment('');
      setCommentError(null);
    } catch {
      setCommentError('Kommentar konnte nicht gespeichert werden');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await repo.deleteComment(commentId);
      setComments(prev => prev.filter(c => c.id !== commentId));
      setCommentError(null);
    } catch {
      setCommentError('Kommentar konnte nicht gelöscht werden');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) return;

    // Nur geänderte Felder schicken — der komplette Snapshot würde parallele
    // Änderungen anderer Nutzer überschreiben (Last-Write-Wins über alle Felder).
    const updates: Partial<Task> = {};
    const newTitle = title.trim();
    if (newTitle !== task.title) updates.title = newTitle;
    if (description !== task.description) updates.description = description;
    const newPostText = postText || undefined;
    if (newPostText !== (task.postText || undefined)) updates.postText = newPostText;
    if (priority !== task.priority) updates.priority = priority;
    if (color !== task.color) updates.color = color;
    const newPublishDate = publishDate ? new Date(publishDate) : undefined;
    if (!sameDate(newPublishDate, task.publishDate)) updates.publishDate = newPublishDate;
    const newDueDate = dueDate ? parseLocalDate(dueDate) : undefined;
    if (!sameDate(newDueDate, task.dueDate)) updates.dueDate = newDueDate;
    const newTags = tags.split(',').map(tag => tag.trim()).filter(Boolean);
    if (!sameArray(newTags, task.tags)) updates.tags = newTags;
    const newHashtags = hashtags
      .split(',')
      .map(tag => tag.trim().replace('#', ''))
      .filter(Boolean);
    if (!sameArray(newHashtags, task.hashtags)) updates.hashtags = newHashtags;
    if (!sameArray(platforms, task.platforms)) updates.platforms = platforms;
    if (!sameArray(mediaUrls, task.mediaUrls)) updates.mediaUrls = mediaUrls;
    // Reihenfolge egal — sortiert vergleichen, spart unnötiges delete/insert der Zuweisungen
    if (!sameArray([...assigneeIds].sort(), [...task.assigneeIds].sort())) {
      updates.assigneeIds = assigneeIds;
    }

    if (Object.keys(updates).length > 0) {
      updateTask(task.id, updates);
    }
    onClose();
  };

  const handleDelete = () => {
    if (confirm(`Post "${task.title}" wirklich löschen?`)) {
      deleteTask(task.id);
      onClose();
    }
  };

  const handleMoveToBacklog = () => {
    if (confirm(`Post "${task.title}" zurück ins Backlog verschieben?`)) {
      moveTaskToBacklog(task.id);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
      <div className="bg-white rounded-lg w-full max-w-2xl p-6 m-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Post bearbeiten</h2>
          <div className="flex gap-2">
            {task.status === 'active' && (
              <button
                onClick={handleMoveToBacklog}
                className="p-1 hover:bg-orange-100 text-orange-600 rounded transition-colors"
                title="Zurück ins Backlog"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <button
              onClick={handleDelete}
              className="p-1 hover:bg-red-100 text-red-600 rounded transition-colors"
              title="Post löschen"
            >
              <Trash2 className="w-5 h-5" />
            </button>
            <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="max-h-[80vh] overflow-y-auto pr-2">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Titel *</label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Plattformen * (mindestens eine auswählen)
                </label>
                <div className="flex flex-wrap gap-2">
                  {ALL_PLATFORMS.map(platform => (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => togglePlatform(platform)}
                      className={`transition-opacity ${
                        platforms.includes(platform)
                          ? 'opacity-100'
                          : 'opacity-40 hover:opacity-70'
                      }`}
                    >
                      <SocialPlatformBadge platform={platform} size="md" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Post-Text</label>
                <RichTextEditor
                  value={postText}
                  onChange={setPostText}
                  placeholder="Der Text, der gepostet werden soll..."
                  minRows={4}
                />
                <p className="text-xs text-gray-500 mt-1">{htmlToText(postText).length} Zeichen</p>
              </div>

              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Interne Notizen
                </label>
                <RichTextEditor value={description} onChange={setDescription} minRows={2} />
              </div>

              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Hashtags (kommagetrennt, ohne #)
                </label>
                <input
                  type="text"
                  value={hashtags}
                  onChange={e => setHashtags(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Veröffentlichungsdatum
                </label>
                <input
                  type="datetime-local"
                  value={publishDate}
                  onChange={e => setPublishDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Deadline (intern)
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Priorität</label>
                <select
                  value={priority}
                  onChange={e => setPriority(e.target.value as Priority)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="low">Niedrig</option>
                  <option value="medium">Mittel</option>
                  <option value="high">Hoch</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tags (kommagetrennt)
                </label>
                <input
                  type="text"
                  value={tags}
                  onChange={e => setTags(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Zugewiesen an
                </label>
                <div className="flex flex-wrap gap-2">
                  {users.map(user => {
                    const selected = assigneeIds.includes(user.id);
                    return (
                      <button
                        key={user.id}
                        type="button"
                        onClick={() => toggleAssignee(user.id)}
                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-sm transition-colors ${
                          selected
                            ? 'border-blue-500 bg-blue-50 text-blue-700'
                            : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: user.color }}
                        />
                        {user.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Farbe</label>
                <div className="flex items-center gap-2">
                  {PRESET_COLORS.map(preset => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setColor(preset)}
                      className={`w-7 h-7 rounded-full border-2 transition-shadow ${
                        color === preset
                          ? 'border-blue-500 ring-2 ring-blue-200'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: preset }}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setColor(undefined)}
                    className={`px-2.5 py-1 text-sm rounded-lg border transition-colors ${
                      !color
                        ? 'border-blue-500 text-blue-600'
                        : 'border-gray-300 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    Keine
                  </button>
                </div>
              </div>

              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Medien-Links (Google Drive)
                </label>
                <div className="space-y-2">
                  {mediaUrls.map((url, index) => (
                    <div
                      key={`${url}-${index}`}
                      className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-1.5"
                    >
                      <span className="flex-1 text-sm text-gray-700 truncate">{url}</span>
                      <button
                        type="button"
                        onClick={() => setMediaUrls(prev => prev.filter((_, i) => i !== index))}
                        className="p-0.5 text-gray-400 hover:text-red-600 transition-colors"
                        title="Entfernen"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={mediaInput}
                      onChange={e => setMediaInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addMediaUrl();
                        }
                      }}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="https://drive.google.com/..."
                    />
                    <button
                      type="button"
                      onClick={addMediaUrl}
                      className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      Hinzufügen
                    </button>
                  </div>
                  {mediaError && <p className="text-xs text-red-600">{mediaError}</p>}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Drive-Dateien müssen für das Team freigegeben sein.
                </p>

                {mediaUrls.length > 0 && (
                  <div className="space-y-2 mt-3">
                    {mediaUrls.map((url, index) =>
                      // Bestandsdaten können unsichere URLs enthalten — nie als href/src rendern
                      !isSafeHttpUrl(url) ? (
                        <p
                          key={`${url}-${index}`}
                          className="text-sm text-gray-500 truncate"
                        >
                          {url}{' '}
                          <span className="text-gray-400">(unsicherer Link entfernt)</span>
                        </p>
                      ) : isAudioUrl(url) ? (
                        <audio
                          key={`${url}-${index}`}
                          controls
                          src={driveDirectUrl(url)}
                          className="w-full"
                        />
                      ) : (
                        <div key={`${url}-${index}`}>
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="block text-sm text-blue-600 hover:underline truncate"
                          >
                            {url}
                          </a>
                          {/* Drive-Share-Links haben keine Dateiendung — Audio-Player auf Wunsch */}
                          {isDriveUrl(url) && (
                            <button
                              type="button"
                              onClick={() => toggleAudio(url)}
                              className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 transition-colors mt-0.5"
                            >
                              <Play className="w-3.5 h-3.5" />
                              Als Audio abspielen
                            </button>
                          )}
                          {isDriveUrl(url) && openAudioUrls.has(url) && (
                            <audio controls src={driveDirectUrl(url)} className="w-full mt-1" />
                          )}
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={platforms.length === 0}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Speichern
              </button>
            </div>
          </form>

          <div className="mt-6 border-t border-gray-200 pt-4">
            <h3 className="text-sm font-medium text-gray-700 mb-2">Kommentare</h3>
            <div className="space-y-2">
              {comments.map(comment => {
                const canDelete =
                  currentUser &&
                  (comment.authorId === currentUser.id || currentUser.role === 'admin');
                return (
                  <div key={comment.id} className="bg-gray-50 rounded-lg p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-gray-700">
                        {(comment.authorId && getUser(comment.authorId)?.name) || 'Unbekannt'}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-400">
                          {format(comment.createdAt, 'dd.MM.yyyy HH:mm')}
                        </span>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteComment(comment.id)}
                            className="p-0.5 text-gray-400 hover:text-red-600 transition-colors"
                            title="Kommentar löschen"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-gray-800 whitespace-pre-wrap">{comment.text}</p>
                  </div>
                );
              })}
              {comments.length === 0 && (
                <p className="text-sm text-gray-400">Noch keine Kommentare.</p>
              )}
              {commentError && <p className="text-sm text-red-600">{commentError}</p>}
            </div>
            <div className="flex gap-2 mt-3">
              <input
                type="text"
                value={newComment}
                onChange={e => setNewComment(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAddComment();
                  }
                }}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Kommentar schreiben..."
              />
              <button
                type="button"
                onClick={() => void handleAddComment()}
                disabled={!newComment.trim()}
                className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Senden
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
