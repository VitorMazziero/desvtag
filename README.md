<p align="center">
  <img src="docs/desvtag-logo.png" alt="DesvTAG" width="220" />
</p>

# DesvTAG

[Português](README.md) | [English](README.en.md)

**Planejamento experimental, estatística e otimização.**

DesvTAG é um aplicativo gratuito e de código aberto desenvolvido no grupo de pesquisa EnziTAG para planejar experimentos, analisar dados laboratoriais, comparar tratamentos e otimizar processos — diretamente no navegador ou como aplicativo Windows.

## Usar agora

- **Versão Web (navegador):** [https://vitormazziero.github.io/desvtag/](https://vitormazziero.github.io/desvtag/)
- **Aplicativo para Windows:** [Baixar instalador mais recente (.exe)](https://github.com/VitorMazziero/desvtag/releases/latest)

> **Aviso do Windows SmartScreen:** o instalador é distribuído sem certificado pago de assinatura de código. Na primeira execução, se o Windows exibir *"O Windows protegeu seu computador"*, clique em **Mais informações → Executar assim mesmo**. As atualizações seguintes são verificadas pela assinatura interna do aplicativo.

## Funcionalidades

- **Fluxo guiado de DOE e Superfície de Resposta (4 etapas):**
  1. **Variáveis e Respostas** com níveis `-1`, ponto central `0` automático e `+1`.
  2. **Planejamentos experimentais:** DCCR/CCRD, FCD, Fatorial Completo `2ᵏ`, Box–Behnken (3–5 fatores), Fatorial Fracionário (FFD), Plackett–Burman e Personalizado.
  3. **Tabela de experimentos** com alternância Real/Codificado, colagem direta do Excel e importação/exportação CSV e XLSX.
  4. **Resultados e Otimização:** tabela de regressão com seleção interativa de termos, equações codificada e real copiáveis, gráfico de Pareto, Experimental × Predito, ANOVA com falta de ajuste e erro puro, contornos 2D, superfície 3D e otimização por desejabilidade.
- **Comparação de tratamentos:** ANOVA de um fator + teste de Tukey com letras de agrupamento (`a, b, c`) nos gráficos e diagnósticos.
- **100% local e sem login:** biblioteca de experimentos no navegador, salvamento em `.desvtag` (com compatibilidade para abrir arquivos `.enzitag`) e exportação direta de gráficos (SVG/PNG), tabelas (CSV/XLSX) e relatório para impressão/PDF.
- **Interface bilíngue e acessível:** Português (PT-BR) e Inglês (EN), com temas `Soft Light` e `Modern Dark`.
- **Exemplos prontos:** 3 projetos incluídos no aplicativo (também disponíveis em [`examples/`](examples/README.md)).

## Executar a partir do código-fonte

Requer Rust (`rustup`), `wasm-bindgen-cli` e Node.js 26+:

```bash
cd app/web
npm ci
npm run build
npm run preview
```

Abra `http://localhost:4173`. Consulte o [histórico de versões](CHANGELOG.md) para detalhes das atualizações.

## Licença

Distribuído sob a [licença MIT](LICENSE).
