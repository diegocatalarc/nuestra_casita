import { useGame } from '../../store/gameStore';
import { serverNow } from '../time';
import { dayUTC } from '../logic';
import { ISLE_DOCK, WILD, dockHere, onIsle, valleyDock, wildAt } from '../austral';
import { me } from '../runtime';
import { makeHappy } from '../beasts';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { goAndDo } from './base';
import { coinOp, doAnim, fx, logActivity, once, st, statOp, toast } from './core';
import { jumpTo } from './mounts';

// =====================================================================
//  TIERRA AUSTRAL: transbordador y fauna
// =====================================================================
/** Tocar el embarcadero: acercarse y abrir el billete. */
export function openFerry() {
  const d = dockHere(st().world, me.x);
  if (d) goAndDo(d.x, d.z, () => useGame.setState({ ferry: true }), 1.8);
}
/** Cruzar el mar (en los dos sentidos, gratis). */
export function sail() {
  const s = st(), back = onIsle(me.x);
  useGame.setState({ ferry: false });
  if (!s.couple?.zones?.austral) return;
  const to = back ? valleyDock(s.world) : ISLE_DOCK;
  if (!to) return;
  jumpTo(to.x + (back ? -0.6 : 0.9), to.z, back ? t("⛴️ De vuelta en el Valle") : t("⛴️ ¡Tierra Austral a la vista!"), 'wave');
}

/** Saludar a un animal salvaje: una vez al día por especie (para los dos). La primera vez, unas monedas. */
export function greetWild(slot, sp) {
  const p = wildAt(slot, serverNow());
  goAndDo(p.x, p.z, () => {
    const s = st(), w = WILD[sp], day = dayUTC(serverNow()), rec = s.couple.wild?.[sp], q = wildAt(slot, serverNow());
    doAnim('wave', 1200); sfx('love'); makeHappy('w' + slot, 1900);
    fx(w.emoji + ' 💗', q.x, q.z);
    toast(`${w.emoji} ${w.facts[(rec?.n || 0) % w.facts.length]}`);
    if (rec?.day === day) return;
    const ops = [{ op: 'patch', data: { [`wild.${sp}.day`]: day } }, { op: 'inc', field: `wild.${sp}.n`, by: 1 }, statOp('wild', 1)];
    let first = false;
    once(`wild.${sp}`, (c) => {
      const seen = c.wild?.[sp]; first = !seen;
      return seen?.day === day ? 'done' : [...ops, ...(first ? [coinOp(w.coins)] : [])];
    }).then((ok) => { if (ok && first) { logActivity('discover', `${w.emoji} ${w.name}`); toast(t("📷 Primer encuentro: {0} · +{1} 🪙", [w.name, w.coins])); } });
  }, 2.2);
}
