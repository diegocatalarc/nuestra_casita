import { useEffect, useRef } from 'react';
import { useGame } from '../store/gameStore';
import { MAP, TILE, EXPLORE, ZONES } from '../game/constants';
import { idx } from '../game/worldGen';
import { me, others } from '../game/runtime';
import { ISLE, FOOT, inIsle, redness } from '../game/austral';
import { allDiscoveries, claimExplorer, EXPLORER_REWARDS } from '../game/actions';
import Modal from './Modal';
import { t } from '../i18n';

const COL = { [TILE.GRASS]: '#a8d58a', [TILE.MEADOW]: '#b4dc8a', [TILE.FOREST]: '#5f9a5a', [TILE.WATER]: '#6cc3d8', [TILE.SAND]: '#ecd9aa', [TILE.SOIL]: '#7d533a', [TILE.PATH]: '#dcc99f', [TILE.BRIDGE]: '#b98254', [TILE.VOID]: '#d8dfe6' };
const PX = 6;

/** Mapa del mundo: lo descubierto en color, lo demás cubierto de niebla. */
export default function MapPanel() {
  const world = useGame((s) => s.world);
  const couple = useGame((s) => s.couple);
  const buildings = useGame((s) => s.buildings);
  const now = useGame((s) => s.now);
  const cv = useRef(), cvIsle = useRef();
  const isle = !!world?.pois.some((p) => p.isle);
  const found = couple.discovered || {};
  const list = allDiscoveries();
  const n = Object.keys(found).length;

  useEffect(() => {
    const c = cv.current; if (!c || !world) return;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) { g.fillStyle = COL[world.tiles[idx(x, z)]] || '#ccc'; g.fillRect(x * PX, z * PX, PX, PX); }
    for (const b of Object.values(buildings)) { g.fillStyle = '#c9643c'; g.fillRect(b.x * PX, b.z * PX, b.w * PX, b.d * PX); }
    // descubrimientos
    g.font = '15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const d of list) if (!d.isle) g.fillText(found[d.id] ? d.emoji : '❔', d.x * PX, d.z * PX);
    // tú y tu pareja
    const dot = (x, z, col, g, x0 = 0, z0 = 0) => { x -= x0; z -= z0; g.beginPath(); g.arc(x * PX, z * PX, 5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(x * PX, z * PX, 3.4, 0, 7); g.fillStyle = col; g.fill(); };
    for (const o of Object.values(others)) if (o.online && !inIsle(o.x, o.z)) dot(o.x, o.z, '#4a90e2', g);
    if (!inIsle(me.x, me.z)) dot(me.x, me.z, '#e8527a', g);
    // la isla, en su propio recuadro
    const ci = cvIsle.current; if (!ci) return;
    const h = ci.getContext('2d'); h.clearRect(0, 0, ci.width, ci.height);
    for (let z = ISLE.z0; z < ISLE.z1; z++) for (let x = ISLE.x0; x < ISLE.x1; x++) { const tl = world.tiles[idx(x, z)]; h.fillStyle = tl === TILE.MEADOW && redness(x + 0.5, z + 0.5) > 0.5 ? '#d9814f' : tl === TILE.GRASS ? '#cfc877' : tl === TILE.FOREST ? '#8fa97e' : COL[tl]; h.fillRect((x - ISLE.x0) * PX, (z - ISLE.z0) * PX, PX, PX); }
    h.fillStyle = '#c9643c'; for (const k of ['refuge', 'hut']) { const [u, v, w, d] = FOOT[k]; h.fillRect(u * PX, v * PX, w * PX, d * PX); }
    h.font = '15px sans-serif'; h.textAlign = 'center'; h.textBaseline = 'middle';
    for (const d of list) if (d.isle) h.fillText(found[d.id] ? d.emoji : '❔', (d.x - ISLE.x0) * PX, (d.z - ISLE.z0) * PX);
    for (const o of Object.values(others)) if (o.online && inIsle(o.x, o.z)) dot(o.x, o.z, '#4a90e2', h, ISLE.x0, ISLE.z0);
    if (inIsle(me.x, me.z)) dot(me.x, me.z, '#e8527a', h, ISLE.x0, ISLE.z0);
  }, [world, buildings, now, found, list.length]);

  return (
    <Modal title={t("🗺️ Mapa del mundo")} wide>
      <p className="sub">{t("Los ❔ son lugares por descubrir: acercaos para encontrarlos. 🔴 tú · 🔵 tu pareja.")}</p>
      <div className="mapwrap"><canvas ref={cv} width={MAP * PX} height={MAP * PX} /></div>
      {isle && <><h3 className="fish-h">🦘 {ZONES.austral.label}</h3><div className="mapwrap isle"><canvas ref={cvIsle} width={(ISLE.x1 - ISLE.x0) * PX} height={(ISLE.z1 - ISLE.z0) * PX} /></div></>}
      <h3 className="fish-h">{t("🧭 Descubrimientos")} <small>{n}/{list.length}</small></h3>
      <div className="evcard">
        {EXPLORER_REWARDS.map((r) => (
          <div key={r.at} className="job"><span className="npc">🏅</span><div className="grow"><b>{t("Descubre {0} lugares", [r.at])}</b><small>🪙 {r.coins}</small></div>
            {couple.explorerClaimed?.[r.at] ? <span className="done-tag">✅</span> : <button className="btn primary" disabled={n < r.at} onClick={() => claimExplorer(r.at)}>{n >= r.at ? t("Reclamar") : `${n}/${r.at}`}</button>}</div>
        ))}
      </div>
      <div className="inv">
        {list.map((d) => (
          <div key={d.id} className={`inv-cell ${found[d.id] ? '' : 'zero'}`} title={found[d.id] ? d.hint : ''}>
            <span className="emoji">{found[d.id] ? d.emoji : '❔'}</span><small>{found[d.id] ? d.name : '???'}</small>
          </div>
        ))}
      </div>
    </Modal>
  );
}
