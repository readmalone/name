// 빌드 후 '작명 이야기', '이름 통계', '이용 안내'를 실제 HTML 페이지로 만들어 검색엔진이 읽을 수 있게 한다.
import fs from 'fs';
import { renderGuide, FAQ } from '../src/guide.js';
import { renderStats } from '../src/stats-view.js';
import { renderTerms } from '../src/terms.js';

const BASE = 'https://readmalone.github.io/name/';
const shell = fs.readFileSync('dist/index.html', 'utf8');
const pages = [
  ['guide', renderGuide(), '작명 이야기 · 좋은 이름 짓는 법과 작명 원리 | 이르미', '이름의 의미, 좋은 이름의 조건, 사주와 필요한 기운, 피하면 좋은 이름, 인명용 한자와 개명 절차, 무료 작명에 대해 자주 묻는 질문까지 정리했습니다.'],
  ['stats', renderStats(), '아기 이름 순위 2026 · 2025 남아 여아 인기 이름 | 이르미', '대법원 출생신고 기준 2026년·2025년 남아 여아 인기 이름 순위 TOP 20과 이름 트렌드, 자주 쓰인 글자를 정리했습니다.'],
  ['terms', renderTerms(), '이용 안내 · 개인정보 | 이르미', '이르미 온라인 작명소 이용 안내, 면책, 개인정보 처리 안내.'],
];
const esc = (s) => s.replace(/"/g, '&quot;');
for (const [slug, html, title, desc] of pages) {
  let out = shell
    .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
    .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${esc(desc)}"`)
    .replace(/<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${esc(title)}"`)
    .replace(/<meta property="og:description" content="[^"]*"/, `<meta property="og:description" content="${esc(desc)}"`)
    .replace(/(rel="canonical" href=")[^"]*/, `$1${BASE}${slug}/`)
    .replace(/(property="og:url" content=")[^"]*/, `$1${BASE}${slug}/`)
    .replace('<body>', `<body data-page="${slug}">`)
    .replace(/(<main class="wrap" id="app">)(<\/main>)/, `$1${html}$2`)
    .replace(`data-tab="${slug}"`, `data-tab="${slug}" class="on"`);
  if (slug === 'guide') out = out.replace('</head>', `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })}</script>\n</head>`);
  fs.mkdirSync(`dist/${slug}`, { recursive: true });
  fs.writeFileSync(`dist/${slug}/index.html`, out);
}
// 홈에도 첫 화면 소개 문구를 미리 넣어 둔다 (검색 결과 요약용)
fs.writeFileSync('dist/index.html', shell.replace(/(<main class="wrap" id="app">)(<\/main>)/, `$1<section class="brand-hero"><h1>이르미</h1><p class="kind">온라인 작명소</p><hr /><p class="tagline">이름에 의미를, 삶에 좋은 바람을.</p><p class="intro">전통 작명 원리를 바탕으로 이름의 의미와 조화를 살피고, 한 사람의 소중한 시작에 어울리는 이름을 제안합니다. 아기 이름 짓기(신생아 작명)와 개명 이름 추천을 무료로 이용하세요.</p></section>$2`));
console.log('prerendered', pages.map((p) => p[0]).join(', '));
