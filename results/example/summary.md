# TanStack Start vs Next.js - 2026-12-11

Apple M4 (10 núcleos, 24 GB) · macOS 27.0 · Node v25.6.1 · 100 conexões · 20s/execução + 5s de aquecimento · 2 rodada(s) · latência do banco 10 ms

## Página inicial (`home`)

| alvo | req/s | vs melhor | p50 ms | p90 ms | p99 ms | max ms | CPU-ms/req | pico RSS MB | KB/resp | erros |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| tanstack-optimized | 34.201 | melhor | 2 | 3 | 18 | 103 | 0,057 | 195 | 2,3 | 0 |
| next-optimized | 11.234 | 0,33× | 8 | 10 | 25 | 89 | 0,092 | 400 | 6,0 | 0 |
| tanstack-baseline | 11.096 | 0,32× | 7 | 13 | 30 | 122 | 0,122 | 345 | 2,3 | 0 |
| next-baseline | 2.764 | 0,08× | 34 | 43 | 56 | 353 | 0,471 | 509 | 5,6 | 0 |

## Catálogo de produtos (`products`)

| alvo | req/s | vs melhor | p50 ms | p90 ms | p99 ms | max ms | CPU-ms/req | pico RSS MB | KB/resp | erros |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| tanstack-optimized | 24.737 | melhor | 3 | 5 | 21 | 73 | 0,081 | 290 | 45,4 | 0 |
| next-optimized | 3.619 | 0,15× | 26 | 33 | 52 | 1.387 | 0,293 | 388 | 97,3 | 0 |
| tanstack-baseline | 1.590 | 0,06× | 61 | 72 | 103 | 189 | 0,694 | 507 | 45,2 | 0 |
| next-baseline | 326 | 0,01× | 295 | 338 | 452 | 2.835 | 4,570 | 765 | 101,0 | 0 |

## Dashboard personalizado (`dashboard`)

| alvo | req/s | vs melhor | p50 ms | p90 ms | p99 ms | max ms | CPU-ms/req | pico RSS MB | KB/resp | erros |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| tanstack-optimized | 1.443 | 0,91× | 66 | 77 | 116 | 3.675 | 0,786 | 575 | 45,5 | 0 |
| next-optimized | 94 | 0,06× | 813 | 1.248 | 6.971 | 9.939 | 18,121 | 753 | 169,9 | 36 |
| tanstack-baseline | 1.587 | melhor | 60 | 71 | 100 | 199 | 0,690 | 535 | 45,4 | 0 |
| next-baseline | 330 | 0,21× | 294 | 318 | 462 | 2.878 | 4,513 | 773 | 101,7 | 0 |

## API JSON (`api`)

| alvo | req/s | vs melhor | p50 ms | p90 ms | p99 ms | max ms | CPU-ms/req | pico RSS MB | KB/resp | erros |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| tanstack-optimized | 13.125 | melhor | 6 | 8 | 22 | 79 | 0,073 | 546 | 21,9 | 0 |
| next-optimized | 8.909 | 0,68× | 10 | 13 | 29 | 77 | 0,120 | 745 | 21,9 | 0 |
| tanstack-baseline | 7.234 | 0,55× | 13 | 15 | 27 | 51 | 0,092 | 621 | 21,7 | 0 |
| next-baseline | 6.953 | 0,53× | 13 | 17 | 29 | 76 | 0,154 | 755 | 21,8 | 0 |

## Footprint

| alvo | versão | cold start ms | RSS ocioso MB | deploy MB | arquivos no deploy | JS cliente gz KB | home TTFB / total ms | products TTFB / total ms | dashboard TTFB / total ms | api TTFB / total ms |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| tanstack-optimized | 1.170.1 | 104 | 58 | 2,5 | 53 | 110 | 0,21 / 0,24 | 0,22 / 0,25 | 1,08 / 1,11 | 0,20 / 0,22 |
| next-optimized | 16.5.1 | 368 | 99 | 44,3 | 1.523 | 172 | 0,41 / 0,43 | 0,64 / 0,70 | 0,94 / 10,59 | 0,34 / 0,37 |
| tanstack-baseline | 1.170.1 | 147 | 67 | 1,4 | 23 | 110 | 0,44 / 0,47 | 15,22 / 15,31 | 15,51 / 15,69 | 12,87 / 13,08 |
| next-baseline | 16.5.1 | 339 | 100 | 32,0 | 1.158 | 172 | 1,24 / 1,29 | 16,20 / 16,32 | 15,90 / 16,01 | 13,93 / 14,25 |
