import { User } from '../types';
import { getInitials } from '../utils';

interface UserAvatarProps {
  user: User;
  size?: 'sm' | 'md' | 'lg';
  showName?: boolean;
}

export default function UserAvatar({ user, size = 'md', showName = false }: UserAvatarProps) {
  const sizes = {
    sm: 'w-6 h-6 text-xs',
    md: 'w-8 h-8 text-sm',
    lg: 'w-12 h-12 text-base',
  };

  return (
    <div className="flex items-center gap-2">
      <div
        className={`rounded-full flex items-center justify-center text-white font-semibold ${sizes[size]}`}
        style={{ backgroundColor: user.color || '#3b82f6' }}
        title={user.name}
      >
        {getInitials(user.name)}
      </div>
      {showName && (
        <div className="flex flex-col">
          <span className="text-sm font-medium text-gray-900">{user.name}</span>
          <span className="text-xs text-gray-500">
            {user.role === 'admin' ? 'Admin' : 'Mitglied'}
          </span>
        </div>
      )}
    </div>
  );
}
