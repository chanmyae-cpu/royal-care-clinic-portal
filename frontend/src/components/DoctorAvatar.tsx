import React from 'react';
import {
  Activity,
  Baby,
  Bone,
  Brain,
  HeartPulse,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface DoctorAvatarProps {
  name: string;
  specialty: string;
  size?: 'sm' | 'md' | 'lg';
}

const SPECIALTY_THEME: Record<
  string,
  { bg: string; ring: string; iconColor: string; Icon: React.FC<{ className?: string }> }
> = {
  Cardiology: {
    bg: 'bg-gradient-to-br from-rose-50 to-orange-50',
    ring: 'ring-rose-200/70',
    iconColor: 'text-rose-600',
    Icon: HeartPulse,
  },
  Dermatology: {
    bg: 'bg-gradient-to-br from-amber-50 to-orange-50',
    ring: 'ring-amber-200/70',
    iconColor: 'text-amber-600',
    Icon: Sparkles,
  },
  Pediatrics: {
    bg: 'bg-gradient-to-br from-emerald-50 to-teal-50',
    ring: 'ring-emerald-200/70',
    iconColor: 'text-emerald-600',
    Icon: Baby,
  },
  Orthopedics: {
    bg: 'bg-gradient-to-br from-stone-100 to-emerald-50',
    ring: 'ring-stone-300/70',
    iconColor: 'text-clinic-ink',
    Icon: Bone,
  },
  Neurology: {
    bg: 'bg-gradient-to-br from-teal-50 to-cyan-50',
    ring: 'ring-teal-200/70',
    iconColor: 'text-clinic-teal',
    Icon: Brain,
  },
  'General Medicine': {
    bg: 'bg-gradient-to-br from-clinic-sage to-emerald-50',
    ring: 'ring-clinic-teal/25',
    iconColor: 'text-clinic-teal',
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
  name,
  specialty,
  size = 'md',
}) => {
  const theme = SPECIALTY_THEME[specialty] ?? SPECIALTY_THEME['General Medicine'];
  const { Icon } = theme;
  const initials = getDoctorInitials(name);

  const sizeClass =
    size === 'lg'
      ? 'h-16 w-16 rounded-2xl text-lg'
      : size === 'sm'
        ? 'h-10 w-10 rounded-xl text-xs'
        : 'h-14 w-14 rounded-2xl text-base';

  return (
    <div className="relative shrink-0">
      <div
        className={`flex items-center justify-center font-display font-bold text-clinic-ink ring-1 ${theme.bg} ${theme.ring} ${sizeClass}`}
      >
        <span>{initials}</span>
      </div>
      <span
        title={`${specialty} · Verified Specialist`}
        className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-white bg-white shadow-sm"
      >
        <Icon className={`h-3.5 w-3.5 ${theme.iconColor}`} />
      </span>
      {size === 'lg' && (
        <span className="sr-only">
          <ShieldCheck />
        </span>
      )}
    </div>
  );
};
