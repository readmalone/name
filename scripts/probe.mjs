import fs from 'fs';
import {getRadicalStroke} from 'unicode-han-radical-stroke';
const lines=fs.readFileSync('data-src/data-gov.csv','utf8').trim().split('\n').slice(1);
const cnt={};
for(const l of lines){const [h,,,c]=l.split(","); if(!c) {console.log("bad",l); continue;}const r=getRadicalStroke(c.codePointAt(0));if(!r){continue;}cnt[r.radical]=(cnt[r.radical]||0)+1;}
console.log(Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,60).map(([k,v])=>k+':'+v).join(' '));
