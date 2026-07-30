import { useState } from 'react';
import { Calendar, Tag, ArrowRight, Play } from 'lucide-react';
import { format } from 'date-fns';
import { de } from 'date-fns/locale/de';
import { useBoardStore } from '../store/useBoardStore';
import { Task, User } from '../types';
import { htmlToText } from '../utils';
import EditTaskModal from './EditTaskModal';
import AddTaskModal from './AddTaskModal';
import SocialPlatformBadge from './SocialPlatformBadge';
import UserAvatar from './UserAvatar';

// ponytail: bewusst in TaskCard/BacklogView/ListView dupliziert — der parallele
// Datei-Zuschnitt erlaubt keine neue Shared-Datei; bei Gelegenheit extrahieren.
function AssigneeStack({ ids }: { ids: string[] }) {
  const { getUser } = useBoardStore();
  // fehlende IDs (z. B. gelöschte Profile) überspringen
  const users = ids.map(id => getUser(id)).filter((u): u is User => !!u);
  if (users.length === 0) return null;
  return (
    <div className="flex -space-x-2">
      {users.slice(0, 3).map(user => (
        <div key={user.id} className="rounded-full ring-2 ring-white">
          <UserAvatar user={user} size="sm" />
        </div>
      ))}
      {users.length > 3 && (
        <div className="w-6 h-6 rounded-full bg-gray-200 text-gray-600 text-[10px] font-medium flex items-center justify-center ring-2 ring-white">
          +{users.length - 3}
        </div>
      )}
    </div>
  );
}

export default function BacklogView() {
  const { getBacklogTasks, moveTaskToBoard, currentBoard } = useBoardStore();
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [showAddTask, setShowAddTask] = useState(false);

  const backlogTasks = getBacklogTasks();

  const handleMoveToBoard = (taskId: string) => {
    moveTaskToBoard(taskId);
  };

  const priorityColors = {
    low: 'bg-blue-100 text-blue-800 border-blue-200',
    medium: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    high: 'bg-red-100 text-red-800 border-red-200',
  };

  const priorityLabels = {
    low: 'Niedrig',
    medium: 'Mittel',
    high: 'Hoch',
  };

  return (
    <div className="flex flex-col h-full p-3 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Backlog</h2>
          <p className="text-gray-600 mt-1">
            {backlogTasks.length} Post-Ideen ohne Zuweisung
          </p>
        </div>

        <button
          onClick={() => setShowAddTask(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          <ArrowRight className="w-4 h-4" />
          Neue Post-Idee
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {backlogTasks.map(task => {
            const descPreview = htmlToText(task.description);
            const postPreview = htmlToText(task.postText);

            return (
            <div
              key={task.id}
              className="bg-white rounded-lg shadow-sm border-2 border-gray-200 border-l-4 hover:border-blue-300 transition-all p-3 sm:p-4 cursor-pointer"
              // ohne task.color bleibt der linke Rand im border-gray-200 der Karte
              style={task.color ? { borderLeftColor: task.color } : undefined}
              onClick={() => setSelectedTask(task)}
            >
              <div className="flex items-start justify-between mb-3">
                <h3 className="font-semibold text-gray-900 flex-1 pr-2">
                  {task.title}
                </h3>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMoveToBoard(task.id);
                  }}
                  className="p-2 hover:bg-blue-50 rounded-lg transition-colors flex-shrink-0"
                  title="Zum Board verschieben"
                >
                  <Play className="w-4 h-4 text-blue-600" />
                </button>
              </div>

              {descPreview && (
                <p className="text-sm text-gray-600 mb-3 line-clamp-2">
                  {descPreview}
                </p>
              )}

              {postPreview && (
                <div className="mb-3 p-2 bg-gray-50 rounded text-sm text-gray-700 line-clamp-3 border-l-2 border-blue-400">
                  {postPreview}
                </div>
              )}

              <div className="flex flex-wrap gap-2 mb-3">
                {task.platforms.map(platform => (
                  <SocialPlatformBadge key={platform} platform={platform} />
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className={`px-2 py-1 text-xs rounded-full border ${priorityColors[task.priority]}`}>
                  {priorityLabels[task.priority]}
                </span>

                {task.tags.map(tag => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded"
                  >
                    <Tag className="w-3 h-3" />
                    {tag}
                  </span>
                ))}
              </div>

              {task.hashtags && task.hashtags.length > 0 && (
                <div className="mb-3">
                  <p className="text-xs text-gray-500 flex flex-wrap gap-1">
                    {task.hashtags.map(tag => (
                      <span key={tag} className="text-blue-600">#{tag}</span>
                    ))}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-gray-500 pt-3 border-t border-gray-100">
                <div className="flex items-center gap-2">
                  {task.publishDate ? (
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {format(task.publishDate, 'dd.MM.yyyy', { locale: de })}
                    </div>
                  ) : (
                    <span className="text-gray-400">Kein Datum</span>
                  )}
                </div>

                <AssigneeStack ids={task.assigneeIds} />
              </div>
            </div>
          );
          })}
        </div>

        {backlogTasks.length === 0 && (
          <div className="flex flex-col items-center justify-center h-64 text-gray-400">
            <ArrowRight className="w-16 h-16 mb-4" />
            <p className="text-lg">Keine Post-Ideen im Backlog</p>
            <p className="text-sm mt-2">Erstelle eine neue Idee, um loszulegen!</p>
          </div>
        )}
      </div>

      {selectedTask && (
        <EditTaskModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
        />
      )}

      {showAddTask && currentBoard && (
        <AddTaskModal
          isBacklog
          onClose={() => setShowAddTask(false)}
        />
      )}
    </div>
  );
}
