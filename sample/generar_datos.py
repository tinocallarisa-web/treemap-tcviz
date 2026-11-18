# -*- coding: utf-8 -*-
"""Datos de ejemplo del Treemap (pbix de ejemplo y vídeo): Begudes Nord, empresa ficticia, ventas 2026 frente a 2025.

Las marcas, canales, subcanales y áreas son los de la demo de la cartera (datos/demo_rtm), para que las capturas sean
del mismo caso. Cada fila: área × canal × subcanal × marca, con el año actual y el anterior en columnas: no hace falta
DAX de inteligencia de tiempo ni filtro de año (sin filtro, SAMEPERIODLASTYEAR da +100 % en todo).

Casos puestos a propósito, uno por función que enseña el vídeo:
- Voltnord se lanza en 2026: sin año anterior → la tesela dice "new".
- Cafè Nord deja Catering: solo tiene año anterior → la nota "items only in the comparison period".
- Isonord en Catering · Nord i Central tiene más devoluciones que ventas → la nota de valores negativos.
- Marcas pequeñas en algunos subcanales → "Others" honesto y el carril de lo que no cabe.
- Crecimientos y caídas repartidos → el color por variación tiene verdes y rojos.

Ejecutar:  python sample/generar_datos.py   →  sample/TreemapSampleData.xlsx y .csv
"""
import csv, io, os, random
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill
from openpyxl.worksheet.table import Table, TableStyleInfo

OUT = os.path.dirname(os.path.abspath(__file__))
random.seed(2026)

AREAS = {"Barcelona": 0.50, "Sud i Ponent": 0.28, "Nord i Central": 0.22}
SUB = [  # canal, subcanal, peso
    ("Away from home", "Bars & cafés", 0.20), ("Away from home", "Restaurants", 0.11), ("Away from home", "Catering", 0.07),
    ("At home", "Supermarket", 0.29), ("At home", "Hypermarket", 0.18), ("At home", "Traditional store", 0.11),
    ("At home", "Convenience", 0.04),
]
# marca: familia, precio €/l, margen bruto, crecimiento, peso en casa, peso fuera de casa
BRANDS = {
    "Nord Cola":    ("Soft drinks",       1.60, 0.55, 0.06, 0.20, 0.17),
    "Nord":         ("Soft drinks",       1.45, 0.52, 0.03, 0.14, 0.14),
    "Nord Mixer":   ("Soft drinks",       1.90, 0.54, 0.12, 0.05, 0.12),
    "Aigua Serena": ("Water",             0.45, 0.38, 0.09, 0.24, 0.20),
    "Fruitia":      ("Juices",            1.95, 0.35, -0.10, 0.11, 0.05),
    "Isonord":      ("Sports & energy",   2.40, 0.47, 0.04, 0.05, 0.03),
    "Voltnord":     ("Sports & energy",   3.10, 0.58, None, 0.03, 0.02),
    "Tè Nord":      ("Iced tea & coffee", 2.20, 0.50, 0.18, 0.05, 0.04),
    "Cafè Nord":    ("Iced tea & coffee", 2.60, 0.44, -0.06, 0.03, 0.04),
    "Nord 0.0":     ("Alcohol-free beer", 1.80, 0.48, 0.22, 0.10, 0.19),
}
CHANNEL_MARGIN = {"Bars & cafés": 0.07, "Restaurants": 0.06, "Catering": 0.03, "Supermarket": -0.02,
                  "Hypermarket": -0.05, "Traditional store": 0.02, "Convenience": 0.05}
CHANNEL_GROWTH = {"Convenience": 0.05, "Hypermarket": -0.03, "Bars & cafés": 0.02, "Catering": -0.02}
# marcas que no se venden en un subcanal (para que no todo esté en todas partes)
ABSENT = {("Voltnord", "Restaurants"), ("Voltnord", "Catering"), ("Voltnord", "Traditional store"),
          ("Cafè Nord", "Hypermarket"), ("Tè Nord", "Catering"), ("Nord Mixer", "Convenience")}
TOTAL = 40_000_000  # ventas netas 2026, €

rows = []
for area, aw in AREAS.items():
    for ch, sub, sw in SUB:
        home = ch == "At home"
        weights = {b: (v[4] if home else v[5]) * random.uniform(0.75, 1.25) for b, v in BRANDS.items() if (b, sub) not in ABSENT}
        tot_w = sum(weights.values())
        for b, w in weights.items():
            fam, price, gm, growth, _, _ = BRANDS[b]
            ns = TOTAL * aw * sw * w / tot_w
            py = None if growth is None else ns / (1 + growth + CHANNEL_GROWTH.get(sub, 0) + random.uniform(-0.06, 0.06))
            # Cafè Nord sale de Catering en 2026: solo queda el año anterior.
            if b == "Cafè Nord" and sub == "Catering":
                py, ns = ns * 1.1, 0.0
            margin = gm + CHANNEL_MARGIN[sub] + random.uniform(-0.03, 0.03)
            ns_r = round(ns, -2)
            gm_r = round(ns * margin, -2)
            litres = round(ns / (price * random.uniform(0.93, 1.07)), -1)
            # Isonord en Catering · Nord i Central: devoluciones mayores que las ventas.
            if b == "Isonord" and sub == "Catering" and area == "Nord i Central":
                ns_r, gm_r, litres = -4_800.0, -1_900.0, -1_700.0
            rows.append({
                "Year": 2026, "Area": area, "Channel": ch, "Subchannel": sub, "Family": fam, "Brand": b,
                "Net sales": ns_r, "Net sales PY": None if py is None else round(py, -2),
                "Gross margin": gm_r, "Litres": litres,
                "Litres PY": None if py is None else round(py / price, -1),
            })

cols = list(rows[0].keys())
with io.open(os.path.join(OUT, "TreemapSampleData.csv"), "w", encoding="utf-8-sig", newline="") as f:
    w = csv.DictWriter(f, fieldnames=cols)
    w.writeheader()
    for r in rows:
        w.writerow({k: ("" if v is None else v) for k, v in r.items()})

wb = Workbook()
ws = wb.active
ws.title = "Sales"
ws.append(cols)
for r in rows:
    ws.append([r[c] for c in cols])
n = len(rows) + 1
for c in range(7, 12):
    for rr in range(2, n + 1):
        ws.cell(rr, c).number_format = "#,##0"
for i, wdt in enumerate([7, 16, 16, 18, 18, 14, 13, 13, 13, 12, 12], start=1):
    ws.column_dimensions[chr(64 + i)].width = wdt
t = Table(displayName="Sales", ref=f"A1:K{n}")
t.tableStyleInfo = TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)
ws.add_table(t)
ws.freeze_panes = "A2"

rd = wb.create_sheet("README")
LINES = [
    ("Treemap by TCViz — sample data", True),
    ("Begudes Nord is a fictitious drinks company. Net sales 2026 against 2025, by area, channel, subchannel and brand.", False),
    ("", False),
    ("Measures (Home → New measure)", True),
    ("Net sales = SUM(Sales[Net sales])", False),
    ("Net sales PY = SUM(Sales[Net sales PY])", False),
    ("Gross margin % = DIVIDE(SUM(Sales[Gross margin]), SUM(Sales[Net sales]))   — format as percentage", False),
    ("Litres = SUM(Sales[Litres])", False),
    ("", False),
    ("Optional — dynamic format string (Measure tools → Format → Dynamic):", False),
    ('Net sales (auto) = [Net sales]   with format string:  IF(ABS([Net sales]) >= 1000000, "#,0.0,,\\" M€\\"", "#,0,\\" K€\\"")', False),
    ("", False),
    ("Field wells", True),
    ("Group: Channel, then Subchannel   ·   Details: Brand   ·   Value: Net sales", False),
    ("Comparison (Pro): Net sales PY   ·   Color by measure (Pro): Gross margin %   ·   Label values (Pro): Litres", False),
    ("Small multiples (Pro): Area   ·   Tooltips: Gross margin %, Litres", False),
    ("", False),
    ("What the data shows on purpose", True),
    ("Voltnord is launched in 2026: no prior year, so its tiles say 'new'.", False),
    ("Cafè Nord leaves Catering: it only has a prior year, counted in the footnote.", False),
    ("Isonord in Catering · Nord i Central has more returns than sales: a negative value, not drawn and counted in the footnote.", False),
    ("Small brands in some subchannels go into an honest 'Others' group, and the side list names what does not fit.", False),
    ("Fruitia falls and Nord 0.0 grows: colour by the change shows both directions.", False),
]
for i, (txt, bold) in enumerate(LINES, start=1):
    c = rd.cell(i, 1, txt)
    c.font = Font(bold=bold, size=13 if i == 1 else 11)
    c.alignment = Alignment(wrap_text=False)
rd.column_dimensions["A"].width = 130
wb.save(os.path.join(OUT, "TreemapSampleData.xlsx"))

tot = sum(r["Net sales"] for r in rows)
tpy = sum(r["Net sales PY"] or 0 for r in rows)
print(len(rows), "rows · net sales", f"{tot:,.0f}", "· PY", f"{tpy:,.0f}", f"· change {tot / tpy - 1:+.1%}")
