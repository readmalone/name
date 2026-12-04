// 인명용 한자 데이터 생성: 대법원 인명용 한자(독음) + 네이버 훈음/순위 + Unihan 부수·획수
import fs from 'fs';
import { getRadicalStroke } from 'unicode-han-radical-stroke';

function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(f); f = ''; }
    else if (ch === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (ch !== '\r') f += ch;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
const gov = parseCSV(fs.readFileSync('data-src/data-gov.csv', 'utf8')).slice(1);
// 훈음과 대중성 순위: libhangul 한자 사전(BSD). 같은 음 안에서 사전에 실린 순서(자주 쓰는 글자가 앞)를 순위로 씀
const libRows = [];
for (const l of fs.readFileSync('data-src/hanja.txt', 'utf8').split('\n')) {
  const p = l.split(':');
  if (p.length >= 3 && [...p[0]].length === 1 && [...p[1]].length === 1 && p[2] && !p[2].includes('同字')) libRows.push([p[0], '', '', p[1], p[2]]);
}
const nav = libRows;

// 네이버 인명한자 목록에서 독음별 등장 순서 = 대중성 근사치
const navRank = new Map(); const navMean = new Map(); const perReading = {};
// 훈음의 마지막 음이 해당 독음과 맞는지 (예: '신령 령(영)' 은 '영'에 맞음)
const fits = (m, h) => m.split(/[\/,]/).some(x => { const w = x.trim().split(/\s+/); const t = w.pop() || ''; return t === h || t.endsWith('(' + h + ')') || (w.length === 0 && t.length > 0); });
const pickMean = (m, h) => { const parts = m.split(/[\/,]/).map(x => x.trim()).filter(x => fits(x, h)).map(x => x.split(/\s+/).length === 1 ? x + ' ' + h : x); return parts.slice(0, 2).join(', '); };
for (const [h, , , c, m] of nav) {
  if (!c) continue;
  perReading[h] = (perReading[h] || 0) + 1;
  const k = h + c;
  if (!navRank.has(k)) navRank.set(k, perReading[h]);
  if (m && fits(m, h) && !navMean.has(k)) navMean.set(k, pickMean(m, h));
  if (m && !navMean.has(c)) navMean.set(c, m);
}
const libMean = new Map();
for (const l of fs.readFileSync('data-src/hanja.txt', 'utf8').split('\n')) {
  const p = l.split(':');
  if (p.length >= 3 && [...p[0]].length === 1 && [...p[1]].length === 1) {
    const k = p[0] + p[1];
    if (!libMean.has(k) && fits(p[2], p[0])) libMean.set(k, pickMean(p[2], p[0]));
    if (!libMean.has(p[1])) libMean.set(p[1], p[2]);
  }
}

// 원획법: 변형 부수를 본래 부수 획수로 계산
const FULL_RADICAL = { 85: 4, 64: 4, 61: 4, 94: 4, 113: 5, 145: 6, 96: 5, 140: 6, 130: 6, 170: 8, 163: 7, 162: 7, 122: 6, 125: 6 };
const RADICAL_FORM = { 85: '氵→水', 64: '扌→手', 61: '忄→心', 94: '犭→犬', 113: '礻→示', 145: '衤→衣', 96: '王→玉', 140: '艹→艸', 130: '月→肉', 170: '阝→阜', 163: '阝→邑', 162: '辶→辵', 122: '罒→网', 125: '耂→老' };
const NUM = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10, '百': 100, '千': 3, '萬': 15 };
export function wonhoek(c) {
  if (NUM[c] && NUM[c] <= 10) return { s: NUM[c], note: '수(數) 글자는 뜻의 숫자로 계산' };
  const r = getRadicalStroke(c.codePointAt(0)); if (!r) return null;
  if (FULL_RADICAL[r.radical] != null) {
    const s = r.residualStrokes + FULL_RADICAL[r.radical];
    return { s, rad: r.radical, note: s !== r.totalStrokes ? `원획 보정 ${RADICAL_FORM[r.radical]} (필획 ${r.totalStrokes} → ${s})` : '' };
  }
  return { s: r.totalStrokes, rad: r.radical, note: '' };
}

// 자원오행: 부수 기준. A=부수 자체가 오행 물질/직결, B=작명 관례상 배정(학파마다 다를 수 있음)
const RAD_EL = {
  A: { 木: [75, 140, 118, 115, 119, 200, 97, 91], 火: [86, 72, 155], 土: [32, 46, 102, 170, 166, 201, 98], 金: [167, 96, 112, 18, 62, 69, 154], 水: [85, 173, 15, 195, 47] },
  B: { 木: [64, 120, 145, 40, 113, 37, 50, 53, 169, 109], 火: [9, 61, 181, 187, 196, 124, 159, 128, 60], 土: [38, 162, 163, 157, 94, 19, 93, 123], 金: [149, 66, 177, 106, 164], 水: [30, 130, 142, 39, 116, 184, 31, 74] },
};
const radEl = {};
for (const t of ['A', 'B']) for (const [e, list] of Object.entries(RAD_EL[t])) for (const r of list) radEl[r] = { e, t };

const MAX_RANK = 22;
const BAD = ['얼','더울','번민','굽을','놀라게','아찔','현혹','납','매달','술그릇','걸터앉','뒷걸음','대궁','어수선','누를','휑뎅그렁','목투구','사지','기름','참마','갈','입 벌릴','짝지울','역말','질 그도','바를','미끄러질','돋을','손가락','불사를','연기','종이','소','거만','더러울','그르칠','넘어질','까마귀','칼','찌꺼기','겨우','볼기','이끼','둔마','벗을','떨어질','도깨비','짓밟','아낄','뺄','떨릴','나약','푸닥거리','괴로워','억지로','숨을','빠질','병기','다만','소라','송어','자라','술통','벌거숭이','넘칠','엎드릴','부끄러울','두려울','겁낼','놀랄','어둘','어두울','흐릴','미혹','교만','사치','탐할','간사','아첨','배반','어길','거스를','막을','가둘','묶을','찌를','벨','부술','태울','젖을','잠길','가라앉을','시들','마를','굶주릴','추울','차가울','탄식','한숨','비웃을','꾸밀','헤맬','쫓을','내쫓을','물리칠','도망','달아날','숨길','다할','마칠','쉴','잠잘','졸','취할','죽','병','슬플','슬퍼','근심','걱정','악할','망할','울','귀신','시체','주검','피','독','도둑','훔칠','미칠','어리석','가난','천할','쥐','뱀','벌레','원망','욕','패할','깨뜨릴','버릴','홀아비','과부','외로울','고아','거짓','속일','음란','흉할','재앙','형벌','감옥','벙어리','절름발이','소경','돼지','개','첩','원수','범할','허물','어지러울','답답할','불쌍히','괴로울','아플','상할','다칠','싸울','오랑캐','무덤','장사지낼','상복','곡할','울','미워할','게으를','늦을','더딜','그칠','끊을','잃을','없을','빌','적을','작을','늙을','쇠할','꾸짖을','어조사','성씨','성','땅 이름','산 이름','강 이름','물 이름','나라 이름','고을 이름','풀 이름','나무 이름','새 이름','벼슬 이름','종족 이름','짐승','오줌','똥','방귀','토할','부스럼','종기','기생충','기장','쭈그릴','꿈틀거릴','두꺼비','새우','모퉁이','호미','사위','무소','갈까마귀','거위','나방','어금니','주릴','아이'];
const bad = (m) => m.split(/[,/]/).some(part => { const w = part.trim().replace(/\s*\S+$/, '').trim(); return BAD.some(b => w === b || w.startsWith(b + ' ') || (b.length >= 2 && w.includes(b))); });

const isCommonCJK = (c) => { const cp = c.codePointAt(0); return cp >= 0x4e00 && cp <= 0x9fff; };
const pool = []; const seen = new Set(); const strokes = {};
for (const [hs, , , c] of gov) {
  if (!c || !isCommonCJK(c)) continue;
  const w = wonhoek(c); if (!w) continue;
  strokes[c] = w.s;
  for (const h of hs.split(',')) {
    const k = h + c; if (seen.has(k)) continue; seen.add(k);
    const rank = navRank.get(k); const m = navMean.get(k) || libMean.get(k);
    if (!rank || rank > MAX_RANK || !m) continue;
    const primary = navMean.get(c) || libMean.get(c) || '';
    if (!fits(primary, h)) continue; // 대표음이 다른 글자(예: 實=실)는 혼동을 피하려 제외
    if (bad(m)) continue;
    const re = radEl[w.rad]; if (!re) continue;
    // 두음 표기 "련(연)" 은 대표 훈음에서 본음 처리
    pool.push({ c, r: h, m, s: w.s, n: w.note, e: re.e, t: re.t, k: rank });
  }
}
fs.mkdirSync('src/data', { recursive: true });
fs.writeFileSync('src/data/pool.json', JSON.stringify(pool));
fs.writeFileSync('src/data/strokes.json', JSON.stringify(strokes));
const byEl = {}; for (const p of pool) byEl[p.e] = (byEl[p.e] || 0) + 1;
console.log('pool', pool.length, byEl, 'strokes', Object.keys(strokes).length);
for (const c of '民俊賢浩宇準瑞智秀允娟妍玹昀河江李金朴崔鄭') console.log(c, JSON.stringify(wonhoek(c)), JSON.stringify(pool.filter(p => p.c === c).map(p => p.r + p.e + p.t)));

// 성씨 (대표 한자)
const SURNAMES = '김金 이李 박朴 최崔 정鄭 강姜 조趙 윤尹 장張 임林 한韓 오吳 서徐 신申 권權 황黃 안安 송宋 류柳 유劉 유兪 전全 홍洪 고高 문文 양梁 손孫 배裵 백白 허許 남南 심沈 노盧 하河 곽郭 성成 차車 주朱 우禹 구具 민閔 나羅 진陳 지池 엄嚴 채蔡 원元 천千 방方 공孔 현玄 함咸 변卞 염廉 여呂 추秋 도都 소蘇 석石 선宣 설薛 마馬 길吉 연延 위魏 표表 명明 기奇 반潘 왕王 금琴 옥玉 육陸 인印 맹孟 제諸 모牟 탁卓 국鞠 어魚 은殷 편片 용龍 예芮 경慶 봉奉 사史 부夫 정丁 진秦 장蔣 조曺 김金 황보皇甫 남궁南宮 제갈諸葛 선우鮮于 독고獨孤 사공司空 서문西門'.split(' ');
const sur = []; const sseen = new Set();
for (const t of SURNAMES) {
  const m = t.match(/^([가-힣]+)(.+)$/); const [, h, c] = m; if (sseen.has(h + c)) continue; sseen.add(h + c);
  const chars = [...c].map(ch => ({ c: ch, ...wonhoek(ch), e: (radEl[getRadicalStroke(ch.codePointAt(0)).radical] || {}).e || null, m: navMean.get(ch) || libMean.get(ch) || '' }));
  sur.push({ h, c, chars });
}
fs.writeFileSync('src/data/surnames.json', JSON.stringify(sur));
console.log('surnames', sur.length, sur.slice(0, 3).map(s => JSON.stringify(s)).join('\n'));

// 개명 진단용: 인명용 한자 전체의 원획·자원오행·훈음
const all = {};
for (const [hs, , , c] of gov) {
  if (!c || all[c]) continue;
  const w = wonhoek(c); if (!w) continue;
  const re = radEl[w.rad] || {};
  const h = hs.split(',')[0];
  all[c] = [w.s, re.e || '', re.t || '', (navMean.get(h + c) || libMean.get(h + c) || navMean.get(c) || libMean.get(c) || '').split(/[,/]/)[0].trim(), w.note || ''];
}
fs.writeFileSync('src/data/allchars.json', JSON.stringify(all));
console.log('allchars', Object.keys(all).length);
