import { ALL_RECIPES, ITEMS, SIERRA_RES } from '../game/constants';
import { fromText } from '../game/pinned';
import { useGame } from '../store/gameStore';
import { recipeInfo } from '../game/actions';
import { t } from '../i18n';
import { useThumb } from './thumbs';

/** Un objeto del juego: su retrato 3D o, si no lo hay (todavía), su emoji. */
export function Thing({ id, emoji }) {
  const url = useThumb(id);
  return url ? <img className="thing" src={url} alt="" draggable={false} /> : <span className="thing emo" aria-hidden="true">{emoji || ITEMS[id]?.emoji || '•'}</span>;
}
export const RecipeThing = ({ id }) => <Thing id={Object.keys(ALL_RECIPES[id].out)[0]} emoji={recipeInfo(id).emoji} />;
/** Qué da la receta: «×2», prenda o mejora. */
export const outText = (id) => Object.entries(ALL_RECIPES[id].out).map(([k, v]) => (k === 'unlock' ? t("👗 prenda") : k === 'upgrade' ? t("⬆️ mejora") : `×${v}`)).join(' ');
export const itemName = (k) => ITEMS[k]?.label || k;
/** «1 🪵 Madera (de los árboles)»: de dónde sale, si falta una sola cosa; con más, para que quepa, solo lo de la Sierra. */
export function lackText(lack) {
  const c = useGame.getState().couple, from = (k) => (lack.length === 1 || k in SIERRA_RES ? fromText(k, c) : '');
  return lack.map((x) => `${x.short} ${ITEMS[x.k]?.emoji || ''} ${itemName(x.k)}${from(x.k) ? ` (${from(x.k)})` : ''}`).join(' · ');
}
