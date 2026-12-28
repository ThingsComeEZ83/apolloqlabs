#!/usr/bin/env python3
"""
Free Backup Market Data Fetcher (Zero API Key) for ApolloQLabs.
Updates markets-strip.json (from Yahoo Finance query2 backup host + Coinbase free public spot API
for crypto) and/or vix.json (from Cboe official VIX_History.csv) in their EXACT schemas.
Usage:
  python3 fetch-backup.py --markets
  python3 fetch-backup.py --vix
  python3 fetch-backup.py --markets --vix
"""
import argparse
import concurrent.futures
import datetime as dt
import json
import pathlib
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

VIX_ZONES = [
    {"id": "calm", "label": "Calm / complacent", "min": 0, "max": 12},
    {"id": "normal", "label": "Normal", "min": 12, "max": 20},
    {"id": "elevated", "label": "Elevated fear", "min": 20, "max": 30},
    {"id": "high", "label": "High fear", "min": 30, "max": None},
]


def fetch_coinbase_spot(sym):
    url = f"https://api.coinbase.com/v2/prices/{urllib.parse.quote(sym)}/spot"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=6) as r:
        data = json.loads(r.read().decode("utf-8", "ignore"))
    amt = float(data["data"]["amount"])
    return {
        "price": round(amt, 2),
        "prev": None,
        "asOf": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"),
    }


def fetch_yahoo_q2_quote(sym):
    enc = urllib.parse.quote(sym, safe="")
    url = f"https://query2.finance.yahoo.com/v8/finance/chart/{enc}?range=5d&interval=1d"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=7) as r:
        data = json.loads(r.read().decode("utf-8", "ignore"))
    res = (data.get("chart") or {}).get("result") or []
    if not res:
        return None
    meta = res[0].get("meta") or {}
    price = meta.get("regularMarketPrice")
    prev = meta.get("chartPreviousClose") or meta.get("previousClose")
    ts = meta.get("regularMarketTime")
    if price is None:
        return None
    as_of = dt.datetime.fromtimestamp(ts, tz=dt.timezone.utc).strftime("%Y-%m-%d") if ts else dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
    return {
        "price": round(float(price), 4),
        "prev": float(prev) if prev is not None else None,
        "asOf": as_of,
    }


def update_markets_strip(out_path):
    p = pathlib.Path(out_path)
    if not p.exists():
        raise RuntimeError(f"{p} does not exist; cannot preserve markets-strip.json schema.")
    data = json.loads(p.read_text(encoding="utf-8"))
    targets = []
    for grp in data.get("groups", []):
        for item in grp.get("items", []):
            sym = item.get("sym") or item.get("ticker")
            if sym:
                targets.append((item, sym))

    def _job(pair):
        item, sym = pair
        try:
            q = fetch_yahoo_q2_quote(sym)
            if q:
                return item, q
        except Exception:
            pass
        if sym in ("BTC-USD", "ETH-USD"):
            try:
                return item, fetch_coinbase_spot(sym)
            except Exception:
                pass
        return item, None

    updated = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        for item, q in ex.map(_job, targets):
            if q:
                prev = q["prev"] if q["prev"] is not None else item.get("price")
                item["price"] = q["price"]
                if prev and isinstance(prev, (int, float)) and prev > 0:
                    item["change"] = round(q["price"] - prev, 4)
                    item["pct"] = round(((q["price"] - prev) / prev) * 100, 2)
                item["asOf"] = q["asOf"]
                updated += 1
    if updated == 0:
        raise RuntimeError("Backup fetcher retrieved 0 quotes; refusing to overwrite markets-strip.json.")
    data["built"] = dt.datetime.now(dt.timezone.utc).isoformat().replace("+00:00", "Z")
    data["source"] = "Yahoo Finance query2 + Coinbase spot (free backup)"
    p.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    return updated


def fetch_cboe_vix_latest(existing=None):
    url = "https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=12) as r:
        lines = r.read().decode("utf-8", "ignore").strip().splitlines()
    if len(lines) < 3:
        raise RuntimeError("Cboe VIX_History.csv returned too few rows.")
    hdr = lines[0].split(",")
    rows = [dict(zip(hdr, ln.split(","))) for ln in lines[1:] if ln.strip()]
    prev = rows[-2]
    curr = rows[-1]

    def fmt_date(s):
        if "/" in s:
            m, d, y = s.split("/")
            return f"{int(y):04d}-{int(m):02d}-{int(d):02d}"
        return s

    session = fmt_date(curr["DATE"])
    prior_session = fmt_date(prev["DATE"])
    val = round(float(curr["CLOSE"]), 2)
    prior = round(float(prev["CLOSE"]), 2)
    open_v = round(float(curr["OPEN"]), 2)
    high_v = round(float(curr["HIGH"]), 2)
    low_v = round(float(curr["LOW"]), 2)
    chg = round(val - prior, 2)
    chg_pct = round((chg / prior) * 100, 2) if prior else 0.0

    recent = rows[-252:]
    yr_low_row = min(recent, key=lambda r: float(r["LOW"]))
    yr_high_row = max(recent, key=lambda r: float(r["HIGH"]))

    if val < 12:
        zone, status, status_label = "calm", "green", "Calm"
        read_txt = f"At {val:.2f}, the VIX is in its calm zone. Option premiums are relatively inexpensive."
    elif val < 20:
        zone, status, status_label = "normal", "green", "Normal"
        read_txt = f"At {val:.2f}, the VIX is in its normal zone. Option prices are near typical levels — neither unusually cheap nor unusually expensive."
    elif val < 30:
        zone, status, status_label = "elevated", "yellow", "Elevated"
        read_txt = f"At {val:.2f}, the VIX is in its elevated zone. Expected moves are wider and option premiums are richer."
    else:
        zone, status, status_label = "high", "red", "High fear"
        read_txt = f"At {val:.2f}, the VIX is in its high-fear zone. Keep defined-risk sizing smaller."

    return {
        "session": session,
        "prior_session": prior_session,
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat().replace("+00:00", "Z"),
        "as_of": session,
        "as_of_kind": "close",
        "source": "Cboe Volatility Index (VIX) official daily history (free backup)",
        "value": val,
        "prior": prior,
        "change": chg,
        "change_pct": chg_pct,
        "open": open_v,
        "high": high_v,
        "low": low_v,
        "year_low": round(float(yr_low_row["LOW"]), 2),
        "year_high": round(float(yr_high_row["HIGH"]), 2),
        "year_low_date": fmt_date(yr_low_row["DATE"]),
        "year_high_date": fmt_date(yr_high_row["DATE"]),
        "status": status,
        "status_label": status_label,
        "zone": zone,
        "zones": VIX_ZONES,
        "term": (existing or {}).get("term"),
        "read": read_txt,
        "sources": [{"label": "Cboe VIX daily prices", "url": url}],
        "errors": [],
    }


def update_vix(out_path):
    p = pathlib.Path(out_path)
    existing = json.loads(p.read_text(encoding="utf-8")) if p.exists() else None
    out = fetch_cboe_vix_latest(existing=existing)
    p.write_text(json.dumps(out, indent=1) + "\n", encoding="utf-8")
    return out["value"], out["as_of"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--markets", action="store_true", help="Update markets-strip.json from free backup")
    ap.add_argument("--vix", action="store_true", help="Update vix.json from Cboe official CSV")
    ap.add_argument("--markets-out", default=str(ROOT / "markets-strip.json"))
    ap.add_argument("--vix-out", default=str(ROOT / "vix.json"))
    args = ap.parse_args()
    if not args.markets and not args.vix:
        args.markets = True
        args.vix = True
    if args.markets:
        n = update_markets_strip(args.markets_out)
        print(f"Updated {args.markets_out}: {n} symbols refreshed")
    if args.vix:
        val, as_of = update_vix(args.vix_out)
        print(f"Updated {args.vix_out}: VIX={val} as_of={as_of}")


if __name__ == "__main__":
    main()
