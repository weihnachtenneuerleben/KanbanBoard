import { useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { useBoardStore } from '../store/useBoardStore';
import { Task } from '../types';
import KanbanColumn from './KanbanColumn';
import TaskCard from './TaskCard';
import AddColumnButton from './AddColumnButton';
import EditTaskModal from './EditTaskModal';

export default function KanbanBoard() {
  const { currentBoard, moveTask, reorderColumns } = useBoardStore();
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  // Positionen immer über ALLE aktiven Tasks der Spalte berechnen —
  // getTasksByColumn ist gefiltert (Suche/Tags), moveTask erwartet ungefilterte Indizes.
  const unfilteredActive = (columnId: string) =>
    (currentBoard?.tasks ?? [])
      .filter(t => t.columnId === columnId && t.status === 'active')
      .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));

  // Touch: Long-Press (250 ms) zieht, Wischen scrollt/swipet weiter
  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 250,
        tolerance: 8,
      },
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const task = currentBoard?.tasks.find(t => t.id === active.id);
    if (task) {
      setActiveTask(task);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTask(null);

    if (!over) return;

    // Spalten-Reorder: active ist eine Spalten-ID
    if (currentBoard?.columns.some(col => col.id === active.id)) {
      if (active.id !== over.id) {
        const sorted = [...currentBoard.columns].sort((a, b) => a.position - b.position);
        const oldIndex = sorted.findIndex(col => col.id === active.id);
        const newIndex = sorted.findIndex(col => col.id === over.id);
        if (oldIndex !== -1 && newIndex !== -1) {
          reorderColumns(arrayMove(sorted, oldIndex, newIndex));
        }
      }
      return;
    }

    const taskId = active.id as string;
    const overId = over.id as string;

    // Check if we're dropping over a column
    const targetColumn = currentBoard?.columns.find(col => col.id === overId);
    if (targetColumn) {
      moveTask(taskId, targetColumn.id, unfilteredActive(targetColumn.id).length);
      return;
    }

    // Check if we're dropping over a task
    const targetTask = currentBoard?.tasks.find(t => t.id === overId);
    if (targetTask && targetTask.columnId) {
      // ohne den gezogenen Task: er landet unmittelbar VOR der Zielkarte,
      // auch wenn dazwischen ausgeblendete Karten liegen
      const tasksInColumn = unfilteredActive(targetTask.columnId).filter(t => t.id !== taskId);
      const targetIndex = tasksInColumn.findIndex(t => t.id === targetTask.id);
      if (targetIndex !== -1) {
        moveTask(taskId, targetTask.columnId, targetIndex);
      }
    }
  };

  if (!currentBoard) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-gray-500">Laden...</p>
      </div>
    );
  }

  const sortedColumns = [...currentBoard.columns].sort((a, b) => a.position - b.position);

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-3 sm:gap-4 p-3 sm:p-6 overflow-x-auto h-full snap-x snap-mandatory sm:snap-none">
        <SortableContext
          items={sortedColumns.map(col => col.id)}
          strategy={horizontalListSortingStrategy}
        >
          {sortedColumns.map(column => (
            <KanbanColumn key={column.id} column={column} onEditTask={setEditingTask} />
          ))}
        </SortableContext>
        
        <AddColumnButton />
      </div>

      <DragOverlay>
        {activeTask ? (
          <div className="rotate-3">
            <TaskCard task={activeTask} isDragging />
          </div>
        ) : null}
      </DragOverlay>

      {/* Modal lebt hier statt in der TaskCard — überlebt so Realtime-Moves des Tasks */}
      {editingTask && (
        <EditTaskModal task={editingTask} onClose={() => setEditingTask(null)} />
      )}
    </DndContext>
  );
}
