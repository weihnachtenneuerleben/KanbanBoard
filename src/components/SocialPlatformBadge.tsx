import { SocialPlatform } from '../types';
import { Instagram, Linkedin, Facebook, Youtube, Twitter } from 'lucide-react';

interface SocialPlatformBadgeProps {
  platform: SocialPlatform;
  size?: 'sm' | 'md' | 'lg';
}

export default function SocialPlatformBadge({ platform, size = 'sm' }: SocialPlatformBadgeProps) {
  const configs = {
    instagram: {
      icon: Instagram,
      label: 'Instagram',
      color: 'bg-gradient-to-br from-purple-500 via-pink-500 to-orange-500 text-white',
    },
    tiktok: {
      icon: () => (
        <svg className={iconSizes[size]} viewBox="0 0 24 24" fill="currentColor">
          <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-5.2 1.74 2.89 2.89 0 012.31-4.64 2.93 2.93 0 01.88.13V9.4a6.84 6.84 0 00-1-.05A6.33 6.33 0 005 20.1a6.34 6.34 0 0010.86-4.43v-7a8.16 8.16 0 004.77 1.52v-3.4a4.85 4.85 0 01-1-.1z"/>
        </svg>
      ),
      label: 'TikTok',
      color: 'bg-black text-white',
    },
    linkedin: {
      icon: Linkedin,
      label: 'LinkedIn',
      color: 'bg-blue-700 text-white',
    },
    facebook: {
      icon: Facebook,
      label: 'Facebook',
      color: 'bg-blue-600 text-white',
    },
    twitter: {
      icon: Twitter,
      label: 'X (Twitter)',
      color: 'bg-black text-white',
    },
    youtube: {
      icon: Youtube,
      label: 'YouTube',
      color: 'bg-red-600 text-white',
    },
  };

  const config = configs[platform];
  const Icon = config.icon;

  const sizes = {
    sm: 'px-2 py-1 text-xs gap-1',
    md: 'px-3 py-1.5 text-sm gap-1.5',
    lg: 'px-4 py-2 text-base gap-2',
  };

  const iconSizes = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  };

  return (
    <span className={`inline-flex items-center rounded-full font-medium ${config.color} ${sizes[size]}`}>
      <Icon className={iconSizes[size]} />
      <span>{config.label}</span>
    </span>
  );
}
