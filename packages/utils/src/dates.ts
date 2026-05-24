import { addDays, format, formatISO, parseISO } from 'date-fns';

export const today = (): Date => new Date(new Date().toISOString().slice(0, 10));
export const toIsoDate = (d: Date): string => formatISO(d, { representation: 'date' });
export const fromIsoDate = (s: string): Date => parseISO(s);
export const addDaysIso = (s: string, days: number): string => toIsoDate(addDays(parseISO(s), days));
export const formatDate = (d: Date | string, pattern = 'PP'): string =>
  format(typeof d === 'string' ? parseISO(d) : d, pattern);
