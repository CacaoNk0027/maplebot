"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.default = notFound;
/**
 * Última parada: ninguna ruta respondió. A quien navega se le enseña la página
 * 404; a una imagen rota, un script o un cliente del API les basta el texto, y
 * sin la web (solo API) no hay vistas que pintar.
 */
function notFound(hasViews) {
    return (req, res, _next) => {
        res.status(404).vary('Accept');
        // Se mira la cabecera y no `req.accepts`: «*/*» también aceptaría HTML.
        const navigates = ['GET', 'HEAD'].includes(req.method) && req.headers.accept?.includes('text/html');
        if (hasViews && navigates)
            return res.render('404.html');
        res.type('text').send('Recurso no encontrado');
    };
}
