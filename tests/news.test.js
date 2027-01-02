import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { NEWS, NEWS_VERSION, tabSeen } from '../src/ui/news';

describe('novedades', () => {
  it('versiones en orden y la última es la que se avisa', () => {
    const vs = NEWS.map((n) => n.v);
    expect(vs).toEqual([...vs].sort((a, b) => a - b)); expect(new Set(vs).size).toBe(vs.length); expect(NEWS_VERSION).toBe(Math.max(...vs));
  });
  it('todo bloque de versión escrito en el fichero está en la lista', () => {
    const src = readFileSync(new URL('../src/ui/news.js', import.meta.url), 'utf8');
    expect([...src.matchAll(/^\s+v: (\d+),/gm)].length).toBe(NEWS.length);
  });
  it('sin almacenamiento no falla', () => expect(tabSeen('photo')).toBe(false));
});
