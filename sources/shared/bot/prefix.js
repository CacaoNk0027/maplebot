"use strict";
// Regla del prefijo, compartida por el comando `prefix` (004/001) y el panel web,
// para que los dos acepten y rechacen exactamente lo mismo.
Object.defineProperty(exports, "__esModule", { value: true });
exports.PREFIX_MAX_LENGTH = exports.DEFAULT_PREFIX = void 0;
exports.parsePrefix = parsePrefix;
exports.DEFAULT_PREFIX = 'm!';
exports.PREFIX_MAX_LENGTH = 4;
/**
 * Valida un prefijo escrito por el usuario. Devuelve null si no vale: vacío,
 * más de 4 caracteres, con espacios o con forma de mención. Escribir `m!`
 * (en cualquier mayúscula) restablece el prefijo por defecto.
 */
function parsePrefix(input) {
    const prefix = (input ?? '').trim();
    if (!prefix || prefix.length > exports.PREFIX_MAX_LENGTH || /\s/.test(prefix) || /^<@!?\d+>$/.test(prefix))
        return null;
    const reset = prefix.toLowerCase() === exports.DEFAULT_PREFIX;
    return { stored: reset ? '' : prefix, shown: reset ? exports.DEFAULT_PREFIX : prefix, reset };
}
