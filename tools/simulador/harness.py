# -*- coding: utf-8 -*-
"""Simulador Playwright del Treemap: capturas para infografías, ficha y certificación.

Carga el bundle de la última build de prueba (.tmp/drop/visual.js, Pro forzado) con un host simulado y un dataView
categorical construido desde sample/TreemapSampleData.csv (el mismo dato del pbix de ejemplo y del vídeo).
No reproduce el motor de Power BI: tooltips, menús y licencia reales solo se ven en Desktop.

Uso:  node build-test.js && python tools/simulador/harness.py   → tools/simulador/capturas/*.png
"""
import asyncio, csv, io, json, os
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BUNDLE = os.path.join(ROOT, ".tmp", "drop", "visual.js")
CSS = os.path.join(ROOT, ".tmp", "drop", "visual.css")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "capturas")
GUID = json.load(io.open(os.path.join(ROOT, ".tmp", "drop", "pbiviz.json"), encoding="utf-8"))["visual"]["guid"]
ROWS = list(csv.DictReader(io.open(os.path.join(ROOT, "sample", "TreemapSampleData.csv"), encoding="utf-8-sig")))

STUB = r"""
window.__ev = [];
window.powerbi = { visuals: { plugins: {} }, extensibility: {} };
(function(){
 const PAL = ['#118DFF','#12239E','#E66C37','#6B007B','#E044A7','#744EC2','#D9B300','#D64550','#197278','#1AAB40'];
 let pi = 0; const pmap = {};
 function mkId(k){ return { __k:k, getKey(){return k;}, getSelector(){return {k};}, equals(o){return !!o && o.__k===k;}, includes(o){ return !!o && o.__k===k; } }; }
 window.__host = {
  eventService: { renderingStarted(){ __ev.push('S'); }, renderingFinished(){ __ev.push('F'); }, renderingFailed(o,m){ __ev.push('X'); console.error('FAILED', m); } },
  createSelectionManager(){ return { select(){ return Promise.resolve([]); }, clear(){ return Promise.resolve(); }, getSelectionIds(){ return []; },
     hasSelection(){ return false; }, registerOnSelectCallback(){}, showContextMenu(){ return Promise.resolve(); } }; },
  createSelectionIdBuilder(){ const k=[]; return { withCategory(c,i){ k.push(c.source.queryName+'='+c.values[i]); return this; },
     withMeasure(m){ k.push(m); return this; }, withSeries(){ return this; }, createSelectionId(){ return mkId(k.join('|')); } }; },
  createLocalizationManager(){ return { getDisplayName(k){ return k; } }; },
  tooltipService: { show(){}, move(){}, hide(){} },
  subSelectionService: { subSelect(){}, updateRegionOutlines(){} },
  hostCapabilities: { allowInteractions: true }, locale: 'en-US',
  colorPalette: { isHighContrast:false, foreground:{value:'#252423'}, background:{value:'#FFFFFF'}, foregroundSelected:{value:'#1AEBFF'},
    foregroundNeutralSecondary:{value:'#605E5C'}, backgroundNeutral:{value:'#E1DFDD'}, hyperlink:{value:'#118DFF'},
    getColor(k){ if (!(k in pmap)) pmap[k] = PAL[(pi++) % PAL.length]; return {value: pmap[k]}; } },
  fetchMoreData(){ return false; }, persistProperties(){}, launchUrl(){}, displayWarningIcon(){}, hideWarningIcon(){},
 };
})();
"""


def col(name, query, role, vals, fmt=None, measure=False):
    src = {"displayName": name, "queryName": query, "roles": {role: True}}
    if fmt: src["format"] = fmt
    if measure: src["isMeasure"] = True
    return {"source": src, "values": vals}


def dataview(group=("Channel", "Subchannel"), details="Brand", panel=None, cmp=False, color=False, labels=False, objects=None):
    keys, agg = [], {}
    for r in ROWS:
        k = tuple(r[g] for g in group) + ((r[details],) if details else ()) + ((r[panel],) if panel else ())
        if k not in agg:
            agg[k] = [0.0, 0.0, 0.0, 0.0, False]; keys.append(k)
        a = agg[k]
        a[0] += float(r["Net sales"] or 0); a[1] += float(r["Net sales PY"] or 0); a[4] |= bool(r["Net sales PY"])
        a[2] += float(r["Gross margin"] or 0); a[3] += float(r["Litres"] or 0)
    keys.sort(key=lambda k: -agg[k][0])
    cats = []
    for j, g in enumerate(group):
        cats.append(col(g, "Sales." + g, "group", [k[j] for k in keys]))
    j = len(group)
    if details:
        cats.append(col(details, "Sales." + details, "details", [k[j] for k in keys])); j += 1
    if panel:
        cats.append(col(panel, "Sales." + panel, "panel", [k[j] for k in keys]))
    vals = [col("Net sales", "Sum(Sales.Net sales)", "value", [agg[k][0] for k in keys], "#,0", True)]
    if color:
        vals.append(col("Gross margin %", "Sales.Gross margin %", "color",
                        [agg[k][2] / agg[k][0] if agg[k][0] else None for k in keys], "0.0%", True))
    if labels:
        vals.append(col("Litres", "Sum(Sales.Litres)", "labelValues", [agg[k][3] for k in keys], "#,0", True))
    if cmp:
        vals.append(col("Net sales PY", "Sum(Sales.Net sales PY)", "comparison", [agg[k][1] if agg[k][4] else None for k in keys], "#,0", True))
    return {"metadata": {"columns": [c["source"] for c in cats + vals], "objects": objects or {}},
            "categorical": {"categories": cats, "values": vals}}


async def shot(browser, name, dv, W, H, view=0, theme_bg="#FFFFFF", dpr=2):
    pg = await browser.new_page(viewport={"width": W, "height": H}, device_scale_factor=dpr)
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    await pg.set_content(f"<html><body style='margin:0;background:{theme_bg}'><div id='host' style='position:relative;width:{W}px;height:{H}px;overflow:hidden'></div></body></html>")
    await pg.add_style_tag(path=CSS)
    await pg.add_script_tag(content=STUB)
    await pg.add_script_tag(path=BUNDLE)
    await pg.evaluate("(g) => { window.__v = powerbi.visuals.plugins[g].create({ element: document.getElementById('host'), host: __host }); }", GUID)
    await pg.evaluate("([dv, W, H, vm]) => __v.update({ dataViews: dv ? [dv] : [], viewport: {width: W, height: H}, type: 2, operationKind: 0, viewMode: vm })",
                      [dv, W, H, view])
    await pg.wait_for_timeout(700)
    await pg.screenshot(path=os.path.join(OUT, name + ".png"))
    ev = await pg.evaluate("() => __ev.join('')")
    await pg.close()
    print(f"  {name:28s} {W}x{H}  eventos {ev}  {'ERRORES: ' + '; '.join(errs[:3]) if errs else ''}")


async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        await shot(b, "01_free", dataview(), 960, 560)
        await shot(b, "02_pro_comparison", dataview(cmp=True, labels=True), 960, 560)
        await shot(b, "03_pro_color_by_change", dataview(cmp=True, objects={"comparison": {"colorByChange": True}}), 960, 560)
        await shot(b, "04_pro_color_measure", dataview(color=True), 960, 560)
        await shot(b, "05_pro_small_multiples", dataview(group=("Channel",), panel="Area", cmp=True), 1200, 560)
        await shot(b, "06_size_l", dataview(cmp=True), 900, 520)
        await shot(b, "06_size_m", dataview(cmp=True), 520, 330)
        await shot(b, "06_size_s", dataview(cmp=True), 300, 170)
        await shot(b, "07_landing", None, 640, 400)
        await shot(b, "08_guide", dataview(), 960, 560, view=1)
        for st in ("boardroom", "ledger", "editorial", "signal", "aurora", "terrace"):
            await shot(b, "09_style_" + st, dataview(cmp=True, objects={"style": {"template": st}}), 640, 380)
        # Ficha de AppSource (rechazo 25-11, 100.3.2.2: imágenes 2 y 5 ilegibles): visual a menos px lógicos y dpr 3,
        # para que al colocarlo en la plantilla de 1366x768 su texto salga ampliado (≥ ~13 px) y nítido.
        await shot(b, "10_ficha_color_measure", dataview(color=True), 660, 400, dpr=3)
        await shot(b, "10_ficha_central", dataview(cmp=True, group=("Channel",)), 620, 212, dpr=3)
        await shot(b, "10_ficha_comparison", dataview(cmp=True, labels=True), 660, 400, dpr=3)
        await shot(b, "10_ficha_free", dataview(), 440, 270, dpr=3)
        await shot(b, "10_ficha_change", dataview(cmp=True, objects={"comparison": {"colorByChange": True}}), 440, 270, dpr=3)
        await shot(b, "10_ficha_small_multiples", dataview(group=("Channel",), panel="Area", cmp=True), 760, 400, dpr=3)
        for nm, (w, h) in {"l": (560, 330), "m": (360, 215), "s": (240, 140)}.items():
            await shot(b, "10_ficha_size_" + nm, dataview(cmp=True), w, h, dpr=3)
        for st in ("boardroom", "ledger", "aurora"):
            await shot(b, "10_ficha_style_" + st, dataview(cmp=True, objects={"style": {"template": st}}), 320, 450, dpr=3)
        await b.close()


if __name__ == "__main__":
    asyncio.run(main())
