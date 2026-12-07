import { useState } from 'react';
import { STAR_ICON_URL } from '../utils/telegram';

interface StarIconProps {
  className?: string;
  alt?: string;
}

export function StarIcon({
  className = 'h-10 w-auto',
  alt = 'Telegram Stars',
}: StarIconProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <svg
        viewBox="0 0 36 36"
        fill="none"
        aria-label={alt}
        className={className}
      >
        <path
          d="M18 3.5L22.2 12.1L31.7 13.5L24.8 20.2L26.5 29.6L18 25.1L9.5 29.6L11.2 20.2L4.3 13.5L13.8 12.1L18 3.5Z"
          fill="#FFC833"
          stroke="#F5820D"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <img
      src={STAR_ICON_URL}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`object-contain select-none pointer-events-none shrink-0 ${className}`}
      draggable={false}
    />
  );
}
