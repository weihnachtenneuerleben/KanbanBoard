import { useEffect, useState } from 'react';
import { Search, Filter, X, CircleUser } from 'lucide-react';
import { format } from 'date-fns';
import { useBoardStore } from '../store/useBoardStore';
import { SocialPlatform } from '../types';
import SocialPlatformBadge from './SocialPlatformBadge';
import { parseLocalDate } from '../utils';

// Sentinel-Grenzen (offener Bereich, s. handleDateChange) im Input leer darstellen
const toInputValue = (d: Date | undefined) =>
  d && d.getFullYear() >= 1971 && d.getFullYear() <= 9000
    ? format(d, 'yyyy-MM-dd')
    : '';

const allPlatforms: SocialPlatform[] = [
  'instagram',
  'tiktok',
  'linkedin',
  'facebook',
  'twitter',
  'youtube',
];

export default function FilterBar() {
  const { filter, setFilter, currentBoard, users, currentUser } = useBoardStore();
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState(filter.searchQuery || '');
  const [dateFrom, setDateFrom] = useState(toInputValue(filter.dateRange?.start));
  const [dateTo, setDateTo] = useState(toInputValue(filter.dateRange?.end));

  // Lokale Felder aus dem Store spiegeln — sonst desyncen sie z. B. nach
  // "Ansicht auf Standard zurücksetzen" (resetViewSettings → filter={}).
  useEffect(() => {
    setSearchQuery(filter.searchQuery ?? '');
  }, [filter.searchQuery]);

  useEffect(() => {
    setDateFrom(toInputValue(filter.dateRange?.start));
    setDateTo(toInputValue(filter.dateRange?.end));
  }, [filter.dateRange]);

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

  const handlePlatformToggle = (platform: SocialPlatform) => {
    const platforms = filter.platforms || [];
    const newPlatforms = platforms.includes(platform)
      ? platforms.filter(p => p !== platform)
      : [...platforms, platform];

    setFilter({
      ...filter,
      platforms: newPlatforms.length > 0 ? newPlatforms : undefined,
    });
  };

  const handleAssigneeToggle = (userId: string) => {
    const assigneeIds = filter.assigneeIds || [];
    const newAssigneeIds = assigneeIds.includes(userId)
      ? assigneeIds.filter(id => id !== userId)
      : [...assigneeIds, userId];

    setFilter({
      ...filter,
      assigneeIds: newAssigneeIds.length > 0 ? newAssigneeIds : undefined,
    });
  };

  const handleDateChange = (from: string, to: string) => {
    setDateFrom(from);
    setDateTo(to);
    setFilter({
      ...filter,
      // Einseitige Grenzen als offener Bereich (Sentinels); Start lokal parsen,
      // sonst UTC-Versatz und Posts zwischen 0 und 2 Uhr fallen raus.
      dateRange:
        from || to
          ? {
              start: from ? parseLocalDate(from) : new Date(0),
              end: to ? new Date(to + 'T23:59:59') : new Date('9999-12-31T23:59:59'),
            }
          : undefined,
    });
  };

  // "Meine Aufgaben" = Personen-Filter exakt auf mich — nutzt den vorhandenen
  // assigneeIds-Filter und wirkt damit in allen Ansichten
  const onlyMineActive =
    !!currentUser &&
    filter.assigneeIds?.length === 1 &&
    filter.assigneeIds[0] === currentUser.id;

  const toggleOnlyMine = () => {
    if (!currentUser) return;
    setFilter({
      ...filter,
      assigneeIds: onlyMineActive ? undefined : [currentUser.id],
    });
  };

  const clearFilters = () => {
    setSearchQuery('');
    setDateFrom('');
    setDateTo('');
    setFilter({});
  };

  const hasActiveFilters =
    filter.searchQuery ||
    (filter.priorities && filter.priorities.length > 0) ||
    (filter.tags && filter.tags.length > 0) ||
    (filter.platforms && filter.platforms.length > 0) ||
    (filter.assigneeIds && filter.assigneeIds.length > 0) ||
    filter.dateRange;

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
    <div className="bg-white border-b border-gray-200 px-3 sm:px-6 py-3">
      <div className="flex flex-wrap items-center gap-2 sm:gap-4">
        <div className="relative basis-full sm:basis-auto sm:flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Tasks durchsuchen..."
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {currentUser && (
          <button
            onClick={toggleOnlyMine}
            title="Nur Aufgaben anzeigen, denen ich zugewiesen bin"
            className={`flex items-center gap-2 px-3 sm:px-4 py-2 border rounded-lg transition-colors ${
              onlyMineActive
                ? 'bg-blue-50 border-blue-300 text-blue-700'
                : 'border-gray-300 hover:bg-gray-50'
            }`}
          >
            <CircleUser className="w-4 h-4" />
            Meine Aufgaben
          </button>
        )}

        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2 px-3 sm:px-4 py-2 border rounded-lg transition-colors ${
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
            className="flex items-center gap-2 px-3 sm:px-4 py-2 text-gray-600 hover:text-gray-900 transition-colors"
          >
            <X className="w-4 h-4" />
            Zurücksetzen
          </button>
        )}
      </div>

      {showFilters && (
        <div className="mt-3 sm:mt-4 p-3 sm:p-4 bg-gray-50 rounded-lg space-y-3 sm:space-y-4">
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

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Plattformen
            </label>
            <div className="flex flex-wrap gap-2">
              {allPlatforms.map(platform => (
                <button
                  key={platform}
                  type="button"
                  onClick={() => handlePlatformToggle(platform)}
                  className={`transition-opacity ${
                    filter.platforms?.includes(platform)
                      ? 'opacity-100'
                      : 'opacity-40 hover:opacity-70'
                  }`}
                >
                  <SocialPlatformBadge platform={platform} size="md" />
                </button>
              ))}
            </div>
          </div>

          {users.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Mitarbeiter
              </label>
              <div className="flex flex-wrap gap-2">
                {users.map(user => {
                  const isActive = filter.assigneeIds?.includes(user.id);
                  return (
                    <button
                      key={user.id}
                      onClick={() => handleAssigneeToggle(user.id)}
                      className={`flex items-center gap-2 px-3 py-1 text-sm rounded-lg border transition-colors ${
                        isActive
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-gray-300 hover:bg-gray-100'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: user.color }}
                      />
                      {user.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Zeitraum (Veröffentlichung)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => handleDateChange(e.target.value, dateTo)}
                className="px-3 py-1 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                aria-label="Von"
              />
              <span className="text-sm text-gray-500">bis</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => handleDateChange(dateFrom, e.target.value)}
                className="px-3 py-1 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                aria-label="Bis"
              />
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
