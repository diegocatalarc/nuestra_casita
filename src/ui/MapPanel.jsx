import { useEffect, useRef } from 'react';
import { useGame } from '../store/gameStore';
import { MAP, TILE, EXPLORE, ZONES } from '../game/constants';
import { idx } from '../game/worldGen';
import { me, others } from '../game/runtime';
import { ISLE, FOOT, inIsle, redness } from '../game/austral';
import { EDEL, HITO, LADDER3, LADDERS, LAKE_POIS, SIERRA, SIERRA_POIS, groundY, hitoInfo, inSierra, isCauseway, isRiver, isStream, isTrack, onSierra, progress, progress2 } from '../game/sierra';
import { activeSites, SITES } from '../game/sites';
import { allDiscoveries, claimExplorer, EXPLORER_REWARDS } from '../game/actions';
import Modal from './Modal';
import { t } from '../i18n';

const COL = { [TILE.GRASS]: '#a8d58a', [TILE.MEADOW]: '#b4dc8a', [TILE.FOREST]: '#5f9a5a', [TILE.WATER]: '#6cc3d8', [TILE.SAND]: '#ecd9aa', [TILE.SOIL]: '#7d533a', [TILE.PATH]: '#dcc99f', [TILE.BRIDGE]: '#b98254', [TILE.VOID]: '#d8dfe6' };
const PX = 6, SIERRA_IDS = [...SIERRA_POIS, ...LAKE_POIS].map((p) => p.id);

/** Mapa del mundo: lo descubierto en color, lo demás cubierto de niebla. */
export default function MapPanel() {
  const world = useGame((s) => s.world);
  const couple = useGame((s) => s.couple);
  const buildings = useGame((s) => s.buildings);
  const now = useGame((s) => s.now);
  const cv = useRef(), cvIsle = useRef(), cvSierra = useRef(), seen = SIERRA_IDS.some((id) => couple.discovered?.[id]) || onSierra(me.x, me.z), pr = progress(couple), pl = progress2(couple);
  const stones = hitoInfo(couple, '').total, nextAt = [['🏮', HITO.lamp], ['🎏', HITO.flags], ['✨', HITO.glow]].find((q) => stones < q[1]);
  const isle = !!world?.pois.some((p) => p.isle);
  const found = couple.discovered || {};
  const list = allDiscoveries();
  const n = Object.keys(found).length;
  const nooks = couple.sites, known = SITES.filter((s) => nooks?.[s.id]), active = useGame(activeSites);

  useEffect(() => {
    const c = cv.current; if (!c || !world) return;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    for (let z = 0; z < MAP; z++) for (let x = 0; x < MAP; x++) { g.fillStyle = COL[world.tiles[idx(x, z)]] || '#ccc'; g.fillRect(x * PX, z * PX, PX, PX); }
    for (const b of Object.values(buildings)) { g.fillStyle = '#c9643c'; g.fillRect(b.x * PX, b.z * PX, b.w * PX, b.d * PX); }
    // descubrimientos
    g.font = '15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const d of list) if (!d.isle && !d.sierra) g.fillText(found[d.id] ? d.emoji : '❔', d.x * PX, d.z * PX);
    for (const s of active) if (nooks?.[s.id]) { const d = SITES.find((q) => q.id === s.id); g.fillText(d.emoji, s.x * PX, s.z * PX); } // solo los encontrados: no se avisa de los que faltan
    // tú y tu pareja
    const dot = (x, z, col, g, x0 = 0, z0 = 0) => { x -= x0; z -= z0; g.beginPath(); g.arc(x * PX, z * PX, 5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(x * PX, z * PX, 3.4, 0, 7); g.fillStyle = col; g.fill(); };
    for (const o of Object.values(others)) if (o.online && !inIsle(o.x, o.z) && !inSierra(o.x, o.z)) dot(o.x, o.z, '#4a90e2', g);
    if (!inIsle(me.x, me.z) && !inSierra(me.x, me.z)) dot(me.x, me.z, '#e8527a', g);
    // la Sierra: más clara cuanto más alta
    const cs = cvSierra.current;
    if (cs) {
      const k = cs.getContext('2d'); k.clearRect(0, 0, cs.width, cs.height);
      for (let z = SIERRA.z0; z < SIERRA.z1; z++) for (let x = SIERRA.x0; x < SIERRA.x1; x++) {
        const y = groundY(x + 0.5, z + 0.5), tl = world.tiles[idx(x, z)], v = Math.min(1, Math.max(0, y / 15));
        k.fillStyle = isRiver(x, z) || (isStream(x, z) ? pl.lake : isCauseway(x, z) && !pl.lake) ? COL[TILE.WATER] : isTrack(x, z) ? '#f1f6fb' : tl === TILE.PATH ? '#e3c795' : tl === TILE.BRIDGE ? COL[tl] : tl === TILE.VOID ? `hsl(${100 - v * 70} ${24 - v * 8}% ${46 + v * 32}%)` : `hsl(${95 - v * 25} 42% ${58 + v * 22}%)`; k.fillRect((x - SIERRA.x0) * PX, (z - SIERRA.z0) * PX, PX, PX);
      }
      k.font = '15px sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle';
      [...LADDERS, LADDER3].forEach((l, i) => { if (i < 2 ? pr.l[i] : pl.l2) k.fillText('🪜', (l.x - SIERRA.x0) * PX, ((l.z[0] + l.z[3]) / 2 - SIERRA.z0) * PX); });
      for (const d of list) if (d.sierra) k.fillText(found[d.id] ? d.emoji : '❔', (d.x - SIERRA.x0) * PX, (d.z - SIERRA.z0) * PX);
      for (const o of Object.values(others)) if (o.online && inSierra(o.x, o.z)) dot(o.x, o.z, '#4a90e2', k, SIERRA.x0, SIERRA.z0);
      if (inSierra(me.x, me.z)) dot(me.x, me.z, '#e8527a', k, SIERRA.x0, SIERRA.z0);
    }
    // la isla, en su propio recuadro
    const ci = cvIsle.current; if (!ci) return;
    const h = ci.getContext('2d'); h.clearRect(0, 0, ci.width, ci.height);
    for (let z = ISLE.z0; z < ISLE.z1; z++) for (let x = ISLE.x0; x < ISLE.x1; x++) { const tl = world.tiles[idx(x, z)]; h.fillStyle = tl === TILE.MEADOW && redness(x + 0.5, z + 0.5) > 0.5 ? '#d9814f' : tl === TILE.GRASS ? '#cfc877' : tl === TILE.FOREST ? '#8fa97e' : COL[tl]; h.fillRect((x - ISLE.x0) * PX, (z - ISLE.z0) * PX, PX, PX); }
    h.fillStyle = '#c9643c'; for (const k of ['refuge', 'hut']) { const [u, v, w, d] = FOOT[k]; h.fillRect(u * PX, v * PX, w * PX, d * PX); }
    h.font = '15px sans-serif'; h.textAlign = 'center'; h.textBaseline = 'middle';
    for (const d of list) if (d.isle) h.fillText(found[d.id] ? d.emoji : '❔', (d.x - ISLE.x0) * PX, (d.z - ISLE.z0) * PX);
    for (const o of Object.values(others)) if (o.online && inIsle(o.x, o.z)) dot(o.x, o.z, '#4a90e2', h, ISLE.x0, ISLE.z0);
    if (inIsle(me.x, me.z)) dot(me.x, me.z, '#e8527a', h, ISLE.x0, ISLE.z0);
  }, [world, buildings, now, found, list.length, nooks, active]);

  return (
    <Modal title={t("🗺️ Mapa del mundo")} wide>
      <p className="sub">{t("Los ❔ son lugares por descubrir: acércate para encontrarlos. 🔴 tú · 🔵 otras personas.")}</p>
      <div className="mapwrap"><canvas ref={cv} width={MAP * PX} height={MAP * PX} /></div>
      {seen && <><h3 className="fish-h">{t("⛰️ La Sierra")} <small>🤍 {pr.fl.filter(Boolean).length}/{EDEL.length}</small></h3><div className="mapwrap sierra"><canvas ref={cvSierra} width={(SIERRA.x1 - SIERRA.x0) * PX} height={(SIERRA.z1 - SIERRA.z0) * PX} /></div>
        <p className="sub">{[pr.bridge ? t("🌉 Puente arreglado") : t("🌉 Puente roto: arregladlo con madera y tela"), pr.rope ? t("🪢 Tenéis la cuerda") : t("🪢 Falta algo con que bajar las escalas: buscad en el refugio"), pr.lamp ? t("🏮 Tenéis el farol") : t("🏮 Falta luz para las cuevas: buscad en lo más alto")].join(' · ')}</p>
        {pr.lamp && <p className="sub"><b>{t("Laguna Espejo")}</b>: {[pl.lake ? t("🎡 Compuerta abierta") : t("🎡 Compuerta cerrada: madera y piedra"), t("🪨 Piedras en el hito: {0}", [stones]) + (nextAt ? ` (${nextAt[0]} ${nextAt[1]})` : ''), pl.sled ? t("🛷 Trineo listo en el Balcón") : t("🛷 Trineo por arreglar en el Balcón"), pl.l2 ? t("🪜 Escala echada") : t("🪢 Falta echar la escala desde arriba")].join(' · ')}</p>}</>}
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
      {known.length > 0 && <><h3 className="fish-h">{t("🤫 Rincones secretos")}</h3><div className="inv nooks">{known.map((s) => <div key={s.id} className="inv-cell"><span className="emoji">{s.emoji}</span><small>{s.name}</small></div>)}</div></>}
    </Modal>
  );
}
