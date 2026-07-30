import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { User } from '../types';
import { useBoardStore } from '../store/useBoardStore';
import UserAvatar from './UserAvatar';

interface AssigneePickerProps {
  value: string[];
  onChange: (ids: string[]) => void;
}

// Suchfeld mit Dropdown; ausgewählte Personen hängen als entfernbare Chips
// (Avatar + Name) am Feld — wie Tags.
export default function AssigneePicker({ value, onChange }: AssigneePickerProps) {
  const { users, getUser } = useBoardStore();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = value.map(id => getUser(id)).filter((u): u is User => !!u);
  const matches = users.filter(
    user =>
      !value.includes(user.id) &&
      (user.name.toLowerCase().includes(query.trim().toLowerCase()) ||
        user.email.toLowerCase().includes(query.trim().toLowerCase()))
  );

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const add = (userId: string) => {
    onChange([...value, userId]);
    setQuery('');
    setActiveIndex(0);
  };

  const remove = (userId: string) => {
    onChange(value.filter(id => id !== userId));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex(i => Math.min(i + 1, matches.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      // Enter wählt aus, statt das Formular abzuschicken
      e.preventDefault();
      if (open && matches[activeIndex]) add(matches[activeIndex].id);
    } else if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'Backspace' && !query && value.length > 0) {
      remove(value[value.length - 1]);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex flex-wrap items-center gap-2 w-full px-3 py-2 border border-gray-300 rounded-lg focus-within:ring-2 focus-within:ring-blue-500">
        {selected.map(user => (
          <span
            key={user.id}
            className="inline-flex items-center gap-1.5 pl-1 pr-2 py-1 bg-gray-100 rounded-full text-sm"
          >
            <UserAvatar user={user} size="sm" />
            {user.name}
            <button
              type="button"
              onClick={() => remove(user.id)}
              className="p-0.5 hover:bg-gray-200 rounded-full transition-colors"
              title={`${user.name} entfernen`}
            >
              <X className="w-3 h-3 text-gray-500" />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={query}
          onChange={e => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={selected.length === 0 ? 'Person suchen…' : ''}
          className="flex-1 min-w-[8rem] outline-none text-sm py-0.5"
        />
      </div>

      {open && matches.length > 0 && (
        <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-20 max-h-56 overflow-y-auto">
          {matches.map((user, index) => (
            <button
              key={user.id}
              type="button"
              onClick={() => add(user.id)}
              onMouseEnter={() => setActiveIndex(index)}
              className={`w-full flex items-center gap-2 px-3 py-2 text-left ${
                index === activeIndex ? 'bg-blue-50' : ''
              }`}
            >
              <UserAvatar user={user} size="sm" />
              <span className="text-sm text-gray-900">{user.name}</span>
              <span className="text-xs text-gray-400 truncate">{user.email}</span>
            </button>
          ))}
        </div>
      )}

      {open && matches.length === 0 && query.trim() && (
        <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-20 px-3 py-2 text-sm text-gray-400">
          Niemanden gefunden
        </div>
      )}
    </div>
  );
}
