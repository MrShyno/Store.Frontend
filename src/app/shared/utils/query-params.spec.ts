import { buildGridifyFilter, buildGridifyOrderBy, buildGridifyParams, escapeGridifyValue } from './query-params';

describe('Gridify query encoding', () => {
  it('builds a filter from clauses and drops empty values', () => {
    expect(
      buildGridifyFilter([
        { field: 'status', value: 'Pending' },
        { field: 'phone', operator: '=*', value: '0912' },
        { field: 'email', value: null },
        { field: 'name', value: '' }
      ])
    ).toBe('status=Pending,phone=*0912');
  });

  it('returns undefined when there is nothing to filter', () => {
    expect(buildGridifyFilter([])).toBeUndefined();
    expect(buildGridifyFilter(undefined)).toBeUndefined();
    expect(buildGridifyFilter([{ field: 'a', value: '' }])).toBeUndefined();
  });

  it('escapes Gridify reserved characters in values', () => {
    expect(escapeGridifyValue('a,b/c\\d')).toBe('a\\,b\\/c\\\\d');
    expect(buildGridifyFilter([{ field: 'name', value: 'a,b' }])).toBe('name=a\\,b');
  });

  it('builds order terms in the desktop encoding, direction always explicit', () => {
    expect(
      buildGridifyOrderBy([
        { field: 'createdAt', direction: 'desc' },
        { field: 'name' }
      ])
    ).toBe('createdAt desc,name asc');
    expect(buildGridifyOrderBy([{ field: 'name', direction: 'asc' }])).toBe('name asc');
    expect(buildGridifyOrderBy([{ field: 'createdAt', direction: 'desc' }])).toBe('createdAt desc');
    expect(buildGridifyOrderBy([])).toBeUndefined();
  });

  it('omits absent parameters so the query string matches today', () => {
    expect(buildGridifyParams({ page: 1, pageSize: 20 })).toEqual({ page: 1, pageSize: 20 });

    expect(
      buildGridifyParams({
        filters: [{ field: 'status', value: 'Pending' }],
        sort: [{ field: 'createdAt', direction: 'desc' }],
        page: 2,
        pageSize: 10
      })
    ).toEqual({
      filter: 'status=Pending',
      orderBy: 'createdAt desc',
      page: 2,
      pageSize: 10
    });
  });

  it('supports comparison operators used by date ranges', () => {
    expect(
      buildGridifyFilter([
        { field: 'createdAt', operator: '>=', value: '2026-01-01' },
        { field: 'createdAt', operator: '<', value: '2026-02-01' }
      ])
    ).toBe('createdAt>=2026-01-01,createdAt<2026-02-01');
  });

  it('encodes booleans as Gridify literals', () => {
    expect(buildGridifyFilter([{ field: 'isActive', value: true }])).toBe('isActive=true');
  });
});
