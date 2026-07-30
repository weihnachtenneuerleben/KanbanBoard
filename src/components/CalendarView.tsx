import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import {
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  format,
  getHours,
  isSameMonth,
  isSameDay,
  addDays,
  subDays,
  addMonths,
  subMonths,
  startOfWeek,
  endOfWeek,
} from 'date-fns';
import { de } from 'date-fns/locale/de';
import { useBoardStore } from '../store/useBoardStore';
import { Task } from '../types';
import EditTaskModal from './EditTaskModal';

const priorityColors: Record<Task['priority'], string> = {
  low: 'bg-blue-500',
  medium: 'bg-yellow-500',
  high: 'bg-red-500',
};

const weekDays = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export default function CalendarView() {
  const { getFilteredTasks } = useBoardStore();
  const [mode, setMode] = useState<'month' | 'day'>('month');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [showUndated, setShowUndated] = useState(false);

  const tasks = getFilteredTasks();
  const undatedTasks = tasks.filter(task => !task.publishDate);

  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const getTasksForDay = (day: Date) =>
    tasks.filter(task => task.publishDate && isSameDay(task.publishDate, day));

  const navigate = (direction: 1 | -1) => {
    if (mode === 'month') {
      setCurrentDate(direction === 1 ? addMonths(currentDate, 1) : subMonths(currentDate, 1));
    } else {
      setCurrentDate(direction === 1 ? addDays(currentDate, 1) : subDays(currentDate, 1));
    }
  };

  const dayTasks = mode === 'day' ? getTasksForDay(currentDate) : [];

  return (
    <div className="flex flex-col h-full p-3 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <h2 className="text-lg sm:text-2xl font-bold text-gray-800">
          {mode === 'month'
            ? format(currentDate, 'MMMM yyyy', { locale: de })
            : format(currentDate, 'EEEE, dd. MMMM yyyy', { locale: de })}
        </h2>

        <div className="flex items-center gap-2">
          <div className="flex bg-gray-100 rounded-lg p-1">
            {(
              [
                { type: 'month', label: 'Monat' },
                { type: 'day', label: 'Tag' },
              ] as const
            ).map(({ type, label }) => (
              <button
                key={type}
                onClick={() => setMode(type)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  mode === type
                    ? 'bg-white shadow-sm text-blue-600'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            onClick={() => navigate(-1)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => setCurrentDate(new Date())}
            className="px-4 py-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Heute
          </button>
          <button
            onClick={() => navigate(1)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {undatedTasks.length > 0 && (
        <div className="mb-4 bg-white rounded-lg shadow-sm border border-gray-200">
          <button
            onClick={() => setShowUndated(!showUndated)}
            className="flex items-center gap-2 w-full px-3 sm:px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
          >
            {showUndated ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
            Ohne Termin ({undatedTasks.length})
          </button>
          {showUndated && (
            <div className="flex flex-wrap gap-2 px-3 sm:px-4 pb-3">
              {undatedTasks.map(task => (
                <button
                  key={task.id}
                  onClick={() => setSelectedTask(task)}
                  className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded cursor-pointer hover:opacity-80 transition-opacity ${
                    priorityColors[task.priority]
                  } text-white`}
                  title={task.title}
                >
                  {task.color && (
                    <span
                      className="w-2 h-2 rounded-full shrink-0 border border-white"
                      style={{ backgroundColor: task.color }}
                    />
                  )}
                  <span className="truncate max-w-48">{task.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === 'month' ? (
        <div className="flex-1 bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-gray-200">
            {weekDays.map(day => (
              <div key={day} className="p-3 text-center font-semibold text-gray-600 text-sm">
                {day}
              </div>
            ))}
          </div>

          <div
            className="grid grid-cols-7 h-full"
            style={{ gridTemplateRows: `repeat(${days.length / 7}, 1fr)` }}
          >
            {days.map((day, index) => {
              const tasksOfDay = getTasksForDay(day);
              const isCurrentMonth = isSameMonth(day, currentDate);
              const isToday = isSameDay(day, new Date());

              return (
                <div
                  key={index}
                  className={`relative border-r border-b border-gray-200 p-1 sm:p-2 ${
                    !isCurrentMonth ? 'bg-gray-50' : ''
                  } ${isToday ? 'bg-blue-50' : ''}`}
                >
                  {/* Mobile: ganze Zelle öffnet die Tagesansicht (Chips sind dort nicht klickbar) */}
                  <button
                    onClick={() => {
                      setCurrentDate(day);
                      setMode('day');
                    }}
                    className="absolute inset-0 sm:hidden"
                    aria-label="Tagesansicht öffnen"
                  />
                  <button
                    onClick={() => {
                      setCurrentDate(day);
                      setMode('day');
                    }}
                    className={`text-xs sm:text-sm font-medium mb-2 px-1 rounded hover:bg-gray-200 transition-colors ${
                      !isCurrentMonth
                        ? 'text-gray-400'
                        : isToday
                          ? 'text-blue-600'
                          : 'text-gray-700'
                    }`}
                    title="Tagesansicht öffnen"
                  >
                    {format(day, 'd')}
                  </button>

                  <div className="flex flex-wrap items-center gap-0.5 sm:hidden">
                    {tasksOfDay.slice(0, 4).map(task => (
                      <span
                        key={task.id}
                        className={`w-1.5 h-1.5 rounded-full ${
                          task.color ? '' : priorityColors[task.priority]
                        }`}
                        style={task.color ? { backgroundColor: task.color } : undefined}
                      />
                    ))}
                    {tasksOfDay.length > 4 && (
                      <span className="text-[10px] text-gray-500">
                        +{tasksOfDay.length - 4}
                      </span>
                    )}
                  </div>

                  <div className="hidden sm:block space-y-1 overflow-y-auto max-h-16 sm:max-h-24">
                    {tasksOfDay.map(task => (
                      <div
                        key={task.id}
                        onClick={() => setSelectedTask(task)}
                        className={`flex items-center gap-1 text-xs p-1 rounded cursor-pointer hover:opacity-80 transition-opacity ${
                          priorityColors[task.priority]
                        } text-white`}
                        title={task.title}
                      >
                        {task.color && (
                          <span
                            className="w-2 h-2 rounded-full shrink-0 border border-white"
                            style={{ backgroundColor: task.color }}
                          />
                        )}
                        <span className="truncate">{task.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="flex-1 bg-white rounded-lg shadow-sm border border-gray-200 overflow-y-auto">
          {Array.from({ length: 24 }, (_, hour) => {
            const hourTasks = dayTasks.filter(
              task => task.publishDate && getHours(task.publishDate) === hour
            );
            return (
              <div key={hour} className="flex border-t border-gray-200 first:border-t-0 min-h-12">
                <div className="w-10 sm:w-16 shrink-0 px-1 py-2 sm:p-2 text-xs text-gray-500 text-right">
                  {String(hour).padStart(2, '0')}:00
                </div>
                <div className="flex-1 p-1 space-y-1">
                  {hourTasks.map(task => (
                    <div
                      key={task.id}
                      onClick={() => setSelectedTask(task)}
                      className={`flex items-center gap-2 text-xs p-2 rounded cursor-pointer hover:opacity-80 transition-opacity ${
                        priorityColors[task.priority]
                      } text-white`}
                      title={task.title}
                    >
                      {task.color && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0 border border-white"
                          style={{ backgroundColor: task.color }}
                        />
                      )}
                      <span className="font-medium">
                        {task.publishDate && format(task.publishDate, 'HH:mm')}
                      </span>
                      <span className="truncate">{task.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedTask && (
        <EditTaskModal task={selectedTask} onClose={() => setSelectedTask(null)} />
      )}
    </div>
  );
}
