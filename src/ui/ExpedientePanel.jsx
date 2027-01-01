// El expediente de estación, visto de cerca: el corcho con sus seis hojas, la mesa con los premios y las carpetas de las cuatro estaciones.
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store/gameStore';
import { NOTE, ORDEN, PRIZE, SEASONS, TASKS, countOf, daysLeft, isFull, isOpen, needsNew, seasonAt, sheetOf, stampsOf } from '../game/expediente';
import { LETTERS, envelopeWon, letterReady } from '../game/story/letters';
import { stampSheet, takePrize } from '../game/actions';
import { replayScene } from '../game/story/director';
import { CHAPTERS } from '../game/story/chapters';
import { Thing } from './Thing';
import Modal from './Modal';
import { t } from '../i18n';
import './expediente.css';

/** Sello de tinta: dos aros y una marca. */
const Seal = ({ fresh }) => (
  <svg className={`exp-seal ${fresh ? 'fresh' : ''}`} viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="44" strokeWidth="7" /><circle cx="50" cy="50" r="33" strokeWidth="2.5" /><path d="M33 51 L46 64 L69 36" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function Sheet({ k, task, sheet, i }) {
  const done = !!sheet.ok?.[task.key], full = isFull(sheet, task), n = countOf(sheet, task);
  const was = useRef(done), [busy, setBusy] = useState(false), fresh = done && !was.current; // solo se anima el que se estampa con la hoja delante
  const body = (
    <>
      <i className="pin" />
      <span className="ic">{task.emoji}</span>
      <b>{task.text}</b>
      {done ? <small className="how">{t("Conforme. Consta y se archiva.")}</small> : <small className="how">{full ? t("Cumplido.") : task.how}</small>}
      {!done && <span className="cnt" aria-label={`${n}/${task.n}`}>{task.n <= 4 ? Array.from({ length: task.n }, (_, q) => <i key={q} className={q < n ? 'on' : ''} />) : <span className="bar"><i style={{ width: `${(n / task.n) * 100}%` }} /></span>}<em>{n}/{task.n}</em></span>}
      {full && !done && <span className="tap">{t("Toca para estampar")}</span>}
      {done && <Seal fresh={fresh} />}
    </>
  );
  const cls = `exp-sheet s${i}${done ? ' done' : full ? ' full' : ''}`;
  return full && !done
    ? <button className={cls} data-key={task.key} disabled={busy} onClick={async () => { setBusy(true); await stampSheet(k, task.key); setBusy(false); }}>{body}</button>
    : <div className={cls} data-key={task.key}>{body}</div>;
}

function Prize({ k, id, sheet, icon, title, text }) {
  const n = stampsOf(sheet), need = PRIZE[id].need, got = !!sheet[id], can = !got && n >= need, [busy, setBusy] = useState(false);
  return (
    <div className={`exp-prize ${got ? 'got' : can ? 'can' : ''}`} data-prize={id}>
      <span className="ic">{icon}</span>
      <div><b>{title}</b><small>{text}</small></div>
      {got ? <span className="ok">✓ {t("Recogido")}</span>
        : can ? <button className="btn primary" disabled={busy} onClick={async () => { setBusy(true); await takePrize(k, id); setBusy(false); }}>{t("Recoger")}</button>
          : <span className="need">{n}/{need}</span>}
    </div>
  );
}

export default function ExpedientePanel() {
  const couple = useGame((s) => s.couple), now = useGame((s) => s.now), cur = seasonAt(couple, now);
  const [sel, setSel] = useState(null), k = sel ?? cur, title = t("📮 Expediente de estación");
  useEffect(() => setSel(null), [cur]);
  if (!isOpen(couple)) return (
    <Modal title={title}>
      <div className="exp closed"><p className="exp-note">{t("El tablón está vacío. Remedios todavía ordena los cajones.")}</p><p className="sub">{t("Se abre al terminar el capítulo «{0}» de la historia.", [CHAPTERS.find((c) => c.id === 'c5').title])}</p></div>
    </Modal>
  );
  const sheet = needsNew(couple, k, now) ? {} : sheetOf(couple, k), S = SEASONS[k], all = sheetOf(couple, k), days = daysLeft(couple, now), wait = days + ((k - cur + 3) % 4) * 7;
  const again = all.veces > 0 && !sheet.s6, gold = !!all.bola && !sheet.s4;
  return (
    <Modal title={title} wide>
      <div className={`exp k${k}`}>
        <div className="exp-tabs" role="tablist">
          {SEASONS.map((q, i) => { const v = sheetOf(couple, i).veces || 0; return <button key={i} role="tab" aria-selected={i === k} className={`t${i}${i === k ? ' on' : ''}`} onClick={() => setSel(i)}>{q.emoji} <span>{q.name}</span>{v > 0 && <em title={t("Expediente cerrado")}>✓{v > 1 ? v : ''}</em>}{i === cur && <i className="now">{t("ahora")}</i>}</button>; })}
        </div>
        <div className="exp-board">
          <div className="exp-head">
            <p className="exp-note">{NOTE[k]}<span>— {t("Remedios")}</span></p>
            <p className="exp-days">{k === cur ? (days === 1 ? t("Hoy es el último día de {0}.", [S.name.toLowerCase()]) : t("Quedan {0} días de {1}.", [days, S.name.toLowerCase()])) : t("Vuelve en {0} días.", [wait])} {t("Basta con cuatro sellos; lo que no dé tiempo se guarda para el año que viene.")}</p>
            {again && <p className="exp-days again">🏅 {t("Este expediente ya se cerró una vez. Se puede repetir: mismas monedas y peana dorada.")}</p>}
          </div>
          <div className="exp-sheets">{TASKS[k].map((task, i) => <Sheet key={`${k}${task.key}`} k={k} task={task} sheet={sheet} i={i} />)}</div>
        </div>
        <div className="exp-desk">
          <div className="exp-dots" aria-label={`${stampsOf(sheet)}/6`}>{ORDEN.map((q, i) => <i key={q} className={i < stampsOf(sheet) ? 'on' : ''} />)}</div>
          <Prize k={k} id="s4" sheet={sheet} icon={<Thing id={S.globe} emoji="🔮" />} title={gold ? t("4 sellos: peana dorada") : t("4 sellos: bola de {0}", [S.name.toLowerCase()])} text={gold ? t("Para la bola de la casita, y {0} 🪙", [PRIZE.s4.coins]) : t("Un adorno para la casita, y {0} 🪙", [PRIZE.s4.coins])} />
          <Prize k={k} id="s6" sheet={sheet} icon="🚩" title={t("6 sellos: pendón de {0}", [S.name.toLowerCase()])} text={all.veces > 0 ? t("Cuelga del Ayuntamiento toda la estación, y {0} 🪙", [PRIZE.s6.coins]) : t("Cuelga del Ayuntamiento toda la estación. Con él, un sobre y {0} 🪙", [PRIZE.s6.coins])} />
          {envelopeWon(couple, k) && (letterReady(couple, k)
            ? <button className="btn ghost exp-read" onClick={() => { useGame.getState().set({ panel: null }); replayScene(`exp.carta${k}`); }}>✉️ {t("Leer la carta {0}", [LETTERS[k].no])}</button>
            : <p className="exp-env">✉️ {t("Remedios todavía está descifrando un sobre.")}</p>)}
          {couple.expediente?.cierre && <p className="exp-env">🏛️ {t("Las cuatro estaciones constan en acta. Las cuatro bolas tienen vitrina en el Ayuntamiento.")}</p>}
        </div>
      </div>
    </Modal>
  );
}
