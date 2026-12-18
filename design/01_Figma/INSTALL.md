# Install and verify the Mallbyte development plugin

The importer runs locally in Figma Design. Use a copy of the archive and a new empty design file. A Figma desktop installation with permission to run development plugins is required. There is no signed store plugin or native .fig file in this package. The editor was unavailable during production. The bundled plugin passed static and simulated API checks, with native rendering still to validate.

## Import

1. Make Geist, Geist Mono, Instrument Serif including Italic, and Vazirmatn available in the desktop editor. The WOFF2 assets are web fonts. For desktop use, choose the corresponding installed or Figma-hosted font families. Missing families default to Inter and missing weights can fall back to Regular. Verify Persian glyphs and metrics in particular.
2. Extract all files. In the Figma desktop app create a blank **Design** file. In **Plugins → Development → Import plugin from manifest…** choose [manifest.json](manifest.json). Select the JSON manifest here. The larger JSON file belongs to the next step.
3. Run **Plugins → Development → Mallbyte • Ink & Ember**. Use **Local design file** to select [Mallbyte.design.json](Mallbyte.design.json). Leave **Use current page only** checked for Preview. Click **Create editable designs**. Wait for the completion message and record any fallback notes.
4. Preview creates five screens, samples of wireframes and flows, foundations, components and a short linked sequence. Find the frame named MB01. Expand its Header instance, locate an editable text layer and compare it with [the live capture](../11_Visual_Assets/screens/home.png). On the prototype path, start with J01 / 1 and click the ember action twice. Check the Persian mobile catalog, switch a variant in an instance and inspect the color variable modes.
5. Start a **fresh** file for the complete run. Uncheck the single-page option to create separate named pages if your plan permits. Choose **Complete set** or an individual scope. Wait while the importer builds the document. Save a local Figma copy from the editor if needed. Importing twice appends duplicates. A fresh document is the simplest recovery for an interrupted import.

| Scope | Screen frames | Additional material |
|---|---:|---|
| Preview | 5 | Two sample wireframes, two diagrams and two guided transitions |
| Library | 0 | Controls and one example per measured family with required nested components |
| Routes | 58 | Canonical pages, all 71 wires and 24 diagrams |
| Responsive | 130 | All alternative widths, palettes, locales and states |
| Journeys | 80 distinct | 22 guided paths, with screen copies for each step |
| Complete set | 188 | All design views, wires, diagrams, masters, 22 paths and 86 transitions |

Every scope includes foundations and controls. In full multi-page mode look for **01 Foundations**, **02 Components**, **03 Patterns**, the five route groups, **Responsive & states**, **Wireframes**, **Architecture & flows** and **Prototype paths**. The initial blank page remains. Single-page mode stacks groups on the current page. Use the layer search or frame IDs to navigate. For a smaller file use Routes or Journeys, each in its own document.

## Edit and compare

- The State property on multi-state families controls the variant. Nested Preferences instances combine language and appearance. Semantic paint variables and two explicit modes are included where supported. With one available mode, dark screenshots are represented in the model by literal dark colors. System has a Monitor variant and uses the captured dark resolution for its samples.
- The 17 measured pattern families include exact-size examples and instances. The 1019 masters preserve differences in content, viewport, palette and direction. Their five-character suffix is a lookup key in [figma-to-code.csv](../13_Documentation/figma-to-code.csv). Changes to a master affect its instances. Comprehensive text reflow, full-page Auto Layout and automatic resizing across breakpoints require manual design work. Use the provided width-specific frames. The control kit uses Auto Layout, while measured pages use positioned layers and selected stretch or trailing constraints.
- In Prototype paths, select the first numbered frame of a journey, then use Present. Only the added ember controls are wired. They are review annotations. Do not publish those copies as application screens.
- Color matching of measured elements is by value. Equivalent CSS roles can share a hex value, so review semantic bindings when changing a shared token. Some text is split per rendered line. Recheck mixed-direction strings, gradients, backgrounds, chart labels and clipping. HTML and source-size PNGs provide comparisons.
- Embedded SVGs and product images travel inside the data file. [Icons](../11_Visual_Assets/icons/) and [sample prints](../11_Visual_Assets/prints/) are also separate. There is no full-screen raster fallback inside the plugin.

## Troubleshooting and verification

The manifest has a development identifier. If the editor requires an ID assigned to your workspace, create a new development plugin for Figma Design with a custom UI. Use the ID Figma assigns in a copy of this manifest and keep the supplied code.js, ui.html, dynamic-page setting and no-network declaration together. [Figma plugin manifest reference](https://developers.figma.com/docs/plugins/manifest/).

If local plugin execution is unavailable, open a [grouped SVG](../05_High_Fidelity_Designs/vectors/home.svg) in a vector editor or place it on the canvas. Text import varies by tool. This route provides geometry without component relationships, variables or reactions. The HTML and prototype still function independently.

[code.ts](code.ts) is the source. [code.js](code.js) is bundled for ES2017, and [ui.html](ui.html) reads the selected JSON locally. No build is needed for use. For maintenance, type-check using @figma/plugin-typings 1.143.0 and compile with esbuild code.ts --bundle --target=es2017 --format=iife --outfile=code.js. [Validation](validation.json) records construction runs with an API test double. It cannot verify editor policies, typography, memory consumption, real variable binding or native prototype playback.

### Optional local construction check

With Node.js installed, run **node check-import.cjs** from 01_Figma. This dependency-free check exercises the supplied compiled script against a minimal API test double and compares all six results with validation.json. It reads local files and does not open the editor. Only run it with trusted code. The comparison targets this exact export and will flag changed layer counts after editing.
