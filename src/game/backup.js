// Copia de seguridad de la partida (un archivo JSON) y partida de prueba (la misma partida, copiada en este navegador, para probar sin arriesgar).
import { COLLECTIONS, SCHEMA_VERSION } from './initialState';
import { t } from '../i18n';

const APP = 'nuestra-casita', V = 1;
export const PRACTICE_KEY = 'nuestra-casita:practice:v1';
const FLAG = 'nc_practice', PREV = 'nc_practice_prev', LAST = 'nc_backup_at';
const MAX_PRACTICE = 1_500_000; // caracteres: por encima, la partida de prueba va sin fotos (el navegador guarda unos 5 MB en total)

const strip = ({ id, ...d }) => d; // en el store cada documento lleva su `id`, que en el servidor es el nombre del documento

/** Foto completa de la partida. Sin el código de invitación: quien reciba el archivo no puede entrar en la casita. */
export function makeBackup(s, now = Date.now()) {
  const { inviteCode, ...couple } = s.couple;
  const cols = Object.fromEntries(COLLECTIONS.map((c) => [c, Object.fromEntries(Object.entries(s[c] || {}).map(([id, d]) => [id, strip(d)]))]));
  return JSON.parse(JSON.stringify({ app: APP, v: V, at: now, uid: s.user.uid, name: couple.players?.[s.user.uid]?.name || s.user.name, couple, cols }));
}

/** ¿Han llegado ya todos los datos? Una copia a medias sería peor que ninguna. */
export const backupReady = (s) => !!s.couple && COLLECTIONS.every((c) => s.loaded?.[c]);

/** Lee y comprueba un archivo de copia. Lanza un error con texto para quien juega si no vale. */
export function parseBackup(text) {
  let b;
  try { b = JSON.parse(text); } catch { throw new Error(t("Ese archivo no es una copia de Nuestra Casita.")); }
  const obj = (o) => o && typeof o === 'object' && !Array.isArray(o);
  if (b?.app !== APP || !obj(b.couple) || !obj(b.cols) || !Number.isFinite(b.couple.seed) || !Array.isArray(b.couple.members) || !b.couple.members.includes(b.uid)) throw new Error(t("Ese archivo no es una copia de Nuestra Casita."));
  if (b.v > V || (b.couple.schemaVersion || 1) > SCHEMA_VERSION) throw new Error(t("La copia es de una versión más nueva del juego. Recarga la página y prueba otra vez."));
  return b;
}

/** La copia con la forma que guarda el modo local. Si pesa demasiado, sin las fotos. */
export function practiceDb(b) {
  const db = { couple: { ...b.couple, inviteCode: 'PRUEBA' } };
  for (const c of COLLECTIONS) db[c] = b.cols[c] || {};
  if (JSON.stringify(db).length > MAX_PRACTICE) db.memories = Object.fromEntries(Object.entries(db.memories).map(([id, { image, ...m }]) => [id, m]));
  return db;
}

export const practice = { closed: false }; // al salir ya no se guarda más: si no, el juego la volvería a escribir mientras recarga
export const inPractice = () => { try { return sessionStorage.getItem(FLAG) === '1'; } catch { return false; } };

/** Abre la copia como partida de prueba SOLO en esta pestaña. Lo guardado de la partida de verdad no se toca. */
export function openPractice(b) {
  try { localStorage.setItem(PRACTICE_KEY, JSON.stringify(practiceDb(b))); } catch { throw new Error(t("No hay sitio en este navegador para la partida de prueba.")); }
  if (!inPractice()) sessionStorage.setItem(PREV, JSON.stringify({ uid: sessionStorage.getItem('nc_uid'), user: sessionStorage.getItem('nc_user') }));
  sessionStorage.setItem('nc_uid', b.uid);
  sessionStorage.setItem('nc_user', JSON.stringify({ uid: b.uid, name: b.name, photo: null }));
  sessionStorage.setItem(FLAG, '1');
  location.reload();
}

/** Vuelve a la partida de verdad y borra la de prueba. */
export function leavePractice() {
  practice.closed = true;
  let prev = {};
  try { prev = JSON.parse(sessionStorage.getItem(PREV)) || {}; } catch { /* sin datos previos: se vuelve a la entrada */ }
  for (const [k, v] of [['nc_uid', prev.uid], ['nc_user', prev.user]]) { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); }
  sessionStorage.removeItem(FLAG); sessionStorage.removeItem(PREV);
  localStorage.removeItem(PRACTICE_KEY); localStorage.removeItem(`${PRACTICE_KEY}:seq`);
  location.reload();
}

export const lastBackup = () => { try { return +localStorage.getItem(LAST) || 0; } catch { return 0; } };
export const markBackup = (now = Date.now()) => { try { localStorage.setItem(LAST, String(now)); } catch { /* noop */ } };
export const backupName = (at) => { const d = new Date(at), p = (n) => String(n).padStart(2, '0'); return `nuestra-casita-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`; };
