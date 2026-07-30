import { useState } from 'react';
import { Calendar, Tag, ChevronDown, ChevronUp, Users } from 'lucide-react';
import { format } from 'date-fns';
import { de } from 'date-fns/locale/de';
import { useBoardStore } from '../store/useBoardStore';
import { Task, User } from '../types';
import { htmlToText } from '../utils';
import EditTaskModal from './EditTaskModal';
import UserAvatar from './UserAvatar';

type SortField = 'title' | 'priority' | 'dueDate' | 'column';
type SortDirection = 'asc' | 'desc';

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

// ponytail: bewusst in TaskCard/BacklogView/ListView dupliziert — der parallele
// Datei-Zuschnitt erlaubt keine neue Shared-Datei; bei Gelegenheit extrahieren.
function AssigneeStack({ ids }: { ids: string[] }) {
  const { getUser } = useBoardStore();
  // fehlende IDs (z. B. gelöschte Profile) überspringen
  const users = ids.map(id => getUser(id)).filter((u): u is User => !!u);
  if (users.length === 0) return <span className="text-sm text-gray-400">-</span>;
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

export default function ListView() {
  const {
    getFilteredTasks,
    getActiveTasks,
    currentBoard,
    users,
    listGroupByAssignee,
    setListGroupByAssignee,
  } = useBoardStore();
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [sortField, setSortField] = useState<SortField>('dueDate');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const allTasks = getFilteredTasks();
  const activeTasks = getActiveTasks();

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const sortTasks = (tasks: Task[]) =>
    [...tasks].sort((a, b) => {
      let comparison = 0;

      switch (sortField) {
        case 'title':
          comparison = a.title.localeCompare(b.title);
          break;
        case 'priority': {
          const priorityOrder = { high: 3, medium: 2, low: 1 };
          comparison = priorityOrder[a.priority] - priorityOrder[b.priority];
          break;
        }
        case 'dueDate':
          if (!a.dueDate && !b.dueDate) comparison = 0;
          else if (!a.dueDate) comparison = 1;
          else if (!b.dueDate) comparison = -1;
          else comparison = a.dueDate.getTime() - b.dueDate.getTime();
          break;
        case 'column': {
          const aColumn = currentBoard?.columns.find(c => c.id === a.columnId);
          const bColumn = currentBoard?.columns.find(c => c.id === b.columnId);
          comparison = (aColumn?.title || '').localeCompare(bColumn?.title || '');
          break;
        }
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return null;
    return sortDirection === 'asc' ?
      <ChevronUp className="w-4 h-4" /> :
      <ChevronDown className="w-4 h-4" />;
  };

  const SortableTh = ({ field, label }: { field: SortField; label: string }) => (
    <th
      onClick={() => handleSort(field)}
      className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
    >
      <div className="flex items-center gap-2">
        {label}
        <SortIcon field={field} />
      </div>
    </th>
  );

  const renderTable = (tableTasks: Task[], showAssignees: boolean) => (
    <table className="w-full">
      <thead className="bg-gray-50 border-b border-gray-200">
        <tr>
          <SortableTh field="title" label="Titel" />
          <SortableTh field="column" label="Spalte" />
          <SortableTh field="priority" label="Priorität" />
          <SortableTh field="dueDate" label="Fällig" />
          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
            Tags
          </th>
          {showAssignees && (
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Zugewiesen
            </th>
          )}
        </tr>
      </thead>
      <tbody className="bg-white divide-y divide-gray-200">
        {sortTasks(tableTasks).map(task => {
          const column = currentBoard?.columns.find(c => c.id === task.columnId);
          const descPreview = htmlToText(task.description);

          return (
            <tr
              key={task.id}
              onClick={() => setSelectedTask(task)}
              className="hover:bg-gray-50 cursor-pointer transition-colors"
            >
              <td className="px-6 py-4">
                <div className="flex items-center gap-2">
                  {task.color && (
                    <span
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: task.color }}
                    />
                  )}
                  <div>
                    <div className="font-medium text-gray-900">{task.title}</div>
                    {descPreview && (
                      <div className="text-sm text-gray-500 line-clamp-1">
                        {descPreview}
                      </div>
                    )}
                  </div>
                </div>
              </td>
              <td className="px-6 py-4">
                {column && (
                  <div className="flex items-center gap-2">
                    {column.color && (
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: column.color }}
                      />
                    )}
                    <span className="text-sm text-gray-900">{column.title}</span>
                  </div>
                )}
              </td>
              <td className="px-6 py-4">
                <span className={`px-2 py-1 text-xs rounded-full ${priorityColors[task.priority]}`}>
                  {priorityLabels[task.priority]}
                </span>
              </td>
              <td className="px-6 py-4">
                {task.dueDate ? (
                  <div className="flex items-center gap-1 text-sm text-gray-900">
                    <Calendar className="w-4 h-4 text-gray-400" />
                    {format(task.dueDate, 'dd.MM.yyyy', { locale: de })}
                  </div>
                ) : (
                  <span className="text-sm text-gray-400">-</span>
                )}
              </td>
              <td className="px-6 py-4">
                <div className="flex flex-wrap gap-1">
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
              </td>
              {showAssignees && (
                <td className="px-6 py-4">
                  <AssigneeStack ids={task.assigneeIds} />
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  // Arbeitslast-Gruppierung: ein Task mit mehreren Assignees erscheint
  // absichtlich in JEDER Gruppe — er belastet jede zugewiesene Person.
  const groups = users
    .map(user => ({
      user,
      tasks: activeTasks.filter(t => t.assigneeIds.includes(user.id)),
    }))
    .filter(g => g.tasks.length > 0);
  const unassigned = activeTasks.filter(
    t => !t.assigneeIds.some(id => users.some(u => u.id === id))
  );
  const maxCount = Math.max(1, ...groups.map(g => g.tasks.length));

  return (
    <div className="flex flex-col h-full p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Alle Tasks</h2>
          <p className="text-gray-600 mt-1">
            {listGroupByAssignee
              ? `${activeTasks.length} aktive Tasks`
              : `${allTasks.length} Tasks insgesamt`}
          </p>
        </div>

        <button
          onClick={() => setListGroupByAssignee(!listGroupByAssignee)}
          className={`px-4 py-2 rounded-lg border flex items-center gap-2 transition-colors ${
            listGroupByAssignee
              ? 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700'
              : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
          }`}
        >
          <Users className="w-4 h-4" />
          Nach Mitarbeiter gruppieren
        </button>
      </div>

      {listGroupByAssignee ? (
        <div className="flex-1 overflow-y-auto space-y-6">
          {groups.map(({ user, tasks: groupTasks }) => (
            <div
              key={user.id}
              className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden"
            >
              <div className="flex items-center gap-3 px-6 py-3 bg-gray-50 border-b border-gray-200">
                <UserAvatar user={user} size="sm" />
                <span className="font-medium text-gray-900">{user.name}</span>
                <span className="text-sm text-gray-500">{groupTasks.length} Tasks</span>
                <div className="w-40 h-2 bg-gray-200 rounded-full overflow-hidden ml-auto">
                  <div
                    className="h-full bg-blue-500"
                    style={{ width: `${(groupTasks.length / maxCount) * 100}%` }}
                  />
                </div>
              </div>
              <div className="overflow-x-auto">{renderTable(groupTasks, false)}</div>
            </div>
          ))}

          {unassigned.length > 0 && (
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <div className="flex items-center gap-3 px-6 py-3 bg-gray-50 border-b border-gray-200">
                <span className="font-medium text-gray-900">Nicht zugewiesen</span>
                <span className="text-sm text-gray-500">{unassigned.length} Tasks</span>
              </div>
              <div className="overflow-x-auto">{renderTable(unassigned, false)}</div>
            </div>
          )}

          {groups.length === 0 && unassigned.length === 0 && (
            <div className="flex items-center justify-center h-64 text-gray-400">
              Keine Tasks gefunden
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            {renderTable(allTasks, true)}

            {allTasks.length === 0 && (
              <div className="flex items-center justify-center h-64 text-gray-400">
                Keine Tasks gefunden
              </div>
            )}
          </div>
        </div>
      )}

      {selectedTask && (
        <EditTaskModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
        />
      )}
    </div>
  );
}
