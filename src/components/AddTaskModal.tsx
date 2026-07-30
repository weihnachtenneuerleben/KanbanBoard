import { useState } from 'react';
import { X } from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';
import { Priority, SocialPlatform } from '../types';
import { htmlToText, isSafeHttpUrl, parseLocalDate, PRESET_COLORS } from '../utils';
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

interface AddTaskModalProps {
  columnId?: string;
  isBacklog?: boolean;
  onClose: () => void;
}

export default function AddTaskModal({ columnId, isBacklog = false, onClose }: AddTaskModalProps) {
  const { addTask, users } = useBoardStore();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [postText, setPostText] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [publishDate, setPublishDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [tags, setTags] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [platforms, setPlatforms] = useState<SocialPlatform[]>([]);
  const [color, setColor] = useState<string | undefined>(undefined);
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [mediaInput, setMediaInput] = useState('');
  const [mediaError, setMediaError] = useState<string | null>(null);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) return;

    addTask({
      title: title.trim(),
      description,
      postText: postText || undefined,
      columnId: isBacklog ? undefined : columnId,
      status: isBacklog ? 'backlog' : 'active',
      priority,
      color,
      publishDate: publishDate ? new Date(publishDate) : undefined,
      dueDate: dueDate ? parseLocalDate(dueDate) : undefined,
      tags: tags.split(',').map(tag => tag.trim()).filter(Boolean),
      hashtags: hashtags.split(',').map(tag => tag.trim().replace('#', '')).filter(Boolean),
      platforms,
      mediaUrls,
      assigneeIds,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
      <div className="bg-white rounded-lg w-full max-w-2xl p-6 m-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">
            {isBacklog ? 'Neue Post-Idee' : 'Neuer Social Media Post'}
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 max-h-[80vh] overflow-y-auto pr-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Titel *</label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="z.B. Produkt-Launch Ankündigung"
                autoFocus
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
                      platforms.includes(platform) ? 'opacity-100' : 'opacity-40 hover:opacity-70'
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
              <RichTextEditor
                value={description}
                onChange={setDescription}
                placeholder="Interne Notizen, Ideen, etc."
                minRows={2}
              />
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
                placeholder="socialmedia, marketing, team"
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
                placeholder="Kampagne, Q1, etc."
              />
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Zugewiesen an</label>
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
              {isBacklog ? 'Idee erstellen' : 'Post erstellen'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
