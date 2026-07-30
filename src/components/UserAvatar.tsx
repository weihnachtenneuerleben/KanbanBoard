import { User } from '../types';
import { getInitials, isOwnAvatarUrl } from '../utils';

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

  // fremde URLs nicht rendern (Tracking-Pixel) — nur unser Storage-Bucket
  const avatar = user.avatar && isOwnAvatarUrl(user.avatar) ? user.avatar : undefined;

  return (
    <div className="flex items-center gap-2">
      {avatar ? (
        <img
          src={avatar}
          alt={user.name}
          title={user.name}
          className={`rounded-full object-cover shrink-0 ${sizes[size]}`}
        />
      ) : (
        <div
          className={`rounded-full flex items-center justify-center text-white font-semibold shrink-0 ${sizes[size]}`}
          style={{ backgroundColor: user.color || '#3b82f6' }}
          title={user.name}
        >
          {getInitials(user.name)}
        </div>
      )}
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
