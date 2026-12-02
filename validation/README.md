# Validação numérica

Esta pasta contém os casos de referência (`validation/cases/`) e scripts auxiliares (`validation/tools/`) utilizados pelos testes automatizados do motor científico em Rust, WebAssembly e Windows.

As referências independentes (NIST StRD, SciPy, NumPy, `statsmodels` e `mpmath`) servem exclusivamente para verificação numérica e não integram o aplicativo distribuído.

```text
validation/
├── cases/    # Casos de referência usados nos testes automatizados
├── sources/  # Conjuntos de dados públicos de referência (NIST StRD)
└── tools/    # Scripts Python/Node de geração e conferência dos casos
```
