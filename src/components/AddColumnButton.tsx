import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';

export default function AddColumnButton() {
  const { addColumn } = useBoardStore();
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [color, setColor] = useState('#3b82f6');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    addColumn(title.trim(), color);
    setTitle('');
    setColor('#3b82f6');
    setIsAdding(false);
  };

  if (!isAdding) {
    return (
      <button
        onClick={() => setIsAdding(true)}
        className="flex-shrink-0 w-[85vw] snap-center sm:w-80 sm:snap-align-none h-fit p-4 bg-gray-100 hover:bg-gray-200 border-2 border-dashed border-gray-300 rounded-lg transition-colors flex items-center justify-center gap-2 text-gray-600"
      >
        <Plus className="w-5 h-5" />
        Spalte hinzufügen
      </button>
    );
  }

  return (
    <div className="flex-shrink-0 w-[85vw] snap-center sm:w-80 sm:snap-align-none bg-white rounded-lg border border-gray-300 p-4">
      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Spaltentitel"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          autoFocus
        />
        
        <div>
          <label className="block text-sm text-gray-700 mb-1">Farbe</label>
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-full h-10 border border-gray-300 rounded-lg cursor-pointer"
          />
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setIsAdding(false);
              setTitle('');
              setColor('#3b82f6');
            }}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm"
          >
            Abbrechen
          </button>
          <button
            type="submit"
            className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
          >
            Erstellen
          </button>
        </div>
      </form>
    </div>
  );
}
