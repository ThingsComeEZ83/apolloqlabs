#!/usr/bin/env python3
"""CFTC Commitments of Traders (PREVIEW dataset) -> data/cot.json.
Source: CFTC Public Reporting Environment (Socrata), Legacy futures-only report, dataset 6dca-aqww
(publicreporting.cftc.gov/resource/6dca-aqww.json). U.S. government data, public domain, no key (unauthenticated requests
share a per-IP throttle; this makes one request a run). Data is as of Tuesday, released Friday 3:30 PM ET.
Markets: E-mini S&P 500 (CME, code 13874A) and VIX futures (CBOE Futures Exchange, code 1170E1). Keeps the last WEEKS weeks (default 26).
Usage: python3 scripts/fetch-cot.py [out.json] [--weeks N]. Old file kept on failure (exit 1)."""

import json, os, sys, time, urllib.request, urllib.error, datetime, pathlib, tempfile
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36 ApolloQLabs-data/1.0'
def get(url, headers=None, timeout=25, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=dict({'User-Agent': UA, 'Accept': '*/*'}, **(headers or {})))
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            if e.code in (403, 404): return e.code, b''
            last = e
        except Exception as e:
            last = e
        time.sleep(2 * (i + 1))
    raise RuntimeError('fetch failed: %s (%s)' % (url, last))
def write_json(path, obj):
    path = pathlib.Path(path); path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(path.parent), prefix='.' + path.name + '.')
    with os.fdopen(fd, 'w') as f: json.dump(obj, f, separators=(',', ':'))
    os.chmod(tmp, 0o644)
    os.replace(tmp, path)
def now_utc(): return datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat().replace('+00:00', 'Z')

import urllib.parse
MARKETS = {'13874A': ('es', 'E-mini S&P 500 futures'), '1170E1': ('vix', 'VIX futures')}
def i(v):
    try: return int(float(v))
    except (TypeError, ValueError): return 0
def row(r):
    ncl, ncs, cl, cs, sl, ss = (i(r.get(k)) for k in ('noncomm_positions_long_all', 'noncomm_positions_short_all', 'comm_positions_long_all',
                                                      'comm_positions_short_all', 'nonrept_positions_long_all', 'nonrept_positions_short_all'))
    return {'d': (r.get('report_date_as_yyyy_mm_dd') or '')[:10], 'oi': i(r.get('open_interest_all')),
            'ncL': ncl, 'ncS': ncs, 'ncNet': ncl - ncs, 'ncSpread': i(r.get('noncomm_postions_spread_all')),
            'cL': cl, 'cS': cs, 'cNet': cl - cs, 'sL': sl, 'sS': ss, 'sNet': sl - ss}
def build(raw, weeks):
    out = {}
    for code, (key, label) in MARKETS.items():
        rs = sorted([row(r) for r in raw if (r.get('cftc_contract_market_code') or '').strip() == code], key=lambda x: x['d'], reverse=True)[:weeks]
        if not rs: raise RuntimeError('no rows for ' + code)
        name = next((r.get('market_and_exchange_names') for r in raw if (r.get('cftc_contract_market_code') or '').strip() == code), label)
        out[key] = {'code': code, 'label': label, 'market': name, 'weeks': rs}
    return out
def main(argv):
    out_path = 'data/cot.json'; weeks = 26; a = list(argv)
    while a:
        x = a.pop(0)
        if x == '--weeks': weeks = int(a.pop(0))
        else: out_path = x
    q = urllib.parse.urlencode({'$where': "cftc_contract_market_code in('13874A','1170E1')", '$order': 'report_date_as_yyyy_mm_dd DESC', '$limit': str(weeks * 2 + 10)})
    st, body = get('https://publicreporting.cftc.gov/resource/6dca-aqww.json?' + q, {'Accept': 'application/json'})
    if st != 200: raise RuntimeError('CFTC HTTP %s' % st)
    m = build(json.loads(body), weeks)
    write_json(out_path, {'v': 1, 'source': 'CFTC Commitments of Traders, Legacy futures-only report (cftc.gov)', 'fetchedAt': now_utc(), 'markets': m})
    print('cot: es %s (%d wks), vix %s (%d wks) -> %s' % (m['es']['weeks'][0]['d'], len(m['es']['weeks']), m['vix']['weeks'][0]['d'], len(m['vix']['weeks']), out_path))
if __name__ == '__main__':
    try: main(sys.argv[1:])
    except Exception as e: print('cot: FAILED, old file kept:', e, file=sys.stderr); sys.exit(1)
