import { useState } from 'react';
import { X, Trash2, ArrowLeft } from 'lucide-react';
import { format } from 'date-fns';
import { Task, SocialPlatform } from '../types';
import { useBoardStore } from '../store/useBoardStore';
import SocialPlatformBadge from './SocialPlatformBadge';

interface EditTaskModalProps {
  task: Task;
  onClose: () => void;
}

export default function EditTaskModal({ task, onClose }: EditTaskModalProps) {
  const { updateTask, deleteTask, moveTaskToBacklog, currentBoard } = useBoardStore();
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [postText, setPostText] = useState(task.postText || '');
  const [priority, setPriority] = useState(task.priority);
  const [publishDate, setPublishDate] = useState(
    task.publishDate ? format(task.publishDate, 'yyyy-MM-dd\'T\'HH:mm') : ''
  );
  const [tags, setTags] = useState(task.tags.join(', '));
  const [hashtags, setHashtags] = useState(task.hashtags?.join(', ') || '');
  const [assigneeId, setAssigneeId] = useState(task.assigneeId || '');
  const [platforms, setPlatforms] = useState<SocialPlatform[]>(task.platforms);

  const togglePlatform = (platform: SocialPlatform) => {
    setPlatforms(prev =>
      prev.includes(platform)
        ? prev.filter(p => p !== platform)
        : [...prev, platform]
    );
  };

  const allPlatforms: SocialPlatform[] = ['instagram', 'tiktok', 'linkedin', 'facebook', 'twitter', 'youtube'];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim()) return;

    updateTask(task.id, {
      title: title.trim(),
      description: description.trim(),
      postText: postText.trim() || undefined,
      priority,
      publishDate: publishDate ? new Date(publishDate) : undefined,
      tags: tags.split(',').map(tag => tag.trim()).filter(Boolean),
      hashtags: hashtags.split(',').map(tag => tag.trim().replace('#', '')).filter(Boolean),
      assigneeId: assigneeId || undefined,
      platforms,
    });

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
            <button
              onClick={onClose}
              className="p-1 hover:bg-gray-100 rounded transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 max-h-[80vh] overflow-y-auto pr-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Titel *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Plattformen * (mindestens eine auswählen)
              </label>
              <div className="flex flex-wrap gap-2">
                {allPlatforms.map(platform => (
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
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Post-Text
              </label>
              <textarea
                value={postText}
                onChange={(e) => setPostText(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none font-normal"
                rows={4}
                placeholder="Der Text, der gepostet werden soll..."
              />
              <p className="text-xs text-gray-500 mt-1">{postText.length} Zeichen</p>
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Interne Notizen
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                rows={2}
              />
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Hashtags (kommagetrennt, ohne #)
              </label>
              <input
                type="text"
                value={hashtags}
                onChange={(e) => setHashtags(e.target.value)}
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
                onChange={(e) => setPublishDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Priorität
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="low">Niedrig</option>
                <option value="medium">Mittel</option>
                <option value="high">Hoch</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Zugewiesen an
              </label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Nicht zugewiesen</option>
                {currentBoard?.users.map(user => (
                  <option key={user.id} value={user.id}>
                    {user.name} {user.role && `(${user.role})`}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tags (kommagetrennt)
              </label>
              <input
                type="text"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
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
      </div>
    </div>
  );
}
