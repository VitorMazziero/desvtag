<p align="center">
  <img src="docs/desvtag-logo.png" alt="DesvTAG" width="220" />
</p>

# DesvTAG

[Português](README.md) | [English](README.en.md)

**Experimental design, statistics, and optimization.**

DesvTAG is a free, open-source application developed with the EnziTAG research group to design experiments, analyze lab data, compare treatments, and optimize processes — directly in your browser or as a native Windows app.

## Get started

- **Web App (browser):** [https://vitormazziero.github.io/desvtag/](https://vitormazziero.github.io/desvtag/)
- **Windows App:** [Download latest installer (.exe)](https://github.com/VitorMazziero/desvtag/releases/latest)

> **Windows SmartScreen note:** the installer is not signed with a commercial code-signing certificate. On first run, if Windows displays *"Windows protected your PC"*, click **More info → Run anyway**. Subsequent in-app updates are cryptographically verified by the built-in updater.

## Features

- **4-step DOE & Response Surface workflow:**
  1. **Variables & Responses** with `-1`, automatic center point `0`, and `+1` levels.
  2. **Experimental designs:** CCRD/DCCR, FCD, Full Factorial `2ᵏ`, Box–Behnken (3–5 factors), Fractional Factorial (FFD), Plackett–Burman, and Custom.
  3. **Experiment matrix** with Real/Coded view toggle, direct paste from Excel, and CSV/XLSX import & export.
  4. **Results & Optimization:** regression table with interactive term selection, copyable coded and real equations, Pareto and Experimental × Predicted charts, ANOVA with lack of fit and pure error, 2D contour plots, 3D response surfaces, and desirability optimization.
- **Treatment comparison:** One-Way ANOVA + Tukey HSD with compact letter displays (`a, b, c`) on charts and collapsible diagnostics.
- **100% local, no login required:** built-in experiment library, `.desvtag` project files (with legacy `.enzitag` support), and direct export to SVG/PNG charts, CSV/XLSX tables, and print/PDF reports.
- **Bilingual & themed:** English and Portuguese (PT-BR), with `Soft Light` and `Modern Dark` themes.
- **Starter examples:** 3 curated examples bundled in the app (also available in [`examples/`](examples/README.md)).

## Run from source

Requires Rust (`rustup`), `wasm-bindgen-cli`, and Node.js 26+:

```bash
cd app/web
npm ci
npm run build
npm run preview
```

Open `http://localhost:4173`. See [CHANGELOG.md](CHANGELOG.md) for version history.

## License

Released under the [MIT License](LICENSE).
