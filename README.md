# Treemap by TCViz

A Power BI custom visual: a treemap whose labels always say what each tile is, how much and what share. One or two levels of
framed groups with their own header and total, the percent with a stated base, an honest Others you can open, a side list for
the tiles too narrow for a label, and visible notes for negative values and truncated rows. Pro adds the change against the
prior period on every tile, colour by a measure with a legend, up to three more values in the label, small multiples and six
style templates.

- Documentation: https://tinocallarisa-web.github.io/treemap-tcviz/support.html
- Privacy: https://tinocallarisa-web.github.io/treemap-tcviz/privacy.html · Terms: https://tinocallarisa-web.github.io/treemap-tcviz/terms.html
- Questions: https://github.com/tinocallarisa-web/treemap-tcviz/discussions · support@tcviz.com
- Video: https://www.youtube.com/watch?v=6gEdSGMC9FY
- Sample data: `sample/TreemapSampleData.xlsx` (Begudes Nord, a fictitious drinks company)

## Build

```
npm ci
node build-test.js          # test package, Pro forced (_test)
node build-test.js --free   # test package, real licence (_testfree)
```

Texts and the Format pane are generated: `python tools/gen_capabilities.py`, `python tools/extract_ui.py`, `python tools/i18n.py`.
Documentation: `python tools/gen_docs.py`. Screenshots from the simulator: `python tools/simulador/harness.py`.

© 2026 TCViz. Source published for transparency and review; see the Terms of Use.
