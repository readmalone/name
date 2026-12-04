# 이르미 · 온라인 작명소

사주(생년월일시)로 필요한 오행을 계산하고, 대법원 인명용 한자 중에서 자원오행·81수리·발음오행·음양 규칙을 통과한 이름을 추천하는 정적 웹사이트입니다. 모든 계산은 브라우저에서 이루어집니다.

- 개발: `npm install && npx vite`
- 한자 데이터 다시 만들기: `node scripts/build-data.mjs` (data-src → src/data)
- 배포: `main`에 푸시하면 GitHub Actions가 빌드해 GitHub Pages에 올립니다.
- 작명료 송금 링크: `src/config.js`

데이터 출처: 대법원 인명용 한자 목록(rutopio/Korean-Name-Hanja-Charset, MIT), libhangul 한자 사전(BSD), Unicode Unihan(unicode-han-radical-stroke), 만세력 lunar-javascript, 이름 통계는 대법원 「상위 출생신고 이름 현황」(유가크루 집계).
