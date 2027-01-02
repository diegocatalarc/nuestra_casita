import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buttonOf, direct, GESTURES, ICON, MENU, SEASON_ICON, visibleMenu, WEATHER_ICON } from '../src/game/menu';
import { FEATURE_CHAPTER } from '../src/game/unlocks';
import { tutorialSteps } from '../src/ui/Tutorial';

const all = Object.values(MENU).flat();
describe('menú', () => {
  it('ninguna función se pierde ni sale dos veces', () => {
    // lo que se abre en el propio mundo o no es un botón
    const elsewhere = ['help', 'chat', 'craft', 'vitals', 'emotes', 'market_shop', 'market_up', 'explore_diary'];
    for (const id of Object.keys(FEATURE_CHAPTER)) if (!elsewhere.includes(id)) expect(buttonOf(id), id).toBeTruthy();
    const ids = [...all, ...GESTURES]; expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(26);
  });
  it('cada función y cada tiempo tienen su dibujo', () => {
    for (const k of [...Object.values(ICON), ...Object.keys(MENU).map((k) => k), 'gestos', 'charla', 'ajustes', 'pista', 'centrar', 'moneda', 'energia', 'hambre', ...SEASON_ICON, ...Object.values(WEATHER_ICON)]) expect(existsSync(`src/assets/menu/${k}.webp`), k).toBe(true);
    for (const id of all) expect(ICON[id], id).toBeTruthy();
  });
  it('solo salen los botones con algo dentro', () => {
    expect(visibleMenu((id) => ['story', 'orders'].includes(id))).toEqual([{ id: 'diario', items: ['story', 'orders'] }]);
    expect(direct({ id: 'construir', items: ['build'] })).toBe(true); expect(direct({ id: 'valle', items: ['market'] })).toBe(false);
  });
  it('los pasos del tutorial señalan algo que está en la barra', () => { for (const s of tutorialSteps({ user: { uid: 'a' }, crops: {} })) if (s.hl) expect(buttonOf(s.hl), s.id).toBeTruthy(); });
  it('los textos del juego no nombran los menús de antes', () => {
    for (const f of ['src/ui/Tutorial.jsx', 'src/game/story/stepHints.js', 'src/game/expediente.js', 'src/ui/FamilyPanel.jsx', 'src/game/hints.js', 'src/game/hintNeeds.js', 'src/game/pinned.js', 'src/game/actions/vitals.js', 'src/game/actions/craft.js', 'src/game/actions/base.js', 'src/ui/FieldLesson.jsx']) expect(readFileSync(f, 'utf8').replace(/ \/\/ .*$/gm, ''), f).not.toMatch(/\((en )?(Hogar|Juntos|Mundo|Comercio)\)|🗺️ Explorar|botón 😴|menú 😊|📖 Diario del Valle|(?:🏪 Mercado|🔨 Construir|🐾 Animales|📋 Pedidos|🛋️ Decorar|📐 Terreno|🎒 Mochila)(?!")/);
  });
});
