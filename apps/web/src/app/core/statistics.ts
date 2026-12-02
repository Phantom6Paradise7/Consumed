import type { Item } from './bridge';

export interface MonthBucket {
  month: number;
  label: string;
  count: number;
}

export interface FilmStatistics {
  count: number;
  averageRating: number | null;
  topGenre: string | null;
  topDirector: string | null;
  months: MonthBucket[];
}

export interface BookStatistics {
  count: number;
  pages: number;
  averageRating: number | null;
  topPublisher: string | null;
  months: MonthBucket[];
}

export interface Statistics {
  year: number;
  films: FilmStatistics;
  books: BookStatistics;
}

const MONTH_LABELS = [
  'JAN',
  'FEV',
  'MAR',
  'ABR',
  'MAI',
  'JUN',
  'JUL',
  'AGO',
  'SET',
  'OUT',
  'NOV',
  'DEZ',
] as const;

const CONSUMED_ON_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

interface ParsedDate {
  year: number;
  month: number;
}

function parseConsumedOn(value: string | undefined): ParsedDate | null {
  if (value === undefined) {
    return null;
  }

  const match = CONSUMED_ON_PATTERN.exec(value);

  if (match === null) {
    return null;
  }

  const [, rawYear = '', rawMonth = '', rawDay = ''] = match;
  const year = Number(rawYear);
  const month = Number(rawMonth);
  const day = Number(rawDay);

  if (year <= 0 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  return { year, month };
}

function emptyMonths(): MonthBucket[] {
  return MONTH_LABELS.map((label, index) => ({
    month: index + 1,
    label,
    count: 0,
  }));
}

function increment(counts: Map<string, number>, value: string): void {
  const trimmed = value.trim();

  if (trimmed === '') {
    return;
  }

  counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
}

function pickTop(counts: Map<string, number>): string | null {
  let best: string | null = null;
  let bestCount = 0;

  for (const [value, count] of counts) {
    if (
      best === null ||
      count > bestCount ||
      (count === bestCount && value.localeCompare(best, 'pt-BR') < 0)
    ) {
      best = value;
      bestCount = count;
    }
  }

  return best;
}

function average(values: number[]): number | null {
  if (values.length === 0) {
    return null;
  }

  return Math.round((values.reduce((total, value) => total + value, 0) / values.length) * 10) / 10;
}

export function availableYears(items: Item[]): number[] {
  const years = new Set<number>();

  for (const item of items) {
    const parsed = parseConsumedOn(item.consumed_on);

    if (parsed !== null) {
      years.add(parsed.year);
    }
  }

  return [...years].sort((left, right) => right - left);
}

export function computeStatistics(items: Item[], year: number): Statistics {
  const filmMonths = emptyMonths();
  const bookMonths = emptyMonths();
  const filmRatings: number[] = [];
  const bookRatings: number[] = [];
  const genres = new Map<string, number>();
  const directors = new Map<string, number>();
  const publishers = new Map<string, number>();
  let filmCount = 0;
  let bookCount = 0;
  let pages = 0;

  for (const item of items) {
    const parsed = parseConsumedOn(item.consumed_on);

    if (parsed === null || parsed.year !== year) {
      continue;
    }

    if (item.type === 'filme') {
      filmCount += 1;
      filmMonths[parsed.month - 1]!.count += 1;

      if (item.rating !== undefined) {
        filmRatings.push(item.rating);
      }
      if (item.genre !== undefined) {
        increment(genres, item.genre);
      }
      for (const director of item.director ?? []) {
        increment(directors, director);
      }
      continue;
    }

    if (item.reading_status !== 'lido') {
      continue;
    }

    bookCount += 1;
    bookMonths[parsed.month - 1]!.count += 1;

    if (item.rating !== undefined) {
      bookRatings.push(item.rating);
    }
    if (item.pages !== undefined) {
      pages += item.pages;
    }
    if (item.publisher !== undefined) {
      increment(publishers, item.publisher);
    }
  }

  return {
    year,
    films: {
      count: filmCount,
      averageRating: average(filmRatings),
      topGenre: pickTop(genres),
      topDirector: pickTop(directors),
      months: filmMonths,
    },
    books: {
      count: bookCount,
      pages,
      averageRating: average(bookRatings),
      topPublisher: pickTop(publishers),
      months: bookMonths,
    },
  };
}
