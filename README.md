# FCQ (Finance Conquered)

청소년이 뉴스 속 금리·물가·주식 이야기를 쉬운 말로 이해하도록 돕는 금융 공부 사이트예요.
사이트 주소: https://jakeleee0321.github.io/FCQ/

빌드 과정 없이 이 폴더 그대로 GitHub Pages에 올리면 열려요. `main` 브랜치에 올리면 몇 분 안에 사이트에 반영돼요.

> FCQ는 투자자문 서비스가 아니며 특정 금융상품을 사거나 팔라고 권하지 않아요.

## 페이지

| 파일 | 페이지 |
| --- | --- |
| `index.html` | 홈 |
| `today.html` | 오늘의 경제 (지표, 주요 지수, 뉴스 해설, 퀴즈) |
| `learn.html` | 배우기 |
| `company.html` | 기업·ETF (학습용 가상 예시) |
| `glossary.html` | 용어 사전 |
| `about.html` | 소개 |
| `404.html` | 없는 주소로 들어왔을 때 |

## 페이지 하나의 구조

각 HTML 파일 안에 두 부분이 있어요.

1. `<template id="fcq-tpl">`: 화면 마크업이에요.
   - `{{ 이름 }}`: 스크립트가 넘겨 준 값이 들어가는 자리
   - `<sc-if value="{{ 조건 }}"> … </sc-if>`: 조건이 참일 때만 보여요
   - `<sc-for list="{{ 목록 }}" as="x"> … </sc-for>`: 목록의 항목마다 반복해요
   - `onClick="{{ 함수 }}"`: 클릭 같은 이벤트
2. 맨 아래 `<script>`의 `class Component`: 데이터와 동작이에요.
   - `constructor()` 안의 `this.NEWS`, `this.INDICES` 같은 배열이 화면에 나오는 데이터예요.
   - `pageVals()`가 템플릿에 넘길 값을 만들어요.

## 매일 바뀌는 내용 고치기

- **오늘의 경제** (`today.html`): `this.INDICATORS`(기준금리·물가·환율), `this.INDICES`(주요 지수), `this.NEWS`(뉴스 3개), `this.QUIZ`, `this.ARCHIVE`(지난 해설)
- **홈** (`index.html`): `this.NEWS`(오늘의 해설 미리 보기)와 템플릿의 "주요 지수" 줄
- 날짜 문구는 템플릿 안에 직접 적혀 있어요(예: "12월 2일 기준"). 함께 바꿔 주세요.

## 공통 파일 (`assets/`)

| 파일 | 하는 일 |
| --- | --- |
| `fcq.css` | 공통 스타일, 색 테마, 다크 모드 |
| `fcq-runtime.js` | 템플릿을 화면으로 그리는 작은 엔진 (Preact 사용) |
| `fcq-page.js` | 모든 페이지 공통 동작: 메뉴, 테마, 숫자 굴러가는 효과, 페이지 이동 효과 |
| `fcq-liquid.js` | 홈 인트로와 소개 페이지의 물결 그림 |
| `vendor/preact.min.js` | Preact 10.29.8 |
| `fonts/PretendardVariable.woff2` | Pretendard 글꼴 |

공통 파일을 고친 뒤에는 각 HTML에서 그 파일을 부르는 주소 끝의 `?v=` 값을 바꿔 주세요. 방문자 브라우저에 남아 있는 예전 파일 대신 새 파일을 받게 돼요.

## 라이선스

- Pretendard: SIL Open Font License 1.1 (`assets/fonts/Pretendard-LICENSE.txt`)
- Preact: MIT License (`assets/vendor/preact-LICENSE.txt`)
