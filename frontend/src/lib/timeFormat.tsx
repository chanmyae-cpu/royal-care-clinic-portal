import React from 'react';
import { Moon, Sun, Sunrise, Sunset } from 'lucide-react';

export type DaypartKey = 'morning' | 'afternoon' | 'evening' | 'night';

export interface FormattedTime12h {
  time12: string;
  period: 'AM' | 'PM';
  full: string;
  daypart: DaypartKey;
}

export function getDaypartFromHour(hour24: number): DaypartKey {
  if (hour24 < 12) return 'morning';
  if (hour24 < 17) return 'afternoon';
  if (hour24 < 20) return 'evening';
  return 'night';
}

export function formatTime12h(hhmm: string): FormattedTime12h {
  const [hRaw, mRaw] = hhmm.split(':');
  const h24 = Number.parseInt(hRaw || '0', 10);
  const mins = (mRaw || '00').slice(0, 2);
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const time12 = `${h12}:${mins}`;
  return {
    time12,
    period,
    full: `${time12} ${period}`,
    daypart: getDaypartFromHour(h24),
  };
}

export function formatSlotRange12h(hhmm: string, durationMinutes = 20): string {
  const [hRaw, mRaw] = hhmm.split(':');
  const h24 = Number.parseInt(hRaw || '0', 10);
  const mins = Number.parseInt((mRaw || '00').slice(0, 2), 10);
  const totalEnd = h24 * 60 + mins + durationMinutes;
  const endH = Math.floor(totalEnd / 60) % 24;
  const endM = totalEnd % 60;
  const endStr = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
  return `${formatTime12h(hhmm).full} – ${formatTime12h(endStr).full}`;
}

export function getLiveMandalayClock12h(): {
  full: string;
  daypart: DaypartKey;
} {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Yangon',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const h24 = Number.parseInt(parts.find((p) => p.type === 'hour')?.value || '0', 10);
  const min = parts.find((p) => p.type === 'minute')?.value || '00';
  const sec = parts.find((p) => p.type === 'second')?.value || '00';
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;

  return {
    full: `${h12}:${min}:${sec} ${period}`,
    daypart: getDaypartFromHour(h24),
  };
}

export const DaypartIcon: React.FC<{
  daypart: DaypartKey;
  className?: string;
}> = ({ daypart, className = 'h-3.5 w-3.5' }) => {
  if (daypart === 'morning') {
    return <Sunrise className={`${className} text-amber-500`} />;
  }
  if (daypart === 'afternoon') {
    return <Sun className={`${className} text-orange-500`} />;
  }
  if (daypart === 'evening') {
    return <Sunset className={`${className} text-rose-500`} />;
  }
  return <Moon className={`${className} text-sky-400`} />;
};
