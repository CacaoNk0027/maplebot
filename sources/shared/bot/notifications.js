"use strict";
// Reglas de la bienvenida y la despedida, compartidas por los comandos (004/002 y
// 004/003) y el panel web, para que los dos acepten y rechacen lo mismo.
Object.defineProperty(exports, "__esModule", { value: true });
exports.REQUIRED_PERMISSIONS = exports.NOTIFICATION_DEFAULTS = exports.NOTIFICATION_LIMITS = void 0;
exports.isHexColor = isHexColor;
exports.normalizeHexColor = normalizeHexColor;
exports.isSafeNotificationImageUrl = isSafeNotificationImageUrl;
exports.fillTemplate = fillTemplate;
exports.NOTIFICATION_LIMITS = { title: 40, description: 60, message: 400, imageUrl: 400 };
exports.NOTIFICATION_DEFAULTS = {
    background: '#1a1d1f',
    title: '#FFFFFF',
    description: '#99AAB5',
    border: '#7289DA'
};
/** Permisos que necesita Maple en el canal, según el formato. */
exports.REQUIRED_PERMISSIONS = {
    message: ['ViewChannel', 'SendMessages'],
    embed: ['ViewChannel', 'SendMessages', 'EmbedLinks'],
    image: ['ViewChannel', 'SendMessages', 'AttachFiles']
};
/** Lo único que se admite al configurar: discord.js rechaza #RGB y #RRGGBBAA en un embed. */
function isHexColor(value) {
    return /^#[0-9a-f]{6}$/i.test(value);
}
/**
 * Pasa a #RRGGBB un color guardado cuando aún se admitían #RGB, #RGBA y
 * #RRGGBBAA (sin la transparencia). Devuelve null si no es un color.
 */
function normalizeHexColor(value) {
    const digits = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value ?? '')?.[1];
    if (!digits)
        return null;
    const full = digits.length <= 4 ? [...digits].map((digit) => digit + digit).join('') : digits;
    return `#${full.slice(0, 6)}`;
}
function isSafeNotificationImageUrl(value) {
    try {
        const url = new URL(value);
        if (url.protocol !== 'https:' || url.username || url.password || url.port)
            return false;
        const host = url.hostname.toLowerCase();
        return host === 'cdn.discordapp.com'
            || host === 'media.discordapp.net'
            || /^images-ext-\d+\.discordapp\.net$/.test(host);
    }
    catch {
        return false;
    }
}
/**
 * Sustituye las variables en una sola pasada y con función: con una cadena,
 * `replace` interpretaría un `$&` del nombre del servidor, y en varias pasadas
 * un usuario llamado «{server}» se sustituiría a su vez.
 */
function fillTemplate(template, values) {
    return template.replace(/\{(user|server|memberCount)\}/g, (_match, key) => values[key]);
}
