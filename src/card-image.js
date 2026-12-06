// 이름 세 개를 한지 느낌의 세로 카드 이미지(1080x1440)로 그린다.
const W = 1080, H = 1440;
const PAPER = '#f3ece0', INK = '#2b2520', MUTE = '#7d7166', RED = '#9b2f22', LINE = '#c9b9a0';
const SERIF = '"Noto Serif KR", "Nanum Myeongjo", serif';

async function ensureFonts() {
  if (!document.querySelector('link[data-card-font]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.dataset.cardFont = '1';
    l.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;600;700;900&display=swap';
    document.head.appendChild(l);
    await new Promise((r) => { l.onload = r; l.onerror = r; setTimeout(r, 2500); });
  }
  try {
    await Promise.race([
      Promise.all(['400', '600', '700', '900'].map((w) => document.fonts.load(`${w} 40px "Noto Serif KR"`, '이르미名金珉'))),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
  } catch { /* 글꼴을 못 불러오면 기본 명조체로 그림 */ }
}

function paper(ctx) {
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
  // 한지 결: 옅은 섬유 무늬
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  ctx.globalAlpha = 0.05; ctx.strokeStyle = '#8a7457'; ctx.lineWidth = 1;
  for (let i = 0; i < 260; i++) {
    const x = rnd() * W, y = rnd() * H, len = 20 + rnd() * 60, a = rnd() * Math.PI;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * len / 2 + rnd() * 8, y + Math.sin(a) * len / 2 + rnd() * 8, x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // 이중 테두리
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.lineWidth = 1; ctx.strokeRect(62, 62, W - 124, H - 124);
  // 모서리 장식
  ctx.strokeStyle = RED; ctx.lineWidth = 2;
  for (const [x, y, dx, dy] of [[62, 62, 1, 1], [W - 62, 62, -1, 1], [62, H - 62, 1, -1], [W - 62, H - 62, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x + dx * 10, y + dy * 46); ctx.lineTo(x + dx * 10, y + dy * 10); ctx.lineTo(x + dx * 46, y + dy * 10); ctx.stroke();
  }
}

function seal(ctx, x, y, s, text) {
  ctx.save();
  ctx.fillStyle = RED; ctx.globalAlpha = 0.92;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, s, s, 6) : ctx.rect(x, y, s, s); ctx.fill();
  ctx.globalAlpha = 1; ctx.strokeStyle = PAPER; ctx.lineWidth = 2; ctx.strokeRect(x + 6, y + 6, s - 12, s - 12);
  ctx.fillStyle = PAPER; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(s * 0.58)}px ${SERIF}`; ctx.fillText(text, x + s / 2, y + s / 2 + 2);
  ctx.restore();
}

function spaced(ctx, text, x, y, gap) {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let cx = x - total / 2;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => { ctx.fillText(c, cx, y); cx += widths[i] + gap; });
}

/** names: [{hangul, hanja, chars:[{c, r, m}]}], subtitle: 예) '김씨 아기를 위한 세 이름' */
export async function drawNameCard(names, subtitle, meaningOf) {
  await ensureFonts();
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  paper(ctx);
  ctx.textBaseline = 'alphabetic'; ctx.fillStyle = INK;

  // 머리
  ctx.fillStyle = MUTE; ctx.font = `400 26px ${SERIF}`; spaced(ctx, '이름에 의미를, 삶에 좋은 바람을', W / 2, 150, 4);
  ctx.fillStyle = INK; ctx.font = `700 44px ${SERIF}`; spaced(ctx, subtitle, W / 2, 222, 6);
  ctx.strokeStyle = RED; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W / 2 - 40, 262); ctx.lineTo(W / 2 + 40, 262); ctx.stroke();

  // 이름 세 칸
  const top = 310, rowH = 300;
  names.slice(0, 3).forEach((n, i) => {
    const y = top + i * rowH;
    if (i > 0) { ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.setLineDash([2, 8]); ctx.beginPath(); ctx.moveTo(170, y); ctx.lineTo(W - 170, y); ctx.stroke(); ctx.setLineDash([]); }
    ctx.fillStyle = RED; ctx.font = `600 22px ${SERIF}`; spaced(ctx, ['一', '二', '三'][i], W / 2, y + 46, 0);
    ctx.fillStyle = INK; ctx.font = `700 88px ${SERIF}`; spaced(ctx, n.hangul, W / 2, y + 150, 34);
    ctx.fillStyle = MUTE; ctx.font = `600 46px ${SERIF}`; spaced(ctx, n.hanja, W / 2, y + 214, 30);
    ctx.fillStyle = INK; ctx.font = `400 28px ${SERIF}`;
    spaced(ctx, n.chars.map((c) => meaningOf(c)).join('   ·   '), W / 2, y + 266, 1);
  });

  // 꼬리: 낙관
  const by = H - 170;
  ctx.fillStyle = INK; ctx.font = `700 40px ${SERIF}`; spaced(ctx, '이르미', W / 2 - 34, by + 46, 14);
  ctx.fillStyle = MUTE; ctx.font = `400 22px ${SERIF}`; spaced(ctx, '온라인 작명소 · readmalone.github.io/name', W / 2, by + 92, 1);
  seal(ctx, W / 2 + 56, by + 4, 56, '名');
  return cv;
}

export async function saveNameCard(names, subtitle, meaningOf, filename) {
  const cv = await drawNameCard(names, subtitle, meaningOf);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  const file = new File([blob], filename, { type: 'image/png' });
  // 휴대폰: 공유 시트로 '이미지 저장'이 가능하면 그쪽을 우선
  if (navigator.canShare?.({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: subtitle }); return 'shared'; } catch (e) { if (e?.name === 'AbortError') return 'cancel'; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
