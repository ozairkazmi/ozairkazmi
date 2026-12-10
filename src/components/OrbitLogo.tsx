import React from 'react';
import { User } from 'lucide-react';

export function OrbitLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="16" cy="16" r="13.5" stroke="#EAE7EF" strokeWidth="1.5" />
      <ellipse
        cx="16"
        cy="16"
        rx="12.5"
        ry="5.5"
        transform="rotate(-28 16 16)"
        stroke="#7251C7"
        strokeWidth="1.75"
      />
      <circle cx="16" cy="16" r="4.25" fill="#17151D" />
      <circle cx="25.2" cy="11.2" r="2.2" fill="#7251C7" />
    </svg>
  );
}

interface OrbitAvatarProps {
  src?: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  hasStory?: boolean;
  orbitRing?: boolean;
  onClick?: () => void;
}

const SIZE_MAP = {
  xs: { outer: 'w-7 h-7', icon: 14, text: 'text-[11px]' },
  sm: { outer: 'w-9 h-9', icon: 16, text: 'text-xs' },
  md: { outer: 'w-11 h-11', icon: 18, text: 'text-sm' },
  lg: { outer: 'w-16 h-16', icon: 24, text: 'text-lg' },
  xl: { outer: 'w-24 h-24', icon: 34, text: 'text-2xl' },
};

export const OrbitAvatar: React.FC<OrbitAvatarProps> = ({
  src,
  name,
  size = 'md',
  hasStory = false,
  orbitRing = false,
  onClick,
}) => {
  const [failed, setFailed] = React.useState(false);
  const dims = SIZE_MAP[size];

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  const initial = name?.trim()?.charAt(0)?.toUpperCase() || '';

  const ringClass = hasStory
    ? 'ring-2 ring-[#7251C7] ring-offset-2 ring-offset-white'
    : orbitRing
      ? 'ring-1 ring-[#7251C7]/40 ring-offset-2 ring-offset-white'
      : 'ring-1 ring-[#EAE7EF]';

  const content = (
    <div
      className={`relative inline-flex items-center justify-center rounded-full bg-[#F8F7FB] text-[#777381] overflow-hidden shrink-0 ${dims.outer} ${ringClass}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={name || 'User avatar'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : initial ? (
        <span className={`font-display font-semibold text-[#17151D] select-none ${dims.text}`}>
          {initial}
        </span>
      ) : (
        <User size={dims.icon} strokeWidth={1.75} className="text-[#777381]" />
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="relative inline-flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7251C7] transition-transform duration-150 hover:scale-[1.03]"
        aria-label={name ? `Open ${name}` : 'Open profile'}
      >
        {content}
        {orbitRing && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#7251C7] border-2 border-white"
          />
        )}
      </button>
    );
  }

  return (
    <span className="relative inline-flex items-center justify-center shrink-0">
      {content}
      {orbitRing && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#7251C7] border-2 border-white"
        />
      )}
    </span>
  );
};
