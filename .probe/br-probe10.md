# AnimesDigital, décima tanda: cómo se pide un capítulo

Medido desde el runner el 2026-11-29T21:33:44.052Z en 2.6 s con 5 peticiones.
La ficha solo publica los doce capítulos más recientes; el resto se carga por AJAX. Se prueban los dos caminos: la REST de WordPress y el AJAX del tema.

| Paso | Resultado | Detalle |
|---|---|---|
| ficha chainsaw-man-dublado | OK | 54404B · episodios con enlace=12 · numerados=12 · primero=12 · último=1 · obra=Chainsaw Man (~12 cap.) |
| ficha chainsaw-man-dublado · muestra | crudo | #12 → /video/a/114744b0s · #11 → /video/a/114743b0d · #10 → /video/a/114742b0 |
| ficha chainsaw-man-dublado · admin-ajax | presente | ax-js-extra"> var ajax_object = {"ajax_url":"https://animesdigital.org/wp-admin/admin-ajax.php","nonce":"71d7d389a4"}; //# sourceURL=remover-meta-ajax-js-extra </script> <script id="remover-meta-ajax-js" src="https://animesdigital.org/wp-content/themes/animesdigital/assets/js/remover-meta.js"></script> <script type="mo |
| ficha chainsaw-man-dublado · actions | ninguna | — |
| ficha chainsaw-man-dublado · paginación JS | crudo | sin marcadores de paginación |
| ficha chainsaw-man-dublado · totales declarados | crudo | <div class="lista_episodes" data-nosnippet> <div id="aba_anime" class="tab_lista'"> |
| REST · posts?search=Chainsaw Man Dublado Episódio | OK (0) | [] |
| REST · episodio 1 | OK (0) | [] |
| ficha naruto-shippuden-dublado | HTTP 404 | <!DOCTYPE html> <html lang="pt-BR"> <head> <meta charset="ut |
| REST · por slug exacto | OK (0) | [] |

No se imprimen enlaces de vídeo firmados ni tokens.
