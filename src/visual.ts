"use strict";

import powerbi from "powerbi-visuals-api";
import "./../style/visual.less";
import { valueFormatter } from "powerbi-visuals-utils-formattingutils";
import { dataViewWildcard } from "powerbi-visuals-utils-dataviewutils";
import {
    HtmlSubSelectableClass, HtmlSubSelectionHelper, SubSelectableDisplayNameAttribute,
    SubSelectableObjectNameAttribute, SubSelectableTypeAttribute,
} from "powerbi-visuals-utils-onobjectutils";
import { hierarchy, treemap, treemapSquarify, HierarchyRectangularNode } from "d3-hierarchy";
import { STRINGS } from "./strings";
import { LANDING_ICON } from "./landingIcon";

import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;
import IVisualHost = powerbi.extensibility.visual.IVisualHost;
import ISelectionId = powerbi.visuals.ISelectionId;
import ISelectionManager = powerbi.extensibility.ISelectionManager;
import DataView = powerbi.DataView;
import DataViewValueColumn = powerbi.DataViewValueColumn;

const SVG = "http://www.w3.org/2000/svg";

// ─── Licencia (igual que el Marimekko) ────────────────────────────────────────

/** Plan de pago. El Service ID que llega es editor.oferta.plan; se acepta también el Plan ID solo. */
const PLAN_IDS = ["treemap-pro"];
/** Y cualquier otro plan de pago de esta oferta (tramos, anual, privados) sin sacar versión. */
const OFFER_PREFIX = "tino_callarisa.treemap-tcviz.";
const STATE_ACTIVE = 1;
const STATE_WARNING = 2;
/** LicenseNotificationType.General: const enum, en runtime hace falta el número. */
const NOTIFY_GENERAL = 0;

/** Small multiples sin licencia: los primeros paneles, con marca de agua. */
const PREVIEW_PANELS = 4;
/** Carril de lo que no cabe: líneas como máximo, alto del título y de cada línea. */
const RAIL_MAX = 8, RAIL_TITLE_H = 18, RAIL_ITEM_H = 30;
/** Una tesela por debajo de ~4×4 px no se puede leer ni pulsar: va a "Others". */
const MIN_TILE_AREA = 16;

function matchesPlan(sp: string, planId: string): boolean {
    return sp === planId || sp.endsWith("." + planId);
}
function isOurPaidPlan(spIdentifier: unknown): boolean {
    const sp = String(spIdentifier ?? "");
    if (PLAN_IDS.some(id => matchesPlan(sp, id))) return true;
    return sp.startsWith(OFFER_PREFIX) && !/free/i.test(sp.slice(OFFER_PREFIX.length));
}

/** Enlaces de la pantalla de inicio. ?ref= cuenta en la web las visitas que llegan desde el visual. */
const URL_GUIDE = "https://tinocallarisa-web.github.io/treemap-tcviz/support.html";
const URL_PRODUCT = "https://tcviz.com/product/treemap/?ref=visual-treemap";
const URL_VIDEO = "https://www.youtube.com/watch?v=6gEdSGMC9FY";

// ─── Ajustes ──────────────────────────────────────────────────────────────────

interface Settings {
    template: string;
    sort: string; percentOf: string; groupSmall: boolean; topN: number; othersLabel: string; othersColor: string;
    fill: string; opacity: number; borderColor: string; borderWidth: number; groupBorderColor: string; groupBorderWidth: number; groupGap: number;
    labels: boolean; showValue: boolean; showPercent: boolean; labelFont: number; labelColor: string; labelDecimals: number; labelBold: boolean; rail: boolean;
    headers: boolean; headerTotal: boolean; headerFont: number; headerColor: string; headerBg: string; headerBold: boolean;
    minColor: string; midColor: string; maxColor: string; midpoint: string; midValue: number; classes: number; legend: boolean;
    legendPos: string; legendTitle: boolean; legendTitleText: string; legendFont: number; legendColor: string;
    cmpShow: boolean; cmpLabel: string; posColor: string; negColor: string; colorByChange: boolean;
    smCols: number; smGap: number; smTitleSize: number; smTitleColor: string; smSize: string; smTotals: boolean;
    hcMode: string; focusColor: string; focusWidth: number; patterns: boolean; dataPatterns: boolean; minText: number;
    reduceMotion: boolean; labelContrast: boolean;
    background: string; guide: boolean;
}

const DEFAULTS: Settings = {
    template: "clean",
    sort: "value", percentOf: "auto", groupSmall: true, topN: 0, othersLabel: "", othersColor: "#C8C6C4",
    fill: "", opacity: 100, borderColor: "#FFFFFF", borderWidth: 1, groupBorderColor: "#FFFFFF", groupBorderWidth: 2, groupGap: 3,
    labels: true, showValue: true, showPercent: true, labelFont: 18, labelColor: "", labelDecimals: 0, labelBold: true, rail: true,
    headers: true, headerTotal: true, headerFont: 11, headerColor: "#252423", headerBg: "", headerBold: true,
    minColor: "#C4314B", midColor: "#F3F2F1", maxColor: "#2B6CB0", midpoint: "auto", midValue: 0, classes: 0, legend: true,
    legendPos: "bottom", legendTitle: true, legendTitleText: "", legendFont: 9, legendColor: "",
    cmpShow: true, cmpLabel: "", posColor: "#107C10", negColor: "#C4314B", colorByChange: true,
    smCols: 0, smGap: 10, smTitleSize: 12, smTitleColor: "#252423", smSize: "same", smTotals: true,
    hcMode: "auto", focusColor: "#1F4E80", focusWidth: 2, patterns: true, dataPatterns: false, minText: 9,
    reduceMotion: false, labelContrast: true,
    background: "", guide: true,
};

/**
 * Plantillas: un punto de partida. Solo rellenan lo que el usuario no ha tocado. "clean" es el tema del
 * informe y es gratis; las otras cinco son Pro (vista previa con marca de agua).
 */
/**
 * Los seis estilos de la colección (Pro, con vista previa), con los mismos tokens que KPI Card, Pareto, Line Chart e
 * Histogram: una página en Boardroom se ve como un solo informe. "clean" = Report theme (gratis, por defecto).
 */
const PRO_STYLES = ["boardroom", "ledger", "editorial", "signal", "aurora", "terrace"];
interface StyleTokens { bg: string; text: string; axis: string; grid: string; plan: string; up: string; down: string; series: string[]; font?: string; grad?: string; }
const STYLE_TOKENS: Record<string, StyleTokens> = {
    boardroom: { bg: "#16263D", text: "#F2F0E8", axis: "#9FB0C6", grid: "#2A3E5C", plan: "#6FCF97", up: "#6FCF97", down: "#EB8A7B", series: ["#C9A45C", "#8FB8E8", "#EB8A7B", "#6FCF97", "#C5D3E3"] },
    ledger: { bg: "#FBF8EF", text: "#231F16", axis: "#6E6652", grid: "#D9D2BE", plan: "#946A10", up: "#2F6B3B", down: "#A32A2A", series: ["#7A1F1F", "#3A3528", "#2F6B3B", "#946A10", "#B7AD92"], font: "Georgia, serif" },
    editorial: { bg: "#FFFFFF", text: "#111111", axis: "#5F5F5F", grid: "#E2E2E2", plan: "#111111", up: "#111111", down: "#D7263D", series: ["#D7263D", "#111111", "#5F5F5F", "#BDBDBD", "#8C1C2B"], font: "Georgia, serif" },
    signal: { bg: "#FFFFFF", text: "#14202B", axis: "#566472", grid: "#D9DEE4", plan: "#B7791F", up: "#1F7A4D", down: "#C0392B", series: ["#1F7A4D", "#14202B", "#B7791F", "#C0392B", "#9AA5B1"] },
    aurora: { bg: "#10395E", text: "#FFFFFF", axis: "#C5D3E3", grid: "#3A5C7E", plan: "#FFD27D", up: "#7CE7D0", down: "#FF9DB0", series: ["#7CE7D0", "#FFD27D", "#FF9DB0", "#9DB7FF", "#C5D3E3"], grad: "linear-gradient(135deg, #1B1147, #10395E 50%, #0B5A5E)" },
    terrace: { bg: "#FBF5EC", text: "#3A2A1E", axis: "#7A6450", grid: "#E5D6C2", plan: "#5E7128", up: "#5E7128", down: "#B5372A", series: ["#B5532A", "#5E7128", "#B5782A", "#B5372A", "#C9A77E"] },
};
const TEMPLATES: Record<string, Partial<Settings>> = { clean: {} };
for (const k of PRO_STYLES) {
    const t = STYLE_TOKENS[k];
    // Los huecos entre teselas y grupos toman el fondo del estilo; las cabeceras, una banda del color de la rejilla.
    TEMPLATES[k] = { borderColor: t.bg, borderWidth: 1, groupBorderColor: t.bg, headerBg: t.grid, headerColor: t.text,
        othersColor: t.grid, posColor: t.up, negColor: t.down, minColor: t.down, midColor: t.grid, maxColor: t.up,
        smTitleColor: t.axis, focusColor: t.plan };
}


type Objects = powerbi.DataViewObjects | undefined;

function readSettings(objects: Objects): Settings {
    const tplName = (objects?.["style"]?.["template"] as string) || DEFAULTS.template;
    const tpl = TEMPLATES[tplName] || {};
    const pick = <K extends keyof Settings>(obj: string, prop: string, key: K): Settings[K] => {
        const raw = objects?.[obj]?.[prop];
        if (raw !== undefined && raw !== null) {
            if (typeof raw === "object" && (raw as any).solid) return (raw as any).solid.color as Settings[K];
            return raw as Settings[K];
        }
        return (tpl[key] !== undefined ? tpl[key] : DEFAULTS[key]) as Settings[K];
    };
    return {
        template: tplName,
        sort: pick("layout", "sort", "sort"), percentOf: pick("layout", "percentOf", "percentOf"), groupSmall: pick("layout", "groupSmall", "groupSmall"),
        topN: pick("layout", "topN", "topN"), othersLabel: pick("layout", "othersLabel", "othersLabel"), othersColor: pick("layout", "othersColor", "othersColor"),
        fill: pick("tiles", "fill", "fill"), opacity: pick("tiles", "opacity", "opacity"),
        borderColor: pick("tiles", "borderColor", "borderColor"), borderWidth: pick("tiles", "borderWidth", "borderWidth"),
        groupBorderColor: pick("tiles", "groupBorderColor", "groupBorderColor"), groupBorderWidth: pick("tiles", "groupBorderWidth", "groupBorderWidth"),
        groupGap: pick("tiles", "groupGap", "groupGap"),
        labels: pick("labels", "show", "labels"), showValue: pick("labels", "showValue", "showValue"), showPercent: pick("labels", "showPercent", "showPercent"),
        labelFont: pick("labels", "fontSize", "labelFont"), labelColor: pick("labels", "color", "labelColor"),
        labelDecimals: pick("labels", "decimals", "labelDecimals"), labelBold: pick("labels", "bold", "labelBold"), rail: pick("labels", "rail", "rail"),
        headers: pick("headers", "show", "headers"), headerTotal: pick("headers", "showTotal", "headerTotal"),
        headerFont: pick("headers", "fontSize", "headerFont"), headerColor: pick("headers", "color", "headerColor"),
        headerBg: pick("headers", "background", "headerBg"), headerBold: pick("headers", "bold", "headerBold"),
        minColor: pick("colorScale", "minColor", "minColor"), midColor: pick("colorScale", "midColor", "midColor"), maxColor: pick("colorScale", "maxColor", "maxColor"),
        midpoint: pick("colorScale", "midpoint", "midpoint"), midValue: pick("colorScale", "midValue", "midValue"),
        classes: pick("colorScale", "classes", "classes"), legend: pick("legend", "show", "legend"), legendPos: pick("legend", "position", "legendPos"),
        legendTitle: pick("legend", "showTitle", "legendTitle"), legendTitleText: pick("legend", "titleText", "legendTitleText"),
        legendFont: pick("legend", "fontSize", "legendFont"), legendColor: pick("legend", "color", "legendColor"),
        cmpShow: pick("comparison", "show", "cmpShow"), cmpLabel: pick("comparison", "label", "cmpLabel"),
        posColor: pick("comparison", "positiveColor", "posColor"), negColor: pick("comparison", "negativeColor", "negColor"),
        colorByChange: pick("comparison", "colorByChange", "colorByChange"),
        smCols: pick("smallMultiples", "columns", "smCols"), smGap: pick("smallMultiples", "gap", "smGap"),
        smTitleSize: pick("smallMultiples", "titleSize", "smTitleSize"), smTitleColor: pick("smallMultiples", "titleColor", "smTitleColor"),
        smSize: pick("smallMultiples", "panelSize", "smSize"), smTotals: pick("smallMultiples", "showTotal", "smTotals"),
        hcMode: pick("accessibility", "highContrast", "hcMode"), focusColor: pick("accessibility", "focusColor", "focusColor"),
        focusWidth: pick("accessibility", "focusWidth", "focusWidth"), patterns: pick("accessibility", "patterns", "patterns"),
        dataPatterns: pick("accessibility", "dataPatterns", "dataPatterns"), minText: pick("accessibility", "minTextSize", "minText"),
        reduceMotion: pick("accessibility", "reduceMotion", "reduceMotion"), labelContrast: pick("accessibility", "labelContrast", "labelContrast"),
        background: pick("background", "color", "background"), guide: pick("style", "guide", "guide"),
    };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

// ─── Color ────────────────────────────────────────────────────────────────────

function hexToRgb(hex: string): [number, number, number] | null {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((hex || "").trim());
    if (!m) return null;
    let h = m[1];
    if (h.length === 3) h = h.split("").map(c => c + c).join("");
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgbToHex(r: number, g: number, b: number): string {
    return "#" + [r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
}
function lerpColor(a: string, b: string, t: number): string {
    const x = hexToRgb(a), y = hexToRgb(b);
    if (!x || !y) return t < 0.5 ? a : b;
    return rgbToHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t);
}
/** Luminancia relativa WCAG. */
function luminance(hex: string): number {
    const c = hexToRgb(hex);
    if (!c) return 1;
    const f = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
function contrastRatio(a: string, b: string): number {
    const la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
/**
 * Nombre corto para escribir dentro de la tesela: sin el "Sum of" que Power BI antepone a una columna resumida
 * ("Sum of Litres" → "Litres"). El tooltip conserva el nombre completo.
 */
function shortName(n: string): string {
    const m = /^(Sum of|Average of|Count of|Suma de|Promedio de|Recuento de|Soma de|Média de|Contagem de|Somme de|Moyenne de|Nombre de|Summe von|Mittelwert von|Anzahl von|Somma di|Media di|Conteggio di|Som van|Gemiddelde van|Aantal van|Suma z|Średnia z|Liczba z)\s+/i.exec(n);
    return m && n.length > m[0].length ? n.slice(m[0].length) : n;
}
/**
 * El mismo tono, aclarado u oscurecido lo justo para leerse sobre el fondo (contraste ≥ 3,5): el verde sigue siendo
 * verde sobre una tesela oscura o clara. La flecha y el signo dicen el sentido aunque no se distinga el color.
 */
function legibleTone(color: string, bg: string): string {
    if (contrastRatio(color, bg) >= 3.5) return color;
    const toward = contrastRatio("#FFFFFF", bg) >= contrastRatio("#000000", bg) ? "#FFFFFF" : "#000000";
    for (let k = 0.15; k <= 1; k += 0.15) {
        const c = lerpColor(color, toward, k);
        if (contrastRatio(c, bg) >= 3.5) return c;
    }
    return toward;
}
/** El que más contrasta sobre el fondo: blanco o casi negro. */
function autoInk(bg: string): string {
    return contrastRatio("#FFFFFF", bg) >= contrastRatio("#252423", bg) ? "#FFFFFF" : "#252423";
}
/**
 * Tinta legible sobre un fondo. El color elegido se respeta allí donde se lee (contraste ≥ 4,5, texto normal WCAG);
 * con el contraste automático activo, solo en los fondos donde no se leería pasa a blanco o negro. Así una escala
 * de claro a oscuro no deja sin leer ni un extremo ni el otro. Sin contraste automático, el color elegido manda siempre.
 */
function readableInk(chosen: string, bg: string, auto: boolean): string {
    if (!bg) return chosen || "#252423";
    if (!chosen) return auto ? autoInk(bg) : "#252423";
    if (!auto || contrastRatio(chosen, bg) >= 4.5) return chosen;
    const alt = autoInk(bg);
    return contrastRatio(alt, bg) > contrastRatio(chosen, bg) ? alt : chosen;
}

// ─── Modelo ───────────────────────────────────────────────────────────────────

/** Una fila del modelo: grupo(s) × detalle × panel. */
interface Leaf {
    key: string; panel: string | null; groups: string[]; detail: string | null; name: string;
    value: number; cmp: number | null; cv: number | null; hl: number | null; extra: (number | null)[];
    ids: ISelectionId[]; tips: { name: string; value: string }[]; rule: string | null; fmt: string | undefined; order: number;
}

/** Nodo del árbol que se dibuja. Una hoja lleva su Leaf; "Others" lleva sus miembros. */
interface TNode {
    key: string; name: string; level: number; order: number;
    children?: TNode[]; leaf?: Leaf; members?: Leaf[]; value: number;
}

interface ProFeature { id: string; label: string; }

/** Lo que se ha dibujado de una tesela: para selección, lazo, teclado y tooltip. */
interface Tile {
    key: string; ids: ISelectionId[]; members: Leaf[]; leaf?: Leaf; others: boolean;
    cx: number; cy: number; node: HierarchyRectangularNode<TNode>; base: number; baseName: string; panelTotal: number;
    /** Cómo quedó la etiqueta: completa, con el nombre cortado o sin etiqueta. */
    lab: "full" | "cut" | "none";
}

type RNode = HierarchyRectangularNode<TNode>;

// ─── Visual ───────────────────────────────────────────────────────────────────

export class Visual implements IVisual {
    private host: IVisualHost;
    private root: HTMLDivElement;
    private svg: SVGSVGElement;
    private landingEl: HTMLDivElement;
    private watermarkEl: HTMLDivElement;
    private noteEl: HTMLDivElement;
    private selectionManager: ISelectionManager;
    private events: powerbi.extensibility.IVisualEventService;
    private loc: powerbi.extensibility.ILocalizationManager;
    private s: Settings = DEFAULTS;
    private leaves: Leaf[] = [];
    private panels: (string | null)[] = [null];
    private groupLevels = 0;
    private hasDetails = false;
    private groupNames: string[] = [];
    private detailName = "";
    private valueName = "";
    private colorName = "";
    private extraNames: string[] = [];
    private extraFormats: (string | undefined)[] = [];
    private colorFormat: string | undefined;
    private hasHighlights = false;
    private hasComparison = false;
    private hasColor = false;
    private hasRules = false;
    private negCount = 0; private negSum = 0; private blankCount = 0;
    private onlyCmpCount = 0; private onlyCmpSum = 0;
    private othersCount = 0;
    private valueFormat: string | undefined;
    private lastOptions: VisualUpdateOptions | null = null;
    private lastDv: DataView | undefined;
    private hasData = false;
    private focusKey = "";
    private restoredIds: ISelectionId[] = [];
    /** Clave de identidad -> hoja; hoja -> tesela dibujada (una hoja dentro de "Others" apunta a "Others"). */
    private idToLeaf = new Map<string, string>();
    private leafToTile = new Map<string, string>();
    private tiles = new Map<string, Tile>();
    private keySeq = 0;
    private keyboardNav = false;
    /** Zoom al grupo: estado de vista. No filtra, no se persiste y no lo guarda un marcador. */
    private zoom: string | null = null;
    /** Panel único dibujado: su grupo SVG, posición y tamaño, y el rectángulo de cada grupo (para animar el zoom). */
    private panelG: SVGGElement | null = null;
    /** Alto de lo que va encima del mosaico (la leyenda arriba). */
    private plotTop = 0;
    private panelBox = { y: 0, w: 0, h: 0 };
    private groupRects = new Map<string, { x0: number; y0: number; x1: number; y1: number }>();
    private animFrame = 0;
    private colorDomain: { lo: number; hi: number; mid: number | null } | null = null;
    private fmtCache = new Map<string, (v: number) => string>();
    // Lazo
    private drag: { x0: number; y0: number; x1: number; y1: number; on: boolean; add: boolean; id: number } | null = null;
    private lassoEl: SVGRectElement | null = null;
    private suppressClick = false;
    private singlePanel = true;
    /** Formato desde el lienzo (on-object): el clic selecciona qué formatear, no filtra datos. */
    public visualOnObjectFormatting: powerbi.extensibility.visual.VisualOnObjectFormatting;
    private subSelectionHelper: HtmlSubSelectionHelper;
    private formatMode = false;
    private guideEl: HTMLDivElement;
    private guideStep = 1;
    /** Filas por bloques: Power BI entrega 30.000 cada vez; el visual pide las siguientes. */
    private lastFetchCount = 0;
    private fetchRounds = 0;
    private truncatedAt = 0;
    private readonly MAX_FETCH_ROUNDS = 20;

    // Licencia
    private isPro = false;
    private licenseRequested = false;
    private licenseResolved = false;
    private licenseEnvUnsupported = false;
    private lastBlockedNotice = "";
    private licenseIconShown = false;
    private licenseIconTimer: number | null = null;
    private destroyed = false;

    constructor(options: VisualConstructorOptions) {
        this.host = options.host;
        this.events = options.host.eventService;
        this.loc = options.host.createLocalizationManager();
        this.selectionManager = options.host.createSelectionManager();

        this.root = document.createElement("div");
        this.root.className = "tctm";
        options.element.appendChild(this.root);
        this.svg = document.createElementNS(SVG, "svg") as SVGSVGElement;
        this.svg.setAttribute("role", "listbox");
        this.svg.setAttribute("aria-multiselectable", "true");
        this.root.appendChild(this.svg);
        this.landingEl = document.createElement("div");
        this.landingEl.className = "tctm-landing";
        this.root.appendChild(this.landingEl);
        this.noteEl = document.createElement("div");
        this.noteEl.className = "tctm-note";
        this.root.appendChild(this.noteEl);
        this.watermarkEl = document.createElement("div");
        this.watermarkEl.className = "tctm-watermark";
        this.watermarkEl.setAttribute("aria-hidden", "true");
        this.root.appendChild(this.watermarkEl);
        this.guideEl = document.createElement("div");
        this.guideEl.className = "tctm-guide";
        this.root.appendChild(this.guideEl);

        this.subSelectionHelper = HtmlSubSelectionHelper.createHtmlSubselectionHelper({
            hostElement: options.element,
            subSelectionService: options.host.subSelectionService,
            selectionIdCallback: () => undefined,
        });
        this.visualOnObjectFormatting = {
            getSubSelectionStyles: (subs) => this.getSubSelectionStyles(subs),
            getSubSelectionShortcuts: (subs) => this.getSubSelectionShortcuts(subs),
            getSubSelectables: (filter) => this.subSelectionHelper.getAllSubSelectables(filter),
        };

        this.svg.addEventListener("click", (e) => {
            if (this.suppressClick) { this.suppressClick = false; return; }
            if ((e.target as Element).closest?.("[data-pt],[data-hd],[data-crumb]")) return;
            if (!this.canInteract || this.formatMode) return;
            this.selectionManager.clear().then(() => this.paintSelection());
        });
        this.svg.addEventListener("contextmenu", (e) => {
            if ((e.target as Element).closest?.("[data-pt]")) return;
            e.preventDefault();
            if (!this.canInteract) return;
            this.selectionManager.showContextMenu({} as ISelectionId, { x: e.clientX, y: e.clientY });
        });
        this.svg.addEventListener("pointerdown", (e) => this.lassoStart(e));
        this.svg.addEventListener("pointermove", (e) => this.lassoMove(e));
        this.svg.addEventListener("pointerup", (e) => this.lassoEnd(e));
        this.svg.addEventListener("pointercancel", () => this.lassoCancel());
        // Marcadores y selección hecha desde fuera: solo repintar. Nunca persistProperties aquí.
        this.selectionManager.registerOnSelectCallback((ids: ISelectionId[]) => { this.restoredIds = ids || []; this.paintSelection(); });
    }

    public destroy(): void {
        this.destroyed = true;
        this.cancelLicenseIcon();
    }

    private get canInteract(): boolean {
        const h: any = this.host;
        return (h.hostCapabilities?.allowInteractions ?? h.allowInteractions) !== false;
    }

    // ── Textos ────────────────────────────────────────────────────────────────

    /**
     * Primero la tabla del bundle (src/strings.ts): Power BI Desktop solo traduce con getDisplayName
     * las claves declaradas en capabilities.json, y los textos propios del visual no lo están.
     */
    private t(key: string, fallback: string): string {
        const own = this.stringsFor()?.[key];
        if (own) return own;
        try { const v = this.loc.getDisplayName(key); return v && v !== key ? v : fallback; } catch { return fallback; }
    }

    private stringsFor(): Record<string, string> | undefined {
        const loc = String((this.host as any)?.locale || "");
        if (!loc || /^en/i.test(loc)) return undefined;
        if (STRINGS[loc]) return STRINGS[loc];
        const lang = loc.split("-")[0].toLowerCase();
        const k = Object.keys(STRINGS).sort().find(x => x.toLowerCase().startsWith(lang + "-"));
        return k ? STRINGS[k] : undefined;
    }

    private get culture(): string { return (this.host as any).locale; }

    // ── Update ────────────────────────────────────────────────────────────────

    public update(options: VisualUpdateOptions): void {
        this.events.renderingStarted(options);
        try {
            this.lastOptions = options;
            const dv = options.dataViews?.[0];
            this.lastDv = dv;
            this.s = readSettings(dv?.metadata?.objects);
            this.formatMode = !!(options as any).formatMode;
            this.subSelectionHelper.setFormatMode(this.formatMode);
            if (dv && this.streamSegments(options, dv)) {
                // Se ha pedido el siguiente bloque: Power BI volverá a llamar a update() con todo junto.
                this.events.renderingFinished(options);
                return;
            }
            this.hasData = this.readData(dv);
            if (this.hasData) this.requestLicense();
            this.draw();
            this.updateOutlines(options);
            this.events.renderingFinished(options);
        } catch (e) {
            this.events.renderingFailed(options, String(e));
            console.error("[Treemap]", e);
        }
    }

    private get isDesktop(): boolean {
        const env = Number((this.host as any)?.hostEnv);
        return isFinite(env) && env > 0 ? (env & 4) !== 0 : false;
    }

    private streamSegments(options: VisualUpdateOptions, dv: DataView): boolean {
        const op = (options as any).operationKind;
        if (op !== 1 && op !== 2) { this.lastFetchCount = 0; this.fetchRounds = 0; }
        this.truncatedAt = 0;
        if (!dv.metadata?.segment) return false;
        const loaded = dv.categorical?.categories?.[0]?.values?.length ?? 0;
        if (!this.isDesktop && loaded > this.lastFetchCount && this.fetchRounds < this.MAX_FETCH_ROUNDS) {
            this.lastFetchCount = loaded;
            this.fetchRounds++;
            if (this.host.fetchMoreData(true)) return true;
        }
        this.truncatedAt = loaded;
        return false;
    }

    // ── Pro: qué se pide y qué se dibuja ──────────────────────────────────────

    private isEditing(): boolean {
        const vm = (this.lastOptions as any)?.viewMode;
        return typeof vm === "number" && vm !== 0;
    }

    /** Vista previa: sin licencia, editando y con la licencia ya leída. En lectura, siempre el resultado gratuito. */
    private isPreview(): boolean {
        return !this.isPro && this.isEditing() && this.licenseResolved && !this.licenseEnvUnsupported;
    }

    /** Tokens del estilo de la colección que se dibuja (null con Report theme o alto contraste). */
    private look(): StyleTokens | null { return this.curLook; }
    private curLook: StyleTokens | null = null;
    private computeLook(): StyleTokens | null {
        const t = this.effective().template;
        return !this.hc().on && PRO_STYLES.indexOf(t) >= 0 ? STYLE_TOKENS[t] : null;
    }

    /** Tinta principal y secundaria: la del estilo, o la del tema del informe. */
    private inkMain(): string {
        const p: any = this.host.colorPalette;
        return this.look()?.text ?? p?.foreground?.value ?? "#252423";
    }
    private inkDim(): string {
        const p: any = this.host.colorPalette;
        return this.look()?.axis ?? p?.foregroundNeutralSecondary?.value ?? "#605E5C";
    }

    private get proActive(): boolean {
        return this.isPro || this.isPreview();
    }

    /** El usuario ha escrito este ajuste (no es el valor por defecto ni el de la plantilla). */
    private isSet(obj: string, prop: string): boolean {
        const v = this.lastDv?.metadata?.objects?.[obj]?.[prop];
        return v !== undefined && v !== null;
    }

    private roleBound(role: string): boolean {
        return !!this.lastDv?.metadata?.columns?.some(c => c.roles?.[role]);
    }

    /** Funciones de pago que el informe está pidiendo ahora (con nombre para la marca y el aviso). */
    private attemptedPro(): ProFeature[] {
        const out: ProFeature[] = [];
        const add = (on: boolean, id: string, key: string, fb: string) => { if (on) out.push({ id, label: this.t(key, fb) }); };
        add(this.roleBound("color"), "color", "Feat_color", "color by measure");
        add(this.roleBound("comparison"), "comparison", "Feat_comparison", "period comparison");
        add(this.roleBound("labelValues"), "labelValues", "Feat_labelValues", "extra label values");
        add(this.roleBound("panel"), "panel", "Feat_panel", "small multiples");
        add(this.s.template !== "clean", "style", "Feat_style", "style template");
        // fx por tesela con un campo en Details: el nativo solo colorea el grupo; colorear cada tesela es Pro.
        add(this.hasRules && this.hasDetails, "fxTiles", "Feat_fxTiles", "conditional color on each detail tile");
        return out;
    }

    /** Ajustes que se dibujan: sin Pro activo, la plantilla vuelve al tema del informe. */
    private effective(): Settings {
        if (this.proActive || this.s.template === "clean") return this.s;
        return { ...readSettings({ ...(this.lastDv?.metadata?.objects || {}), style: { template: "clean" } } as any) };
    }

    // ── Datos ─────────────────────────────────────────────────────────────────

    private name(v: any): string {
        return (v === null || v === undefined || v === "") ? this.t("UI_Blank", "(Blank)") : (v instanceof Date ? v.toLocaleDateString(this.culture) : String(v));
    }

    private num(v: any): number | null {
        if (v === null || v === undefined || v === "") return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
    }

    /** Color de regla (fx) de la fila: llega en la columna de valor o en la de categoría, según el host. */
    private ruleOf(cols: { objects?: powerbi.DataViewObjects[] }[], i: number): string | null {
        for (const c of cols) {
            const col = (c?.objects?.[i] as any)?.tiles?.fill?.solid?.color;
            if (typeof col === "string" && col) return col;
        }
        return null;
    }

    /**
     * Una hoja por fila (grupo × detalle × panel). Negativos, ceros y vacíos no se dibujan: un área no puede
     * ser negativa. Se cuentan para el pie. false = no hay nada que dibujar (pantalla de inicio).
     */
    private readData(dv: DataView | undefined): boolean {
        this.leaves = []; this.panels = [null]; this.idToLeaf.clear();
        this.hasHighlights = false; this.hasComparison = false; this.hasColor = false; this.hasRules = false;
        this.negCount = 0; this.negSum = 0; this.blankCount = 0; this.onlyCmpCount = 0; this.onlyCmpSum = 0;
        this.extraNames = []; this.extraFormats = [];
        const cat = dv?.categorical;
        const cats = cat?.categories || [];
        const vcols = (cat?.values || []) as DataViewValueColumn[];
        const groupCols = cats.filter(c => c.source.roles?.["group"]);
        const detailCol = cats.find(c => c.source.roles?.["details"]);
        const valCol = vcols.find(c => c.source.roles?.["value"]);
        if (!valCol || (!groupCols.length && !detailCol)) return false;
        const pro = this.proActive;
        const panelCol = pro ? cats.find(c => c.source.roles?.["panel"]) : undefined;
        const colorCol = pro ? vcols.find(c => c.source.roles?.["color"]) : undefined;
        const cmpCol = pro ? vcols.find(c => c.source.roles?.["comparison"]) : undefined;
        const extraCols = pro ? vcols.filter(c => c.source.roles?.["labelValues"]).slice(0, 3) : [];
        const tipCols = vcols.filter(c => c.source.roles?.["tooltips"]);
        this.groupLevels = groupCols.length;
        this.hasDetails = !!detailCol;
        this.groupNames = groupCols.map(c => c.source.displayName);
        this.detailName = detailCol?.source.displayName || "";
        this.valueName = valCol.source.displayName;
        this.colorName = colorCol?.source.displayName || "";
        this.extraNames = extraCols.map(c => shortName(c.source.displayName));
        this.extraFormats = extraCols.map(c => this.formatOf(c));
        this.colorFormat = colorCol ? this.formatOf(colorCol) : undefined;
        this.valueFormat = this.formatOf(valCol);
        const n = (groupCols[0] || detailCol).values.length;
        const panelSet: string[] = [];
        const byKey = new Map<string, Leaf>();

        for (let i = 0; i < n; i++) {
            const groups = groupCols.map(c => this.name(c.values[i]));
            const detail = detailCol ? this.name(detailCol.values[i]) : null;
            const panel = panelCol ? this.name(panelCol.values[i]) : null;
            const v = this.num(valCol.values[i]);
            const cv = cmpCol ? this.num(cmpCol.values[i]) : null;
            if (v === null || v <= 0) {
                if (v !== null && v < 0) { this.negCount++; this.negSum += v; } else this.blankCount++;
                if (cv !== null && cv > 0) { this.onlyCmpCount++; this.onlyCmpSum += cv; }
                continue;
            }
            if (panel !== null && panelSet.indexOf(panel) < 0) panelSet.push(panel);
            const key = (panel ?? "") + "\u0001" + groups.join("\u0001") + "\u0001" + (detail ?? "");
            let leaf = byKey.get(key);
            if (!leaf) {
                leaf = { key, panel, groups, detail, name: detail ?? groups[groups.length - 1], value: 0, cmp: null, cv: null, hl: null,
                    extra: extraCols.map(() => null), ids: [], tips: [], rule: null, fmt: undefined, order: i };
                byKey.set(key, leaf);
                this.leaves.push(leaf);
            }
            leaf.value += v;
            if (cv !== null) { leaf.cmp = (leaf.cmp ?? 0) + cv; this.hasComparison = true; }
            const colv = colorCol ? this.num(colorCol.values[i]) : null;
            if (colv !== null) { leaf.cv = colv; this.hasColor = true; }
            extraCols.forEach((c, k) => { const x = this.num(c.values[i]); if (x !== null) leaf.extra[k] = (leaf.extra[k] ?? 0) + x; });
            const hv = valCol.highlights ? this.num(valCol.highlights[i]) : null;
            if (hv !== null) { leaf.hl = (leaf.hl ?? 0) + Math.max(0, hv); this.hasHighlights = true; }
            const f = (valCol.objects?.[i] as any)?.general?.formatString;
            if (typeof f === "string" && f) leaf.fmt = f;
            const rule = this.ruleOf([valCol as any, ...cats as any[]], i);
            if (rule) { leaf.rule = rule; this.hasRules = true; }
            if (tipCols.length && !leaf.tips.length) {
                leaf.tips = tipCols.map(tc => {
                    const raw = tc.values[i];
                    const nv = this.num(raw);
                    const tf = (tc.objects?.[i] as any)?.general?.formatString;
                    return { name: tc.source.displayName, value: nv !== null ? this.fmt(nv, (typeof tf === "string" && tf) || this.formatOf(tc)) : (raw === null || raw === undefined ? "" : String(raw)) };
                });
            }
            let b = this.host.createSelectionIdBuilder();
            for (const gc of groupCols) b = b.withCategory(gc, i);
            if (detailCol) b = b.withCategory(detailCol, i);
            if (panelCol) b = b.withCategory(panelCol, i);
            const id = b.createSelectionId();
            const k = this.keyOf(id);
            if (!this.idToLeaf.has(k)) { this.idToLeaf.set(k, key); leaf.ids.push(id); }
        }
        if (panelSet.length) this.panels = panelSet;
        return this.leaves.length > 0;
    }

    private formatOf(col: DataViewValueColumn): string | undefined {
        try { return valueFormatter.getFormatStringByColumn(col.source as any) || col.source.format; } catch { return col.source.format; }
    }

    /** Formato con caché por cadena: el formato dinámico puede cambiar fila a fila. */
    private fmt(v: number, format: string | undefined): string {
        const key = format || "";
        let f = this.fmtCache.get(key);
        if (!f) {
            const culture = this.culture;
            try {
                const vf = valueFormatter.create({ format: format || undefined, cultureSelector: culture } as any);
                const plain = (() => { try { return new Intl.NumberFormat(culture, { maximumFractionDigits: 2 }); } catch { return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }); } })();
                f = (x: number) => (format ? vf.format(x) : (Number.isInteger(x) ? vf.format(x) : plain.format(x)));
            } catch { f = (x: number) => String(Math.round(x * 100) / 100); }
            if (this.fmtCache.size > 200) this.fmtCache.clear();
            this.fmtCache.set(key, f);
        }
        return f(v);
    }

    /** Valores en forma corta (12,4 M) para etiquetas y cabeceras. */
    private shortFmt(v: number, format: string | undefined): string {
        try {
            const f = valueFormatter.create({ format: format, value: Math.abs(v) > 0 ? Math.abs(v) : 1, precision: 1, cultureSelector: this.culture, displayUnitSystemType: 2 } as any);
            return f.format(v);
        } catch { return String(Math.round(v)); }
    }

    private pct(v: number, decimals = 0): string {
        try { return new Intl.NumberFormat(this.culture, { style: "percent", maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(v); }
        catch { return (v * 100).toFixed(decimals) + "%"; }
    }

    // ── Árbol ─────────────────────────────────────────────────────────────────

    /**
     * Árbol de un panel. Con Details, las hojas cuelgan del último grupo; sin Details, el último grupo es la hoja.
     * "Others": Top N por grupo y, si se pide, lo que quedaría por debajo de ~4×4 px (con al menos dos miembros).
     */
    private buildTree(panel: string | null, area: number, s: Settings): TNode {
        const root: TNode = { key: "root", name: this.t("UI_All", "All"), level: 0, order: 0, children: [], value: 0 };
        const index = new Map<string, TNode>();
        const leaves = this.leaves.filter(l => l.panel === panel);
        const depth = this.hasDetails ? this.groupLevels : Math.max(0, this.groupLevels - 1);
        for (const l of leaves) {
            let parent = root;
            for (let d = 0; d < depth; d++) {
                const k = "g" + d + "\u0001" + l.groups.slice(0, d + 1).join("\u0001");
                let g = index.get(k);
                if (!g) { g = { key: k, name: l.groups[d], level: d + 1, order: l.order, children: [], value: 0 }; index.set(k, g); parent.children.push(g); }
                g.value += l.value;
                parent = g;
            }
            parent.children.push({ key: "l" + l.key, name: l.name, level: depth + 1, order: l.order, leaf: l, value: l.value });
            root.value += l.value;
        }
        const threshold = s.groupSmall && area > 0 ? root.value * MIN_TILE_AREA / area : 0;
        const topN = Math.max(0, Math.round(s.topN || 0));
        let othersCount = 0;
        const walk = (node: TNode) => {
            if (!node.children) return;
            node.children.forEach(walk);
            const leafKids = node.children.filter(c => c.leaf).sort((a, b) => b.value - a.value);
            if (leafKids.length < 2) return;
            const out = new Set<TNode>();
            leafKids.forEach((c, i) => { if ((topN && i >= topN) || c.value < threshold) out.add(c); });
            if (out.size < 2) return;
            const members = Array.from(out).map(c => c.leaf);
            node.children = node.children.filter(c => !out.has(c));
            node.children.push({ key: "o" + node.key, name: s.othersLabel.trim() || this.t("UI_Others", "Others"), level: node.level + 1,
                order: Number.MAX_SAFE_INTEGER, members, value: members.reduce((t, m) => t + m.value, 0) });
            othersCount += members.length;
        };
        walk(root);
        this.othersCount += othersCount;
        return root;
    }

    private findNode(node: TNode, key: string): TNode | null {
        if (node.key === key) return node;
        for (const c of node.children || []) { const f = this.findNode(c, key); if (f) return f; }
        return null;
    }

    // ── Dibujo ────────────────────────────────────────────────────────────────

    private clearSvg(): void {
        if (this.animFrame) { cancelAnimationFrame(this.animFrame); this.animFrame = 0; }
        while (this.svg.firstChild) this.svg.removeChild(this.svg.firstChild);
        this.lassoEl = null;
    }

    private el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: Element): SVGElementTagNameMap[K] {
        const e = document.createElementNS(SVG, tag) as SVGElementTagNameMap[K];
        for (const k in attrs) e.setAttribute(k, String(attrs[k]));
        parent.appendChild(e);
        return e;
    }

    private hc(): { on: boolean; fg: string; bg: string; sel: string } {
        const p: any = this.host.colorPalette;
        const on = !!p?.isHighContrast || this.s.hcMode === "on";
        const sys = !!p?.isHighContrast;
        return { on, fg: sys ? (p?.foreground?.value || "#000000") : "#000000", bg: sys ? (p?.background?.value || "#FFFFFF") : "#FFFFFF",
            sel: sys ? (p?.foregroundSelected?.value || p?.foreground?.value || "#000000") : "#000000" };
    }

    private sizeClass(w: number, h: number): "s" | "m" | "l" {
        if (w < 200 || h < 140) return "s";
        if (w <= 400 || h <= 300) return "m";
        return "l";
    }

    /** Dibuja con el último dataView. Lo usa update(), el zoom y el repintado tras resolver la licencia. */
    private draw(): void {
        if (this.destroyed || !this.lastOptions) return;
        const vp = this.lastOptions.viewport;
        const hc = this.hc();
        this.curLook = this.hasData ? this.computeLook() : null;
        const look = this.curLook;
        // Con un estilo de la colección manda su fondo: el tema del informe rellena "background" en todos los visuales
        // (visualStyles "*") y no se distingue de un color puesto a mano.
        this.root.style.background = hc.on ? hc.bg : (look ? (look.grad ?? look.bg) : (this.s.background || "transparent"));
        this.root.style.fontFamily = look?.font ?? "";
        this.subSelectable(this.root, "background", this.t("Obj_background", "Background"), powerbi.visuals.SubSelectionStylesType.Shape);
        if (!this.hasData) {
            this.clearSvg(); this.noteEl.style.display = "none";
            this.watermarkEl.style.display = "none";
            this.landing(vp.width, vp.height);
            this.guideEl.style.display = "none";
            this.warnings();
            return;
        }
        this.landingEl.style.display = "none";
        this.svg.style.display = "";
        const s = this.effective();
        this.render(s, vp.width, vp.height);
        this.renderWatermark(vp.width, vp.height);
        this.warnings();
        this.notifyProFeatureBlocked();
        this.paintSelection();
        this.renderGuide(vp.width, vp.height);
    }

    private textW(txt: string, size: number, bold = false): number {
        return txt.length * size * (bold ? 0.6 : 0.55);
    }

    private fit(txt: string, size: number, maxW: number, bold = false): string {
        if (this.textW(txt, size, bold) <= maxW) return txt;
        const n = Math.floor(maxW / (size * (bold ? 0.6 : 0.55))) - 1;
        return n >= 4 ? txt.slice(0, n) + "…" : "";
    }

    /** Dominio de la escala de color (Pro): por la medida de Color o, sin ella, por la variación. */
    private colorMode(): "measure" | "change" | null {
        if (!this.proActive) return null;
        if (this.hasColor) return "measure";
        if (this.hasComparison && this.s.cmpShow && this.s.colorByChange) return "change";
        return null;
    }

    private change(l: { value: number; cmp: number | null }): number | null {
        if (l.cmp === null || l.cmp <= 0) return null;
        return (l.value - l.cmp) / l.cmp;
    }

    private scaleValue(l: Leaf): number | null {
        const m = this.colorMode();
        if (m === "measure") return l.cv;
        if (m === "change") return this.change(l);
        return null;
    }

    private computeDomain(s: Settings): void {
        this.colorDomain = null;
        if (!this.colorMode()) return;
        let lo = Infinity, hi = -Infinity;
        for (const l of this.leaves) { const v = this.scaleValue(l); if (v !== null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
        if (lo === Infinity) return;
        let mid: number | null = null;
        if (s.midpoint === "value") mid = s.midValue;
        else if (s.midpoint === "auto" || this.colorMode() === "change") mid = lo < 0 && hi > 0 ? 0 : null;
        this.colorDomain = { lo, hi, mid };
    }

    /** Escala divergente simétrica alrededor del punto medio; con tramos, en clases iguales. */
    private scaleColor(v: number, s: Settings): string {
        const d = this.colorDomain;
        if (!d) return s.midColor;
        let t: number;
        if (d.mid !== null) {
            const span = Math.max(Math.abs(d.hi - d.mid), Math.abs(d.mid - d.lo)) || 1;
            t = 0.5 + (v - d.mid) / span / 2;
        } else t = d.hi > d.lo ? (v - d.lo) / (d.hi - d.lo) : 1;
        t = clamp(t, 0, 1);
        const k = Math.round(s.classes || 0);
        if (k >= 2) t = Math.min(k - 1, Math.floor(t * k)) / (k - 1);
        // Coloreando por la variación, los extremos son los colores de subida y bajada de la tarjeta Comparison
        // (salvo que se hayan fijado a mano los de la escala).
        const byChange = this.colorMode() === "change";
        const lo = byChange && !this.isSet("colorScale", "minColor") ? s.negColor : s.minColor;
        const hi = byChange && !this.isSet("colorScale", "maxColor") ? s.posColor : s.maxColor;
        if (d.mid !== null) return t < 0.5 ? lerpColor(lo, s.midColor, t * 2) : lerpColor(s.midColor, hi, (t - 0.5) * 2);
        return lerpColor(s.midColor, hi, t);
    }

    private groupColor(name: string, index: number, s: Settings): string {
        const look = this.look();
        if (look) return look.series[index % look.series.length];
        if (s.fill && !this.groupLevels) return s.fill;
        return this.host.colorPalette.getColor(name).value;
    }

    private render(s: Settings, W: number, H: number): void {
        this.clearSvg();
        this.tiles.clear(); this.leafToTile.clear();
        this.panelG = null;
        this.othersCount = 0;
        const hc = this.hc();
        const size = this.sizeClass(W, H);
        this.svg.setAttribute("width", String(W));
        const defs = this.el("defs", {}, this.svg);
        this.patterns(defs, s, hc.on);
        this.computeDomain(s);

        // Paneles: todos con Pro, los primeros con la vista previa, uno sin small multiples.
        let panels = this.panels;
        if (panels.length > 1 && !this.isPro && this.isPreview()) panels = panels.slice(0, PREVIEW_PANELS);
        this.singlePanel = panels.length <= 1;
        if (!this.singlePanel) this.zoom = null;

        const legendH = this.legendItems(s).length || this.colorDomain ? (s.legend && size !== "s" ? Math.round(clamp(s.legendFont, 7, 16) * 1.6 + 12) : 0) : 0;
        const legendTop = legendH > 0 && s.legendPos === "top";
        this.plotTop = legendTop ? legendH : 0;
        const crumbH = (this.zoom && this.singlePanel ? 20 : 0) + this.plotTop;
        // Árboles antes del mosaico: "Others" depende del área y su recuento va en el pie.
        const areaEach = W * Math.max(40, H - legendH - crumbH - 16) / panels.length;
        const trees = panels.map(p => this.buildTree(p, areaEach, s));
        const notes = this.noteMessages(s);
        const noteH = notes.length ? 16 : 0;
        const plotH = Math.max(40, H - legendH - crumbH - noteH);
        this.svg.setAttribute("height", String(H - noteH));
        this.renderNote(notes);

        if (crumbH > this.plotTop) this.breadcrumb(s, W, hc);

        if (this.singlePanel) {
            let g = this.el("g", { transform: `translate(0,${crumbH})` }, this.svg);
            this.drawPanel(g, trees[0], W, plotH, s, size, true);
            // Carril de lo que no cabe (solo en tamaño grande): si alguna tesela se queda sin etiqueta o con el
            // nombre cortado, se vuelve a dibujar más estrecho y las mayores se rotulan en un margen numerado.
            const railW = clamp(Math.round(W * 0.2), 150, 220);
            if (size === "l" && s.labels && s.rail && W - railW >= 360 && this.railCandidates(plotH).length) {
                const redraw = (w: number) => {
                    g.remove(); this.tiles.clear(); this.leafToTile.clear();
                    g = this.el("g", { transform: `translate(0,${crumbH})` }, this.svg);
                    this.drawPanel(g, trees[0], w, plotH, s, size, true);
                };
                redraw(W - railW - 8);
                const items = this.railCandidates(plotH);
                if (items.length) this.drawRail(items, W - railW, crumbH, railW, plotH, s, hc);
                else redraw(W);
            }
            this.panelG = g;
            this.panelBox = { y: crumbH, w: Number(g.getAttribute("data-w")) || W, h: plotH };
        } else {
            const totals = panels.map(p => this.leaves.filter(l => l.panel === p).reduce((t, l) => t + l.value, 0));
            const maxT = Math.max(...totals, 1);
            const n = panels.length;
            const cols = s.smCols > 0 ? Math.min(n, Math.round(s.smCols)) : Math.max(1, Math.round(Math.sqrt(n * W / Math.max(1, plotH))));
            const rows = Math.ceil(n / cols);
            const gap = clamp(s.smGap, 0, 60);
            const pw = (W - gap * (cols - 1)) / cols, ph = (plotH - gap * (rows - 1)) / rows;
            const titleH = Math.max(14, s.smTitleSize + 6);
            panels.forEach((p, i) => {
                const x = (i % cols) * (pw + gap), y = this.plotTop + Math.floor(i / cols) * (ph + gap);
                const g = this.el("g", { transform: `translate(${x},${y})` }, this.svg);
                const tt = this.el("text", { x: 2, y: s.smTitleSize, "font-size": s.smTitleSize, "font-weight": 600, fill: hc.on ? hc.fg : s.smTitleColor }, g);
                // Título con el total y la parte del panel: la comparación entre paneles no depende del tamaño.
                const grand = totals.reduce((a, b) => a + b, 0);
                const full = (p ?? "") + (s.smTotals ? "  ·  " + this.shortFmt(totals[i], this.valueFormat) + (grand > 0 ? " · " + this.pct(totals[i] / grand) : "") : "");
                tt.textContent = this.textW(full, s.smTitleSize, true) <= pw - 4 ? full : this.fit(p ?? "", s.smTitleSize, pw - 4, true);
                // Por defecto cada panel llena su celda; "proportional": el área del panel es proporcional a su total.
                const k = s.smSize === "proportional" ? Math.sqrt(totals[i] / maxT) : 1;
                const aw = Math.max(10, pw * k), ah = Math.max(10, (ph - titleH) * k);
                const inner = this.el("g", { transform: `translate(0,${titleH})` }, g);
                this.drawPanel(inner, trees[i], aw, ah, s, this.sizeClass(aw, ah), false);
            });
        }
        if (legendH) this.legend(s, W, legendTop ? 0 : H - noteH - legendH, legendH, hc);
        this.svg.setAttribute("aria-label", this.t("UI_AriaChart", "Treemap") + ": " + this.tiles.size + " " + this.t("UI_AriaTiles", "tiles"));
    }

    /** Teselas sin etiqueta o con el nombre cortado, de mayor a menor; tantas como quepan (máximo 8). */
    private railCandidates(plotH: number): Tile[] {
        const max = Math.min(RAIL_MAX, Math.floor((plotH - RAIL_TITLE_H) / RAIL_ITEM_H));
        if (max < 1) return [];
        return Array.from(this.tiles.values()).filter(t => t.lab !== "full")
            .sort((a, b) => (b.node.data.value - a.node.data.value) || a.key.localeCompare(b.key)).slice(0, max);
    }

    /**
     * El carril: cada tesela que no se puede rotular, numerada en el margen y con el mismo número sobre la tesela
     * (si cabe). Pasar el ratón o el foco por una línea marca su tesela; clic o Enter la selecciona.
     */
    private drawRail(items: Tile[], x: number, y: number, w: number, h: number, s: Settings, hc: { on: boolean; fg: string; bg: string; sel: string }): void {
        const fg = hc.on ? hc.fg : this.inkMain(), dim = hc.on ? hc.fg : this.inkDim();
        const badgeBg = hc.on ? hc.fg : this.inkMain(), badgeFg = hc.on ? hc.bg : autoInk(this.inkMain());
        const g = this.el("g", { class: "tctm-rail", transform: `translate(${x},${y})`, role: "list", "aria-label": this.t("UI_RailTitle", "Too small to label") }, this.svg);
        const title = this.el("text", { x: 0, y: 11, "font-size": 10, "font-weight": 600, fill: dim }, g);
        title.textContent = this.fit(this.t("UI_RailTitle", "Too small to label"), 10, w, true);
        const tilesLayer = this.svg.querySelector<SVGGElement>(".tctm-groups") || this.svg;
        const hotLayer = this.el("g", { class: "tctm-rail-hot", "pointer-events": "none" }, tilesLayer.parentNode as SVGGElement || this.svg);
        const badge = (parent: SVGGElement, cx: number, cy: number, r: number, num: number) => {
            this.el("circle", { cx, cy, r, fill: badgeBg, stroke: hc.on ? hc.bg : "#FFFFFF", "stroke-width": 1 }, parent);
            const t = this.el("text", { x: cx, y: cy + r * 0.38, "font-size": Math.round(r * 1.1), "font-weight": 600, fill: badgeFg, "text-anchor": "middle" }, parent);
            t.textContent = String(num);
        };
        const hot = (t: Tile | null) => {
            while (hotLayer.firstChild) hotLayer.removeChild(hotLayer.firstChild);
            if (!t) return;
            const n = t.node;
            this.el("rect", { x: n.x0 - 1, y: n.y0 - 1, width: n.x1 - n.x0 + 2, height: n.y1 - n.y0 + 2, fill: "none",
                stroke: hc.on ? hc.sel : (s.focusColor || "#1F4E80"), "stroke-width": 2.5 }, hotLayer);
        };
        items.forEach((t, i) => {
            const n = t.node, num = i + 1;
            // Número sobre la tesela, si cabe un círculo legible.
            const tw = n.x1 - n.x0, th = n.y1 - n.y0;
            const tileG = this.svg.querySelector<SVGGElement>(`g[data-pt="${CSS.escape(t.key)}"]`);
            // Número en la esquina superior DERECHA: la etiqueta empieza arriba a la izquierda y no se pisa.
            if (tileG && tw >= 12 && th >= 12) badge(tileG, n.x1 - Math.min(8, tw / 2), n.y0 + Math.min(8, th / 2), Math.min(6, Math.min(tw, th) / 2 - 1), num);
            const iy = RAIL_TITLE_H + i * RAIL_ITEM_H;
            const it = this.el("g", { class: "tctm-rail-it", "data-rail": t.key, role: "listitem", tabindex: "-1" }, g);
            this.el("rect", { x: 0, y: iy, width: w, height: RAIL_ITEM_H - 2, fill: "transparent" }, it);
            badge(it, 8, iy + 10, 7, num);
            const nm = t.others ? n.data.name + " (" + t.members.length + ")" : n.data.name;
            const a = this.el("text", { x: 20, y: iy + 13, "font-size": 11, "font-weight": 600, fill: fg }, it);
            a.textContent = this.fit(nm, 11, w - 22, true) || nm.slice(0, 3) + "…";
            const share = t.base > 0 ? n.data.value / t.base : 0;
            const parent = n.parent && n.parent.data.key !== "root" ? n.parent.data.name : "";
            const fmt = t.others ? this.valueFormat : (t.leaf?.fmt || this.valueFormat);
            const det = [this.shortFmt(n.data.value, fmt), this.pct(share, clamp(Math.round(s.labelDecimals), 0, 4)), parent].filter(Boolean).join(" · ");
            const b = this.el("text", { x: 20, y: iy + 25, "font-size": 10, fill: dim }, it);
            b.textContent = this.fit(det, 10, w - 22) || det;
            it.setAttribute("aria-label", num + ". " + nm + ", " + this.fmt(n.data.value, fmt) + ", " + this.pct(share) + " " + this.t("UI_Of", "of") + " " + t.baseName + (parent ? ", " + parent : ""));
            it.addEventListener("mouseenter", () => hot(t));
            it.addEventListener("mouseleave", () => { hot(null); this.host.tooltipService.hide({ immediately: false, isTouchEvent: false }); });
            it.addEventListener("mousemove", (e) => this.showTooltip(t.key, e.clientX, e.clientY));
            it.addEventListener("focus", () => hot(t));
            it.addEventListener("blur", () => hot(null));
            it.addEventListener("click", (e) => {
                if (this.formatMode || this.suppressClick) return;
                e.stopPropagation(); this.keyboardNav = false;
                this.selectKeys([t.key], e.ctrlKey || e.metaKey);
            });
            it.addEventListener("keydown", (e: KeyboardEvent) => this.keyNav(e, it, () => this.selectKeys([t.key], e.ctrlKey || e.metaKey)));
        });
    }

    private patterns(defs: SVGDefsElement, s: Settings, hc: boolean): void {
        const make = (id: string, angle: number, color: string) => {
            const p = this.el("pattern", { id, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: `rotate(${angle})` }, defs);
            this.el("line", { x1: 0, y1: 0, x2: 0, y2: 6, stroke: color, "stroke-width": 1.5, "stroke-opacity": 0.45 }, p);
        };
        make("tctm-stripe", 45, hc ? "#FFFFFF" : this.inkDim());
        if (s.dataPatterns) [0, 45, 90, 135, 20, 160].forEach((a, i) => make("tctm-p" + i, a, "#000000"));
    }

    private headerH(level: number, size: string, s: Settings): number {
        if (!s.headers || size === "s") return 0;
        if (level === 1) return Math.max(18, s.headerFont + 8);
        return Math.max(13, s.headerFont + 3);
    }

    private drawPanel(g: SVGGElement, full: TNode, W: number, H: number, s: Settings, size: "s" | "m" | "l", interactive: boolean): void {
        const hc = this.hc();
        let top = full;
        if (interactive && this.zoom) {
            const z = this.findNode(full, this.zoom);
            if (z && z.children) top = z; else this.zoom = null;
        }
        const levelOf = (n: RNode) => n.data.level;
        const gap = clamp(s.groupGap, 0, 30);
        const sortCmp = (a: any, b: any): number => {
            const oa = a.data.members ? 1 : 0, ob = b.data.members ? 1 : 0;
            if (oa !== ob) return oa - ob;
            if (s.sort === "name") return String(a.data.name).localeCompare(String(b.data.name), this.culture);
            if (s.sort === "data") return a.data.order - b.data.order;
            return (b.value - a.value) || String(a.data.key).localeCompare(String(b.data.key));
        };
        const h = hierarchy<TNode>(top, d => d.children).sum(d => (d.children ? 0 : d.value)).sort(sortCmp);
        const isGroup = (n: RNode) => !!n.children && n.depth > 0;
        // El hueco va ENTRE grupos hermanos (paddingInner del padre), no dentro del marco de cada grupo.
        // Dentro del grupo solo el grosor de su borde, para que las teselas no lo tapen.
        const bwOf = (n: RNode) => (isGroup(n) ? clamp(levelOf(n) === 1 ? s.groupBorderWidth : Math.max(0, s.groupBorderWidth - 1), 0, 8) : 0);
        const hasSubgroups = (n: RNode) => !!n.children && n.children.some(c => !!c.children);
        const layout = treemap<TNode>().tile(treemapSquarify).size([W, H]).round(false)
            .paddingInner((n: RNode) => (hasSubgroups(n) ? (n.depth === 0 ? gap : Math.max(1, gap / 2)) : 0))
            .paddingTop((n: RNode) => (isGroup(n) ? this.headerH(levelOf(n), size, s) + bwOf(n) : 0))
            .paddingRight((n: RNode) => bwOf(n))
            .paddingBottom((n: RNode) => bwOf(n))
            .paddingLeft((n: RNode) => bwOf(n));
        const r = layout(h);
        g.setAttribute("data-w", String(W));
        if (interactive) {
            this.groupRects.clear();
            r.descendants().forEach((n: RNode) => { if (n.children) this.groupRects.set(n.data.key, { x0: n.x0, y0: n.y0, x1: n.x1, y1: n.y1 }); });
        }
        const panelTotal = full.value;
        const topColors = new Map<string, string>();
        (full.children || []).forEach((c, i) => topColors.set(c.key, this.groupColor(c.name, i, s)));

        // Teselas
        const tilesG = this.el("g", { class: "tctm-tiles" }, g);
        r.leaves().forEach((n: RNode) => this.drawTile(tilesG, n, s, hc, size, topColors, panelTotal, interactive));
        // Grupos por encima: borde y cabecera
        const groupsG = this.el("g", { class: "tctm-groups" }, g);
        r.descendants().filter(isGroup).forEach((n: RNode) => this.drawGroup(groupsG, n, s, hc, size, panelTotal, interactive));
    }

    private ancestorTop(n: RNode): string {
        let p = n;
        while (p.parent && p.data.level > 1) p = p.parent;
        return p.data.key;
    }

    private percentBase(n: RNode, panelTotal: number, s: Settings): { base: number; name: string } {
        const parent = n.parent;
        const realParentIsRoot = n.data.level <= 1;
        const usePar = s.percentOf === "parent" || (s.percentOf === "auto" && !realParentIsRoot);
        if (usePar && parent && parent.data.key !== "root" && !realParentIsRoot) return { base: parent.data.value, name: parent.data.name };
        return { base: panelTotal, name: this.t("UI_Total", "total") };
    }

    private drawTile(gp: SVGGElement, n: RNode, s: Settings, hc: { on: boolean; fg: string; bg: string }, size: string,
        topColors: Map<string, string>, panelTotal: number, interactive: boolean): void {
        const w = n.x1 - n.x0, h = n.y1 - n.y0;
        if (w <= 0.5 || h <= 0.5) return;
        const d = n.data;
        const others = !!d.members;
        const leaf = d.leaf;
        const members = others ? d.members : [leaf];
        const key = d.key;
        const g = this.el("g", { class: "tctm-pt", "data-pt": key, role: "option", tabindex: "-1" }, gp);
        // Color
        let fill: string;
        let patternFill: string | null = null;
        const scaleOn = !!this.colorDomain;
        if (hc.on) fill = hc.bg;
        else if (others) { fill = s.othersColor || "#C8C6C4"; if (s.patterns) patternFill = "url(#tctm-stripe)"; }
        else if (scaleOn) {
            const v = this.scaleValue(leaf);
            if (v === null) { fill = this.look()?.grid ?? "#E1DFDD"; if (s.patterns) patternFill = "url(#tctm-stripe)"; } else fill = this.scaleColor(v, s);
        } else if (leaf.rule && (!this.hasDetails || this.proActive)) fill = leaf.rule;
        else if (this.groupLevels) fill = topColors.get(this.ancestorTop(n)) || this.groupColor(leaf.groups[0], 0, s);
        else fill = s.fill || this.groupColor(leaf.name, 0, s);
        const op = clamp(s.opacity, 10, 100) / 100;
        const rect = this.el("rect", { x: n.x0, y: n.y0, width: w, height: h, fill, "fill-opacity": op,
            stroke: hc.on ? hc.fg : s.borderColor, "stroke-width": hc.on ? 1 : clamp(s.borderWidth, 0, 8), class: "tctm-hit" }, g);
        if (patternFill) this.el("rect", { x: n.x0, y: n.y0, width: w, height: h, fill: patternFill, "pointer-events": "none" }, g);
        if (s.dataPatterns && !others && !hc.on) {
            const idx = Array.from(topColors.keys()).indexOf(this.ancestorTop(n));
            this.el("rect", { x: n.x0, y: n.y0, width: w, height: h, fill: `url(#tctm-p${Math.max(0, idx) % 6})`, "fill-opacity": 0.35, "pointer-events": "none" }, g);
        }
        // Resaltado desde otros visuales: la parte resaltada en color pleno, abajo
        const hl = members.reduce((t, m) => t + (m.hl ?? 0), 0);
        if (this.hasHighlights) {
            rect.setAttribute("fill-opacity", String(op * 0.35));
            const frac = clamp(hl / (d.value || 1), 0, 1);
            if (frac > 0) this.el("rect", { x: n.x0, y: n.y1 - h * frac, width: w, height: h * frac, fill, "fill-opacity": op, "pointer-events": "none" }, g);
        }
        this.subSelectable(rect, "tiles", this.t("Obj_tiles", "Tiles"), powerbi.visuals.SubSelectionStylesType.Shape);

        const pb = this.percentBase(n, panelTotal, s);
        const share = pb.base > 0 ? d.value / pb.base : 0;
        const fmt = others ? this.valueFormat : (leaf.fmt || this.valueFormat);
        const valueTxt = this.shortFmt(d.value, fmt);
        const pctTxt = this.pct(share, clamp(Math.round(s.labelDecimals), 0, 4));
        // Etiqueta
        const lab = s.labels && w >= 16 && h >= 12 ? this.label(g, n, s, hc, fill, valueTxt, pctTxt, members, others) : "none";
        // aria
        const path = others ? [n.parent?.data.name, d.name] : [...(leaf.detail !== null ? leaf.groups : leaf.groups.slice(0, -1)).slice().reverse()];
        const aria = [d.name, ...path.filter(x => x && x !== d.name).slice(0, 1), this.fmt(d.value, fmt), pctTxt + " " + this.t("UI_Of", "of") + " " + pb.name];
        if (others) aria.push(String(members.length) + " " + this.t("UI_Items", "items"));
        g.setAttribute("aria-label", aria.join(", "));
        const ids: ISelectionId[] = [];
        members.forEach(m => ids.push(...m.ids));
        this.tiles.set(key, { key, ids, members, leaf, others, cx: (n.x0 + n.x1) / 2, cy: (n.y0 + n.y1) / 2, node: n, base: pb.base, baseName: pb.name, panelTotal, lab });
        members.forEach(m => this.leafToTile.set(m.key, key));
        if (interactive || !this.singlePanel) this.wire(g, key);
    }

    /**
     * Reglas de cabida, en orden: todas las líneas · valor y % juntos · sin % · sin valor · categoría con elipsis
     * (al menos 4 caracteres) · solo borde. Nunca por debajo del tamaño mínimo de texto.
     */
    private label(g: SVGGElement, n: RNode, s: Settings, hc: { on: boolean; fg: string }, fill: string, valueTxt: string, pctTxt: string, members: Leaf[], others: boolean): "full" | "cut" | "none" {
        const w = n.x1 - n.x0, h = n.y1 - n.y0;
        const pad = 4;
        const minT = clamp(s.minText, 6, 20);
        const maxT = Math.max(minT, clamp(s.labelFont, 6, 48));
        const fs = clamp(Math.round(Math.sqrt(w * h) / 6), minT, maxT);
        // El color elegido se usa donde se lee; con el contraste automático, en los fondos donde no, blanco o negro.
        const ink = hc.on ? hc.fg : readableInk(s.labelColor, fill, s.labelContrast);
        const leaf = members[0];
        const extra: { name: string; v: string }[] = [];
        if (!others && this.proActive) {
            this.extraNames.forEach((nm, k) => { const v = leaf.extra[k]; if (v !== null && v !== undefined) extra.push({ name: nm, v: this.shortFmt(v, this.extraFormats[k]) }); });
        }
        let changeTxt = "";
        if (this.proActive && this.hasComparison && s.cmpShow) {
            const cmp = members.reduce((t, m) => t + (m.cmp ?? 0), 0);
            const val = members.reduce((t, m) => t + m.value, 0);
            changeTxt = this.changeText(val, members.some(m => m.cmp !== null) ? cmp : null);
        }
        const name = others ? n.data.name + " (" + members.length + ")" : n.data.name;
        const nameW = w - pad * 2;
        type Line = { t: string; size: number; bold?: boolean; dim?: boolean; color?: string };
        const tryLines = (size: number, opts: { val: boolean; pct: boolean; split: boolean }): Line[] | null => {
            const nm = this.fit(name, size, nameW, s.labelBold);
            if (!nm) return null;
            const out: Line[] = [{ t: nm, size, bold: s.labelBold }];
            const small = Math.max(minT, Math.round(size * 0.85));
            const v = opts.val && s.showValue ? valueTxt : "";
            const p = opts.pct && s.showPercent ? pctTxt : "";
            if (opts.split) { if (v) out.push({ t: v, size: small }); if (p) out.push({ t: p, size: small, dim: true }); }
            else if (v || p) out.push({ t: [v, p].filter(Boolean).join(" · "), size: small });
            // Cada valor extra dice qué es: "Gross margin % 58.0%"; si no cabe, el nombre abreviado; si tampoco, solo el valor.
            for (const e of extra) {
                const full = e.name + " " + e.v;
                const room = nameW - this.textW(" " + e.v, small);
                const abbr = this.fit(e.name, small, room);
                out.push({ t: this.textW(full, small) <= nameW ? full : (abbr ? abbr + " " + e.v : e.v), size: small, dim: true });
            }
            if (changeTxt) out.push({ t: changeTxt, size: small, color: this.changeColor(changeTxt, fill, s, hc.on, ink) });
            const total = out.reduce((t, l) => t + l.size * 1.2, 0);
            if (total > h - pad * 1.5) return null;
            if (out.some(l => l !== out[0] && this.textW(l.t, l.size) > nameW)) return null;
            return out;
        };
        let lines: Line[] | null = null;
        for (let size = fs; size >= minT && !lines; size -= 1) {
            lines = (size >= 14 ? tryLines(size, { val: true, pct: true, split: true }) : null)
                || tryLines(size, { val: true, pct: true, split: false })
                || tryLines(size, { val: true, pct: false, split: false })
                || tryLines(size, { val: false, pct: false, split: false });
            if (lines && extra.length + (changeTxt ? 1 : 0) > 0 && lines.length === 1) lines = null;
        }
        if (!lines) {
            // Sin las líneas extra: categoría, valor y %.
            extra.length = 0; changeTxt = "";
            for (let size = fs; size >= minT && !lines; size -= 1) {
                lines = tryLines(size, { val: true, pct: true, split: false }) || tryLines(size, { val: true, pct: false, split: false }) || tryLines(size, { val: false, pct: false, split: false });
            }
        }
        if (!lines) return "none";
        const txt = this.el("text", { x: n.x0 + pad, y: n.y0 + pad, fill: ink, class: "tctm-lbl", "pointer-events": "none" }, g);
        let y = n.y0 + pad;
        lines.forEach(l => {
            y += l.size;
            const ts = this.el("tspan", { x: n.x0 + pad, y, "font-size": l.size, "font-weight": l.bold ? 600 : 400 }, txt);
            if (l.dim && !hc.on) ts.setAttribute("fill-opacity", "0.78");
            if (l.color) ts.setAttribute("fill", l.color);
            ts.textContent = l.t;
            y += l.size * 0.2;
        });
        this.subSelectable(txt, "labels", this.t("Obj_labels", "Tile labels"), powerbi.visuals.SubSelectionStylesType.Text);
        return lines[0].t === name ? "full" : "cut";
    }

    private changeText(value: number, cmp: number | null): string {
        const nm = this.s.cmpLabel.trim();
        const tail = nm ? " " + nm : "";
        if (cmp === null || cmp === 0) return this.t("UI_New", "new") + tail;
        if (cmp < 0) {
            const dlt = value - cmp;
            return (dlt >= 0 ? "▲ +" : "▼ −") + this.shortFmt(Math.abs(dlt), this.valueFormat) + tail;
        }
        const c = (value - cmp) / cmp;
        const p = this.pct(Math.abs(c), Math.abs(c) < 0.1 ? 1 : 0);
        return (c > 0.0005 ? "▲ +" : c < -0.0005 ? "▼ −" : "± ") + p + tail;
    }

    /**
     * Color de la variación: el de subida o bajada solo si TODAS las teselas lo leerían (fondo neutro, sin escala);
     * con la escala de color, siempre el de la etiqueta. Mezclar verdes y negros en el mismo gráfico confunde, y la
     * flecha y el signo ya dicen el sentido (no depende del color).
     */
    private changeColor(txt: string, fill: string, s: Settings, hc: boolean, ink: string): string | undefined {
        // Con las teselas ya coloreadas por la variación, el texto va en la tinta de la etiqueta (el color ya lo dice).
        if (hc || this.colorMode() === "change") return ink;
        const c = txt.startsWith("▲") ? s.posColor : txt.startsWith("▼") ? s.negColor : undefined;
        return c ? legibleTone(c, fill) : ink;
    }

    private drawGroup(gp: SVGGElement, n: RNode, s: Settings, hc: { on: boolean; fg: string; bg: string }, size: string, panelTotal: number, interactive: boolean): void {
        const w = n.x1 - n.x0, h = n.y1 - n.y0;
        if (w < 2 || h < 2) return;
        const lvl = n.data.level;
        const bw = hc.on ? 1 : clamp(lvl === 1 ? s.groupBorderWidth : Math.max(0, s.groupBorderWidth - 1), 0, 8);
        if (bw > 0) this.el("rect", { x: n.x0 + bw / 2, y: n.y0 + bw / 2, width: Math.max(0, w - bw), height: Math.max(0, h - bw), fill: "none",
            stroke: hc.on ? hc.fg : s.groupBorderColor, "stroke-width": bw, "pointer-events": "none" }, gp);
        const hh = this.headerH(lvl, size, s);
        if (!hh) return;
        const g = this.el("g", { class: "tctm-hd", "data-hd": n.data.key, role: "button", tabindex: "-1" }, gp);
        const pb = this.percentBase(n, panelTotal, s);
        // Color ponderado de la cabecera (Pro): media de la medida de Color ponderada por el valor.
        const bgSet = this.isSet("headers", "background") && !!s.headerBg;
        let bg = hc.on ? hc.bg : s.headerBg;
        let weighted: number | null = null;
        if (this.colorDomain && !hc.on) {
            let sw = 0, sv = 0;
            n.leaves().forEach((x: RNode) => (x.data.leaf ? [x.data.leaf] : (x.data.members || [])).forEach(m => {
                const v = this.colorMode() === "measure" ? m.cv : null;
                if (v !== null) { sw += m.value; sv += v * m.value; }
            }));
            if (sw > 0 && this.colorMode() === "measure") { weighted = sv / sw; if (!bgSet) bg = this.scaleColor(weighted, s); }
            if (this.colorMode() === "change") {
                const val = n.data.value, cmp = n.leaves().reduce((t, x: RNode) => t + (x.data.leaf ? (x.data.leaf.cmp ?? 0) : (x.data.members || []).reduce((a, m) => a + (m.cmp ?? 0), 0)), 0);
                const c = cmp > 0 ? (val - cmp) / cmp : null;
                if (c !== null && !bgSet) bg = this.scaleColor(c, s);
            }
        }
        const hit = this.el("rect", { x: n.x0, y: n.y0, width: w, height: hh, fill: bg || "transparent", class: "tctm-hd-hit" }, g);
        hit.setAttribute("fill-opacity", bg ? "1" : "0");
        // Texto: el elegido a mano (o el del estilo) donde se lee sobre la banda; si no se leería, blanco o negro.
        const look = this.look();
        const hdSet = this.isSet("headers", "color");
        const chosenHd = hdSet ? s.headerColor : look ? look.text : (bg ? "" : this.inkMain());
        // Un color de cabecera puesto a mano se respeta siempre: la cabecera tiene un solo fondo, que también elige el
        // usuario. El contraste automático solo corrige el color vacío o el del estilo (en las teselas sí corrige siempre).
        const ink = hc.on ? hc.fg : readableInk(chosenHd, bg, s.labelContrast && !hdSet);
        const fsz = lvl === 1 ? clamp(s.headerFont, 7, 24) : clamp(s.headerFont - 2, 7, 22);
        // Partes en orden de importancia; si no caben, se quitan desde el final antes de cortar el nombre.
        // La media ponderada de Color no va en el texto (con una medida que se suma no significa nada): va en el
        // color de la banda y en el tooltip.
        // Si falta sitio: primero se acorta "22% of total" a "22%", luego cae el %, y la variación aguanta hasta el
        // final (quien ha puesto una comparación la quiere ver en cada grupo).
        const variants: string[][] = [];
        let chgHd = "";
        if (s.headerTotal) {
            const val = this.shortFmt(n.data.value, this.valueFormat);
            const pShort = pb.base > 0 ? this.pct(n.data.value / pb.base) : "";
            const pLong = pShort && (lvl === 1 || s.percentOf === "total") ? pShort + " " + this.t("UI_OfTotal", "of total") : pShort;
            let chg = "";
            if (this.proActive && this.hasComparison && s.cmpShow) {
                const cmp = n.leaves().reduce((t, x: RNode) => t + (x.data.leaf ? (x.data.leaf.cmp ?? 0) : (x.data.members || []).reduce((a, m) => a + (m.cmp ?? 0), 0)), 0);
                chg = this.changeText(n.data.value, cmp || null);
                chgHd = chg;
            }
            const v = (...xs: string[]) => variants.push(xs.filter(Boolean));
            v(val, pLong, chg); v(val, pShort, chg); v(val, chg); if (chg) v(chg); v(val);
        }
        variants.push([]);
        let label = "";
        for (const p of variants) {
            const cand = n.data.name + (p.length ? "  " + p.join(" · ") : "");
            if (this.textW(cand, fsz, s.headerBold) <= w - 8) { label = cand; break; }
        }
        const tt = this.el("text", { x: n.x0 + 4, y: n.y0 + hh / 2 + fsz * 0.36, "font-size": fsz, "font-weight": s.headerBold ? 600 : 400, fill: ink, "pointer-events": "none" }, g);
        if (chgHd && label.endsWith(chgHd)) {
            // La variación de la cabecera en su color de subida o bajada, legible sobre la banda.
            tt.textContent = label.slice(0, label.length - chgHd.length);
            const ts = this.el("tspan", {}, tt);
            ts.textContent = chgHd;
            const under = bg || this.look()?.bg || s.background || "#FFFFFF";
            const c = this.changeColor(chgHd, under, s, hc.on, ink);
            if (c) ts.setAttribute("fill", c);
        } else tt.textContent = label || this.fit(n.data.name, fsz, w - 8, s.headerBold);
        this.subSelectable(tt, "headers", this.t("Obj_headers", "Group headers"), powerbi.visuals.SubSelectionStylesType.Text);
        g.setAttribute("aria-label", n.data.name + ", " + this.fmt(n.data.value, this.valueFormat) + (pb.base > 0 ? ", " + this.pct(n.data.value / pb.base) + " " + this.t("UI_Of", "of") + " " + pb.name : "")
            + (interactive ? ". " + this.t("UI_ZoomHint", "Enter to zoom in") : ""));
        if (interactive && this.singlePanel) {
            g.addEventListener("click", (e) => { if (this.formatMode || this.suppressClick || !this.canInteract) return; e.stopPropagation(); this.zoomTo(n.data.key); });
            g.addEventListener("keydown", (e: KeyboardEvent) => this.keyNav(e, g, () => { if (this.canInteract) this.zoomTo(n.data.key); }));
            g.addEventListener("mousemove", (e) => this.groupTooltip(n, pb, e.clientX, e.clientY, weighted));
            g.addEventListener("mouseleave", () => this.host.tooltipService.hide({ immediately: false, isTouchEvent: false }));
        }
    }

    private zoomTo(key: string | null): void {
        const prev = this.zoom;
        const before = { ...this.panelBox };
        const fromRect = key ? this.groupRects.get(key) : undefined;
        this.zoom = key;
        this.focusKey = "";
        this.host.tooltipService.hide({ immediately: true, isTouchEvent: false });
        // Repintado propio, sin update(): un render de Power BI = un par de eventos (rechazo 1:1).
        this.draw();
        this.animateZoom(prev, key, before, fromRect);
    }

    /**
     * Zoom animado (450 ms; con 250 casi no se veía, prueba de Tino 18-11). Al entrar, la vista nueva crece desde el rectángulo del grupo; al salir, el grupo que se
     * dejaba encoge hasta su sitio. Sin animación con "Reduce motion" o con la preferencia del sistema. Solo se usa
     * en el zoom propio, que no pasa por update(): no toca los eventos de render.
     */
    private animateZoom(prev: string | null, next: string | null, before: { y: number; w: number; h: number },
        fromRect?: { x0: number; y0: number; x1: number; y1: number }): void {
        const g = this.panelG, box = this.panelBox;
        if (!g || !this.singlePanel || this.s.reduceMotion || this.hc().on) return;
        try { if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return; } catch { /* sin matchMedia */ }
        let tx: number, ty: number, sx: number, sy: number;
        if (next && fromRect && box.w > 0 && box.h > 0) {
            // Entrar: el panel completo empieza dentro del rectángulo que ocupaba el grupo.
            tx = fromRect.x0; ty = before.y + fromRect.y0;
            sx = (fromRect.x1 - fromRect.x0) / box.w; sy = (fromRect.y1 - fromRect.y0) / box.h;
        } else if (prev && !next || (prev && next && prev !== next)) {
            // Salir: el grupo que estaba abierto empieza ocupando todo el panel.
            const r = this.groupRects.get(prev);
            if (!r || r.x1 - r.x0 < 1 || r.y1 - r.y0 < 1) return;
            sx = before.w / (r.x1 - r.x0); sy = before.h / (r.y1 - r.y0);
            tx = -r.x0 * sx; ty = before.y - r.y0 * sy;
        } else return;
        const t0 = performance.now(), dur = 450;
        const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
        const step = (now: number) => {
            const t = Math.min(1, (now - t0) / dur), k = ease(t);
            const cx = tx + (0 - tx) * k, cy = ty + (box.y - ty) * k;
            const csx = sx + (1 - sx) * k, csy = sy + (1 - sy) * k;
            g.setAttribute("transform", t < 1 ? `translate(${cx},${cy}) scale(${csx},${csy})` : `translate(0,${box.y})`);
            g.setAttribute("opacity", t < 1 ? String(0.35 + 0.65 * k) : "1");
            this.animFrame = t < 1 ? requestAnimationFrame(step) : 0;
        };
        this.animFrame = requestAnimationFrame(step);
    }

    private breadcrumb(s: Settings, W: number, hc: { on: boolean; fg: string }): void {
        const g = this.el("g", { class: "tctm-crumbs", transform: `translate(0,${this.plotTop})` }, this.svg);
        const saved = this.othersCount;
        const full = this.buildTree(null, 0, s);
        this.othersCount = saved;
        const chain: TNode[] = [];
        const find = (n: TNode, path: TNode[]): boolean => {
            if (n.key === this.zoom) { chain.push(...path, n); return true; }
            return (n.children || []).some(c => find(c, [...path, n]));
        };
        find(full, []);
        let x = 2;
        const fsz = 11;
        chain.forEach((n, i) => {
            const last = i === chain.length - 1;
            const label = (i ? "› " : "") + n.name;
            const t = this.el("text", { x, y: 14, "font-size": fsz, fill: hc.on ? hc.fg : (last ? this.inkMain() : (this.look()?.plan ?? "#2B6CB0")), "font-weight": last ? 600 : 400,
                class: last ? "" : "tctm-crumb", "data-crumb": n.key, tabindex: last ? "-1" : "0", role: last ? "text" : "link" }, g);
            t.textContent = this.fit(label, fsz, Math.max(30, W - x - 4));
            if (!last) {
                const go = (e: Event) => { e.preventDefault(); e.stopPropagation(); if (this.canInteract) this.zoomTo(n.key === "root" ? null : n.key); };
                t.addEventListener("click", go);
                t.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") go(e); });
            }
            x += this.textW(label, fsz) + 8;
        });
    }

    /** Sin escala de color: la leyenda enseña el color de cada grupo de primer nivel (como el treemap nativo). */
    private legendItems(s: Settings): { name: string; color: string }[] {
        if (this.colorDomain || !this.groupLevels || this.hc().on) return [];
        const names: string[] = [];
        for (const l of this.leaves) if (names.indexOf(l.groups[0]) < 0) names.push(l.groups[0]);
        const tot = new Map<string, number>();
        this.leaves.forEach(l => tot.set(l.groups[0], (tot.get(l.groups[0]) || 0) + l.value));
        if (s.sort === "value") names.sort((x, y) => (tot.get(y) || 0) - (tot.get(x) || 0));
        else if (s.sort === "name") names.sort((x, y) => x.localeCompare(y, this.culture));
        return names.map((n, i) => ({ name: n, color: this.groupColor(n, i, s) }));
    }

    /**
     * Leyenda (F14 / F14.1): con escala de color, la barra de la escala con sus extremos y el punto medio; sin ella, el
     * color de cada grupo. Arriba o abajo, con título opcional (vacío = el nombre del campo), tamaño y color del texto.
     */
    private legend(s: Settings, W: number, y: number, h: number, hc: { on: boolean; fg: string }): void {
        const d = this.colorDomain;
        const items = this.legendItems(s);
        if (!d && !items.length) return;
        const g = this.el("g", { class: "tctm-legend", transform: `translate(0,${y})`, role: "img" }, this.svg);
        const fs = clamp(s.legendFont, 7, 16);
        const ink = hc.on ? hc.fg : (s.legendColor || this.inkDim());
        const x0 = 4;
        let x = x0;
        const isChange = this.colorMode() === "change";
        const auto = d ? (isChange ? this.t("UI_ChangeName", "Change") + (s.cmpLabel.trim() ? " " + s.cmpLabel.trim() : "") : this.colorName)
            : (this.groupNames[0] || "");
        const title = s.legendTitle ? (s.legendTitleText.trim() || auto) : "";
        const midY = 6 + fs * 0.5;
        if (title) {
            const t = this.el("text", { x, y: midY + fs * 0.36, "font-size": fs, "font-weight": 600, fill: ink }, g);
            t.textContent = this.fit(title, fs, W * 0.3, true);
            x += this.textW(t.textContent || "", fs, true) + 10;
        }
        if (d) {
            const bw = Math.min(260, Math.max(80, W * 0.4));
            const steps = 24;
            for (let i = 0; i < steps; i++) {
                const v = d.lo + (d.hi - d.lo) * (i + 0.5) / steps;
                this.el("rect", { x: x + bw * i / steps, y: midY - 4, width: bw / steps + 0.5, height: 8, fill: this.scaleColor(v, s) }, g);
            }
            // Un porcentaje o una medida sin formato no se abrevian: "0.7" escondería 0,25 y 0,68.
            const f = (v: number) => (isChange ? this.pct(v, 0) : (!this.colorFormat || /%/.test(this.colorFormat) ? this.fmt(v, this.colorFormat) : this.shortFmt(v, this.colorFormat)));
            const lab = (lx: number, txt: string, anchor: string) => {
                const t = this.el("text", { x: lx, y: midY + 6 + fs, "font-size": Math.max(7, fs - 1), fill: ink, "text-anchor": anchor }, g);
                t.textContent = txt;
            };
            // El punto medio solo si no pisa los extremos.
            const lfs = Math.max(7, fs - 1);
            lab(x, f(d.lo), "start");
            if (d.mid !== null) {
                const mx = x + bw * clamp((d.mid - d.lo) / ((d.hi - d.lo) || 1), 0, 1), hw = this.textW(f(d.mid), lfs) / 2 + 4;
                if (mx - hw >= x + this.textW(f(d.lo), lfs) && mx + hw <= x + bw - this.textW(f(d.hi), lfs)) lab(mx, f(d.mid), "middle");
            }
            lab(x + bw, f(d.hi), "end");
            g.setAttribute("aria-label", (title || auto) + ": " + f(d.lo) + " – " + f(d.hi));
        } else {
            // Grupos en una fila; los que no caben se resumen en "+N".
            let shown = 0;
            for (const it of items) {
                const w = 14 + this.textW(it.name, fs) + 12;
                const rest = items.length - shown - 1;
                if (x + w > W - (rest ? this.textW("+" + rest, fs) + 8 : 0)) break;
                this.el("rect", { x, y: midY - 4.5, width: 9, height: 9, rx: 1.5, fill: it.color }, g);
                const t = this.el("text", { x: x + 13, y: midY + fs * 0.36, "font-size": fs, fill: ink }, g);
                t.textContent = it.name;
                x += w; shown++;
            }
            if (shown < items.length) {
                const t = this.el("text", { x, y: midY + fs * 0.36, "font-size": fs, fill: ink }, g);
                t.textContent = "+" + (items.length - shown);
            }
            g.setAttribute("aria-label", (title || this.t("Obj_legend", "Legend")) + ": " + items.map(i => i.name).join(", "));
        }
        this.subSelectable(g, "legend", this.t("Obj_legend", "Legend"), powerbi.visuals.SubSelectionStylesType.Text);
    }

    private noteMessages(s: Settings): string[] {
        const msgs: string[] = [];
        if (this.negCount) msgs.push((this.negCount === 1
            ? this.t("UI_Negatives1", "1 item with a negative value not shown ({1}). Percentages use the positive total.")
            : this.t("UI_Negatives", "{0} items with negative values not shown ({1}). Percentages use the positive total."))
            .replace("{0}", String(this.negCount)).replace("{1}", this.shortFmt(this.negSum, this.valueFormat)));
        if (this.blankCount) msgs.push((this.blankCount === 1 ? this.t("UI_Blanks1", "1 item with a zero or blank value not shown")
            : this.t("UI_Blanks", "{0} items with zero or blank values not shown")).replace("{0}", String(this.blankCount)));
        if (this.othersCount) msgs.push((this.othersCount === 1 ? this.t("UI_OthersCount1", "1 item grouped into Others")
            : this.t("UI_OthersCount", "{0} items grouped into Others")).replace("{0}", String(this.othersCount)));
        if (this.proActive && this.hasComparison && s.cmpShow && this.onlyCmpCount)
            msgs.push((this.onlyCmpCount === 1 ? this.t("UI_OnlyCmp1", "1 item only in the comparison period ({1})")
                : this.t("UI_OnlyCmp", "{0} items only in the comparison period ({1})")).replace("{0}", String(this.onlyCmpCount)).replace("{1}", this.shortFmt(this.onlyCmpSum, this.valueFormat)));
        if (this.truncatedAt) msgs.push(this.t("UI_Truncated", "Showing the first {0} rows Power BI sent.").replace("{0}", String(this.truncatedAt)));
        const wanted = this.attemptedPro();
        if (!this.proActive && wanted.length && !this.isEditing())
            msgs.push(this.t("UI_ReadingFree", "Pro features not applied in reading view:") + " " + wanted.map(w => w.label).join(", "));
        if (this.panels.length > PREVIEW_PANELS && !this.isPro && this.isPreview())
            msgs.push(this.t("UI_PanelsPreview", "Pro preview: the first {0} of {1} panels").replace("{0}", String(PREVIEW_PANELS)).replace("{1}", String(this.panels.length)));
        return msgs;
    }

    private renderNote(msgs: string[]): void {
        const size = this.lastOptions ? this.sizeClass(this.lastOptions.viewport.width, this.lastOptions.viewport.height) : "l";
        this.noteEl.style.display = msgs.length ? "block" : "none";
        // En tamaño pequeño, un icono "i": el texto completo va en el title.
        this.noteEl.textContent = size === "s" && msgs.length ? "ⓘ " + msgs.length : msgs.join(" · ");
        this.noteEl.title = msgs.join("\n");
        const hc = this.hc();
        this.noteEl.style.color = hc.on ? hc.fg : this.inkDim();
    }

    private renderWatermark(W: number, H: number): void {
        const wanted = this.isPreview() ? this.attemptedPro() : [];
        const el = this.watermarkEl;
        if (!wanted.length) { el.style.display = "none"; return; }
        while (el.firstChild) el.removeChild(el.firstChild);
        el.style.display = "flex";
        const t = document.createElement("div"); t.className = "tctm-wm-title"; t.textContent = this.t("UI_ProPreview", "Pro preview");
        const names = wanted.map(x => x.label);
        const w = document.createElement("div"); w.className = "tctm-wm-why";
        w.textContent = names.slice(0, 2).join(" · ") + (names.length > 2 ? " +" + (names.length - 2) : "");
        el.appendChild(t); el.appendChild(w);
        // Proporcional al visual (un treemap suele ocupar media página): de 14 a 64 px; la línea de funciones nunca baja de 12 px.
        const fs = Math.max(14, Math.min(64, W / 18, H / 7));
        el.style.fontSize = fs + "px";
        w.style.fontSize = Math.max(12, fs * 0.3) + "px";
    }

    /** Icono de aviso de la cabecera: filas que Power BI no ha entregado. */
    private warnings(): void {
        const host: any = this.host;
        if (typeof host.displayWarningIcon !== "function") return;
        if (this.truncatedAt) {
            host.displayWarningIcon(this.t("UI_WarnTitle", "Treemap"), (this.isDesktop
                ? this.t("UI_WarnRowsDesktop", "In Power BI Desktop the visual uses the first rows Power BI sends: publish to the service to use them all.")
                : this.t("UI_WarnRows", "Power BI sent only part of the rows: the chart reflects the rows received.")) + " (" + this.truncatedAt + ")");
        } else if (typeof host.hideWarningIcon === "function") host.hideWarningIcon();
    }

    // ── Interacción ───────────────────────────────────────────────────────────

    private wire(g: SVGGElement, key: string): void {
        g.addEventListener("click", (e) => {
            if (this.formatMode || this.suppressClick) return;
            e.stopPropagation();
            this.keyboardNav = false;
            const tile = this.tiles.get(key);
            // "Others" se abre con un clic (zoom a su grupo, donde sus miembros tienen sitio); Ctrl+clic lo selecciona.
            if (tile?.others && !(e.ctrlKey || e.metaKey) && this.singlePanel && this.canInteract && this.canOpenOthers(tile)) { this.openOthers(tile); return; }
            this.selectKeys([key], e.ctrlKey || e.metaKey);
        });
        g.addEventListener("contextmenu", (e) => {
            e.preventDefault(); e.stopPropagation();
            if (!this.canInteract) return;
            const t = this.tiles.get(key);
            this.selectionManager.showContextMenu(t && t.ids.length === 1 ? t.ids[0] : ({} as ISelectionId), { x: e.clientX, y: e.clientY });
        });
        g.addEventListener("mousemove", (e) => this.showTooltip(key, e.clientX, e.clientY));
        g.addEventListener("mouseleave", () => this.host.tooltipService.hide({ immediately: false, isTouchEvent: false }));
        g.addEventListener("focus", () => { const r = g.getBoundingClientRect(); this.showTooltip(key, r.left + r.width / 2, r.top); });
        g.addEventListener("blur", () => this.host.tooltipService.hide({ immediately: true, isTouchEvent: false }));
        g.addEventListener("keydown", (e: KeyboardEvent) => this.keyNav(e, g, () => this.selectKeys([key], e.ctrlKey || e.metaKey)));
    }

    /** Abrir "Others" tiene sentido si su grupo no es ya la vista actual. */
    private canOpenOthers(t: Tile): boolean {
        const parent = t.node.parent;
        return !!parent && parent.data.key !== "root" && parent.data.key !== this.zoom;
    }

    private openOthers(t: Tile): void {
        const parent = t.node.parent;
        if (parent) this.zoomTo(parent.data.key);
    }

    /** Una parada de Tab; flechas entre teselas y cabeceras; Enter actúa; Esc sube un nivel o limpia. */
    private keyNav(e: KeyboardEvent, g: SVGGElement, act: () => void): void {
        this.keyboardNav = true;
        const all = Array.from(this.svg.querySelectorAll<SVGGElement>("g[data-hd],g[data-pt],g[data-rail]"));
        const i = all.indexOf(g);
        const go = (j: number) => {
            const k = (j + all.length) % all.length;
            all.forEach((x, m) => x.setAttribute("tabindex", m === k ? "0" : "-1"));
            this.focusKey = this.navKey(all[k]);
            all[k]?.focus();
        };
        let handled = true;
        switch (e.key) {
            case "ArrowRight": case "ArrowDown": go(i + 1); break;
            case "ArrowLeft": case "ArrowUp": go(i - 1); break;
            case "Home": go(0); break;
            case "End": go(all.length - 1); break;
            case "Enter": case " ": act(); break;
            case "Escape": case "Backspace":
                if (this.zoom) this.zoomUp();
                else if (e.key === "Escape" && this.canInteract) this.selectionManager.clear().then(() => this.paintSelection());
                break;
            case "ContextMenu": {
                const t = this.tiles.get(g.getAttribute("data-pt") || "");
                const r = g.getBoundingClientRect();
                if (this.canInteract && t) this.selectionManager.showContextMenu(t.ids.length === 1 ? t.ids[0] : ({} as ISelectionId), { x: r.left + r.width / 2, y: r.top });
                break;
            }
            default: handled = false;
        }
        if (handled) { e.preventDefault(); e.stopPropagation(); }
    }

    /** Clave de una parada de teclado; las del carril llevan prefijo para no confundirse con su tesela. */
    private navKey(g: Element | undefined): string {
        if (!g) return "";
        const r = g.getAttribute("data-rail");
        return r ? "rail:" + r : (g.getAttribute("data-pt") || g.getAttribute("data-hd") || "");
    }

    private zoomUp(): void {
        if (!this.zoom) return;
        const saved = this.othersCount;
        const full = this.buildTree(null, 0, this.effective());
        this.othersCount = saved;
        let parentKey: string | null = null;
        const find = (n: TNode, p: TNode | null): boolean => {
            if (n.key === this.zoom) { parentKey = p && p.key !== "root" ? p.key : null; return true; }
            return (n.children || []).some(c => find(c, n));
        };
        find(full, null);
        this.zoomTo(parentKey);
    }

    private keyOf(id: any): string {
        const k = id?.getKey?.();
        if (typeof k === "string") return k;
        const sel = id?.getSelector?.();
        return sel ? JSON.stringify(sel) : "#" + (++this.keySeq);
    }

    /** Teselas seleccionadas según Power BI (clic propio o marcador restaurado). */
    private selectedTiles(): Set<string> {
        const own = this.selectionManager.getSelectionIds() as ISelectionId[];
        const sel = own.length ? own : this.restoredIds;
        const out = new Set<string>();
        for (const id of sel) {
            const lk = this.idToLeaf.get(this.keyOf(id));
            const tk = lk ? this.leafToTile.get(lk) : undefined;
            if (tk) { out.add(tk); continue; }
            // Un marcador puede devolver la identidad con otra forma que la del clic.
            const igual = (x: any) => !!(x?.equals?.(id) || (id as any)?.equals?.(x) || (id as any)?.includes?.(x, true) || x?.includes?.(id, true));
            this.tiles.forEach(t => { if (t.ids.some(igual)) out.add(t.key); });
        }
        return out;
    }

    /**
     * Selección por teselas, con TODAS sus identidades ("Others" junta muchas filas). Seleccionar una lista
     * no alterna, así que volver a pulsar lo único seleccionado se resuelve aquí con clear().
     */
    private selectKeys(keys: string[], multi: boolean): void {
        if (!this.canInteract || !keys.length) return;
        const actual = this.selectedTiles();
        this.restoredIds = [];
        let siguiente: Set<string>;
        if (multi) {
            siguiente = new Set(actual);
            const todos = keys.every(k => actual.has(k));
            keys.forEach(k => todos ? siguiente.delete(k) : siguiente.add(k));
        } else {
            const mismo = actual.size === keys.length && keys.every(k => actual.has(k));
            siguiente = mismo ? new Set() : new Set(keys);
        }
        const ids: ISelectionId[] = [];
        siguiente.forEach(k => { const t = this.tiles.get(k); if (t) ids.push(...t.ids); });
        (ids.length ? this.selectionManager.select(ids, false) : this.selectionManager.clear()).then(() => this.paintSelection());
    }

    // Lazo: arrastrar más de 6 px sobre las teselas; entran las de centro dentro; Mayús añade.
    private svgPoint(e: PointerEvent): [number, number] {
        const r = this.svg.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
    }

    private lassoStart(e: PointerEvent): void {
        if (e.button !== 0 || this.formatMode || !this.canInteract || !this.singlePanel || !this.hasData) return;
        if ((e.target as Element).closest?.("[data-hd],[data-crumb],[data-rail]")) return;
        const [x, y] = this.svgPoint(e);
        this.drag = { x0: x, y0: y, x1: x, y1: y, on: false, add: e.shiftKey, id: e.pointerId };
    }

    private lassoMove(e: PointerEvent): void {
        const d = this.drag;
        if (!d || e.pointerId !== d.id) return;
        const [x, y] = this.svgPoint(e);
        d.x1 = x; d.y1 = y;
        if (!d.on && Math.hypot(x - d.x0, y - d.y0) > 6) {
            d.on = true;
            try { this.svg.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
            this.lassoEl = this.el("rect", { class: "tctm-lasso", "pointer-events": "none" }, this.svg);
        }
        if (d.on && this.lassoEl) {
            const hc = this.hc();
            this.lassoEl.setAttribute("x", String(Math.min(d.x0, x))); this.lassoEl.setAttribute("y", String(Math.min(d.y0, y)));
            this.lassoEl.setAttribute("width", String(Math.abs(x - d.x0))); this.lassoEl.setAttribute("height", String(Math.abs(y - d.y0)));
            this.lassoEl.setAttribute("stroke", hc.on ? hc.fg : (this.s.focusColor || "#1F4E80"));
        }
    }

    private lassoEnd(e: PointerEvent): void {
        const d = this.drag;
        this.drag = null;
        if (!d || !d.on) return;
        try { this.svg.releasePointerCapture(e.pointerId); } catch { /* nada */ }
        this.lassoEl?.remove(); this.lassoEl = null;
        this.suppressClick = true;
        window.setTimeout(() => { this.suppressClick = false; }, 0);
        const crumbH = (this.zoom ? 20 : 0) + this.plotTop;
        const x0 = Math.min(d.x0, d.x1), x1 = Math.max(d.x0, d.x1), y0 = Math.min(d.y0, d.y1) - crumbH, y1 = Math.max(d.y0, d.y1) - crumbH;
        const keys: string[] = [];
        this.tiles.forEach(t => { if (t.cx >= x0 && t.cx <= x1 && t.cy >= y0 && t.cy <= y1) keys.push(t.key); });
        if (!keys.length) return;
        if (d.add) {
            const cur = this.selectedTiles();
            keys.forEach(k => cur.add(k));
            const ids: ISelectionId[] = [];
            cur.forEach(k => { const t = this.tiles.get(k); if (t) ids.push(...t.ids); });
            this.selectionManager.select(ids, false).then(() => this.paintSelection());
        } else {
            const ids: ISelectionId[] = [];
            keys.forEach(k => ids.push(...this.tiles.get(k).ids));
            this.restoredIds = [];
            this.selectionManager.select(ids, false).then(() => this.paintSelection());
        }
    }

    private lassoCancel(): void {
        this.drag = null;
        this.lassoEl?.remove(); this.lassoEl = null;
    }

    private showTooltip(key: string, x: number, y: number): void {
        const t = this.tiles.get(key);
        if (!t) return;
        const items: powerbi.extensibility.VisualTooltipDataItem[] = [];
        const n = t.node;
        const value = n.data.value;
        if (t.others) {
            items.push({ displayName: n.parent?.data.name && n.parent.data.key !== "root" ? n.parent.data.name : this.t("UI_All", "All"), value: n.data.name + " (" + t.members.length + ")" });
            const top = t.members.slice().sort((a, b) => b.value - a.value).slice(0, 5);
            top.forEach(m => items.push({ displayName: "· " + m.name, value: this.fmt(m.value, m.fmt || this.valueFormat) }));
            if (t.members.length > 5) items.push({ displayName: "…", value: "+" + (t.members.length - 5) });
        } else {
            const l = t.leaf;
            this.groupNames.forEach((nm, i) => items.push({ displayName: nm, value: l.groups[i] }));
            if (l.detail !== null) items.push({ displayName: this.detailName, value: l.detail });
        }
        if (t.leaf?.panel !== null && t.leaf?.panel !== undefined) items.push({ displayName: this.t("UI_Panel", "Panel"), value: t.leaf.panel });
        const fmt = t.others ? this.valueFormat : (t.leaf.fmt || this.valueFormat);
        items.push({ displayName: this.valueName, value: this.fmt(value, fmt) });
        // El tooltip da las dos bases del %.
        const parent = n.parent && n.parent.data.key !== "root" && n.data.level > 1 ? n.parent.data : null;
        if (parent) items.push({ displayName: this.t("UI_PctOf", "% of {0}").replace("{0}", parent.name), value: this.pct(value / (parent.value || 1), 1) });
        if (t.panelTotal) items.push({ displayName: this.t("UI_PctTotal", "% of total"), value: this.pct(value / t.panelTotal, 1) });
        if (this.proActive && this.hasComparison) {
            const cmp = t.members.some(m => m.cmp !== null) ? t.members.reduce((a, m) => a + (m.cmp ?? 0), 0) : null;
            const nm = this.s.cmpLabel.trim() || this.lastDv?.metadata?.columns?.find(c => c.roles?.["comparison"])?.displayName || this.t("Role_comparison", "Comparison");
            if (cmp !== null) {
                items.push({ displayName: nm, value: this.fmt(cmp, this.valueFormat) });
                items.push({ displayName: this.t("UI_Diff", "Difference"), value: this.fmt(value - cmp, this.valueFormat) });
            }
            items.push({ displayName: this.t("UI_ChangeName", "Change"), value: this.changeText(value, cmp) });
        }
        if (this.proActive && this.hasColor) {
            items.push({ displayName: this.colorName, value: t.others || t.leaf.cv === null ? "n/a" : this.fmt(t.leaf.cv, this.colorFormat) });
        }
        if (!t.others && this.proActive) this.extraNames.forEach((nm, k) => { const v = t.leaf.extra[k]; if (v !== null) items.push({ displayName: nm, value: this.fmt(v, this.extraFormats[k]) }); });
        const hl = t.members.reduce((a, m) => a + (m.hl ?? 0), 0);
        if (this.hasHighlights) items.push({ displayName: this.t("UI_Highlighted", "Highlighted"), value: this.fmt(hl, fmt) });
        if (!t.others) for (const tp of t.leaf.tips) items.push({ displayName: tp.name, value: tp.value });
        this.host.tooltipService.show({ dataItems: items as any, identities: t.ids, coordinates: [x, y], isTouchEvent: false });
    }

    private groupTooltip(n: RNode, pb: { base: number; name: string }, x: number, y: number, weighted: number | null): void {
        const items: powerbi.extensibility.VisualTooltipDataItem[] = [
            { displayName: this.groupNames[n.data.level - 1] || "", value: n.data.name },
            { displayName: this.valueName, value: this.fmt(n.data.value, this.valueFormat) },
        ];
        if (pb.base > 0) items.push({ displayName: this.t("UI_PctOf", "% of {0}").replace("{0}", pb.name), value: this.pct(n.data.value / pb.base, 1) });
        if (weighted !== null) items.push({ displayName: this.colorName + " " + this.t("UI_Weighted", "(weighted by {0})").replace("{0}", this.valueName), value: this.fmt(weighted, this.colorFormat) });
        items.push({ displayName: "", value: this.t("UI_ZoomTip", "Click to zoom in") });
        this.host.tooltipService.show({ dataItems: items as any, identities: [], coordinates: [x, y], isTouchEvent: false });
    }

    private paintSelection(): void {
        const elegidos = this.selectedTiles();
        const has = elegidos.size > 0;
        const hc = this.hc();
        const focus = hc.on ? hc.sel : (this.s.focusColor || "#1F4E80");
        this.root.style.setProperty("--tctm-focus", focus);
        this.root.style.setProperty("--tctm-focus-w", clamp(this.s.focusWidth, 1, 6) + "px");
        this.svg.querySelectorAll<SVGGElement>("g[data-pt],g[data-rail]").forEach(g => {
            const key = g.getAttribute("data-pt") || g.getAttribute("data-rail") || "";
            const on = !has || elegidos.has(key);
            g.setAttribute("opacity", on ? "1" : "0.35");
            g.setAttribute("aria-selected", has && on ? "true" : "false");
        });
        const all = this.svg.querySelectorAll<SVGGElement>("g[data-hd],g[data-pt],g[data-rail]");
        if (all.length && !this.svg.querySelector("g[tabindex='0']")) {
            const f = Array.from(all).find(g => this.navKey(g) === this.focusKey) || all[0];
            f.setAttribute("tabindex", "0");
        }
        if (this.keyboardNav) this.svg.querySelector<SVGGElement>("g[tabindex='0']")?.focus();
    }

    // ── Asistente de configuración (S18) ──────────────────────────────────────

    /**
     * Asistente en tres pasos, solo editando y con sitio: (1) tus campos, (2) probar funciones con tus datos, (3) el
     * estilo. No toca los pozos de datos. persistProperties solo desde un clic. ✕ o Terminar lo cierran
     * (style.guide = false); se vuelve a abrir en Formato → Style template.
     */
    private renderGuide(W: number, H: number): void {
        const el = this.guideEl;
        while (el.firstChild) el.removeChild(el.firstChild);
        el.style.display = "none";
        if (!this.isEditing() || this.formatMode || !this.s.guide || !this.canInteract || !this.hasData || W < 420 || H < 260) return;
        const hc = this.hc();
        const blue = hc.on ? hc.sel : "#2B6CB0";
        const fg = hc.on ? hc.fg : "#252423";
        const muted = hc.on ? hc.fg : "#605E5C";
        el.style.display = "block";
        el.style.background = hc.on ? hc.bg : "#FFFFFF";
        el.style.borderColor = blue;
        el.style.color = fg;
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-label", this.t("Guide_Title", "Setup guide"));
        el.onclick = e => e.stopPropagation();
        el.onpointerdown = e => e.stopPropagation();
        el.onkeydown = e => e.stopPropagation();
        const mk = (tag: string, cls: string, text?: string): HTMLElement => {
            const n = document.createElement(tag); n.className = cls; if (text !== undefined) n.textContent = text; return n;
        };
        const button = (label: string, primary: boolean, act: () => void): HTMLButtonElement => {
            const b = mk("button", "tctm-g-btn", label) as HTMLButtonElement;
            b.type = "button";
            b.style.borderColor = blue;
            b.style.background = primary ? blue : "transparent";
            b.style.color = primary ? (hc.on ? hc.bg : "#FFFFFF") : blue;
            b.addEventListener("click", act);
            return b;
        };
        const go = (n: number) => { this.guideStep = n; this.renderGuide(W, H); };
        const finish = () => { this.guideStep = 1; this.persist("style", { guide: false }); };
        const head = mk("div", "tctm-g-head");
        const step = mk("div", "", this.t("Guide_Step", "Setup · step {0} of 3").replace("{0}", String(this.guideStep)));
        step.style.color = blue;
        const close = mk("button", "tctm-g-close", "✕") as HTMLButtonElement;
        close.type = "button";
        close.title = this.t("Guide_Close", "Close the guide");
        close.setAttribute("aria-label", close.title);
        close.style.color = muted;
        close.addEventListener("click", finish);
        head.appendChild(step); head.appendChild(close);
        el.appendChild(head);
        const title = mk("div", "tctm-g-title");
        el.appendChild(title);
        const foot = mk("div", "tctm-g-foot");
        const has = (role: string) => this.roleBound(role);
        const objs: any = this.lastDv?.metadata?.objects ?? {};
        const proChip = (parent: HTMLElement) => {
            if (this.isPro) return;
            const chip = mk("span", "tctm-g-chip", "Pro");
            if (hc.on) { chip.style.background = "transparent"; chip.style.border = "1px solid " + fg; chip.style.color = fg; }
            parent.appendChild(chip);
        };
        if (this.guideStep === 1) {
            title.textContent = this.t("Guide_Fields", "Your data");
            const row = (done: boolean, name: string, why: string, pro = false) => {
                const f = mk("div", "tctm-g-item");
                const mark = mk("span", "", done ? "✓" : "○");
                mark.setAttribute("aria-label", done ? this.t("Guide_Done", "added") : this.t("Guide_Todo", "not added"));
                mark.style.color = done ? (hc.on ? fg : "#107C10") : muted;
                const txt = mk("span", "");
                txt.appendChild(mk("b", "", name));
                if (pro) proChip(txt);
                txt.appendChild(document.createTextNode(" — " + why));
                txt.style.color = done ? muted : fg;
                f.appendChild(mark); f.appendChild(txt);
                el.appendChild(f);
            };
            row(has("group"), this.t("Role_group", "Group"), this.t("Guide_GroupWhy", "framed groups with a header; two fields nest"));
            row(has("details"), this.t("Role_details", "Details"), this.t("Guide_DetailsWhy", "the tiles inside each group; a hierarchy gives drilldown"));
            row(has("value"), this.t("Role_value", "Value"), this.t("Guide_ValueWhy", "the size of each tile"));
            row(has("comparison"), this.t("Guide_Comparison", "Comparison"), this.t("Guide_ComparisonWhy", "prior year or target: the change on every tile"), true);
            row(has("color"), this.t("Guide_Color", "Color by measure"), this.t("Guide_ColorWhy", "margin or growth as the tile color, with a legend"), true);
            const note = mk("div", "tctm-g-note", this.t("Guide_Wells", "Drag the fields into the field wells; this list updates by itself."));
            note.style.color = muted;
            el.appendChild(note);
            foot.appendChild(button(this.t("Guide_Next", "Next"), true, () => go(2)));
        } else if (this.guideStep === 2) {
            title.textContent = this.t("Guide_TryTitle", "Try it on your data");
            const style = PRO_STYLES.indexOf(String(objs.style?.template ?? "")) >= 0;
            const byChange = objs.comparison?.colorByChange !== false;
            const rail = objs.labels?.rail !== false;
            const pats = objs.accessibility?.dataPatterns === true;
            const tries: [string, string, boolean, boolean, boolean, () => void, string][] = [
                [this.t("Guide_TryStyles", "Collection styles"), this.t("Guide_TryStylesWhy", "six looks shared with KPI Card, Pareto and the rest of TCViz"),
                    true, style, true, () => this.persist("style", { template: style ? "clean" : "boardroom" }), ""],
                [this.t("Guide_TryChange", "Color by the change"), this.t("Guide_TryChangeWhy", "green where it grew, red where it fell, on every tile"),
                    true, has("comparison") && byChange, has("comparison"), () => this.persist("comparison", { colorByChange: !byChange, show: true }),
                    this.t("Guide_NeedsCmp", "drag the prior-year measure into Comparison first")],
                [this.t("Guide_TryRail", "List what does not fit"), this.t("Guide_TryRailWhy", "the tiles too small to label, named in a side list"),
                    false, rail, true, () => this.persist("labels", { rail: !rail }), ""],
                [this.t("Guide_TryPatterns", "Patterns on tiles"), this.t("Guide_TryPatternsWhy", "groups told apart without relying on color"),
                    false, pats, true, () => this.persist("accessibility", { dataPatterns: !pats }), ""],
            ];
            for (const [name, why, pro, on, possible, act, missing] of tries) {
                const f = mk("div", "tctm-g-try");
                const txt = mk("span", "");
                txt.appendChild(mk("b", "", name));
                if (pro) proChip(txt);
                txt.appendChild(document.createTextNode(" — " + (possible ? why : missing)));
                txt.style.color = possible ? fg : muted;
                const b = button(on ? this.t("Guide_On", "On") : this.t("Guide_Try", "Try"), on, act);
                b.setAttribute("aria-pressed", String(on));
                if (!possible) { b.disabled = true; b.style.opacity = "0.45"; b.style.cursor = "default"; }
                f.appendChild(txt); f.appendChild(b);
                el.appendChild(f);
            }
            if (!this.isPro) {
                const note = mk("div", "tctm-g-note", this.t("Guide_TryNote", "Without a licence Pro features show under a watermark while you edit; reading view shows the free chart."));
                note.style.color = muted;
                el.appendChild(note);
            }
            foot.appendChild(button(this.t("Guide_Back", "Back"), false, () => go(1)));
            foot.appendChild(button(this.t("Guide_Next", "Next"), true, () => go(3)));
        } else {
            title.textContent = this.t("Guide_Style", "Pick a style");
            const current = String(objs.style?.template ?? "clean");
            const grid = mk("div", "tctm-g-grid");
            const names: [string, string][] = [["clean", this.t("Enum_tpl_clean", "Report theme")],
                ...PRO_STYLES.map(k => [k, this.t("Enum_tpl_" + k, k.charAt(0).toUpperCase() + k.slice(1) + " (Pro)")] as [string, string])];
            for (const [name, label] of names) {
                const chip = mk("button", "tctm-g-tpl") as HTMLButtonElement;
                chip.type = "button";
                chip.setAttribute("aria-pressed", String(name === current));
                chip.style.borderColor = name === current ? blue : (hc.on ? (this.host.colorPalette?.foreground?.value ?? "#000000") : "#C8C6C4");
                chip.style.borderWidth = name === current ? "2px" : "1px";
                chip.appendChild(this.miniTreemap(name, hc.on));
                chip.appendChild(mk("div", "", this.isPro ? label.replace(/\s*\(Pro\)\s*$/, "") : label));
                chip.addEventListener("click", () => this.persist("style", { template: name }));
                grid.appendChild(chip);
            }
            el.appendChild(grid);
            foot.appendChild(button(this.t("Guide_Back", "Back"), false, () => go(2)));
            foot.appendChild(button(this.t("Guide_Finish", "Finish"), true, finish));
        }
        el.appendChild(foot);
    }

    /** Miniatura de un estilo: un treemap de cuatro teselas con sus colores y su fondo. */
    private miniTreemap(name: string, hc: boolean): SVGSVGElement {
        const NS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(NS, "svg") as SVGSVGElement;
        svg.setAttribute("width", "64"); svg.setAttribute("height", "36"); svg.setAttribute("aria-hidden", "true");
        const tok = STYLE_TOKENS[name];
        if (tok && !hc) svg.style.background = tok.grad ?? tok.bg;
        const pal: any = this.host.colorPalette;
        const cols = tok ? tok.series : [0, 1, 2, 3].map(i => pal?.getColor?.("tcviz-mini-" + i)?.value ?? "#2B6CB0");
        const gap = tok ? tok.bg : "#FFFFFF";
        [[2, 2, 34, 32, 0], [37, 2, 25, 18, 1], [37, 21, 13, 13, 2], [51, 21, 11, 13, 3]].forEach(([x, y, w, h, i]) => {
            const r = document.createElementNS(NS, "rect");
            r.setAttribute("x", String(x)); r.setAttribute("y", String(y)); r.setAttribute("width", String(w)); r.setAttribute("height", String(h));
            r.setAttribute("fill", hc ? "none" : cols[i % cols.length]); r.setAttribute("stroke", hc ? (this.host.colorPalette?.foreground?.value ?? "#000000") : gap); r.setAttribute("stroke-width", "1");
            svg.appendChild(r);
        });
        return svg;
    }

    /** Guardar un ajuste. Solo desde un clic del asistente: nunca en el callback de selección (marcadores). */
    private persist(objectName: string, properties: any): void {
        this.host.persistProperties({ merge: [{ objectName, selector: null as any, properties }] });
    }

    // ── Pantalla de inicio ────────────────────────────────────────────────────

    private landing(w: number, h: number): void {
        this.svg.style.display = "none";
        const el = this.landingEl;
        while (el.firstChild) el.removeChild(el.firstChild);
        const size = (w >= 600 && h >= 340) ? "l" : (w >= 360 && h >= 220) ? "m" : "s";
        el.className = "tctm-landing tctm-landing-" + size;
        el.style.display = "flex";
        const hc = this.hc();
        const fg = hc.on ? hc.fg : "";
        const mk = (tag: string, cls?: string, text?: string): HTMLElement => {
            const n = document.createElement(tag);
            if (cls) n.className = cls;
            if (text !== undefined) n.textContent = text;
            if (fg) n.style.color = fg;
            return n;
        };
        const T = (k: string, d: string) => this.t(k, d);
        const grp = T("Role_group", "Group"), det = T("Role_details", "Details"), val = T("Role_value", "Value");
        const box = mk("div", "tctm-l-box");
        el.appendChild(box);
        const head = mk("div", "tctm-l-head");
        const img = document.createElement("img");
        img.src = LANDING_ICON; img.alt = ""; img.className = "tctm-l-icon";
        head.appendChild(img);
        const titles = mk("div");
        titles.appendChild(mk("div", "tctm-l-title", "Treemap by TCViz"));
        if (size !== "s") titles.appendChild(mk("div", "tctm-l-tag", size === "l"
            ? T("Landing_Tagline", "Every tile says what it is, how much and what share — labels that fit, headers per group and an honest Others.")
            : T("Landing_TaglineShort", "Parts of a whole, with labels that fit.")));
        head.appendChild(titles);
        box.appendChild(head);
        const link = (txt: string, url: string, cls: string): HTMLElement => {
            const a = mk("a", cls) as HTMLAnchorElement;
            a.href = url; a.tabIndex = 0; a.textContent = txt;
            if (hc.on) { a.style.background = "transparent"; a.style.borderColor = fg; }
            const open = (e: Event) => { e.preventDefault(); e.stopPropagation(); this.host.launchUrl(url); };
            a.addEventListener("click", open);
            a.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") open(e); });
            return a;
        };
        const links: [string, string, string][] = [
            [T("Landing_Guide", "Guide"), T("Landing_GuideSub", "support page"), URL_GUIDE],
            [T("Landing_Product", "Product page"), "tcviz.com", URL_PRODUCT],
        ];
        if (URL_VIDEO) links.push([T("Landing_Video", "Video"), "YouTube", URL_VIDEO]);
        if (size === "s") {
            box.appendChild(mk("p", "tctm-l-do", T("Landing_Small", "Add {grp} or {det}, and {val}.").replace("{grp}", grp).replace("{det}", det).replace("{val}", val)));
            const row = mk("div", "tctm-l-inline");
            row.appendChild(link(links[0][0], links[0][2], "tctm-l-a"));
            box.appendChild(row);
            return;
        }
        const L = size === "l";
        const steps = mk("ol", "tctm-l-steps");
        const step = (n: number, well: string, txt: string) => {
            const li = mk("li");
            const num = mk("b", "tctm-l-n", String(n));
            if (hc.on) { num.style.background = fg; num.style.color = hc.bg; }
            li.appendChild(num);
            const sp = mk("span");
            sp.appendChild(mk("strong", "tctm-l-well", well));
            sp.appendChild(document.createTextNode(" · " + txt));
            li.appendChild(sp);
            steps.appendChild(li);
        };
        step(1, grp, L ? T("Landing_Step1", "one or two fields for the framed groups: category, region") : T("Landing_Step1Short", "the groups"));
        step(2, det, L ? T("Landing_Step2", "the tiles inside each group: product, customer, account") : T("Landing_Step2Short", "the tiles"));
        step(3, val, L ? T("Landing_Step3", "sales, cost or units: the size of each tile") : T("Landing_Step3Short", "the size"));
        if (L) {
            const cols = mk("div", "tctm-l-cols");
            const c1 = mk("div");
            c1.appendChild(mk("div", "tctm-l-lbl", T("Landing_Start", "Start in 3 steps")));
            c1.appendChild(steps);
            const c2 = mk("div");
            c2.appendChild(mk("div", "tctm-l-lbl", T("Landing_Help", "Help")));
            const list = mk("div", "tctm-l-links");
            for (const [txt, sub, url] of links) {
                const a = link(txt, url, "tctm-l-card");
                a.appendChild(mk("small", "tctm-l-sub", sub));
                list.appendChild(a);
            }
            c2.appendChild(list);
            cols.appendChild(c1); cols.appendChild(c2);
            box.appendChild(cols);
        } else {
            box.appendChild(steps);
            const row = mk("div", "tctm-l-inline");
            for (const l of links) row.appendChild(link(l[1] === "tcviz.com" ? "tcviz.com" : l[0], l[2], "tctm-l-a"));
            box.appendChild(row);
        }
        if (!this.isPro) {
            const pro = mk("div", "tctm-l-pro");
            const chip = mk("span", "tctm-l-chip", "Pro");
            if (hc.on) { chip.style.background = "transparent"; chip.style.border = "1px solid " + fg; }
            pro.appendChild(chip);
            pro.appendChild(mk("span", undefined, L
                ? T("Landing_Pro", "Color every tile by a measure with a legend, the change against a prior period on every tile, up to 3 more values in the label, small multiples and style templates.")
                : T("Landing_ProShort", "Color by measure, period comparison, small multiples.")));
            box.appendChild(pro);
        }
    }

    // ── Licencia ──────────────────────────────────────────────────────────────

    /** Se pide una vez, cuando hay datos. Al llegar se repinta sin llamar a update(). */
    private requestLicense(): void {
        if (this.licenseRequested) return;
        this.licenseRequested = true;
        if (this.isPro) { this.licenseResolved = true; return; }
        try {
            const lm: any = (this.host as any).licenseManager;
            if (!lm) { this.licenseEnvUnsupported = true; this.licenseResolved = true; return; }
            lm.getAvailableServicePlans().then(
                (r: any) => {
                    if (r?.isLicenseUnsupportedEnv === true || r?.isLicenseInfoAvailable === false) this.licenseEnvUnsupported = true;
                    const plans: any[] = r?.plans ?? [];
                    // Solo Active y Warning (periodo de gracia por un problema de pago) son licencias utilizables.
                    if (plans.some(p => isOurPaidPlan(p.spIdentifier) && (p.state === STATE_ACTIVE || p.state === STATE_WARNING))) this.isPro = true;
                    this.licenseResolved = true;
                    this.refreshAfterLicense();
                },
                () => { this.licenseEnvUnsupported = true; this.licenseResolved = true; this.refreshAfterLicense(); });
        } catch {
            this.licenseEnvUnsupported = true; this.licenseResolved = true;
        }
    }

    private refreshAfterLicense(): void {
        if (this.destroyed || !this.lastOptions) return;
        this.hasData = this.readData(this.lastDv);
        this.draw();
    }

    private cancelLicenseIcon(): void {
        if (this.licenseIconTimer !== null) { window.clearTimeout(this.licenseIconTimer); this.licenseIconTimer = null; }
    }

    private clearLicenseNotice(): void {
        this.lastBlockedNotice = "";
        this.cancelLicenseIcon();
        if (!this.licenseIconShown) return;
        this.licenseIconShown = false;
        try { (this.host as any).licenseManager?.clearLicenseNotification?.(); } catch { /* best-effort */ }
    }

    /**
     * Avisos de Power BI, nunca una interfaz de licencias propia. Orden: limpiar lo que haya, banner
     * con la función, y ~10 s después la barra Upgrade, que es la que lleva a la compra.
     */
    private notifyProFeatureBlocked(): void {
        const lm: any = (this.host as any).licenseManager;
        if (!lm) return;
        if (this.isPro) { this.clearLicenseNotice(); return; }
        const wanted = this.attemptedPro();
        if (!wanted.length) { this.clearLicenseNotice(); return; }
        if (!this.licenseResolved || this.licenseEnvUnsupported) return;
        const signature = wanted.map(w => w.id).join("|") + "|" + JSON.stringify(this.lastDv?.metadata?.objects ?? {});
        if (signature === this.lastBlockedNotice) return;
        this.lastBlockedNotice = signature;
        this.licenseIconShown = true;
        const list = wanted.map(w => w.label).join(", ");
        const msg = (this.isPreview()
            ? this.t("UI_NoticePreview", "Treemap: {0} — part of the Pro plan, shown here as a watermarked preview. Reading view shows the free result.")
            : this.t("UI_NoticeBlocked", "Treemap: {0} — part of the Pro plan. Get a licence to enable it.")).replace("{0}", list);
        const show = () => {
            try { lm.notifyFeatureBlocked?.(msg.slice(0, 500)); } catch { /* best-effort */ }
            this.cancelLicenseIcon();
            this.licenseIconTimer = window.setTimeout(() => {
                this.licenseIconTimer = null;
                if (this.destroyed || this.isPro || !this.licenseIconShown) return;
                try { lm.notifyLicenseRequired?.(NOTIFY_GENERAL); } catch { /* best-effort */ }
            }, 10500);
        };
        let cleared: any;
        try { cleared = lm.clearLicenseNotification?.(); } catch { /* best-effort */ }
        if (cleared && typeof cleared.then === "function") cleared.then(show, show); else show();
    }

    // ── Formato desde el lienzo (on-object) ───────────────────────────────────

    private subSelectable(el: Element, objectName: string, displayName: string, type: powerbi.visuals.SubSelectionStylesType): void {
        if (!this.formatMode) { el.classList.remove(HtmlSubSelectableClass); return; }
        el.classList.add(HtmlSubSelectableClass);
        el.setAttribute(SubSelectableObjectNameAttribute, objectName);
        el.setAttribute(SubSelectableDisplayNameAttribute, displayName);
        el.setAttribute(SubSelectableTypeAttribute, String(type));
    }

    private updateOutlines(options: VisualUpdateOptions): void {
        if (!this.formatMode) return;
        const subs = (options as any).subSelections as powerbi.visuals.CustomVisualSubSelection[] | undefined;
        this.subSelectionHelper.updateOutlinesFromSubSelections(subs ?? [], true);
    }

    private getSubSelectionStyles(subs: powerbi.visuals.CustomVisualSubSelection[]): powerbi.visuals.SubSelectionStyles | undefined {
        const name = subs[0]?.customVisualObjects[0]?.objectName;
        const ref = (objectName: string, propertyName: string, label: string) => ({ reference: { objectName, propertyName }, label });
        switch (name) {
            case "tiles":
                return { type: powerbi.visuals.SubSelectionStylesType.Shape,
                    stroke: ref("tiles", "borderColor", this.t("Prop_tiles_borderColor", "Tile border color")) } as any;
            case "labels":
                return { type: powerbi.visuals.SubSelectionStylesType.Text,
                    bold: ref("labels", "bold", this.t("Prop_labels_bold", "Bold category")),
                    fontSize: ref("labels", "fontSize", this.t("Prop_labels_fontSize", "Largest text size")),
                    fontColor: ref("labels", "color", this.t("Prop_labels_color", "Text color")) } as any;
            case "headers":
                return { type: powerbi.visuals.SubSelectionStylesType.Text,
                    bold: ref("headers", "bold", this.t("Prop_headers_bold", "Bold")),
                    fontSize: ref("headers", "fontSize", this.t("Prop_headers_fontSize", "Text size")),
                    fontColor: ref("headers", "color", this.t("Prop_headers_color", "Text color")) } as any;
            case "legend":
                return { type: powerbi.visuals.SubSelectionStylesType.Text,
                    fontSize: ref("legend", "fontSize", this.t("Prop_legend_fontSize", "Text size")),
                    fontColor: ref("legend", "color", this.t("Prop_legend_color", "Text color")) } as any;
            case "background":
                return { type: powerbi.visuals.SubSelectionStylesType.Shape,
                    fill: ref("background", "color", this.t("Prop_background_color", "Color")) } as any;
        }
        return undefined;
    }

    private getSubSelectionShortcuts(subs: powerbi.visuals.CustomVisualSubSelection[]): powerbi.visuals.VisualSubSelectionShortcuts | undefined {
        const name = subs[0]?.customVisualObjects[0]?.objectName;
        const id = (objectName: string, propertyName: string) => ({ objectName, propertyName });
        const nav = (card: string, label: string) => ({ type: powerbi.visuals.VisualShortcutType.Navigate, destinationInfo: { cardUid: "Visual-" + card + "_card" }, label });
        switch (name) {
            case "tiles":
                return [
                    { type: powerbi.visuals.VisualShortcutType.Toggle, ...id("labels", "show"), relatedToggledFormattingIds: [id("labels", "show")],
                        disabledLabel: this.t("UI_HideLabels", "Hide labels"), enabledLabel: this.t("UI_ShowLabels", "Show labels") },
                    { type: powerbi.visuals.VisualShortcutType.Picker, ...id("style", "template"), label: this.t("Prop_style_template", "Template") },
                    { type: powerbi.visuals.VisualShortcutType.Divider },
                    nav("tiles", this.t("Obj_tiles", "Tiles")),
                ] as any;
            case "labels":
                return [
                    { type: powerbi.visuals.VisualShortcutType.Reset, relatedResetFormattingIds: [id("labels", "fontSize"), id("labels", "color")] },
                    nav("labels", this.t("Obj_labels", "Tile labels")),
                ] as any;
            case "headers":
                return [
                    { type: powerbi.visuals.VisualShortcutType.Toggle, ...id("headers", "show"), relatedToggledFormattingIds: [id("headers", "show")],
                        disabledLabel: this.t("UI_HideHeaders", "Hide headers"), enabledLabel: this.t("UI_ShowHeaders", "Show headers") },
                    nav("headers", this.t("Obj_headers", "Group headers")),
                ] as any;
            case "legend":
                return [
                    { type: powerbi.visuals.VisualShortcutType.Toggle, ...id("legend", "show"), relatedToggledFormattingIds: [id("legend", "show")],
                        disabledLabel: this.t("UI_HideLegend", "Hide legend"), enabledLabel: this.t("UI_ShowLegend", "Show legend") },
                    { type: powerbi.visuals.VisualShortcutType.Picker, ...id("legend", "position"), label: this.t("Prop_legend_position", "Position") },
                    { type: powerbi.visuals.VisualShortcutType.Divider },
                    nav("legend", this.t("Obj_legend", "Legend")),
                    nav("colorScale", this.t("Obj_colorScale", "Color scale")),
                ] as any;
            case "background":
                return [
                    { type: powerbi.visuals.VisualShortcutType.Reset, relatedResetFormattingIds: [id("background", "color")] },
                    nav("background", this.t("Obj_background", "Background")),
                ] as any;
        }
        return undefined;
    }

    // ── Panel de formato ──────────────────────────────────────────────────────

    public getFormattingModel(): powerbi.visuals.FormattingModel {
        const s = this.s;
        const T = (k: string, fb: string) => this.t(k, fb);
        const d = (obj: string, prop: string) => ({ objectName: obj, propertyName: prop });
        const name = (obj: string, prop: string, fb: string) => T(`Prop_${obj}_${prop}`, fb);
        const num = (obj: string, prop: string, fb: string, v: number) => ({ uid: `${obj}_${prop}`, displayName: name(obj, prop, fb), control: { type: powerbi.visuals.FormattingComponent.NumUpDown, properties: { descriptor: d(obj, prop), value: v } } });
        const tog = (obj: string, prop: string, fb: string, v: boolean) => ({ uid: `${obj}_${prop}`, displayName: name(obj, prop, fb), control: { type: powerbi.visuals.FormattingComponent.ToggleSwitch, properties: { descriptor: d(obj, prop), value: v } } });
        const txt = (obj: string, prop: string, fb: string, v: string) => ({ uid: `${obj}_${prop}`, displayName: name(obj, prop, fb), control: { type: powerbi.visuals.FormattingComponent.TextInput, properties: { descriptor: d(obj, prop), value: v, placeholder: "" } } });
        const col = (obj: string, prop: string, fb: string, v: string) => ({
            uid: `${obj}_${prop}`, displayName: name(obj, prop, fb),
            control: { type: powerbi.visuals.FormattingComponent.ColorPicker, properties: { descriptor: d(obj, prop), value: { value: v || "" } } },
        });
        const dd = (obj: string, prop: string, fb: string, v: string, items: [string, string, string][]) => {
            const list = items.map(([value, key, f]) => ({ value, displayName: T(key, f) }));
            return { uid: `${obj}_${prop}`, displayName: name(obj, prop, fb),
                control: { type: powerbi.visuals.FormattingComponent.Dropdown, properties: { descriptor: d(obj, prop), value: list.find(x => x.value === v) ?? list[0], items: list } as any } };
        };
        const card = (obj: string, fb: string, slices: any[]) => ({
            uid: `${obj}_card`, displayName: T(`Obj_${obj}`, fb), groups: [{ uid: `${obj}_g`, displayName: "", slices }],
            revertToDefaultDescriptors: slices.map(sl => sl.control.properties.descriptor),
        });
        // fx (F04) en el color de las teselas: regla evaluada por fila (selector comodín). altConstantValueSelector
        // null: el color FIJO se guarda a nivel general (si no, llegaría fila a fila y el panel no lo recordaría).
        const fill = col("tiles", "fill", "Color", s.fill);
        (fill.control.properties as any).descriptor = { ...d("tiles", "fill"), instanceKind: powerbi.VisualEnumerationInstanceKinds.ConstantOrRule,
            selector: dataViewWildcard.createDataViewWildcardSelector(dataViewWildcard.DataViewWildcardMatchingOption.InstancesAndTotals),
            altConstantValueSelector: null };

        return { cards: [
            card("style", "Style template", [
                dd("style", "template", "Template", s.template, [["clean", "Enum_tpl_clean", "Report theme"],
                    ...PRO_STYLES.map(k => [k, "Enum_tpl_" + k, k.charAt(0).toUpperCase() + k.slice(1) + " (Pro)"] as [string, string, string])]),
                tog("style", "guide", "Setup guide", s.guide),
            ]),
            card("layout", "Layout", [
                dd("layout", "sort", "Order tiles by", s.sort, [["value", "Enum_sort_value", "Value"], ["name", "Enum_sort_name", "Name"], ["data", "Enum_sort_data", "Model order"]]),
                dd("layout", "percentOf", "Percent of", s.percentOf, [["auto", "Enum_pct_auto", "Automatic"], ["parent", "Enum_pct_parent", "Parent group"], ["total", "Enum_pct_total", "Grand total"]]),
                tog("layout", "groupSmall", "Group small items into Others", s.groupSmall),
                num("layout", "topN", "Top N per group (0 = all)", s.topN),
                txt("layout", "othersLabel", "Others label", s.othersLabel),
                col("layout", "othersColor", "Others color", s.othersColor),
            ]),
            card("tiles", "Tiles", [
                fill,
                num("tiles", "opacity", "Opacity %", s.opacity),
                col("tiles", "borderColor", "Tile border color", s.borderColor),
                num("tiles", "borderWidth", "Tile border width", s.borderWidth),
                col("tiles", "groupBorderColor", "Group border color", s.groupBorderColor),
                num("tiles", "groupBorderWidth", "Group border width", s.groupBorderWidth),
                num("tiles", "groupGap", "Space between groups", s.groupGap),
            ]),
            card("labels", "Tile labels", [
                tog("labels", "show", "Show", s.labels),
                tog("labels", "showValue", "Value", s.showValue),
                tog("labels", "showPercent", "Percent", s.showPercent),
                num("labels", "fontSize", "Largest text size", s.labelFont),
                col("labels", "color", "Text color (empty = automatic)", s.labelColor),
                num("labels", "decimals", "Decimals of the percent", s.labelDecimals),
                tog("labels", "bold", "Bold category", s.labelBold),
                tog("labels", "rail", "List what does not fit", s.rail),
            ]),
            card("headers", "Group headers", [
                tog("headers", "show", "Show", s.headers),
                tog("headers", "showTotal", "Total and percent", s.headerTotal),
                num("headers", "fontSize", "Text size", s.headerFont),
                col("headers", "color", "Text color", s.headerColor),
                col("headers", "background", "Header background", s.headerBg),
                tog("headers", "bold", "Bold", s.headerBold),
            ]),
            card("colorScale", "Color scale", [
                col("colorScale", "minColor", "Low color", s.minColor),
                col("colorScale", "midColor", "Middle color", s.midColor),
                col("colorScale", "maxColor", "High color", s.maxColor),
                dd("colorScale", "midpoint", "Middle point", s.midpoint, [["auto", "Enum_mid_auto", "Automatic (0 if values cross it)"], ["none", "Enum_mid_none", "None (middle to high color)"], ["value", "Enum_mid_value", "Custom value"]]),
                num("colorScale", "midValue", "Custom middle value", s.midValue),
                num("colorScale", "classes", "Classes (0 = continuous)", s.classes),
            ]),
            card("legend", "Legend", [
                tog("legend", "show", "Show", s.legend),
                dd("legend", "position", "Position", s.legendPos, [["bottom", "Enum_lpos_bottom", "Bottom"], ["top", "Enum_lpos_top", "Top"]]),
                tog("legend", "showTitle", "Title", s.legendTitle),
                txt("legend", "titleText", "Title text (empty = field name)", s.legendTitleText),
                num("legend", "fontSize", "Text size", s.legendFont),
                col("legend", "color", "Text color (empty = automatic)", s.legendColor),
            ]),
            card("comparison", "Comparison", [
                tog("comparison", "show", "Show the change", s.cmpShow),
                txt("comparison", "label", "Comparison name", s.cmpLabel),
                col("comparison", "positiveColor", "Increase color", s.posColor),
                col("comparison", "negativeColor", "Decrease color", s.negColor),
                tog("comparison", "colorByChange", "Color tiles by the change", s.colorByChange),
            ]),
            card("smallMultiples", "Small multiples", [
                num("smallMultiples", "columns", "Columns (0 = automatic)", s.smCols),
                dd("smallMultiples", "panelSize", "Panel size", s.smSize, [["same", "Enum_sm_same", "Same size"], ["proportional", "Enum_sm_prop", "Proportional to the total"]]),
                tog("smallMultiples", "showTotal", "Total in the title", s.smTotals),
                num("smallMultiples", "gap", "Space between panels", s.smGap),
                num("smallMultiples", "titleSize", "Title size", s.smTitleSize),
                col("smallMultiples", "titleColor", "Title color", s.smTitleColor),
            ]),
            card("accessibility", "Accessibility", [
                dd("accessibility", "highContrast", "High contrast", s.hcMode, [["auto", "Enum_hc_auto", "Automatic (Windows setting)"], ["on", "Enum_hc_on", "On"]]),
                col("accessibility", "focusColor", "Focus color", s.focusColor),
                num("accessibility", "focusWidth", "Focus width", s.focusWidth),
                tog("accessibility", "patterns", "Pattern on Others and n/a", s.patterns),
                tog("accessibility", "dataPatterns", "Patterns on data tiles", s.dataPatterns),
                num("accessibility", "minTextSize", "Minimum text size", s.minText),
                tog("accessibility", "reduceMotion", "Reduce motion", s.reduceMotion),
                tog("accessibility", "labelContrast", "Automatic label contrast", s.labelContrast),
            ]),
            card("background", "Background", [
                col("background", "color", "Color", s.background),
            ]),
        ] } as any;
    }
}
