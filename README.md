# On-Demand Fan Commerce

K-POP 팬의 관심사와 활동 맥락을 반영하는 포트폴리오 프로젝트입니다.
**최근 아티스트 뉴스와 같은 아티스트의 등록 상품을 연결**하고, 근거 기사와 실제 수집 시각을 React 화면에 표시합니다.

- **배포:** https://jeongminimi.github.io/on-demand-fan-commerce
- **상세 제작 문서:** [docs/portfolio-build.md](docs/portfolio-build.md)

> Algorithm's Choice는 GitHub Actions에서 6시간마다 Google News RSS를 수집해 배포합니다. 멤버 AI 뉴스 브리핑은 별도의 n8n 연결을 사용합니다.

## 핵심 기능

### 1. Algorithm's Choice
- 기본 화면은 Popular this week의 7개 아티스트 전체에서 최신 소식 두 개를 선정하며 서로 다른 아티스트를 우선합니다.
- 아티스트 필터를 선택하면 해당 아티스트의 소식을 최대 두 개 표시합니다.
- 서로 다른 소식에는 같은 상품을 연결할 수 있습니다. 기사 URL과 제목 토큰 유사도로 중복 소식을 제외합니다.
- 최근 7일 내 연결 가능한 소식이 부족하면 확보된 수와 상태를 표시합니다.
- 최근 7일 기사 제목·언론사·발행일·원문 링크를 수집합니다.
- 앨범은 기사에 등록된 앨범명 또는 확인된 표기가 실제 등장할 때만 연결합니다. 공연 소식은 공연 응원용으로 등록한 같은 아티스트의 응원봉만 연결합니다.
- 카드 제목은 상품과 연결되는 중립적인 안내 문구로 생성합니다. 원래 기사 제목은 접힌 근거 기사 영역에서 확인합니다.
- 비판·분쟁·노출 평가·취소·추측성 제목은 추천에서 제외합니다. 앨범명이 없는 일반 차트 기사, 화보 기사와 일반 포토카드, 공연 기사와 임의의 앨범은 연결하지 않습니다.
- 기존 캐시도 같은 관련성 기준으로 다시 검증하며 연결 근거가 없는 추천은 표시하지 않습니다.
- TXT는 공식 상품 페이지에서 확인한 PERFECT STORM (KiT Ver.)을 등록해 같은 앨범 소식과 연결합니다. 가격은 등록 가격이며 실시간 판매가·재고를 수집하지 않습니다.
- 아티스트별 검색은 최근 7일의 앨범·공연 관련 기사를 최대 50건씩 검토합니다. 직접 연결할 근거가 부족하면 표시 수가 두 건 미만일 수 있습니다.
- GitHub Actions가 한국 시간 03시·09시·15시·21시에 수집을 시도합니다. 예약 실행은 지연될 수 있습니다.
- 일부 수집에 실패하면 캐시의 마지막 성공 데이터 중 최근 7일 기사만 유지하고 실패 상태를 표시합니다.
- 새로고침 버튼은 마지막 배포된 수집 결과를 다시 조회합니다. 브라우저는 5분마다 결과를 확인합니다.
- 검증 명령은 `node scripts/update-curation.mjs --test`, 수집 명령은 `node scripts/update-curation.mjs`입니다. 생성 결과는 `public/data/curation.json`에 저장됩니다.

### 2. 멤버 AI 뉴스 브리핑
- 멤버 카드를 열면 해당 멤버의 최근 30일 기사를 검색해 AI가 활동 태그, 헤드라인, 요약, 응원 문구를 생성합니다.
- 근거가 된 기사 3건(링크·언론사·날짜)을 함께 표시합니다.
- `날짜 + 아티스트 + 멤버` 기준으로 캐시해, 같은 날 같은 멤버는 AI를 다시 호출하지 않습니다.

### 3. 장애 대응
- n8n이나 AI가 실패해도 빈 화면 대신 규칙 기반 추천, 기사 제목 브리핑, 기본 프로필 브리핑 순으로 단계적으로 대체됩니다.

## 기술 스택

| 영역 | 사용 기술 |
| --- | --- |
| Frontend | React 19, React Router 7, React-Bootstrap, react-icons |
| Automation | n8n (Webhook, Code, HTTP Request, Data Table, If) |
| AI / Data | Google Gemini 3.8 Flash, Google News RSS |
| Deploy | GitHub Pages (`gh-pages`) |

## 아키텍처

```
[React]                                [n8n]
GitHub Actions ──Google News RSS → 기사 날짜·아티스트 검증 → 상품 연결
  → public/data/curation.json → React CurationSection

ArtistDetail.js ──GET /member-news──▶ 브리핑 캐시 조회
  (아티스트, 멤버)                       ├ 적중 → 캐시 브리핑
                                        └ 미적중 → News RSS → Gemini 요약 → 응답 → 캐시 저장
```

## 실행 방법

### 1. 프론트엔드
```bash
git clone https://github.com/jeongminimi/on-demand-fan-commerce.git
cd on-demand-fan-commerce
npm install
```

### 2. 환경 변수
| 파일 | 용도 | 값 |
| --- | --- | --- |
| `.env.development.local` | `npm start` | `REACT_APP_N8N_BASE_URL=http://localhost:5678/webhook` |
| `.env` | `npm run build` / `deploy` | `REACT_APP_N8N_BASE_URL=https://<n8n 주소>/webhook` |

> ⚠️ `.env.development.local`은 git에 올라가지 않습니다. **새 컴퓨터에서는 프로젝트 루트에 이 파일을 직접 만들고** 위 한 줄을 넣어야 로컬 n8n과 연결됩니다.

> Gemini API 키는 `.env`에 넣지 않습니다. React 환경 변수는 빌드 결과물에 그대로 노출되므로, 키는 n8n Credentials에만 등록합니다.

### 3. n8n 워크플로우
```bash
npm install -g n8n
n8n          # 브라우저에서 http://localhost:5678 접속
```
1. n8n **Credentials**에 `Google Gemini(PaLM) Api` 계정을 등록합니다. ([API 키 발급](https://aistudio.google.com/apikey))
2. `n8n/` 폴더의 워크플로우 3개를 **Import from File**로 가져옵니다.
3. `setup-cache-tables` 워크플로우를 **Execute workflow**로 한 번 실행해 캐시 테이블(`member_news_cache`, `daily_curation`)을 만듭니다.
4. `member-news`의 **Summarize (Gemini)** 노드, `algorithm-choice`의 **Map Context to Goods (Gemini)** 노드를 열어 **1번에서 등록한 계정을 직접 선택**합니다.
   > JSON에 저장된 계정 ID는 원래 작업한 PC의 것이라, 새 컴퓨터에서는 자동으로 연결되지 않습니다. (API 키 자체는 JSON에 포함되지 않습니다.)
5. 두 워크플로우를 **Publish**한 뒤 `npm start`로 실행합니다.

> Gemini 무료 등급은 **분당 5회, 하루 20회** 제한이 있습니다. 한도를 넘으면 AI 대신 기사 제목 브리핑, 규칙 기반 추천으로 대체 표시됩니다.

### 4. 배포
```bash
npm run deploy
```

## 폴더 구조

```
on-demand-fan-commerce/
├── n8n/               # n8n 워크플로우 정의 (Import용)
├── docs/              # 제작 과정 문서
├── src/
│   ├── components/    # Navigation
│   ├── data/          # 아티스트·멤버·앨범·굿즈 카탈로그 JSON
│   └── pages/         # Home, ArtistDetail, AlbumDetail, Cart, Login
├── .env / .env.example
└── package.json
```

## 서비스 화면

[on-demand Shop 열기](https://jeongminimi.github.io/on-demand-fan-commerce/)

프로젝트명은 On-Demand Fan Commerce, 상점명은 on-demand Shop, AI 기능명은 DemaandAI를 사용합니다.
