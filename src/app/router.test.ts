import { describe, expect, it } from 'vitest';
import { matchPath, parseHash } from './router';

describe('parseHash', () => {
  it.each([
    ['', '/'],
    ['#', '/'],
    ['#/', '/'],
    ['#/today', '/today'],
    ['#/today/', '/today'],
    ['#products', '/products'],
    ['#/products/12', '/products/12'],
  ])('reads %j as the path %j', (hash, path) => {
    expect(parseHash(hash).path).toBe(path);
  });

  it('reads the query string', () => {
    const route = parseHash('#/food?date=2026-12-17&meal=lunch');
    expect(route.path).toBe('/food');
    expect(route.query.get('date')).toBe('2026-12-17');
    expect(route.query.get('meal')).toBe('lunch');
  });
});

describe('matchPath', () => {
  it('matches a static path', () => {
    expect(matchPath('/today', '/today')).toEqual({});
  });

  it('extracts named parameters', () => {
    expect(matchPath('/products/:id', '/products/12')).toEqual({ id: '12' });
  });

  it('decodes parameters', () => {
    expect(matchPath('/exercises/:id', '/exercises/bench%20press')).toEqual({ id: 'bench press' });
  });

  it('rejects paths with a different shape', () => {
    expect(matchPath('/products/:id', '/products')).toBeNull();
    expect(matchPath('/products/:id', '/workout/12')).toBeNull();
    expect(matchPath('/today', '/today/extra')).toBeNull();
  });

  it('rejects a malformed escape sequence', () => {
    expect(matchPath('/exercises/:id', '/exercises/%E0%A4%A')).toBeNull();
  });
});
