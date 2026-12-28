#!/usr/bin/env python3
"""
Genuinely Independent Free Backup Market Data Fetcher (Zero API Key) for ApolloQLabs.
- Markets (markets-strip.json): uses CNBC quote API (indices, futures, stocks, Europe, Asia,
  rates, FX, commodities) + Coinbase Exchange 24h /stats (with Kraken Ticker fallback) for crypto.
  Computes real 1-day prev/change/pct, writes ISO-8601 UTC asOf timestamps, and updates the
  trailing point of existing spark and rg ranges so no field is left stale.
- VIX (vix.json): uses CNBC .VIX quote (independent of Cboe VIX_History.csv used by fetch-vix.py).
Usage:
  python3 fetch-backup.py --markets
  python3 fetch-backup.py --vix
  python3 fetch-backup.py --markets --vix
"""
import argparse
import datetime as dt
import json
import pathlib
import re
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

# Symbols where CNBC maps to a different instrument or contract than the primary Yahoo feed — skip to avoid skew
SKIP_SYMBOLS = {"^IRX", "BZ=F", "NG=F"}

# Map Yahoo symbols in markets-strip.json -> CNBC symbols
CNBC_MAP = {
    "^GSPC": ".SPX", "^DJI": ".DJI", "^NDX": ".NDX", "^IXIC": ".IXIC", "^RUT": ".RUT",
    "ES=F": "@SP.1", "YM=F": "@DJ.1", "NQ=F": "@ND.1",
    "CL=F": "@CL.1", "GC=F": "@GC.1", "SI=F": "@SI.1", "HG=F": "@HG.1",
    "^FTSE": ".FTSE", "^GDAXI": ".GDAXI", "^FCHI": ".FCHI", "^STOXX50E": ".STOXX50E", "^IBEX": ".IBEX",
    "^N225": ".N225", "^HSI": ".HSI", "000001.SS": ".SSEC", "^KS11": ".KS11", "^AXJO": ".AXJO",
    "^FVX": "US5Y", "^TNX": "US10Y", "^TYX": "US30Y",
    "DX-Y.NYB": ".DXY", "EURUSD=X": "EUR=",
}

KRAKEN_MAP = {
    "BTC-USD": "XBTUSD",
    "ETH-USD": "ETHUSD",
    "SOL-USD": "SOLUSD",
    "XRP-USD": "XRPUSD",
}

VIX_ZONES = [
    {"id": "calm", "label": "Calm / complacent", "min": 0, "max": 12},
    {"id": "normal", "label": "Normal", "min": 12, "max": 20},
    {"id": "elevated", "label": "Elevated fear", "min": 20, "max": 30},
    {"id": "high", "label": "High fear", "min": 30, "max": None},
]


def _parse_num(v):
    if v is None:
        return None
    s = str(v).strip().replace(",", "").replace("%", "")
    if not s or s.upper() in ("UNCH", "N/A", "NA", "--"):
        return 0.0 if s.upper() == "UNCH" else None
    try:
        return float(s)
    except ValueError:
        return None


def _parse_cnbc_iso(ts_str):
    now_iso = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    if not ts_str:
        return now_iso
    s = str(ts_str).strip()
    if re.match(r"^\d{4}-\d{2}-\d{2}$", s):
        return s + "T21:00:00Z"
    # e.g. 2026-12-27T22:18:34.000-0500
    m = re.match(r"^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.\d+)?([+-]\d{2})(\d{2})$", s)
    if m:
        try:
            d = dt.datetime.fromisoformat(f"{m.group(1)}{m.group(2)}:{m.group(3)}")
            return d.astimezone(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
        except Exception:
            pass
    return now_iso


def fetch_cnbc_batch(cnbc_syms):
    out = {}
    batch_size = 24
    for i in range(0, len(cnbc_syms), batch_size):
        chunk = cnbc_syms[i : i + batch_size]
        sym_str = "|".join(chunk)
        url = (
            "https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol"
            f"?symbols={urllib.parse.quote(sym_str, safe='|.@=')}"
            "&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json&events=1"
        )
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=12) as r:
            j = json.loads(r.read().decode("utf-8", "ignore"))
        rows = (j.get("FormattedQuoteResult") or {}).get("FormattedQuote") or []
        if isinstance(rows, dict):
            rows = [rows]
        for q in rows:
            sym = q.get("symbol")
            last = _parse_num(q.get("last"))
            if not sym or last is None or last <= 0:
                continue
            chg = _parse_num(q.get("change"))
            pct = _parse_num(q.get("change_pct"))
            prev = _parse_num(q.get("previous_day_closing"))
            # On holidays/closed sessions CNBC sometimes sets previous_day_closing == last while keeping true 1d change
            if chg is not None and (prev is None or (abs(prev - last) < 1e-6 and abs(chg) > 1e-6)):
                prev = round(last - chg, 4)
            if prev is None or prev <= 0:
                prev = last
            if chg is None:
                chg = round(last - prev, 4)
            if pct is None:
                pct = round((chg / prev) * 100.0, 2) if prev else 0.0
            out[sym] = {
                "price": last,
                "prev": prev,
                "change": round(chg, 4),
                "pct": round(pct, 2),
                "open": _parse_num(q.get("open")),
                "high": _parse_num(q.get("high")),
                "low": _parse_num(q.get("low")),
                "yrhi": _parse_num(q.get("yrhiprice")),
                "yrlo": _parse_num(q.get("yrloprice")),
                "asOf": _parse_cnbc_iso(q.get("last_time")),
                "rawTime": str(q.get("last_time") or ""),
            }
    return out


def fetch_crypto_24h(sym):
    now_iso = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    # Primary crypto backup: Coinbase Exchange 24h /stats
    try:
        url = f"https://api.exchange.coinbase.com/products/{urllib.parse.quote(sym)}/stats"
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=8) as r:
            d = json.loads(r.read().decode("utf-8", "ignore"))
        last = float(d["last"])
        op = float(d["open"])
        chg = round(last - op, 4)
        pct = round((chg / op) * 100.0, 2) if op else 0.0
        return {"price": last, "prev": op, "change": chg, "pct": pct, "asOf": now_iso}
    except Exception:
        pass
    # Secondary crypto backup: Kraken public Ticker
    kpair = KRAKEN_MAP.get(sym)
    if kpair:
        url = f"https://api.kraken.com/0/public/Ticker?pair={kpair}"
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=8) as r:
            res = (json.loads(r.read().decode("utf-8", "ignore")).get("result") or {})
        if res:
            rec = next(iter(res.values()))
            last = float(rec["c"][0])
            op = float(rec["o"])
            chg = round(last - op, 4)
            pct = round((chg / op) * 100.0, 2) if op else 0.0
            return {"price": last, "prev": op, "change": chg, "pct": pct, "asOf": now_iso}
    return None


def _digits_for(item):
    k = item.get("kind")
    if k == "fx":
        return 4
    if k == "yld":
        return 3
    if k == "cry" and (item.get("price") or 0) < 10:
        return 4
    return 2


def update_markets_strip(out_path):
    p = pathlib.Path(out_path)
    if not p.exists():
        raise RuntimeError(f"{p} does not exist; cannot preserve markets-strip.json schema.")
    data = json.loads(p.read_text(encoding="utf-8"))

    cnbc_targets = []
    crypto_targets = []
    for grp in data.get("groups", []):
        for item in grp.get("items", []):
            sym = item.get("sym")
            if not sym or sym in SKIP_SYMBOLS:
                continue
            if item.get("kind") == "cry" or sym.endswith("-USD"):
                crypto_targets.append((item, sym))
            else:
                csym = CNBC_MAP.get(sym, sym)
                cnbc_targets.append((item, sym, csym))

    cnbc_quotes = fetch_cnbc_batch(sorted(set(c for _, _, c in cnbc_targets)))
    updated = 0

    def apply_quote(item, q):
        dig = _digits_for(item)
        px = round(q["price"], dig)
        prev = round(q["prev"], dig)
        # On closed/holiday sessions (e.g. ^GDAXI, ^FCHI, ^STOXX50E), CNBC sets prev == last (UNCH / 0.0%).
        # Preserve the existing prior close when the session price hasn't moved and existing prev is distinct.
        if abs(prev - px) < 1e-6:
            ex_px = _parse_num(item.get("price"))
            ex_prev = _parse_num(item.get("prev"))
            if ex_px is not None and ex_prev is not None and abs(ex_px - px) < 1e-4 and ex_prev > 0 and abs(ex_prev - px) > 1e-6:
                prev = round(ex_prev, dig)
        chg = round(px - prev, dig)
        pct = round((chg / prev) * 100.0, 2) if prev else 0.0
        item["price"] = px
        item["prev"] = prev
        item["change"] = chg
        item["pct"] = pct
        item["asOf"] = q["asOf"]
        # Keep spark and rg trailing point consistent with live price rather than leaving stale closes
        if isinstance(item.get("spark"), list) and item["spark"]:
            item["spark"][-1] = px
        if isinstance(item.get("rg"), dict):
            for rk, rv in item["rg"].items():
                if isinstance(rv, dict) and isinstance(rv.get("s"), list) and rv["s"]:
                    rv["s"][-1] = px
                    if rk == "1D":
                        rv["b"] = prev

    for item, sym, csym in cnbc_targets:
        q = cnbc_quotes.get(csym)
        if q:
            apply_quote(item, q)
            updated += 1

    for item, sym in crypto_targets:
        try:
            q = fetch_crypto_24h(sym)
        except Exception:
            q = None
        if q:
            apply_quote(item, q)
            updated += 1

    if updated < 10:
        raise RuntimeError(f"Independent backup fetched only {updated} quotes; refusing to overwrite markets-strip.json.")

    data["built"] = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    data["source"] = "CNBC quotes + Coinbase/Kraken 24h stats (independent free backup)"
    p.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    return updated


def update_vix(out_path):
    p = pathlib.Path(out_path)
    existing = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
    quotes = fetch_cnbc_batch([".VIX"])
    q = quotes.get(".VIX")
    if not q:
        raise RuntimeError("CNBC independent VIX backup (.VIX) returned no quote.")

    val = round(q["price"], 2)
    prior = round(q["prev"], 2)
    # If CNBC reports UNCH on a closed holiday and existing prior differs, preserve existing prior if same session
    session = q["rawTime"][:10] if re.match(r"^\d{4}-\d{2}-\d{2}", q["rawTime"]) else dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
    if abs(val - prior) < 1e-6 and existing.get("session") == session and existing.get("prior") is not None:
        prior = round(float(existing["prior"]), 2)
    chg = round(val - prior, 2)
    chg_pct = round((chg / prior) * 100.0, 2) if prior else 0.0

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

    out = {
        "session": session,
        "prior_session": existing.get("prior_session") or session,
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"),
        "as_of": session,
        "as_of_kind": "close",
        "source": "CNBC .VIX quote (independent free backup)",
        "value": val,
        "prior": prior,
        "change": chg,
        "change_pct": chg_pct,
        "open": round(q["open"], 2) if q.get("open") is not None else existing.get("open"),
        "high": round(q["high"], 2) if q.get("high") is not None else existing.get("high"),
        "low": round(q["low"], 2) if q.get("low") is not None else existing.get("low"),
        "year_low": round(q["yrlo"], 2) if q.get("yrlo") is not None else existing.get("year_low"),
        "year_high": round(q["yrhi"], 2) if q.get("yrhi") is not None else existing.get("year_high"),
        "year_low_date": existing.get("year_low_date"),
        "year_high_date": existing.get("year_high_date"),
        "status": status,
        "status_label": status_label,
        "zone": zone,
        "zones": VIX_ZONES,
        "term": existing.get("term"),
        "read": read_txt,
        "sources": [{"label": "CNBC .VIX quote", "url": "https://www.cnbc.com/quotes/.VIX"}],
        "errors": [],
    }
    p.write_text(json.dumps(out, indent=1) + "\n", encoding="utf-8")
    return val, session


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--markets", action="store_true", help="Update markets-strip.json from independent free backup")
    ap.add_argument("--vix", action="store_true", help="Update vix.json from independent free backup (CNBC .VIX)")
    ap.add_argument("--markets-out", default=str(ROOT / "markets-strip.json"))
    ap.add_argument("--vix-out", default=str(ROOT / "vix.json"))
    args = ap.parse_args()
    if not args.markets and not args.vix:
        args.markets = True
        args.vix = True
    if args.markets:
        n = update_markets_strip(args.markets_out)
        print(f"Updated {args.markets_out}: {n} symbols refreshed from independent backup")
    if args.vix:
        val, as_of = update_vix(args.vix_out)
        print(f"Updated {args.vix_out}: VIX={val} as_of={as_of} from independent backup")


if __name__ == "__main__":
    main()
