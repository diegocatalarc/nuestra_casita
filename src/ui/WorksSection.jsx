import { useGame } from '../store/gameStore';
import { ITEMS } from '../game/constants';
import { WORKS, WORK_RECIPES, workStatus } from '../game/story/works';
import { CHAPTERS } from '../game/story/chapters';
import { castById } from '../game/story/characters';
import { canAfford } from '../game/logic';
import { startCraft, assembleWork, WORK_TOGETHER_HEARTS } from '../game/actions';
import { t } from '../i18n';

const chips = (need, inv) => Object.entries(need).map(([k, n]) => (
  <span key={k} className={`chip ${(inv[k] || 0) >= n ? '' : 'lack'}`}>{ITEMS[k]?.emoji || '•'} {Math.min(inv[k] || 0, n)}/{n}</span>
));

/** Taller → Obras del Valle: piezas (con cadenas cortas) y montaje de la obra de cada capítulo. */
export default function WorksSection() {
  const couple = useGame((s) => s.couple);
  const inv = couple.inventory || {};
  const list = WORKS.map((w) => ({ w, st: workStatus(couple, w, CHAPTERS) }));
  const open = list.filter((x) => x.st.open && !x.st.done);
  const done = list.filter((x) => x.st.done);
  const next = list.find((x) => !x.st.open);
  const chapterNo = (id) => CHAPTERS.findIndex((c) => c.id === id) + 1;
  const npcName = (id) => castById?.[id]?.name || '';
  return (
    <div className="works">
      <h3>{t("📜 Obras del Valle")}</h3>
      <p className="sub">{t("Cada capítulo tiene una obra que se monta con piezas del Taller. Algunas piezas llevan otras piezas. Al montarla cuenta como un paso del capítulo, y si las piezas las hicisteis entre los dos, +{0} 💗.", [WORK_TOGETHER_HEARTS])}</p>
      {open.map(({ w, st }) => (
        <div key={w.id} className="work-card">
          <div className="work-head"><span className="emoji">{w.emoji}</span>
            <div className="grow"><b>{w.label}</b><small>{t("Capítulo {0}", [chapterNo(w.chapter)])}{npcName(w.npc) ? ` · ${npcName(w.npc)}` : ''}</small></div>
            <span className="chip">🪙 {w.reward.coins} · 💗 {w.reward.hearts}{st.together ? ` +${WORK_TOGETHER_HEARTS}` : ''}</span>
          </div>
          <p className="hint">{w.blurb}</p>
          <div className="work-parts">
            {w.parts.map((p) => {
              const r = WORK_RECIPES['r_' + p.id];
              return (
                <div key={p.id} className="work-part">
                  <b>{p.emoji} {p.label} <small>×{inv[p.id] || 0}</small></b>
                  <div className="costs">{chips(p.in, inv)}</div>
                  <button className={`btn ${canAfford(inv, r.in) ? 'primary' : 'ghost'}`} disabled={!canAfford(inv, r.in)} onClick={() => startCraft('r_' + p.id)}>{t("Fabricar")}</button>
                </div>
              );
            })}
          </div>
          <div className="work-foot">
            <span>{t("Para montarla:")} {Object.entries(w.need).map(([k, n]) => <span key={k} className={`chip ${(inv[k] || 0) >= n ? '' : 'lack'}`}>{ITEMS[k]?.label} {Math.min(inv[k] || 0, n)}/{n}</span>)}</span>
            <span className="hint">{st.together ? t("👫 A cuatro manos") : st.makers.length === 1 ? t("Falta que tu pareja haga alguna pieza para el extra 👫") : ''}</span>
            <button className="btn primary" disabled={!st.ready} onClick={() => assembleWork(w.id)}>{t("Montar la obra")}</button>
          </div>
        </div>
      ))}
      {next && <p className="hint">{t("🔒 Próxima obra en el capítulo {0}: {1} {2}", [chapterNo(next.w.chapter), next.w.emoji, next.w.label])}</p>}
      {done.length > 0 && <p className="hint">{t("✅ Terminadas: {0}", [done.map((x) => `${x.w.emoji} ${x.w.label}`).join(' · ')])}</p>}
    </div>
  );
}
