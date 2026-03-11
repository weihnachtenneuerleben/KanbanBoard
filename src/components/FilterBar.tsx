import { useState } from 'react';
import { Search, Filter, X } from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';

export default function FilterBar() {
  const { filter, setFilter, currentBoard } = useBoardStore();
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState(filter.searchQuery || '');

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setFilter({ ...filter, searchQuery: value || undefined });
  };

  const handlePriorityToggle = (priority: 'low' | 'medium' | 'high') => {
    const priorities = filter.priorities || [];
    const newPriorities = priorities.includes(priority)
      ? priorities.filter(p => p !== priority)
      : [...priorities, priority];
    
    setFilter({ 
      ...filter, 
      priorities: newPriorities.length > 0 ? newPriorities : undefined 
    });
  };

  const clearFilters = () => {
    setSearchQuery('');
    setFilter({});
  };

  const hasActiveFilters = 
    filter.searchQuery || 
    (filter.priorities && filter.priorities.length > 0) ||
    (filter.tags && filter.tags.length > 0);

  const allTags = Array.from(
    new Set(currentBoard?.tasks.flatMap(task => task.tags) || [])
  );

  const handleTagToggle = (tag: string) => {
    const tags = filter.tags || [];
    const newTags = tags.includes(tag)
      ? tags.filter(t => t !== tag)
      : [...tags, tag];
    
    setFilter({ 
      ...filter, 
      tags: newTags.length > 0 ? newTags : undefined 
    });
  };

  return (
    <div className="bg-white border-b border-gray-200 px-6 py-3">
      <div className="flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Tasks durchsuchen..."
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2 px-4 py-2 border rounded-lg transition-colors ${
            showFilters || hasActiveFilters
              ? 'bg-blue-50 border-blue-300 text-blue-700'
              : 'border-gray-300 hover:bg-gray-50'
          }`}
        >
          <Filter className="w-4 h-4" />
          Filter
        </button>

        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:text-gray-900 transition-colors"
          >
            <X className="w-4 h-4" />
            Zurücksetzen
          </button>
        )}
      </div>

      {showFilters && (
        <div className="mt-4 p-4 bg-gray-50 rounded-lg space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Priorität
            </label>
            <div className="flex gap-2">
              {(['low', 'medium', 'high'] as const).map(priority => {
                const labels = { low: 'Niedrig', medium: 'Mittel', high: 'Hoch' };
                const colors = {
                  low: 'border-blue-500 bg-blue-50 text-blue-700',
                  medium: 'border-yellow-500 bg-yellow-50 text-yellow-700',
                  high: 'border-red-500 bg-red-50 text-red-700',
                };
                const isActive = filter.priorities?.includes(priority);

                return (
                  <button
                    key={priority}
                    onClick={() => handlePriorityToggle(priority)}
                    className={`px-3 py-1 text-sm rounded-lg border-2 transition-colors ${
                      isActive
                        ? colors[priority]
                        : 'border-gray-300 hover:bg-gray-100'
                    }`}
                  >
                    {labels[priority]}
                  </button>
                );
              })}
            </div>
          </div>

          {allTags.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tags
              </label>
              <div className="flex flex-wrap gap-2">
                {allTags.map(tag => {
                  const isActive = filter.tags?.includes(tag);
                  return (
                    <button
                      key={tag}
                      onClick={() => handleTagToggle(tag)}
                      className={`px-3 py-1 text-sm rounded-lg border transition-colors ${
                        isActive
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-gray-300 hover:bg-gray-100'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
