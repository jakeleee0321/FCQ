# Daily update (매일 아침 업데이트)

이 문서는 매일 아침 예약 작업이 따르는 순서예요. 규칙을 바꾸고 싶으면 이 파일을 고치면 다음 날 아침부터 그대로 따라요.

This is the procedure the scheduled morning run follows. Read all of it before you start.

## Publish mode

**Publish mode: `direct`**

- `direct`: Jake decided on 2026-12-03 that each morning's update goes live without waiting for his review. When every check in step 2 passes, publish to `main` yourself, as step 3 says. Nobody reads the update before it goes live, so the checks and the rules at the end of this file are the only safety net: if anything fails, publish nothing.
- `review`: open a pull request into `main` and leave it for Jake to merge. Use this only if the line above says `review`.

The site tells readers how this works: the AI writes the stories, automatic checks run before they go up, every story links to its source, and no person reads each story first (search the pages for "자동으로 검사"). Whoever changes the publish mode must change that wording too. The daily run itself never edits it.

## What a daily update may change

Only these:

- `data/today.json`: the day's numbers, stories, quiz, headlines and archive. You edit this file.
- `data/today.js` and the `data/today.js?v=` stamps in `index.html` and `today.html`: written by `tools/update_data.py`. Never edit them by hand.

Do not touch any other file in a daily update. If something else looks wrong, say so in the report instead.

## Steps

### 0. Start

1. Get the repository: if `jakeleee0321/FCQ` is not attached to this session, attach it with push access and clone it as the tool says.
2. Work from the newest `main`: `git fetch --depth=20 origin main` and `git checkout -B daily-update origin/main`.
3. `EDITION=$(TZ=Asia/Seoul date +%F)`. If `data/today.json` on `main` already has `"edition": "$EDITION"`, today's edition is already published: stop and report that.
4. Keep a copy of the current `data/today.json` (the previous edition). You need it for the archive and for any value you cannot verify today.

### 1. Research

Use web search and open every page you rely on. Use only reputable Korean news outlets and official sources: 연합뉴스, 뉴스1, 뉴시스, 한국경제, 매일경제, 서울경제, 아시아경제, 헤럴드경제, 이데일리, 머니투데이, 조선비즈, 서울신문, KBS, MBC, SBS, YTN; 한국은행, 국가데이터처 (formerly 통계청), 한국거래소, 기획재정부, 금융위원회. Never use blogs, cafés, video sites, or AI summary sites.

**a. Indices** (`indices`): six items, names and order fixed: 코스피, 코스닥 (where 한국), 다우존스, 나스닥 종합, S&P 500, 필라델피아 반도체 (where 미국).

- `num` is the latest close. `prev` is the close of the trading day before. A market-close article gives the close and the point change; `prev = close - change`. Round to 2 decimals. Check against a second source when you can.
- 코스피 and 코스닥: the latest Korean trading day. Set `krDate` to that day.
- The four US indices: the latest New York close. Set `usDate` to that day in New York's calendar.
- If a market has not traded since the last edition (weekend, holiday), keep its items and date exactly as they are.
- `what` stays as it is unless it is wrong.
- `sources`: the 1 to 3 articles you used, each with a short `label` such as "연합뉴스 국내 증시 마감" and its `url`.

**b. Indicators** (`indicators`): three items, labels and order fixed: 기준금리, 소비자물가 상승률, 원/달러 환율.

- 원/달러 환율: the latest 서울외환시장 주간 종가 (오후 3시 30분). `prev` is the previous day's 주간 종가. `change` like "▲ 3.40원, 이틀째 올라" (up to 40 characters, starting with ▲, ▼ or – to match num against prev). `source` like "서울외환시장 · 12월 3일 오후 3시 30분". Put the article in `url`.
- 기준금리: changes only when 한국은행 금융통화위원회 decides. If it has not met since the last edition, keep this item exactly as it is. After a decision, `prev` is the old rate and `num` the new one; if the rate was held, set `prev` equal to `num` and start `change` with "–", like "– 동결, 1월 15일 결정".
- 소비자물가 상승률: monthly. Change it only when 국가데이터처 has published a new month (early in the month). `prev` is the previous month's rate.
- `indicators.asOf`: the date of the newest of the three numbers (usually the 환율 date).

**c. Three stories** (`news`, ids `n1`, `n2`, `n3`, most important first). Pick news from the last 24 hours that a middle- or high-school student should understand: money in daily life, 금리, 물가, 환율, the stock market as a whole, 경기, 수출, 고용, 부동산, 정책, 세계 경제. Skip hype about single stocks, crypto prices, political fights, crime and anything sensational. Each story needs an original article you opened and read; put its address in `url`. No two stories share a `url`.

Write in Korean 해요체, in easy words, and explain any term you use:

| field | what to write |
| --- | --- |
| `tag` | one of 금리, 물가, 주식, 환율, 경기, 수출, 고용, 부동산, 정책, 세계 |
| `read` | "3분 읽기" (2 to 6분) |
| `title` | a plain headline in your own words, 8 to 44 characters |
| `what` | 2 or 3 sentences of facts with the article's numbers, in your own words (40 to 320) |
| `mean.easy` | the idea for a middle-school student (20 to 320) |
| `mean.normal` | one step deeper: how it works (20 to 320) |
| `mean.deep` | background and links to other news (20 to 320) |
| `me` | what it means for a teenager's daily life or 용돈, with no investment advice (20 to 240) |
| `term` | the closest glossary term, exactly one of: 기준금리, 인플레이션, 소비자물가지수(CPI), 환율, 복리, 예금자보호, 신용점수, 체크카드, 주식, 배당, PER, 시가총액, 코스피, 펀드, ETF, 총보수, 분산투자, 국민연금, 연금저축, IRP, ISA, 투자은행(IB), M&A, IPO, 사모펀드(PEF) |
| `lesson` | the closest lesson, written "X트랙 L# 주제" from the list below |
| `source` | "매체 · 발표 기관 또는 자료", like "연합뉴스 · 한국은행 발표" |

Lessons:

- A트랙 돈과 생활: L1 용돈 예산, 저축과 소비, 체크·선불카드 · L2 이자와 복리, 예금·적금, 신용점수 · L3 급여명세서, 세금, 4대보험, 대출과 금리 · L4 생애 재무설계, 보험의 원리
- B트랙 금융 안전: L1 위험 신호 알기 · L2 투자 사기·리딩방·보이스피싱 구별 · L3 가상자산 변동성과 사기 사례 · L4 금융소비자 보호 제도
- C트랙 투자 기초: L1 주식이란, 주가는 왜 움직이나 · L2 분산과 위험, 장기투자, 배당 · L3 재무제표 읽기, PER·PBR·ROE · L4 기업가치평가(DCF) 입문
- D트랙 한국 금융상품: L1 은행·증권사·보험사가 하는 일 · L2 펀드와 ETF · L3 연금 3층 구조, 연금저축·IRP·ISA · L4 채권, 리츠, 절세 상품 비교
- E트랙 경제와 시장: L1 물가와 인플레이션 · L2 금리·환율과 주가, 한국은행의 역할 · L3 코스피·코스닥, 경기 사이클, 실적 발표 읽기 · L4 글로벌 시장, 금융위기 사례 분석
- F트랙 금융산업과 직업: L1 금융 직업 지도 · L2 상장(IPO)은 어떻게 이뤄지나 · L3 투자은행·사모펀드·VC의 일 · L4 M&A 사례 스터디

Example: `"lesson": "E트랙 L2 금리·환율과 주가, 한국은행의 역할"`.

**d. Quiz** (`quiz`): one question about today's stories that checks understanding, not memory of a number. Three options with short keys (`a`, `b`, `c`), exactly one right. `right` starts with "정답이에요." and says why; `wrong` starts with "아쉬워요." and gives the key idea. Do not mention points; the page adds that.

**e. Same news, different headlines** (`headlines`): choose one of today's stories that at least three outlets covered. Copy their headlines exactly as published (the headline only, never article text) with each article's `url`. `angle` says what each headline puts first, 2 to 20 characters ("흐름을 앞세움", "생활 영향을 앞세움", "남은 부담을 앞세움"). `intro` like "OO 발표를 세 곳이 이렇게 보도했어요. 무엇을 앞세웠는지 비교해 보세요." If no story has three, keep the previous `headlines` as they are.

**f. Archive** (`archive`): five past editions, newest first. New archive = the previous edition's `n1` as `{date: previous edition, tag, title, sum}` followed by the first four items of the previous archive. `sum` is one or two sentences (20 to 200 characters) about that story. If an edition was never published (its run failed or its pull request was not merged), build the archive from what is on `main`.

### 2. Write and check

1. Write `data/today.json`. Set `"edition"` to `$EDITION` and `"publishedAt"` to the current time in Korea, like `2026-12-04T06:35:00+09:00`.
2. Run `python3 tools/update_data.py`. Fix every problem it lists. It checks fields, ranges, dates, the glossary and lesson lists, sources, and blocks buy/sell advice. Never change the checker to make data pass.
3. Run `node tools/smoke_test.js`. `0` means every page renders with today's data. `1` means a page is broken: fix it or stop without publishing. `2` means no browser was available here: you may publish, and say so in the report.

### 3. Publish

Commit only `data/today.json`, `data/today.js`, `index.html` and `today.html` (the stamps), with the message `오늘의 경제 업데이트: 12월 4일 (금)` (the edition's date and weekday) and a body listing every source address you used.

The pull request body, whenever you open one, is in Korean: the three stories with their sources, the numbers with their sources, anything kept from the previous edition and why, and the checks you ran.

- `direct` mode (Jake has given permission for the push and the merge below):
  1. `git push origin HEAD:main`.
  2. If the push is refused because `main` moved, run `git pull --rebase origin main`, run step 2's checks again, and push once more.
  3. If the push is refused because this session may push only to its own branch, push there instead (`git push -f origin HEAD:<that branch>`), open a pull request from it into `main` with `gh api repos/jakeleee0321/fcq/pulls -f title=... -f head=<that branch> -f base=main -f body=...` (end the body with "자동 검사를 통과해서 바로 올렸어요."), and merge it at once with `gh api -X PUT repos/jakeleee0321/fcq/pulls/<number>/merge -f merge_method=squash`. Merge only the pull request you opened in this run.
  4. If the merge is refused too, leave that pull request open and say so at the top of the report, with its link and "Merge하면 몇 분 뒤 사이트에 올라가요."
  5. The site updates a few minutes after the push or merge. Do not wait for it.
- `review` mode: push to your branch, open one pull request into `main` (or update the one you already opened), end its body with "Merge하면 몇 분 뒤 사이트에 올라가요.", and leave it for Jake.

### 4. Report

End with a short Korean summary: the edition, the three titles, anything you could not verify and kept, and how it went out: "사이트에 올렸어요" with the commit link (and the pull request link, if you used one), or the open pull request link if it still needs a merge. If you published nothing, say what failed.

## Rules

- Never invent a number, a headline, a quote or an address. Every number shown must come from a page you opened during this run.
- If you cannot verify something, keep the previous value and say so in the report.
- No advice to buy, sell or hold, no price predictions, no stock picks. Companies appear only as facts from the article.
- Neutral wording, no political opinions.
- Never copy sentences from articles. The only copied text is the three headlines in `headlines`.
- If something fails and you cannot fix it, publish nothing and report what failed.
