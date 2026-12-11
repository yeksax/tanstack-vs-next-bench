# TanStack Start vs Next.js

Meça quantas requisições por segundo cada framework atende e compare latência, CPU e memória nas mesmas quatro rotas, com e sem cache.

## Instalação e primeira execução

Use **Windows, macOS ou Linux** com **Git**, **Node.js 22.12 ou superior** e **pnpm 10**.

Comece com um teste rápido do dashboard personalizado nas versões otimizadas do TanStack Start e do Next.js.

```bash
git clone https://github.com/yeksax/tanstack-vs-next-bench.git
cd tanstack-vs-next-bench
pnpm install
pnpm bench -t "to,no" -r dashboard -c 10 -d 5 -n 1
```

No **Windows**, use o PowerShell ou o Prompt de Comando. Se o PowerShell bloquear `pnpm.ps1`, use `pnpm.cmd install` e `pnpm.cmd bench` com as mesmas opções. A coleta de CPU e memória usa o Windows PowerShell e o acesso local a `Win32_Process` via CIM. Você pode rodar tudo sem WSL.

Na primeira execução, o CLI instala e compila os dois apps. Depois, testa um servidor por vez com 10 conexões simultâneas, 5 segundos de aquecimento e 5 segundos de medição.

Ao final, o terminal mostra um resumo e o caminho dos arquivos em `results/<data-e-hora>/`. **Abra o `report.html` no navegador** para ver o resumo por rota.

- Para escolher as versões pelo menu, rode `pnpm bench`.
- Para testar as quatro versões em todas as rotas, rode `pnpm bench -t all`. Reserve cerca de **15 minutos**.

[Versões e rotas](#versões-e-rotas) · [Como ler o relatório](#como-ler-o-relatório) · [Resultados de exemplo](#resultados-de-exemplo) · [Opções do CLI](#referência-do-cli) · [Metodologia](#metodologia)

## Versões e rotas

Cada versão é um **alvo**. Passe pelo menos dois apelidos ou nomes completos em `-t`, separados por vírgula.

| Framework | Sem cache (baseline) | Com otimizações |
|---|---|---|
| TanStack Start | `tb` (`tanstack-baseline`) | `to` (`tanstack-optimized`) |
| Next.js | `nb` (`next-baseline`) | `no` (`next-optimized`) |

Use `-r` para escolher as rotas. Se omitir essa opção, o CLI testa todas.

| Rota | O que o servidor entrega |
|---|---|
| `home` | Página inicial simples, gerada a cada requisição ou pré-renderizada |
| `products` | Catálogo com 200 produtos, igual para todos os visitantes |
| `dashboard` | Catálogo com o nome do visitante e a quantidade de itens no carrinho, obtidos dos cookies |
| `api` | Os mesmos 200 produtos em JSON, sem renderização de HTML |

### Qual comparação você quer fazer?

| Objetivo | Comando |
|---|---|
| Comparar os frameworks sem cache | `pnpm bench -t "tb,nb"` |
| Comparar as versões otimizadas | `pnpm bench -t "to,no"` |
| Medir o efeito das otimizações do Next.js no catálogo e no dashboard | `pnpm bench -t "nb,no" -r "products,dashboard"` |
| Comparar as versões do TanStack na API | `pnpm bench -t "tb,to" -r api` |
| Remover a espera simulada do banco nos quatro apps | `pnpm bench -t all --db-latency 0 --build` |

## Como ler o relatório

Comece pela rota mais parecida com a do seu app. Confira os **erros** e leia **req/s** e **p99** juntos. Mesmo quando o servidor atende muitas requisições por segundo, alguns visitantes podem esperar vários segundos pela resposta.

| Métrica | O que ela mostra |
|---|---|
| **req/s** | Quantas requisições o servidor atende por segundo, em média. |
| **p50 e p99** | Se uma rodada teve p50 de 60 ms e p99 de 100 ms, metade das respostas bem-sucedidas chegou em até 60 ms e 99% chegaram em até 100 ms. |
| **CPU-ms/req** | Quantos milissegundos de CPU o servidor e seus processos filhos gastam por resposta bem-sucedida. |
| **RSS** | Quanta memória física o servidor usa em repouso e sob carga. |
| **TTFB e tempo total** | Quanto tempo leva para chegar o primeiro byte e para receber a resposta inteira, com uma requisição por vez. |

O HTML e o PNG mostram req/s, p50, p99, CPU por resposta e pico de memória. O [resumo em Markdown](results/example/summary.md) também inclui p90, tempo de inicialização, tamanho do deploy e, quando medido, o tempo até o primeiro e o último byte.

<details>
<summary>Arquivos gerados e como exportar o PNG</summary>

| Arquivo de saída | Uso |
|---|---|
| [`report.html`](results/example/report.html) | Comparar as versões em uma folha estática, com as barras de req/s em azul para TanStack e verde para Next.js |
| [`summary.md`](results/example/summary.md) | Compartilhar as tabelas por rota em um pull request |
| [`report.png`](results/example/report.png) | Compartilhar a mesma folha em imagem |
| [`results.json`](results/example/results.json) | Conferir os dados de cada rodada, as versões e a configuração da máquina |
| `logs/<alvo>.log` | Investigar falhas de cada servidor |

Só a exportação em PNG exige Chrome, Chromium, Edge ou Brave. No Windows, o CLI procura também o Edge instalado com o sistema. Se o CLI não encontrar o navegador, defina `CHROME_PATH` com o caminho do executável. Para pular essa etapa, use `--no-png`.

</details>

## Resultados de exemplo

Para repetir esta comparação, rode `pnpm bench -t all` com as configurações padrão.

- **Apple M4** com 10 núcleos e 24 GB de memória, macOS 27.0 e Node.js 25.6.1.
- **TanStack Start 1.170.1** e **Next.js 16.5.1** com React 19.3.1.
- **100 conexões** em duas rodadas, com 5 segundos de aquecimento e 20 segundos de medição por rota. Cada consulta ao banco simula 10 ms de espera.

### Requisições por segundo

| Rota | TanStack sem cache | TanStack otimizado | Next.js sem cache | Next.js otimizado |
|---|---:|---:|---:|---:|
| Página inicial | 11.096 | **34.201** | 2.764 | 11.234 |
| Catálogo | 1.590 | **24.737** | 326 | 3.619 |
| Dashboard | **1.587** | 1.443 | 330 | 94 |
| API JSON | 7.234 | **13.125** | 6.953 | 8.909 |

No catálogo, as otimizações levaram o TanStack de 1.590 para 24.737 req/s e o Next.js de 326 para 3.619 req/s. No dashboard personalizado, os dois atenderam mais requisições por segundo sem cache.

### Latência e CPU no dashboard

| Dashboard sob carga | p50 | p99 | CPU por resposta | Timeouts |
|---|---:|---:|---:|---:|
| TanStack sem cache | 60 ms | 100 ms | 0,690 ms | 0 |
| TanStack otimizado | 66 ms | 116 ms | 0,786 ms | 0 |
| Next.js sem cache | 294 ms | 462 ms | 4,513 ms | 0 |
| Next.js otimizado | 813 ms | 6.971 ms | 18,121 ms | 36 |

> Os [dados brutos](results/example/results.json) registram **36 timeouts** no Next.js otimizado (7 na primeira rodada e 29 na segunda). O total de erros inclui cada timeout uma única vez.

Sem concorrência, as duas versões otimizadas entregaram o primeiro byte em cerca de **1 ms**. A resposta completa levou **1,11 ms no TanStack** e **10,59 ms no Next.js**.

[Resumo completo](results/example/summary.md) · [Dados por rodada](results/example/results.json) · [Imagem em tamanho original](results/example/report.png)

<details>
<summary>Ver o relatório completo em imagem</summary>

![Gráficos de vazão, latência, CPU e memória das quatro versões no Apple M4](results/example/report.png)

</details>

## Referência do CLI

`pnpm bench` executa `node cli/bench.mjs`. Rode os comandos na raiz do repositório.

| Comando | Ação |
|---|---|
| `pnpm bench` | Abre o menu no terminal. Sem terminal interativo, seleciona todos os alvos. |
| `pnpm bench -t all` | Executa o teste completo com as configurações padrão. |
| `pnpm bench list` | Lista os alvos, os apelidos, as rotas e os apps já compilados. |
| `pnpm bench build -t all` | Recompila os quatro apps sem iniciar o teste de carga. |
| `pnpm bench report <pasta>` | Recria os relatórios na mesma pasta a partir do `results.json`, sem repetir o teste. |
| `pnpm bench --help` | Mostra a ajuda no terminal. |

<details>
<summary>Todas as opções e seus valores padrão</summary>

| Opção | O que controla | Padrão |
|---|---|---|
| `-t`, `--targets` | Alvos por apelido, nome, número ou `all` | Menu no terminal |
| `-r`, `--routes` | Rotas separadas por vírgula | Todas |
| `-c`, `--connections` | Conexões simultâneas | 100 |
| `-d`, `--duration` | Segundos de medição por rota e alvo em cada rodada | 20 |
| `-w`, `--warmup` | Segundos de aquecimento antes de medir cada rota | 5 |
| `-n`, `--rounds` | Rodadas de cada comparação | 2 |
| `--timeout` | Limite de espera por requisição, em segundos | 10 |
| `--db-latency` | Espera por consulta ao banco simulado, em milissegundos | 10 |
| `--serial` | Requisições sequenciais por rota para medir a latência sem carga. Use `0` para desativar | 60 |
| `--build` | Força a recompilação dos alvos selecionados | Reutiliza compilações existentes |
| `-o`, `--out` | Pasta de saída | `results/<data-e-hora>/` |
| `--lang` | Idioma dos relatórios (`pt` ou `en`) | `pt` |
| `--no-png` | Desativa a exportação da imagem | Gera se houver navegador compatível |

</details>

Use `--build` após alterar um app ou os dados compartilhados. Por padrão, o CLI reutiliza os apps já compilados.

### Gerar outro relatório sem repetir o teste

O primeiro comando salva uma rodada em `results/catalogo/`. O segundo substitui os relatórios pelos equivalentes em inglês e preserva o JSON.

```bash
pnpm bench -t "to,no" -r products -n 1 -o results/catalogo
pnpm bench report results/catalogo --lang en
```

### Executar no Windows pelo GitHub

Em [Benchmark no Windows](https://github.com/yeksax/tanstack-vs-next-bench/actions/workflows/benchmark-windows.yml), use **Run workflow** para executar as quatro versões em todas as rotas no Windows. A execução é manual. O GitHub guarda os relatórios e o JSON por três dias. A máquina é compartilhada, então use esses resultados para verificar o funcionamento do CLI e compare o desempenho localmente.

## Metodologia

Os quatro apps usam o mesmo [módulo de dados](shared/data.ts), com 5.000 produtos divididos em páginas de 200 itens. O gerador de carga envia os cookies `user=ana; cart=4` em todas as requisições.

1. O CLI inicia um servidor Node.js em modo de produção, sem compressão. Mede o tempo até a primeira resposta HTTP 200 e, 1,5 s depois, a memória em repouso.
2. Na primeira rodada, mede a latência sem concorrência. Descarta 20 requisições de aquecimento e calcula a mediana dos tempos das 60 seguintes, por padrão.
3. O autocannon aquece cada rota antes de medir a carga. O CLI mede o tempo de CPU do servidor e dos processos filhos e coleta o uso de memória a cada 250 ms.
4. As rotas rodam em sequência no mesmo processo. A cada rodada, o CLI muda a ordem dos alvos e inicia cada servidor de novo.

O relatório mostra a média entre rodadas para req/s, percentis, CPU e picos de memória. Por exemplo, o p99 final é a média dos p99 de cada rodada. A latência máxima é o maior valor observado. O CLI soma os erros de conexão, os timeouts e as respostas fora da faixa HTTP 2xx. O JSON também inclui o p75 e a memória média por rodada.

<details>
<summary>Como cada framework implementa as quatro rotas</summary>

| Rota | Sem cache | Com otimizações |
|---|---|---|
| Página inicial | `/` | `/` |
| Catálogo | `/products?page=3` | `/products/3` |
| Dashboard | `/dashboard/3` | `/dashboard/3` |
| API JSON | `/api/products?page=3` | `/api/products/3` |

As versões sem cache geram a resposta a cada requisição. O Next.js usa `dynamic = "force-dynamic"` e o TanStack Start usa os loaders das rotas.

No **TanStack Start otimizado**, o [Nitro](apps/tanstack-optimized/vite.config.ts) pré-renderiza a página inicial e o catálogo e guarda as respostas da API por uma hora com revalidação em segundo plano. O [dashboard](apps/tanstack-optimized/src/server/fns.ts) lê os cookies a cada requisição e reutiliza os [produtos em cache](apps/tanstack-optimized/src/server/products.ts). Neste projeto, usar `prerender.routes` do Nitro garante que o servidor encontre o HTML gerado e o sirva como arquivo estático.

No **Next.js otimizado**, a [configuração](apps/next-optimized/next.config.ts) ativa Cache Components. O app usa `generateStaticParams` para as páginas conhecidas e `"use cache"` com `cacheLife("hours")` nos [dados](apps/next-optimized/lib/cached.ts) e na [tabela](apps/next-optimized/components/product-table.tsx). No [dashboard](apps/next-optimized/app/dashboard/%5Bpage%5D/page.tsx), a pré-renderização parcial (PPR) permite enviar a estrutura da página antes de concluir a saudação personalizada dentro de `<Suspense>`.

O CLI também mede o tamanho e o número de arquivos da saída de produção (`.output` ou `.next/standalone`). Se o teste incluir o dashboard, ele estima o tamanho dos scripts referenciados pela página após compressão gzip.

</details>

### Limites da comparação

- O gerador de carga e o servidor disputam os recursos da mesma máquina. Em rotas muito rápidas, o próprio gerador pode limitar o resultado. Compare execuções no mesmo equipamento.
- A memória pode crescer de uma rota para a seguinte. Para isolar o consumo de uma página, teste só essa rota com `-r`.
- O teste usa um processo por vez, sem CDN. Se a sua CDN entrega o catálogo e a página inicial, o dashboard pode representar melhor a carga que chega ao seu servidor.
- O banco simula um tempo de espera fixo. Consultas reais, autenticação e componentes do seu app podem mudar os resultados.

Para comparar com outro cenário, consulte o [benchmark de SSR da Platformatic](https://blog.platformatic.dev/ssr-framework-benchmarks-v2-corrected-results), que usa uma taxa fixa de requisições.

## Como adaptar o teste

- Para **mudar os dados**, edite [`shared/data.ts`](shared/data.ts) e rode com `--build`. O CLI copia esse arquivo para os apps antes de compilar.
- Para **adicionar uma rota**, implemente-a nos quatro apps e registre-a em `ROUTES`, com o caminho de cada alvo em [`cli/targets.mjs`](cli/targets.mjs).
- Para **adicionar um alvo**, crie o app em [`apps/`](apps/) e adicione uma entrada em [`TARGETS`](cli/targets.mjs) com o comando de inicialização, a porta, o framework, a variante e os caminhos das rotas.
