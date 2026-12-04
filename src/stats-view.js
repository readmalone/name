import { STATS } from './data/stats.js';

const fmt = (n) => n.toLocaleString('ko-KR');

function syllableShare(list) {
  const cnt = {};
  for (const [name, c] of list) for (const s of name) cnt[s] = (cnt[s] || 0) + c;
  return Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 6);
}

export function renderStats(year = '2026', g = 'F') {
  const cur = STATS['y' + year];
  const prev = year === '2026' ? STATS.y2025 : null;
  const list = cur[g];
  const max = list[0][1];
  const total = g === 'M' ? cur.totalM : cur.totalF;
  const prevRank = prev ? Object.fromEntries(prev[g].map(([n], i) => [n, i + 1])) : {};
  const change = (name, i) => {
    if (!prev) return '';
    const p = prevRank[name];
    if (!p) return '<span class="chg new">새로 진입</span>';
    const d = p - (i + 1);
    return d > 0 ? `<span class="chg up">▲${d}</span>` : d < 0 ? `<span class="chg down">▼${-d}</span>` : '<span class="chg same">-</span>';
  };
  const top20share = (list.reduce((a, [, c]) => a + c, 0) / total) * 100;
  const syl = syllableShare(list);
  const sylMax = syl[0][1];

  const m25 = STATS.y2025, m26 = STATS.y2026;
  const out = (gg) => m25[gg].filter(([n]) => !m26[gg].some(([x]) => x === n)).map(([n]) => n);
  const inn = (gg) => m26[gg].filter(([n]) => !m25[gg].some(([x]) => x === n)).map(([n]) => n);

  return `
  <section class="hero">
    <h1>요즘 아기 이름</h1>
    <p class="lead">대법원에 출생신고된 이름을 바탕으로, 요즘 어떤 이름이 많이 지어지는지 정리했습니다.</p>
  </section>

  <div class="card">
    <div class="seg stat-seg">
      <button data-stat="2026-${g}" class="${year === '2026' ? 'on' : ''}">2026년</button>
      <button data-stat="2025-${g}" class="${year === '2025' ? 'on' : ''}">2025년</button>
    </div>
    <div class="seg stat-seg">
      <button data-stat="${year}-F" class="${g === 'F' ? 'on' : ''}">여아</button>
      <button data-stat="${year}-M" class="${g === 'M' ? 'on' : ''}">남아</button>
    </div>
    <h2>${cur.label} ${g === 'F' ? '여아' : '남아'} 이름 순위</h2>
    <p class="sub">출생신고 ${fmt(total)}명 중 상위 20개 이름이 ${top20share.toFixed(1)}%를 차지했어요.${prev ? ' 옆의 표시는 2025년 대비 순위 변화입니다.' : ''}</p>
    <ol class="rank-list">
      ${list.map(([name, c], i) => `
        <li>
          <span class="r">${i + 1}</span>
          <span class="n">${name}</span>
          <span class="track"><span class="fill ${g === 'F' ? 'water' : 'wood'}" style="width:${(c / max) * 100}%"></span></span>
          <span class="c">${fmt(c)}명</span>
          ${change(name, i)}
        </li>`).join('')}
    </ol>
  </div>

  <div class="card">
    <h2>이름 트렌드</h2>
    <h3>자주 쓰인 글자 (상위 20개 이름 기준)</h3>
    <div class="bars">
      ${syl.map(([s, c]) => `<div class="bar"><span class="lbl big-s">${s}</span><span class="track"><span class="fill earth" style="width:${(c / sylMax) * 100}%"></span></span><b class="wide">${fmt(c)}명</b></div>`).join('')}
    </div>
    <ul class="trend">
      <li><b>남아 1위 「도윤」은 2025년과 2026년 모두 1위</b>입니다. 여아 1위는 2025년 「서아」에서 2026년 「서윤」으로 바뀌었어요.</li>
      <li><b>여아 이름은 서·하·아·윤·지</b> 다섯 글자의 조합이 상위권 대부분을 차지합니다. 서윤, 서아, 하윤, 하린, 아윤, 지안처럼요.</li>
      <li><b>받침 없이 부드럽게 끝나는 이름</b>이 강세입니다. 이서, 시아, 도아, 유하처럼 모음으로 끝나는 이름이 여아 상위권에 많아요.</li>
      <li><b>2026년 새로 20위 안에 든 이름</b>: 남아 ${inn('M').join(', ')} · 여아 ${inn('F').join(', ')}. <b>밀려난 이름</b>: 남아 ${out('M').join(', ')} · 여아 ${out('F').join(', ')}.</li>
    </ul>
    <p class="tiny">출처: ${STATS.source}. 2025년은 1년 전체, 2026년은 1월 1일부터 11월 4일까지의 잠정 집계입니다. 신고일 기준이라 실제 출생 연도와 조금 다를 수 있습니다.</p>
  </div>

  <div class="card soft">
    <p>인기 있는 이름은 부르기 쉽고 세련되었다는 뜻이기도 하지만, 같은 반에 같은 이름이 여럿일 수 있다는 뜻이기도 합니다. 인기와 개성 사이에서 균형을 찾는 것도 좋은 이름을 짓는 방법이에요.</p>
  </div>`;
}
