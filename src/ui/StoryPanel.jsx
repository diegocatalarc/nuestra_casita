import { useGame } from '../store/gameStore';
import { BOOK_TITLES, CHAPTERS, bookOf, chapterLabel } from '../game/story/chapters';
import { currentChapter, chapterStatus, canClaim, claimedChapters, storyFinished, hasStory, storyOf } from '../game/story/engine';
import { completeStep, claimStoryChapter, startStory } from '../game/actions';
import { ITEMS } from '../game/constants';
import { castById } from '../game/story/characters';
import { replayScene, sceneExists } from '../game/story/director';
import { stepHint } from '../game/story/stepHints';
import { hintContext } from './hintActions';
import { LETTERS, envelopeWon, letterReady, letterTitle } from '../game/story/letters';
import Modal from './Modal';
import { t } from '../i18n';

export const rewardChips = (rw = {}) => [
  rw.coins && `+${rw.coins} 🪙`,
  rw.hearts && `+${rw.hearts} 🌟`,
  ...Object.entries(rw.items || {}).map(([k, n]) => `${ITEMS[k]?.emoji || '🎁'} ×${n}`),
  rw.piece && t("🕰️ Pieza del reloj"),
  rw.zone && '⛴️ ' + t("Transbordador a la isla"),
  rw.unlock && '🔓 ' + t("Desbloqueo"),
].filter(Boolean);

function Step({ row, inv, how }) {
  const { step, done, progress, target } = row;
  const cond = step.cond || {};
  const have = cond.type === 'deliver' && (inv?.[cond.item] || 0) >= (cond.n || 1);
  return (
    <div className={`goal ${done ? 'done' : ''}`}>
      <div className="g-top"><b>{done ? '✅' : '⬜'} {step.text}</b></div>
      {target > 1 && <div className="bar"><div style={{ width: `${(progress / target) * 100}%`, background: done ? '#8fd16a' : '#f48aa8' }} /></div>}
      {!done && how && <p className="g-how">💡 {how}</p>}
      <div className="g-bot">
        {target > 1 ? <small>{progress}/{target}</small> : <small>{done ? t("¡Hecho!") : ''}</small>}
        {cond.type === 'deliver' && !done && (
          <button className="btn primary big" disabled={!have} onClick={() => completeStep(step.id)}>
            {t("Entregar")} {ITEMS[cond.item]?.emoji} {cond.n || 1}
          </button>
        )}
      </div>
    </div>
  );
}

/** Las cartas de los expedientes de estación, para releerlas. */
function Letters({ couple }) {
  const won = LETTERS.map((l, k) => ({ ...l, k })).filter((l) => envelopeWon(couple, l.k)), wait = won.filter((l) => !letterReady(couple, l.k));
  return (
    <div>
      <h3>{t("Cartas del Ayuntamiento")}</h3>
      {won.filter((l) => letterReady(couple, l.k)).map((l) => (
        <details key={l.k} className="goal done exp-mail" style={{ marginTop: 8 }}>
          <summary><b>✉️ {letterTitle(l.k)}</b></summary>
          <p className="hint" style={{ whiteSpace: 'pre-line' }}>{[...l.body, l.sign].join('\n')}</p>
          <button className="btn ghost" onClick={() => { useGame.getState().set({ panel: null }); replayScene(`exp.carta${l.k}`); }}>{t("▶ Ver la escena otra vez")}</button>
        </details>
      ))}
      {wait.length > 0 && <p className="sub">✉️ {t("Remedios todavía está descifrando un sobre.")}</p>}
    </div>
  );
}

export default function StoryPanel() {
  const s = useGame();
  const started = hasStory(s);
  const cur = currentChapter(s, CHAPTERS);
  const status = cur && chapterStatus(s, cur);
  const ctx = cur && hintContext(); // dónde y cómo se hace cada paso, con lo que hay ahora
  const past = claimedChapters(s, CHAPTERS);
  const pieces = storyOf(s)?.pieces || 0;

  return (
    <Modal title={t("📖 Diario del Valle")} wide>
      <div className="goals">
        {!CHAPTERS.length && <p className="sub">{t("Las primeras cartas del valle están por llegar…")}</p>}
        {CHAPTERS.length > 0 && !started && (
          <>
            <p className="sub">{t("Un valle dormido espera a alguien de lejos. ¿Empezamos?")}</p>
            <button className="btn primary big" onClick={startStory}>{t("Abrir el diario")}</button>
          </>
        )}
        {started && cur && bookOf(cur) === 2 && <p className="sub">📕 {t("Libro II")} · {BOOK_TITLES[2]}</p>}
        {started && bookOf(cur) === 1 && <p className="sub">{t("Piezas del reloj")}: {pieces}/5 {'🕰️'.repeat(pieces)}</p>}
        {started && cur && (
          <div className="quest">
            <div className="q-head">
              <h3>📜 {cur.title}<br /><small>{chapterLabel(cur)}</small></h3>
              <span className="chip">{status.doneCount}/{status.total}</span>
            </div>
            {sceneExists(`${cur.id}.intro`) && <button className="btn ghost" onClick={() => { useGame.getState().set({ panel: null }); replayScene(`${cur.id}.intro`); }}>{t("▶ Ver la escena otra vez")}</button>}
            {cur.from && <div className="who">{t("De")}: {castById[cur.from]?.name || cur.from}</div>}
            {cur.letter && <p className="hint" style={{ whiteSpace: 'pre-line' }}>{cur.letter}</p>}
            {status.steps.map((row) => <Step key={row.step.id} row={row} inv={s.couple?.inventory} how={row.done ? null : stepHint(cur, row.step, s, { ...ctx, last: status.total - status.doneCount === 1 }, row.progress).how} />)}
            <div className="costs">{rewardChips(cur.reward).map((c) => <span key={c} className="chip">{c}</span>)}</div>
            <button className="btn primary big" disabled={!canClaim(s, cur, CHAPTERS)} onClick={() => claimStoryChapter(cur.id)}>
              {canClaim(s, cur, CHAPTERS) ? t("Reclamar") : t("Completa los pasos para reclamar")}
            </button>
          </div>
        )}
        {started && storyFinished(s, CHAPTERS) && <p className="sub">{t("🌟 Fin de los dos libros. El Valle y la isla se quedan en casa.")}</p>}
        {past.length > 0 && (
          <div>
            <h3>{t("Capítulos anteriores")}</h3>
            {past.map((c) => (
              <details key={c.id} className="goal done" style={{ marginTop: 8 }}>
                <summary><b>✅ {bookOf(c) === 2 ? '📕 ' : ''}{c.title}</b></summary>
                {c.letter && <p className="hint" style={{ whiteSpace: 'pre-line' }}>{c.letter}</p>}
                {sceneExists(`${c.id}.outro`) && <button className="btn ghost" onClick={() => { useGame.getState().set({ panel: null }); replayScene(`${c.id}.outro`); }}>{t("▶ Ver la escena otra vez")}</button>}
              </details>
            ))}
          </div>
        )}
        {[0, 1, 2, 3].some((k) => envelopeWon(s.couple, k)) && <Letters couple={s.couple} />}
      </div>
    </Modal>
  );
}
