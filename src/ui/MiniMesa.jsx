import { useEffect, useState } from 'react';
import { useGame } from '../store/gameStore';
import { ALL_RECIPES, ITEMS } from '../game/constants';
import { discoverRecipe, recipeInfo, startCraft } from '../game/actions';
import { craftDur } from '../game/logic';
import { fmtDuration } from '../game/time';
import { knowsRecipe } from '../game/patterns';
import { canPut, ghostsOf, gridFor, INGREDIENTS, leftOf, matchGrid, problemOf, putAt, smallNow, unitsOf } from '../game/mesa';
import { t } from '../i18n';
import { Thing, RecipeThing, itemName, outText } from './Thing';
import { problemText } from './mesaText';
import './mesa.css';

const EMPTY = Array(4).fill(null);
/** Cuadrícula de 2×2 de la mochila: lo pequeño se fabrica en cualquier sitio, con las mismas formas que en la mesa. */
export default function MiniMesa() {
  const couple = useGame((s) => s.couple), decor = useGame((s) => s.decor), crafts = useGame((s) => s.crafts), inv = couple?.inventory;
  const [cells, setCells] = useState(EMPTY), [held, setHeld] = useState(null), [note, setNote] = useState('');
  const st = { couple, decor, crafts }, id = matchGrid(cells, 2), problem = id && problemOf(st, id), left = leftOf(inv, cells, id), units = unitsOf(cells, id), ghosts = ghostsOf(inv, cells, id);
  useEffect(() => { if (id && !knowsRecipe(couple, id)) discoverRecipe(id); }, [id]);
  const list = INGREDIENTS.filter((k) => (inv?.[k] || 0) > 0 || cells.includes(k)), quick = smallNow(st).slice(0, 6);
  const tap = (i) => {
    setNote('');
    if (cells[i]) return setCells(putAt(cells, i, null));
    if (!held) return setNote(t("Elige antes un material"));
    if (!canPut(inv, cells, held, i)) return setNote(t("No queda más: {0}", [itemName(held)]));
    setCells(putAt(cells, i, held));
  };
  return (
    <section className="mini-mesa" aria-label={t("Fabricar aquí mismo")}>
      <h3>{t("🔨 Fabricar aquí mismo")}</h3>
      <div className="mm-top">
        <div className="mm-grid">{cells.map((k, i) => <button key={i} data-mini={i} className={ghosts[i] ? 'ghost' : ''} aria-label={t("Casilla {0}: {1}", [i + 1, k ? itemName(k) : t("vacía")])} onClick={() => tap(i)}>{k && <Thing id={k} />}{k && units[i] > 1 && <b>×{units[i]}</b>}</button>)}</div>
        <div className="mm-out">
          <div>{id ? <><RecipeThing id={id} /><b>{recipeInfo(id).label} <small>{outText(id)}</small></b></> : <small>{t("Lo pequeño, de 2×2 casillas, se hace sin ir a la mesa.")}</small>}</div>
          <button className="btn primary" disabled={!id || !!problem} onClick={() => startCraft(id)}>{t("Fabricar")}{id ? ` · ${fmtDuration(craftDur(couple, ALL_RECIPES[id]) * 1000)}` : ''}</button>
        </div>
      </div>
      <p role="status" className="hint">{note || (problem ? problemText(problem) : held && !id ? t("{0} en la mano: toca una casilla", [`${ITEMS[held]?.emoji || ''} ${itemName(held)}`]) : id ? t("¡Todo listo! Pulsa «Fabricar»") : t("Toca un material y luego una casilla."))}</p>
      <div className="mm-bag">{list.map((k) => <button key={k} data-mm={k} className={held === k ? 'on' : ''} aria-pressed={held === k} aria-label={t("{0}: quedan {1}", [itemName(k), left(k)])} disabled={!left(k) && held !== k} onClick={() => { setNote(''); setHeld(held === k ? null : k); }}><Thing id={k} /><b>{left(k)}</b></button>)}</div>
      {quick.length > 0 && <div className="mm-quick"><small>{t("Con lo que hay:")}</small>{quick.map((r) => <button key={r} data-quick={r} onClick={() => { setNote(''); setHeld(null); setCells(gridFor(r, 2)); }}>{recipeInfo(r).emoji} {recipeInfo(r).label}</button>)}</div>}
    </section>
  );
}
