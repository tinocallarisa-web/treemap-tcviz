# Treemap by TCViz — Tips & Hints (1.0.0.0)

A treemap whose labels always say what each tile is, how much and what share. One or two levels of framed groups,
an honest Others, and notes for what is not drawn. This page is the short version of everything worth knowing.
Full documentation, with search: <https://tinocallarisa-web.github.io/treemap-tcviz/support.html>

## Quick start

1. Group: one or two fields for the framed groups — channel, then subchannel.
2. Details: the tiles inside each group — brand, product, customer.
3. Value: sales, cost or units.

The most common surprise: a tile has no label. It is too small for one. Make the visual larger, lower the largest
text size, or read the numbered side list on the right and the tooltip.

## Field wells

| Well | Limit | What it does |
|---|---|---|
| Group | up to 2 fields | Framed groups with a header: total, percent and, with Pro, the change. Two fields nest. |
| Details | 1 field | The tiles inside each group. A hierarchy gives drilldown. |
| Value | 1 measure | The area of each tile. Negative, zero and blank values are not drawn and are counted in a note. |
| Comparison (Pro) | 1 measure | Last year or the target: the change on every tile and header. |
| Color by measure (Pro) | 1 measure | Margin or growth as the tile colour, on a scale with a legend. |
| Label values (Pro) | up to 3 measures | More values inside the label, such as litres. |
| Small multiples (Pro) | 1 field | One treemap per value — area, year, country. |
| Tooltips | up to 10 | Extra values in the tooltip; report page tooltips work too. |

Rows: up to 30,000 combinations of group, detail and panel at a time. In the service the visual asks for up to 20
more blocks; in Desktop it uses the first one, and a warning icon and a note say when rows were left out.

## Reading it

- Area is the value. Compare tiles by size inside a group, and groups by their header.
- The percent always has a stated base: the parent group or the grand total (Format → Layout → Percent of). The
  tooltip names it and shows both.
- Others groups the tiles too small to read (below about 4 × 4 px), inside each group. Inside a group, click it to
  zoom in; Ctrl+click selects it. Its tooltip lists its five largest members.
- The numbered side list names the large tiles too narrow for a label (large visuals only).
- What is not drawn is counted under the chart: negatives with their sum, zeros and blanks, items only in the
  comparison period. The note cannot be turned off.

## Format pane

- Style template — Report theme (free) or Boardroom, Ledger, Editorial, Signal, Aurora, Terrace (Pro). Your own
  settings win. The setup guide can be turned back on here.
- Layout — order by value, name or model order; percent of parent or total; Others on or off, its label and colour;
  Top N per group.
- Tiles — colour with conditional formatting (fx), opacity, tile and group borders, space between groups.
- Tile labels — value, percent, largest text size, colour (empty = automatic contrast), decimals, bold, the side list.
- Group headers, Color scale, Legend (group colours free, scale in Pro), Comparison, Small multiples, Accessibility,
  Background.
- Format on the canvas: in format mode, click a tile, a label, a header, the legend or the background.

## Pro

- Comparison: the change against last year or the target on every tile and header. Tiles are coloured by the
  change by default — green grew, red fell; a measure in Color by measure takes precedence. Items with no prior
  value say "new"; a negative or zero comparison shows the difference instead of a percent.
- Color by measure: continuous or stepped (Classes), with a middle point that is 0 automatically when values cross it.
  Give a percentage measure a percentage format so the legend reads 34% and not 0.34.
- Label values: up to three more measures in the label, with their own format.
- Small multiples: panels the same size, or proportional to their total; total in the title.
- Conditional formatting (fx) on each detail tile; the six collection styles.

## Interaction

- Click a tile to filter the page; Ctrl+click adds; click again or the background to clear.
- Drag on the chart to draw a lasso; Shift+drag adds.
- Click a group header to zoom into the group; the breadcrumb, Esc or Backspace go back. Bookmarks keep the
  selection, not the zoom — on purpose.
- Keyboard: Tab to the chart, arrows between headers, tiles and the side list, Home/End, Enter to select or zoom,
  Esc to go up or clear, the context-menu key for the Power BI menu.

## Good to know

- "Every tile says new": the comparison measure is blank for the prior period — usually a time-intelligence
  function with no single year in context. Filter the page to one year.
- fx in the free version colours the tiles when each tile is a group (no field in Details); with Details it is Pro.
- Reduce motion turns off the zoom animation; high contrast and the system setting do too.
- A measure cannot share the name of a column in Power BI; rename the field in the well (double-click) to change the
  name the visual shows.

## Free and Pro

Free is a complete treemap: framed groups with totals and percent, labels that fit, an honest Others, Top N, the side
list, nothing hidden, zoom, lasso, drilldown, fx when each tile is a group, a legend of group colours, Report theme,
filtering, highlight, bookmarks, keyboard, high contrast and 12 languages. While editing without a licence, Pro
features are drawn working on your own data under a Pro preview watermark; reading view shows the free result.

## Privacy

No network requests and no privileges: everything is computed inside your report.

Questions: <https://github.com/tinocallarisa-web/treemap-tcviz/discussions> · support@tcviz.com
