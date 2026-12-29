import { useMesa } from '../../store/mesaStore';
import { mesaCovered, mesaFront, pickMesa } from '../mesaSite';
import { gridFor, tabOf } from '../mesa';
import { me } from '../runtime';
import { sfx } from '../audio';
import { t } from '../../i18n';
import { goAndDo } from './base';
import { commit, st, toast } from './core';

// =====================================================================
//  MESA DE TRABAJO (3×3)
// =====================================================================
/** Coloca la mesa la primera vez (y solo la mueve si una versión antigua del juego construyó encima). Cada segundo desde App. */
let placing = 0;
export function ensureMesa() {
  const s = st(), c = s.couple;
  if (!c || !s.world || !['buildings', 'decor', 'crops', 'soil'].every((k) => s.loaded[k])) return;
  if (!s.buildings.house || (c.mesa && !mesaCovered(s, c.mesa)) || Date.now() < placing) return;
  const p = pickMesa(s.world, s);
  if (c.mesa && c.mesa.x === p.x && c.mesa.z === p.z) return;
  placing = Date.now() + 8000;
  commit([{ op: 'patch', data: { mesa: p } }]);
}

/** Va hasta la mesa y la abre. `tab`/`station`: sección del libro; `recipe`: la deja colocada; `jobs`: abre la pizarra. */
export function openMesa({ tab, station, recipe, jobs = false } = {}) {
  const s = st(), site = s.couple?.mesa;
  s.set({ panel: null });
  if (s.region !== 'valley') return toast(t("🛠️ La mesa de trabajo está en el Valle, junto a la casita"));
  if (me.boat) return toast(t("🛠️ Baja del bote para ir a la mesa de trabajo"));
  if (!site) return toast(t("🛠️ La mesa de trabajo se está montando: espera un momento"));
  if (s.tool !== 'interact') s.setTool('interact');
  const f = mesaFront(site), far = Math.hypot(me.x - f.x, me.z - f.z);
  const ok = goAndDo(f.x, f.z, () => {
    me.rot = Math.PI; me.path = []; me.moving = false;
    const m = useMesa.getState(), patch = { open: true, jobs, sheet: false, held: null, hint: null, asked: !!recipe, order: {} };
    if (recipe) Object.assign(patch, { cells: gridFor(recipe), tab: tabOf(recipe), page: 0, want: recipe });
    if (tab || station) Object.assign(patch, { tab: tab || 'adv', page: 0, want: station || null });
    m.set(patch); sfx('pop');
  }, 1.1);
  if (ok && far > 6) toast(t("🛠️ Vas hacia la mesa de trabajo"));
}
export function closeMesa() { if (useMesa.getState().open) { useMesa.getState().set({ open: false, held: null, sheet: false, jobs: false }); sfx('pop', 0.6); } }
