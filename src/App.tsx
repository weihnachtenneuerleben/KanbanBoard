import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useBoardStore } from './store/useBoardStore';
import Header from './components/Header';
import FilterBar from './components/FilterBar';
import KanbanBoard from './components/KanbanBoard';
import CalendarView from './components/CalendarView';
import ListView from './components/ListView';
import BacklogView from './components/BacklogView';
import LoginScreen, { SetPasswordScreen } from './components/LoginScreen';

function Spinner({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center h-screen bg-gray-50">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600">{label}</p>
      </div>
    </div>
  );
}

function App() {
  const {
    authReady,
    session,
    passwordRecovery,
    currentView,
    currentBoard,
    isLoading,
    error,
    init,
    clearError,
  } = useBoardStore();

  useEffect(() => {
    void init();
  }, [init]);

  if (!authReady) return <Spinner label="Starte…" />;
  if (session && passwordRecovery) return <SetPasswordScreen />;
  if (!session) return <LoginScreen />;
  if (isLoading) return <Spinner label="Lade Board…" />;

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      <Header />
      <FilterBar />

      <main className="flex-1 overflow-hidden">
        {!currentBoard ? (
          <div className="flex items-center justify-center h-full text-gray-500">
            {error ? (
              <div className="text-center">
                <p className="mb-3">Daten konnten nicht geladen werden.</p>
                <button
                  onClick={() => window.location.reload()}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Neu laden
                </button>
              </div>
            ) : (
              'Kein Board freigegeben — bitte einen Admin um Zugriff bitten.'
            )}
          </div>
        ) : (
          <>
            {currentView === 'backlog' && <BacklogView />}
            {currentView === 'kanban' && <KanbanBoard />}
            {currentView === 'calendar' && <CalendarView />}
            {currentView === 'list' && <ListView />}
          </>
        )}
      </main>

      {error && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-3 bg-red-600 text-white px-4 py-3 rounded-lg shadow-lg">
          <span className="text-sm">{error}</span>
          <button onClick={clearError} className="p-1 hover:bg-red-700 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
