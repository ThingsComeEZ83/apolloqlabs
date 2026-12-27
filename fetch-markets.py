#!/usr/bin/env python3
"""Build data/markets-strip.json for the Markets tab "market summary" strip.

Free source, no API key: Yahoo Finance v8 chart endpoint (the same one scripts/fetch-sectors.py already uses).
One request per symbol: range=1d, interval=5m. That gives the latest session's 5-minute bars (the sparkline),
the last price and the previous close, so the point and percent change are computed here, never invented.
Quotes are about 15 minutes delayed (futures and crypto may differ by venue). Each tile carries its own as-of time.
Every tile also carries range data for all 11 Time ranges (1H, 1D, 3D, 5D, 1W, 1M, 3M, 6M, 12M, YTD, ALL-TIME)
from three more requests each (hourly bars over 1 month, daily bars over 2 years, weekly bars over the full history), so the tiles can follow the Time range in the top bar.
A symbol that fails is left out of the file; if too many fail the file is NOT replaced (exit 2).

Writes data/markets-strip.json (and site/markets-strip.json when site/ exists), or ./markets-strip.json when run
from the Pages repo root by scripts/refresh-markets.yml.
"""
from __future__ import annotations
from concurrent.futures import ThreadPoolExecutor
import datetime as dt
import json
import os
import sys
import time
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
if os.path.isdir(os.path.join(HERE, 'data')):
    ROOT = HERE
    DST, SITE_DST = os.path.join(ROOT, 'data', 'markets-strip.json'), os.path.join(ROOT, 'site', 'markets-strip.json')
elif os.path.basename(HERE) == 'scripts' and os.path.isdir(os.path.join(os.path.dirname(HERE), 'data')):
    ROOT = os.path.dirname(HERE)
    DST, SITE_DST = os.path.join(ROOT, 'data', 'markets-strip.json'), os.path.join(ROOT, 'site', 'markets-strip.json')
else:
    ROOT = HERE
    DST, SITE_DST = os.path.join(ROOT, 'markets-strip.json'), None

UA = {'User-Agent': 'Mozilla/5.0 (compatible; ApolloQLabs market strip; +https://thingscomeez83.github.io/apolloqlabs/)', 'Accept': 'application/json'}
MAX_SPARK = 72

# kind: idx = index points, fut = index futures points, yld = yield in percent, fx = currency pair, px = commodity futures price in dollars, cry = crypto dollars, stk = stock
# 4th field = the app ticker a tile click sets (an ETF for an index, the stock itself for a stock)
GROUPS = [
    ('us', 'US Markets', [
        ('^GSPC', 'S&P 500', 'idx', 'SPY'), ('ES=F', 'S&P Futures', 'fut', 'SPY'),
        ('^DJI', 'Dow 30', 'idx', 'DIA'), ('YM=F', 'Dow Futures', 'fut', 'DIA'),
        ('^NDX', 'Nasdaq 100', 'idx', 'QQQ'), ('NQ=F', 'Nasdaq Futures', 'fut', 'QQQ'),
        ('^IXIC', 'Nasdaq', 'idx', 'QQQ'), ('^RUT', 'Russell 2000', 'idx', 'IWM'),
        ('TLT', '20+ Yr Bond (TLT)', 'px', 'TLT'), ('CL=F', 'Crude Oil', 'px', None),
        ('GC=F', 'Gold', 'px', None), ('SI=F', 'Silver', 'px', None),
        ('BTC-USD', 'Bitcoin', 'cry', None), ('ETH-USD', 'Ethereum', 'cry', None)]),
    ('stocks', 'Popular Stocks', [
        ('AAPL', 'Apple', 'stk', 'AAPL'), ('MSFT', 'Microsoft', 'stk', 'MSFT'), ('NVDA', 'Nvidia', 'stk', 'NVDA'),
        ('AMZN', 'Amazon', 'stk', 'AMZN'), ('GOOGL', 'Alphabet', 'stk', 'GOOGL'), ('META', 'Meta', 'stk', 'META'),
        ('TSLA', 'Tesla', 'stk', 'TSLA'), ('AVGO', 'Broadcom', 'stk', 'AVGO'), ('AMD', 'AMD', 'stk', 'AMD'),
        ('NFLX', 'Netflix', 'stk', 'NFLX'), ('JPM', 'JPMorgan Chase', 'stk', 'JPM'), ('V', 'Visa', 'stk', 'V'),
        ('UNH', 'UnitedHealth', 'stk', 'UNH'), ('WMT', 'Walmart', 'stk', 'WMT'), ('XOM', 'Exxon Mobil', 'stk', 'XOM')]),
    ('eu', 'Europe', [
        ('^FTSE', 'FTSE 100', 'idx', None), ('^GDAXI', 'DAX', 'idx', None), ('^FCHI', 'CAC 40', 'idx', None),
        ('^STOXX50E', 'Euro Stoxx 50', 'idx', None), ('^IBEX', 'IBEX 35', 'idx', None)]),
    ('asia', 'Asia', [
        ('^N225', 'Nikkei 225', 'idx', None), ('^HSI', 'Hang Seng', 'idx', None), ('000001.SS', 'Shanghai', 'idx', None),
        ('^KS11', 'KOSPI', 'idx', None), ('^AXJO', 'ASX 200', 'idx', None)]),
    ('rates', 'Rates & Dollar', [
        ('^IRX', '13-Wk Bill', 'yld', None), ('^FVX', '5-Yr Yield', 'yld', None), ('^TNX', '10-Yr Bond', 'yld', None),
        ('^TYX', '30-Yr Bond', 'yld', None), ('DX-Y.NYB', 'US Dollar Index', 'idx', None), ('EURUSD=X', 'EUR/USD', 'fx', None)]),
    ('cmd', 'Commodities', [
        ('GC=F', 'Gold', 'px', None), ('SI=F', 'Silver', 'px', None), ('CL=F', 'Crude Oil (WTI)', 'px', None),
        ('BZ=F', 'Brent Crude', 'px', None), ('NG=F', 'Natural Gas', 'px', None), ('HG=F', 'Copper', 'px', None)]),
    ('crypto', 'Crypto', [
        ('BTC-USD', 'Bitcoin', 'cry', None), ('ETH-USD', 'Ethereum', 'cry', None), ('SOL-USD', 'Solana', 'cry', None),
        ('XRP-USD', 'XRP', 'cry', None)]),
]
REQUIRED_US = 10  # the US group must have at least this many tiles (of 14) or the file is not replaced
RANGE_GROUPS = None  # NB-128: every group's tiles carry all 11 ranges (1H, 1D, 3D, 5D, 1W, 1M, 3M, 6M, 12M, YTD, ALL-TIME)
MAX_R = 48  # most points kept per range sparkline


def get_json(url: str, tries: int = 3):
    last = None
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=25) as r:
                return json.loads(r.read().decode('utf-8', 'replace'))
        except Exception as e:  # noqa: BLE001
            last = e
            time.sleep(1.2 * (i + 1))
    raise RuntimeError(str(last))


def _thin(vals, n):
    if len(vals) <= n:
        return list(vals)
    step = (len(vals) - 1) / (n - 1)
    return [vals[int(round(i * step))] for i in range(n)]


def _local_date(ts: int, off: int) -> str:
    return dt.datetime.fromtimestamp(ts + off, dt.timezone.utc).strftime('%Y-%m-%d')


def _months_back(ymd: str, n: int) -> str:
    y, m, d = int(ymd[:4]), int(ymd[5:7]), int(ymd[8:10])
    m -= n
    while m < 1:
        m += 12
        y -= 1
    last = (dt.date(y + (m == 12), (m % 12) + 1, 1) - dt.timedelta(days=1)).day
    return '%04d-%02d-%02d' % (y, m, min(d, last))


def _bars(sym: str, rng: str, interval: str):
    u = 'https://query1.finance.yahoo.com/v8/finance/chart/' + urllib.parse.quote(sym) + '?range=%s&interval=%s' % (rng, interval)
    res = get_json(u)['chart']['result'][0]
    ts = res.get('timestamp') or []
    cl = ((res.get('indicators') or {}).get('quote') or [{}])[0].get('close') or []
    return [(int(t), float(c)) for t, c in zip(ts, cl) if c is not None and c > 0], res.get('meta') or {}


def _pack(base, window, last_px, dig):
    """One range: the value at the start of the range (base) and the closes inside it, ending on the live price."""
    ser = [base] + [c for _, c in window]
    ser[-1] = last_px
    return {'b': round(base, dig), 's': [round(v, dig) for v in _thin(ser, MAX_R)]}


def fetch_ranges(sym: str, pts5, t_px: int, px: float, off: int, dig: int, prev: float = None):
    """1H, 1D, 3D, 5D, 1W, 1M, 3M, 6M, 12M, YTD and ALL-TIME for one symbol, all from the same free Yahoo chart endpoint.
    Every range is {b: value at the start of the range, s: closes through the latest price}; the app computes change and percent from b and the price.
    A range that cannot be built is left out (the app then says so), never filled in."""
    out = {}
    # 1H: the last 60 minutes of the 5-minute bars already fetched (the last hour of the latest session when the market is closed)
    t_end = max(pts5[-1][0], t_px) if pts5 and pts5[-1][0] >= t_px - 1800 else (pts5[-1][0] if pts5 else t_px)
    win = [(t, c) for t, c in pts5 if t > t_end - 3600]
    before = [c for t, c in pts5 if t <= t_end - 3600]
    if len(win) >= 2:
        out['1H'] = _pack(before[-1] if before else win[0][1], win, px, dig)
    # 1D: the latest session's own bars, measured from the previous close
    if pts5 and len(pts5) >= 2:
        base1d = prev if (prev and prev > 0) else pts5[0][1]
        out['1D'] = _pack(base1d, list(pts5), px, dig)
    # 5D and 1W: hourly bars over the last month
    try:
        hb, _ = _bars(sym, '1mo', '60m')
        hb = [(t, c) for t, c in hb if t <= t_px + 600]
        if hb:
            days = sorted({_local_date(t, off) for t, _ in hb})
            d5 = days[-5:][0] if len(days) >= 5 else days[0]
            w5 = [(t, c) for t, c in hb if _local_date(t, off) >= d5]
            b5 = [c for t, c in hb if _local_date(t, off) < d5]
            if len(w5) >= 2:
                out['5D'] = _pack(b5[-1] if b5 else w5[0][1], w5, px, dig)
            w1 = [(t, c) for t, c in hb if t > t_px - 7 * 86400]
            b1 = [c for t, c in hb if t <= t_px - 7 * 86400]
            if len(w1) >= 2 and b1:
                out['1W'] = _pack(b1[-1], w1, px, dig)
            # 3D: the last 3 trading days of hourly bars
            d3 = days[-3:][0] if len(days) >= 3 else days[0]
            w3 = [(t, c) for t, c in hb if _local_date(t, off) >= d3]
            b3 = [c for t, c in hb if _local_date(t, off) < d3]
            if len(w3) >= 2:
                out['3D'] = _pack(b3[-1] if b3 else w3[0][1], w3, px, dig)
    except Exception:  # noqa: BLE001
        pass
    # 1M ... YTD: daily closes (2 years, so the 12M start day always has a close on or before it)
    try:
        db, _ = _bars(sym, '2y', '1d')
        day = [(_local_date(t, off), c) for t, c in db]
        today = _local_date(t_px, off)
        day = [(d, c) for d, c in day if d < today] + [(today, px)]
        starts = {'1M': _months_back(today, 1), '3M': _months_back(today, 3), '6M': _months_back(today, 6),
                  '12M': _months_back(today, 12), 'YTD': today[:4] + '-01-01'}
        for k, start in starts.items():
            w = [(d, c) for d, c in day if d >= start]
            b = [c for d, c in day if d <= start and d < today]
            if len(w) >= 2 and (b or k == '12M'):
                out[k] = _pack(b[-1] if b else w[0][1], w, px, dig)
    except Exception:  # noqa: BLE001
        pass
    # ALL-TIME: weekly closes over the full available history
    try:
        wb, _ = _bars(sym, 'max', '1wk')
        wb = [(t, c) for t, c in wb if t <= t_px + 86400]
        if len(wb) >= 2:
            out['ALL-TIME'] = _pack(wb[0][1], wb, px, dig)
    except Exception:  # noqa: BLE001
        pass
    return out


def _last_session(sym: str, t_px: int, off: int):
    """5-minute bars of the latest local trading day up to t_px, and the last price of the day before it (fallback when range=1d has no bars yet)."""
    try:
        res = get_json('https://query1.finance.yahoo.com/v8/finance/chart/' + urllib.parse.quote(sym) + '?range=5d&interval=5m')['chart']['result'][0]
    except Exception:  # noqa: BLE001
        return [], None
    ts = res.get('timestamp') or []
    cl = ((res.get('indicators') or {}).get('quote') or [{}])[0].get('close') or []
    pts = [(int(t), float(c)) for t, c in zip(ts, cl) if c is not None and c > 0 and int(t) <= t_px]
    if not pts:
        return [], None
    last = _local_date(pts[-1][0], off)
    before = [p for p in pts if _local_date(p[0], off) < last]
    return [p for p in pts if _local_date(p[0], off) == last], (before[-1][1] if before else None)


def fetch_one(sym: str, ranges: bool = False):
    u = 'https://query1.finance.yahoo.com/v8/finance/chart/' + urllib.parse.quote(sym) + '?range=1d&interval=5m'
    res = get_json(u)['chart']['result'][0]
    meta = res.get('meta') or {}
    ts = res.get('timestamp') or []
    cl = ((res.get('indicators') or {}).get('quote') or [{}])[0].get('close') or []
    pts = [(int(t), float(c)) for t, c in zip(ts, cl) if c is not None and c > 0]
    px = meta.get('regularMarketPrice')
    t_px = meta.get('regularMarketTime')
    prev = meta.get('chartPreviousClose') or meta.get('previousClose')
    if px is None and pts:
        px, t_px = pts[-1][1], pts[-1][0]
    if px is None or not prev or prev <= 0 or not t_px:
        raise RuntimeError('no price or previous close')
    px, prev = float(px), float(prev)
    if len(pts) < 2:
        # Futures, commodities and the dollar index return no 1-day bars while their next session has not opened yet
        # (weekends and the daily break): keep the price and change from above and draw the sparkline from the last
        # session's 5-minute bars instead.
        pts, prev0 = _last_session(sym, int(t_px), int(meta.get('gmtoffset') or 0))
        # The 1-day "previous close" now points at the session that has not opened yet. Use Yahoo's own change for the
        # last session when it is there, else the prior day's last price.
        chg = meta.get('regularMarketChangePercent')
        if isinstance(chg, (int, float)) and -50 < chg < 100:
            prev = px / (1 + chg / 100.0)
        elif prev0:
            prev = prev0
    if len(pts) < 2:
        raise RuntimeError('no intraday bars')
    # Weekend / holiday: futures and commodities can report a "previous close" equal to the last price while
    # Yahoo's own regularMarketChangePercent still carries the last session's move. Use that move for the 1D change.
    chg1 = meta.get('regularMarketChangePercent')
    if abs(prev - px) < 1e-9 and isinstance(chg1, (int, float)) and 0 < abs(chg1) < 50:
        prev = px / (1 + chg1 / 100.0)
    series = [c for _, c in pts]
    if len(series) > MAX_SPARK:  # thin evenly, keep the last bar
        step = (len(series) - 1) / (MAX_SPARK - 1)
        series = [series[int(round(i * step))] for i in range(MAX_SPARK)]
    dig = 4 if px < 10 and meta.get('instrumentType') == 'CURRENCY' else 2
    rg = fetch_ranges(sym, pts, int(t_px), px, int(meta.get('gmtoffset') or 0), dig, prev) if ranges else {}
    q = {
        'price': round(px, dig), 'prev': round(prev, dig), 'change': round(px - prev, dig),
        'pct': round((px / prev - 1) * 100, 2),
        'asOf': dt.datetime.fromtimestamp(int(t_px), dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'spark': [round(v, dig) for v in series],
        'sparkFrom': dt.datetime.fromtimestamp(pts[0][0], dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'tz': meta.get('exchangeTimezoneName') or '',
    }
    if rg:
        q['rg'] = rg
    return q



def fetch_tbill():
    """Latest U.S. Treasury bill rates (public domain, free, no key), or None. Same file and fields as scripts/refresh-data.py.
    Treasury sends no CORS header, so a browser cannot read it; this job can, and ships the rates inside markets-strip.json."""
    import csv, io
    y = dt.date.today().year
    for year in (y, y - 1):
        try:
            url = ('https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/%d/all'
                   '?type=daily_treasury_bill_rates&field_tdr_date_value=%d&page&_format=csv' % (year, year))
            req = urllib.request.Request(url, headers={'User-Agent': 'ApolloQLabs markets refresh', 'Accept-Encoding': 'identity'})
            with urllib.request.urlopen(req, timeout=30) as r:
                rows = list(csv.DictReader(io.StringIO(r.read().decode())))
        except Exception:
            return None
        if rows:
            r0 = rows[0]
            try:
                m, d, yy = r0['Date'].split('/')
                rates = {w: float(r0['%s WEEKS COUPON EQUIVALENT' % w]) for w in ['4', '8', '13', '26', '52'] if r0.get('%s WEEKS COUPON EQUIVALENT' % w)}
            except Exception:
                return None
            if '13' in rates:
                return {'date': '%s-%s-%s' % (yy, m, d), 'source': 'U.S. Department of the Treasury', 'basis': 'coupon equivalent', 'rates': rates}
    return None


def main() -> int:
    syms = sorted({s for _, _, items in GROUPS for s, *_ in items})
    ranged = {s for gid, _, items in GROUPS for s, *_ in items}
    out, bad = {}, {}
    with ThreadPoolExecutor(max_workers=6) as ex:
        for sym, fut in [(s, ex.submit(fetch_one, s, s in ranged)) for s in syms]:
            try:
                out[sym] = fut.result()
            except Exception as e:  # noqa: BLE001
                bad[sym] = str(e)
    groups = []
    for gid, label, items in GROUPS:
        tiles = []
        for sym, name, kind, tick in items:
            q = out.get(sym)
            if not q:
                continue
            t = {'sym': sym, 'name': name, 'kind': kind}
            if tick:
                t['ticker'] = tick
            t.update(q)
            tiles.append(t)
        if tiles:
            groups.append({'id': gid, 'label': label, 'items': tiles})
    us = next((g for g in groups if g['id'] == 'us'), None)
    if not us or len(us['items']) < REQUIRED_US:
        print('markets-strip: too few US tiles; leaving the existing file alone. Failed: ' + json.dumps(bad), file=sys.stderr)
        return 2
    now = dt.datetime.now(dt.timezone.utc)
    doc = {
        'built': now.strftime('%Y-%m-%dT%H:%M:%SZ'),
        'source': 'Yahoo Finance chart data (free, no key). Quotes are delayed about 15 minutes; futures and crypto follow their own venues.',
        'groups': groups,
    }
    tb = fetch_tbill()
    if tb: doc['tbill'] = tb
    text = json.dumps(doc, separators=(',', ':'))
    os.makedirs(os.path.dirname(DST), exist_ok=True)
    with open(DST, 'w', encoding='utf-8') as f:
        f.write(text)
    if SITE_DST and os.path.isdir(os.path.dirname(SITE_DST)):
        with open(SITE_DST, 'w', encoding='utf-8') as f:
            f.write(text)
    n = sum(len(g['items']) for g in groups)
    print(f'ok: {n} tiles in {len(groups)} groups, {len(text)} bytes -> {DST}' + (f' (skipped: {", ".join(sorted(bad))})' if bad else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main())
