import { useEffect, useRef, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { MoreVertical, Plus, Pencil, Trash2 } from 'lucide-react';
import { Column, Task } from '../types';
import { useBoardStore } from '../store/useBoardStore';
import TaskCard from './TaskCard';
import AddTaskModal from './AddTaskModal';
import EditColumnModal from './EditColumnModal';

interface KanbanColumnProps {
  column: Column;
  onEditTask?: (task: Task) => void;
}

export default function KanbanColumn({ column, onEditTask }: KanbanColumnProps) {
  const { getTasksByColumn, deleteColumn } = useBoardStore();
  const [showAddTask, setShowAddTask] = useState(false);
  const [showEditColumn, setShowEditColumn] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const tasks = getTasksByColumn(column.id);

  const { setNodeRef } = useDroppable({
    id: column.id,
  });

  const {
    attributes,
    listeners,
    setNodeRef: setSortableRef,
    transform,
    transition,
  } = useSortable({ id: column.id });

  // Menü schließen bei Klick außerhalb
  useEffect(() => {
    if (!showMenu) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMenu]);

  const handleDeleteColumn = () => {
    if (confirm(`Spalte "${column.title}" wirklich löschen? Alle Tasks in dieser Spalte werden gelöscht; Backlog-Ideen bleiben erhalten.`)) {
      deleteColumn(column.id);
    }
  };

  return (
    <>
      <div
        ref={setSortableRef}
        style={{ transform: CSS.Transform.toString(transform), transition }}
        className="flex flex-col w-[85vw] snap-center sm:w-80 sm:snap-align-none flex-shrink-0 bg-gray-50 rounded-lg"
      >
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div className="flex items-center gap-2 cursor-grab touch-manipulation" {...attributes} {...listeners}>
            {column.color && (
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: column.color }}
              />
            )}
            <h3 className="font-semibold text-gray-800">{column.title}</h3>
            <span className="text-sm text-gray-500">({tasks.length})</span>
          </div>
          
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setShowMenu(!showMenu)}
              className="p-2 hover:bg-gray-200 rounded transition-colors"
            >
              <MoreVertical className="w-4 h-4 text-gray-600" />
            </button>
            
            {showMenu && (
              <div className="absolute right-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-10">
                <button
                  onClick={() => {
                    setShowEditColumn(true);
                    setShowMenu(false);
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-gray-50 text-left"
                >
                  <Pencil className="w-4 h-4" />
                  Spalte bearbeiten
                </button>
                <button
                  onClick={() => {
                    handleDeleteColumn();
                    setShowMenu(false);
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2.5 hover:bg-gray-50 text-left text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                  Spalte löschen
                </button>
              </div>
            )}
          </div>
        </div>

        <div
          ref={setNodeRef}
          className="flex-1 p-4 overflow-y-auto space-y-3 min-h-[200px]"
        >
          <SortableContext
            items={tasks.map(task => task.id)}
            strategy={verticalListSortingStrategy}
          >
            {tasks.map(task => (
              <TaskCard key={task.id} task={task} onEdit={onEditTask} />
            ))}
          </SortableContext>
          
          {tasks.length === 0 && (
            <div className="flex items-center justify-center h-32 text-gray-400 text-sm">
              Keine Tasks
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-200">
          <button
            onClick={() => setShowAddTask(true)}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-white hover:bg-gray-100 border border-gray-300 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            Task hinzufügen
          </button>
        </div>
      </div>

      {showAddTask && (
        <AddTaskModal
          columnId={column.id}
          onClose={() => setShowAddTask(false)}
        />
      )}

      {showEditColumn && (
        <EditColumnModal
          column={column}
          onClose={() => setShowEditColumn(false)}
        />
      )}
    </>
  );
}
