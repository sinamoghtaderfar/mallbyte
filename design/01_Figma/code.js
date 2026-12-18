(() => {
  // plugin.ts
  figma.showUI(__html__, { width: 410, height: 402, themeColors: true });
  var busy = false;
  figma.ui.onmessage = async (msg) => {
    if (msg.type === "close") {
      figma.closePlugin();
      return;
    }
    if (busy) return;
    busy = true;
    try {
      const result = await importFile(msg.data, msg.scope, !!msg.single);
      figma.ui.postMessage({ done: true, text: result });
    } catch (err) {
      figma.ui.postMessage({ error: true, text: String(err) + " • Undo this run before retrying in a fresh file." });
    } finally {
      busy = false;
    }
  };
  async function importFile(d, scope, single) {
    var _a, _b, _c;
    if (!d || d.version !== "MB-58adaeb-v1" || !Array.isArray(d.frames)) throw Error("Choose the included Mallbyte.design.json");
    const status = (text) => figma.ui.postMessage({ text });
    const notes = /* @__PURE__ */ new Set();
    const available = (await figma.listAvailableFontsAsync()).map((f) => f.fontName);
    const fonts = /* @__PURE__ */ new Map();
    const families = ["Geist", "Geist Mono", "Instrument Serif", "Vazirmatn", "Inter"];
    for (const family of families) for (const weight of ["Regular", "Medium", "SemiBold", "Bold", "Italic"]) {
      const pool = available.filter((f) => f.family === family);
      const font2 = pool.find((f) => f.style.toLowerCase().replace(/ /g, "") === weight.toLowerCase()) || pool.find((f) => f.style === "Regular") || pool[0] || { family: "Inter", style: "Regular" };
      if (!pool.length) notes.add(family + " → Inter");
      fonts.set(family + weight, font2);
    }
    const loaded = /* @__PURE__ */ new Set();
    for (const f of fonts.values()) {
      const key = f.family + f.style;
      if (!loaded.has(key)) {
        await figma.loadFontAsync(f);
        loaded.add(key);
      }
    }
    function font(a) {
      let style = a.italic ? "Italic" : a.bold >= 700 ? "Bold" : a.bold >= 600 ? "SemiBold" : a.bold >= 500 ? "Medium" : "Regular";
      return fonts.get((a.font || "Geist") + style) || fonts.get("InterRegular");
    }
    const rgb = (h) => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5, 7), 16) / 255 });
    const colors = d.tokens.colors, vars = {}, palette = [{}, {}];
    const col = figma.variables.createVariableCollection("Mallbyte • Ink & Ember");
    const light = col.defaultModeId;
    col.renameMode(light, "Light");
    let dark = "";
    try {
      dark = col.addMode("Dark");
    } catch (e) {
      notes.add("One-mode file. Dark samples use literal colors.");
    }
    function fill(h, night = false, token) {
      if (!h || !/^#[\da-f]{6}([\da-f]{2})?$/i.test(h)) return [];
      const p = { type: "SOLID", color: rgb(h), opacity: h.length === 9 ? parseInt(h.slice(7), 16) / 255 : 1 };
      const v = vars[token || palette[night ? 1 : 0][h]];
      return v && (!night || dark) ? [figma.variables.setBoundVariableForPaint(p, "color", v)] : [p];
    }
    status("Creating color variables and text styles…");
    for (const k of Object.keys(colors)) {
      const v = figma.variables.createVariable("Color/" + k, col, "COLOR");
      vars[k] = v;
      v.setValueForMode(light, rgb(colors[k][0]));
      if (dark) v.setValueForMode(dark, rgb(colors[k][1]));
      for (const idx of [0, 1]) {
        const h = colors[k][idx];
        if (!palette[idx][h]) palette[idx][h] = k;
        const style = figma.createPaintStyle();
        style.name = "Mallbyte/" + (idx ? "Dark" : "Light") + "/" + k;
        style.paints = [{ type: "SOLID", color: rgb(h) }];
      }
    }
    for (const group of Object.keys(d.tokens.dims)) for (const val of d.tokens.dims[group]) {
      const v = figma.variables.createVariable(group + "/" + val, col, "FLOAT");
      v.setValueForMode(light, val);
      if (dark) v.setValueForMode(dark, val);
    }
    for (const [name, family, size, height, weight] of d.tokens.fontStyles) {
      const s = figma.createTextStyle();
      s.name = "Mallbyte/" + name;
      s.fontName = font({ font: family, bold: weight });
      s.fontSize = size;
      s.lineHeight = { unit: "PIXELS", value: height };
    }
    const shadow = (y, r, a) => ({ type: "DROP_SHADOW", color: { r: 0.07, g: 0.07, b: 0.065, a }, offset: { x: 0, y }, radius: r, visible: true, blendMode: "NORMAL" });
    for (const [name, e] of [["Card", shadow(1, 3, 0.1)], ["Overlay", shadow(8, 24, 0.12)], ["Overlay dark", shadow(8, 24, 0.42)]]) {
      const s = figma.createEffectStyle();
      s.name = "Mallbyte/" + name;
      s.effects = [e];
    }
    const slots = /* @__PURE__ */ new Map();
    const first = figma.currentPage;
    const pages = [];
    let offset = 0;
    async function section(name) {
      let page = first;
      if (!single) {
        page = figma.createPage();
        page.name = "MB / " + name;
        await figma.setCurrentPageAsync(page);
        pages.push(page);
      } else {
        offset = Math.max(offset, ...first.children.map((n) => n.y + n.height + 320), 0);
      }
      slots.set(name, { page, x: 0, y: single ? offset : 0, row: 0, count: 0 });
      status("Building " + name + "…");
      return page;
    }
    function position(n, name, max = 6700) {
      const s = slots.get(name);
      if (s.x && s.x + n.width > max) {
        s.y += s.row + 200;
        s.row = 0;
        s.x = 0;
      }
      if (n.parent !== s.page) s.page.appendChild(n);
      n.x = s.x;
      n.y = s.y;
      s.x += n.width + 140;
      s.row = Math.max(s.row, n.height);
      s.count++;
    }
    function label(parent, a, night = false) {
      const n = figma.createText();
      parent.appendChild(n);
      n.fontName = font(a);
      n.fontSize = Math.max(1, a.size || 14);
      n.characters = String(a.t || "");
      n.name = n.characters.slice(0, 60) || "Label";
      n.fills = fill(a.c || "#1c1b19", night);
      if (a.tracking) n.letterSpacing = { unit: "PIXELS", value: a.tracking };
      if (a.w) {
        n.textAutoResize = "NONE";
        n.resize(Math.max(1, a.w + 1), Math.max(1, a.h));
        n.textAlignVertical = "CENTER";
        n.textAlignHorizontal = a.rtl ? "RIGHT" : "LEFT";
        n.lineHeight = { unit: "PIXELS", value: Math.max(1, a.h) };
      }
      n.x = a.x || 0;
      n.y = a.y || 0;
      return n;
    }
    function box(parent, w, h, c, r = 0, night = false) {
      const n = figma.createRectangle();
      parent.appendChild(n);
      n.resize(Math.max(0.1, w), Math.max(0.1, h));
      n.cornerRadius = Math.max(0, r);
      n.fills = fill(c, night);
      return n;
    }
    function auto(n, dir, gap = 8, pad = 12) {
      n.layoutMode = dir;
      n.primaryAxisSizingMode = "AUTO";
      n.counterAxisSizingMode = "AUTO";
      n.itemSpacing = gap;
      n.paddingLeft = n.paddingRight = n.paddingTop = n.paddingBottom = pad;
      n.counterAxisAlignItems = "CENTER";
      n.primaryAxisAlignItems = "CENTER";
    }
    function setMode(n, night) {
      if (dark) n.setExplicitVariableModeForCollection(col, night ? dark : light);
    }
    const masters = {}, imageCache = {};
    const home = await section("01 Foundations");
    const intro = figma.createFrame();
    intro.name = "Ink & Ember / Reference";
    intro.fills = fill("#f7f5f0");
    auto(intro, "VERTICAL", 24, 42);
    intro.counterAxisAlignItems = "MIN";
    label(intro, { t: "mallbyte    /    Ink & Ember", size: 48, font: "Instrument Serif" });
    label(intro, { t: "58 routes   •   4 locales   •   5 viewport widths   •   demonstration data", size: 16 });
    for (const name of Object.keys(colors)) {
      const row = figma.createFrame();
      intro.appendChild(row);
      auto(row, "HORIZONTAL", 14, 3);
      row.fills = [];
      row.name = name;
      for (const i of [0, 1]) {
        const sw = figma.createFrame();
        row.appendChild(sw);
        sw.resize(95, 30);
        sw.cornerRadius = 6;
        sw.fills = fill(colors[name][i], !!i);
        setMode(sw, !!i);
        sw.name = i ? "Dark" : "Light";
      }
      label(row, { t: name + "    " + colors[name].join("   "), size: 14 });
    }
    position(intro, "01 Foundations");
    const types = figma.createFrame();
    types.name = "Type specimens";
    types.fills = fill("#ffffff");
    auto(types, "VERTICAL", 25, 40);
    types.counterAxisAlignItems = "MIN";
    for (const [name, family, size, h, weight] of d.tokens.fontStyles) label(types, { t: family === "Vazirmatn" ? "محصولات فروشگاه" : name + "  /  " + size + " · " + h, size, bold: weight, font: family });
    position(types, "01 Foundations");
    const kit = await section("02 Components");
    const sets = {};
    for (const a of d.prim) {
      const n = figma.createComponent();
      n.name = "State=" + a.state;
      n.fills = fill((_a = colors[a.bg]) == null ? void 0 : _a[0], false, a.bg);
      n.cornerRadius = a.radius;
      auto(n, "HORIZONTAL", 8, a.h <= 30 ? 8 : 14);
      n.paddingTop = n.paddingBottom = 0;
      if (a.border) {
        n.strokes = fill(colors[a.border][0]);
        n.strokeWeight = a.border === "focus" ? 2 : 1;
      }
      if (a.state.includes("Disabled")) n.opacity = 0.45;
      if (a.state.includes("Active")) n.paddingTop = 2;
      if (["Checkbox", "Radio", "Switch"].includes(a.kind)) {
        const active = a.state === "Selected", toggle = a.kind === "Switch";
        const holder = figma.createFrame();
        n.appendChild(holder);
        holder.resize(toggle ? 34 : 16, toggle ? 20 : 16);
        holder.cornerRadius = a.kind === "Checkbox" ? 4 : 12;
        holder.fills = fill(active ? "#121211" : "#ffffff");
        holder.strokes = fill("#837e75");
        holder.name = a.kind;
        if (toggle || active) {
          let dot = box(holder, toggle ? 14 : 8, toggle ? 14 : 8, active ? "#ffffff" : "#6b675f", a.kind === "Checkbox" ? 1 : 9);
          dot.x = toggle ? active ? 17 : 3 : 4;
          dot.y = toggle ? 3 : 4;
        }
      }
      if (a.icon && d.smallIcons[a.icon]) {
        const icon = figma.createNodeFromSvg(d.smallIcons[a.icon]);
        n.appendChild(icon);
        icon.name = a.icon;
        icon.resize(17, 17);
        for (const v of icon.findAll((e) => e.type === "VECTOR")) if (v.type === "VECTOR" && v.strokes.length) v.strokes = fill(colors[a.fg][0], false, a.fg);
      }
      if (a.label) label(n, { t: a.label, c: colors[a.fg][0], size: a.family === "KPI" ? 22 : a.h <= 30 ? 12 : 14, bold: 500 }).fills = fill(colors[a.fg][0], false, a.fg);
      n.counterAxisSizingMode = "FIXED";
      n.resize(a.w || Math.max(n.width, 44), a.h);
      if (a.w) {
        n.primaryAxisSizingMode = "FIXED";
        n.primaryAxisAlignItems = a.w === 44 ? "CENTER" : "MIN";
      }
      ;
      ((_c = sets[_b = a.family]) != null ? _c : sets[_b] = []).push(n);
    }
    for (const k of Object.keys(sets)) {
      const nodes = sets[k];
      nodes.forEach((v, i) => {
        v.x = i % 4 * 320;
        v.y = Math.floor(i / 4) * 112;
      });
      if (nodes.length > 1) {
        const set = figma.combineAsVariants(nodes, kit);
        set.name = "Mallbyte / " + k;
        set.layoutMode = "VERTICAL";
        set.itemSpacing = 14;
        set.paddingTop = set.paddingBottom = set.paddingLeft = set.paddingRight = 24;
        set.primaryAxisSizingMode = "AUTO";
        set.counterAxisSizingMode = "AUTO";
        position(set, "02 Components");
      } else {
        nodes[0].name = "Mallbyte / " + k;
        position(nodes[0], "02 Components");
      }
    }
    for (const isDark of [false, true]) for (const rtl of [false, true]) {
      const n = figma.createComponent();
      n.name = "Preferences / " + (isDark ? "Dark" : "Light") + " / " + (rtl ? "RTL" : "LTR");
      auto(n, "HORIZONTAL", 4, 4);
      n.cornerRadius = 60;
      n.fills = fill(isDark ? "#1d1b19" : "#ffffff", isDark);
      setMode(n, isDark);
      const left = sets.Language[rtl ? 1 : 0], right = sets.Appearance[isDark ? 1 : 2];
      for (const c of rtl ? [right, left] : [left, right]) n.appendChild(c.createInstance());
      position(n, "02 Components");
    }
    let selected = d.frames;
    const journeyKeys = /* @__PURE__ */ new Set();
    for (const f of d.flows) for (const key of f.keys) journeyKeys.add(key);
    if (scope === "preview") selected = selected.filter((f) => ["home", "products", "products-detail", "products--fa-375", "admin-analytics"].includes(f.key));
    if (scope === "routes") selected = selected.filter((f) => !f.key.includes("--"));
    if (scope === "responsive") selected = selected.filter((f) => f.key.includes("--"));
    if (scope === "journeys") selected = selected.filter((f) => journeyKeys.has(f.key));
    if (scope === "library") selected = [];
    const atoms = /* @__PURE__ */ new Set();
    function collect(list) {
      for (const a of list) if (a.ref && !atoms.has(a.ref)) {
        collect(d.lib[a.ref].children);
        atoms.add(a.ref);
      }
    }
    for (const f of selected) collect(f.children);
    if (scope === "library") {
      const families2 = /* @__PURE__ */ new Set();
      for (const k of Object.keys(d.lib)) {
        const family = d.lib[k].family;
        if (!families2.has(family)) {
          collect([{ ref: k }]);
          families2.add(family);
        }
      }
    }
    function paint(parent, arr, night = false) {
      for (const a of arr) {
        if (a.k === "text") {
          label(parent, a, night);
          continue;
        }
        let n;
        if (a.k === "ref") {
          n = masters[a.ref].createInstance();
          parent.appendChild(n);
        } else if (a.k === "svg") {
          try {
            n = figma.createNodeFromSvg(d.vectors[a.svgId]);
            parent.appendChild(n);
            n.resize(Math.max(0.1, a.w), Math.max(0.1, a.h));
            n.name = a.icon;
          } catch (e) {
            notes.add("SVG needs review " + a.svgId);
            continue;
          }
        } else {
          n = box(parent, a.w, a.h, a.c, a.rad || 0, night);
          n.name = a.name || "Surface";
          if (a.stroke) {
            n.strokes = fill(a.stroke, night);
            n.strokeWeight = a.sw || 1;
            n.strokeAlign = "INSIDE";
          }
          if (a.shadow) n.effects = [shadow(2, 5, 0.09)];
          if (a.alpha != null) n.opacity = a.alpha;
          if (a.image && d.imgs[a.image]) {
            if (!imageCache[a.image]) imageCache[a.image] = figma.createImage(figma.base64Decode(d.imgs[a.image])).hash;
            n.fills = [{ type: "IMAGE", imageHash: imageCache[a.image], scaleMode: a.fit === "contain" ? "FIT" : "FILL" }];
            n.name = a.image;
          }
        }
        n.x = a.x;
        n.y = a.y;
        if (n.width >= parent.width - 2) n.constraints = { horizontal: "STRETCH", vertical: "MIN" };
        else if (a.x > parent.width * 0.72) n.constraints = { horizontal: "MAX", vertical: "MIN" };
      }
    }
    if (atoms.size) {
      await section("03 Patterns");
      let count = 0;
      for (const key of atoms) {
        const a = d.lib[key], c = figma.createComponent();
        c.name = a.family + " / " + a.variant;
        c.description = "Measured from " + a.source;
        c.resize(a.w, a.h);
        c.fills = [];
        c.clipsContent = true;
        setMode(c, a.dark);
        paint(c, a.children, a.dark);
        masters[key] = c;
        position(c, "03 Patterns", 12500);
        if (++count % 40 === 0) {
          status("Patterns " + count + " / " + atoms.size);
          await new Promise((r) => setTimeout(r, 1));
        }
      }
    }
    function makeFrame(f) {
      const n = figma.createFrame();
      n.name = f.id + "   " + f.title + "   /   " + f.key;
      n.resize(f.w, f.h);
      n.fills = fill(f.bg, !!f.dark);
      n.clipsContent = true;
      setMode(n, !!f.dark);
      n.layoutGrids = [{ pattern: "COLUMNS", alignment: "STRETCH", gutterSize: f.w < 640 ? 12 : 24, count: f.w < 640 ? 4 : f.w < 1024 ? 8 : 12, offset: f.w < 640 ? 16 : f.w < 1024 ? 24 : Math.max(32, (f.w - 1344) / 2), visible: false, color: { r: 0.82, g: 0.24, b: 0.04, a: 0.07 } }];
      paint(n, f.children, !!f.dark);
      return n;
    }
    const loc = {};
    const groups = Array.from(new Set(selected.map((f) => scope === "journeys" ? "Interactive" : f.key.includes("--") ? "Responsive & states" : f.group)));
    for (const g of groups) {
      await section(g);
      for (const f of selected.filter((f2) => (scope === "journeys" ? "Interactive" : f2.key.includes("--") ? "Responsive & states" : f2.group) === g)) {
        const n = makeFrame(f);
        loc[f.key] = n;
        position(n, g, 1e4);
        if (Object.keys(loc).length % 10 === 0) await new Promise((r) => setTimeout(r, 1));
      }
    }
    if (scope === "full" || scope === "routes" || scope === "preview") {
      for (const [name, arr] of [["Wireframes", d.wires], ["Architecture & flows", d.diagrams]]) {
        await section(name);
        for (const f of scope === "preview" ? arr.slice(0, 2) : arr) position(makeFrame(f), name, 9e3);
      }
    }
    let links = 0;
    if (scope === "journeys" || scope === "full" || scope === "preview") {
      const group = "Prototype paths";
      await section(group);
      for (const flow of d.flows) {
        if (scope === "preview" && flow.id !== "J01") continue;
        const keys = flow.keys.filter((k) => loc[k]);
        let last;
        const slot = slots.get(group);
        slot.x = 0;
        slot.y += slot.row + 150;
        slot.row = 0;
        for (const [i, k] of keys.entries()) {
          const n = loc[k].clone();
          n.name = flow.id + " / " + (i + 1) + " / " + k;
          position(n, group, 28e3);
          if (last) {
            const bar = figma.createFrame();
            last.appendChild(bar);
            bar.name = "Next • " + k;
            auto(bar, "HORIZONTAL", 6, 12);
            bar.cornerRadius = 8;
            bar.fills = [{ type: "SOLID", color: rgb("#a8340d") }];
            label(bar, { t: flow.steps[i - 1] + "  →", size: 13, c: "#ffffff", bold: 600 }).fills = [{ type: "SOLID", color: rgb("#ffffff") }];
            bar.x = last.width - bar.width - 16;
            bar.y = last.width < 640 ? 147 : 128;
            await bar.setReactionsAsync([{ trigger: { type: "ON_CLICK" }, actions: [{ type: "NODE", destinationId: n.id, navigation: "NAVIGATE", transition: { type: "DISSOLVE", duration: 0.18, easing: { type: "EASE_OUT" } } }] }]);
            links++;
          }
          last = n;
        }
      }
    }
    await figma.setCurrentPageAsync(home);
    figma.viewport.scrollAndZoomIntoView([intro, types]);
    return "Created " + selected.length + " screens, " + atoms.size + " measured patterns, " + d.prim.length + " controls and " + links + " prototype links. " + Array.from(notes).join(" • ");
  }
})();
