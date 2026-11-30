# Resumo das medições

Gerado a partir de 38 execuções em docs/medicoes/brutas. Valores são a mediana das repetições.

| Cenário | Navegador | Motor | Rep. | QPS média | QPS mediana | p95 (ms) | p99 (ms) | Faixa QPS | Quadros > 33 ms | 1º quadro (ms) | Cena pronta (ms) | Heap JS pico (MB) | Renderizador pico (MB) | GPU pico (MB) | Carga do sistema |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| load-10k | chrome-uncapped | cesium | 1 | 224,9 | 227,3 | 5,7 | 7,0 | 225 a 225 | 0,0% | 492 | 977 | 74 | 1256 | 340 | 3,1 |
| load-10k | chrome-uncapped | maplibre | 1 | 344,8 | 370,4 | 4,4 | 5,8 | 345 a 345 | 0,0% | 369 | 645 | 144 | 1078 | 208 | 2,4 |
| load-10k | chrome-vsync-trips | maplibre | 2 | 60,0 | 59,9 | 17,9 | 18,4 | 60 a 60 | 0,0% | 286 | 550 | 120 | 1084 | 189 | 3,0 |
| load-10k | chrome-vsync | cesium | 3 | 60,0 | 59,9 | 17,7 | 18,4 | 60 a 60 | 0,0% | 485 | 939 | 59 | 962 | 287 | 4,4 |
| load-10k | chrome-vsync | maplibre | 3 | 60,0 | 59,9 | 17,8 | 18,4 | 60 a 60 | 0,0% | 339 | 643 | 104 | 1019 | 179 | 3,3 |
| load-10k | safari (safari-antes-da-correcao) | cesium | 1 | 22,9 | 23,8 | 61,0 | 78,0 | 23 a 23 | 100,0% | 474 | 1567 | n/d | n/d | n/d | n/d |
| load-10k | safari (safari-antes-da-correcao) | maplibre | 2 | 22,9 | 24,0 | 57,0 | 74,0 | 20 a 26 | 96,2% | 312 | 1824 | n/d | n/d | n/d | n/d |
| load-10k | safari (safari-depois-da-correcao) | maplibre | 1 | 58,4 | 58,8 | 19,0 | 35,0 | 58 a 58 | 1,1% | 261 | 1010 | n/d | n/d | n/d | n/d |
| load-50k | chrome-uncapped | cesium | 1 | 90,0 | 90,9 | 12,1 | 13,0 | 90 a 90 | 0,0% | 972 | 1628 | 131 | 1189 | 390 | 3,1 |
| load-50k | chrome-uncapped | maplibre | 1 | 212,9 | 222,2 | 6,3 | 9,1 | 213 a 213 | 0,0% | 549 | 896 | 232 | 1106 | 266 | 3,0 |
| load-50k | chrome-vsync-trips | maplibre | 2 | 30,6 | 30,0 | 35,2 | 50,0 | 31 a 31 | 39,6% | 513 | 916 | 263 | 1009 | 231 | 1,9 |
| load-50k | chrome-vsync | cesium | 3 | 60,0 | 59,9 | 18,1 | 18,5 | 60 a 60 | 0,0% | 993 | 1594 | 117 | 1124 | 393 | 4,6 |
| load-50k | chrome-vsync | maplibre | 3 | 60,0 | 59,9 | 17,7 | 18,5 | 60 a 60 | 0,0% | 521 | 889 | 179 | 1006 | 265 | 4,5 |
| scene | chrome-uncapped | cesium | 1 | 361,2 | 357,1 | 4,2 | 5,8 | 361 a 361 | 0,0% | 372 | 883 | 57 | 1288 | 315 | 2,5 |
| scene | chrome-uncapped | maplibre | 1 | 463,5 | 500,0 | 3,4 | 4,4 | 463 a 463 | 0,0% | 333 | 603 | 192 | 1273 | 193 | 2,8 |
| scene | chrome-vsync | cesium | 3 | 60,0 | 59,9 | 18,2 | 18,6 | 60 a 60 | 0,0% | 369 | 854 | 38 | 1022 | 261 | 4,1 |
| scene | chrome-vsync | maplibre | 3 | 60,0 | 59,9 | 17,8 | 18,4 | 60 a 60 | 0,0% | 281 | 594 | 85 | 1006 | 169 | 4,5 |
| scene | safari (safari-antes-da-correcao) | cesium | 1 | 28,7 | 30,3 | 48,0 | 67,0 | 29 a 29 | 40,7% | 259 | 1312 | n/d | n/d | n/d | n/d |
| scene | safari (safari-antes-da-correcao) | maplibre | 2 | 23,2 | 24,1 | 55,0 | 70,5 | 23 a 24 | 98,4% | 334 | 1385 | n/d | n/d | n/d | n/d |
| scene | safari (safari-depois-da-correcao) | maplibre | 1 | 58,3 | 58,8 | 19,0 | 34,0 | 58 a 58 | 1,0% | 204 | 1067 | n/d | n/d | n/d | n/d |
| soak | chrome-vsync | cesium | 1 | 60,0 | 59,9 | 17,1 | 18,3 | 60 a 60 | 0,0% | 573 | 2627 | 89 | 956 | 297 | 1,3 |
| soak | chrome-vsync | maplibre | 1 | 60,0 | 59,9 | 17,4 | 18,4 | 60 a 60 | 0,0% | 427 | 3387 | 117 | 675 | 151 | 4,5 |

## Sessão longa

| Motor | QPS no primeiro terço | QPS no último terço | Heap JS (MB/min) | Renderizador (MB/min) | GPU (MB/min) | Erros | Contexto perdido |
|---|---|---|---|---|---|---|---|
| cesium | 60,0 | 60,0 | 0,60 | 2,04 | -0,06 | 0 | 0 |
| maplibre | 60,0 | 60,0 | -0,12 | 0,49 | -0,22 | 0 | 0 |
