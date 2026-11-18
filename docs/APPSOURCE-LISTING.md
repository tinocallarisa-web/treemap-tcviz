# AppSource Listing — Treemap by TCViz 1.0.0.0

Copy ready to paste into Partner Center, English only. **Editing this file does not change the offer**: every field
is pasted by hand in Partner Center. The description is pasted as HTML: `python C:\tcviz\utillaje\ficha_html.py .`
writes `docs/APPSOURCE-DESCRIPTION.html`.

Limits measured in Partner Center: *Search results summary* 100 characters, *Description* 5,000 characters including
the HTML tags (cut silently), *Certification notes* 2,500 counted with CRLF and **cleared on every resubmission**.

Rules for this listing: no comparison with other marketplace visuals by name; compare only with the native Power BI
treemap. No superlatives that cannot be proven. "Power BI" with capitals. "Dynamic format strings" and "conditional
formatting (fx)" written as such: OKviz looks for them. Never mention the organisation licence here (policy 100.4).

---

## Offer name

```
Treemap by TCViz
```

## Search results summary (max 100)

```
Treemap with group headers, percent labels that fit, honest Others; change vs last year in Pro.
```

## Keywords (3)

```
treemap
year over year
product mix
```

- `treemap` — the name of the type: whoever types it wants one, and the offer has to be found by it even though the
  native visual competes for it.
- `year over year` — the problem Pro solves: whoever searches it has a comparison to show. Inferred, no volume data.
- `product mix` — the question a treemap answers in sales and category management. Alternative: `part to whole`.
  Never `hierarchy chart`: it brings people who want a decomposition tree.

## Description

```
A treemap is good at one thing: showing what is big. It does not tell you what share each tile is of its group, what changed since last year, or what was too small to get a label. The native Power BI treemap writes no percent, and its rectangles cannot be coloured with conditional formatting.

Treemap by TCViz keeps the picture and fixes the reading. Every group is framed with its own header, total and percent; every tile says what it is, how much and what share, writing each part only when it fits. What is not drawn is counted under the chart.

READ THE MIX

• One or two levels of framed groups, each header with its total and its percent
• Tile labels with category, value and percent of the parent group or of the grand total
• Small items grouped into an honest Others you open with a click; Top N per group
• A side list that names the large tiles too narrow for a label
• Negative, zero and blank values counted in a note under the chart, negatives with their sum
• Click a group header to zoom in; lasso to select several tiles; drilldown on Details

PRO

• Comparison: the change against last year or the target on every tile and every header, and tiles coloured by the change
• Color by measure: every tile on a continuous or stepped scale with a legend — margin, growth, rating
• Up to three more values inside the label, such as litres or units
• Small multiples, one treemap per area or year
• Conditional formatting (fx) on each detail tile; six collection style templates

FREE AND PRO

The free version is a complete treemap: groups, headers, percentages, Others, the side list, zoom, lasso, a legend of the group colours and conditional formatting (fx) on the tiles when each tile is a group. Pro adds the reading of what changed and why. Turn on a Pro capability while editing without a licence and it is drawn working, on your own data, under a "Pro preview" watermark that names it; reading view shows the free result.

WORKS LIKE A NATIVE VISUAL

• Click a tile to filter the page; Ctrl+click for several; highlight from other visuals; bookmarks restore the selection; report page tooltips
• Power BI context menu, keyboard navigation, screen-reader descriptions, high contrast, patterns and reduce motion
• The number format of the measure, dynamic format strings included; Format pane and texts in 12 languages
• Report theme style, format on the canvas, a setup guide and a start screen; layouts for large, medium and small visuals

PRIVACY

The visual makes no network requests and declares no privileges, so Power BI does not let it send anything anywhere. Everything is computed inside your report.

GETTING STARTED

1. Group: one or two fields for the framed groups — channel, region, category.
2. Details: the tiles inside each group — product, brand, customer.
3. Value: sales, cost or units. With Pro, add last year to Comparison.

Documentation, FAQ and sample data: https://tinocallarisa-web.github.io/treemap-tcviz/support.html
Questions: https://github.com/tinocallarisa-web/treemap-tcviz/discussions
Support: support@tcviz.com
```

## Plan

| Field | Value |
|---|---|
| Plan ID | **`treemap-pro`** (exactly this: the code accepts it and any other paid plan of this offer) |
| Plan name | Treemap Pro |
| Price | 0.99 USD per user per month, 9.99 USD per user per year, as Marimekko (confirmed by Tino 18-11-2026; round local prices with `utillaje/redondear_precios.py`) |
| Trial | None, as Marimekko, Radar and Box & Whisker |
| Plan description | Pro adds the change against the prior period or the target on every tile, with tiles coloured by the change; colour by a measure with a legend; up to three more values in the label; small multiples; conditional formatting (fx) on each detail tile; and six style templates. Includes everything in the free version. |

## Offer setup

| Field | Value |
|---|---|
| Offer ID | `treemap-tcviz` (the code expects `tino_callarisa.treemap-tcviz.<plan>`) |
| Offer alias | `treemap-by-tcviz` (internal to Partner Center, buyers do not see it; Partner Center only accepts 3-50 lowercase letters, numbers, hyphens and underscores) |
| Categories | Part-to-whole; Comparison |
| Industries | Retail; Financial services |
| Video | https://www.youtube.com/watch?v=6gEdSGMC9FY |
| Support / documentation | https://tinocallarisa-web.github.io/treemap-tcviz/support.html |
| Privacy | https://tinocallarisa-web.github.io/treemap-tcviz/privacy.html |
| Terms (EULA) | https://tinocallarisa-web.github.io/treemap-tcviz/terms.html |
| Logo | `assets/logo_300x300.png` |
| Screenshots | `assets/Screenshot_1.png` … `Screenshot_5.png` (1366x768) |
| Infographics | `assets/infographic.png`, `assets/infographic-pro.png` |
| Certification notes | `docs/CERTIFICATION-NOTES-SHORT.txt` |
| Sample .pbix | built with the **production** package only, with this visual only, no `_test` |
