import fs from 'fs';
import { computeSaju, analyze, generate } from '../src/engine.js';
const pool = JSON.parse(fs.readFileSync('src/data/pool.json'));
const surs = JSON.parse(fs.readFileSync('src/data/surnames.json'));
const t0=Date.now();
const saju = computeSaju({ calendar: 'solar', y: 2025, m: 6, d: 14, time: '14:20', city: '서울' });
console.log(saju.pillars.map(p => p.gz + p.ko).join(' '), saju.notes);
const an = analyze(saju);
console.log(an.count, an.strength, an.ratio.toFixed(2), an.why, 'yong', an.yong, 'hee', an.hee, 'gi', an.gi);
for (const g of ['M','F']) {
const r = generate({ surname: surs.find(s => s.h === '김'), gender: g, analysis: an, pool });
for (const x of r) console.log(x.score, x.hangul, x.hanja, x.chars.map(c => c.m + '/' + c.e + c.t + c.s).join(' '), x.suri.map(s => s.n).join(','), x.soundEls.join(''), x.yinyang);
}
console.log(Date.now()-t0,'ms');
const s2 = computeSaju({ calendar: 'lunar', leap:false, y: 1988, m: 7, d: 3, time: null, city: '부산' });
console.log(s2.pillars.map(p => p.gz).join(' '), s2.notes);
