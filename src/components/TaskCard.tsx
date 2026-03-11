import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, Tag } from 'lucide-react';
import { format } from 'date-fns';
import { de } from 'date-fns/locale/de';
import { Task } from '../types';
import { useState } from 'react';
import EditTaskModal from './EditTaskModal';
import SocialPlatformBadge from './SocialPlatformBadge';
import UserAvatar from './UserAvatar';
import { useBoardStore } from '../store/useBoardStore';

interface TaskCardProps {
  task: Task;
  isDragging?: boolean;
}

export default function TaskCard({ task, isDragging = false }: TaskCardProps) {
  const { getUser } = useBoardStore();
  const [showEditModal, setShowEditModal] = useState(false);
  const assignedUser = task.assigneeId ? getUser(task.assigneeId) : undefined;
  
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isSortableDragging ? 0.5 : 1,
  };

  const priorityColors = {
    low: 'bg-blue-100 text-blue-800',
    medium: 'bg-yellow-100 text-yellow-800',
    high: 'bg-red-100 text-red-800',
  };

  const priorityLabels = {
    low: 'Niedrig',
    medium: 'Mittel',
    high: 'Hoch',
  };

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
        onClick={() => !isDragging && setShowEditModal(true)}
        className={`bg-white p-4 rounded-lg shadow-sm border border-gray-200 cursor-pointer hover:shadow-md transition-shadow ${
          isDragging ? 'shadow-xl' : ''
        }`}
      >
        <div className="flex items-start justify-between mb-2">
          <h4 className="font-medium text-gray-900 flex-1">{task.title}</h4>
          <span
            className={`px-2 py-1 text-xs rounded-full ${priorityColors[task.priority]}`}
          >
            {priorityLabels[task.priority]}
          </span>
        </div>

        {task.postText && (
          <div className="mb-3 p-2 bg-gray-50 rounded text-sm text-gray-700 line-clamp-2 border-l-2 border-blue-400">
            {task.postText}
          </div>
        )}

        {task.description && (
          <p className="text-xs text-gray-500 mb-3 line-clamp-1">
            {task.description}
          </p>
        )}

        <div className="flex flex-wrap gap-1 mb-3">
          {task.platforms.map(platform => (
            <SocialPlatformBadge key={platform} platform={platform} size="sm" />
          ))}
        </div>

        {task.hashtags && task.hashtags.length > 0 && (
          <div className="mb-3">
            <p className="text-xs text-gray-500 flex flex-wrap gap-1">
              {task.hashtags.slice(0, 3).map(tag => (
                <span key={tag} className="text-blue-600">#{tag}</span>
              ))}
              {task.hashtags.length > 3 && <span>+{task.hashtags.length - 3}</span>}
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-2 mb-3">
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

        <div className="flex items-center justify-between text-xs text-gray-500">
          {task.publishDate ? (
            <div className="flex items-center gap-1 text-blue-600 font-medium">
              <Calendar className="w-3 h-3" />
              {format(task.publishDate, 'dd.MM. HH:mm', { locale: de })}
            </div>
          ) : task.dueDate ? (
            <div className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {format(task.dueDate, 'dd.MM.yyyy', { locale: de })}
            </div>
          ) : <div></div>}
          
          {assignedUser && (
            <UserAvatar user={assignedUser} size="sm" />
          )}
        </div>
      </div>

      {showEditModal && (
        <EditTaskModal
          task={task}
          onClose={() => setShowEditModal(false)}
        />
      )}
    </>
  );
}
