import { computeSaju, analyze, generate, suri, soundEl, relation, EL_KO, ELEMENTS, cho } from './engine.js';
import pool from './data/pool.json';
import surnames from './data/surnames.json';
import { DONATE, GOATCOUNTER } from './config.js';
if (GOATCOUNTER && typeof document !== 'undefined') {
  // 해시 경로마다 직접 집계하므로 자동 집계는 끈다
  window.goatcounter = { no_onload: true };
  const sc = document.createElement('script');
  sc.async = true; sc.src = 'https://gc.zgo.at/count.js';
  sc.dataset.goatcounter = `https://${GOATCOUNTER}.goatcounter.com/count`;
  sc.onload = () => route.__first && window.goatcounter.count({ path: route.__first, title: document.title });
  document.head.appendChild(sc);
}
import { REGIONS } from './data/regions.js';
import { renderGuide } from './guide.js';
import { renderStats } from './stats-view.js';
import { renderTerms } from './terms.js';
import { saveNameCard } from './card-image.js';

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const EL_CLASS = { 木: 'wood', 火: 'fire', 土: 'earth', 金: 'metal', 水: 'water' };
export const el = (e, text) => (e ? `<span class="el ${EL_CLASS[e]}">${text ?? e}</span>` : '-');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let allChars = null; // 개명 진단용 전체 한자표 (필요할 때만 불러옴)
const states = { baby: null, rename: null }; // 모드별 계산 결과

// ---------- 라우팅: #/baby, #/baby/result?…, #/baby/name/1?…, #/rename…, #/guide, #/stats ----------
function parseRoute() {
  const h = location.hash.replace(/^#\/?/, '') || document.body.dataset.page || 'baby';
  const [path, qs] = h.split('?');
  const parts = path.split('/');
  return { tab: parts[0] || 'baby', sub: parts[1] || '', idx: Number(parts[2] || 0), q: new URLSearchParams(qs || '') };
}
const go = (hash) => { location.hash = hash; };

const gc = (o) => { try { window.goatcounter?.count?.(o); } catch { /* 통계 실패는 무시 */ } };
async function route() {
  const r = parseRoute();
  const vp = `/name/${r.tab}${r.sub ? '/' + r.sub : ''}`;
  if (!route.__first) route.__first = vp; else gc({ path: vp, title: document.title });
  document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === r.tab));
  window.scrollTo({ top: 0 });
  if (r.tab === 'guide') { app.innerHTML = renderGuide(); return; }
  if (r.tab === 'terms') { app.innerHTML = renderTerms(); return; }
  if (r.tab === 'stats') { app.innerHTML = renderStats(); bindStats(); return; }
  const mode = r.tab === 'rename' ? 'rename' : 'baby';
  if (mode === 'rename' && !allChars) allChars = (await import('./data/allchars.json')).default;
  if (!r.sub) { app.innerHTML = formView(mode); bindForm(mode); return; }
  // 결과/상세: 상태가 없거나 입력이 바뀌었으면 주소의 입력값으로 다시 계산
  const key = r.q.toString();
  if (!states[mode] || states[mode].key !== key) {
    const f = formFromQuery(r.q, mode);
    if (!f) { go('#/' + mode); return; }
    const st = compute(f, mode);
    if (!st) { app.innerHTML = `<div class="card"><p>날짜를 계산하지 못했습니다. 음력 날짜나 윤달 여부를 확인해 주세요.</p><a class="btn ghost" href="#/${mode}">다시 입력하기</a></div>`; return; }
    st.key = key; states[mode] = st;
  }
  if (r.sub === 'result') renderResults(mode);
  else if (r.sub === 'name') renderDetail(mode, r.idx);
}
window.addEventListener('hashchange', route);

// ---------- 입력 폼 ----------
const HERO = {
  baby: ['아기에게 맞는 이름을 지어 드려요', '아기의 생년월일과 태어난 시간만 알려 주세요. 사주에서 아기에게 필요한 기운을 찾아, 전통 작명 규칙에 맞는 이름 세 가지를 지어 드립니다.'],
  rename: ['새 이름을 찾고 계신가요', '생년월일과 지금 이름을 알려 주세요. 지금 이름이 사주와 어떻게 어울리는지 살펴보고, 필요한 기운을 채워 주는 새 이름 세 가지를 지어 드립니다.'],
};

function formView(mode) {
  const st = states[mode];
  const f = st?.f || {};
  const [t, lead] = HERO[mode];
  const isR = mode === 'rename';
  return `
  ${mode === 'baby' ? `
  <section class="brand-hero">
    <h1>이르미</h1>
    <p class="kind">온라인 작명소</p>
    <hr />
    <p class="tagline">이름에 의미를, 삶에 좋은 바람을.</p>
    <p class="intro">전통 작명 원리를 바탕으로 이름의 의미와 조화를 살피고,<br />한 사람의 소중한 시작에 어울리는 이름을 제안합니다.</p>
  </section>
  <p class="form-hint">아래에 아기의 정보를 알려 주세요.</p>` : `
  <section class="hero">
    <h1 class="hero-t">${t}</h1>
    <p class="lead">${lead}</p>
  </section>`}
  <form id="form" class="card form" autocomplete="off">
    ${isR ? `
    <div class="row">
      <label>지금 이름 (한글)
        <input type="text" id="curName" maxlength="4" placeholder="예: 김민수" value="${esc(f.curName || '')}" />
      </label>
      <label>지금 이름 한자 (아는 경우)
        <input type="text" id="curHanja" maxlength="4" placeholder="예: 金敏洙" value="${esc(f.curHanja || '')}" />
      </label>
    </div>` : ''}
    <div class="row">
      <label>성씨
        <select id="surname">${surnameOptions(f.surIdx ?? 0)}</select>
      </label>
      <label>성별
        <div class="seg">
          ${[['M', isR ? '남성' : '남아'], ['F', isR ? '여성' : '여아'], ['N', '무관']].map(([v, l]) => `<input type="radio" name="gender" id="g${v}" value="${v}" ${(f.gender || 'M') === v ? 'checked' : ''}><label for="g${v}">${l}</label>`).join('')}
        </div>
      </label>
    </div>
    <div class="row">
      <label>생년월일
        <input type="date" id="date" required min="1920-01-01" max="2100-12-31" value="${f.date || ''}" />
      </label>
      <label>달력
        <div class="seg">
          <input type="radio" name="cal" id="cS" value="solar" ${f.calendar !== 'lunar' ? 'checked' : ''}><label for="cS">양력</label>
          <input type="radio" name="cal" id="cL" value="lunar" ${f.calendar === 'lunar' ? 'checked' : ''}><label for="cL">음력</label>
        </div>
        <span class="check" id="leapWrap" ${f.calendar === 'lunar' ? '' : 'hidden'}><input type="checkbox" id="leap" ${f.leap ? 'checked' : ''}> 윤달</span>
      </label>
    </div>
    <div class="row">
      <label>태어난 시간
        <input type="time" id="time" value="${f.time || ''}" ${st && !f.time ? 'disabled' : ''} />
        <span class="check"><input type="checkbox" id="noTime" ${st && !f.time ? 'checked' : ''}> 시간을 몰라요</span>
      </label>
      <label>출생지
        <select id="sido">${REGIONS.map(([sd]) => `<option ${(f.sido || '서울특별시') === sd ? 'selected' : ''}>${sd}</option>`).join('')}<option value="기타">해외 · 모름 (서울 기준)</option></select>
        <select id="sgg" aria-label="시·군·구">${sggOptions(f.sido || '서울특별시', f.sgg)}</select>
      </label>
    </div>
    <details class="more" ${f.dollim ? 'open' : ''}>
      <summary>꼭 넣고 싶은 글자(돌림자)가 있나요?</summary>
      <div class="row">
        <label>글자 (한글 한 글자)
          <input type="text" id="dollim" maxlength="1" placeholder="예: 준" value="${esc(f.dollim || '')}" />
        </label>
        <label>위치
          <div class="seg">
            <input type="radio" name="dpos" id="dF" value="first" ${f.dollimPos !== 'last' ? 'checked' : ''}><label for="dF">앞 글자</label>
            <input type="radio" name="dpos" id="dL" value="last" ${f.dollimPos === 'last' ? 'checked' : ''}><label for="dL">뒷 글자</label>
          </div>
        </label>
      </div>
    </details>
    <button type="submit" class="btn">${isR ? '새 이름 지어 받기' : '이름 지어 받기'}</button>
  </form>`;
}

function bindForm(mode) {
  const form = $('#form');
  form.querySelectorAll('input[name=cal]').forEach((r) => r.addEventListener('change', () => { $('#leapWrap').hidden = $('#cS').checked; }));
  $('#noTime').addEventListener('change', () => { $('#time').disabled = $('#noTime').checked; });
  const syncSgg = () => { $('#sgg').innerHTML = sggOptions($('#sido').value); $('#sgg').hidden = $('#sido').value === '기타'; };
  $('#sido').addEventListener('change', syncSgg);
  $('#sgg').hidden = $('#sido').value === '기타';
  if (mode === 'rename') {
    // 지금 이름의 성으로 성씨 자동 선택
    $('#curName').addEventListener('input', () => {
      const v = $('#curName').value.trim();
      const i = surnames.findIndex((s) => v.startsWith(s.h) && s.h.length >= 2);
      const j = i >= 0 ? i : surnames.findIndex((s) => v[0] === s.h);
      if (j >= 0) $('#surname').value = j;
    });
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!$('#date').value) { $('#date').focus(); return; }
    const q = new URLSearchParams({ s: $('#surname').value, g: form.querySelector('input[name=gender]:checked').value, d: $('#date').value, c: form.querySelector('input[name=cal]:checked').value });
    if ($('#leap').checked && q.get('c') === 'lunar') q.set('l', '1');
    if (!$('#noTime').checked && $('#time').value) q.set('t', $('#time').value);
    q.set('city', $('#sido').value === '기타' ? '기타' : `${$('#sido').value} ${$('#sgg').value}`);
    const dl = $('#dollim').value.trim();
    if (/^[가-힣]$/.test(dl)) { q.set('dl', dl); q.set('dp', form.querySelector('input[name=dpos]:checked').value); }
    if (mode === 'rename') {
      const cn = $('#curName').value.trim(); const ch = $('#curHanja').value.trim();
      if (/^[가-힣]{2,4}$/.test(cn)) q.set('cn', cn);
      if (ch) q.set('ch', ch);
    }
    go(`#/${mode}/result?${q}`);
    gc({ path: `${mode}-generate`, title: mode === 'baby' ? '신생아 작명' : '개명', event: true });
  });
}

// ---------- 성씨·출생지 선택지 ----------
const CHO_GROUPS = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
function surnameOptions(sel) {
  const sorted = surnames.map((s, i) => ({ ...s, i })).sort((a, b) => a.h.localeCompare(b.h, 'ko') || a.i - b.i);
  const groups = {};
  for (const s of sorted) (groups[cho(s.h)] ||= []).push(s);
  return CHO_GROUPS.filter((g) => groups[g]).map((g) => `<optgroup label="${g}">${groups[g].map((s) => `<option value="${s.i}" ${sel === s.i ? 'selected' : ''}>${s.h} (${s.c})</option>`).join('')}</optgroup>`).join('');
}
function sggOptions(sido, sel) {
  const r = REGIONS.find(([sd]) => sd === sido);
  return r ? r[1].map(([n]) => `<option ${sel === n ? 'selected' : ''}>${n}</option>`).join('') : '';
}
function regionOf(v) {
  const OLD = { 서울: '서울특별시 중구', 인천: '인천광역시 남동구', 수원: '경기도 수원시 팔달구', 춘천: '강원특별자치도 춘천시', 강릉: '강원특별자치도 강릉시', 대전: '대전광역시 중구', 청주: '충청북도 청주시 상당구', 전주: '전북특별자치도 전주시 완산구', 광주: '광주광역시 동구', 대구: '대구광역시 중구', 포항: '경상북도 포항시 북구', 울산: '울산광역시 남구', 부산: '부산광역시 중구', 창원: '경상남도 창원시 성산구', 제주: '제주특별자치도 제주시' };
  v = OLD[v] || v || '';
  for (const [sd, list] of REGIONS) {
    if (!v.startsWith(sd + ' ')) continue;
    const name = v.slice(sd.length + 1);
    const hit = list.find(([n]) => n === name);
    if (hit) return { sido: sd, sgg: name, lon: hit[1], cityLabel: `${sd} ${name}`, city: v };
  }
  return { sido: '기타', sgg: '', lon: 126.98, cityLabel: '해외·모름, 서울 기준', city: '기타' };
}

function formFromQuery(q, mode) {
  if (!q.get('d')) return null;
  const date = q.get('d');
  const [y, m, d] = date.split('-').map(Number);
  const surIdx = Math.min(Math.max(Number(q.get('s')) || 0, 0), surnames.length - 1);
  return {
    surIdx, gender: ['M', 'F', 'N'].includes(q.get('g')) ? q.get('g') : 'M', date, y, m, d,
    calendar: q.get('c') === 'lunar' ? 'lunar' : 'solar', leap: q.get('l') === '1',
    time: /^\d\d:\d\d$/.test(q.get('t') || '') ? q.get('t') : null,
    ...regionOf(q.get('city')),
    dollim: /^[가-힣]$/.test(q.get('dl') || '') ? q.get('dl') : '', dollimPos: q.get('dp') === 'last' ? 'last' : 'first',
    curName: mode === 'rename' && /^[가-힣]{2,4}$/.test(q.get('cn') || '') ? q.get('cn') : '',
    curHanja: mode === 'rename' ? (q.get('ch') || '').slice(0, 4) : '',
  };
}

function compute(f, mode) {
  try {
    const saju = computeSaju(f);
    const an = analyze(saju);
    const sur = surnames[f.surIdx];
    const exclude = f.curName ? f.curName.slice(sur.h.length) : '';
    const all = generate({ surname: sur, gender: f.gender, analysis: an, pool, dollim: f.dollim, dollimPos: f.dollimPos, limit: 40, adult: mode === 'rename', exclude });
    const st = { f, saju, an, all, used: new Set(), picks: [] };
    st.picks = pickThree(all, st.used);
    if (mode === 'rename' && f.curName) st.diag = diagnose(f, sur, an);
    return st;
  } catch (e) {
    console.error(e);
    return null;
  }
}

function pickThree(all, used) {
  // 같은 음절이 겹치지 않게 세 개를 고르고, 순위 대신 가나다순으로 보여준다
  const out = []; const seen = new Set();
  for (const n of all) {
    if (used.has(n.given)) continue;
    const [a, b] = [...n.given]; const pair = [a, b].sort().join('');
    if (seen.has('1' + a) || seen.has('2' + b) || seen.has('s' + pair)) continue;
    out.push(n); seen.add('1' + a); seen.add('2' + b); seen.add('s' + pair);
    if (out.length === 3) break;
  }
  for (const n of all) { if (out.length >= 3) break; if (!used.has(n.given) && !out.includes(n)) out.push(n); }
  return out.sort((p, q) => p.given.localeCompare(q.given, 'ko'));
}

// ---------- 개명: 지금 이름 진단 ----------
function diagnose(f, sur, an) {
  const full = f.curName;
  const surLen = full.startsWith(sur.h) ? sur.h.length : 1;
  const given = full.slice(surLen);
  const sylls = [...full];
  const sEls = sylls.map(soundEl);
  const rels = sEls.slice(1).map((e, i) => relation(sEls[i], e));
  const out = { full, given, sylls, sEls, rels, soundOk: rels.every((r) => r.t !== '상극') };
  const hj = [...(f.curHanja || '')].filter((c) => /\p{Script=Han}/u.test(c));
  if (hj.length === full.length && given.length === 2) {
    const chars = hj.map((c, i) => {
      const d = allChars[c];
      if (i < surLen) { const sc = sur.chars[i]; if (sc && sc.c === c) return { c, s: sc.s, e: sc.e, m: sc.m.split(',')[0], note: sc.note }; }
      return d ? { c, s: d[0], e: d[1], t: d[2], m: d[3], note: d[4] } : { c, unknown: true };
    });
    if (chars.every((x) => !x.unknown)) {
      const g = chars.slice(surLen);
      out.chars = chars;
      out.suri = suri(chars.slice(0, surLen).map((x) => x.s), g[0].s, g[1].s);
      out.suriOk = out.suri.every((x) => x.good);
      out.elFit = g.map((x) => (x.e === an.yong ? 'yong' : x.e === an.hee ? 'hee' : x.e === an.gi ? 'gi' : x.e ? 'neutral' : 'unknown'));
      const odd = chars.filter((x) => x.s % 2).length;
      out.yinyang = odd > 0 && odd < chars.length;
    } else out.hanjaNote = `${chars.filter((x) => x.unknown).map((x) => x.c).join(', ')} 글자는 인명용 한자 목록에서 찾지 못해 한자 진단을 건너뛰었습니다.`;
  } else if (f.curHanja) out.hanjaNote = '한자 글자 수가 이름 글자 수와 달라 한자 진단을 건너뛰었습니다.';
  return out;
}

function renderDiag(d, an) {
  const row = (ok, title, body) => `<li class="${ok === null ? 'na' : ok ? 'ok' : 'warn'}"><b>${title}</b>${body}</li>`;
  const fitTxt = { yong: '필요한 기운(용신)과 맞음', hee: '용신을 돕는 기운(희신)', gi: '피하면 좋은 기운(기신)', neutral: '중립', unknown: '판정 보류' };
  const items = [];
  if (d.chars) {
    const g = d.chars.slice(-2);
    const fitOk = d.elFit.some((x) => x === 'yong' || x === 'hee') && !d.elFit.includes('gi');
    items.push(row(fitOk, '사주와 한자의 기운', ` 사주에 필요한 기운은 ${el(an.yong, EL_KO[an.yong])}입니다. 지금 이름의 ${g.map((x, i) => `${x.c}(${el(x.e)}): ${fitTxt[d.elFit[i]]}`).join(', ')}.`));
    items.push(row(d.suriOk, '획수 운세 (81수리)', ` ${d.suri.map((x) => `${x.life} ${x.n}(${x.good ? '길' : '흉'})`).join(' · ')}`));
    items.push(row(d.yinyang, '음양의 조화', d.yinyang ? ' 획수의 홀짝이 섞여 균형을 이룹니다.' : ' 획수가 모두 홀수이거나 모두 짝수입니다.'));
  } else {
    items.push(row(null, '한자 진단', ` ${d.hanjaNote || '한자를 입력하시면 사주와 한자의 기운, 획수 운세까지 살펴볼 수 있어요.'}`));
  }
  items.push(row(d.soundOk, '부르는 소리의 흐름', ` ${d.sylls.map((s, i) => `${s}${el(d.sEls[i])}`).join(' → ')} ${d.soundOk ? '서로 부딪히지 않고 이어집니다.' : `중간에 상극(${d.rels.filter((r) => r.t === '상극').map((r) => r.txt).join(', ')})이 있습니다.`}`));
  return `
  <div class="card diag">
    <h2>지금 이름 「${esc(d.full)}」 살펴보기</h2>
    <ul class="checks">${items.join('')}</ul>
    <p class="tiny">전통 작명 규칙에 비춘 참고용 진단이며, 이름의 좋고 나쁨을 단정하는 것은 아닙니다.</p>
  </div>`;
}

// ---------- 결과 (이름 3개) ----------
const josa = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? '과' : '와'; };
const meaningOf = (c) => (c.m || '').split(',')[0].trim();
const hun = (c) => meaningOf(c).replace(/\s*\S+$/, '').trim();

function renderResults(mode) {
  const st = states[mode]; const { f, picks } = st;
  const sur = surnames[f.surIdx];
  const q = parseRoute().q.toString();
  const who = mode === 'rename' ? (f.curName ? `${esc(f.curName)}님의 새 이름` : '새 이름') : `${sur.h}씨 ${f.gender === 'M' ? '남아' : f.gender === 'F' ? '여아' : '아기'}를 위한 이름`;
  if (!picks.length) {
    app.innerHTML = `<div class="card"><p>조건에 맞는 이름을 찾지 못했습니다. ${f.dollim ? '돌림자 위치를 바꾸거나 돌림자 없이' : '성별을 "무관"으로 바꿔서'} 다시 시도해 보세요.</p><a class="btn ghost" href="#/${mode}">다시 입력하기</a></div>`;
    return;
  }
  app.innerHTML = `
    ${mode === 'rename' && st.diag ? renderDiag(st.diag, st.an) : ''}
    <div class="res-head">
      <p class="eyebrow">${who}</p>
      <h2>이렇게 지어 보았어요</h2>
      <p class="sub">세 이름 모두 같은 기준을 통과했습니다. 이름을 누르면 뜻과 지은 이유를 볼 수 있어요.</p>
    </div>
    <div class="trio">
      ${picks.map((n, i) => `
        <a class="pick" href="#/${mode}/name/${i}?${q}">
          <span class="ko">${n.hangul}</span>
          <span class="hj">${n.hanja}</span>
          <span class="mean">${n.chars.map((c) => `${hun(c)} ${c.r}`).join(' · ')}</span>
          <span class="go">뜻과 이유 보기 →</span>
        </a>`).join('')}
    </div>
    <div class="actions">
      <button class="btn ghost" id="more" type="button">다른 이름 3개 더 보기</button>
      <a class="link" href="#/${mode}">정보 다시 입력하기</a>
    </div>
    ${donateBlock()}`;
  $('#more').onclick = () => {
    st.picks.forEach((n) => st.used.add(n.given));
    let next = pickThree(st.all, st.used);
    if (!next.length) { st.used = new Set(); next = pickThree(st.all, st.used); }
    st.picks = next;
    renderResults(mode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  bindShare();
}

function donateBlock() {
  const both = DONATE.toss && DONATE.kakao;
  const links = [DONATE.toss && `<a class="pay toss" href="${DONATE.toss}" target="_blank" rel="noopener" data-pay="toss">작명비 보내기${both ? ' (토스)' : ''}</a>`, DONATE.kakao && `<a class="pay kakao" href="${DONATE.kakao}" target="_blank" rel="noopener" data-pay="kakao">작명비 보내기${both ? ' (카카오페이)' : ''}</a>`].filter(Boolean);
  return `
    <div class="card donate">
      <h3>이 이름, 마음에 드셨나요?</h3>
      <p>작명료는 정해져 있지 않아요. 지어 드린 이름을 실제로 쓰게 되셨다면, 마음 가는 만큼만 보내 주세요.</p>
      ${links.length ? `<div class="pays">${links.join('')}</div>` : ''}
      <p class="tiny">작명료는 서비스에 대한 자율 이용료이며 기부금이 아닙니다. 내지 않아도 모든 기능을 그대로 쓸 수 있어요.</p>
    </div>
    <div class="share-row">
      <button class="btn ghost shareBtn" type="button">결과 공유하기</button>
      <button class="btn ghost saveImgBtn" type="button">이미지 저장하기</button>
    </div>
    <p class="disclaimer">이르미의 이름 제안은 전통 작명 규칙에 따른 참고 자료이며, 특정한 운세나 결과를 보장하지 않습니다. 출생·개명 신고 전에는 한자를 대법원 전자가족관계등록시스템에서 다시 확인해 주세요. <a href="/name/terms/">이용 안내</a></p>`;
}
function bindShare() {
  document.querySelectorAll('.shareBtn').forEach((b) => (b.onclick = share));
  document.querySelectorAll('.saveImgBtn').forEach((b) => (b.onclick = () => saveImage(b)));
}
async function saveImage(btn) {
  const mode = parseRoute().tab === 'rename' ? 'rename' : 'baby';
  const st = states[mode]; if (!st?.picks?.length) return;
  const sur = surnames[st.f.surIdx];
  const subtitle = mode === 'rename' ? (st.f.curName ? `${st.f.curName}님을 위한 세 이름` : `${sur.h}씨를 위한 세 이름`) : `${sur.h}씨 아기를 위한 세 이름`;
  const label = btn.textContent; btn.disabled = true; btn.textContent = '이미지 만드는 중…';
  try {
    const r = await saveNameCard(st.picks, subtitle, meaningOf, `irumi-names.png`);
    btn.textContent = r === 'downloaded' ? '저장했어요' : label;
    gc({ path: 'save-image', title: '이미지 저장', event: true });
  } catch (e) { console.error(e); btn.textContent = '저장하지 못했어요'; }
  setTimeout(() => { btn.textContent = label; btn.disabled = false; }, 2500);
}
async function share() {
  const url = location.href;
  try {
    gc({ path: 'share-result', title: '결과 공유', event: true });
    if (navigator.share) await navigator.share({ title: '이르미 · 온라인 작명소', text: '사주로 지은 이름 세 가지를 확인해 보세요.', url });
    else { await navigator.clipboard.writeText(url); document.querySelectorAll('.shareBtn').forEach((b) => (b.textContent = '링크를 복사했어요')); }
  } catch { /* 취소 */ }
}

// ---------- 상세 (이름 하나) ----------
function renderDetail(mode, idx) {
  const st = states[mode]; const n = st.picks[idx];
  const q = parseRoute().q.toString();
  if (!n) { go(`#/${mode}/result?${q}`); return; }
  const { saju, an } = st;
  const sur = surnames[st.f.surIdx];
  const sylls = [...n.hangul];
  const wanted = [...new Set(n.chars.map((c) => c.e).filter((e) => e === an.yong || e === an.hee || an.missing.includes(e)))];
  const who = mode === 'rename' ? '' : '아기 ';
  app.innerHTML = `
    <a class="link backbtn" href="#/${mode}/result?${q}">← 세 이름으로 돌아가기</a>
    <div class="card hero-name">
      <span class="ko">${n.hangul}</span>
      <span class="hj">${n.hanja}</span>
      <div class="meanings">${n.chars.map((c) => `<div><b class="big">${c.c}</b><span>${meaningOf(c)}</span></div>`).join('')}</div>
      <p class="story">「${hun(n.chars[0])}」${josa(hun(n.chars[0]))} 「${hun(n.chars[1])}」의 뜻을 담았고, ${who}사주에 필요한 ${wanted.length ? wanted.map((e) => el(e, EL_KO[e])).join('·') + ' 기운을' : '기운을'} 한자로 채워 주는 이름입니다.</p>
    </div>
    <div class="card">
      <h2>왜 이 이름인가요?</h2>
      <ul class="checks">
        <li class="ok"><b>필요한 기운 보충</b>사주에 ${el(an.yong, EL_KO[an.yong])} 기운이 필요해서, ${n.chars.map((c) => `${c.c}(${el(c.e)})`).join(', ')}처럼 어울리는 기운을 가진 한자를 골랐어요.</li>
        <li class="ok"><b>획수 운세 모두 길함</b>초년·청년·중년·총운 네 가지 수리가 모두 좋은 수입니다.</li>
        <li class="${n.rels.every((r) => r.t !== '상극') ? 'ok' : 'warn'}"><b>부르는 소리의 흐름</b>${sylls.join('·')}의 소리 오행이 ${n.rels.every((r) => r.t !== '상극') ? '서로 부딪히지 않고 이어집니다.' : '한 군데 상극이 있지만 다른 조건이 좋아 골랐습니다.'}</li>
        <li class="${n.yinyang ? 'ok' : 'warn'}"><b>음양의 조화</b>획수의 홀짝이 ${n.yinyang ? '고르게 섞여 균형을 이룹니다.' : '한쪽으로 조금 치우쳐 있습니다.'}</li>
        <li class="ok"><b>출생신고·개명신고 가능</b>모든 한자가 대법원 인명용 한자입니다.</li>
      </ul>
    </div>
    <details class="card deep">
      <summary><h2>자세한 풀이 보기</h2></summary>
      ${renderSajuBlock(saju, an)}
      ${renderNameBlock(n, an, sur)}
      <p class="tiny">작명 원리와 자주 묻는 질문은 <a href="/name/guide/">작명 이야기</a> 탭에서 볼 수 있습니다.</p>
    </details>
    ${donateBlock()}`;
  bindShare();
}

function renderSajuBlock(saju, an) {
  const cols = [...saju.pillars].reverse();
  const max = Math.max(...Object.values(an.count), 1);
  return `
    <h3>사주 원국</h3>
    <table class="saju">
      <tr>${cols.map((p) => `<th>${p.label}</th>`).join('')}</tr>
      <tr>${cols.map((p) => `<td class="${p.key === 'day' ? 'me' : ''}">${el(p.stemEl, p.stem)}<small>${p.ko[0]}</small></td>`).join('')}</tr>
      <tr>${cols.map((p) => `<td>${el(p.branchEl, p.branch)}<small>${p.ko[1]}</small></td>`).join('')}</tr>
    </table>
    <ul class="notes">${saju.notes.map((x) => `<li>${x}</li>`).join('')}</ul>
    <div class="bars">
      ${ELEMENTS.map((e) => `<div class="bar"><span class="lbl">${EL_KO[e]}</span><span class="track"><span class="fill ${EL_CLASS[e]}" style="width:${(an.count[e] / max) * 100}%"></span></span><b>${an.count[e]}</b></div>`).join('')}
    </div>
    <h3>필요한 기운 (용신)</h3>
    <p>${an.strength}: ${an.why}</p>
    <table class="mini">
      <tr><th>위치</th><th>오행</th><th>관계</th><th>가중치</th></tr>
      ${an.items.map((it) => `<tr><td>${it.pos}</td><td>${el(it.el)}</td><td>${it.role} (${it.helps ? '도움' : '설기'})</td><td>${it.w}</td></tr>`).join('')}
      <tr class="sum"><td colspan="2">합계</td><td colspan="2">도움 ${an.help} / 설기 ${an.drain}</td></tr>
    </table>
    <div class="yong">
      <div><small>용신</small>${el(an.yong, EL_KO[an.yong])}</div>
      <div><small>희신</small>${el(an.hee, EL_KO[an.hee])}</div>
      <div><small>기신</small>${el(an.gi, EL_KO[an.gi])}</div>
    </div>`;
}

function renderNameBlock(n, an, sur) {
  const allC = [...sur.chars.map((c) => ({ ...c, isSur: true })), ...n.chars];
  const sylls = [...n.hangul];
  return `
    <h3>한자 구성</h3>
    <table class="chars">
      <tr><th></th>${allC.map((c) => `<th class="big">${c.c}</th>`).join('')}</tr>
      <tr><td>뜻</td>${allC.map((c) => `<td>${meaningOf(c)}</td>`).join('')}</tr>
      <tr><td>원획</td>${allC.map((c) => `<td>${c.s}${c.n || c.note ? '*' : ''}</td>`).join('')}</tr>
      <tr><td>자원오행</td>${allC.map((c) => `<td>${el(c.e)}</td>`).join('')}</tr>
    </table>
    ${allC.filter((c) => c.n || c.note).map((c) => `<p class="tiny">* ${c.c}: ${c.n || c.note}</p>`).join('')}
    <ul class="why">
      ${n.chars.map((c) => `<li>${c.c} ${el(c.e)}: ${c.e === an.yong ? '용신과 같은 오행' : c.e === an.hee ? '희신과 같은 오행' : an.missing.includes(c.e) ? '사주에 없는 오행을 보충' : '중립 오행'} (부수 기준${c.t === 'B' ? ', 작명 관례 배정' : ''})</li>`).join('')}
    </ul>
    <h3>81수리</h3>
    <table class="mini">
      ${n.suri.map((g) => `<tr><td>${g.k}</td><td>${g.life}</td><td>${g.f} = ${g.v}${g.v !== g.n ? ` → ${g.n}` : ''}</td><td class="good">길</td></tr>`).join('')}
    </table>
    <h3>발음오행</h3>
    <p class="flow">${sylls.map((s, k) => `${s}<small>(${cho(s)})</small> ${el(n.soundEls[k])}`).join(' → ')}</p>
    <ul class="why">${n.rels.map((r, k) => `<li>${sylls[k]}→${sylls[k + 1]}: <b class="${r.t === '상극' ? 'bad' : 'good'}">${r.t}</b> (${r.txt})</li>`).join('')}</ul>
    <h3>음양</h3>
    <p>획수 ${n.strokes.join(' · ')} → ${n.strokes.map((s) => (s % 2 ? '양' : '음')).join(' ')}</p>`;
}

function bindStats() {
  document.querySelectorAll('[data-stat]').forEach((b) => b.addEventListener('click', () => {
    const [y, g] = b.dataset.stat.split('-');
    app.innerHTML = renderStats(y, g); bindStats();
  }));
}

document.addEventListener('click', (e) => { const a = e.target.closest('[data-pay]'); if (a) gc({ path: 'pay-click-' + a.dataset.pay, title: '작명비 버튼 클릭', event: true }); });
route();
