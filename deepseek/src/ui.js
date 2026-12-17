// 界面文案与 HTML 模板（不直接操作 DOM，便于测试与复用）。
import {
  UNITS, BUILDINGS, DISTRICTS, WONDERS, PROJECTS, TECHS, CIVICS, POLICIES, IMPROVEMENTS,
  RESOURCES, FEATURES, TERRAIN, FACTIONS, FACTION_LIST, YIELD_KEYS, YIELD_META,
  FOCUS_OPTIONS, HELP_SECTIONS, BUILD_INFO, DIFFICULTIES, VICTORY_ROUTES, VICTORY_LABELS,
  ERA_NAMES, GAME_VERSION, MAX_TURNS, zeroYields, RELIGIONS,
} from './data.js';
import * as G from './game.js';
import { describeTile } from './mapgen.js';

const X_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function fmt(n, digits = 1) {
  if (n === Infinity || !Number.isFinite(Number(n))) return '∞';
  const p = 10 ** digits;
  const r = Math.round(Number(n) * p) / p;
  return Number.isInteger(r) ? String(r) : r.toFixed(digits).replace(/0+$/, '').replace(/\.$/, '');
}
export function delta(n, digits = 1) {
  const v = Number(n) || 0;
  return `${v >= 0 ? '+' : ''}${fmt(v, digits)}`;
}
export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function eraName(turn) {
  let name = ERA_NAMES[0].name;
  for (const e of ERA_NAMES) if (turn >= e.at) name = e.name;
  return name;
}
export function yg(k, size = '') {
  const m = YIELD_META[k] || { glyph: '·', color: '#999' };
  return `<span class="yg yg-${k}${size ? ' ' + size : ''}" style="--yg:${m.color}">${m.glyph}</span>`;
}
export function pbar(frac, cls = '') {
  const v = clamp(Number(frac) || 0, 0, 1);
  return `<span class="pbar ${cls}"><i style="width:${(v * 100).toFixed(1)}%"></i></span>`;
}
export function yieldChips(y, cls = '') {
  const parts = YIELD_KEYS.filter((k) => y && y[k] > 0.0001).map((k) => `<span class="yield-chip ${cls}">${yg(k, 'sm')}<b>${fmt(y[k])}</b></span>`);
  return parts.length ? parts.join('') : '<span class="zero-yield">暂无产出</span>';
}
export function factionVars(f) {
  return `--f-c:${f.color};--f-d:${f.deep};--f-l:${f.light};--f-i:${f.ink}`;
}
export function itemLabel(p) {
  if (!p) return '';
  const def = G.getItemDef(p.kind, p.id);
  return def?.name || p.id;
}
export function itemGlyph(p) {
  if (!p) return '·';
  if (p.kind === 'wonder') return WONDERS[p.id]?.glyph || '奇';
  if (p.kind === 'project') return PROJECTS[p.id]?.glyph || '程';
  if (p.kind === 'building') {
    const map = { granary: '仓', barracks: '校', council: '议', observatory: '观', library: '书', shop: '铺', hall: '乐', foundry: '锻' };
    return map[p.id] || '建';
  }
  return G.getItemDef(p.kind, p.id)?.glyph || '·';
}
export function itemColor(kind, id) {
  if (kind === 'district') return DISTRICTS[id]?.color || '#e6b35e';
  if (kind === 'wonder') return WONDERS[id]?.color || '#e6b35e';
  if (kind === 'project') return PROJECTS[id]?.color || '#e6b35e';
  return '#e6b35e';
}
export function saveDateText(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch { return ''; }
}

// ---------------------------------------------------------------------------
// 顶部 HUD
// ---------------------------------------------------------------------------
export function topResourcesHTML(state) {
  const hid = state.humanFactionId;
  const f = state.factions[hid];
  const y = G.getFactionYields(state, hid);
  const army = G.getMilitaryPower(state, hid);
  const goldDeltaClass = y.gold < 0 ? 'neg' : '';
  return [
    `<button class="res-chip" data-action="open-tech" data-tab="tech" title="打开科技面板与科技树">
      ${yg('science')}<span class="res-text"><b>+${fmt(y.science)}</b><small>科技 / 回合</small></span></button>`,
    `<button class="res-chip" data-action="open-tech" data-tab="civic" title="打开市政面板与市政树">
      ${yg('culture')}<span class="res-text"><b>+${fmt(y.culture)}</b><small>文化 / 回合</small></span></button>`,
    `<div class="res-chip" title="国库；净收入已扣除军队维护费">
      ${yg('gold')}<span class="res-text"><b>${fmt(f.gold)} <em class="res-delta ${goldDeltaClass}">${delta(y.gold)}</em></b><small>国库 / 每回合</small></span></div>`,
    `<button class="res-chip res-faith" data-action="open-religion" title="信仰与宗教：立教、布道与查看圣所">
      ${yg('faith')}<span class="res-text"><b>${fmt(f.faith || 0)} <em class="res-delta">${delta(y.faith)}</em></b><small>信仰 / 每回合</small></span></button>`,
    `<div class="res-chip" title="当前文明可投入战斗的军力估算">
      <span class="yg yg-military" style="--yg:#e58a6c">军</span><span class="res-text"><b>${army}</b><small>军势</small></span></div>`,
  ].join('');
}

export function trackersHTML(state) {
  const fid = state.humanFactionId;
  const f = state.factions[fid];
  const y = G.getFactionYields(state, fid);
  const out = [];
  for (const kind of ['tech', 'civic']) {
    const defs = kind === 'tech' ? TECHS : CIVICS;
    const curKey = kind === 'tech' ? 'currentTech' : 'currentCivic';
    const progKey = kind === 'tech' ? 'techProgress' : 'civicProgress';
    const doneKey = kind === 'tech' ? 'techs' : 'civics';
    const id = f[curKey];
    const kicker = kind === 'tech' ? '正在研究' : '正在推行';
    if (!id) {
      out.push(`<button class="tracker tracker-${kind} is-done" data-action="open-tech" data-tab="${kind}">
        <span class="tracker-glyph">✓</span>
        <span class="tracker-main"><span class="tracker-kicker">${kind === 'tech' ? '科技' : '市政'} · 已全部完成</span><span class="tracker-note">${kind === 'tech' ? f.techs.length : f.civics.length} / ${kind === 'tech' ? Object.keys(TECHS).length : Object.keys(CIVICS).length} 项已掌握</span></span>
      </button>`);
      continue;
    }
    const def = defs[id];
    const prog = f[progKey][id] || 0;
    const pct = clamp(prog / def.cost, 0, 1);
    const rate = kind === 'tech' ? y.science : y.culture;
    const turns = rate > 0 ? Math.max(1, Math.ceil((def.cost - prog) / rate)) : Infinity;
    out.push(`<button class="tracker tracker-${kind}" data-action="open-tech" data-tab="${kind}" title="${esc(def.desc)}">
      <span class="tracker-glyph" style="--tc:${def.color}">${def.glyph}</span>
      <span class="tracker-main">
        <span class="tracker-kicker">${kicker} · ${def.name}</span>
        ${pbar(pct, 'xs')}
        <span class="tracker-note">${fmt(prog, 0)} / ${def.cost}${f.boosted[(kind === 'tech' ? 'tech:' : 'civic:') + id] ? ' · ✦ 灵感已燃' : ''}</span>
      </span>
      <span class="tracker-eta">${Number.isFinite(turns) ? `约 ${turns} 回合` : '暂无进度'}</span>
    </button>`);
  }
  return out.join('');
}

// ---------------------------------------------------------------------------
// 引路目标
// ---------------------------------------------------------------------------
export function getObjective(state) {
  const h = state.humanFactionId;
  const f = state.factions[h];
  if (state.over) {
    return { step: '终章', glyph: '纪', title: '这一局已经写入纪年', text: '关闭终局画面后，你仍可查看地图；或回到标题，开启一段新的征程。' };
  }
  const cities = G.getFactionCities(state, h);
  const units = G.getFactionUnits(state, h);
  if (!cities.length) {
    const settler = units.find((u) => u.type === 'settler');
    if (settler) {
      const chk = G.canFoundCity(state, settler);
      return {
        step: '第一步', glyph: '城', title: '建立你的首都',
        text: chk.ok ? '开拓者找到了立足之地。选中它，按 B 键或点击「建立城市」。' : '用开拓者寻找一块远离其他城市的开阔陆地（至少间隔 4 格），然后建立首都。',
      };
    }
    return { step: '第一步', glyph: '拓', title: '让部族重新扎根', text: '你已没有城市。训练一名开拓者，在合适的陆地上再次建立城市。' };
  }
  if (cities.some((c) => !c.production)) {
    return { step: '第二步', glyph: '锤', title: '安排城市生产', text: '点击城市横幅打开城市管理。粮仓能让城市更快成长，工匠则能改良周边的土地。' };
  }
  const hasBuilder = units.some((u) => u.type === 'builder');
  const trainingBuilder = cities.some((c) => c.production?.kind === 'unit' && c.production.id === 'builder');
  const hasImprovement = Object.values(state.tiles).some((t) => t.owner === h && t.improvement);
  if (!hasImprovement) {
    if (hasBuilder) return { step: '第三步', glyph: '匠', title: '改良第一块土地', text: '选中工匠，走到你领土内的平坦空地、丘陵或森林。在右侧选择农田、矿场或林场。' };
    if (trainingBuilder) return { step: '第三步', glyph: '匠', title: '等待工匠完成训练', text: '工匠会带着三份劳务加入你的队伍。完成后，让他改良收益最高的地块。' };
    return { step: '第三步', glyph: '匠', title: '训练一名工匠', text: '在城市生产列表中选择「工匠」。三处农田或矿场能让你的第一座城市明显加速成长。' };
  }
  const hasDistrict = cities.some((c) => G.getCompletedDistrictCount(state, c) > 0);
  if (!hasDistrict) {
    return { step: '第四步', glyph: '学', title: '规划第一处区域', text: '研究科技或推行市政，在城市管理里为学院区、市集区、艺文广场或匠作区选址。相邻加成会带来长久的回报。' };
  }
  const hasContact = FACTION_LIST.some((oid) => oid !== h && f.relations[oid]?.met);
  if (!hasContact) {
    return { step: '第五步', glyph: '邦', title: '把目光投向地平线', text: '派斥候穿过迷雾。接近其他文明后，在「万邦」中可以看到它们的态度、赠礼或议和。' };
  }
  return { step: '抉择', glyph: '星', title: '为文明选择未来', text: '星穹方舟、万邦庆典、统御诸都，或让纪年评出最高分。点击右下「万邦」查看外交，或在科技与市政面板中选定方向。' };
}

export function objectiveHTML(state, ui) {
  if (!state || ui.objectiveHidden) return '';
  const o = getObjective(state);
  return `<div class="objective-inner">
    <div class="objective-head"><span class="objective-tag">引路 · ${esc(o.step)}</span><button class="objective-close" data-action="dismiss-objective" aria-label="隐藏引路提示" title="隐藏提示">${X_SVG}</button></div>
    <div class="objective-body"><span class="objective-glyph">${o.glyph}</span><div><b>${esc(o.title)}</b><p>${esc(o.text)}</p></div></div>
  </div>`;
}

// ---------------------------------------------------------------------------
// 右侧面板：世界 / 单位 / 城市 / 地块
// ---------------------------------------------------------------------------
export function sidebarHTML(state, ui) {
  if (!state) return '';
  if (ui.selectedUnitId) {
    const u = G.getUnit(state, ui.selectedUnitId);
    if (u) return unitPanel(state, ui, u);
  }
  if (ui.selectedCityId) {
    const c = G.getCity(state, ui.selectedCityId);
    if (c && c.factionId === state.humanFactionId) return cityPanel(state, ui, c);
  }
  if (ui.selectedTileKey) return tilePanel(state, ui, state.tiles[ui.selectedTileKey]);
  return worldPanel(state, ui);
}

function panelHead(kicker, title, sub = '', extra = '') {
  return `<div class="panel-head">
    <div class="panel-kicker">${kicker}</div>
    <div class="panel-title-row"><h2 class="panel-title">${title}</h2>${extra}</div>
    ${sub ? `<p class="panel-sub">${sub}</p>` : ''}
  </div>`;
}

function stateLabelForRelation(state, oid) {
  const h = state.humanFactionId;
  const f = state.factions[oid];
  if (f.eliminated) return '已覆灭';
  const rel = state.factions[h].relations[oid];
  if (!rel?.met) return '未相遇';
  if (rel.status === 'war') return '交战';
  return G.getOpinionLabel(G.getOpinion(state, h, oid));
}

function routeRowsHTML(state) {
  const h = state.humanFactionId;
  const f = state.factions[h];
  const cities = G.getFactionCities(state, h);
  const rows = [];
  for (const type of ['science', 'culture', 'domination']) {
    const meta = VICTORY_ROUTES[type];
    let status = '';
    let pct = 0;
    let done = false;
    if (type === 'science') {
      const techDone = f.techs.includes('star_nav');
      const prog = f.techProgress['star_nav'] || 0;
      const proj = cities.find((c) => c.production?.kind === 'project' && c.production.id === 'star_ark');
      if (techDone) {
        pct = proj ? 20 + 80 * clamp(proj.production.progress / proj.production.cost, 0, 1) : 20;
        status = proj ? `正在建造方舟 · ${Math.floor(clamp(proj.production.progress / proj.production.cost, 0, 1) * 100)}%` : '已掌握「星穹航行」，可建造「星穹方舟」';
      } else {
        pct = 20 * clamp(prog / TECHS.star_nav.cost, 0, 1);
        status = prog > 0 ? `研究「星穹航行」 · ${Math.floor(pct * 5)}%` : '需研究「星穹航行」并建造「星穹方舟」';
      }
    } else if (type === 'culture') {
      const civDone = f.civics.includes('resonance');
      const prog = f.civicProgress['resonance'] || 0;
      const proj = cities.find((c) => c.production?.kind === 'project' && c.production.id === 'resonance_festival');
      if (civDone) {
        pct = proj ? 20 + 80 * clamp(proj.production.progress / proj.production.cost, 0, 1) : 20;
        status = proj ? `正在筹备庆典 · ${Math.floor(clamp(proj.production.progress / proj.production.cost, 0, 1) * 100)}%` : '已掌握「文明共鸣」，可筹备「万邦庆典」';
      } else {
        pct = 20 * clamp(prog / CIVICS.resonance.cost, 0, 1);
        status = prog > 0 ? `推行「文明共鸣」 · ${Math.floor(pct * 5)}%` : '需推行「文明共鸣」并建成「万邦庆典」';
      }
    } else {
      const caps = Object.values(state.capitalsOriginal);
      const own = caps.filter((cid) => G.getCity(state, cid)?.factionId === h).length;
      pct = caps.length ? own / caps.length : 0;
      done = caps.length > 0 && own === caps.length;
      status = `已统御 ${own} / ${caps.length || 4} 座最初都城`;
    }
    rows.push(`<div class="route-row ${done ? 'is-done' : ''}">
      <span class="route-glyph" style="--rc:${meta.color}">${meta.glyph}</span>
      <div class="route-main"><div class="route-top"><b>${meta.name}</b><span>${esc(status)}</span></div>${pbar(pct, 'xs')}</div>
    </div>`);
  }
  rows.push(`<div class="route-score-line"><span>纪年 · 第 ${state.turn} / ${state.maxTurns} 回合</span><span>${state.turn >= state.maxTurns ? '纪年将尽' : `距结算还有 ${state.maxTurns - state.turn} 回合`}</span></div>`);
  return rows.join('');
}

function worldPanel(state, ui) {
  const h = state.humanFactionId;
  const scores = G.getScores(state);
  const rankRows = scores.map((s) => {
    const f = FACTIONS[s.factionId];
    const self = s.factionId === h;
    const st = state.factions[s.factionId];
    return `<button class="rank-row ${self ? 'is-self' : ''} ${st.eliminated ? 'is-out' : ''}" data-action="open-diplomacy" title="查看万邦">
      <span class="rank-seal" style="${factionVars(f)}">${f.glyph}</span>
      <span class="rank-main"><b>${esc(f.name)}</b><small>${self ? '你的文明' : stateLabelForRelation(state, s.factionId)} · ${G.getFactionCities(state, s.factionId).length} 城</small></span>
      <span class="rank-stat">${s.score}<small>分</small></span>
    </button>`;
  }).join('');
  const logs = state.events.slice(-8).reverse().map((e) => `<div class="log-row kind-${e.kind}"><span class="log-turn">${e.turn}</span><span class="log-text">${esc(e.text)}</span></div>`).join('') || '<div class="empty-note">纪事尚未落笔。你的第一步，会成为它的第一行。</div>';
  const myCities = G.getFactionCities(state, h).slice().sort((a, b) => b.pop - a.pop || a.id - b.id);
  const totalPop = myCities.reduce((n, c) => n + c.pop, 0);
  const popRows = myCities.map((c) => {
    const gi = G.getCityGrowthInfo(state, c);
    return `<button class="pop-row" data-action="select-city" data-city="${c.id}" title="打开 ${esc(c.name)} 的城市面板"><span class="pop-name">${esc(c.name)}</span><span class="pop-num">${c.pop} 人口</span><span class="pop-growth ${gi.surplus > 0 ? 'is-growing' : 'is-stalled'}">${gi.surplus > 0 ? (Number.isFinite(gi.turns) ? `+${fmt(gi.surplus)} 食物 · ${gi.turns} 回合后 +1` : `+${fmt(gi.surplus)} 食物`) : `食物不足 ${fmt(gi.surplus)}`}</span></button>`;
  }).join('');
  const popCard = `<div class="panel-card pop-card">
      <div class="card-head"><span class="card-title">人口与成长</span><span class="tiny">总人口 <b class="pop-total">${totalPop}</b></span></div>
      ${popRows || '<div class="empty-note">你还没有城市。建立首座城市后，人口会随食物盈余自然增长。</div>'}
      <p class="pop-note">每位市民可经营一块最优地块；食物盈余每回合累积，满阈值后人口 +1。点击城市可改变市民倾向。</p>
    </div>`;
  return `
    ${panelHead(`世界脉搏 · 第 ${state.turn} 回合`, '万境纪事', '选择一座城市或一支队伍开始行动；其他人正在同一片大陆上各自谋生。')}
    <div class="panel-card">
      <div class="card-head"><span class="card-title">胜利之路</span><span class="tiny">${eraName(state.turn)}</span></div>
      <div class="route-list">${routeRowsHTML(state)}</div>
    </div>
    ${popCard}
    <div class="panel-card">
      <div class="card-head"><span class="card-title">万国排行</span><button class="mini-link" data-action="open-diplomacy">打开万邦 →</button></div>
      <div class="rank-list">${rankRows}</div>
    </div>
    <div class="panel-card log-card">
      <div class="card-head"><span class="card-title">纪事簿</span><button class="mini-link" data-action="open-world-overview" title="查看完整纪事">全部</button></div>
      <div class="log-list">${logs}</div>
    </div>`;
}

function unitPanel(state, ui, unit) {
  const def = UNITS[unit.type];
  const fdef = FACTIONS[unit.factionId];
  const unitTile = state.tiles[`${unit.q},${unit.r}`];
  const chk = G.canFoundCity(state, unit);
  const stack = state.units.filter((u) => u.factionId === unit.factionId && u.q === unit.q && u.r === unit.r && u.id !== unit.id);
  const hpPct = unit.hp / unit.maxHp;
  const attacks = Object.keys(ui.reach?.attackTargets || {}).length;
  const combat = def.unitClass === 'military';
  const boxes = [];
  boxes.push(`<div class="stat-box"><small>移动</small><b>${fmt(unit.movesLeft)} <em>/ ${unit.maxMoves}</em></b></div>`);
  boxes.push(`<div class="stat-box"><small>视野</small><b>${G.getUnitSight(state, unit)}</b></div>`);
  if (def.rangedStrength) boxes.push(`<div class="stat-box"><small>远程战力</small><b>${def.rangedStrength} <em>· 射程 ${def.range}</em></b></div>`);
  else if (unit.type === 'builder') boxes.push(`<div class="stat-box"><small>剩余劳务</small><b>${unit.charges} <em>/ ${def.charges}</em></b></div>`);
  else boxes.push(`<div class="stat-box"><small>等级</small><b>${unit.level} <em>级</em></b></div>`);

  let actions = '';
  if (unit.type === 'settler') {
    actions = `<button class="act-btn act-primary" data-action="found-city" ${chk.ok ? '' : 'disabled'} title="${chk.ok ? '在此处建立城市' : esc(chk.reason)}">
        <span class="act-glyph">城</span><span class="act-text"><b>建立城市</b><small>${chk.ok ? '在此处点燃第一簇篝火' : esc(chk.reason)}</small></span></button>
      <button class="act-btn" data-action="skip-unit" ${unit.movesLeft <= 0 ? 'disabled' : ''}><span class="act-glyph">止</span><span class="act-text"><b>原地待命</b><small>结束该队伍本回合行动</small></span></button>`;
  } else if (unit.type === 'builder') {
    const opts = G.getImprovementOptions(state, unit);
    actions = opts.map((o) => `<div class="improve-item ${o.ok ? '' : 'is-disabled'}">
        <span class="improve-glyph" style="--ic:${o.ok ? '#dcb277' : '#6f8185'}">${o.def.glyph}</span>
        <div class="improve-main"><b>${o.def.name}${o.replacing ? ' <em>替换旧改良</em>' : ''}</b><small>${o.ok ? esc(o.def.desc) : esc(o.reason)}</small></div>
        <button class="btn btn-soft btn-tiny" data-action="improve" data-improvement="${o.id}" ${o.ok ? '' : 'disabled'} title="${o.ok ? (o.replacing ? '替换为' : '修建') + o.def.name : esc(o.reason)}">${o.ok ? (o.replacing ? '替换' : '修建') : '不可'}</button>
      </div>`).join('') + `<button class="btn btn-ghost btn-block btn-small" data-action="skip-unit" ${unit.movesLeft <= 0 ? 'disabled' : ''}>原地待命 · 结束行动</button>`;
  } else {
    const fort = G.fortifyUnit;
    const disabledFort = unit.movesLeft <= 0 || unit.fortified;
    const disabledHeal = unit.movesLeft <= 0 || unit.hp >= unit.maxHp;
    actions = `<div class="action-grid">
      <button class="act-btn" data-action="fortify" ${disabledFort ? 'disabled' : ''} title="${unit.fortified ? '该队伍正在驻守' : '驻扎防御，+4 防御，回合结算时回复额外生命'}"><span class="act-glyph">守</span><span class="act-text"><b>${unit.fortified ? '正在驻守' : '驻守'}</b><small>+4 防御 · 加速恢复</small></span></button>
      <button class="act-btn" data-action="heal" ${disabledHeal ? 'disabled' : ''} title="${unit.hp >= unit.maxHp ? '生命值已满' : '消耗本回合行动，立即恢复 20 点生命'}"><span class="act-glyph">愈</span><span class="act-text"><b>休整</b><small>+20 生命 · 消耗行动</small></span></button>
      ${unit.fortified ? `<button class="act-btn" data-action="wake" ${unit.movesLeft <= 0 ? 'disabled' : ''}><span class="act-glyph">醒</span><span class="act-text"><b>解除驻守</b><small>恢复自由行动状态</small></span></button>` : ''}
      <button class="act-btn" data-action="skip-unit" ${unit.movesLeft <= 0 ? 'disabled' : ''}><span class="act-glyph">止</span><span class="act-text"><b>待命</b><small>结束该队伍本回合行动</small></span></button>
    </div>`;
    void fort;
  }

  const stackHtml = stack.length ? `<div class="panel-card compact-card"><div class="card-head"><span class="card-title">同格队伍</span><span class="tiny">可点击切换</span></div><div class="stack-list">${stack.map((u) => `<button class="stack-chip" data-action="select-unit" data-id="${u.id}"><span class="stack-glyph">${UNITS[u.type].glyph}</span><span><b>${UNITS[u.type].name}</b><small>${u.hp}/${u.maxHp}</small></span></button>`).join('')}</div></div>` : '';

  const xpLine = combat && def.role === 'combat' ? `<div class="xp-line"><span>经验 ${unit.xp} / ${G.unitXpNeeded(unit)}</span><span>等级 ${unit.level} · 每级 +4 战力</span></div>` : '';
  return `
    ${panelHead(`你的队伍 · ${unit.type === 'settler' || unit.type === 'builder' ? '平民' : def.role === 'recon' ? '侦察' : '军事'}`, esc(def.name), esc(def.desc), `<button class="mini-link" data-action="next-unit">下一支队伍 →</button>`)}
    <div class="unit-hero" style="${factionVars(fdef)}">
      <div class="unit-seal"><span>${def.glyph}</span></div>
      <div class="unit-hero-copy">
        <div class="unit-owner">${esc(fdef.name)} · ${esc(def.name)}</div>
        <div class="hp-row"><span>生命</span><b>${Math.ceil(unit.hp)} / ${unit.maxHp}</b></div>
        <div class="hp-bar ${hpPct < 0.35 ? 'danger' : hpPct < 0.65 ? 'warn' : ''}"><i style="width:${clamp(hpPct, 0, 1) * 100}%"></i></div>
      </div>
    </div>
    <div class="panel-card">
      <div class="stat-grid">${boxes.join('')}</div>
      ${xpLine}
      <div class="ability-note"><b>${def.ability ? esc(def.ability.split('：')[0]) : '说明'}</b><span>${def.ability && def.ability.includes('：') ? esc(def.ability.split('：').slice(1).join('：')) : '—'}</span></div>
      <div class="unit-location"><span>${esc(describeTile(unitTile))}</span>${unitTile?.owner === unit.factionId ? '<em>我方领土</em>' : '<em>我方以外</em>'}</div>
    </div>
    ${attacks > 0 ? `<div class="attack-hint"><span>战</span>有 ${attacks} 个可攻击目标：点击地图上的红色标记。</div>` : ''}
    <div class="panel-card">
      <div class="card-head"><span class="card-title">行动</span><span class="tiny">${unit.movesLeft > 0 ? '本回合尚可行动' : '本回合已行动'}</span></div>
      ${actions}
      <p class="action-note">${unit.movesLeft > 0 ? (combat ? '点击高亮地块移动；点击射程内的红圈敌军或城市发起攻击。' : '点击高亮地块移动。走到合适位置后，在本面板执行行动。') : '结束回合后，移动力会恢复。驻守的队伍会在回合结算时恢复生命并获得防御加成。'}</p>
    </div>
    ${stackHtml}`;
}

function cityPanel(state, ui, city) {
  const info = G.getCityYields(state, city);
  const growth = G.getCityGrowthInfo(state, city);
  const maxHp = G.getCityMaxHp(state, city);
  const defStr = G.getCityDefenseStrength(state, city);
  const ranged = G.getCityRangedStrength(state, city);
  const targets = G.getCityAttackTargets(state, city);
  const p = city.production;
  const pctG = clamp(growth.stored / growth.need, 0, 1);
  let prodBlock = `<div class="empty-note">尚未安排生产。打开城市管理，为它选择下一项事业。</div>`;
  let prodPct = 0, prodTurns = Infinity;
  if (p) {
    const eff = G.getEffectiveProduction(state, city, p.kind, p.id);
    prodTurns = eff > 0 ? Math.max(1, Math.ceil((p.cost - (p.progress || 0)) / eff)) : Infinity;
    prodPct = clamp((p.progress || 0) / p.cost, 0, 1);
    prodBlock = `<div class="current-prod">
      <span class="prod-glyph" style="--pc:${itemColor(p.kind, p.id)}">${itemGlyph(p)}</span>
      <div class="current-prod-main"><div class="current-prod-top"><b>${esc(itemLabel(p))}</b><span>${Number.isFinite(prodTurns) ? `约 ${prodTurns} 回合` : '等待部署空位'}</span></div>${pbar(prodPct, 'md')}<small>${fmt(p.progress || 0, 0)} / ${p.cost} 生产力</small></div>
    </div>`;
  }
  const districtChips = info.districts.length ? info.districts.map((d) => `<span class="chip district-chip" style="--cc:${DISTRICTS[d.type].color}">${DISTRICTS[d.type].glyph} ${DISTRICTS[d.type].name}</span>`).join('') : '<span class="empty-inline">尚未建成区域</span>';
  const buildingChips = city.buildings.length ? city.buildings.map((id) => `<span class="chip">${BUILDINGS[id].glyph} ${BUILDINGS[id].name}</span>`).join('') : '<span class="empty-inline">尚无建筑</span>';
  const wonderChips = city.wonders.length ? city.wonders.map((id) => `<span class="chip wonder-chip" style="--cc:${WONDERS[id].color}">${WONDERS[id].glyph} ${WONDERS[id].name}</span>`).join('') : '';
  return `
    ${panelHead(`你的城市 · ${city.isCapital ? '首都' : '聚落'}`, esc(city.name), `位于${esc(describeTile(state.tiles[`${city.q},${city.r}`]))} · 人口 ${city.pop}`, `<button class="mini-link" data-action="open-city-modal" data-city="${city.id}">城市全览 →</button>`)}
    <div class="panel-card">
      <div class="city-yield-grid small">${YIELD_KEYS.map((k) => `<div class="yield-box"><small>${YIELD_META[k].name}</small><b>${yg(k, 'sm')}${fmt(info.yields[k])}</b></div>`).join('')}</div>
      <div class="growth-block">
        <div class="growth-top"><span>成长</span><b>${growth.surplus > 0 ? `+${fmt(growth.surplus)} 食物盈余` : `食物不足 ${fmt(growth.surplus)}`}</b><span>${Number.isFinite(growth.turns) ? `约 ${growth.turns} 回合` : '停止成长'}</span></div>
        ${pbar(pctG, 'sm food')}
        <div class="growth-note">${fmt(growth.stored, 0)} / ${growth.need} · 每回合消耗 ${growth.consumed} 食物</div>
      </div>
    </div>
    <div class="panel-card">
      <div class="card-head"><span class="card-title">当前生产</span>${p ? `<span class="tiny">${Number.isFinite(prodTurns) ? `${prodTurns} 回合` : '暂停'}</span>` : ''}</div>
      ${prodBlock}
      <button class="btn btn-primary btn-block btn-sm" data-action="open-city-modal" data-city="${city.id}">管理城市与生产 →</button>
    </div>
    <div class="panel-card">
      <div class="card-head"><span class="card-title">城防</span><span class="tiny">${Math.ceil(city.hp)} / ${maxHp} 生命</span></div>
      <div class="hp-bar city ${city.hp / maxHp < 0.35 ? 'danger' : city.hp / maxHp < 0.65 ? 'warn' : ''}"><i style="width:${clamp(city.hp / maxHp, 0, 1) * 100}%"></i></div>
      <div class="defense-grid"><div><small>防御强度</small><b>${defStr}</b></div><div><small>城防射击</small><b>${ranged}</b></div><div><small>射程</small><b>2 格</b></div></div>
      <button class="btn btn-soft btn-block btn-sm" data-action="begin-city-attack" data-city="${city.id}" ${targets.length && !city.attackUsed ? '' : 'disabled'} title="${city.attackUsed ? '本回合城防已经射击过' : targets.length ? '选择射程内的敌方单位' : '射程内没有敌方单位'}">${city.attackUsed ? '本回合已射击' : targets.length ? `城防射击 · ${targets.length} 个目标` : '城防射击 · 暂无目标'}</button>
      <p class="action-note">城防射击可在 2 格内攻击敌方单位，每回合一次；城市受到近战攻击时会自动反击。</p>
    </div>
    <div class="panel-card">
      <div class="card-head"><span class="card-title">城区与建筑</span></div>
      <div class="chip-row">${districtChips}</div>
      <div class="chip-row">${buildingChips}</div>
      ${wonderChips ? `<div class="chip-row">${wonderChips}</div>` : ''}
    </div>`;
}

function tilePanel(state, ui, tile) {
  if (!tile) return worldPanel(state, ui);
  const h = state.humanFactionId;
  const tk = `${tile.q},${tile.r}`;
  const explored = state.factions[h].explored[tk];
  if (!explored) {
    return `${panelHead('地块档案', '迷雾中的地域', '这里尚未被你的队伍看见。派出单位靠近，将它写入你的地图。')}<div class="panel-card"><div class="empty-note">地图的边界，正是探索开始的地方。</div></div>`;
  }
  const visible = G.computeVisibility(state, h);
  const city = G.getCityAt(state, tk);
  const fc = tile.owner ? FACTIONS[tile.owner] : null;
  let ys;
  if (tile.district && tile.district.complete && city) ys = G.getDistrictYields(state, city, tile).yields;
  else ys = G.displayTileYields(state, tile);
  const unitList = G.unitsAt(state, tk).filter((u) => u.factionId === h || visible[tk]);
  const ownerText = tile.owner ? `${esc(fc.name)}${city ? ` · ${esc(city.name)}` : ''}` : '无主之地';
  let cityBlock = '';
  if (city) {
    const isOwn = city.factionId === h;
    cityBlock = `<div class="panel-card city-tile-card">
      <div class="card-head"><span class="card-title">${isOwn ? '你的城市' : '城市'} · ${city.isCapital ? '首都' : '聚落'}</span><span class="chip ${isOwn ? '' : 'war-chip'}">${esc(FACTIONS[city.factionId].name)}</span></div>
      <div class="tile-city-name"><span class="city-mini-seal" style="${factionVars(FACTIONS[city.factionId])}">${FACTIONS[city.factionId].glyph}</span><div><b>${esc(city.name)}</b><small>人口 ${city.pop} · 城防 ${Math.ceil(city.hp)} / ${G.getCityMaxHp(state, city)}${!isOwn && G.isAtWar(state, h, city.factionId) ? ' · 可攻击' : ''}</small></div></div>
      ${isOwn ? `<button class="btn btn-primary btn-block btn-sm" data-action="select-city" data-city="${city.id}">进入城市面板 →</button>` : ''}
    </div>`;
  }
  const unitHtml = unitList.length ? `<div class="panel-card"><div class="card-head"><span class="card-title">此格队伍</span><span class="tiny">${unitList.some((u) => u.factionId !== h) ? '其中包含敌军' : '可点击切换'}</span></div><div class="tile-units">${unitList.map((u) => {
    const ud = UNITS[u.type], uf = FACTIONS[u.factionId];
    const own = u.factionId === h;
    return own
      ? `<button class="tile-unit is-own" data-action="select-unit" data-id="${u.id}" style="${factionVars(uf)}"><span class="tile-unit-glyph">${ud.glyph}</span><span><b>${ud.name}</b><small>生命 ${Math.ceil(u.hp)}/${u.maxHp} · 移动 ${fmt(u.movesLeft)}</small></span></button>`
      : `<div class="tile-unit is-enemy" style="${factionVars(uf)}"><span class="tile-unit-glyph">${ud.glyph}</span><span><b>${ud.name}</b><small>${esc(uf.name)} · 生命 ${Math.ceil(u.hp)}/${u.maxHp}</small></span></div>`;
  }).join('')}</div></div>` : '';
  const village = (state.villages || []).find((v) => !v.visited && v.q === tile.q && v.r === tile.r);
  const facts = [
    ['地貌', TERRAIN[tile.terrain].name + (tile.hills ? ' · 丘陵' : '')],
    ['植被', tile.feature ? FEATURES[tile.feature].name : '—'],
    ['资源', tile.resource ? `${RESOURCES[tile.resource].categoryName ? RESOURCES[tile.resource].categoryName + ' · ' : ''}${RESOURCES[tile.resource].name} <small>${esc(RESOURCES[tile.resource].desc)}</small>` : '—'],
    ['改良', tile.improvement ? IMPROVEMENTS[tile.improvement].name : '—'],
    ['区域', tile.district ? `${DISTRICTS[tile.district.type].name}${tile.district.complete ? '' : ' <em>施工中</em>'}` : '—'],
    ['河流', tile.river ? '临河 · 过河移动 +1 消耗' : '—'],
    ...(village ? [['古村', '中立古村：单位踏足可获得一次探索奖励']] : []),
  ].map(([k, v]) => `<div class="fact-row"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const attackInfo = ui.selectedUnitId && tile.owner && tile.owner !== h ? `<div class="tile-hint">若已选中我方军事单位且对方处于交战状态，点击红色标记即可发起攻击。</div>` : '';
  return `
    ${panelHead('地块档案', esc(describeTile(tile)), `归属：${ownerText} · 坐标 ${tile.col + 1}, ${tile.row + 1}`, `<button class="mini-link" data-action="deselect-tile">关闭 ×</button>`)}
    <div class="panel-card">
      <div class="tile-yield-line">${yieldChips(ys)}</div>
      <dl class="tile-facts">${facts}</dl>
    </div>
    ${cityBlock}
    ${unitHtml}
    ${attackInfo ? `<p class="panel-footnote">${attackInfo}</p>` : ''}`;
}

// ---------------------------------------------------------------------------
// 模态窗口
// ---------------------------------------------------------------------------
function closeBtn() {
  return `<button class="modal-close" data-action="close-modal" aria-label="关闭窗口">${X_SVG}</button>`;
}

export function modalHTML(state, modal, ctx = {}) {
  if (!modal) return '';
  switch (modal.type) {
    case 'setup': return setupModal(modal, ctx);
    case 'help': return helpModal(state, modal);
    case 'tech': return techModal(state, modal);
    case 'diplomacy': return diplomacyModal(state, modal);
    case 'religion': return religionModal(state, modal);
    case 'city': return cityModal(state, modal);
    case 'menu': return menuModal(state, modal, ctx);
    case 'victory': return victoryModal(state, modal, ctx);
    case 'log': return logModal(state);
    case 'welcome': return welcomeModal(state, modal);
    default: return '';
  }
}

// ------------------------------- 开局选择 -------------------------------
function setupModal(modal, ctx) {
  const picked = FACTIONS[modal.factionId] || FACTIONS.yaochuan;
  const diff = DIFFICULTIES[modal.difficulty] || DIFFICULTIES.normal;
  const cards = FACTION_LIST.map((id) => {
    const f = FACTIONS[id];
    const sel = id === picked.id;
    return `<button class="faction-card ${sel ? 'is-picked' : ''}" data-action="pick-faction" data-faction="${id}" style="${factionVars(f)}" aria-pressed="${sel}">
      <span class="faction-card-top"><span class="faction-seal">${f.glyph}</span><span class="faction-card-title"><b>${esc(f.name)}</b><small>${esc(f.epithet)} · ${esc(f.motto)}</small></span><span class="faction-check">${sel ? '✦' : ''}</span></span>
      <span class="faction-card-trait"><b>${esc(f.traitName)}</b>${esc(f.traitDesc)}</span>
      <span class="faction-card-bias">${esc(f.bias)}</span>
    </button>`;
  }).join('');
  const diffs = Object.values(DIFFICULTIES).map((d) => `<button class="difficulty-card ${d.id === diff.id ? 'is-picked' : ''}" data-action="pick-difficulty" data-difficulty="${d.id}" aria-pressed="${d.id === diff.id}">
      <span class="difficulty-glyph">${d.glyph}</span><span><b>${esc(d.name)}</b><small>${esc(d.desc)}</small></span>
    </button>`).join('');
  return `<div class="modal modal-wide setup-modal" role="dialog" aria-modal="true" aria-label="新纪元设置">
    <header class="modal-head">
      <div><div class="modal-kicker">新纪元 · 选择你的文明</div><h2 class="modal-title">谁将在这片大陆上留下名字？</h2><p class="modal-sub">八个原创文明，八种与土地相处的方式。选一个喜欢的，其余七方会在同一片更辽阔的大陆上与你相遇。</p></div>
      ${closeBtn()}
    </header>
    <div class="modal-body setup-body">
      <div class="faction-grid">${cards}</div>
      <aside class="setup-side">
        <div class="setup-story">
          <div class="setup-story-glyph">${picked.glyph}</div>
          <div><div class="block-label">你的选择</div><h3>${esc(picked.name)}</h3><p>${esc(picked.traitName)}：${esc(picked.traitDesc)}</p></div>
        </div>
        <div class="setup-block">
          <label class="block-label" for="seed-input">世界种子</label>
          <div class="seed-row"><input id="seed-input" class="seed-input" type="text" maxlength="28" autocomplete="off" spellcheck="false" value="${esc(modal.seed || 'MYRIAD-2026')}" aria-label="世界种子"><button class="btn btn-soft btn-small" type="button" data-action="random-seed">换一个</button></div>
          <p class="field-hint">相同的种子会生成同一片大陆、同一组河流与资源。</p>
        </div>
        <div class="setup-block">
          <span class="block-label">对手尺度</span>
          <div class="difficulty-list">${diffs}</div>
        </div>
        <div class="setup-note"><span>✦</span> 自动存档仅保存在这台设备。游戏不需要联网。</div>
      </aside>
    </div>
    <footer class="modal-foot setup-foot">
      <span class="foot-note">原创内容 · 无外部素材 · 随时可在图鉴中查规则</span>
      <div class="foot-actions"><button class="btn btn-ghost" data-action="close-modal">回到标题</button><button class="btn btn-primary btn-lg" data-action="start-game"><span>启程</span><small>进入 ${esc(picked.name)}</small></button></div>
    </footer>
  </div>`;
}

// ------------------------------- 图鉴 / 关于 -------------------------------
function helpModal(state, modal) {
  const cur = HELP_SECTIONS.find((s) => s.id === modal.section) || HELP_SECTIONS[0];
  const nav = HELP_SECTIONS.map((s) => `<button class="help-nav-item ${s.id === cur.id ? 'is-active' : ''}" data-action="help-section" data-section="${s.id}"><span class="help-nav-glyph">${s.glyph}</span><span>${esc(s.title)}</span></button>`).join('');
  const paras = cur.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('');
  const bullets = cur.bullets?.length ? `<ul class="help-bullets">${cur.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : '';
  return `<div class="modal modal-wide help-modal" role="dialog" aria-modal="true" aria-label="玩法图鉴">
    <header class="modal-head">
      <div><div class="modal-kicker">案头图鉴 · ${cur.id === 'credits' ? '关于本作' : '行者手册'}</div><h2 class="modal-title">${cur.id === 'credits' ? '一页写在火把背面的说明。' : '在点火之前，先看清手里的灯。'}</h2><p class="modal-sub">规则会奖励耐心，也会奖励胆量。下面这些，是你出发前最值得知道的事。</p></div>
      ${closeBtn()}
    </header>
    <div class="modal-body help-body">
      <nav class="help-nav" aria-label="图鉴目录">${nav}</nav>
      <article class="help-article">
        <div class="help-title-line"><span class="help-big-glyph">${cur.glyph}</span><div><div class="modal-kicker">${esc(cur.title)}</div><h3>${esc(cur.title)}</h3></div></div>
        ${paras}${bullets}
        ${cur.id === 'credits' ? `<div class="help-credit-card"><span class="help-credit-mark">万境纪元</span><b>${GAME_VERSION}</b><p>${esc(BUILD_INFO.intro)}</p></div>` : ''}
      </article>
    </div>
    <footer class="modal-foot"><span class="foot-note">Esc 可关闭。游戏中按「卷」随时回来查阅。</span><div class="foot-actions"><button class="btn btn-primary" data-action="close-modal">收起图鉴</button></div></footer>
  </div>`;
}

// ------------------------------- 科技 / 市政 / 国策 -------------------------------
function unlockNames(kind, id) {
  const names = [];
  const test = (obj, cond) => {
    for (const k of Object.keys(obj)) if (cond(obj[k])) names.push(obj[k].name);
  };
  if (kind === 'tech') {
    test(UNITS, (d) => d.reqTech === id);
    test(BUILDINGS, (d) => d.reqTech === id);
    test(DISTRICTS, (d) => d.reqTech === id);
    test(WONDERS, (d) => d.reqTech === id);
    test(PROJECTS, (d) => d.reqTech === id);
    const pass = (TECHS[id].passive || []).filter((p) => !p.startsWith('解锁'));
    names.push(...pass);
  } else {
    test(POLICIES, (d) => d.reqCivic === id);
    test(BUILDINGS, (d) => d.reqCivic === id);
    test(DISTRICTS, (d) => d.reqCivic === id);
    test(WONDERS, (d) => d.reqCivic === id);
    test(PROJECTS, (d) => d.reqCivic === id);
    const pass = (CIVICS[id].passive || []).filter((p) => !p.startsWith('解锁'));
    names.push(...pass);
  }
  return [...new Set(names)];
}

function techTabs(state, tab) {
  const f = state.factions[state.humanFactionId];
  const tabs = [
    ['tech', '科技', `${f.techs.length} / ${Object.keys(TECHS).length}`],
    ['civic', '市政', `${f.civics.length} / ${Object.keys(CIVICS).length}`],
    ['policy', '国策', `${f.policies.length} / ${G.getPolicySlotCount(state, state.humanFactionId)}`],
  ];
  return `<div class="seg-tabs" role="tablist">${tabs.map(([id, name, meta]) => `<button class="seg-tab ${id === tab ? 'is-active' : ''}" data-action="tech-tab" data-tab="${id}" role="tab" aria-selected="${id === tab}"><span>${name}</span><small>${meta}</small></button>`).join('')}</div>`;
}

function techNowCard(state, kind) {
  const f = state.factions[state.humanFactionId];
  const defs = kind === 'tech' ? TECHS : CIVICS;
  const curKey = kind === 'tech' ? 'currentTech' : 'currentCivic';
  const progKey = kind === 'tech' ? 'techProgress' : 'civicProgress';
  const id = f[curKey];
  const y = G.getFactionYields(state, state.humanFactionId);
  const rate = kind === 'tech' ? y.science : y.culture;
  if (!id) {
    return `<div class="tree-now is-empty"><span class="tree-now-glyph">✓</span><div class="tree-now-main"><small>已完成</small><b>${kind === 'tech' ? '所有科技' : '所有市政'}均已掌握</b></div></div>`;
  }
  const def = defs[id];
  const prog = f[progKey][id] || 0;
  const pct = clamp(prog / def.cost, 0, 1);
  const turns = rate > 0 ? Math.max(1, Math.ceil((def.cost - prog) / rate)) : Infinity;
  return `<div class="tree-now">
    <span class="tree-now-glyph" style="--tc:${def.color}">${def.glyph}</span>
    <div class="tree-now-main"><small>${kind === 'tech' ? '正在研究' : '正在推行'}</small><b>${def.name}</b>${pbar(pct, 'md')}<small>${fmt(prog, 0)} / ${def.cost} · 每回合 +${fmt(rate)} ${kind === 'tech' ? '科技' : '文化'}</small></div>
    <div class="tree-now-eta"><b>${Number.isFinite(turns) ? `约 ${turns} 回合` : '进度暂停'}</b><small>剩余 ${fmt(Math.max(0, def.cost - prog), 0)}</small></div>
  </div>`;
}

function treeView(state, kind) {
  const f = state.factions[state.humanFactionId];
  const defs = kind === 'tech' ? TECHS : CIVICS;
  const doneKey = kind === 'tech' ? 'techs' : 'civics';
  const curKey = kind === 'tech' ? 'currentTech' : 'currentCivic';
  const progKey = kind === 'tech' ? 'techProgress' : 'civicProgress';
  const tierNames = kind === 'tech' ? ['', '奠基', '发展', '鼎盛', '飞跃', '鼎新', '星穹'] : ['', '萌芽', '成形', '繁荣', '成熟', '共鸣', '万邦'];
  const maxTier = Math.max(...Object.values(defs).map((d) => d.tier));
  const idsByTier = new Map();
  for (const id of Object.keys(defs)) {
    const t = defs[id].tier;
    if (!idsByTier.has(t)) idsByTier.set(t, []);
    idsByTier.get(t).push(id);
  }
  // 每一列是一条时代阶；节点按前置的“重心”排序，让分叉与汇合尽量少交叉。
  const tiers = Array.from({ length: maxTier }, (_, i) => idsByTier.get(i + 1) || []);
  tiers[0].sort((a, b) => defs[a].cost - defs[b].cost || a.localeCompare(b));
  const orderPos = {};
  tiers[0].forEach((id, i) => { orderPos[id] = i; });
  for (let ti = 1; ti < tiers.length; ti++) {
    const barycenter = (id) => {
      const parents = defs[id].prereqs.map((p) => orderPos[p]).filter((n) => n !== undefined);
      return parents.length ? parents.reduce((a, b) => a + b, 0) / parents.length : 99;
    };
    tiers[ti].sort((a, b) => barycenter(a) - barycenter(b) || defs[a].cost - defs[b].cost || a.localeCompare(b));
    tiers[ti].forEach((id, i) => { orderPos[id] = i; });
  }
  const NODE_W = kind === 'tech' ? 232 : 214;
  const NODE_H = 190;
  const GAP_X = kind === 'tech' ? 24 : 18;
  const GAP_Y = 12;
  const PAD_X = 16, PAD_TOP = 30, PAD_BOTTOM = 14;
  const pos = {};
  let stageW = 0, maxRows = 0;
  for (let ti = 0; ti < tiers.length; ti++) {
    const x = PAD_X + ti * (NODE_W + GAP_X);
    stageW = x + NODE_W + PAD_X;
    maxRows = Math.max(maxRows, tiers[ti].length);
    tiers[ti].forEach((id, i) => { pos[id] = { x, y: PAD_TOP + i * (NODE_H + GAP_Y) }; });
  }
  const stageH = PAD_TOP + maxRows * NODE_H + Math.max(0, maxRows - 1) * GAP_Y + PAD_BOTTOM;

  // 前置连线：已满足=金线，已掌握目标=绿线，其余=暗线。
  let links = '';
  for (const id of Object.keys(defs)) {
    const to = pos[id];
    const done = f[doneKey].includes(id);
    const current = f[curKey] === id;
    const avail = !done && !current && defs[id].prereqs.every((p) => f[doneKey].includes(p));
    for (const p of defs[id].prereqs) {
      const from = pos[p];
      if (!from) continue;
      const fromDone = f[doneKey].includes(p);
      const cls = done ? 'done' : (fromDone && (avail || current)) ? 'open' : 'waiting';
      const x1 = from.x + NODE_W, y1 = from.y + NODE_H / 2;
      const x2 = to.x, y2 = to.y + NODE_H / 2;
      const bend = Math.max(22, (x2 - x1) * 0.45);
      links += `<path class="tree-link ${cls}" d="M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}" />`;
    }
  }
  const labels = tiers.map((_, ti) => {
    const tier = ti + 1;
    return `<span class="tree-tier-label" style="left:${PAD_X + ti * (NODE_W + GAP_X)}px;width:${NODE_W}px">${tier === 1 ? '起点' : `${tierNames[tier]} · ${tier} 阶`}</span>`;
  }).join('');
  let nodeHtml = '';
  for (const ids of tiers) {
    for (const id of ids) {
      const def = defs[id];
      const done = f[doneKey].includes(id);
      const current = f[curKey] === id;
      const avail = !done && !current && def.prereqs.every((p) => f[doneKey].includes(p));
      const stateCls = done ? 'done' : current ? 'current' : avail ? 'available' : 'locked';
      const prog = f[progKey][id] || 0;
      const pct = clamp(prog / def.cost, 0, 1);
      const boosted = !!f.boosted[`${kind}:${id}`];
      const unlock = unlockNames(kind, id);
      const prereqNames = def.prereqs.map((p) => defs[p]?.name || p);
      const stateLabel = done ? '已掌握' : current ? '研究中' : avail ? '可开始' : '未解锁';
      const xy = pos[id];
      nodeHtml += `<button class="tree-node stage-node state-${stateCls} ${boosted ? 'is-boosted' : ''}" data-action="set-research" data-kind="${kind}" data-id="${id}" ${(!avail) ? 'disabled' : ''} style="left:${xy.x}px;top:${xy.y}px;width:${NODE_W}px;height:${NODE_H}px;--nc:${def.color}" title="${esc(unlock.join('、'))}" aria-label="${esc(def.name)}，${stateLabel}">
        <span class="node-head"><span class="node-glyph">${def.glyph}</span><span class="node-title"><b>${esc(def.name)}</b><small>${stateLabel} · ${def.cost} ${kind === 'tech' ? '科技' : '文化'}</small></span>${done ? '<span class="node-check">✓</span>' : current ? '<span class="node-pulse"></span>' : ''}</span>
        ${(prog > 0 && !done) || current ? pbar(pct, 'xs') : ''}
        <span class="node-quote">「${esc(def.quote)}」</span>
        <span class="node-unlocks">${unlock.slice(0, 4).map((u) => `<em>${esc(u)}</em>`).join('')}${unlock.length > 4 ? `<em>+${unlock.length - 4}</em>` : ''}</span>
        <span class="node-boost ${boosted ? 'is-done' : ''}"><i>${boosted ? '✦' : '✧'}</i><span>${esc(def.boost?.text || '')}${boosted ? ' · 灵感已燃' : ''}</span></span>
        ${!avail && !done && !current ? `<span class="node-prereq">需要：${esc(prereqNames.join('、'))}</span>` : ''}
      </button>`;
    }
  }
  return `${techNowCard(state, kind)}
    <div class="tech-stage-scroll" tabindex="0" aria-label="${kind === 'tech' ? '科技' : '市政'}前置关系图"><div class="tech-stage" style="width:${stageW}px;height:${stageH}px">
      <svg class="tech-links" width="${stageW}" height="${stageH}" viewBox="0 0 ${stageW} ${stageH}" aria-hidden="true">${links}</svg>
      ${labels}${nodeHtml}
    </div></div>
    <p class="tree-footnote"><span>✧ 前置与灵感</span>金线表示已满足的前置，绿线表示目标已掌握；从左向右逐阶推进。每项研究达成灵感条件后立即获得 40% 进度，并显示为「已燃」。${kind === 'tech' ? '科技树' : '市政树'}可横向滚动查看全部六阶。</p>`;
}

function policyView(state) {
  const fid = state.humanFactionId;
  const f = state.factions[fid];
  const slots = G.getPolicySlotCount(state, fid);
  const unlocked = G.getUnlockedPolicies(state, fid);
  // 与《文明》系的政策面板习惯一致：这里只显示已经解锁、可以立刻启用的国策。
  // 尚未解锁的国策会在对应市政节点的“解锁”里预告，而不是挤在现行面板里。
  const orderedUnlocked = Object.keys(POLICIES).filter((id) => unlocked.includes(id));
  const cards = orderedUnlocked.map((id) => {
    const p = POLICIES[id];
    const active = f.policies.includes(id);
    return `<button class="policy-card ${active ? 'is-active' : ''}" data-action="toggle-policy" data-policy="${id}" aria-pressed="${active}">
      <span class="policy-head"><span class="policy-glyph" style="--pc:${p.color}">${p.glyph}</span><span class="policy-title"><b>${p.name}</b><small>${active ? '正在实行 · 点击取消' : '点击启用'}</small></span><span class="policy-mark">${active ? '✓' : '+'}</span></span>
      <span class="policy-desc">${p.desc}</span>
    </button>`;
  }).join('') || '<div class="empty-note">还没有解锁任何国策。</div>';
  return `<div class="policy-summary"><div><div class="modal-kicker">现行国策</div><h3>让制度替你工作。</h3><p>国策位由市政与奇观提供。你可以随时更换现行国策；至少需要保留一项。当前 <b>${f.policies.length} / ${slots}</b>。</p></div><div class="policy-slots">${Array.from({ length: slots }, (_, i) => `<span class="slot ${i < f.policies.length ? 'is-filled' : ''}">${i < f.policies.length ? '✦' : '◇'}</span>`).join('')}</div></div>
    <div class="policy-grid">${cards}</div>
    <p class="tree-footnote"><span>只显示已解锁国策</span>未解锁的国策会在对应市政节点里预告，不占用现行国策面板。国策位不足时，先点选一项已实行的国策将其取消，再启用新的国策；AI 同样受国策位限制。</p>`;
}

function techModal(state, modal) {
  const tab = ['tech', 'civic', 'policy'].includes(modal.tab) ? modal.tab : 'tech';
  const content = tab === 'policy' ? policyView(state) : treeView(state, tab);
  return `<div class="modal modal-wide tech-modal" role="dialog" aria-modal="true" aria-label="星图与制度">
    <header class="modal-head">
      <div><div class="modal-kicker">星图与制度 · 科技 · 市政 · 国策</div><h2 class="modal-title">方向，比速度更重要。</h2><p class="modal-sub">点击金色边框的节点即可切换研究；当前的研究进度会被保留，不会丢失。</p></div>
      ${closeBtn()}
    </header>
    <div class="modal-body tech-body">
      ${techTabs(state, tab)}
      ${content}
    </div>
  </div>`;
}

// ------------------------------- 万邦 -------------------------------
function statusBadge(state, f, rel) {
  if (f.eliminated) return '<span class="status-badge st-out">已覆灭</span>';
  if (!rel.met) return '<span class="status-badge st-unknown">未相遇</span>';
  if (rel.status === 'war') return '<span class="status-badge st-war">交战中</span>';
  return '<span class="status-badge st-peace">和平</span>';
}

function diplomacyModal(state, modal) {
  const h = state.humanFactionId;
  const hf = state.factions[h];
  const cards = FACTION_LIST.filter((id) => id !== h).map((fid) => {
    const f = state.factions[fid];
    const def = FACTIONS[fid];
    const rel = hf.relations[fid];
    const op = G.getOpinion(state, fid, h);
    const left = clamp((op + 100) / 200, 0, 1) * 100;
    const heads = `<div class="diplo-head"><span class="diplo-seal" style="${factionVars(def)}">${rel.met ? def.glyph : '？'}</span><div class="diplo-name"><b>${rel.met ? esc(def.name) : '未识之邦'}</b><small>${rel.met ? `${esc(def.epithet)} · ${esc(def.motto)}` : '尚未建立联系'}</small></div>${statusBadge(state, f, rel)}</div>`;
    if (!rel.met) {
      return `<article class="diplo-card is-unknown">${heads}<p class="diplo-hint">它的旗帜还在地平线之外。派斥候或任何单位靠近，便能听见远方的声音。</p></article>`;
    }
    const cities = G.getFactionCities(state, fid).length;
    const power = G.getMilitaryPower(state, fid);
    const score = G.computeScore(state, fid);
    const war = rel.status === 'war';
    const truce = Math.max(0, (rel.truceUntil || 0) - state.turn);
    const actions = [];
    if (f.eliminated) {
      actions.push(`<div class="diplo-out-note">${esc(def.name)} 已失去全部城市与重建的希望，其旗帜不再出现在地图上。</div>`);
    } else if (war) {
      actions.push(`<button class="btn btn-primary btn-sm" data-action="propose-peace" data-fid="${fid}">提议和平</button>`);
      actions.push(`<span class="diplo-war-note">战争已持续 ${G.getWarDuration(state, h, fid)} 回合</span>`);
    } else {
      actions.push(`<button class="btn btn-soft btn-sm" data-action="send-gift" data-fid="${fid}" data-amount="10" ${hf.gold < 10 ? 'disabled' : ''}>赠礼 10 金</button>`);
      actions.push(`<button class="btn btn-soft btn-sm" data-action="send-gift" data-fid="${fid}" data-amount="25" ${hf.gold < 25 ? 'disabled' : ''}>重礼 25 金</button>`);
      actions.push(`<button class="btn btn-danger-ghost btn-sm" data-action="declare-war" data-fid="${fid}" ${truce > 0 ? 'disabled' : ''}>宣战</button>`);
    }
    return `<article class="diplo-card ${war ? 'is-war' : ''} ${f.eliminated ? 'is-out' : ''}" style="${factionVars(def)}">
      ${heads}
      <p class="diplo-trait"><b>${esc(def.traitName)}</b>${esc(def.traitDesc)}</p>
      <div class="opinion-block"><div class="opinion-top"><span>对方对你的态度</span><b>${G.getOpinionLabel(op)} <em>${op >= 0 ? '+' : ''}${op}</em></b></div><div class="opinion-meter"><i style="left:${left}%"></i></div></div>
      <div class="diplo-stats"><span>城市 <b>${cities}</b></span><span>军势 <b>${power}</b></span><span>得分 <b>${score}</b></span><span>${war ? `交战 ${G.getWarDuration(state, h, fid)} 回合` : (truce > 0 ? `休战至第 ${rel.truceUntil} 回合` : '关系正常')}</span></div>
      <div class="diplo-actions">${actions.join('')}</div>
      ${!war && !f.eliminated && truce > 0 ? `<p class="diplo-hint">休战期内双方不能互相宣战；到期后可再次选择。</p>` : ''}
      ${war ? `<p class="diplo-hint">战争持续 5 回合后，若对方认为继续作战不再有利，就可能接受议和。</p>` : ''}
    </article>`;
  }).join('');
  return `<div class="modal modal-wide diplo-modal" role="dialog" aria-modal="true" aria-label="万邦与外交">
    <header class="modal-head">
      <div><div class="modal-kicker">万邦志 · 远方的旗帜与声音</div><h2 class="modal-title">同一片天空，各有各的星图。</h2><p class="modal-sub">赠礼会让对方更愿意听你说话；战争会让所有人皱眉，但有时也是唯一能被听见的语言。</p></div>
      ${closeBtn()}
    </header>
    <div class="modal-body diplo-body">
      <div class="diplo-strip"><span class="diplo-strip-seal" style="${factionVars(FACTIONS[h])}">${FACTIONS[h].glyph}</span><div><b>${esc(FACTIONS[h].name)}</b><small>国库 ${fmt(hf.gold)} 金币 · 军势 ${G.getMilitaryPower(state, h)} · 已与 ${FACTION_LIST.filter((id) => id !== h && hf.relations[id]?.met).length} 个文明建立联系</small></div><span class="diplo-strip-note">当前节奏：${Object.values(DIFFICULTIES).find((d) => d.id === state.difficulty)?.name || '均衡'}</span></div>
      <div class="diplomacy-grid">${cards}</div>
      <p class="tree-footnote"><span>记住</span>你的赠礼只改变对方对你的看法；不会改变其他文明对你的态度。宣战的声音则会传得很远。</p>
    </div>
  </div>`;
}

// ------------------------------- 城市全览 -------------------------------
function religionModal(state) {
  const h = state.humanFactionId;
  const f = state.factions[h];
  const y = G.getFactionYields(state, h);
  const cur = f.religionId ? RELIGIONS[f.religionId] : null;
  const founded = state.religions || {};
  const sanctum = G.factionHasCompleteDistrict(state, h, 'sanctum');
  const can = G.canFoundReligion(state, h);
  const cities = G.getFactionCities(state, h).slice().sort((a, b) => b.pop - a.pop);
  const foundCost = G.FOUND_RELIGION_COST, spreadCost = G.SPREAD_RELIGION_COST;
  let body = '';
  if (!cur) {
    const cards = Object.values(RELIGIONS).map((rel) => {
      const owner = founded[rel.id];
      const taken = owner !== undefined;
      const possible = can.ok && !taken;
      const ownerName = taken ? (FACTIONS[owner]?.name || '其他文明') : '';
      return `<article class="religion-card ${taken ? 'is-taken' : ''}" style="--rc:${rel.color}">
        <div class="religion-card-head"><span class="religion-glyph">${rel.glyph}</span><div><h4>${esc(rel.name)}</h4><small>${taken ? `已由 ${esc(ownerName)} 立下` : '尚未有人立教'}</small></div></div>
        <p class="religion-quote">「${esc(rel.quote)}」</p>
        <p class="religion-desc">${esc(rel.desc)}</p>
        <button class="btn btn-primary btn-tiny btn-block" data-action="found-religion" data-religion="${rel.id}" ${possible ? '' : 'disabled'}>${taken ? '已被立下' : `立教 · ${foundCost} 信仰`}</button>
      </article>`;
    }).join('');
    const pending = !sanctum ? '需要先建成一座圣所区。' : (f.faith < foundCost ? `还需要 ${fmt(foundCost - (f.faith || 0), 0)} 信仰。` : '条件已满足：选择一种信仰，点击立教。');
    body = `<div class="religion-lead"><div class="religion-lead-seal">信</div><div><div class="block-label">尚未立教</div><h3>先让一座城市，听见同一个答案。</h3><p>完成市政「礼祀」后可在城市中修建圣所区。积累足够的信仰，再选择一种信仰立教；你的圣城会率先信奉它，其他城市可用信仰布道。</p></div></div>
      <div class="religion-grid">${cards}</div>
      <p class="tree-footnote"><span>如何立教</span>先完成市政「礼祀」，在城市中建成圣所区，并积累 ${foundCost} 信仰。${esc(pending)}</p>`;
  } else {
    const following = cities.filter((c) => c.religion === f.religionId);
    const rows = cities.map((c) => {
      const follows = c.religion === f.religionId;
      const other = c.religion && c.religion !== f.religionId ? RELIGIONS[c.religion]?.name : '';
      return `<div class="religion-city-row ${follows ? 'is-following' : ''}"><span class="religion-city-name">${esc(c.name)}<small>人口 ${c.pop}</small></span><span class="religion-city-state">${follows ? '✦ 已信奉' : other ? `当前：${esc(other)}` : '尚无信仰'}</span>${follows ? '' : `<button class="btn btn-soft btn-tiny" data-action="spread-religion" data-city="${c.id}" ${(f.faith || 0) < spreadCost ? 'disabled' : ''}>布道 · ${spreadCost} 信仰</button>`}</div>`;
    }).join('');
    body = `<div class="religion-summary" style="--rc:${cur.color}">
        <span class="religion-glyph big">${cur.glyph}</span>
        <div><div class="block-label">我们立下的信仰</div><h3>${esc(cur.name)}</h3><p>「${esc(cur.quote)}」</p><p class="religion-bonus">${esc(cur.desc)}</p></div>
      </div>
      <div class="religion-stats"><span>每回合信仰 <b>+${fmt(y.faith)}</b></span><span>信奉城市 <b>${following.length} / ${cities.length}</b></span><span>立教圣城 <b>${following.some((c) => c.isCapital) ? '首都' : (following[0]?.name || '—')}</b></span></div>
      <div class="religion-cities">
        <div class="card-head"><span class="card-title">在你建造的城市中布道</span><span class="tiny">每次 ${spreadCost} 信仰</span></div>
        ${rows || '<div class="empty-note">你还没有城市。</div>'}
      </div>
      <p class="tree-footnote"><span>信仰的用途</span>所有信奉「${esc(cur.name)}」的城市都会获得对应的产出加成。你可以花费 ${spreadCost} 信仰，让自己的其他城市改信；已信奉的城市不会再次收费。</p>`;
  }
  return `<div class="modal modal-mid religion-modal" role="dialog" aria-modal="true" aria-label="信仰与宗教">
    <header class="modal-head"><div><div class="modal-kicker">信仰 · 圣所 · 万邦的灯塔</div><h2 class="modal-title">在看见星图之前，人们先学会了仰望。</h2><p class="modal-sub">信仰来自圣所区与宗教建筑。立教需要 ${foundCost} 信仰，向自己的城市布道需要 ${spreadCost} 信仰。</p></div>${closeBtn()}</header>
    <div class="modal-body religion-body">
      <div class="religion-topline"><span class="res-chip res-faith">${yg('faith')}<span class="res-text"><b>${fmt(f.faith || 0)} <em class="res-delta">${delta(y.faith)}</em></b><small>信仰 / 每回合</small></span></span><span class="religion-topline-note">圣所区 ${sanctum ? '已建成' : '尚未建成'}</span></div>
      ${body}
    </div>
  </div>`;
}

// ------------------------------- 城市全览 -------------------------------
function productionRow(state, city, ch, cur) {
  const isCurrent = cur && cur.kind === ch.kind && cur.id === ch.id;
  const fid = city.factionId;
  const gold = state.factions[fid].gold;
  const can = ch.status === 'available';
  const showBuy = can && (ch.kind === 'unit' || ch.kind === 'building') && Number.isFinite(ch.purchaseCost);
  let action = '';
  if (can && !isCurrent) {
    action += ch.kind === 'district'
      ? `<button class="btn btn-primary btn-tiny prod-action" data-action="begin-district" data-kind="district" data-id="${ch.id}" data-city="${city.id}">选址</button>`
      : `<button class="btn btn-primary btn-tiny prod-action" data-action="set-production" data-kind="${ch.kind}" data-id="${ch.id}" data-city="${city.id}">生产</button>`;
  } else if (can && isCurrent) {
    action += `<span class="prod-flag is-current">正在生产</span>`;
  } else if (ch.status === 'building' && isCurrent) {
    action += `<span class="prod-flag is-current">施工中</span>`;
  } else if (ch.status === 'built') {
    action += `<span class="prod-flag">已建成</span>`;
  } else if (ch.status === 'unique') {
    action += `<span class="prod-flag">已被抢先</span>`;
  } else {
    action += `<span class="prod-flag is-locked">不可用</span>`;
  }
  if (showBuy) {
    action += `<button class="btn btn-soft btn-tiny buy-btn" data-action="buy-item" data-kind="${ch.kind}" data-id="${ch.id}" data-city="${city.id}" ${gold < ch.purchaseCost ? 'disabled' : ''} title="${gold < ch.purchaseCost ? '金币不足' : '用金币立即购买并部署'}">${fmt(ch.purchaseCost, 0)} 金</button>`;
  }
  let meta = '';
  if (can) meta = `<span class="prod-turns">${Number.isFinite(ch.turns) ? `约 ${ch.turns} 回合` : '等待部署空位'}</span>`;
  else if (ch.reason) meta = `<span class="prod-reason">${esc(ch.reason)}</span>`;
  let extra = '';
  if (ch.kind === 'district' && ch.adjacency) extra = `<p class="prod-adj">相邻加成：${esc(ch.adjacency)}</p>`;
  if (ch.kind === 'unit' && ch.ability) extra = `<p class="prod-adj">${esc(ch.ability)}</p>`;
  let reasonLine = '';
  if (!can && ch.reason) reasonLine = `<p class="prod-reason-line">${ch.status === 'built' ? '✓ ' : ''}${esc(ch.reason)}</p>`;
  const prog = isCurrent && cur ? clamp((cur.progress || 0) / cur.cost, 0, 1) : 0;
  return `<div class="prod-row ${can ? 'is-available' : 'is-' + ch.status} ${isCurrent ? 'is-current' : ''}">
    <span class="prod-glyph" style="--pc:${ch.color || '#e3ad74'}">${ch.glyph}</span>
    <div class="prod-main">
      <div class="prod-title"><b>${esc(ch.name)}</b>${isCurrent ? '<em class="tag-current">当前</em>' : ''}${ch.unique ? '<em class="tag-soft">全图唯一</em>' : ''}<span class="prod-cost">${ch.cost} 生产力</span></div>
      <p class="prod-desc">${esc(ch.desc)}</p>
      ${extra}${reasonLine}
      ${isCurrent ? `<div class="prod-progress">${pbar(prog, 'sm')}<small>${fmt(cur.progress || 0, 0)} / ${cur.cost}</small></div>` : ''}
    </div>
    <div class="prod-side">${meta}${action}</div>
  </div>`;
}

function cityModal(state, modal) {
  const city = G.getCity(state, modal.cityId);
  if (!city) return '';
  const f = state.factions[city.factionId];
  const info = G.getCityYields(state, city);
  const growth = G.getCityGrowthInfo(state, city);
  const maxHp = G.getCityMaxHp(state, city);
  const choices = G.getProductionChoices(state, city);
  const cur = city.production;
  const filters = [['all', '可生产'], ['unit', '单位'], ['building', '建筑'], ['district', '区域'], ['wonder', '奇观'], ['project', '工程']];
  const filter = filters.some(([k]) => k === modal.filter) ? modal.filter : 'all';
  // 只展示当前确实能安排生产的项目：未解锁、缺少前置区域、已建成或被抢先的奇观一律不出现。
  // 当前正在建造的项目即使临时不满足条件（例如区域等待选点）也要保留入口，以便查看进度。
  const eligible = choices.filter((c) => c.status === 'available' || (cur && cur.kind === c.kind && cur.id === c.id));
  let list = eligible.filter((c) => filter === 'all' || c.kind === filter);
  list = list.slice().sort((a, b) => {
    const ac = cur && cur.kind === a.kind && cur.id === a.id ? -1 : 0;
    const bc = cur && cur.kind === b.kind && cur.id === b.id ? -1 : 0;
    return ac - bc || a.order - b.order || a.cost - b.cost || a.id.localeCompare(b.id);
  });
  const filteredRows = list.map((c) => productionRow(state, city, c, cur)).join('') || '<div class="empty-note">这个分类目前没有可生产的项目。</div>';
  const filterTabs = filters.map(([k, n]) => {
    const count = k === 'all' ? eligible.length : eligible.filter((c) => c.kind === k).length;
    return `<button class="prod-filter ${filter === k ? 'is-active' : ''}" data-action="city-filter" data-filter="${k}" data-city="${city.id}" aria-pressed="${filter === k}">${n}<small>${count}</small></button>`;
  }).join('');
  const focusButtons = FOCUS_OPTIONS.map((o) => `<button class="focus-btn ${city.focus === o.id ? 'is-active' : ''}" data-action="set-focus" data-focus="${o.id}" data-city="${city.id}" aria-pressed="${city.focus === o.id}" title="${esc(o.desc)}"><span>${o.glyph}</span>${o.name}</button>`).join('');
  const worked = info.worked.map((w) => {
    const t = state.tiles[w.key];
    return `<div class="worked-row"><span class="worked-name">${esc(t ? describeTile(t) : w.key)}</span><span class="worked-yields">${yieldChips(w.yields, 'plain')}</span></div>`;
  }).join('') || '<div class="empty-note">没有可供市民经营的空余地块。</div>';
  const districtRows = info.districts.map((d) => {
    const def = DISTRICTS[d.type];
    return `<div class="district-row"><span class="district-glyph" style="--dc:${def.color}">${def.glyph}</span><div class="district-main"><b>${def.name}<span>${yieldChips(d.yields, 'plain')}</span></b><small>${d.adjacency?.length ? d.adjacency.map((a) => `${esc(a.label)} +${a.amount}`).join(' · ') : '没有相邻加成；选择位置会改变它的产出。'}</small></div></div>`;
  }).join('') || '<div class="empty-note">还没有区域。区域会占据城市拥有的地块，但要先想好把它放在哪里。</div>';
  const buildingChips = city.buildings.length ? city.buildings.map((id) => `<span class="chip">${BUILDINGS[id].glyph} ${BUILDINGS[id].name}</span>`).join('') : '<span class="empty-inline">尚无建筑</span>';
  const wonderChips = city.wonders.length ? city.wonders.map((id) => `<span class="chip wonder-chip" style="--cc:${WONDERS[id].color}">${WONDERS[id].glyph} ${WONDERS[id].name}</span>`).join('') : '';
  const curPct = cur ? clamp((cur.progress || 0) / cur.cost, 0, 1) : 0;
  let currentBlock = `<div class="city-current is-empty"><span class="city-current-glyph">…</span><div><small>当前生产</small><b>尚未安排生产</b><p>从右侧可生产列表选一项开始建造；未解锁或缺前置的项目不会显示。</p></div></div>`;
  if (cur) {
    const eff = G.getEffectiveProduction(state, city, cur.kind, cur.id);
    const turns = eff > 0 ? Math.max(1, Math.ceil((cur.cost - (cur.progress || 0)) / eff)) : Infinity;
    currentBlock = `<div class="city-current"><span class="city-current-glyph" style="--pc:${itemColor(cur.kind, cur.id)}">${itemGlyph(cur)}</span><div class="city-current-main"><small>当前生产</small><b>${esc(itemLabel(cur))}</b>${pbar(curPct, 'md')}<p>${fmt(cur.progress || 0, 0)} / ${cur.cost} 生产力 · ${Number.isFinite(turns) ? `约 ${turns} 回合完成` : '等待部署空位'}</p></div></div>`;
  }
  return `<div class="modal modal-wide city-modal" role="dialog" aria-modal="true" aria-label="${esc(city.name)} 城市管理">
    <header class="modal-head city-modal-head">
      <div>
        <div class="modal-kicker">${city.isCapital ? '首都' : '城市'} · ${esc(FACTIONS[city.factionId].name)}</div>
        <div class="city-title-line"><h2 class="modal-title">${esc(city.name)}</h2><span class="city-pop-badge">${city.pop}<small>人口</small></span></div>
        <p class="modal-sub">${esc(describeTile(state.tiles[`${city.q},${city.r}`]))} · 建立于第 ${city.foundedTurn} 回合 · 城市生命 ${Math.ceil(city.hp)} / ${maxHp}</p>
      </div>
      ${closeBtn()}
    </header>
    <div class="modal-body city-body">
      <div class="city-overview">
        <div class="city-yield-grid">${YIELD_KEYS.map((k) => `<div class="yield-box"><small>${YIELD_META[k].name}</small><b>${yg(k)}${fmt(info.yields[k])}</b></div>`).join('')}</div>
        <div class="city-overview-side">
          <div class="growth-top"><span>成长</span><b>${growth.surplus > 0 ? `+${fmt(growth.surplus)} 食物盈余` : `食物不足 ${fmt(growth.surplus)}`}</b><span>${Number.isFinite(growth.turns) ? `${growth.turns} 回合` : '停止成长'}</span></div>
          ${pbar(clamp(growth.stored / growth.need, 0, 1), 'md food')}
          <div class="growth-note">食物 ${fmt(growth.food)} − 人口消耗 ${growth.consumed} = ${fmt(growth.surplus)} 盈余 · 积累 ${fmt(growth.stored, 0)} / ${growth.need}</div>
          <div class="city-defense-line"><span>城防强度 <b>${G.getCityDefenseStrength(state, city)}</b></span><span>城防射击 <b>${G.getCityRangedStrength(state, city)}</b></span><span>射程 <b>2</b></span></div>
        </div>
      </div>
      <div class="focus-row"><span class="focus-label">市民倾向</span><div class="focus-list">${focusButtons}</div></div>
      <div class="city-columns">
        <div class="city-detail-col">
          <section class="city-section"><div class="card-head"><span class="card-title">市民正在经营</span><span class="tiny">${info.worked.length} / ${city.pop} 位市民 · 城市中心免费经营</span></div><div class="worked-list">${worked}</div></section>
          <section class="city-section"><div class="card-head"><span class="card-title">区域</span><span class="tiny">相邻加成是长期的回报</span></div><div class="district-list">${districtRows}</div></section>
          <section class="city-section"><div class="card-head"><span class="card-title">建筑与奇观</span></div><div class="chip-row">${buildingChips}</div>${wonderChips ? `<div class="chip-row">${wonderChips}</div>` : ''}</section>
        </div>
        <div class="production-col">
          ${currentBlock}
          <div class="prod-head"><div><span class="card-title">城市生产</span><h3>下一件大事</h3></div><div class="prod-filters">${filterTabs}</div></div>
          <div class="prod-list">${filteredRows}</div>
          <p class="tree-footnote"><span>只显示可生产项目</span>未解锁、缺少前置区域、已建成或已被抢先的项目不会列出。单位与建筑可用金币立即购得；更换正在建造的项目会丢失已投入的进度。</p>
        </div>
      </div>
    </div>
  </div>`;
}

// ------------------------------- 菜单 / 设置 -------------------------------
function menuModal(state, modal, ctx) {
  const settings = ctx.settings || {};
  const saveInfo = ctx.saveInfo;
  return `<div class="modal modal-small menu-modal" role="dialog" aria-modal="true" aria-label="菜单与设置">
    <header class="modal-head"><div><div class="modal-kicker">行囊与设置</div><h2 class="modal-title">把灯拨亮一点。</h2><p class="modal-sub">${saveInfo?.savedAt ? `上次保存：${esc(saveTimeDisplay(saveInfo.savedAt))}` : '进度会自动保存在这台设备。'}</p></div>${closeBtn()}</header>
    <div class="modal-body menu-body">
      <div class="setting-row"><div><b>环境声与提示音</b><small>由浏览器现场合成的原创氛围音，无需外部音频。</small></div><button class="toggle ${settings.sound ? 'is-on' : ''}" data-action="toggle-sound" role="switch" aria-checked="${!!settings.sound}" aria-label="环境声与提示音"><i></i></button></div>
      <div class="setting-row"><div><b>地块产出提示</b><small>在地图上显示每块地的产出字印，也可按 Y 随时切换。</small></div><button class="toggle ${settings.showYields ? 'is-on' : ''}" data-action="toggle-yields" role="switch" aria-checked="${!!settings.showYields}" aria-label="地块产出提示"><i></i></button></div>
      <div class="setting-row"><div><b>3D 立体世界</b><small>由 WebGL 实时渲染的立体地块、森林山峰、城市与九类不同的人物模型；关闭后回到平面俯瞰。地图右下角的 3D 按钮也可切换。</small></div><button class="toggle ${settings.view3d ? 'is-on' : ''}" data-action="toggle-view3d" role="switch" aria-checked="${!!settings.view3d}" aria-label="3D 立体世界"><i></i></button></div>
      <div class="menu-actions"><button class="btn btn-primary btn-block" data-action="save-now">立即保存</button><button class="btn btn-soft btn-block" data-action="open-help">翻开玩法图鉴</button><button class="btn btn-ghost btn-block" data-action="return-title">保存并回到标题</button></div>
      <div class="shortcut-box"><div class="card-title">快捷键</div><div class="shortcut-grid"><span><kbd>Enter</kbd> / <kbd>Space</kbd> 结束回合</span><span><kbd>N</kbd> / <kbd>Tab</kbd> 下一支队伍</span><span><kbd>B</kbd> 建立城市</span><span><kbd>F</kbd> 驻守 · <kbd>H</kbd> 休整</span><span><kbd>Y</kbd> 产出显示</span><span><kbd>Esc</kbd> 取消 / 关闭</span></div></div>
      <p class="tree-footnote"><span>存档</span>本作只有一个自动存档位，与这份配置分开保存在本机浏览器中。关闭页面不会丢失本回合。</p>
    </div>
  </div>`;
}
function saveTimeDisplay(iso) { return saveDateText(iso) || '刚刚'; }

// ------------------------------- 开场引导 -------------------------------
function welcomeModal(state, modal) {
  const def = FACTIONS[state.humanFactionId];
  return `<div class="modal modal-mid welcome-modal" role="dialog" aria-modal="true" aria-label="新纪元引导">
    <div class="welcome-flare" aria-hidden="true"></div>
    <header class="modal-head welcome-head"><div><div class="modal-kicker">第 1 回合 · ${esc(def.name)}</div><h2 class="modal-title">你的部族抵达了寰陆。</h2><p class="modal-sub">「${esc(def.motto)}」—— ${esc(def.epithet)}</p></div>${closeBtn()}</header>
    <div class="modal-body welcome-body">
      <div class="welcome-seal" style="${factionVars(def)}">${def.glyph}</div>
      <p class="welcome-lede">海岸线在晨雾中退去，土地从未被命名。你继承的只有一名开拓者、一位卫士、一位斥候，以及一顶尚待点燃的火把。</p>
      <div class="welcome-steps">
        <div><span>一</span><div><b>先让帐篷变成城市</b><p>选中开拓者，在脚下这片土地按 <kbd>B</kbd> 或点击「建立城市」。城市才是一切的起点。</p></div></div>
        <div><span>二</span><div><b>给城市安排一件大事</b><p>点击城市横幅打开城市管理：训练工匠、修建粮仓，或为将来的学院区留一块好地。</p></div></div>
        <div><span>三</span><div><b>抬头看星图</b><p>科技与市政面板就在地图上方。科技走向星穹方舟；市政走向万邦庆典；军队则能统御诸都。</p></div></div>
      </div>
      <div class="welcome-sign"><span>${esc(def.traitName)}</span>${esc(def.traitDesc)}</div>
    </div>
    <footer class="modal-foot welcome-foot"><span class="foot-note">自动存档已开启 · 随时可按 <kbd>Esc</kbd> 关闭提示</span><button class="btn btn-primary btn-lg" data-action="close-modal">举起部族的旗帜 <span>→</span></button></footer>
  </div>`;
}

// ------------------------------- 纪事全卷 -------------------------------
function logModal(state) {
  const logs = state.events.slice().reverse().map((e) => `<div class="log-row kind-${e.kind}"><span class="log-turn">T${e.turn}</span><span class="log-text">${esc(e.text)}</span></div>`).join('') || '<div class="empty-note">纪事尚未落笔。</div>';
  return `<div class="modal modal-mid log-modal" role="dialog" aria-modal="true" aria-label="纪事全卷">
    <header class="modal-head"><div><div class="modal-kicker">世界脉搏 · 纪事全卷</div><h2 class="modal-title">这片大陆记得发生过什么。</h2><p class="modal-sub">从最近的记录向前翻阅。数字是回合数。</p></div>${closeBtn()}</header>
    <div class="modal-body log-body"><div class="log-list full">${logs}</div></div>
    <footer class="modal-foot"><button class="btn btn-primary" data-action="close-modal">收起纪事</button></footer>
  </div>`;
}

// ------------------------------- 终局 -------------------------------
const VICTORY_STORY = {
  science: '星穹方舟穿过最后一道云层。城市灯火在它的舷窗里缩成星群，而地面上的人们终于可以抬头，指着一颗会移动的星说：那是我们造的。',
  culture: '万邦的歌声在同一夜里相遇。千灯沿着广场一朵朵亮起，直到没有一盏愿意先熄灭。这一天后来被许多文明共同记作同一个节日。',
  domination: '最后一面旧旗在风里缓缓落下。大陆上所有最初的首都，如今都讲述同一个名字；而这片土地仍在等待下一个故事。',
  score: '纪年翻过最后一页。人们回望来路，把最高的那行名字记进了星图，把其余的名字留在了风里。',
  elimination: '最后一座城市的灯火熄灭，远方的旗帜仍在风中。这片大陆的下一页，不会没有你重新写下的可能。',
};
function victoryModal(state, modal, ctx) {
  const over = state.over;
  if (!over) return '';
  const h = state.humanFactionId;
  const hdef = FACTIONS[h];
  const isElim = over.type === 'elimination';
  const humanWon = over.winnerId === h;
  const winDef = over.winnerId ? FACTIONS[over.winnerId] : null;
  const headline = isElim ? '你的纪元在此止步' : humanWon ? '这段历史，以你的名字命名。' : '星火在别处升起。';
  const kicker = isElim ? '终章 · 文明覆灭' : humanWon ? '纪元新章 · 凯旋' : '旧纪终章 · 远望';
  const vmeta = VICTORY_ROUTES[over.type] || { name: VICTORY_LABELS[over.type] || '终章', glyph: '终', color: '#e6b35e' };
  const titleName = VICTORY_LABELS[over.type] || '终章';
  const styleProfile = humanWon ? hdef : (winDef || hdef);
  const scoreRows = G.getScores(state).map((s, i) => {
    const f = FACTIONS[s.factionId];
    const st = state.factions[s.factionId];
    return `<div class="final-rank-row ${s.factionId === h ? 'is-self' : ''} ${st.eliminated ? 'is-out' : ''}" style="${factionVars(f)}">
      <span class="final-rank-index">${i + 1}</span><span class="final-rank-seal">${f.glyph}</span><span class="final-rank-name"><b>${esc(f.name)}</b><small>${s.factionId === h ? '你的文明' : (st.eliminated ? '已覆灭' : (over.winnerId === s.factionId ? '胜利者' : '同时代人'))}</small></span><span class="final-rank-score">${s.score}<small>分</small></span>
    </div>`;
  }).join('');
  const humanCities = G.getFactionCities(state, h).length;
  const humanStats = [
    ['城市', humanCities], ['科技', state.factions[h].techs.length + ' / ' + Object.keys(TECHS).length], ['市政', state.factions[h].civics.length + ' / ' + Object.keys(CIVICS).length],
    ['奇观', G.getFactionCities(state, h).reduce((n, c) => n + c.wonders.length, 0)], ['军势', G.getMilitaryPower(state, h)], ['得分', G.computeScore(state, h)],
  ];
  const story = (isElim || !humanWon) && !isElim && winDef
    ? `${winDef.name}完成了一项改变大陆命运的事业。你的人民回望自己的城市与旗帜——这段历史还没有结束，只是这一章由别人先写下了句点。`
    : VICTORY_STORY[over.type] || VICTORY_STORY.score;
  return `<div class="modal victory-modal ${humanWon ? 'is-victory' : 'is-defeat'} ${isElim ? 'is-elim' : ''}" role="dialog" aria-modal="true" aria-label="纪元终章">
    <div class="victory-rays" aria-hidden="true"></div>
    <button class="modal-close" data-action="close-modal" aria-label="查看终局地图" title="查看终局地图">${X_SVG}</button>
    <div class="victory-body">
      <div class="victory-kicker">${kicker}</div>
      <div class="victory-seal" style="${factionVars(styleProfile)}">${isElim ? hdef.glyph : (winDef || hdef).glyph}</div>
      <div class="victory-victory-line">${esc(isElim ? '文明覆灭' : `${winDef ? winDef.name : hdef.name} · ${titleName}`)}</div>
      <h2 class="victory-title">${esc(headline)}</h2>
      <p class="victory-story">${esc(story)}</p>
      <div class="victory-meta"><span>第 ${over.turn || state.turn} 回合</span><span>${eraName(over.turn || state.turn)}</span><span>${state.difficulty === 'hard' ? '砺锋' : state.difficulty === 'easy' ? '悠游' : '均衡'}尺度</span></div>
      <div class="victory-columns">
        <div class="victory-col"><div class="victory-col-title">你的文明 · ${esc(hdef.name)}</div><div class="victory-stat-grid">${humanStats.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div></div>
        <div class="victory-col"><div class="victory-col-title">万境评分</div><div class="final-rank-list">${scoreRows}</div></div>
      </div>
      <div class="victory-actions">
        <button class="btn btn-ghost btn-sm" data-action="close-modal">查看终局地图</button>
        <button class="btn btn-soft btn-sm" data-action="return-title">回到标题</button>
        <button class="btn btn-primary btn-lg" data-action="new-game-again"><span>再启新纪元</span><span>→</span></button>
      </div>
      <p class="victory-disclaimer">《万境纪元》原创原型 · 所有世界、文字、程序画面与声音均为本项目原创或程序生成。</p>
    </div>
  </div>`;
}
