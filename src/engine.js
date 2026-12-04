// 사주 기반 작명 엔진. 모든 판단은 규칙 기반이며, 각 단계의 근거를 함께 반환한다.
import { Solar, Lunar } from 'lunar-javascript';

export const ELEMENTS = ['木', '火', '土', '金', '水'];
export const EL_KO = { 木: '목(木)', 火: '화(火)', 土: '토(土)', 金: '금(金)', 水: '수(水)' };
const GEN = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' }; // 상생: A가 B를 생함
const CTRL = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' }; // 상극: A가 B를 극함
const genBy = (e) => ELEMENTS.find((x) => GEN[x] === e);
const ctrlBy = (e) => ELEMENTS.find((x) => CTRL[x] === e);

const STEM_EL = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const BRANCH_EL = { 寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 亥: '水', 子: '水' };
const STEM_KO = { 甲: '갑', 乙: '을', 丙: '병', 丁: '정', 戊: '무', 己: '기', 庚: '경', 辛: '신', 壬: '임', 癸: '계' };
const BRANCH_KO = { 子: '자', 丑: '축', 寅: '인', 卯: '묘', 辰: '진', 巳: '사', 午: '오', 未: '미', 申: '신', 酉: '유', 戌: '술', 亥: '해' };
export const GZ_KO = (gz) => (STEM_KO[gz[0]] || '') + (BRANCH_KO[gz[1]] || '');

export const CITIES = {
  서울: 126.98, 인천: 126.71, 수원: 127.03, 춘천: 127.73, 강릉: 128.9, 대전: 127.38, 청주: 127.49,
  전주: 127.15, 광주: 126.85, 대구: 128.6, 포항: 129.37, 울산: 129.31, 부산: 129.08, 창원: 128.68, 제주: 126.53,
};

// 한국 표준시 이력: 1954-03-21 ~ 1961-08-09 는 UTC+8:30, 1987·1988 서머타임 +1h
function koreaUtcOffset(y, m, d, h) {
  const t = Date.UTC(y, m - 1, d, h);
  let off = 9;
  if (t >= Date.UTC(1954, 2, 21) && t < Date.UTC(1961, 7, 10)) off = 8.5;
  if (t >= Date.UTC(1987, 4, 10, 2) && t < Date.UTC(1987, 9, 11, 3)) off += 1;
  if (t >= Date.UTC(1988, 4, 8, 2) && t < Date.UTC(1988, 9, 9, 3)) off += 1;
  return off;
}

function shift(y, m, d, h, mi, minutes) {
  const dt = new Date(Date.UTC(y, m - 1, d, h, mi) + minutes * 60000);
  return [dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate(), dt.getUTCHours(), dt.getUTCMinutes()];
}

/**
 * 사주팔자 계산.
 * input: { calendar:'solar'|'lunar', leap:boolean, y,m,d, time:'HH:MM'|null, city }
 */
export function computeSaju(input) {
  let { y, m, d } = input;
  const notes = [];
  if (input.calendar === 'lunar') {
    const lunar = Lunar.fromYmd(y, input.leap ? -m : m, d);
    const s = lunar.getSolar();
    notes.push(`음력 ${y}년 ${input.leap ? '윤' : ''}${m}월 ${d}일 → 양력 ${s.getYear()}년 ${s.getMonth()}월 ${s.getDay()}일`);
    y = s.getYear(); m = s.getMonth(); d = s.getDay();
  }
  const hasTime = !!input.time;
  const [hh, mm] = hasTime ? input.time.split(':').map(Number) : [12, 0];
  const off = koreaUtcOffset(y, m, d, hh);
  if (off !== 9) notes.push(`출생 당시 한국 시간대가 UTC+${off} 였던 기간이라 이를 반영했습니다.`);
  const lon = input.lon ?? CITIES[input.city] ?? CITIES['서울'];

  // 년·월주: 절기(입춘, 경칩 등)의 절대 시각과 비교. 라이브러리는 중국 표준시(UTC+8) 기준이므로 변환.
  const bj = shift(y, m, d, hh, mm, (8 - off) * 60);
  const ecYM = Solar.fromYmdHms(bj[0], bj[1], bj[2], bj[3], bj[4], 0).getLunar().getEightChar();
  // 일·시주: 출생지 경도 기준 지방평균태양시
  const lmtMin = Math.round((lon / 15 - off) * 60);
  const lmt = shift(y, m, d, hh, mm, lmtMin);
  const ecDT = Solar.fromYmdHms(lmt[0], lmt[1], lmt[2], lmt[3], lmt[4], 0).getLunar().getEightChar();
  ecDT.setSect(1); // 23시(자시)부터 다음 날로 봄
  if (hasTime) notes.push(`출생지(${input.cityLabel ?? input.city}, 동경 ${lon}°) 태양시 보정 ${lmtMin}분 → ${String(lmt[3]).padStart(2, '0')}:${String(lmt[4]).padStart(2, '0')} 기준으로 시주를 정했습니다.`);
  else notes.push('태어난 시간을 몰라 시주를 제외한 여섯 글자로 판단했습니다.');

  const pillars = [
    { key: 'year', label: '년주', gz: ecYM.getYear() },
    { key: 'month', label: '월주', gz: ecYM.getMonth() },
    { key: 'day', label: '일주', gz: ecDT.getDay() },
  ];
  if (hasTime) pillars.push({ key: 'time', label: '시주', gz: ecDT.getTime() });
  for (const p of pillars) { p.stem = p.gz[0]; p.branch = p.gz[1]; p.stemEl = STEM_EL[p.stem]; p.branchEl = BRANCH_EL[p.branch]; p.ko = GZ_KO(p.gz); }
  return { pillars, hasTime, notes, solar: { y, m, d } };
}

/** 오행 분포 + 일간 강약 + 용신 (억부법 간이 모델) */
export function analyze(saju) {
  const count = Object.fromEntries(ELEMENTS.map((e) => [e, 0]));
  for (const p of saju.pillars) { count[p.stemEl]++; count[p.branchEl]++; }
  const day = saju.pillars.find((p) => p.key === 'day');
  const me = day.stemEl;
  const role = (e) => (e === me ? '비겁' : GEN[e] === me ? '인성' : GEN[me] === e ? '식상' : CTRL[me] === e ? '재성' : '관성');

  // 위치별 가중치: 월지(계절) 3, 일지 1.5, 나머지 1. 일간 자신은 제외.
  const items = [];
  for (const p of saju.pillars) {
    if (p.key !== 'day') items.push({ pos: `${p.label} 천간 ${p.stem}`, el: p.stemEl, w: 1 });
    items.push({ pos: `${p.label} 지지 ${p.branch}`, el: p.branchEl, w: p.key === 'month' ? 3 : p.key === 'day' ? 1.5 : 1 });
  }
  let help = 0, drain = 0;
  for (const it of items) { it.role = role(it.el); it.helps = it.role === '비겁' || it.role === '인성'; if (it.helps) help += it.w; else drain += it.w; }
  const total = help + drain;
  const ratio = help / total;
  let strength, yong, why;
  const inseong = genBy(me), sik = GEN[me], jae = CTRL[me], gwan = ctrlBy(me);
  if (ratio < 0.45) {
    strength = '신약(身弱)';
    yong = inseong;
    why = `일간 ${EL_KO[me]}을 돕는 힘(비겁·인성)이 ${help}/${total}로 약합니다. 일간을 생(生)해 주는 인성 ${EL_KO[inseong]}을 용신으로 삼습니다.`;
  } else if (ratio > 0.55) {
    strength = '신강(身强)';
    const cands = [sik, jae, gwan].map((e, i) => ({ e, c: count[e], i })).sort((a, b) => a.c - b.c || a.i - b.i);
    yong = cands[0].e;
    why = `일간 ${EL_KO[me]}을 돕는 힘이 ${help}/${total}로 강합니다. 힘을 빼 주는 식상·재성·관성(${EL_KO[sik]}, ${EL_KO[jae]}, ${EL_KO[gwan]}) 중 원국에 가장 적은 ${EL_KO[yong]}을 용신으로 삼습니다.`;
  } else {
    strength = '중화(中和)';
    const cands = ELEMENTS.map((e, i) => ({ e, c: count[e], i })).sort((a, b) => a.c - b.c || a.i - b.i);
    yong = cands[0].e;
    why = `돕는 힘과 빼는 힘이 ${help}:${drain}로 비슷한 중화 사주입니다. 균형을 위해 원국에 가장 적은 ${EL_KO[yong]}을 보완 오행으로 삼습니다.`;
  }
  const hee = genBy(yong); // 용신을 생하는 희신
  const gi = ctrlBy(yong); // 용신을 극하는 기신
  const missing = ELEMENTS.filter((e) => count[e] === 0);
  return { count, me, items, help, drain, total, ratio, strength, yong, hee, gi, why, missing };
}

// ---------- 성명학 규칙 ----------
// 81수리 길흉 (통용되는 길수 목록 기준)
const GOOD81 = new Set([1, 3, 5, 6, 7, 8, 11, 13, 15, 16, 17, 18, 21, 23, 24, 25, 29, 31, 32, 33, 35, 37, 38, 39, 41, 45, 47, 48, 52, 57, 61, 63, 65, 67, 68, 81]);
export const norm81 = (n) => { while (n > 81) n -= 80; return n; };
export const isGood81 = (n) => GOOD81.has(norm81(n));

export function suri(surStrokes, s1, s2) {
  const S = surStrokes.reduce((a, b) => a + b, 0);
  const g = [
    { k: '원격(元格)', life: '초년운', v: s1 + s2, f: `이름 ${s1}+${s2}` },
    { k: '형격(亨格)', life: '청년운', v: S + s1, f: `성 ${S}+이름 첫자 ${s1}` },
    { k: '이격(利格)', life: '중년운', v: S + s2, f: `성 ${S}+이름 끝자 ${s2}` },
    { k: '정격(貞格)', life: '총운', v: S + s1 + s2, f: `전체 ${S}+${s1}+${s2}` },
  ];
  for (const x of g) { x.n = norm81(x.v); x.good = GOOD81.has(x.n); }
  return g;
}

// 발음오행: 초성 기준 (현대 작명에서 흔히 쓰는 운해본 분류)
const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const CHO_EL = { ㄱ: '木', ㄲ: '木', ㅋ: '木', ㄴ: '火', ㄷ: '火', ㄸ: '火', ㄹ: '火', ㅌ: '火', ㅇ: '土', ㅎ: '土', ㅅ: '金', ㅆ: '金', ㅈ: '金', ㅉ: '金', ㅊ: '金', ㅁ: '水', ㅂ: '水', ㅃ: '水', ㅍ: '水' };
export const cho = (syl) => CHO[Math.floor((syl.charCodeAt(0) - 0xac00) / 588)];
export const soundEl = (syl) => CHO_EL[cho(syl)];
export function relation(a, b) {
  if (a === b) return { t: '비화', score: 1, txt: '같은 오행' };
  if (GEN[a] === b) return { t: '상생', score: 2, txt: `${EL_KO[a]}이 ${EL_KO[b]}을 생함` };
  if (GEN[b] === a) return { t: '상생', score: 2, txt: `${EL_KO[b]}이 ${EL_KO[a]}을 생함` };
  return { t: '상극', score: -2, txt: CTRL[a] === b ? `${EL_KO[a]}이 ${EL_KO[b]}을 극함` : `${EL_KO[b]}이 ${EL_KO[a]}을 극함` };
}

// ---------- 이름 생성 ----------
export const NAMES = {
  M: '서준 하준 도윤 시우 은우 지호 이준 선우 유준 서진 연우 수호 우진 지우 준우 주원 도현 건우 현우 예준 시윤 준서 지환 승우 민준 지훈 유찬 은찬 윤우 이현 태오 지안 준혁 시후 정우 하진 재윤 민재 승민 현준 서우 지후 태윤 은호 시원 도하 승현 윤호 민성 성민 동현 재원 우현 지성 태민 현수 준호 정민 재민 우빈 태현 서율 도진 민호 준영 성현 진우 원준 지원 재현 한결 은성 세준 태준 건희 시현 민우 지한 윤재 준희 승준 하율 시온 재하 다온 율 찬영 규민 현서 도원 지율 승윤 경민 동하 주안 시헌 은재 도영 준수 민혁 성준',
  F: '서아 하윤 지안 서윤 하은 아윤 지유 이서 수아 서연 하린 시아 아린 채원 지우 윤서 유나 나은 다은 서하 하율 예린 서현 소율 지원 연우 이나 수빈 예은 시은 민서 지민 유진 소윤 은서 가은 채은 다인 예나 하연 지아 서은 나윤 윤아 소은 수연 혜원 은채 아인 예서 유주 서영 하나 다연 주아 세아 연서 채윤 지윤 은지 수민 가윤 서희 혜린 정윤 서린 윤지 다윤 나연 소연 예원 지수 하영 수진 주연 채아 유하 시연 지은 민지 예지 하람 은솔 다현 연주 희원 수현 세은 가연 지현 서정 유빈 아영 채린 현아',
};

export const ADULT = {
  M: '정훈 성훈 상민 재훈 준기 현석 동욱 진호 태훈 영준 상현 민석 정현 승훈 재영 경훈 성우 지원 현성 우성',
  F: '수경 지혜 은영 혜진 민정 소영 지현 유진 서영 다혜 은정 수정 지영 미소 혜수 선영 은주 소희 정은 나래',
};

const BAD_SOUND = new Set(['시발', '병신', '개새', '미친']);

export function generate({ surname, gender, analysis, pool, dollim, dollimPos, limit = 10, adult = false, exclude = '' }) {
  const surChars = surname.chars;
  const surStrokes = surChars.map((c) => c.s);
  const surSyl = surname.h[surname.h.length - 1];
  const byReading = {};
  for (const p of pool) (byReading[p.r] ||= []).push(p);

  const src = (g) => NAMES[g] + (adult ? ' ' + ADULT[g] : '');
  let names = [...new Set((gender === 'N' ? src('M') + ' ' + src('F') : src(gender)).split(' '))].filter((n) => n.length === 2 && n !== exclude);
  if (dollim) {
    const syls = new Set(names.flatMap((n) => [...n]));
    names = [...syls].filter((s) => s !== dollim).map((s) => (dollimPos === 'first' ? dollim + s : s + dollim));
  }

  const { yong, hee, gi, missing } = analysis;
  const elScore = (p) => {
    let v = p.e === yong ? 15 : p.e === hee ? 10 : p.e === gi ? -10 : missing.includes(p.e) ? 6 : 2;
    if (v > 0 && p.t === 'B') v = Math.round(v * 0.7);
    return v;
  };

  const results = [];
  for (const name of names) {
    const [a, b] = [...name];
    if (BAD_SOUND.has(surname.h + name)) continue;
    const ca = byReading[a], cb = byReading[b];
    if (!ca || !cb) continue;

    // 발음오행 (한글 소리만으로 결정되므로 한자 조합과 무관)
    const sEls = [soundEl(surSyl), soundEl(a), soundEl(b)];
    const rel1 = relation(sEls[0], sEls[1]), rel2 = relation(sEls[1], sEls[2]);
    const soundPts = Math.max(0, (rel1.score + rel2.score + 4) * 2.5); // 0~20

    let best = null;
    for (const x of ca) for (const y of cb) {
      if (x.c === y.c) continue;
      const g = suri(surStrokes, x.s, y.s);
      if (!g.every((q) => q.good)) continue; // 4격 모두 길수인 조합만 채택
      const e1 = elScore(x), e2 = elScore(y);
      const strokes = [...surStrokes, x.s, y.s];
      const odd = strokes.filter((s) => s % 2).length;
      const yinyang = odd > 0 && odd < strokes.length;
      const pop = Math.max(0, 10 - Math.floor((x.k + y.k) / 4)); // 자주 쓰는 한자일수록 가점
      const total = 30 + (e1 + e2) + soundPts + (yinyang ? 10 : 0) + pop;
      if (!best || total > best.total) best = { x, y, g, e1, e2, yinyang, odd, strokes, pop, total };
    }
    if (!best) continue;
    results.push({
      hangul: surname.h + name, given: name, hanja: surname.c + best.x.c + best.y.c,
      chars: [best.x, best.y], suri: best.g, soundEls: sEls, rels: [rel1, rel2], soundPts,
      elPts: [best.e1, best.e2], yinyang: best.yinyang, strokes: best.strokes, pop: best.pop,
      score: Math.round(best.total),
    });
  }
  results.sort((p, q) => q.score - p.score);
  // 점수 상한(30+30+20+10+10=100) 기준으로 정규화
  return results.slice(0, limit).map((r) => ({ ...r, score: Math.min(100, r.score) }));
}

export { GEN, CTRL, STEM_EL, BRANCH_EL, STEM_KO, BRANCH_KO };
