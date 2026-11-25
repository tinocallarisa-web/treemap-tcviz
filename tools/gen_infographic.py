# -*- coding: utf-8 -*-
"""Infografías y capturas de la ficha del Treemap (1366x768, assets/) con la plantilla común de la web.

El contenido sale de docs/WEBSITE-PRODUCT-PAGE.md (la entrada de data.jsx): se corrige la ficha, no la imagen.
Las imágenes son del simulador (tools/simulador/capturas/), que carga el visual real con sample/TreemapSampleData.csv;
ninguna lleva la marca de agua "Pro preview" (la build de prueba fuerza Pro).

    node build-test.js && python tools/simulador/harness.py && python tools/gen_infographic.py
Salida: assets/infographic.png, infographic-pro.png, Screenshot_1..4.png; copia 2x para la web en
datos/demo_rtm/export/infografias/treemap-infographic.png.
"""
import html, json, os, re, shutil, subprocess, sys, tempfile
sys.path.insert(0, r"C:\tcviz\datos\demo_rtm")
import infografias as I
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAP = os.path.join(ROOT, "tools", "simulador", "capturas")
ASSETS = os.path.join(ROOT, "assets")
md = open(os.path.join(ROOT, "docs", "WEBSITE-PRODUCT-PAGE.md"), encoding="utf-8").read()
js = re.search(r"```js\n(.*?)\n```", md, re.S).group(1).strip().rstrip(",")
r = subprocess.run(["node", "-e", "process.stdout.write(JSON.stringify(eval('(' + require('fs').readFileSync(0,'utf8') + ')')))"],
                   input=js, capture_output=True, text=True, encoding="utf-8", check=True)
P = json.loads(r.stdout)
e = html.escape
CSS = I.CSS % {"pop": I.uri(os.path.join(I.BASE, "tema", "Poppins"))}
LOGO = I.uri(os.path.join(I.WEB, "logos", "tcviz-logo-light.svg"))
cap = lambda n: I.uri(os.path.join(CAP, n + ".png"))


def render(h_html, png2x, png1x):
    subprocess.run([I.EDGE, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2",
                    "--allow-file-access-from-files", f"--screenshot={png2x}", "--window-size=1366,768", I.uri(h_html)],
                   capture_output=True, timeout=90)
    Image.open(png2x).convert("RGB").resize((1366, 768), Image.LANCZOS).save(png1x, optimize=True)
    print("  ", os.path.relpath(png1x, ROOT))


def cabecera(titulo, sub, tier='<span class="pill free">Free</span><span class="pill pro">Pro</span>'):
    return (f'<div class="cab"><img class="logo" src="{LOGO}"><div class="sep"></div>'
            f'<div><h1>{e(titulo)}</h1><p>{e(sub)}</p></div><div class="tier">{tier}</div></div><div class="raya"></div>')


PIE = (f'<div class="fin"><span>tcviz.com · Power BI custom visual · {e(P["name"])}</span>'
       f'<span>Sample data: Begudes Nord, a fictitious drinks company</span></div>')


def pagina(nombre, cuerpo, extra_css=""):
    h = os.path.join(I.OUT, nombre + ".html")
    open(h, "w", encoding="utf-8").write(f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}{extra_css}</style></head><body>{cuerpo}</body></html>')
    return h


tmp = tempfile.mkdtemp()
try:
    # 1. Plantilla común de la web, con la comparación como imagen central
    shutil.copy(os.path.join(CAP, "10_ficha_central.png"), os.path.join(tmp, "central_99.png"))
    exp, I.EXP = I.EXP, tmp
    h1 = os.path.join(I.OUT, "treemap-infographic.html")
    ficha = I.ficha(P, 99, "What carries the mix, and what changed?")
    assert "Power BI Desktop, TCViz theme" in ficha   # la imagen es del simulador, no de Desktop
    open(h1, "w", encoding="utf-8").write(ficha.replace("Power BI Desktop, TCViz theme", "drawn by the visual, Report theme"))
    I.EXP = exp
    render(h1, os.path.join(I.OUT, "treemap-infographic.png"), os.path.join(ASSETS, "infographic.png"))
finally:
    shutil.rmtree(tmp, ignore_errors=True)

# 2. Free frente a Pro con el mismo dato
DOS = """.dos{position:absolute;left:24px;right:24px;top:115px;bottom:40px;display:grid;grid-template-columns:1fr 1fr;gap:16px}
.dos .card{padding:14px 16px;display:flex;flex-direction:column}
.dos img{width:100%;border-radius:4px;display:block;border:1px solid #EEE}
.dos h2{font-size:16px} .dos .f h2{color:#3E9C5B} .dos .p h2{color:#2B6CB0}
.dos ul{list-style:none;margin-top:10px;columns:2;column-gap:18px}
.dos li{font-size:12.5px;line-height:1.35;padding-left:16px;position:relative;margin-bottom:6px;break-inside:avoid}
.dos .f li:before{content:'✓';color:#3E9C5B;position:absolute;left:0;font-weight:700}
.dos .p li:before{content:'+';color:#2B6CB0;position:absolute;left:0;font-weight:700}
.sub{font-size:12.5px;color:#666;margin:-4px 0 8px}"""
free_items = ["Framed groups with total and percent", "Labels that fit: name, value, percent", "Honest Others you can open; Top N",
              "Side list of what does not fit", "Negatives counted, never hidden", "Zoom, lasso, drilldown, fx on groups"]
li = lambda xs: "".join(f"<li>{e(x)}</li>" for x in xs)
h2 = pagina("treemap-infographic-pro", cabecera("Free reads the mix. Pro reads what changed.", f'{P["name"]} — the same data, without and with a licence.') + f"""
<div class="dos">
<div class="card f"><h2>Free — a complete treemap</h2><div class="sub">Net sales by channel, subchannel and brand.</div>
<img src="{cap('10_ficha_free')}"><ul>{li(free_items)}</ul></div>
<div class="card p"><h2>Pro — the change on every tile</h2><div class="sub">The same tiles against last year: green grew, red fell.</div>
<img src="{cap('10_ficha_change')}"><ul>{li(P["freemium"]["pro"][:6])}</ul></div>
</div>
<div class="fin"><span>tcviz.com · Power BI custom visual · {e(P["name"])}</span><span>Without a licence, Pro features are drawn working under a "Pro preview" watermark while you edit.</span></div>""", DOS)
render(h2, os.path.join(I.OUT, "treemap-infographic-pro.png"), os.path.join(ASSETS, "infographic-pro.png"))

# 3. Capturas de la ficha: una idea por imagen
UNA = """.una{position:absolute;left:24px;right:24px;top:112px;bottom:40px;display:flex;gap:16px}
.una .card{padding:14px;display:flex;align-items:center;justify-content:center;flex:1}
.una img{max-width:100%;max-height:100%;display:block}
.una .lado{flex:0 0 300px;flex-direction:column;align-items:flex-start;justify-content:flex-start}
.una .lado h2{font-size:17px;margin-bottom:8px} .una .lado p{font-size:13.5px;line-height:1.45;color:#444;margin-bottom:10px}
.tres{position:absolute;left:24px;right:24px;top:112px;bottom:40px;display:grid;grid-template-columns:1.55fr 1fr;grid-template-rows:1fr 1fr;gap:14px}
.tres .card{padding:10px;display:flex;flex-direction:column;align-items:flex-start;min-height:0;overflow:hidden}
.tres .l{grid-row:1 / span 2}
.tres img{flex:1 1 auto;min-height:0;width:100%;object-fit:contain;object-position:left top;display:block}
.tres b{font-size:12.5px;margin-bottom:6px;color:#555}
.est{position:absolute;left:24px;right:24px;top:112px;bottom:40px;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:1fr 1fr;gap:12px}
.est .card{padding:8px;display:flex;flex-direction:column;min-height:0;overflow:hidden}
.est img{flex:1 1 auto;min-height:0;width:100%;object-fit:contain;display:block;border-radius:3px} .est b{font-size:12.5px;margin-top:5px;color:#555}"""


EST3 = """.est3{position:absolute;left:24px;right:24px;top:112px;bottom:40px;display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.est3 .card{padding:10px;display:flex;flex-direction:column;min-height:0;overflow:hidden}
.est3 img{flex:1 1 auto;min-height:0;width:100%;object-fit:contain;display:block;border-radius:3px} .est3 b{font-size:15px;margin-top:6px;color:#444}"""


def una(n, titulo, sub, img, lado_h, lado_p):
    ps = "".join(f"<p>{e(x)}</p>" for x in lado_p)
    h = pagina(f"treemap-shot-{n}", cabecera(titulo, sub) + f"""<div class="una"><div class="card"><img src="{cap(img)}"></div>
<div class="card lado"><h2>{e(lado_h)}</h2>{ps}</div></div>""" + PIE, UNA)
    render(h, os.path.join(I.OUT, f"treemap-shot-{n}.png"), os.path.join(ASSETS, f"Screenshot_{n}.png"))


una(1, "What carries the mix, and what changed?", "Group headers with total and percent, the change vs last year on every tile, and a list of what does not fit.",
    "10_ficha_comparison", "Read it in one pass",
    ["Each group is framed with its header: total, percent and change.", "Each tile says what it is, how much, what share and how it moved — each part only where it fits.",
     "The large tiles too narrow for a label are numbered and named on the right.", "Items only in last year are counted under the chart, not lost."])
una(2, "Colour every tile by margin", "Color by measure (Pro): a continuous or stepped scale with a legend in the measure's format.",
    "10_ficha_color_measure", "Size is sales, colour is margin",
    ["Big pale tiles sell a lot at a thin margin; small dark ones earn more on each euro.", "Set the low, middle and high colours, the middle point and the classes.",
     "Conditional formatting (fx) also works: on each group free, on each tile in Pro."])
una(3, "One treemap per area", "Small multiples (Pro): the same size or proportional to the total, each panel with its total in the title.",
    "10_ficha_small_multiples", "Compare the mix across areas",
    ["Each panel has the same groups and colours, so the eye compares like with like.", "The title gives the panel's total and its share.",
     "Without a licence, the first four panels show under a Pro preview watermark while you edit."])
# Las tres a la misma escala (1,35x) para que el texto del visual se lea en la ficha (rechazo 100.3.2.2, 25-11).
h4 = pagina("treemap-shot-4", cabecera("Readable at any size", "The same visual in a large, medium and small slot, shown at the same scale: the layout drops detail, never the reading.") + f"""
<div class="tres"><div class="card l"><b>Large · 560 × 330</b><img src="{cap('10_ficha_size_l')}" style="flex:none;width:756px;object-fit:fill"></div>
<div class="card"><b>Medium · 360 × 215</b><img src="{cap('10_ficha_size_m')}" style="flex:none;width:486px;object-fit:fill"></div>
<div class="card"><b>Small · 240 × 140</b><img src="{cap('10_ficha_size_s')}" style="flex:none;width:324px;object-fit:fill"></div></div>""" + PIE, UNA)
render(h4, os.path.join(I.OUT, "treemap-shot-4.png"), os.path.join(ASSETS, "Screenshot_4.png"))
# Rechazo 25-11 (100.3.2.2): seis miniaturas eran ilegibles. Tres estilos grandes, los seis nombrados en el subtítulo.
est = "".join(f'<div class="card"><img src="{cap("10_ficha_style_" + s)}"><b>{s.title()}</b></div>'
              for s in ("boardroom", "ledger", "aurora"))
h5 = pagina("treemap-shot-5", cabecera("Six collection styles", "Boardroom, Ledger, Editorial, Signal, Aurora and Terrace: the same looks as the rest of TCViz. Report theme is free; the six styles are Pro.") +
            f'<div class="est3">{est}</div>' + PIE, UNA + EST3)
render(h5, os.path.join(I.OUT, "treemap-shot-5.png"), os.path.join(ASSETS, "Screenshot_5.png"))
print("ok")
