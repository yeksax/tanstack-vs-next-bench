# TanStack Start vs Next.js — benchmark de servidor

Um teste de carga reproduzível do **TanStack Start** e do **Next.js** servindo o mesmo app pequeno, em duas versões cada:

| alvo | apelido | o que é |
|---|---|---|
| `tanstack-optimized` | `to` | TanStack Start com pré-renderização do Nitro, cache de dados compartilhado (`defineCachedFunction`) e cache de resposta SWR (`routeRules`) |
| `next-optimized` | `no` | Next.js com **Cache Components** (`"use cache"`, `cacheLife`), `generateStaticParams` e **Partial Prerendering**, o padrão do `create-next-app` no 16.5 |
| `tanstack-baseline` | `tb` | TanStack Start, toda rota renderizada a cada request, sem cache |
| `next-baseline` | `nb` | Next.js App Router, `dynamic = "force-dynamic"`, Cache Components desligado, sem cache |

Um CLI compila os apps, roda a carga em qualquer combinação de dois ou mais alvos e grava **req/s, latência p50/p75/p90/p99/máx, erros, CPU por request, memória (pico e média), cold start, memória ociosa, TTFB sem carga, tamanho do deploy e JS no cliente**, em JSON, Markdown, um relatório HTML e um PNG.

![Relatório de exemplo](results/example/report.png)

## Resultados num Apple M4 (execução de exemplo)

Números completos: [`results/example/summary.md`](results/example/summary.md) · relatório interativo: [`results/example/report.html`](results/example/report.html) · dados brutos: [`results/example/results.json`](results/example/results.json)

Apple M4 (10 núcleos, 24 GB), macOS, Node 25.6, Next.js 16.5.1, TanStack Start 1.170.1, React 19.3.1. 100 conexões, 20 s por rota após 5 s de aquecimento, 2 rodadas, latência simulada do banco de 10 ms.

| rota | tanstack-optimized | next-optimized | tanstack-baseline | next-baseline |
|---|---:|---:|---:|---:|
| Página inicial (req/s) | **34.201** | 11.234 | 11.096 | 2.764 |
| Catálogo de produtos (req/s) | **24.737** | 3.619 | 1.590 | 326 |
| Dashboard personalizado (req/s) | 1.443 | 94 ⚠ 72 timeouts | **1.587** | 330 |
| API JSON (req/s) | **13.125** | 8.909 | 7.234 | 6.953 |
| p99 do dashboard sob carga | 116 ms | 6.971 ms | **100 ms** | 462 ms |
| CPU por request do dashboard | 0,79 ms | 18,1 ms | **0,69 ms** | 4,5 ms |
| Saída de deploy | 2,5 MB / 53 arquivos | 44,3 MB / 1.523 arquivos | 1,4 MB / 23 arquivos | 32,0 MB / 1.158 arquivos |
| JS no cliente (dashboard, gzip) | 110 KB | 172 KB | 110 KB | 172 KB |

O que chama atenção:

- **Páginas cacheáveis:** os dois frameworks ganham muito com o cache (catálogo do Next.js de 326 para 3.619 req/s; TanStack de 1.590 para 24.737), mas o TanStack servindo um arquivo pré-renderizado ainda é ~7× mais rápido que o Next.js servindo uma página pré-renderizada.
- **Página personalizada (cookies):** aqui o trabalho acontece a cada request. Com a receita recomendada (Cache Components + PPR), o dashboard do Next.js ficou *mais lento* que o baseline sem cache (94 contra 330 req/s, ~18 ms de CPU por request, com timeouts). O banco não é a causa: nenhuma consulta aconteceu durante a carga, os dados vieram do `"use cache"`. Sem carga, o primeiro byte com PPR é ótimo (~0,9 ms), mas a resposta completa leva ~10,6 ms contra ~1,1 ms do TanStack. Também testamos uma página dinâmica com cache só nos dados (163 req/s): ainda abaixo do baseline.
- **No TanStack, baseline ≈ otimizado no dashboard em saturação:** com carga máxima o servidor fica limitado por CPU e os 10 ms de espera do banco se sobrepõem a outros requests; o cache aparece na latência sem carga (15,5 ms → 1,1 ms).
- Acima de ~30 mil req/s o próprio autocannon (uma thread, na mesma máquina) começa a ser o gargalo, então a vantagem do TanStack nas rotas estáticas provavelmente está subestimada.

São números deste app sintético num notebook. Rode na sua máquina e leia [as ressalvas](#ressalvas).

## Começando

Requisitos: **Node 22+**, **pnpm 10**, macOS ou Linux. Chrome/Chromium/Edge/Brave para o PNG (opcional; defina `CHROME_PATH` se não for encontrado).

```bash
pnpm install                 # instala a única dependência do CLI (autocannon)
node cli/bench.mjs           # interativo: escolha os alvos; ele compila o que faltar e roda
```

Na primeira vez cada app escolhido é instalado e compilado (~10 s cada). Os resultados vão para `results/<timestamp>/`.

## CLI

```
node cli/bench.mjs [comando] [opções]

Comandos:
  run            compila o que faltar, roda a carga, grava resultados + relatório + PNG (padrão)
  build          só (re)compila os alvos escolhidos
  report <dir>   regera report.html / report.png / summary.md a partir de <dir>/results.json
  list           lista alvos e rotas, e se cada alvo já está compilado

Opções:
  -t, --targets <lista>     alvos a comparar (≥ 2): ids, apelidos, números ou "all"
                            (seletor interativo se omitido num terminal)
  -r, --routes <lista>      home, products, dashboard, api                   [todas]
  -d, --duration <s>        segundos medidos por rota                        [20]
  -w, --warmup <s>          segundos de aquecimento por rota (descartados)   [5]
  -c, --connections <n>     conexões simultâneas                             [100]
  -n, --rounds <n>          rodadas; a ordem dos alvos alterna a cada rodada [2]
      --timeout <s>         timeout por request                              [10]
      --db-latency <ms>     latência simulada do banco por consulta          [10]
      --serial <n>          requests sequenciais sem carga por rota (0 = off)[60]
      --build               recompila os alvos mesmo se já houver build
      --no-png              não gera o PNG
      --lang <pt|en>        idioma do relatório                              [pt]
  -o, --out <dir>           pasta de saída              [results/<timestamp>]
```

Exemplos:

```bash
node cli/bench.mjs -t all                                   # tudo (~14 min)
node cli/bench.mjs -t to,no                                 # otimizado vs otimizado
node cli/bench.mjs -t tb,nb                                 # baseline vs baseline
node cli/bench.mjs -t nb,no -r products,dashboard           # o que o Cache Components dá ao Next.js
node cli/bench.mjs -t to,tb,no -d 30 -n 3 --lang en         # execuções mais longas, relatório em inglês
node cli/bench.mjs -t all --db-latency 0 --build            # sem latência de banco (recompila os apps)
node cli/bench.mjs report results/example                   # regera uma execução existente
```

`pnpm bench -- -t to,no` também funciona.

### Saída

| arquivo | conteúdo |
|---|---|
| `results.json` | todas as execuções brutas: estatísticas do autocannon, CPU, memória, cold start, latência sem carga, tamanhos de payload, versões, dados da máquina |
| `summary.md` | tabelas por rota (req/s, razão para o melhor, p50/p90/p99/máx, CPU-ms/req, pico de RSS, KB por resposta, erros) e uma tabela de footprint, pronta para colar num PR ou no Slack |
| `report.html` | gráficos interativos (passe o mouse para ver as razões), claro/escuro |
| `report.png` | o mesmo relatório como imagem (escala 2×) |
| `logs/<alvo>.log` | stdout/stderr do servidor |

### Métricas

- **req/s**: média de requisições por segundo em saturação (autocannon, keep-alive, `--connections` simultâneas).
- **Latência**: média, p50, p75, p90, p99 e máxima sob carga (ms).
- **Erros**: erros de conexão + timeouts + respostas não-2xx, somados nas rodadas.
- **CPU-ms/req**: tempo de CPU da árvore de processos do servidor dividido pelas respostas bem-sucedidas. **Núcleos de CPU**: quanto da máquina o servidor usou (passar de 1 é possível: threads de GC e do compilador do V8).
- **RSS pico / médio**: amostrado a cada 250 ms durante cada rota. As rotas rodam em sequência no mesmo processo, então as seguintes incluem o heap que as anteriores fizeram crescer.
- **Cold start**: do spawn do processo até o primeiro 200. **RSS ocioso**: 1,5 s depois disso.
- **TTFB / total sem carga**: 60 requests sequenciais por rota após 20 de aquecimento, mediana do tempo até o primeiro e até o último byte. É aqui que streaming / PPR aparece.
- **Footprint**: tamanho e número de arquivos da saída de deploy (`.output` vs `.next/standalone`), HTML por rota, JS no cliente (gzip) referenciado pela página do dashboard.

## O app

Todo alvo serve as mesmas quatro rotas lógicas, o mesmo CSS e o mesmo módulo de dados ([`shared/data.ts`](shared/data.ts), copiado para cada app no build): 5.000 produtos, 200 por página, e um banco simulado que espera `DB_LATENCY_MS` (padrão 10 ms) por consulta. Todo request manda o cookie `user=ana; cart=4`.

| rota | caminhos baseline | caminhos otimizados | o que exercita |
|---|---|---|---|
| `home` | `/` (SSR) | `/` (pré-renderizada) | overhead do framework / servir arquivo estático |
| `products` | `/products?page=3` | `/products/3` | tabela de 200 linhas + um client component, igual para todo visitante |
| `dashboard` | `/dashboard/3` | `/dashboard/3` | personalizado: lê cookies, renderiza as mesmas 200 linhas |
| `api` | `/api/products?page=3` | `/api/products/3` | rota JSON, ~22 KB |

Onde fica cada otimização:

- **Next.js otimizado**: [`next.config.ts`](apps/next-optimized/next.config.ts) (`cacheComponents`, `partialPrefetching`, `output: "standalone"`), [`lib/cached.ts`](apps/next-optimized/lib/cached.ts) e [`components/product-table.tsx`](apps/next-optimized/components/product-table.tsx) (`"use cache"` + `cacheLife("hours")`), [`app/dashboard/[page]/page.tsx`](apps/next-optimized/app/dashboard/[page]/page.tsx) (PPR: cookies dentro de `<Suspense>`), `generateStaticParams` no catálogo, no dashboard e na API.
- **TanStack otimizado**: [`vite.config.ts`](apps/tanstack-optimized/vite.config.ts) (`prerender.routes` do Nitro, `routeRules: { '/api/products/**': { swr: 3600 } }`), [`src/server/products.ts`](apps/tanstack-optimized/src/server/products.ts) (`defineCachedFunction`), [`src/server/fns.ts`](apps/tanstack-optimized/src/server/fns.ts) (`createServerFn` + `getCookie`), headers `Cache-Control` por rota.

> **Sobre a pré-renderização no TanStack:** a opção `prerender` do próprio TanStack Start gera o HTML, mas com o plugin Vite do Nitro esses arquivos não entravam no manifest de assets públicos do Nitro, e o servidor continuava renderizando as páginas em runtime. Usando o `prerender.routes` do Nitro, eles entram no manifest e são servidos como arquivo estático.

Os dois servidores rodam em modo produção como um único processo Node, com compressão desligada (compressão é papel do proxy/CDN; o Next.js faz gzip por padrão e o TanStack não, então deixar ligada distorceria a comparação).

## Ressalvas

- O gerador de carga roda na mesma máquina que o servidor. Os números absolutos ficam abaixo dos de um hardware dedicado e, acima de ~30 mil req/s, o próprio autocannon vira o gargalo. Compare proporções, e compare execuções da mesma máquina.
- Um processo Node por framework. Em produção você rodaria um por núcleo (ou deixaria a plataforma escalar), o que multiplica os dois lados.
- Páginas estáticas e cacheáveis normalmente ficam atrás de uma CDN e nem chegam no Node. Para a maioria dos apps, a linha mais relevante é a do dashboard personalizado.
- É um app sintético pequeno, não o seu app. Árvores de componentes maiores, busca de dados real e middleware mudam o cenário: faça um fork e adicione suas próprias rotas.

## Adicionando um alvo ou uma rota

- **Alvo:** crie um app em `apps/` e uma entrada em [`cli/targets.mjs`](cli/targets.mjs) com a pasta, o comando de start, a porta, o slot de cor e o caminho que ele usa para cada rota.
- **Rota:** adicione em `ROUTES` no `cli/targets.mjs` e dê a cada alvo um caminho para ela.

## Referência

O [benchmark de frameworks SSR da Platformatic](https://blog.platformatic.dev/ssr-framework-benchmarks-v2-corrected-results) (AWS EKS, taxa fixa de 1.000 req/s) chegou a uma conclusão parecida para SSR sem cache: o TanStack Start aguentou a carga com ~18 ms de latência média, e o Next.js respondeu ~55% dos requests dentro do timeout.
