# -*- coding: utf-8 -*-
"""Genera capabilities.json y tools/caps_en.json a partir de una sola definición.

Ejecutar desde la raíz del repo:
    python tools/gen_capabilities.py && python tools/extract_ui.py && python tools/i18n.py
"""
import io, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

ROLES = [
    ("group", "Group", "Grouping", "One or two fields. Each value is a framed group with a header; two fields nest."),
    ("details", "Details", "Grouping", "The tiles inside each group: product, customer, account. A hierarchy here gives drilldown."),
    ("value", "Value", "Measure", "The size of each tile. Negative and blank values are not drawn and are counted below the chart."),
    ("color", "Color by measure (Pro)", "Measure", "Colours every tile by this measure on a scale with a legend: margin, growth, rating."),
    ("labelValues", "Label values (Pro)", "Measure", "Up to 3 more measures written inside the tile label."),
    ("comparison", "Comparison (Pro)", "Measure", "The same measure for the prior period or the target: the change goes on every tile."),
    ("panel", "Small multiples (Pro)", "Grouping", "One treemap per value; panels the same size or proportional to the total."),
    ("tooltips", "Tooltips", "Measure", "Extra values in the tooltip, up to 10."),
]

def E(*items):
    return [{"value": v, "displayName": n, "displayNameKey": k} for v, k, n in items]

TEMPLATES = E(("clean", "Enum_tpl_clean", "Report theme"),
              *[(k, "Enum_tpl_" + k, k.capitalize() + " (Pro)") for k in ("boardroom", "ledger", "editorial", "signal", "aurora", "terrace")])

# (objeto, nombre, [(prop, nombre, tipo)])  tipo: bool | num | text | color | enum:[...] | fmt
OBJECTS = [
    ("general", "General", [
        # F11: el formato dinámico de la medida llega por fila en values[i].objects[r].general.formatString
        ("formatString", "Format string", "fmt"),
    ]),
    ("style", "Style template", [
        ("template", "Template", TEMPLATES),
        ("guide", "Setup guide", "bool"),
    ]),
    ("layout", "Layout", [
        ("sort", "Order tiles by", E(("value", "Enum_sort_value", "Value"), ("name", "Enum_sort_name", "Name"), ("data", "Enum_sort_data", "Model order"))),
        ("percentOf", "Percent of", E(("auto", "Enum_pct_auto", "Automatic"), ("parent", "Enum_pct_parent", "Parent group"), ("total", "Enum_pct_total", "Grand total"))),
        ("groupSmall", "Group small items into Others", "bool"),
        ("topN", "Top N per group (0 = all)", "num"),
        ("othersLabel", "Others label", "text"),
        ("othersColor", "Others color", "color"),
    ]),
    ("tiles", "Tiles", [
        ("fill", "Color", "color"),
        ("opacity", "Opacity %", "num"),
        ("borderColor", "Tile border color", "color"),
        ("borderWidth", "Tile border width", "num"),
        ("groupBorderColor", "Group border color", "color"),
        ("groupBorderWidth", "Group border width", "num"),
        ("groupGap", "Space between groups", "num"),
    ]),
    ("labels", "Tile labels", [
        ("show", "Show", "bool"),
        ("showValue", "Value", "bool"),
        ("showPercent", "Percent", "bool"),
        ("fontSize", "Largest text size", "num"),
        ("color", "Text color (empty = automatic)", "color"),
        ("decimals", "Decimals of the percent", "num"),
        ("bold", "Bold category", "bool"),
        ("rail", "List what does not fit", "bool"),
    ]),
    ("headers", "Group headers", [
        ("show", "Show", "bool"),
        ("showTotal", "Total and percent", "bool"),
        ("fontSize", "Text size", "num"),
        ("color", "Text color", "color"),
        ("background", "Header background", "color"),
        ("bold", "Bold", "bool"),
    ]),
    ("colorScale", "Color scale", [
        ("minColor", "Low color", "color"),
        ("midColor", "Middle color", "color"),
        ("maxColor", "High color", "color"),
        ("midpoint", "Middle point", E(("auto", "Enum_mid_auto", "Automatic (0 if values cross it)"), ("none", "Enum_mid_none", "None (middle to high color)"), ("value", "Enum_mid_value", "Custom value"))),
        ("midValue", "Custom middle value", "num"),
        ("classes", "Classes (0 = continuous)", "num"),
    ]),
    ("legend", "Legend", [
        ("show", "Show", "bool"),
        ("position", "Position", E(("bottom", "Enum_lpos_bottom", "Bottom"), ("top", "Enum_lpos_top", "Top"))),
        ("showTitle", "Title", "bool"),
        ("titleText", "Title text (empty = field name)", "text"),
        ("fontSize", "Text size", "num"),
        ("color", "Text color (empty = automatic)", "color"),
    ]),
    ("comparison", "Comparison", [
        ("show", "Show the change", "bool"),
        ("label", "Comparison name", "text"),
        ("positiveColor", "Increase color", "color"),
        ("negativeColor", "Decrease color", "color"),
        ("colorByChange", "Color tiles by the change", "bool"),
    ]),
    ("smallMultiples", "Small multiples", [
        ("columns", "Columns (0 = automatic)", "num"),
        ("panelSize", "Panel size", E(("same", "Enum_sm_same", "Same size"), ("proportional", "Enum_sm_prop", "Proportional to the total"))),
        ("showTotal", "Total in the title", "bool"),
        ("gap", "Space between panels", "num"),
        ("titleSize", "Title size", "num"),
        ("titleColor", "Title color", "color"),
    ]),
    ("accessibility", "Accessibility", [
        ("highContrast", "High contrast", E(("auto", "Enum_hc_auto", "Automatic (Windows setting)"), ("on", "Enum_hc_on", "On"))),
        ("focusColor", "Focus color", "color"),
        ("focusWidth", "Focus width", "num"),
        ("patterns", "Pattern on Others and n/a", "bool"),
        ("dataPatterns", "Patterns on data tiles", "bool"),
        ("minTextSize", "Minimum text size", "num"),
        ("reduceMotion", "Reduce motion", "bool"),
        ("labelContrast", "Automatic label contrast", "bool"),
    ]),
    ("background", "Background", [
        ("color", "Color", "color"),
    ]),
]

def ptype(t):
    if t == "bool": return {"bool": True}
    if t == "num": return {"numeric": True}
    if t == "text": return {"text": True}
    if t == "color": return {"fill": {"solid": {"color": True}}}
    if t == "fmt": return {"formatting": {"formatString": True}}
    return {"enumeration": t}

def main():
    en = {}
    roles = []
    for name, disp, kind, desc in ROLES:
        k = f"Role_{name}"
        en[k] = disp; en[k + "_Desc"] = desc
        roles.append({"name": name, "kind": kind, "displayName": disp, "displayNameKey": k,
                      "description": desc, "descriptionKey": k + "_Desc"})
    objects = {}
    for obj, disp, props in OBJECTS:
        en[f"Obj_{obj}"] = disp
        p = {}
        for prop, pd, t in props:
            key = f"Prop_{obj}_{prop}"
            en[key] = pd
            p[prop] = {"displayName": pd, "displayNameKey": key, "type": ptype(t)}
            if isinstance(t, list):
                for it in t: en[it["displayNameKey"]] = it["displayName"]
        objects[obj] = {"displayName": disp, "displayNameKey": f"Obj_{obj}", "properties": p}
    caps = {
        "dataRoles": roles,
        "dataViewMappings": [{
            "conditions": [{"group": {"max": 2}, "details": {"max": 1}, "value": {"max": 1}, "color": {"max": 1},
                            "labelValues": {"max": 3}, "comparison": {"max": 1}, "panel": {"max": 1}, "tooltips": {"max": 10}}],
            "categorical": {
                "categories": {
                    # una fila por grupo × detalle × panel: cada tesela lleva su propia identidad
                    "select": [{"bind": {"to": "group"}}, {"bind": {"to": "details"}}, {"bind": {"to": "panel"}}],
                    "dataReductionAlgorithm": {"window": {"count": 30000}},
                },
                "values": {
                    "select": [{"bind": {"to": "value"}}, {"bind": {"to": "color"}}, {"bind": {"to": "labelValues"}},
                               {"bind": {"to": "comparison"}}, {"bind": {"to": "tooltips"}}],
                },
            },
        }],
        "objects": objects,
        "tooltips": {"supportedTypes": {"default": True, "canvas": True}, "roles": ["tooltips"]},
        "drilldown": {"roles": ["details"]},
        "sorting": {"default": {}},
        "supportsHighlight": True,
        "supportsLandingPage": True,
        "supportsEmptyDataView": True,
        "supportsKeyboardFocus": True,
        "supportsMultiVisualSelection": True,
        "privileges": [],
        "supportsOnObjectFormatting": True,
        "enablePointerEventsFormatMode": True,
    }
    io.open(os.path.join(ROOT, "capabilities.json"), "w", encoding="utf-8", newline="\n").write(
        json.dumps(caps, indent=2, ensure_ascii=False) + "\n")
    io.open(os.path.join(ROOT, "tools", "caps_en.json"), "w", encoding="utf-8", newline="\n").write(
        json.dumps(en, indent=2, ensure_ascii=False) + "\n")
    print("capabilities.json:", len(roles), "roles,", len(objects), "objects,", len(en), "keys")

if __name__ == "__main__":
    main()
