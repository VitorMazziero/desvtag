# DesvTAG

[Português](README.md) | [English](README.en.md)

**Experimental design, statistics and optimization.**

DesvTAG continues EnziTAG Optima, developed with the EnziTAG research group. It guides researchers and students through experimental design, data analysis, treatment comparisons and process optimization.

**Development version (v0.5).** v0.5 focuses on a streamlined 4-step DOE / Response Surface workflow and One-Way ANOVA + Tukey treatment comparison, saving `.desvtag` projects while opening legacy `.enzitag` files. See [method coverage](docs/produto/matriz-cobertura.md) and [version history](CHANGELOG.md).

## Run locally (browser)

Requires Rust (via `rustup`), `wasm-bindgen-cli` and Node 26 ([environment guide](docs/guias/ambiente-desenvolvimento.md)). In `app/web`:

```bash
npm ci
```

```bash
npm run build
```

```bash
npm run preview
```

Open `http://localhost:4173`. Reproducible examples are in [`examples/`](examples/) (open them with the *Open…* button).

## Project direction

- An intuitive interface for beginners, with user-defined factors and responses.
- Portuguese and English from the start, on Windows and in the browser.
- Two themes (`Soft Light` with the EnziTAG palette and `Modern Dark`).
- Factorial and response surface designs (CCRD, FCD, Full Factorial `2ᵏ`, Box–Behnken, Fractional Factorial, Plackett–Burman, and Custom).
- Experimental design and analysis of collected data, with direct spreadsheet paste and CSV/XLSX import.
- Treatment comparisons (One-Way ANOVA + Tukey with compact letter displays in charts).
- 3D response surfaces, 2D contour plots, Pareto charts, Experimental × Predicted plots, and ANOVA with lack of fit and pure error.
- Single-response and multiple-response desirability optimization.
- Short explanations alongside results.
- 100% local usage with an in-browser experiment library and `.desvtag` project files without signing in.

These items describe the intended product. Methods will be implemented and validated progressively.

## Accepted architecture

| Component | Technology and responsibility |
|---|---|
| Scientific engine | Rust: models, designs, tests and optimization |
| Shared interface | TypeScript/React: tables, controls and charts |
| Windows | Tauri with the Rust engine compiled for the operating system |
| Browser | Web interface with the same engine compiled to WebAssembly |
| Validation references | Python and specialized software, outside the distributed calculation engine |

The application will use clearly separated modules with defined files, responsibilities and interfaces for maintainability. Scientific procedures will include documented formulas and independent validation.

## Repository layout

| Directory | Purpose |
|---|---|
| [app](app/README.md) | Reserved areas for the Rust engine, WebAssembly integration, web interface and Windows application |
| [docs](docs/README.md) | All documentation: product (`produto`), architecture (`arquitetura`), execution plans (`planos-execucao`), technical decisions (`decisoes-tecnicas`), conventions (`convencoes`), templates (`modelos`), modules, methods and themes |
| [examples](examples/README.md) | Reproducible examples (four `.enzitag` projects) |
| [validation](validation/README.md) | Reference cases and validation evidence |

The full tree, including what exists today and which stage creates each part, is in the [repository structure](docs/arquitetura/estrutura-repositorio.md) document. Development, verification and build commands are in the [development environment guide](docs/guias/ambiente-desenvolvimento.md) (Portuguese). Planning and development documents are currently written in Portuguese; the product itself is required to support both languages from the start.

## Documentation

- [Documentation index](docs/README.md).
- [Execution plans and active stage](docs/planos-execucao/README.md).
- [First version (v0.1) plan](docs/planos-execucao/plano-v0.1.md): scope, ten stages (ET01–ET10), milestones and release criteria.
- [Product roadmap (F00–F14)](docs/planos-execucao/roteiro-produto.md).
- [Approved decisions](docs/produto/decisoes-aprovadas.md).
- [Approved functional catalogue](docs/produto/catalogo-funcional.md) and [coverage matrix](docs/produto/matriz-cobertura.md).
- [Product definition and requirements](docs/produto/concepcao.md).
- [Pending decisions](docs/produto/decisoes-pendentes.md).
- [Architecture and module organization](docs/arquitetura/visao-geral.md).
- [Module and file map](docs/arquitetura/mapa-modulos.md).
- [Repository structure](docs/arquitetura/estrutura-repositorio.md).
- [Naming, documentation and workflow conventions](docs/convencoes/README.md).
- [Visual themes and original prompts](docs/temas/README.md).
- [Contributing](CONTRIBUTING.md).
- [GitHub repository](docs/distribuicao/repositorio-github.md).

## Intended distribution

The [VitorMazziero/enzitag-optima](https://github.com/VitorMazziero/enzitag-optima) repository has been **public** since 2026-11-01 (user decision PD-15), under the MIT licence. GitHub Pages and Releases are the planned distribution targets; the publishing workflows exist, but **no web application or installer has been published yet** ([procedure](docs/distribuicao/publicacao.md)).

## License

Original code and documentation are available under the [MIT License](LICENSE). Third-party materials retain their respective licenses; local reference materials are excluded from the public repository.
