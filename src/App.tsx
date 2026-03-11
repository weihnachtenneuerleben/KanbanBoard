import { useEffect } from 'react';
import { useBoardStore } from './store/useBoardStore';
import Header from './components/Header';
import FilterBar from './components/FilterBar';
import KanbanBoard from './components/KanbanBoard';
import CalendarView from './components/CalendarView';
import ListView from './components/ListView';
import BacklogView from './components/BacklogView';

function App() {
  const { currentView, initializeDefaultBoard, isLoading } = useBoardStore();

  useEffect(() => {
    initializeDefaultBoard();
  }, [initializeDefaultBoard]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Lade Board...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      <Header />
      <FilterBar />
      
      <main className="flex-1 overflow-hidden">
        {currentView === 'backlog' && <BacklogView />}
        {currentView === 'kanban' && <KanbanBoard />}
        {currentView === 'calendar' && <CalendarView />}
        {currentView === 'list' && <ListView />}
      </main>
    </div>
  );
}

export default App;
