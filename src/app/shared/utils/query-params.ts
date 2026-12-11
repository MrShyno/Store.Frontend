/**
 * Gridify query encoding — one helper for every list endpoint (plan §24.6c,
 * §28.1). Feature services build `filter`/`orderBy` here instead of
 * hand-concatenating strings, so escaping is consistent and no list request
 * drifts from the backend contract.
 *
 * Gridify syntax used by the API: `Field=value,Other>value`, values separated
 * by `,`; reserved characters are escaped with a backslash.
 */

export type GridifyOperator = '=' | '!=' | '>' | '<' | '>=' | '<=' | '=*' | '!*';

export interface GridifyFilter {
  readonly field: string;
  readonly value: string | number | boolean | null | undefined;
  /** Defaults to `'='` (equality). */
  readonly operator?: GridifyOperator;
}

export type SortDirection = 'asc' | 'desc';

export interface GridifySort {
  readonly field: string;
  readonly direction?: SortDirection;
}

export interface ListQueryInput {
  readonly filters?: readonly GridifyFilter[];
  readonly sort?: readonly GridifySort[];
  readonly page?: number;
  readonly pageSize?: number;
}

const RESERVED_RE = /([\\/,])/g;

/** Escapes Gridify's reserved characters inside a filter value. */
export function escapeGridifyValue(value: string): string {
  return value.replace(RESERVED_RE, '\\$1');
}

/**
 * Builds the `filter` parameter, or `undefined` when there is nothing to
 * filter. Empty/`null` values are dropped rather than sent as `Field=`.
 */
export function buildGridifyFilter(filters: readonly GridifyFilter[] | undefined): string | undefined {
  if (!filters?.length) {
    return undefined;
  }

  const clauses = filters
    .filter((filter) => filter.value !== null && filter.value !== undefined && filter.value !== '')
    .map((filter) => {
      const operator = filter.operator ?? '=';
      const value = typeof filter.value === 'boolean' ? String(filter.value) : escapeGridifyValue(String(filter.value));

      return `${filter.field}${operator}${value}`;
    });

  return clauses.length ? clauses.join(',') : undefined;
}

/**
 * Builds `Field asc|desc` order terms, or `undefined` when unsorted.
 *
 * The direction is always explicit because that is the encoding the desktop
 * list sent (`createdAt desc`) and therefore the form the backend has always
 * parsed for this endpoint. `-Field` is equivalent to Gridify, but "equivalent"
 * is not "byte-identical", and the re-skin may not change a query parameter.
 */
export function buildGridifyOrderBy(sorts: readonly GridifySort[] | undefined): string | undefined {
  if (!sorts?.length) {
    return undefined;
  }

  const terms = sorts
    .filter((sort) => sort.field)
    .map((sort) => `${sort.field} ${sort.direction ?? 'asc'}`);

  return terms.length ? terms.join(',') : undefined;
}

/**
 * The single shape every paged list request uses. Keys with no value are
 * omitted so the query string stays identical to today's behaviour.
 */
export function buildGridifyParams(input: ListQueryInput): Record<string, string | number> {
  const params: Record<string, string | number> = {};

  const filter = buildGridifyFilter(input.filters);

  if (filter) {
    params['filter'] = filter;
  }

  const orderBy = buildGridifyOrderBy(input.sort);

  if (orderBy) {
    params['orderBy'] = orderBy;
  }

  if (input.page !== undefined) {
    params['page'] = input.page;
  }

  if (input.pageSize !== undefined) {
    params['pageSize'] = input.pageSize;
  }

  return params;
}
