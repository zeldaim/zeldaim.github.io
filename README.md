# ZEN (zeldaim) — Security Engineer Portfolio

GitHub Pages(`https://zeldaim.github.io`)에 그대로 올릴 수 있는 무료 정적 포트폴리오 사이트입니다.
외부 빌드 도구 없이 `index.html` · `styles.css` · `i18n.en.js` · `script.js` 네 파일로 동작합니다.
상단 내비게이션의 `KR / EN` 토글로 한국어·영어를 즉시 전환할 수 있고, `?lang=en`으로 바로 영문 버전을 열 수 있습니다.

## 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 전체 페이지 (Hero · 핵심 지표 · 대표 프로젝트 7개 · 트러블슈팅 6건 · 계층별 방어 스택 · 교육·활동 · 연락) |
| `styles.css` | 모던 다크/네이비 테마, 반응형(데스크톱·태블릿·모바일), 인쇄용 스타일 |
| `i18n.en.js` | 전체 섹션의 영문 번역 사전(`window.PORTFOLIO_I18N_EN`, `data-i18n` 키 기반) |
| `script.js` | 프로젝트 카테고리 필터(현재 언어에 맞는 상태 문구), 현재 섹션 내비게이션 하이라이트, `KR / EN` 전환(`?lang=en` 지원, `html lang`·`title`·필터 문구 동시 갱신, 01 카드 라이브 데모 링크의 `?lang=en` 연동) (JS 없이도 모든 내용 표시) |
| `rtu-demo/` | `reservoir-rtu-lab` 인터랙티브 라이브 데모 (`index.html`·`demo.css`·`demo.js`, 100% 클라이언트 JS, 백엔드 없음, KR/EN) — RTU 상태 패널과 6개 공격·방어 시나리오, 이벤트 로그 |
| `.nojekyll` | GitHub Pages에서 Jekyll 처리 없이 정적 파일 그대로 서빙 |

## 로컬 검증 결과 (2026-12-21)

- `python3 -m http.server 8765 --directory portfolio-site` 로 띄운 뒤 Chromium(Playwright)으로 확인 후 서버 종료.
- 데스크톱 1440×950: HTTP 200 · 가로 스크롤 없음(`scrollWidth=1440`) · 문서 높이 12,101px · 콘솔 오류 0 · 페이지 오류 0 · 실패 요청 0.
- 모바일 390×844(2x, 모바일 UA): HTTP 200 · 가로 넘침 0(`scrollWidth=390`) · 콘솔 오류 0 · 페이지 오류 0 · 실패 요청 0.
- 카테고리 필터: `All 7 / OT·ICS 1 / Detection·SOC 2 / Supply Chain·AI 2 / Cloud·API 2`가 정확히 일치하고 `aria-pressed`·상태 문구가 갱신됨. Cloud·API 필터에서 `api-defense-lab`과 `multicloud-dr-petclinic` 2개가 표시됨.
- 외부 링크 27개, 내부 앵커 누락 0, 중복 `id` 0. 개인정보(전화·이메일·Notion URL) 미포함, 연락은 GitHub·Substack 링크만 노출.
- KR/EN 전환(2026-12-21 추가): 데스크톱 1440×950·모바일 390×844 모두 KR/EN 양쪽에서 가로 넘침 0 · 콘솔 오류 0 · 필터 클릭 정상(`Showing all 7 projects` / `Showing 2 projects in Cloud·API` / `Showing 1 project in OT·ICS`), 영문 모드에서 한글 잔존 0(`html lang="en"`, `<title>`·meta description 갱신).
- `soc-detection-notes` `b5d66dd` 반영 재검증(2026-12-21 18:39 KST, `?v=4`): KR/EN × 데스크톱 1440×950·모바일 390×844 모두 HTTP 200 · 가로 넘침 0 · 콘솔·페이지 오류 0 · 실패 요청 0 · 금지어(`새싹/SeSAC/부트캠프`) 0 · EN 모드 한글 0. 카드 03은 `19` 룰 · `12/18 → 25/26` · `1,268건 대조` · `0/19` 지표와 결과 5항목으로 갱신됨.

## 로컬 미리보기

```bash
python3 -m http.server 8765 --directory portfolio-site
# 브라우저에서 http://localhost:8765/ 열기
```

## GitHub Pages 배포

`zeldaim/zeldaim.github.io` 저장소의 `main` 브랜치 루트에 배포되어 `https://zeldaim.github.io`에서 열립니다.
배포 파일은 `index.html`, `styles.css`, `i18n.en.js`, `script.js`, `.nojekyll`, `README.md`, `rtu-demo/`입니다.

### 확인할 것

- **연락처 비노출:** 공개 이메일·전화번호는 노출하지 않으며, 연락은 `#contact` 섹션의 GitHub 프로필·Substack 링크만 사용합니다.
- **개인정보 비노출:** 전화번호·개인 이메일·Notion 페이지 URL은 넣지 않았습니다.
- **수치 기준일:** 2026-12-21 (KST). `soc-detection-notes`는 같은 날 18:34 KST 커밋(`b5d66dd`) 기준(19개 ATT&CK 룰, 공개 실로그 25/26, EXP-05 빈틈 4개 보강 + T1036.003 추가), `airgap-rag-lab`·`wazuh-slack-alertbot`의 MIT 라이선스는 2026-12-21 추가분을 반영했습니다.
- **외부 의존성:** Google Fonts(Noto Sans KR · JetBrains Mono)만 CDN으로 불러오며, 차단 환경에서도 시스템 글꼴로 정상 렌더링됩니다.

## 콘텐츠 원칙

- 모든 프로젝트 수치는 `reservoir-rtu-lab` 1,166 CI tests(2026-12-20) 등 **확인된 값**만 사용했습니다.
- 시뮬레이션·합성 데이터 기반임을 카드마다 `한계 · 범위 고지`로 명시했습니다.
- 검증되지 않은 자격증·참석 여부·성과는 넣지 않았습니다.
- 외부 링크는 모두 공개 GitHub/PyPI/Substack 주소입니다.
