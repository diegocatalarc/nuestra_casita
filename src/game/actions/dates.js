import { commit, st } from './core';

/** Ya no hay citas. Si una partida se quedó con una a medias, se cierra sin más (los recuerdos de las que hubo no se tocan). La llama App.jsx. */
export function datesTick() { if (st().couple?.date) commit([{ op: 'patch', data: { date: null } }]); }
