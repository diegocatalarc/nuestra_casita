// Qué hay en cada botón del menú, sin React: se comprueba en tests que no se pierde ninguna función y que cada una sale una sola vez.

/** Botón → lo que guarda dentro. «Mano» y «Plantar» actúan al tocarlos. */
export const MENU = {
  construir: ['build', 'decor', 'land'],
  mochila: ['inv', 'food', 'sleep', 'avatar'],
  diario: ['today', 'story', 'orders', 'quests', 'love', 'mem', 'album', 'mail'],
  valle: ['explore', 'market', 'animals', 'fish', 'events', 'minigames', 'family'],
};
/** Lo que vive en el menú de gestos (junto al chat). */
export const GESTURES = ['wave', 'hug', 'photo', 'gifts'];
/** Dibujo de cada función (src/assets/menu). */
export const ICON = {
  hand: 'mano', plant: 'plantar', build: 'edificios', decor: 'decorar', land: 'terreno', inv: 'mochila', food: 'comer', sleep: 'dormir', avatar: 'vestidor', today: 'hoy', story: 'historia', orders: 'pedidos', quests: 'metas', love: 'renombre',
  mem: 'recuerdos', album: 'album', mail: 'cartas', explore: 'mapa', market: 'mercado', animals: 'animales', fish: 'pesca', events: 'eventos', minigames: 'minijuegos', family: 'familia', photo: 'camara', gifts: 'regalo',
};
export const buttonOf = (id) => Object.keys(MENU).find((k) => MENU[k].includes(id)) || (id === 'hand' || id === 'plant' ? id : GESTURES.includes(id) ? 'gestos' : null);

/** Botones que se ven: solo los que tienen algo dentro. `shown(id)`: función abierta y con sentido en esta casita. */
export const visibleMenu = (shown) => Object.entries(MENU).map(([id, items]) => ({ id, items: items.filter(shown) })).filter((g) => g.items.length);

/** «Construir» con una sola cosa dentro la abre sin pasar por el tablón. */
export const direct = (g) => g.id === 'construir' && g.items.length === 1;
export const SEASON_ICON = ['primavera', 'verano', 'otono', 'invierno'];
export const WEATHER_ICON = { clear: 'sol', rain: 'lluvia', storm: 'lluvia', snow: 'nieve', fog: 'nubes' };
