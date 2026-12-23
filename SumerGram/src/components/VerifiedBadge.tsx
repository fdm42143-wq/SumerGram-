import React, { useId } from 'react';
import type { VerificationBadge } from '../types/sumergram';

interface VerifiedBadgeProps {
  badge?: VerificationBadge;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({
  badge = 'none',
  size = 'sm',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  if (!badge || badge === 'none') return null;

  const px = size === 'lg' ? 21 : size === 'md' ? 17 : 15;

  if (badge === 'developer') {
    const gradId = `sg-dev-${uid}`;
    return (
      <span
        title="مطور سومرگرام الرسمي"
        className={`inline-flex shrink-0 items-center justify-center align-middle drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)] ${className}`}
      >
        <svg width={px} height={px} viewBox="0 0 24 24" fill="none" aria-label="موثق مطور">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="48%" stopColor="#2AABEE" />
              <stop offset="100%" stopColor="#6366F1" />
            </linearGradient>
          </defs>
          <path
            d="M12 1.5l2.6 2.2 3.4-.3 1.2 3.2 3 1.7-.7 3.3 1.7 3.1-2.5 2.2-.3 3.4-3.3.8-2.2 2.6-3.3-1.2-3.3 1.2-2.2-2.6-3.3-.8-.3-3.4-2.5-2.2 1.7-3.1-.7-3.3 3-1.7 1.2-3.2 3.4.3L12 1.5z"
            fill={`url(#${gradId})`}
          />
          <path
            d="M8.1 12.2l2.6 2.6 5.3-5.6"
            stroke="#FFFFFF"
            strokeWidth="2.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  if (badge === 'gold') {
    const gradId = `sg-gold-${uid}`;
    return (
      <span
        title="حساب/قناة موثقة ذهبي"
        className={`inline-flex shrink-0 items-center justify-center align-middle drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)] ${className}`}
      >
        <svg width={px} height={px} viewBox="0 0 24 24" fill="none" aria-label="موثق ذهبي">
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FCD34D" />
              <stop offset="55%" stopColor="#F5A623" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>
          <path
            d="M12 1.5l2.6 2.2 3.4-.3 1.2 3.2 3 1.7-.7 3.3 1.7 3.1-2.5 2.2-.3 3.4-3.3.8-2.2 2.6-3.3-1.2-3.3 1.2-2.2-2.6-3.3-.8-.3-3.4-2.5-2.2 1.7-3.1-.7-3.3 3-1.7 1.2-3.2 3.4.3L12 1.5z"
            fill={`url(#${gradId})`}
          />
          <path
            d="M8.1 12.2l2.6 2.6 5.3-5.6"
            stroke="#FFFFFF"
            strokeWidth="2.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  return (
    <span
      title="حساب موثق"
      className={`inline-flex shrink-0 items-center justify-center align-middle drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)] ${className}`}
    >
      <svg width={px} height={px} viewBox="0 0 24 24" fill="none" aria-label="موثق أزرق">
        <path
          d="M12 1.5l2.6 2.2 3.4-.3 1.2 3.2 3 1.7-.7 3.3 1.7 3.1-2.5 2.2-.3 3.4-3.3.8-2.2 2.6-3.3-1.2-3.3 1.2-2.2-2.6-3.3-.8-.3-3.4-2.5-2.2 1.7-3.1-.7-3.3 3-1.7 1.2-3.2 3.4.3L12 1.5z"
          fill="#2AABEE"
        />
        <path
          d="M8.1 12.2l2.6 2.6 5.3-5.6"
          stroke="#FFFFFF"
          strokeWidth="2.55"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
};
