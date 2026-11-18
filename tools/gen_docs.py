# -*- coding: utf-8 -*-
"""Páginas publicadas (docs/) de Treemap by TCViz (armazón del Marimekko).

Estilo, cabecera y buscador: los de Word Cloud (certificado), como Box & Whisker. El contenido describe lo que
hace el código; si cambia una función, cambiarla aquí y regenerar:   python tools/gen_docs.py
Para OKviz: "conditional formatting (fx)" y "dynamic format strings" van escritos tal cual (KPI Card 2.2 los perdió
por no estar escritos).
"""
import io, json, os, re, html

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WC = r"C:\tcviz\dev\WordCloud\docs"
NAME = "Treemap by TCViz"
BASE = "https://tinocallarisa-web.github.io/treemap-tcviz/"
REPO = "https://github.com/tinocallarisa-web/treemap-tcviz"
VERSION = json.load(io.open(os.path.join(ROOT, "pbiviz.json"), encoding="utf-8"))["visual"]["version"]
FECHA = "18 November 2026"
VIDEO = "https://www.youtube.com/watch?v=6gEdSGMC9FY"

plantilla = io.open(os.path.join(WC, "privacy.html"), encoding="utf-8").read()
HEAD = plantilla[:plantilla.index("<body>")]
HEADER = plantilla[plantilla.index("<header>"):plantilla.index("</header>") + len("</header>")]
sup = io.open(os.path.join(WC, "support.html"), encoding="utf-8").read()
SCRIPT = sup[sup.rindex("<script"):sup.rindex("</script>") + len("</script>")]


def page(title, sub, body, nav="", search=False):
    head = HEAD.replace("Privacy Policy – Word Cloud by TCViz", f"{title} – {NAME}")
    hdr = HEADER.replace("Word Cloud by TCViz", NAME).replace(">Privacy Policy<", f">{html.escape(sub)}<")
    sb = ""
    if search:
        sb = '''<div class="searchbar">
  <div class="searchbox">
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"
         stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
    <input id="docsearch" type="search" placeholder="Search the documentation — try &quot;Others&quot;, &quot;comparison&quot;, &quot;negative&quot;…"
           autocomplete="off" aria-label="Search the documentation">
    <button id="searchclear" type="button" aria-label="Clear search" hidden>&times;</button>
  </div>
  <div id="searchstatus" class="search-status" role="status" aria-live="polite"></div>
</div>
'''
    foot = f'''<footer>
  <div style="margin-bottom:10px;">
    <a href="{BASE}support.html">Documentation</a>
    <a href="{BASE}privacy.html">Privacy Policy</a>
    <a href="{BASE}terms.html">Terms of Use</a>
    <a href="{BASE}changelog.html">Changelog</a>
    <a href="{REPO}/discussions" target="_blank">Discussions</a>
    <a href="{REPO}" target="_blank">GitHub</a>
    <a href="https://tcviz.com" target="_blank">tcviz.com</a>
  </div>
  <p>© 2026 TCViz · {NAME} · <a href="mailto:support@tcviz.com">support@tcviz.com</a></p>
</footer>
'''
    return (head + "<body>\n" + hdr + "\n" + nav + sb + body + foot + (SCRIPT if search else "") + "\n</body>\n</html>\n")



# ── Datos comunes (contrastados con capabilities.json y src/visual.ts, 18-11-2026) ─────────────────────────────

FIELDS = [
    ("Group", "Grouping", "Group or Details", "One or two fields: channel, region, category. Each value is a framed group with a header that shows its total and its percent; two fields nest."),
    ("Details", "Grouping", "Group or Details", "The tiles inside each group: product, customer, account. A hierarchy here gives drilldown."),
    ("Value", "Measure", "Yes", "The size of each tile: sales, cost, units. Negative, zero and blank values are not drawn, because an area cannot be negative or empty; they are counted in a note under the chart, negatives with their sum."),
    ("Color by measure", "Measure", "No — Pro, one measure", "Colours every tile by this measure on a scale with a legend: margin, growth, rating."),
    ("Label values", "Measure", "No — Pro, up to 3", "More measures written inside the tile label, such as litres or units."),
    ("Comparison", "Measure", "No — Pro, one measure", "The same measure for the prior period or the target: the change goes on every tile and every header, and tiles can be coloured by it."),
    ("Small multiples", "Grouping", "No — Pro, one field", "One treemap per value — area, year, country — side by side."),
    ("Tooltips", "Measure", "No, up to 10", "Extra values in the tooltip."),
]

FREE_PRO = [
    ("One or two levels of framed groups, each with a header showing its total and its percent", "✓", "✓"),
    ("Tile labels: category, value and percent, each written only when it fits; the percent of the parent group or of the grand total", "✓", "✓"),
    ("Small items grouped into an honest Others you can open with a click; Top N per group", "✓", "✓"),
    ("A side list that names the large tiles too narrow for a label (large visuals)", "✓", "✓"),
    ("Negative, zero and blank values counted in a note under the chart (negatives with their sum), never hidden in silence", "✓", "✓"),
    ("Click a group header to zoom in; lasso to select several tiles; drilldown on Details", "✓", "✓"),
    ("Order tiles by value, name or model order; colours, opacity, borders, space between groups", "✓", "✓"),
    ("Conditional formatting (fx) on the tile colour when there is no field in Details (each tile is a group)", "✓", "✓"),
    ("Report theme style; setup guide inside the visual; start screen in three sizes", "✓", "✓"),
    ("Cross-filtering, highlight, bookmarks, multi-visual selection, context menu, keyboard navigation, high contrast, patterns, reduce motion", "✓", "✓"),
    ("Report page tooltips; a tooltip with the value, both percent bases and, for Others, its five largest members", "✓", "✓"),
    ("Legend of the group colours", "✓", "✓"),
    ("Number format of the measure, dynamic format strings included; format on the canvas; 12 languages", "✓", "✓"),
    ("Comparison: the change against the prior period or the target on every tile and header; tiles coloured by the change", "—", "✓"),
    ("Color by measure: every tile on a continuous or stepped scale, with a legend", "—", "✓"),
    ("Label values: up to 3 more measures inside the tile label", "—", "✓"),
    ("Small multiples: one treemap per value, the panels the same size or proportional to the total", "—", "✓"),
    ("Conditional formatting (fx) on each detail tile", "—", "✓"),
    ("Six collection style templates: Boardroom, Ledger, Editorial, Signal, Aurora, Terrace", "—", "✓"),
]

FORMAT = [
    ("Style template", "Report theme (free) or one of the six collection styles (Pro). Setup guide: turn it back on to see the guide again."),
    ("Layout", "Order tiles by value, name or model order; percent of the parent group, of the grand total or automatic; group small items into Others; Top N per group (0 = all); Others label and colour."),
    ("Tiles", "Colour, with conditional formatting (fx); opacity; tile border colour and width; group border colour and width; space between groups."),
    ("Tile labels", "Show; value; percent; largest text size; text colour (empty = automatic, light or dark depending on the tile); decimals of the percent; bold category; list what does not fit."),
    ("Group headers", "Show; total and percent; text size, colour and background; bold."),
    ("Color scale", "Low, middle and high colours; middle point automatic (0 when values cross it), none or a custom value; classes (0 = continuous)."),
    ("Legend", "The group colours (free) or the colour scale (Pro). Show; position bottom or top; title and its text (empty = field name); text size and colour."),
    ("Comparison", "Show the change; comparison name (for example \"vs PY\"); increase and decrease colours; colour tiles by the change."),
    ("Small multiples", "Columns (0 = automatic); panel size, the same or proportional to the total; total in the title; space between panels; title size and colour."),
    ("Accessibility", "High contrast automatic or on; focus colour and width; pattern on Others and n/a; patterns on data tiles; minimum text size; reduce motion; automatic label contrast."),
    ("Background", "Colour of the whole visual."),
]

FAQ = [
    ("What does the percent on a tile mean?",
     "<p>By default, its share of the group it sits in; with no group, its share of the total. You can choose it in "
     "<strong>Format → Layout → Percent of</strong>: parent group or grand total. The tooltip always says which base it uses.</p>"),
    ("Why is a value not drawn?",
     "<p>The area of a tile is its value, and an area cannot be negative or zero. Negative, zero and blank values are left out of the "
     "layout and counted in a note under the chart — negatives with their sum: \"2 items with negative values not shown (−3.1M). Percentages "
     "use the positive total.\" Zero and blank values get their own line. The note cannot be turned off, so nothing disappears in silence.</p>"),
    ("What is Others, and how do I open it?",
     "<p>Tiles too small to read or to click (below about 4 × 4 pixels) are grouped into Others inside each group, with their count in the "
     "note under the chart. Inside a group, click Others to zoom into the group, where its members have room; Ctrl+click selects it. With no field in Group, or with small multiples, a click selects it. Its tooltip lists its five largest members. Turn it off in "
     "<strong>Format → Layout</strong>, or use Top N to keep only the largest items of each group.</p>"),
    ("What is the numbered list on the right?",
     "<p>In large visuals, the big tiles that are too narrow for a label are numbered and named in a side list with their value, percent "
     "and group. Turn it off in <strong>Format → Tile labels → List what does not fit</strong>.</p>"),
    ("How do I zoom into a group?",
     "<p>Click its header. A breadcrumb at the top takes you back; Esc or Backspace goes up one level. The zoom is animated unless "
     "<strong>Reduce motion</strong> is on, high contrast is on, or the system asks for reduced motion.</p>"),
    ("How do I show the change against last year?",
     "<p>Add the same measure for the prior period to <strong>Comparison</strong> (Pro) — for example with SAMEPERIODLASTYEAR, with a year "
     "filtered on the page. Every tile and header shows the change, and the tiles are coloured by it — green where it grew, red where it "
     "fell — unless a measure is in Color by measure, which takes precedence (<strong>Format → Comparison → Color tiles by the change</strong>). "
     "When the comparison is negative or zero the difference is shown instead of a percent. Items with no prior value say \"new\"; items that only exist in the comparison period are counted in "
     "the note.</p>"),
    ("Every tile says \"new\", or the change does not show. Why?",
     "<p>The comparison measure is returning blank for the prior period, usually because the time-intelligence function has no single year "
     "in context. Filter the page or the visual to one year, or use a prior-year column in the model.</p>"),
    ("How do I colour the tiles by margin?",
     "<p>Add the margin measure to <strong>Color by measure</strong> (Pro). Set the colours, the middle point and the number of classes in "
     "<strong>Format → Color scale</strong>; the legend uses the number format of the measure, so give a percentage measure a percentage "
     "format.</p>"),
    ("Can I use conditional formatting (fx)?",
     "<p>Yes: <strong>Format → Tiles → Color → fx</strong>. With no field in Details it colours each group, free. With a field in Details it "
     "colours each tile, which is part of Pro.</p>"),
    ("How many rows can it use?",
     "<p>Power BI sends up to 30,000 combinations of group, detail and panel at a time. In the Power BI service the visual asks for further "
     "blocks, up to 20 more; in Power BI Desktop it uses the first block. A warning icon in the visual header and a note under the chart "
     "say when rows were left out.</p>"),
    ("Do bookmarks keep the zoom?",
     "<p>Bookmarks keep the tiles you select and the filters of the page. The zoom into a group is not kept, on purpose: it is a way of "
     "reading, not a filter.</p>"),
    ("What is the \"Pro preview\" watermark?",
     "<p>While you edit a report without a licence, Pro features you turn on are drawn working under a watermark that names them, and Power BI "
     "shows its licence notice; small multiples show their first 4 panels. Reading view shows the free result, with a note naming the Pro "
     "features it leaves out. Where Power BI provides no licence information (for example when you are not signed in to Power BI Desktop), "
     "the free result is shown.</p>"),
    ("How do I get Pro?",
     "<p>On the visual's Microsoft AppSource page, choose <strong>Buy now</strong> (not Install free). Licences are per user and managed by "
     "Microsoft; restart Power BI Desktop after the licence is assigned. See <a href=\"https://tcviz.com/licensing.html\">tcviz.com/licensing</a>.</p>"),
    ("How are numbers formatted?",
     "<p>With the number format of the measure from the model, <strong>dynamic format strings</strong> included, in the report's language. "
     "Headers and Others use the format of the measure; long values in headers are shortened (24.8M).</p>"),
    ("Is my data sent anywhere?",
     "<p>No. The visual makes no network requests and stores nothing outside your report. The links on the start screen open only when you click "
     "them, through Power BI.</p>"),
]

TROUBLE = [
    ("The visual shows the start screen", "Add a field to Group or Details, and a measure to Value."),
    ("A tile has no label", "It is too small for one. Make the visual larger, lower the largest text size, or read the side list and the tooltip."),
    ("The change does not show", "Comparison is Pro and needs a measure in the Comparison well; check Format → Comparison → Show the change."),
    ("Percent legend shows 0 and 0.7", "The colour measure has no percentage format. Give it one in the model (Measure tools → Format)."),
    ("Small multiples look empty", "Panels are the same size by default; with Proportional, small panels shrink."),
    ("Clicks do not filter", "The report author has turned interactions off, or the visual is in format mode."),
]


def table(headers, rows):
    th = "".join(f"<th>{html.escape(h)}</th>" for h in headers)
    trs = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in r) + "</tr>" for r in rows)
    return f"<table><thead><tr>{th}</tr></thead><tbody>{trs}</tbody></table>"


def support():
    nav = '''<nav>
  <a href="#quickstart" class="active">Quick Start</a>
  <a href="#read">How to read it</a>
  <a href="#fields">Field Wells</a>
  <a href="#freepro">Free and Pro</a>
  <a href="#format">Format Pane</a>
  <a href="#interaction">Selection</a>
  <a href="#accessibility">Accessibility</a>
  <a href="#faq">FAQ</a>
  <a href="#trouble">Troubleshooting</a>
  <a href="changelog.html">Changelog</a>
  <a href="#contact">Contact</a>
</nav>
'''
    video = (f'<div class="video-wrap"><iframe src="https://www.youtube.com/embed/{VIDEO.split("v=")[-1]}" title="{NAME} video" '
             f'allowfullscreen></iframe></div>') if VIDEO else ""
    faq = "".join(f'<details><summary>{html.escape(q)}</summary><div class="faq-body">{a}</div></details>' for q, a in FAQ)
    body = f'''<div class="wrap">

<div class="verpill">Visual v{VERSION} &nbsp;·&nbsp; docs updated {FECHA} &nbsp;·&nbsp; <a href="changelog.html">what's new</a></div>

<p class="lead">A treemap whose labels always say what each tile is, how much and what share: one or two levels of framed groups with
their own header and total, the percent with a stated base, an honest Others you can open, a side list for what does not fit, and
visible notes for negative values and truncated rows. <strong>Pro</strong> adds the change against the prior period on every tile,
colour by a measure with a legend, up to three more values in the label, small multiples and six style templates.</p>
{video}
<h2 id="quickstart">Quick Start</h2>
<div class="card">
<ol style="padding-left:20px;font-size:14px;color:var(--t2)">
<li>Add <strong>{html.escape(NAME)}</strong> to the page. With no fields it shows a start screen with these steps.</li>
<li>Drag one or two fields to <strong>Group</strong> — channel, then subchannel.</li>
<li>Drag the items inside each group to <strong>Details</strong> — brand, product, customer — and the sales to <strong>Value</strong>.</li>
<li>While you edit, the setup guide in the corner lists the optional fields and lets you try the styles.</li>
<li>Pro: add last year's sales to <strong>Comparison</strong> and the margin to <strong>Color by measure</strong>.</li>
</ol>
<p style="font-size:13px;color:var(--t3);margin-top:8px">Sample data used in the video and the screenshots:
<a href="{REPO}/tree/main/sample" target="_blank">sample/TreemapSampleData.xlsx</a> (Begudes Nord, a fictitious drinks company), with
the measures to create in its README sheet.</p>
</div>

<h2 id="read">How to read it</h2>
<div class="card">
<figure style="margin:0 0 14px">
<svg viewBox="0 0 640 230" role="img" aria-label="Annotated treemap: group header, tile label, Others and the change" style="width:100%;max-width:640px;display:block;margin:0 auto">
  <g font-family="Segoe UI, sans-serif" font-size="12" fill="#535146">
    <rect x="20" y="10" width="290" height="20" fill="#E6EEF7"/><text x="26" y="24" fill="#252423" font-weight="600">At home 24.8M · 62% of total · ▲ +7.2%</text>
    <g stroke="#FFFFFF" stroke-width="2">
      <rect x="20" y="32" width="150" height="110" fill="#8FC79B"/><rect x="170" y="32" width="140" height="110" fill="#B9DCC0"/>
      <rect x="20" y="142" width="110" height="78" fill="#E8A3A8"/><rect x="130" y="142" width="90" height="78" fill="#CFE6D4"/>
      <rect x="220" y="142" width="90" height="78" fill="#E1DFDD"/>
    </g>
    <text x="28" y="52" fill="#252423" font-size="15" font-weight="600">Nord Cola</text><text x="28" y="70" fill="#252423">2.6M · 23%</text><text x="28" y="86" fill="#252423">▲ +1.9%</text>
    <text x="178" y="52" fill="#252423" font-size="15" font-weight="600">Aigua Serena</text><text x="178" y="70" fill="#252423">2.5M · 21%</text>
    <text x="28" y="162" fill="#252423" font-weight="600">Fruitia</text><text x="28" y="178" fill="#252423">▼ −11%</text>
    <text x="228" y="162" fill="#605E5C">Others (4)</text>
    <text x="340" y="24" font-weight="700" fill="#252423">Group header</text><text x="340" y="40">the group, its total, its percent and its change</text>
    <text x="340" y="70" font-weight="700" fill="#252423">Tile label</text><text x="340" y="86">name, value and percent of the group — each only if it fits</text>
    <text x="340" y="116" font-weight="700" fill="#2E7D32">Change (Pro)</text><text x="340" y="132">against the prior period, on every tile; green grew, red fell</text>
    <text x="340" y="162" font-weight="700" fill="#83827D">Others</text><text x="340" y="178">tiles too small to read, counted; click to open</text>
  </g>
</svg>
</figure>
<p>Area is the value, so compare tiles by size inside a group and groups by their header. The percent is always of a stated base —
the parent group or the grand total — and the tooltip names it. What is not drawn is counted under the chart.</p>
</div>

<h2 id="fields">Field Wells</h2>
{table(["Field", "Kind", "Required", "What it does"], [(f"<strong>{a}</strong>", b, c, d) for a, b, c, d in FIELDS])}

<h2 id="freepro">Free and Pro</h2>
{table(["Capability", "Free", "Pro"], FREE_PRO)}
<p>Turn on a Pro capability without a licence while editing and it is drawn working under a "Pro preview" watermark that names it.
Reading view shows the free result. Pro is sold per user on Microsoft AppSource.</p>

<h2 id="format">Format Pane</h2>
{table(["Card", "Settings"], [(f"<strong>{a}</strong>", b) for a, b in FORMAT])}
<p>Format on the canvas: in format mode, click the tiles, the tile labels, the group headers, the legend or the background to format them where they are.</p>

<h2 id="interaction">Selection and interaction</h2>
<div class="card">
<ul>
<li>Click a tile to filter the rest of the page by it. Ctrl/Cmd + click adds; click again or click the background to clear.</li>
<li>Drag on the chart to draw a lasso and select every tile it touches; Shift + drag adds to the selection.</li>
<li>Click a group header to zoom into the group; the breadcrumb, Esc or Backspace go back up.</li>
<li>Inside a group, click Others to open it; Ctrl + click selects every item inside it.</li>
<li>Highlight: when another visual filters this one, the highlighted part of each tile is shown and the rest is dimmed.</li>
<li>Bookmarks restore the selection. Right-click opens the Power BI context menu. A hierarchy in Details gives drilldown.</li>
<li>When the report author turns interactions off, clicks do not filter.</li>
</ul>
</div>

<h2 id="accessibility">Accessibility</h2>
<div class="card">
<ul>
<li>Keyboard: Tab into the visual, arrows move between headers, tiles and the side list, Home/End jump to the first/last, Enter or Space selects or zooms, Esc goes up a level or clears, the context-menu key opens the menu.</li>
<li>Each tile and header has a description for screen readers with its name, value and percent of its base.</li>
<li>High contrast: the visual uses the colours of the Windows contrast theme, with every tile outlined.</li>
<li>Patterns tell groups apart without relying on colour; label colour is chosen for contrast against each tile; a minimum text size keeps labels readable.</li>
<li>Reduce motion turns off the zoom animation; it is also off in high contrast and when the system asks for reduced motion.</li>
<li>The layout adapts to the size of the visual: large, medium and small layouts, and a start screen in three sizes.</li>
</ul>
</div>

<h2 id="faq">FAQ</h2>
{faq}

<h2 id="trouble">Troubleshooting</h2>
{table(["What you see", "What to do"], TROUBLE)}

<h2 id="contact">Contact</h2>
<div class="contact-box"><div class="icon">✉</div><div>
<h3>Questions, bugs, ideas</h3>
<p>Write to <a href="mailto:support@tcviz.com">support@tcviz.com</a> — a person reads and replies — or open a thread in
<a href="{REPO}/discussions" target="_blank">GitHub Discussions</a>. Bugs: <a href="{REPO}/issues" target="_blank">GitHub Issues</a>.</p>
</div></div>

</div>
'''
    return page("Documentation", "Documentation", body, nav=nav, search=True)

def privacy():
    body = f'''<div class="wrap prose">
<h1>Privacy Policy</h1>
<p><strong>Last updated:</strong> {FECHA} (version {VERSION})</p>
<h2>1. Overview</h2>
<p>{NAME} is a Power BI custom visual developed by TCViz (Tino Callarisa). This policy describes how data is handled when you use it.</p>
<h2>2. Data collection</h2>
<p>The visual <strong>does not collect, transmit or store any data</strong>. Every calculation — the tile layout, the percentages, the change against the comparison, the colour scale —
happens inside Power BI, on the data of your report.</p>
<h2>3. No network access</h2>
<p>The visual declares <strong>no network privileges</strong> (<code>"privileges": []</code>), so Power BI does not let it make any web request.
The icon on the start screen is bundled inside the visual.</p>
<p>The <em>Guide</em>, <em>Product page</em> and <em>Video</em> links on the start screen ask Power BI to open those pages in your browser, only when you click
them (Power BI Desktop asks first). The visual sends nothing.</p>
<h2>4. Cookies and storage</h2>
<p>No cookies and no browser storage. Formatting settings are saved in your report by Power BI, like those of any visual.</p>
<h2>5. Licensing</h2>
<p>To know whether you have a Pro licence, the visual asks Microsoft's licensing API in Power BI (<code>IVisualLicenseManager</code>). TCViz receives
no data from this check. See the <a href="https://privacy.microsoft.com/privacystatement">Microsoft Privacy Statement</a>.</p>
<h2>6. Third parties</h2>
<p>No analytics, tracking or advertising.</p>
<h2>7. Contact</h2>
<p><a href="mailto:support@tcviz.com">support@tcviz.com</a></p>
</div>
'''
    return page("Privacy Policy", "Privacy Policy", body)


def terms():
    free = "; ".join(r[0][0].lower() + r[0][1:] for r in FREE_PRO if r[1] == "✓")
    pro = "; ".join(r[0][0].lower() + r[0][1:] for r in FREE_PRO if r[1] == "—")
    body = f'''<div class="wrap prose">
<h1>Terms of Use</h1>
<p><strong>Effective date:</strong> {FECHA} &nbsp;·&nbsp; applies to version {VERSION} and later</p>
<h2>1. Acceptance</h2>
<p>By installing or using {NAME} ("the Visual"), you agree to these Terms of Use. If you do not agree, do not install or use the Visual.</p>
<h2>2. License grant</h2>
<p>TCViz grants you a non-exclusive, non-transferable, revocable license to use the Visual within Microsoft Power BI, subject to these Terms
and any applicable Microsoft AppSource subscription terms.</p>
<p><strong>Free tier:</strong> available to all users at no cost. Includes: {html.escape(free)}.</p>
<p><strong>Pro tier:</strong> available through a Microsoft AppSource subscription, licensed per user. Adds: {html.escape(pro)}.
Without an active licence, Pro features are shown in edit mode only, as a preview marked with a watermark; reading view shows the free result.</p>
<h2>3. Restrictions</h2>
<ul>
<li>Do not reverse-engineer, decompile or disassemble the Visual, except where applicable law permits it.</li>
<li>Do not redistribute, resell, sublicense or transfer the Visual.</li>
<li>Do not remove or alter proprietary notices, branding or watermarks.</li>
<li>Do not use the Visual in breach of applicable laws.</li>
</ul>
<h2>4. Intellectual property</h2>
<p>The Visual, including its source code, design and documentation, is the intellectual property of TCViz. The source code is published on
GitHub for transparency and review; publication does not grant a licence to copy it or to build competing products.</p>
<h2>5. Disclaimer of warranties</h2>
<p>The Visual is provided "as is", without warranty of any kind, express or implied, including merchantability, fitness for a particular
purpose and non-infringement. TCViz does not warrant that the Visual will be error-free or uninterrupted.</p>
<h2>6. Limitation of liability</h2>
<p>To the maximum extent permitted by law, TCViz shall not be liable for any indirect, incidental, special, consequential or punitive damages
arising from the use of, or inability to use, the Visual.</p>
<h2>7. Updates</h2>
<p>TCViz may update the Visual and these Terms. Updated Terms are posted at this address with a new date; continued use means acceptance.</p>
<h2>8. Governing law</h2>
<p>These Terms are governed by the laws of Spain. Any dispute shall be resolved in the courts of Barcelona, Spain.</p>
<h2>9. Contact</h2>
<p><a href="mailto:support@tcviz.com">support@tcviz.com</a></p>
</div>
'''
    return page("Terms of Use", "Terms of Use", body)


def changelog():
    md = io.open(os.path.join(ROOT, "CHANGELOG.md"), encoding="utf-8").read()
    partes = re.split(r"^## ", md, flags=re.M)[1:]
    bloques = []
    for p in partes:
        cab, _, cuerpo = p.partition("\n")
        items = "".join(f"<li>{html.escape(l[2:].strip())}</li>" for l in cuerpo.splitlines() if l.startswith("- "))
        bloques.append(f'<div class="card"><h3>{html.escape(cab.strip())}</h3><ul>{items}</ul></div>')
    body = f'<div class="wrap prose"><h1>Changelog</h1><p>{NAME} · current version {VERSION}</p>{"".join(bloques)}</div>\n'
    return page("Changelog", "Changelog", body)


def main():
    os.makedirs(os.path.join(ROOT, "docs"), exist_ok=True)
    for nombre, f in (("support.html", support), ("privacy.html", privacy), ("terms.html", terms), ("changelog.html", changelog)):
        io.open(os.path.join(ROOT, "docs", nombre), "w", encoding="utf-8", newline="\n").write(f())
    io.open(os.path.join(ROOT, "docs", "index.html"), "w", encoding="utf-8", newline="\n").write(
        f'<!DOCTYPE html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=support.html"><title>{NAME}</title><a href="support.html">Documentation</a>\n')
    print("docs:", sorted(os.listdir(os.path.join(ROOT, "docs"))))


if __name__ == "__main__":
    main()
