import { CRAFT, DECOR, STATIONS } from '../game/constants';
import { isUnlocked } from '../game/unlocks';
import { useGame } from '../store/gameStore';
import { t } from '../i18n';
import { lackText } from './Thing';
import { evidenceNow } from './useUnlocked';

/** ¿Ya existe el botón 🛋️ Decorar? Si no, no se manda a nadie a buscarlo. */
const canDecor = () => { const s = useGame.getState(); return isUnlocked(s.couple, 'decor', { evidence: evidenceNow(s) }); };

/** El nombre del mueble tal como sale en Decorar («Fragua», no «Herrería»). */
const stationName = (id) => (DECOR[STATIONS[id].decor] || STATIONS[id]).label;
/** Por qué no se puede fabricar, dicho con claridad. */
export function problemText(p) {
  switch (p?.kind) {
    case 'closed': return t("🔒 Esta obra se abre más adelante en la historia");
    case 'owned': return t("✅ Esta prenda ya está en el Vestidor");
    case 'station': return !canDecor() ? t("Hace falta «{0}»: se podrá colocar más adelante, en el capítulo 3", [stationName(p.station)]) : t("Hace falta «{0}»: se coloca en el jardín con Construir › Decorar", [stationName(p.station)]);
    case 'locked': return t("🔒 Hace falta: {0}", [p.why]);
    case 'lack': return t("Falta: {0}", [lackText(p.lack)]);
    case 'slots': return t("Ya hay {0} trabajos en marcha: espera a que acabe uno", [CRAFT.slots]);
    default: return '';
  }
}
