// Estado mutable de alta frecuencia (60 fps). Vive fuera de React/zustand a propósito.
import { SPAWN } from './constants';
import { sfx } from './audio';
import { duoAnim } from './duo';

export const me = {
  x: SPAWN.x, z: SPAWN.z, rot: 0, moving: false,
  act: null, actUntil: 0, // animación de acción (water, harvest, build, wave, love…)
  path: [], pending: null, insideId: null,
  sleeping: false, sleepSpot: null, sleepAt: 0, tired: false,
  dayEnd: false, // durmiendo de noche: el resumen del día está a punto de salir o abierto (ui/DaySummaryModal.jsx)
  boat: false, passenger: null, // en el bote (passenger = uid de quien lo lleva)
  mount: null, mountPassenger: null, // a lomos de una montura ('donkey' | 'horse'); mountPassenger = uid de quien la lleva
  climb: null, // subiendo o bajando una escala de la Sierra: {x, z} de llegada (actions/sierra.js)
  soak: null, // en las termas: {back: {x, z}} (actions/laguna.js)
  bench: null, // en el banco de alerce: {id, side: 0|1, back, came, at} (actions/monte.js)
  sled: null, // en el trineo: {role: 'a'|'b', go, s (metros), until, back} (actions/laguna.js)
  duo: null, // gesto de dos en curso {kind, state: 'ask'|'go'|'on'|'no', role: 'a'|'b', id…} (actions/duo.js)
  play: null, // actividad para dos en directo {kind, state, role, id, arg, d} (actions/play.js)
  cam: 0, // 1 = con la cámara de fotos abierta; >1 = cuenta atrás (la otra persona ve el aviso)
  fish: null, // {x, z, state: 'wait'|'bite', biteAt, missAt} mientras pescas
};

/** Cámara: guiñada actual (la usa el movimiento relativo a la cámara) */
export const cam = { yaw: Math.PI / 4, zoom: 50 };

/** Jugadores remotos: uid → {x,z,rot,anim,tx,tz,trot,name,online,t,inside} */
export const others = {};
/** Posición viva de cada vecino del Valle (la escribe scene/Npcs.jsx; la lee la guía de objetivos). */
export const npcPos = {};
/** Vecino al que apunta el objetivo de la historia (scene/Npcs.jsx le pone un marcador). */
export const goal = { npc: null };
/** Compañía en solitario: `host` = vecino que espera en el sitio del paso {npc, x, z, until?}; `back` = vecino que devuelve un gesto {npc, anim, until}.
 *  Solo se ve en este dispositivo y solo cuando no hay nadie más conectado (la escribe actions/story.js, la dibuja scene/Npcs.jsx). */
export const company = { host: null, back: null };

/** Ids de edificios con alguien dentro (para desvanecer techos) */
export const occupied = new Set();

export function doAnim(name, ms = 900) {
  me.act = name;
  sfx(name);
  me.actUntil = performance.now() + ms;
}

/** Levantarse de las termas, del banco o del trineo parado antes de hacer otra cosa. false = va cuesta abajo y no puede. */
export function getUp() {
  const q = me.soak || me.bench || me.sled;
  if (!q) return true;
  if (me.sled?.go) return false;
  me.x = q.back.x; me.z = q.back.z; me.soak = me.bench = me.sled = null;
  return true;
}

export function currentAnim() {
  if (me.sled) return me.sled.role === 'b' ? 'sledb' : me.sled.go ? 'sled' : 'sledw';
  if (me.soak) return 'soak';
  if (me.bench) return 'bench';
  const duo = me.duo?.state === 'on' ? me.duo : null;
  if (duo) return duoAnim(duo);
  if (me.act && performance.now() < me.actUntil) return me.act;
  if (me.fish) return 'fish';
  if (me.boat) return me.moving && !me.passenger ? 'row' : 'sit';
  if (me.mount) return me.moving || (me.mountPassenger && me.mountMoving) ? 'ride' : 'rideStop';
  return me.moving ? 'walk' : 'idle';
}

export function remoteAnim(p) {
  return p.anim || 'idle';
}
