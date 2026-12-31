import { money, num } from '../core/math';
import { BRANCHES, CREW, CREW_SLOTS, GEAR, GEAR_MAX, MAPS, PAINTS, SKILLS, TIER_GATE, TRICKS, mapById } from '../game/content';
import { LEVEL_MAX, branchPoints, canEncore, crewSlots, gearCost, jobReward, jobText, mapUnlocked, skillOpen, xpNeed, type Profile, type Receipt } from '../game/profile';
import type { RunResult } from '../game/run';
import { gearTier } from '../render/blanche';
import { ICON, keysOf } from './art';

export type Tab = 'courses' | 'gear' | 'skills' | 'crew' | 'tricks';
export const TABS: [Tab, string][] = [['courses', 'Courses'], ['gear', 'Gear'], ['skills', 'Loyalty card'], ['crew', 'Crew & paint'], ['tricks', 'Tricks']];

const logo = `<h1 class="logo" aria-label="Cart Blanche"><span>Cart</span><span>Blanche</span></h1>`;
const toggles = (p: Profile) => `
  <button class="icon" data-act="music" aria-pressed="${p.music}" aria-label="Music">${ICON.music}</button>
  <button class="icon" data-act="sfx" aria-pressed="${p.sfx}" aria-label="Sound effects">${ICON.sound}</button>
  <button class="icon" data-act="calm" aria-pressed="${p.calm}" aria-label="Reduce shake and flashes" title="Reduce shake and flashes">${ICON.calm}</button>`;

export const title = (p: Profile) => `
  <section class="title">
    ${logo}
    <p>Blanche is 71, retired from stunt work, and banned from OmniMart for life. She kept the cart.</p>
    <div class="row"><button class="go" data-act="start">${p.runs ? 'Keep rolling' : 'Steal the cart'}</button>${p.runs ? '<button class="plain" data-act="shop">Visit the shop</button>' : ''}</div>
    <div class="row small">${toggles(p)}</div>
  </section>`;

const price = (cost: number, cash: number) => `<span class="price ${cash >= cost ? '' : 'far'}">${money(cost)}</span>`;

function courses(p: Profile) {
  return `<ul class="courses">${MAPS.map((m, i) => {
    const open = mapUnlocked(p, m.id), beat = p.beaten.includes(m.id), left = p.wounds[m.id] ?? 1;
    return `<li class="${open ? '' : 'locked'} ${p.map === m.id ? 'picked' : ''}">
      <button class="pick" data-act="map" data-id="${m.id}" ${open ? '' : 'disabled'} aria-pressed="${p.map === m.id}">
        <canvas data-art="map:${m.id}" aria-hidden="true"></canvas>
        <span class="c-name">${m.name}</span>
        <span class="c-blurb">${open ? m.blurb : `Beat ${MAPS[i - 1].boss.name} to open this course.`}</span>
        ${open ? '' : `<span class="c-lock">${ICON.lock}</span>`}
      </button>
      <div class="c-foot">
        <span>${open ? (p.best[m.id] ? `Best ${num(p.best[m.id]!)} of ${num(m.length)} m` : `${num(m.length)} m, never ridden`) : `${num(m.length)} m`}</span>
        ${beat && !p.rematch[m.id] ? `<button class="plain mini" data-act="rematch" data-id="${m.id}">Boss rematch</button>` : open ? `<span class="c-boss">${m.boss.name}: ${Math.ceil(left * 100)}%</span>` : ''}
      </div></li>`;
  }).join('')}</ul>
  ${canEncore(p) ? `<div class="encore"><div><h2>Second childhood</h2><p>Sell up and start the story again. You keep your level, loyalty card, crew and paint. Everything pays 50% more, and bosses have three times the health.</p></div><button class="go" data-act="encore">Do it all again</button></div>` : ''}`;
}
function gear(p: Profile) {
  return `<div class="split"><div class="show"><canvas data-art="cart:me" aria-label="Your cart"></canvas><p>${mapById(p.map).name} next. ${p.riding.length ? 'Crew aboard.' : 'Riding alone.'}</p></div>
  <ul class="gear">${GEAR.map((g) => {
    const l = p.gear[g.id], max = l >= GEAR_MAX, cost = gearCost(g.id, l);
    return `<li><canvas data-art="gear:${g.id}" aria-hidden="true"></canvas>
      <div class="g-text"><h2>${g.name}</h2><p class="g-tier">${l === 0 && (g.id === 'rocket' || g.id === 'umbrella') ? 'None yet' : g.tiers[gearTier(l)]}</p><p>${g.what}</p>
      <p class="g-stat">${g.stat(l)}${max ? '' : ` <span>${ICON.arrow}</span> <b>${g.stat(l + 1)}</b>`}</p>
      <div class="pips" aria-label="Level ${l} of ${GEAR_MAX}">${Array.from({ length: GEAR_MAX }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div>
      <button class="buy" data-act="gear" data-id="${g.id}" ${max || p.cash < cost ? 'disabled' : ''} aria-label="Upgrade ${g.name}${max ? '' : ` for ${money(cost)}`}">${max ? 'Maxed' : price(cost, p.cash)}</button></li>`;
  }).join('')}</ul></div>`;
}
function skills(p: Profile) {
  return `<p class="lead">${p.sp ? `<b>${p.sp}</b> stamp${p.sp > 1 ? 's' : ''} to spend.` : 'You earn one stamp per level.'} Stamps in a column open the skills further down.</p>
  <div class="branches">${BRANCHES.map((b, bi) => `<section class="b${bi}"><h2>${b} <span>${branchPoints(p, bi)}</span></h2><ul>${SKILLS.filter((s) => s.branch === bi).map((s) => {
    const r = p.skills[s.id], open = skillOpen(p, s.id), max = r >= s.max, need = TIER_GATE[s.tier] - branchPoints(p, bi);
    return `<li><button data-act="skill" data-id="${s.id}" ${!open || max || !p.sp ? 'disabled' : ''} class="${open ? '' : 'shut'} ${max ? 'max' : ''}">
      <strong>${s.name}</strong><span>${open ? s.what(max ? r : r + 1) : `${need} more in ${b}`}</span>
      <em aria-label="${r} of ${s.max}">${Array.from({ length: s.max }, (_, i) => `<i class="${i < r ? 'on' : ''}">${i < r ? ICON.check : ''}</i>`).join('')}</em></button></li>`;
  }).join('')}</ul></section>`).join('')}</div>`;
}
function crew(p: Profile) {
  const slots = crewSlots(p.level), next = CREW_SLOTS[slots];
  return `<p class="lead"><b>${p.riding.length} of ${slots}</b> seat${slots === 1 ? '' : 's'} taken.${next ? ` Next seat at level ${next}.` : ''}</p>
  <ul class="crew">${CREW.map((c) => {
    const have = p.crew.includes(c.id), on = p.riding.includes(c.id), low = p.level < c.level;
    const btn = have ? `<button class="${on ? 'plain' : 'buy'}" data-act="crew" data-id="${c.id}" ${!on && p.riding.length >= slots ? 'disabled' : ''}>${on ? 'Get out' : 'Get in'}</button>` : `<button class="buy" data-act="crew" data-id="${c.id}" ${low || p.cash < c.cost ? 'disabled' : ''} aria-label="Hire ${c.name} for ${money(c.cost)}">${low ? `Level ${c.level}` : price(c.cost, p.cash)}</button>`;
    return `<li class="${on ? 'on' : ''}"><canvas data-art="crew:${c.id}" aria-hidden="true"></canvas><div><h2>${c.name}</h2><p class="g-tier">${c.job}</p><p>${c.perk}</p></div>${btn}</li>`;
  }).join('')}</ul>
  <h2 class="sub">Paint</h2>
  <ul class="paint">${PAINTS.map((c) => { const have = p.paints.includes(c.id), on = p.paint === c.id; return `<li><button data-act="paint" data-id="${c.id}" aria-pressed="${on}" ${have || p.cash >= c.cost ? '' : 'disabled'}><i style="background:${c.body}"><b style="background:${c.trim}"></b></i><span>${c.name}</span><small>${on ? 'On the cart' : have ? 'Owned' : money(c.cost)}</small></button></li>`; }).join('')}</ul>`;
}
function tricks(p: Profile) {
  return `<p class="lead">Press and hold in the air. Finish the move, then <b>let go before you land</b>. Holding longer pays more; repeating pays less.</p>
  <ul class="tricks">${TRICKS.map((t) => { const open = p.level >= t.level; return `<li class="${open ? '' : 'locked'} ${t.sig ? 'sig' : ''}">${open ? `<canvas data-art="trick:${t.id}" aria-hidden="true"></canvas>` : `<div class="t-lock">${ICON.lock}<span>Level ${t.level}</span></div>`}<div><h2>${t.name}</h2><p>${open ? t.note : t.sig ? 'A signature move.' : 'Not in her knees yet.'}</p><div class="keys">${keysOf(t).map((k) => `<kbd>${k}</kbd>`).join('')}<span>${num(t.pts)} pts</span></div></div></li>`; }).join('')}</ul>
  <h2 class="sub">Everything else</h2>
  <dl class="controls"><div><dt><kbd>←</kbd><kbd>→</kbd></dt><dd>Push, then spin. A full turn is a flip.</dd></div><div><dt><kbd>Space</kbd></dt><dd>Hop in, pop off the lip, bounce off a landing. Hold in the air to glide.</dd></div><div><dt><kbd>↓</kbd></dt><dd>Duck under beams, tuck for speed.</dd></div><div><dt><kbd>Shift</kbd></dt><dd>Fire the rocket.</dd></div><div><dt><kbd>R</kbd></dt><dd>Restart.</dd></div><div><dt><kbd>Esc</kbd></dt><dd>Pause.</dd></div><div><dt><kbd>Z</kbd><kbd>X</kbd><kbd>C</kbd><kbd>V</kbd></dt><dd>Same as J K L I, with WASD to steer.</dd></div></dl>`;
}

export function shop(p: Profile, tab: Tab) {
  const body = { courses, gear, skills, crew, tricks }[tab](p), xp = p.level >= LEVEL_MAX ? 1 : p.xp / xpNeed(p.level);
  return `<section class="shop">
    <header><button class="home" data-act="title" aria-label="Title screen">${logo}</button>
      <div class="lvl"><b>Level ${p.level}</b><div class="bar"><i style="transform:scaleX(${xp})"></i></div><small>${p.level >= LEVEL_MAX ? 'Top of the shelf' : `${num(p.xp)} / ${num(xpNeed(p.level))} XP`}</small></div>
      <div class="cash" aria-label="Cash">${money(p.cash)}</div><div class="tog">${toggles(p)}</div></header>
    <nav role="tablist">${TABS.map(([id, n]) => `<button role="tab" data-act="tab" data-id="${id}" aria-selected="${id === tab}">${n}${id === 'skills' && p.sp ? `<i>${p.sp}</i>` : ''}</button>`).join('')}</nav>
    <div class="page" role="tabpanel">${body}</div>
    <footer><ul class="jobs" aria-label="Current jobs">${p.jobs.map((j) => `<li>${jobText(j)} <b>${money(jobReward(j, p).cash)}</b></li>`).join('')}</ul><button class="go" data-act="go">Ride ${mapById(p.map).name}</button></footer>
  </section>`;
}

export function receipt(p: Profile, r: RunResult, rec: Receipt) {
  const m = mapById(r.map);
  let i = 0; const row = (l: string, q: string, a: string, cls = '') => `<div class="r-line ${cls}" style="--i:${i++}"><span>${l}</span><span>${q}</span><span>${a}</span></div>`;
  const left = !r.bossDown && (!p.beaten.includes(r.map) || p.rematch[r.map]) ? Math.ceil(r.bossLeft * 100) : null;
  const news = [rec.bossDown ? `${m.boss.name} refunded. Trophy: ${m.boss.trophy}, +10% cash.` : '', rec.unlocked ? `New course: ${rec.unlocked}` : '', rec.levelsGained ? `Level ${p.level}! ${rec.levelsGained} new stamp${rec.levelsGained > 1 ? 's' : ''}.` : '', ...rec.newTricks.map((t) => `New trick: ${t}`)].filter(Boolean);
  return `<section class="after"><div class="receipt" role="dialog" aria-label="Run receipt">
      <h2>OmniMart</h2><p class="r-sub">${m.name}<br/>${r.why}</p>
      ${row('Distance', rec.record ? 'New best' : '', `${num(r.dist)} m`, 'big')}
      <hr/>
      ${rec.lines.map((l) => row(l.label, l.qty, money(l.amount))).join('') || row('Nothing', 'at all', '$0')}
      ${rec.jobs.map((j) => row(`Job: ${j.text}`, '', money(j.cash), 'job')).join('')}
      <hr/>
      ${row('Total', '', money(rec.cash), 'big')}${row('XP', '', `+${num(rec.xp)}`)}
      ${left !== null && left < 100 ? row(m.boss.name, '', `${left}% left`) : ''}
      <div class="r-bars" aria-hidden="true">${Array.from({ length: 46 }, (_, k) => `<i style="width:${1 + ((k * 7) % 4)}px"></i>`).join('')}</div>
    </div>
    <aside>${news.length ? `<ul class="news">${news.map((n) => `<li>${n}</li>`).join('')}</ul>` : ''}
      <p class="wallet">${money(p.cash)} in the tin</p>
      <button class="go" data-act="again">Ride again</button><button class="plain" data-act="shop">Shop${p.sp ? ` (${p.sp} stamp${p.sp > 1 ? 's' : ''})` : ''}</button>
      <small class="keyhint"><kbd>Enter</kbd> ride again <kbd>B</kbd> shop</small></aside></section>`;
}
export const paused = (p: Profile) => `<section class="pause" role="dialog" aria-label="Paused"><h2>Paused</h2><button class="go" data-act="resume">Resume</button><button class="plain" data-act="restart">Restart run</button><button class="plain" data-act="quit">End run and collect</button><div class="row small">${toggles(p)}</div></section>`;
export const ending = `<section class="ending" role="dialog" aria-label="The end"><h2>OmniMart is yours</h2><p>With the Chairman folded, the board voted unanimously for the only shareholder who turned up. Blanche’s first act as CEO was to unban herself. Her second was free parking.</p><p>Rematches are open on every course, and Second Childhood is waiting under Courses.</p><button class="go" data-act="shop">Take the keys</button></section>`;
