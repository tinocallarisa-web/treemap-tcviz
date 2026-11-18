# Website product page — Treemap by TCViz 1.0.0.0

Entry for `C:\tcviz\web\src\data.jsx` (array `PRODUCTS`, after `line-chart`). **Publish it before submitting**: the start
screen of the visual links to tcviz.com/product/treemap/ and the reviewer clicks it. `pending: true` until Microsoft
publishes the offer; the AppSource button works then. Then: icon `logos/icons/treemap.png` (from `assets/icon.png`),
screenshot and infographic with `node scripts/screenshots.js`, the guide is generated from this entry by
`scripts/guides.js`, `node scripts/build.js`.

Price as Marimekko (0.99 USD per user per month, 9.99 per year), confirmed by Tino 18-11-2026.

```js
  {
    id: "treemap", pending: true,
    docs: "https://tinocallarisa-web.github.io/treemap-tcviz/support.html",
    certified: false,
    screenshot: "/logos/screenshots/treemap.png?v=1",
    infographic: "/logos/screenshots/treemap-infographic.png?v=1",
    appSource: "https://marketplace.microsoft.com/en-us/product/tino_callarisa.treemap-tcviz?tab=Overview",
    youtube: "https://www.youtube.com/watch?v=6gEdSGMC9FY",
    guide: "/guides/treemap.html",
    name: "Treemap by TCViz",
    icon: "/logos/icons/treemap.png",
    tagline: "Treemap for Power BI: group headers with totals, percent labels that fit, an honest Others, the change vs last year.",
    seoTitle: "Treemap for Power BI: Percent Labels, Group Headers, Change vs Last Year | tcviz",
    seoDescription: "A Power BI treemap whose labels say what, how much and what share: framed groups with totals, an honest Others, negatives counted. Change vs last year and colour by margin in Pro.",
    category: "Hierarchy",
    price: 0.99,
    noTrial: true,
    version: "1.0.0.0",
    updated: "2026-11-18",
    downloads: 0,
    rating: 0,
    tags: ["Treemap", "Part to whole", "Product mix", "Year over year"],
    summary: "A treemap shows what is big. It does not tell you what share each tile is of its group, what changed since last year, or what was too small to get a label. Treemap by TCViz frames every group with its own header, total and percent, writes category, value and percent on each tile only where they fit, groups the smallest items into an honest Others you can open, names the tiles too narrow for a label in a side list, and counts negative and blank values under the chart instead of hiding them. Pro adds the change against the prior period on every tile, colour by a measure with a legend, more values in the label, small multiples and six style templates.",
    features: [
      { id: "F01", name: "Framed groups", desc: "One or two levels of groups, each with a header showing its total and its percent.", free: true, pro: true },
      { id: "F02", name: "Labels that fit", desc: "Category, value and percent of the parent group or the total, each written only when it fits.", free: true, pro: true },
      { id: "F03", name: "Honest Others", desc: "Tiles too small to read are grouped and counted; click Others to open it. Top N per group.", free: true, pro: true },
      { id: "F04", name: "What does not fit", desc: "Large tiles too narrow for a label are numbered and named in a side list.", free: true, pro: true },
      { id: "F05", name: "Nothing hidden", desc: "Negative, zero and blank values counted in a note, negatives with their sum; truncated rows said in the chart.", free: true, pro: true },
      { id: "F06", name: "Zoom and lasso", desc: "Click a header to zoom into the group; drag a lasso to select several tiles; drilldown on Details.", free: true, pro: true },
      { id: "F07", name: "Conditional formatting (fx)", desc: "fx on the tile colour when each tile is a group; on each detail tile in Pro.", free: true, pro: true },
      { id: "F08", name: "Native interactions", desc: "Cross-filtering, highlight, bookmarks, context menu, keyboard, high contrast, patterns, reduce motion.", free: true, pro: true },
      { id: "F09", name: "Number format and 12 languages", desc: "The number format of the measure, dynamic format strings included; Format pane and texts in 12 languages.", free: true, pro: true },
      { id: "F10", name: "Change vs last year", desc: "The change against the prior period or the target on every tile and header; tiles coloured by the change.", free: false, pro: true },
      { id: "F11", name: "Color by measure", desc: "Every tile on a continuous or stepped scale with a legend: margin, growth, rating.", free: false, pro: true },
      { id: "F12", name: "Label values", desc: "Up to three more measures inside the tile label.", free: false, pro: true },
      { id: "F13", name: "Small multiples", desc: "One treemap per area, year or country.", free: false, pro: true },
      { id: "F14", name: "Collection styles", desc: "Boardroom, Ledger, Editorial, Signal, Aurora and Terrace.", free: false, pro: true }
    ],
    dataRoles: [
      { role: "Group", kind: "Grouping", required: false, desc: "One or two fields: channel, region, category." },
      { role: "Details", kind: "Grouping", required: false, desc: "The tiles inside each group: product, brand, customer." },
      { role: "Value", kind: "Measure", required: true, desc: "Sales, cost or units: the size of each tile." },
      { role: "Comparison (Pro)", kind: "Measure", required: false, desc: "Last year or the target: the change on every tile." },
      { role: "Color by measure (Pro)", kind: "Measure", required: false, desc: "Margin or growth as the tile colour, with a legend." },
      { role: "Label values (Pro)", kind: "Measure", required: false, desc: "Up to 3 more measures in the label." },
      { role: "Small multiples (Pro)", kind: "Grouping", required: false, desc: "One treemap per value." },
      { role: "Tooltips", kind: "Measure", required: false, desc: "Extra values in the tooltip." }
    ],
    quickStart: [
      "Install Treemap by TCViz from Microsoft AppSource",
      "Drag one or two fields into Group: channel, then subchannel",
      "Drag the items into Details and sales into Value",
      "With Pro, add last year to Comparison and the margin to Color by measure"
    ],
    freemium: {
      free: "A complete treemap: one or two levels of framed groups with totals and percent, labels that fit, an honest Others you can open, Top N, the side list of what does not fit, negatives counted, zoom to a group, lasso, drilldown, conditional formatting (fx) when each tile is a group, a legend of the group colours, Report theme style, filtering, highlight, bookmarks, keyboard, high contrast and 12 languages.",
      pro: [
        "Change vs last year on every tile",
        "Tiles coloured by the change",
        "Color by measure with a legend",
        "Up to 3 more values in the label",
        "Small multiples",
        "fx on each detail tile",
        "Six collection styles"
      ]
    },
    formattingPane: [
      { group: "Style", items: "Report theme; Boardroom, Ledger, Editorial, Signal, Aurora, Terrace (Pro); setup guide" },
      { group: "Layout", items: "Order by value, name or model; percent of parent or total; Others and Top N" },
      { group: "Tiles", items: "Colour with fx, opacity, tile and group borders, space between groups" },
      { group: "Labels and headers", items: "Value, percent, text size, automatic contrast, decimals, side list; header total, colours" },
      { group: "Legend", items: "Group colours (free) or the colour scale (Pro); position, title, text size" },
      { group: "Color scale (Pro)", items: "Low, middle and high colours, middle point, classes" },
      { group: "Comparison (Pro)", items: "Show the change, comparison name, increase and decrease colours, colour by the change" },
      { group: "Small multiples (Pro)", items: "Columns, panel size, total in the title, gap, title size and colour" },
      { group: "Accessibility", items: "High contrast, focus, patterns, minimum text size, reduce motion" }
    ]
  },
```
