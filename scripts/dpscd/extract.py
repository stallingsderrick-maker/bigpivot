#!/usr/bin/env python3
"""Refresh the DPSCD price benchmark data for Big Pivot.

Pulls the district's public contract feed (api2.detroitk12.org/contracts/all), keeps trades &
facilities contracts, downloads each active contract's documents, and extracts unit-price lines
(e.g. "Plow Truck with Driver  per hour  $208.00") from the text. Scanned/image PDFs are skipped.
Needs: python3, curl, pdftotext (poppler). Run from the repo root:
    python3 -I scripts/dpscd/extract.py
Writes src/data/dpscd-contracts.json and src/data/dpscd-prices.json.
"""
import json, os, re, shutil, subprocess, sys, tempfile, urllib.request, zipfile

API = "https://api2.detroitk12.org/contracts"
CATS = {
    "HVAC / mechanical": r"hvac|boiler|mechanical|chiller|heating|air cond|ventilat|temperature control",
    "Electrical / lighting": r"electric|lighting|generator|fire alarm",
    "Plumbing": r"plumb|backflow|water heater|sewer",
    "Roofing": r"roof",
    "Grounds / snow": r"snow|landscap|grounds|lawn|mowing|tree",
    "Janitorial / custodial": r"janitor|custodial|cleaning|laundry",
    "Construction / renovation": r"construct|renovat|abatement|demolition|masonry|concrete|paving|asphalt",
    "Maintenance / facilities": r"maintenance|facilit|repair|elevator|door|window|floor|paint|locksmith|glass|fence|pest",
    "Security": r"security|camera|access control|guard",
    "Staffing": r"staffing|temporary|temp labor|personnel",
    "Architecture / engineering": r"architect|engineer",
}
SKIP = re.compile(r"apple|lenovo|laptop|chromebook|computer|network|software|e-rate|cyber", re.I)
UNIT = re.compile(r"per hour|/hr|hourly|per hr|\bhour\b|\beach\b|\bea\b|per push|per cut|per bag|per ton|per day|per month|per week|per visit|per unit|per pound|\bpound\b|sq\.? ?ft|square f|\blf\b|linear|lin\.? ?ft|per yard|cubic|lump sum|per call|per trip|per load|per tree|per acre|per stall|per room", re.I)
NOISE = re.compile(r"insurance|liability|coverage|aggregate|not[- ]to[- ]exceed|bond|limit|penalt|liquidated|occurrence|umbrella|workers.? comp|million|total contract|indemn", re.I)
MONEY = re.compile(r"\$\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)")


def cat_for(descr):
    if SKIP.search(descr):
        return None
    for c, p in CATS.items():
        if re.search(p, descr, re.I):
            return c
    return None


def fetch(url, path):
    r = subprocess.run(["curl", "-sL", "-m", "120", "-o", path, "-w", "%{http_code}", url], capture_output=True, text=True)
    return r.stdout.strip() == "200"


def texts_from(path, work):
    """Text of the downloaded document (a PDF, or a zip of PDFs)."""
    pdfs, out = [], []
    if zipfile.is_zipfile(path):
        with zipfile.ZipFile(path) as z:
            for n in z.namelist():
                if n.lower().endswith(".pdf") and ".." not in n and not n.startswith("/"):
                    dest = os.path.join(work, os.path.basename(n))
                    with z.open(n) as src, open(dest, "wb") as dst:
                        shutil.copyfileobj(src, dst)
                    pdfs.append(dest)
    else:
        pdfs.append(path)
    for p in pdfs:
        t = p + ".txt"
        try:
            subprocess.run(["pdftotext", "-layout", p, t], capture_output=True, timeout=180)
        except subprocess.TimeoutExpired:
            continue
        if os.path.exists(t):
            out.append(open(t, errors="ignore").read())
    return out


def price_lines(text):
    lines = text.splitlines()
    items = []
    for i, ln in enumerate(lines):
        if "$" not in ln or NOISE.search(ln):
            continue
        amounts = [float(a.replace(",", "")) for a in MONEY.findall(ln)]
        amounts = [a for a in amounts if 0 < a < 500000]
        if not amounts:
            continue
        ctx = " ".join(x.strip() for x in lines[max(0, i - 1):i + 1])
        unit_m = UNIT.search(ln) or UNIT.search(ctx)
        label = MONEY.sub(" ", ln)
        label = re.sub(r"^\s*[A-Z0-9]{1,3}[.)]\s+", "", label)
        label = re.sub(r"\s{2,}", " · ", label.strip(" ·\t-"))[:180]
        if len(re.sub(r"[^A-Za-z]", "", label)) < 4:
            continue
        if not unit_m and len(amounts) < 3:
            continue  # keep rate tables (several $ columns) even without a unit word
        items.append({"item": label, "unit": unit_m.group(0).lower() if unit_m else "see columns", "prices": amounts[:6]})
    seen, uniq = set(), []
    for it in items:
        k = (it["item"], tuple(it["prices"]))
        if k not in seen:
            seen.add(k)
            uniq.append(it)
    return uniq[:80]


def main():
    rows = json.load(urllib.request.urlopen(f"{API}/all", timeout=60))
    contracts = []
    for r in rows:
        c = cat_for(r.get("DESCR") or "")
        if c:
            contracts.append({"id": r["CNTRCT_ID"], "vendor": r["NAME1"], "descr": r["DESCR"], "max": r.get("AMT_CNTRCT_MAX") or 0,
                              "begin": r.get("BEGIN_DT"), "expire": r.get("EXPIRE_DT"), "city": r.get("CITY"), "category": c})
    active = [c for c in contracts if (c["expire"] or "") >= "2025-07-01"]
    prices, seen_ids = [], set()
    for c in active:
        base = c["id"].split(" ")[0]  # "21-0115 FY26" -> "21-0115"
        if base in seen_ids or base.startswith("PO"):
            continue
        seen_ids.add(base)
        work = tempfile.mkdtemp(prefix="dpscd-")
        try:
            doc = os.path.join(work, "doc")
            if not fetch(f"{API}/download/{base}", doc):
                print("skip (download)", base, file=sys.stderr)
                continue
            found = []
            for t in texts_from(doc, work):
                found += price_lines(t)
            for it in found:
                prices.append({**it, "contract": base, "vendor": c["vendor"], "descr": c["descr"], "category": c["category"], "begin": c["begin"], "expire": c["expire"]})
            print(f"{base:10} {len(found):3} price lines  {c['descr'][:50]}", file=sys.stderr, flush=True)
        finally:
            shutil.rmtree(work, ignore_errors=True)
    os.makedirs("src/data", exist_ok=True)
    json.dump({"source": f"{API}/all", "contracts": contracts}, open("src/data/dpscd-contracts.json", "w"))
    json.dump({"source": f"{API}/download/<id>", "prices": prices}, open("src/data/dpscd-prices.json", "w"))
    print(f"contracts {len(contracts)} (active {len(active)}), price lines {len(prices)}", file=sys.stderr)


if __name__ == "__main__":
    main()
