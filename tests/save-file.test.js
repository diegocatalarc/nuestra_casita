import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveFile } from '../src/game/saveFile';

afterEach(() => { delete globalThis.claude; });
describe('guardar archivos dentro de una página de Claude', () => {
  it('sin la vía de descargas avisa, y si aparece después la usa', async () => {
    globalThis.claude = { use: async () => null };
    await expect(saveFile('a.json', '{}')).rejects.toThrow('no-downloads');
    const save = vi.fn(async () => ({ status: 'saved' }));
    globalThis.claude = { use: async (n) => (n === 'downloads' ? { save } : null) };
    await saveFile('a.json', '{}');
    expect(save).toHaveBeenCalledWith({ filename: 'a.json', data: '{}' });
  });
});
