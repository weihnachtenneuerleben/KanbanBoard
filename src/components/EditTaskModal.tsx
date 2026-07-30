import { useEffect, useRef, useState } from 'react';
import { X, Trash2, ArrowLeft, Play, MessageSquare } from 'lucide-react';
import { format } from 'date-fns';
import { Comment, Priority, Task, SocialPlatform } from '../types';
import { useBoardStore } from '../store/useBoardStore';
import * as repo from '../services/repo';
import { CollabSession, CollabUser, createTaskCollabSession } from '../services/collab';
import {
  driveDirectUrl,
  getInitials,
  htmlToText,
  isAudioUrl,
  isDriveUrl,
  isSafeHttpUrl,
  parseLocalDate,
  PRESET_COLORS,
} from '../utils';
import SocialPlatformBadge from './SocialPlatformBadge';
import RichTextEditor from './RichTextEditor';
import AssigneePicker from './AssigneePicker';
import UserAvatar from './UserAvatar';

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
  const { updateTask, deleteTask, moveTaskToBacklog, currentUser, getUser, realtimeTick } =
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
  const [sendingComment, setSendingComment] = useState(false);

  // Live-Co-Editing (Y.Doc über Supabase Broadcast, siehe services/collab.ts)
  const [collabSession, setCollabSession] = useState<CollabSession | null>(null);
  const [collabPeers, setCollabPeers] = useState<CollabUser[]>([]);
  const [collabPending, setCollabPending] = useState(!!currentUser);

  // Session hängt NUR an task.id + userId. Name/Farbe laufen über einen Ref in
  // die Session-Erstellung und werden bei Änderung per Awareness nachgezogen —
  // ein Rebuild mitten im Tippen würde das Y.Doc ersetzen und ggf. stale
  // re-seeden (Verlust der letzten Sekunden Eingabe).
  const userId = currentUser?.id;
  const userName = currentUser?.name;
  const userColor = currentUser?.color;
  const userMetaRef = useRef({ name: userName ?? '', color: userColor ?? '' });
  userMetaRef.current = { name: userName ?? '', color: userColor ?? '' };

  useEffect(() => {
    // Guard: ohne angemeldeten Nutzer kein Collab — Editoren wie bisher
    if (!userId) {
      setCollabPending(false);
      return;
    }
    let cancelled = false;
    let session: CollabSession | null = null;
    setCollabPending(true);
    createTaskCollabSession(task.id, { id: userId, ...userMetaRef.current })
      .then(s => {
        if (cancelled) {
          s.destroy();
          return;
        }
        session = s;
        s.onPeersChange(setCollabPeers);
        setCollabSession(s);
        setCollabPending(false);
      })
      .catch(() => {
        // App darf nie am Collab scheitern — Fallback: unkollaborative Editoren
        if (!cancelled) setCollabPending(false);
      });
    return () => {
      cancelled = true;
      session?.destroy();
      setCollabSession(null);
      setCollabPeers([]);
    };
  }, [task.id, userId]);

  // Namens-/Farbänderung (z. B. Admin editiert Profil) live auf der bestehenden
  // Session nachziehen — die Caret-Labels der anderen lesen den Awareness-State
  useEffect(() => {
    if (!collabSession || !userName || !userColor) return;
    collabSession.provider.awareness.setLocalStateField('user', {
      name: userName,
      color: userColor,
    });
  }, [collabSession, userName, userColor]);

  // AUTOSAVE (Google-Docs-Semantik für die zwei geteilten Felder): alle
  // verbundenen Clients speichern denselben Stand — idempotent, bewusst simpel.
  // Diff gegen den ZULETZT GESPEICHERTEN Stand, nicht gegen die task-Prop: die
  // ist ein eingefrorener Snapshot — ein Undo zurück zum Ausgangstext wäre
  // gegen die Prop "keine Änderung" und bliebe nie in der DB stehen.
  const lastSavedRef = useRef({
    postText: task.postText || undefined,
    description: task.description,
  });
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autosaveNow = useRef<() => void>(() => {});
  autosaveNow.current = () => {
    const diff: Partial<Task> = {};
    const newPostText = postText || undefined;
    if (newPostText !== lastSavedRef.current.postText) diff.postText = newPostText;
    if (description !== lastSavedRef.current.description) diff.description = description;
    if (Object.keys(diff).length > 0) {
      lastSavedRef.current = { postText: newPostText, description };
      updateTask(task.id, diff);
    }
  };
  const collabActive = !!collabSession;
  useEffect(() => {
    if (!collabActive) return;
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      autosaveTimer.current = null;
      autosaveNow.current();
    }, 2500);
  }, [postText, description, collabActive]);
  // Beim Unmount pending Autosave sofort ausführen
  useEffect(
    () => () => {
      if (autosaveTimer.current) {
        clearTimeout(autosaveTimer.current);
        autosaveNow.current();
      }
    },
    []
  );

  const collabFor = (field: 'postText' | 'description', seedHtml: string) =>
    collabSession && userName && userColor
      ? { session: collabSession, field, seedHtml, user: { name: userName, color: userColor } }
      : undefined;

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
    // sendingComment-Guard: gehaltenes Enter (Key-Repeat) feuert sonst mehrere
    // identische Requests, bevor der erste auflöst → doppelte Kommentare
    if (!text || !currentUser || sendingComment) return;
    setSendingComment(true);
    try {
      const comment = await repo.addComment(task.id, currentUser.id, text);
      setComments(prev => [...prev, comment]);
      setNewComment('');
      setCommentError(null);
    } catch {
      setCommentError('Kommentar konnte nicht gespeichert werden');
    } finally {
      setSendingComment(false);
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
    // die zwei autosave-Felder gegen den zuletzt gespeicherten Stand diffen
    if (description !== lastSavedRef.current.description) updates.description = description;
    const newPostText = postText || undefined;
    if (newPostText !== lastSavedRef.current.postText) updates.postText = newPostText;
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
      <div className="bg-white flex flex-col h-full w-full max-w-none rounded-none m-0 p-4 sm:h-auto sm:rounded-lg sm:max-w-2xl sm:m-4 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-semibold">Post bearbeiten</h2>
            {collabPeers.length > 0 && (
              <div className="flex -space-x-1.5" title="Bearbeiten gerade mit">
                {collabPeers.map(peer => {
                  // Profilbild aus dem Store, Presence-Payload kennt nur Name/Farbe
                  const profile = getUser(peer.id);
                  return (
                    <span key={peer.id} className="rounded-full ring-2 ring-white">
                      {profile ? (
                        <UserAvatar user={profile} size="sm" />
                      ) : (
                        <span
                          title={peer.name}
                          className="w-6 h-6 rounded-full text-white text-[10px] font-semibold flex items-center justify-center"
                          style={{ backgroundColor: peer.color }}
                        >
                          {getInitials(peer.name)}
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
          <div className="flex gap-2">
            {task.status === 'active' && (
              <button
                onClick={handleMoveToBacklog}
                className="p-2 hover:bg-orange-100 text-orange-600 rounded transition-colors"
                title="Zurück ins Backlog"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <button
              onClick={handleDelete}
              className="p-2 hover:bg-red-100 text-red-600 rounded transition-colors"
              title="Post löschen"
            >
              <Trash2 className="w-5 h-5" />
            </button>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto pr-2 sm:flex-none sm:max-h-[80vh]">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Titel *</label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div className="sm:col-span-2">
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

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Post-Text</label>
                {collabPending ? (
                  <div className="border border-gray-200 rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-400 min-h-[7.5em]">
                    Verbinde…
                  </div>
                ) : (
                  <RichTextEditor
                    value={postText}
                    onChange={setPostText}
                    placeholder="Der Text, der gepostet werden soll..."
                    minRows={4}
                    collab={collabFor('postText', task.postText || '')}
                  />
                )}
                <p className="text-xs text-gray-500 mt-1">{htmlToText(postText).length} Zeichen</p>
                {collabSession && (
                  <p className="text-xs text-gray-400 mt-0.5">
                    Wird live geteilt und automatisch gespeichert, solange das Fenster offen ist.
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Interne Notizen
                </label>
                {collabPending ? (
                  <div className="border border-gray-200 rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-400 min-h-[4.5em]">
                    Verbinde…
                  </div>
                ) : (
                  <RichTextEditor
                    value={description}
                    onChange={setDescription}
                    minRows={2}
                    collab={collabFor('description', task.description)}
                  />
                )}
              </div>

              <div className="sm:col-span-2">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Zugewiesen an
                </label>
                <AssigneePicker value={assigneeIds} onChange={setAssigneeIds} />
              </div>

              <div className="sm:col-span-2">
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

              <div className="sm:col-span-2">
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

            <div className="flex gap-3 pt-3 sm:pt-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2.5 sm:py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={platforms.length === 0}
                className="flex-1 px-4 py-2.5 sm:py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Speichern
              </button>
            </div>
          </form>

          {/* Kommentare: bewusst als eigener grauer Block abgesetzt, damit die
              Sektion nicht mit dem Formular darüber verschwimmt */}
          <div className="mt-6 bg-gray-50 border border-gray-200 rounded-lg p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-800 mb-3">
              <MessageSquare className="w-4 h-4 text-gray-500" />
              Kommentare ({comments.length})
            </h3>
            <div className="space-y-3">
              {comments.map(comment => {
                const author = comment.authorId ? getUser(comment.authorId) : undefined;
                const isOwn = !!currentUser && comment.authorId === currentUser.id;
                const canDelete = !!currentUser && (isOwn || currentUser.role === 'admin');
                return (
                  <div key={comment.id} className="flex items-start gap-2.5">
                    {author ? (
                      <UserAvatar user={author} size="md" />
                    ) : (
                      <span className="w-8 h-8 rounded-full bg-gray-300 text-white text-sm font-semibold flex items-center justify-center shrink-0">
                        ?
                      </span>
                    )}
                    <div
                      className={`flex-1 min-w-0 bg-white border rounded-lg p-3 ${
                        isOwn ? 'border-blue-200' : 'border-gray-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-semibold text-gray-900">
                          {author?.name ?? 'Unbekannt'}
                          {isOwn && <span className="ml-1 font-normal text-xs text-blue-500">(Du)</span>}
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
                      <p className="text-sm text-gray-800 whitespace-pre-wrap break-words">
                        {comment.text}
                      </p>
                    </div>
                  </div>
                );
              })}
              {comments.length === 0 && (
                <p className="text-sm text-gray-400">Noch keine Kommentare.</p>
              )}
              {commentError && <p className="text-sm text-red-600">{commentError}</p>}
            </div>
            <div className="flex items-center gap-2.5 mt-4">
              {currentUser && <UserAvatar user={currentUser} size="md" />}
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
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Kommentar schreiben..."
              />
              <button
                type="button"
                onClick={() => void handleAddComment()}
                disabled={!newComment.trim() || sendingComment}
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
