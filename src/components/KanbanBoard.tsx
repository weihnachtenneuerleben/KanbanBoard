import { useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import { useBoardStore } from '../store/useBoardStore';
import { Task } from '../types';
import KanbanColumn from './KanbanColumn';
import TaskCard from './TaskCard';
import AddColumnButton from './AddColumnButton';

export default function KanbanBoard() {
  const { currentBoard, moveTask, reorderColumns, getTasksByColumn } = useBoardStore();
  const [activeTask, setActiveTask] = useState<Task | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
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
      // status-gefiltert — Backlog-Tasks zählen nicht mit
      moveTask(taskId, targetColumn.id, getTasksByColumn(targetColumn.id).length);
      return;
    }

    // Check if we're dropping over a task
    const targetTask = currentBoard?.tasks.find(t => t.id === overId);
    if (targetTask && targetTask.columnId) {
      const tasksInColumn = getTasksByColumn(targetTask.columnId);
      const targetIndex = tasksInColumn.findIndex(t => t.id === overId);
      moveTask(taskId, targetTask.columnId, targetIndex);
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
      <div className="flex gap-4 p-6 overflow-x-auto h-full">
        <SortableContext
          items={sortedColumns.map(col => col.id)}
          strategy={horizontalListSortingStrategy}
        >
          {sortedColumns.map(column => (
            <KanbanColumn key={column.id} column={column} />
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
    </DndContext>
  );
}
