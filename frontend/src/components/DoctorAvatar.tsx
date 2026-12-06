import React, { useState } from 'react';
import {
  Activity,
  Baby,
  Bone,
  Brain,
  HeartPulse,
  Sparkles,
} from 'lucide-react';

interface DoctorAvatarProps {
  doctorId?: string;
  name: string;
  specialty: string;
  size?: 'sm' | 'md' | 'lg';
}

const SPECIALTY_THEME: Record<
  string,
  { bg: string; ring: string; iconColor: string; Icon: React.FC<{ className?: string }> }
> = {
  Cardiology: {
    bg: 'bg-gradient-to-br from-rose-50 to-orange-50 dark:from-rose-950/50 dark:to-orange-950/40',
    ring: 'ring-rose-200/80 dark:ring-rose-500/30',
    iconColor: 'text-rose-600 dark:text-rose-400',
    Icon: HeartPulse,
  },
  Dermatology: {
    bg: 'bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/50 dark:to-orange-950/40',
    ring: 'ring-amber-200/80 dark:ring-amber-500/30',
    iconColor: 'text-amber-600 dark:text-amber-400',
    Icon: Sparkles,
  },
  Pediatrics: {
    bg: 'bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/50 dark:to-teal-950/40',
    ring: 'ring-emerald-200/80 dark:ring-emerald-500/30',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    Icon: Baby,
  },
  Orthopedics: {
    bg: 'bg-gradient-to-br from-stone-100 to-emerald-50 dark:from-stone-800 dark:to-emerald-950/40',
    ring: 'ring-stone-300/80 dark:ring-stone-600',
    iconColor: 'text-clinic-ink dark:text-emerald-300',
    Icon: Bone,
  },
  Neurology: {
    bg: 'bg-gradient-to-br from-teal-50 to-cyan-50 dark:from-teal-950/50 dark:to-cyan-950/40',
    ring: 'ring-teal-200/80 dark:ring-teal-500/30',
    iconColor: 'text-clinic-teal dark:text-teal-300',
    Icon: Brain,
  },
  'General Medicine': {
    bg: 'bg-gradient-to-br from-clinic-sage to-emerald-50 dark:from-teal-950/50 dark:to-emerald-950/40',
    ring: 'ring-clinic-teal/30 dark:ring-teal-500/30',
    iconColor: 'text-clinic-teal dark:text-teal-300',
    Icon: Activity,
  },
};

function getDoctorInitials(name: string): string {
  const parts = name
    .replace(/^Dr\.\s*/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'DR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const DoctorAvatar: React.FC<DoctorAvatarProps> = ({
  doctorId,
  name,
  specialty,
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const theme = SPECIALTY_THEME[specialty] ?? SPECIALTY_THEME['General Medicine'];
  const { Icon } = theme;
  const initials = getDoctorInitials(name);

  const sizeClass =
    size === 'lg'
      ? 'h-16 w-16 rounded-2xl text-lg'
      : size === 'sm'
        ? 'h-11 w-11 rounded-xl text-xs'
        : 'h-14 w-14 rounded-2xl text-base';

  const badgeSize = size === 'sm' ? 'h-5 w-5 -bottom-1 -right-1' : 'h-6 w-6 -bottom-1 -right-1';
  const photoSrc = doctorId ? `${import.meta.env.BASE_URL}doctors/${doctorId}.png` : null;

  return (
    <div className="relative shrink-0">
      <div
        className={`flex items-center justify-center overflow-hidden font-display font-bold text-clinic-ink ring-2 shadow-sm dark:text-white ${theme.bg} ${theme.ring} ${sizeClass}`}
      >
        {photoSrc && !imgFailed ? (
          <img
            src={photoSrc}
            alt={name}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover object-top"
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      <span
        title={specialty}
        className={`absolute flex items-center justify-center rounded-full border border-white bg-white shadow-sm dark:border-[#12211C] dark:bg-[#1A2E27] ${badgeSize}`}
      >
        <Icon className={`h-3.5 w-3.5 ${theme.iconColor}`} />
      </span>
    </div>
  );
};
