import type { Item } from './bridge';
import { availableYears, computeStatistics } from './statistics';

function makeItem(overrides: Partial<Item> = {}): Item {
  return {
    id: 'item-1',
    type: 'filme',
    title: 'Item de teste',
    consumed_on: '2026-01-05',
    created_at: '2026-01-05T00:00:00.000Z',
    updated_at: '2026-01-05T00:00:00.000Z',
    ...overrides,
  };
}

describe('availableYears', () => {
  it('should return distinct years in descending order', () => {
    const items = [
      makeItem({ id: 'a', consumed_on: '2025-03-01' }),
      makeItem({ id: 'b', consumed_on: '2026-01-01' }),
      makeItem({ id: 'c', consumed_on: '2026-12-31' }),
    ];

    expect(availableYears(items)).toEqual([2026, 2025]);
  });

  it('should return an empty list when there are no items', () => {
    expect(availableYears([])).toEqual([]);
  });

  it('should ignore items with invalid consumed_on', () => {
    const items = [
      makeItem({ id: 'a', consumed_on: '2026-01-01' }),
      makeItem({ id: 'b', consumed_on: 'ontem' }),
      makeItem({ id: 'c', consumed_on: '2026-13-01' }),
    ];

    expect(availableYears(items)).toEqual([2026]);
  });
});

describe('computeStatistics', () => {
  it('should count films per month without mixing books', () => {
    const items = [
      makeItem({ id: 'jan-1', consumed_on: '2026-01-03' }),
      makeItem({ id: 'jan-2', consumed_on: '2026-01-31' }),
      makeItem({ id: 'fev-1', consumed_on: '2026-02-14' }),
      makeItem({
        id: 'livro',
        type: 'livro',
        reading_status: 'lido',
        consumed_on: '2026-01-05',
      }),
    ];

    const statistics = computeStatistics(items, 2026);

    expect(statistics.films.count).toBe(3);
    expect(statistics.books.count).toBe(1);
    expect(statistics.films.months[0]).toEqual({ month: 1, label: 'JAN', count: 2 });
    expect(statistics.films.months[1]).toEqual({ month: 2, label: 'FEV', count: 1 });
    expect(statistics.books.months[0]).toEqual({ month: 1, label: 'JAN', count: 1 });
    expect(statistics.films.months).toHaveLength(12);
    expect(statistics.books.months[11]?.label).toBe('DEZ');
  });

  it('should count only read books and sum the pages of those books', () => {
    const items = [
      makeItem({ id: 'lido', type: 'livro', reading_status: 'lido', pages: 100 }),
      makeItem({ id: 'lendo', type: 'livro', reading_status: 'lendo', pages: 200 }),
      makeItem({ id: 'nao', type: 'livro', reading_status: 'nao_lido', pages: 300 }),
      makeItem({ id: 'filme', type: 'filme', pages: 999 }),
    ];

    const statistics = computeStatistics(items, 2026);

    expect(statistics.books.count).toBe(1);
    expect(statistics.books.pages).toBe(100);
    expect(statistics.films.count).toBe(1);
  });

  it('should average film ratings and book ratings separately', () => {
    const items = [
      makeItem({ id: 'f1', rating: 8 }),
      makeItem({ id: 'f2', rating: 9 }),
      makeItem({ id: 'b1', type: 'livro', reading_status: 'lido', rating: 4 }),
      makeItem({ id: 'b2', type: 'livro', reading_status: 'lido', rating: 5 }),
      makeItem({ id: 'b3', type: 'livro', reading_status: 'lendo', rating: 10 }),
    ];

    const statistics = computeStatistics(items, 2026);

    expect(statistics.films.averageRating).toBe(8.5);
    expect(statistics.books.averageRating).toBe(4.5);
  });

  it('should pick the most frequent genre and break ties alphabetically', () => {
    const items = [
      makeItem({ id: 'a', genre: 'Drama' }),
      makeItem({ id: 'b', genre: 'Comédia' }),
      makeItem({ id: 'c', genre: 'Drama' }),
    ];

    expect(computeStatistics(items, 2026).films.topGenre).toBe('Drama');

    const tied = [makeItem({ id: 'd', genre: 'Terror' }), makeItem({ id: 'e', genre: 'Comédia' })];

    expect(computeStatistics(tied, 2026).films.topGenre).toBe('Comédia');
    expect(computeStatistics([makeItem({ id: 'f' })], 2026).films.topGenre).toBeNull();
  });

  it('should pick the most frequent director across the lists and break ties alphabetically', () => {
    const items = [
      makeItem({ id: 'a', director: ['Ana', 'Bia'] }),
      makeItem({ id: 'b', director: ['Bia'] }),
      makeItem({ id: 'c', director: ['Caio'] }),
    ];

    expect(computeStatistics(items, 2026).films.topDirector).toBe('Bia');

    const tied = [
      makeItem({ id: 'd', director: ['Zeca'] }),
      makeItem({ id: 'e', director: ['Ana'] }),
    ];

    expect(computeStatistics(tied, 2026).films.topDirector).toBe('Ana');
    expect(computeStatistics([makeItem({ id: 'f' })], 2026).films.topDirector).toBeNull();
  });

  it('should pick the most frequent publisher among read books and break ties alphabetically', () => {
    const items = [
      makeItem({ id: 'a', type: 'livro', reading_status: 'lido', publisher: 'Beta' }),
      makeItem({ id: 'b', type: 'livro', reading_status: 'lido', publisher: 'Alpha' }),
      makeItem({ id: 'c', type: 'livro', reading_status: 'lendo', publisher: 'Zeta' }),
    ];

    expect(computeStatistics(items, 2026).books.topPublisher).toBe('Alpha');

    const repeated = [
      ...items,
      makeItem({ id: 'd', type: 'livro', reading_status: 'lido', publisher: 'Alpha' }),
    ];

    expect(computeStatistics(repeated, 2026).books.topPublisher).toBe('Alpha');

    const withoutPublisher = [
      makeItem({ id: 'e', type: 'livro', reading_status: 'lido' }),
      makeItem({ id: 'f', type: 'livro', reading_status: 'lido', publisher: '   ' }),
    ];

    expect(computeStatistics(withoutPublisher, 2026).books.topPublisher).toBeNull();
  });

  it('should return zeros and nulls for an empty list without throwing', () => {
    const statistics = computeStatistics([], 2026);

    expect(statistics.year).toBe(2026);
    expect(statistics.films.count).toBe(0);
    expect(statistics.books.count).toBe(0);
    expect(statistics.books.pages).toBe(0);
    expect(statistics.films.averageRating).toBeNull();
    expect(statistics.books.averageRating).toBeNull();
    expect(statistics.films.topGenre).toBeNull();
    expect(statistics.films.topDirector).toBeNull();
    expect(statistics.books.topPublisher).toBeNull();
    expect(statistics.films.months).toHaveLength(12);
    expect(statistics.books.months).toHaveLength(12);
    expect(statistics.films.months.every((month) => month.count === 0)).toBe(true);
    expect(statistics.books.months.every((month) => month.count === 0)).toBe(true);
  });

  it('should ignore items from other years and invalid consumed_on', () => {
    const items = [
      makeItem({ id: 'a', consumed_on: '2025-12-31', rating: 10 }),
      makeItem({ id: 'b', consumed_on: '2026-01-01', rating: 8 }),
      makeItem({ id: 'c', consumed_on: '01/01/2026', rating: 10 }),
      makeItem({ id: 'd', consumed_on: '2026-00-10', rating: 10 }),
    ];

    const statistics = computeStatistics(items, 2026);

    expect(statistics.films.count).toBe(1);
    expect(statistics.films.averageRating).toBe(8);
    expect(statistics.films.months[0]?.count).toBe(1);
  });
});
