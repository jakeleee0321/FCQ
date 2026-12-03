#!/usr/bin/env python3
"""Check data/today.json and turn it into data/today.js for the site.

    python3 tools/update_data.py           check, then write data/today.js
    python3 tools/update_data.py --check   check only

data/today.json is the only file the daily update edits. This script refuses
data that would break the pages or that breaks FCQ's rules (sources for every
story, no buy/sell advice), derives the labels the pages show (dates,
weekdays, changes and percentages), writes data/today.js, and bumps the
?v= stamp that index.html and today.html use to load it.
"""
import datetime as dt
import hashlib
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'data' / 'today.json'
OUT = ROOT / 'data' / 'today.js'
PAGES = [ROOT / 'index.html', ROOT / 'today.html']

WEEKDAYS = '월화수목금토일'
INDICATOR_LABELS = ['기준금리', '소비자물가 상승률', '원/달러 환율']
INDICATOR_RANGES = [(0.0, 10.0), (-5.0, 15.0), (800.0, 2500.0)]
INDEX_NAMES = ['코스피', '코스닥', '다우존스', '나스닥 종합', 'S&P 500', '필라델피아 반도체']
INDEX_WHERE = ['한국', '한국', '미국', '미국', '미국', '미국']
NEWS_TAGS = ['금리', '물가', '주식', '환율', '경기', '수출', '고용', '부동산', '정책', '세계']
ARCHIVE_TAGS = NEWS_TAGS + ['주간 정리']
GLOSSARY = ['기준금리', '인플레이션', '소비자물가지수(CPI)', '환율', '복리', '예금자보호', '신용점수',
            '체크카드', '주식', '배당', 'PER', '시가총액', '코스피', '펀드', 'ETF', '총보수', '분산투자',
            '국민연금', '연금저축', 'IRP', 'ISA', '투자은행(IB)', 'M&A', 'IPO', '사모펀드(PEF)']
LESSON_RE = re.compile(r'^[A-F]트랙 L[1-4] \S.{1,40}$')
# Buy/sell advice or price calls. FCQ explains news; it never tells readers what to trade.
ADVICE_RE = re.compile(r'(사세요|파세요|매수하세요|매도하세요|사야 해요|팔아야 해요|사 두세요|추천 종목|종목 추천해|목표주가|오를 거예요|내릴 거예요|오를 것으로 보여요|급등 예상|매수 추천|매도 추천)')
CONTROL_RE = re.compile('[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u2028\u2029]')

errors = []


def err(where, msg):
    errors.append(f'{where}: {msg}')


def text(obj, key, where, lo=1, hi=400):
    v = obj.get(key)
    if not isinstance(v, str) or not v.strip():
        err(where, f'"{key}" must be non-empty text')
        return ''
    if not lo <= len(v) <= hi:
        err(where, f'"{key}" is {len(v)} characters, expected {lo} to {hi}')
    if CONTROL_RE.search(v):
        err(where, f'"{key}" holds a control character')
    if '{{' in v or '}}' in v:
        err(where, f'"{key}" holds {{{{ or }}}}')
    if ADVICE_RE.search(v):
        err(where, f'"{key}" reads like buy/sell advice or a price call: "{ADVICE_RE.search(v).group(0)}"')
    return v


def number(obj, key, where, lo=None, hi=None):
    v = obj.get(key)
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
        err(where, f'"{key}" must be a number')
        return 0.0
    if lo is not None and not lo <= v <= hi:
        err(where, f'"{key}" = {v} is outside {lo}..{hi}')
    return float(v)


def url(obj, key, where, required=True):
    v = obj.get(key)
    if v is None and not required:
        return None
    if not isinstance(v, str) or not re.match(r'^https://[^\s"<>]+$', v):
        err(where, f'"{key}" must be an https:// address')
        return ''
    return v


def day(value, where):
    try:
        return dt.date.fromisoformat(value)
    except (TypeError, ValueError):
        err(where, f'"{value}" is not a date like 2026-12-04')
        return None


def label(d, weekday=True):
    if d is None:
        return ''
    s = f'{d.month}월 {d.day}일'
    return s + f' ({WEEKDAYS[d.weekday()]})' if weekday else s


def fmt(x, dec):
    return f'{x:,.{dec}f}'


def arrow(diff):
    return '▲' if diff > 0 else ('▼' if diff < 0 else '–')


def check_and_derive(D):
    out = {}
    edition = day(D.get('edition'), 'edition')
    try:
        published = dt.datetime.fromisoformat(D.get('publishedAt', ''))
        if published.utcoffset() is None:
            err('publishedAt', 'needs a time zone, like 2026-12-04T06:40:00+09:00')
    except (TypeError, ValueError):
        err('publishedAt', 'must be a date and time like 2026-12-04T06:40:00+09:00')
        published = None
    out['edition'] = D.get('edition')
    out['publishedAt'] = D.get('publishedAt')
    out['editionLabel'] = label(edition)
    out['newsTitle'] = label(edition, weekday=False) + ' 경제 해설'

    # indicators
    ind = D.get('indicators') or {}
    as_of = day(ind.get('asOf'), 'indicators.asOf')
    items = ind.get('items') or []
    if [i.get('label') for i in items] != INDICATOR_LABELS:
        err('indicators.items', f'must be exactly {INDICATOR_LABELS} in this order')
    out_items = []
    for i, it in enumerate(items[:3]):
        w = f'indicators.items[{i}]'
        lo, hi = INDICATOR_RANGES[i] if i < 3 else (None, None)
        num = number(it, 'num', w, lo, hi)
        prev = number(it, 'prev', w, lo, hi)
        dec = it.get('dec')
        if dec not in (0, 1, 2):
            err(w, '"dec" must be 0, 1 or 2')
            dec = 2
        pre = it.get('pre', '')
        suf = it.get('suf', '')
        change = text(it, 'change', w, 2, 40)
        want = arrow(num - prev)
        if change and not change.startswith(want):
            err(w, f'"change" must start with {want} because num {num} vs prev {prev}')
        text(it, 'source', w, 2, 60)
        url(it, 'url', w, required=False)
        out_items.append({
            'label': it.get('label'), 'pre': pre, 'suf': suf, 'dec': dec, 'num': num, 'prev': prev,
            'value': f'{pre}{fmt(num, dec)}{suf}', 'change': change,
            'dir': (num > prev) - (num < prev), 'source': it.get('source'),
        })
    out['indicators'] = {'asOf': ind.get('asOf'), 'asOfLabel': label(as_of, weekday=False) + ' 기준', 'items': out_items}

    # indices
    ix = D.get('indices') or {}
    kr = day(ix.get('krDate'), 'indices.krDate')
    us = day(ix.get('usDate'), 'indices.usDate')
    items = ix.get('items') or []
    if [i.get('name') for i in items] != INDEX_NAMES:
        err('indices.items', f'must be exactly {INDEX_NAMES} in this order')
    out_ix = []
    for i, it in enumerate(items[:6]):
        w = f'indices.items[{i}]'
        if it.get('where') != INDEX_WHERE[i]:
            err(w, f'"where" must be {INDEX_WHERE[i]}')
        num = number(it, 'num', w, 1, 1e7)
        prev = number(it, 'prev', w, 1, 1e7)
        diff = round(num - prev, 2)
        pct = diff / prev * 100 if prev else 0
        if abs(pct) > 20:
            err(w, f'a {pct:.1f}% move in one day looks wrong; check num and prev')
        sign = '+' if diff > 0 else ('-' if diff < 0 else '')
        a = arrow(diff)
        when = (label(kr, weekday=False) + ' 종가') if INDEX_WHERE[i] == '한국' else (label(us, weekday=False) + ' 종가 (뉴욕)')
        out_ix.append({
            'name': it.get('name'), 'where': it.get('where'), 'num': num, 'prev': prev,
            'value': fmt(num, 2), 'change': f'{a} {fmt(abs(diff), 2)} ({sign}{abs(pct):.2f}%)',
            'pct': f'{a} {abs(pct):.2f}%', 'dir': (diff > 0) - (diff < 0),
            'what': text(it, 'what', w, 10, 80), 'when': when,
        })
    out['indices'] = {
        'krDate': ix.get('krDate'), 'usDate': ix.get('usDate'), 'items': out_ix,
        'note': f'한국은 {label(kr, weekday=False)}, 미국은 {label(us, weekday=False)}(뉴욕) 종가예요.',
        'homeNote': f'한국 {label(kr, weekday=False)} · 미국 {label(us, weekday=False)}(뉴욕) 종가',
    }
    srcs = ix.get('sources') or []
    if not 1 <= len(srcs) <= 3:
        err('indices.sources', 'needs 1 to 3 sources')
    out['indices']['sources'] = [
        {'label': text(s, 'label', f'indices.sources[{i}]', 2, 40), 'url': url(s, 'url', f'indices.sources[{i}]'),
         'sep': ', ' if i < len(srcs) - 1 else ''}
        for i, s in enumerate(srcs[:3])]

    # news
    news = D.get('news') or []
    if len(news) != 3:
        err('news', 'needs exactly 3 stories')
    seen_urls = set()
    out_news = []
    for i, n in enumerate(news[:3]):
        w = f'news[{i}]'
        if n.get('id') != f'n{i + 1}':
            err(w, f'"id" must be n{i + 1}')
        if n.get('tag') not in NEWS_TAGS:
            err(w, f'"tag" must be one of {NEWS_TAGS}')
        if not re.match(r'^[2-6]분 읽기$', str(n.get('read', ''))):
            err(w, '"read" must look like "3분 읽기"')
        mean = n.get('mean') or {}
        for k in ('easy', 'normal', 'deep'):
            text(mean, k, f'{w}.mean', 20, 320)
        if n.get('term') not in GLOSSARY:
            err(w, f'"term" must be a glossary term: {GLOSSARY}')
        if not LESSON_RE.match(str(n.get('lesson', ''))):
            err(w, '"lesson" must look like "E트랙 L1 물가와 인플레이션"')
        u = url(n, 'url', w)
        if u in seen_urls:
            err(w, 'two stories use the same "url"')
        seen_urls.add(u)
        out_news.append({
            'id': n.get('id'), 'tag': n.get('tag'), 'read': n.get('read'),
            'title': text(n, 'title', w, 8, 44), 'what': text(n, 'what', w, 40, 320),
            'mean': {k: mean.get(k, '') for k in ('easy', 'normal', 'deep')},
            'me': text(n, 'me', w, 20, 240), 'term': n.get('term'), 'lesson': n.get('lesson'),
            'source': text(n, 'source', w, 4, 60), 'url': u,
        })
    out['news'] = out_news
    tags = []
    for n in out_news:
        if n['tag'] not in tags:
            tags.append(n['tag'])
    when = '아침에' if published is not None and published.hour < 12 else '장이 끝난 뒤'
    out['intro'] = (f'{out["editionLabel"]} {when} 정리했어요. {"·".join(tags)} 뉴스 {len(out_news)}개를 '
                    'AI가 쉬운 말로 풀고, 숫자마다 출처를 달았어요.')

    # quiz
    q = D.get('quiz') or {}
    opts = q.get('options') or []
    keys = [o.get('key') for o in opts]
    if len(opts) != 3 or len(set(keys)) != 3 or not all(isinstance(k, str) and re.match(r'^[a-z0-9]{1,12}$', k) for k in keys):
        err('quiz.options', 'needs 3 options with different short keys (a-z, 0-9)')
    if q.get('answer') not in keys:
        err('quiz.answer', 'must be the key of one option')
    out['quiz'] = {
        'question': text(q, 'question', 'quiz', 10, 120),
        'options': [{'key': o.get('key'), 'label': text(o, 'label', f'quiz.options[{i}]', 1, 40)} for i, o in enumerate(opts[:3])],
        'answer': q.get('answer'), 'right': text(q, 'right', 'quiz', 10, 200), 'wrong': text(q, 'wrong', 'quiz', 10, 200),
    }

    # headlines
    hl = D.get('headlines') or {}
    items = hl.get('items') or []
    if len(items) != 3:
        err('headlines.items', 'needs exactly 3 headlines')
    out['headlines'] = {
        'intro': text(hl, 'intro', 'headlines', 10, 100),
        'items': [{
            'outlet': text(h, 'outlet', f'headlines.items[{i}]', 1, 20), 'angle': text(h, 'angle', f'headlines.items[{i}]', 2, 20),
            'title': text(h, 'title', f'headlines.items[{i}]', 6, 80), 'url': url(h, 'url', f'headlines.items[{i}]'),
            'liStyle': 'border-bottom: 1px solid var(--ln)' if i < len(items) - 1 else '',
        } for i, h in enumerate(items[:3])],
    }

    # archive
    ar = D.get('archive') or []
    if len(ar) != 5:
        err('archive', 'needs exactly 5 past editions')
    last = edition
    out_ar = []
    for i, a in enumerate(ar[:5]):
        w = f'archive[{i}]'
        d = day(a.get('date'), w)
        if d and last and not d < last:
            err(w, f'dates must go back in time and come before the edition ({last})')
        last = d or last
        if a.get('tag') not in ARCHIVE_TAGS:
            err(w, f'"tag" must be one of {ARCHIVE_TAGS}')
        out_ar.append({'date': label(d), 'title': text(a, 'title', w, 8, 60), 'tag': a.get('tag'), 'sum': text(a, 'sum', w, 20, 200)})
    out['archive'] = out_ar

    if edition and as_of and as_of > edition:
        err('indicators.asOf', 'is after the edition date')
    if edition and kr and kr > edition:
        err('indices.krDate', 'is after the edition date')
    if edition and us and us > edition:
        err('indices.usDate', 'is after the edition date')
    return out


def main():
    try:
        D = json.loads(SRC.read_text(encoding='utf-8'))
    except (OSError, ValueError) as e:
        sys.exit(f'data/today.json could not be read: {e}')
    out = check_and_derive(D)
    if errors:
        print('data/today.json has problems; nothing was written:', file=sys.stderr)
        for e in errors:
            print('  - ' + e, file=sys.stderr)
        sys.exit(1)
    if '--check' in sys.argv:
        print('data/today.json is fine')
        return
    body = json.dumps(out, ensure_ascii=False, indent=1)
    body = body.replace('\u2028', '\\u2028').replace('\u2029', '\\u2029').replace('</', '<\\/')
    js = ('// Made by tools/update_data.py from data/today.json. Do not edit by hand.\n'
          'window.FCQ_TODAY = ' + body + ';\n')
    OUT.write_text(js, encoding='utf-8')
    stamp = hashlib.sha256(js.encode('utf-8')).hexdigest()[:10]
    for page in PAGES:
        html = page.read_text(encoding='utf-8')
        new, n = re.subn(r'data/today\.js\?v=[0-9a-f]+', f'data/today.js?v={stamp}', html)
        if n != 1:
            sys.exit(f'{page.name}: expected one data/today.js?v= script tag, found {n}')
        page.write_text(new, encoding='utf-8')
    print(f'wrote data/today.js ({out["editionLabel"]}, v={stamp})')


if __name__ == '__main__':
    main()
