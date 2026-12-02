# Repositório GitHub

**Estado:** vigente · **Atualizado em:** 2026-11-06

## Estado atual

- Produto: **DesvTAG** na v0.4. A versão publicada 0.3.0 usa **EnziTAG Optima**.
- Conta: **VitorMazziero**.
- Repositório: [VitorMazziero/enzitag-optima](https://github.com/VitorMazziero/enzitag-optima).
- Visibilidade: **público** desde 2026-11-01, por decisão do usuário (PD-15); antes disso foi privado por solicitação do usuário.
- Branch principal: `main`, vinculada a `origin/main`.
- Remoto: `https://github.com/VitorMazziero/enzitag-optima.git`.
- Licença: [MIT](../../LICENSE).

O repositório foi criado e recebeu os arquivos locais de documentação, planejamento, referências de temas e estrutura reservada ao aplicativo. Após a criação inicialmente pública, sua visibilidade foi alterada para privada a pedido do usuário e verificada no GitHub. Em 2026-11-01 o usuário decidiu tornar o repositório público (PD-15); antes da mudança foi feita a varredura de credenciais, chaves, e-mails e caminhos pessoais em todo o histórico (nada encontrado).

Pages e Releases disponibilizam a v0.3.0. A v0.4 está em `feat/v0.4` local, com diretório `DesvTAG`. A mudança para `VitorMazziero/desvtag` e para o caminho web `/desvtag/` depende da janela de publicação descrita no [roteiro](publicacao.md#troca-do-endereço-para-desvtag).

## Materiais preservados apenas localmente

O `.gitignore` mantém fora do repositório:

- `referencias/`: capturas da referência funcional e literatura de consulta.
- `plans/conversa_rust_doe_estatistica.md`: registro histórico da conversa anterior. A pasta `plans/` não existe mais no repositório; a regra do `.gitignore` foi mantida para este arquivo local.
- Credenciais locais, variáveis de ambiente, dependências instaladas e arquivos gerados.

Esses materiais não foram enviados ao remoto. A documentação necessária à continuidade do projeto está versionada.

## Próximas etapas

1. Executar as etapas do [plano da v0.1](../planos-execucao/plano-v0.1.md), começando pela [ET01 — fundação técnica](../planos-execucao/concluidos/et01-fundacao-tecnica.md).
2. Configurar verificações automatizadas conforme os módulos forem criados.
3. Manter documentação e evidências correspondentes ao conteúdo efetivamente implementado.
4. Publicar aplicativo web e pacotes Windows quando houver versão verificada e decisão de publicação; a hospedagem da versão web (PD-15) foi decidida: repositório público com GitHub Pages por disparo manual.

GitHub Pages e Releases continuam como destinos previstos. Domínio, versão web e instalador no Releases não foram publicados; os fluxos `release.yml` (rascunho) e `pages.yml` (manual) estão prontos.
