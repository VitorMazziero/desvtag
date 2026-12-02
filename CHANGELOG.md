# Histórico de mudanças

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [0.5.1] — 2026-12-02

- **Documentação e repositório simplificados:** README em português e inglês focado no uso do aplicativo, com links diretos para a versão web (GitHub Pages) e download do instalador Windows; documentação interna e exemplos antigos arquivados na branch `archive/v0.5.0-full`.
- **Publicação integrada:** deploy do GitHub Pages automatizado junto às novas tags de versão e limpeza do fluxo de release Windows.

## [0.5.0] — 2026-12-02

- **Fluxo simplificado:** cabeçalho enxuto, biblioteca local «Meus Experimentos» (IndexedDB + `.desvtag`/`.enzitag`), dois temas (`Soft Light` e `Modern Dark`), bilíngue (PT-BR e EN) e três exemplos iniciais integrados.
- **DOE / Superfície de Resposta em 4 etapas lineares:** (1) Variáveis e Respostas com níveis `-1`, `0` automático e `+1`; (2) Metodologia (`DCCR/CCRD`, `FCD`, Fatorial Completo `2ᵏ`, `Box–Behnken` para 3–5 fatores, Fatorial Fracionário `FFD`, `Plackett–Burman` e Personalizado); (3) Experimentos com alternância Real/Codificado, colagem direta do Excel e importação/exportação CSV/XLSX; (4) Resultados imediatos com seleção interativa de termos na tabela de regressão, equações codificada e real copiáveis, Pareto e Experimental × Predito lado a lado, ANOVA com Falta de Ajuste e Erro Puro, contornos 2D, superfície 3D e otimização por desejabilidade.
- **Comparação de Tratamentos (ANOVA de um fator + Tukey):** fluxo enxuto em 3 etapas com gráfico de médias e letras de Tukey (`a, b, c`), tabelas de resumo/ANOVA/pares e diagnósticos recolhíveis.
- **Exportação direta:** gráficos em SVG/PNG, tabelas em CSV/XLSX e impressão vetorial/PDF (`@media print`).

## [0.4.1] — 2026-11-09

- Exemplos organizados em janela própria com título e descrição; no Windows, projetos recentes movidos para o menu **Arquivo**.

## [0.4.0] — 2026-11-08

- Nova identidade **DesvTAG** e formato de arquivo `.desvtag` (com abertura compatível de arquivos `.enzitag`).
- Melhorias de desempenho e precisão numérica no motor científico e acabamento visual dos gráficos e relatórios.

## [0.3.0] — 2026-11-02

- Seleção de modelos para planejamentos de dois níveis, planilha de coleta com correspondência de ensaios, canais de atualização e melhorias de interface.

## [0.2.0] — 2026-11-02

- Novos procedimentos de comparação de tratamentos, seleção de modelos de superfície de resposta, exportação em PDF e melhorias de desempenho.

## [0.1.0] — 2026-11-01

- Primeira versão experimental (web via WebAssembly e aplicativo Windows via Tauri) com planejamentos fatoriais, superfície de resposta, desejabilidade e comparação de tratamentos.
