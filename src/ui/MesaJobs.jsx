import { useGame } from '../store/gameStore';
import { ALL_RECIPES, CRAFT, ITEMS, SKILLS } from '../game/constants';
import { canAfford, jobList, skillLv, stationPlaced } from '../game/logic';
import { assistCraft, cancelRequest, collectCraft, openForge, recipeInfo, startCraft } from '../game/actions';
import { isForge } from '../game/fogones';
import { fmtDuration } from '../game/time';
import { t } from '../i18n';
import { RecipeThing } from './Thing';

/** Pizarra de la mesa: trabajos en marcha (echar una mano, recoger) y peticiones (hacérselo a la otra persona, cancelar la propia). */
export default function MesaJobs({ st }) {
  const now = useGame((s) => s.now), uid = useGame((s) => s.user.uid);
  const players = st.couple.players || {}, inv = st.couple.inventory || {};
  const jobs = jobList(st.crafts).sort((a, b) => a.end - b.end), asks = Object.values(st.crafts).filter((j) => j.state === 'request' && ALL_RECIPES[j.recipe]);
  return (
    <div className="mesa-jobs">
      <p>{t("Trabajos: {0}/{1}", [jobs.length, CRAFT.slots])} · {SKILLS.craft.emoji} {t("Artesanía nivel {0}", [skillLv(st.couple, 'craft')])}</p>
      {!jobs.length && !asks.length && <p className="dim">{t("No hay nada en marcha. Lo que fabriques saldrá aquí y, al terminar, irá solo a la mochila.")}</p>}
      {jobs.map((j) => {
        const left = Math.max(0, j.end - now), pct = Math.min(100, ((now - j.start) / (j.end - j.start)) * 100);
        return (
          <div className="mesa-job" key={j.id}>
            <RecipeThing id={j.recipe} />
            <div><b>{recipeInfo(j.recipe).label}</b><small>{players[j.by]?.name || ''} · {left ? fmtDuration(left) : t("¡Listo!")}{j.assisted ? t(" · con ayuda 🤝") : ''}{j.forged ? t(" · forjado ⚒️") : ''}</small><i><i style={{ width: `${pct}%` }} /></i></div>
            {left > 0 && isForge(j) && !j.forged && stationPlaced(st.decor, 'forge') && <button onClick={() => openForge({ job: j.id })}>{t("⚒️ Forjar")}</button>}
            {!left ? <button onClick={() => collectCraft(j.id)}>{t("Recoger")}</button> : j.by !== uid && !j.assisted ? <button onClick={() => assistCraft(j.id)}>{t("🤝 Ayudar")}</button> : null}
          </div>
        );
      })}
      {asks.map((q) => {
        const mine = q.by === uid, r = ALL_RECIPES[q.recipe], label = recipeInfo(q.recipe).label;
        return (
          <div className="mesa-job" key={q.id}>
            <span className="thing emo">🙏</span>
            <div><b>{mine ? t("Pediste: {0}", [label]) : t("{0} te pide: {1}", [players[q.by]?.name || t("La otra persona"), label])}</b><small>{Object.entries(r.in).map(([k, n]) => <span key={k} className={(inv[k] || 0) >= n ? '' : 'lack'}>{ITEMS[k]?.emoji} {inv[k] || 0}/{n} </span>)}</small></div>
            {mine ? <button onClick={() => cancelRequest(q.id)}>{t("Cancelar")}</button> : <button disabled={!stationPlaced(st.decor, r.station) || !canAfford(inv, r.in) || jobs.length >= CRAFT.slots} onClick={() => startCraft(q.recipe, q.id)}>{t("Fabricárselo")}</button>}
          </div>
        );
      })}
    </div>
  );
}
