import { CRAFT, STATIONS } from '../game/constants';
import { t } from '../i18n';
import { lackText } from './Thing';

/** Por qué no se puede fabricar, dicho con claridad. */
export function problemText(p) {
  switch (p?.kind) {
    case 'closed': return t("🔒 Esta obra se abre más adelante en la historia");
    case 'owned': return t("✅ Esta prenda ya está en el Vestidor");
    case 'station': return t("Hace falta «{0}»: se coloca en el jardín con 🛋️ Decorar", [STATIONS[p.station].label]);
    case 'locked': return t("🔒 Hace falta: {0}", [p.why]);
    case 'lack': return t("Falta: {0}", [lackText(p.lack)]);
    case 'slots': return t("Ya hay {0} trabajos en marcha: espera a que acabe uno", [CRAFT.slots]);
    default: return '';
  }
}
