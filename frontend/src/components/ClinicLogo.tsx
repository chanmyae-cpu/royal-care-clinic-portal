import React from 'react';

interface ClinicLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const ClinicLogo: React.FC<ClinicLogoProps> = ({
  className = '',
  size = 'md',
}) => {
  const dims =
    size === 'lg' ? 'h-16 w-16' : size === 'sm' ? 'h-8 w-8' : 'h-11 w-11';

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-label="Royal Care Clinic Emblem"
      className={`${dims} ${className}`}
    >
      {/* Botanical Shield Frame */}
      <path
        d="M32 6C42 9.5 50 11 54 12V31C54 44.5 44.5 53.8 32 58C19.5 53.8 10 44.5 10 31V12C14 11 22 9.5 32 6Z"
        className="fill-clinic-sage/75 stroke-clinic-teal dark:fill-[#162C24] dark:stroke-emerald-400"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Gentle Inner Laurel Leaf Arcs */}
      <path
        d="M21 43C18.5 38 17.5 32.5 18.2 26.5"
        className="stroke-clinic-teal/55 dark:stroke-emerald-300/55"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M43 43C45.5 38 46.5 32.5 45.8 26.5"
        className="stroke-clinic-teal/55 dark:stroke-emerald-300/55"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Balanced Clinic Sanctuary Arch & Heartbeat Ribbon */}
      <path
        d="M19 32H25.5L29 22.5L34.5 40.5L38 29.5L40.5 32H45"
        className="stroke-clinic-teal dark:stroke-emerald-300"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
