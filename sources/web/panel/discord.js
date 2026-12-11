"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PanelRateLimitError = exports.PanelAuthError = exports.OAUTH_SCOPES = void 0;
exports.authorizeUrl = authorizeUrl;
exports.exchangeCode = exchangeCode;
exports.fetchUser = fetchUser;
exports.fetchUserGuilds = fetchUserGuilds;
exports.isAdministrator = isAdministrator;
exports.canManage = canManage;
exports.forgetUser = forgetUser;
exports.revokeToken = revokeToken;
exports.guildIconUrl = guildIconUrl;
exports.userAvatarUrl = userAvatarUrl;
exports.defaultAvatarUrl = defaultAvatarUrl;
// OAuth2 de Discord para el panel. Solo `identify` y `guilds`: quién es el
// usuario y en qué servidores está, con sus permisos ya calculados por Discord.
// El token de acceso vive solo en la sesión del servidor (la cookie lleva el id
// de sesión), porque hace falta para revalidar los permisos en cada escritura.
const API = 'https://discord.com/api/v10';
exports.OAUTH_SCOPES = 'identify guilds';
const MANAGE_GUILD = 0x20n;
const ADMINISTRATOR = 0x8n;
const GUILDS_CACHE_MS = 60_000;
const DEFAULT_RETRY_SECONDS = 5;
const MAX_RETRY_SECONDS = 60 * 60;
const REVOKE_TIMEOUT_MS = 5_000;
/** El token ya no vale (revocado, caducado sin renovación): hay que volver a entrar. */
class PanelAuthError extends Error {
}
exports.PanelAuthError = PanelAuthError;
/** Discord limitó las peticiones: reintentar pasados `retryAfter` segundos. */
class PanelRateLimitError extends Error {
    retryAfter;
    constructor(retryAfter) {
        super('Discord limitó las peticiones');
        this.retryAfter = retryAfter;
    }
}
exports.PanelRateLimitError = PanelRateLimitError;
function retryAfterSeconds(response) {
    const seconds = Math.ceil(Number(response.headers.get('retry-after')));
    if (!(seconds > 0))
        return DEFAULT_RETRY_SECONDS;
    return Math.min(seconds, MAX_RETRY_SECONDS);
}
async function discordFetch(path, init) {
    const response = await fetch(`${API}${path}`, init);
    if (response.status === 429)
        throw new PanelRateLimitError(retryAfterSeconds(response));
    return response;
}
function authorizeUrl(config, state) {
    const params = new URLSearchParams({
        client_id: config.clientId,
        response_type: 'code',
        redirect_uri: config.redirectUri,
        scope: exports.OAUTH_SCOPES,
        state
    });
    return `https://discord.com/oauth2/authorize?${params}`;
}
async function tokenRequest(config, body) {
    const response = await discordFetch('/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, ...body })
    });
    if (response.status === 400 || response.status === 401)
        throw new PanelAuthError('Código o token rechazado');
    if (!response.ok)
        throw new Error(`Discord respondió ${response.status} al pedir el token`);
    const data = await response.json();
    // Si el usuario quitó permisos en la pantalla de Discord, no seguimos.
    const scopes = new Set(data.scope.split(' '));
    if (!scopes.has('identify') || !scopes.has('guilds'))
        throw new PanelAuthError('Faltan permisos de OAuth');
    return { access: data.access_token, refresh: data.refresh_token, expiresAt: Date.now() + data.expires_in * 1000 };
}
function exchangeCode(config, code) {
    return tokenRequest(config, { grant_type: 'authorization_code', code, redirect_uri: config.redirectUri });
}
/** Renueva el token si caduca en menos de un minuto. Modifica la sesión. */
async function freshToken(config, panel) {
    if (panel.token.expiresAt - Date.now() > 60_000)
        return panel.token.access;
    panel.token = await tokenRequest(config, { grant_type: 'refresh_token', refresh_token: panel.token.refresh });
    return panel.token.access;
}
async function fetchUser(accessToken) {
    const response = await discordFetch('/users/@me', { headers: { Authorization: `Bearer ${accessToken}` } });
    if (response.status === 401)
        throw new PanelAuthError('Token rechazado');
    if (!response.ok)
        throw new Error(`Discord respondió ${response.status} a /users/@me`);
    const user = await response.json();
    return { id: user.id, username: user.username, globalName: user.global_name, avatar: user.avatar };
}
// Caché por usuario: `/users/@me/guilds` tiene un límite de peticiones bajo.
const guildsCache = new Map();
// Hasta cuándo no se le vuelve a preguntar a Discord por este usuario, tras un 429.
const cooldowns = new Map();
/**
 * Guarda un valor y lo borra de memoria al cumplirse el plazo, aunque nadie
 * vuelva a leerlo: la política de privacidad promete un minuto como máximo.
 */
function setTemporarily(map, key, value, ms) {
    map.set(key, value);
    setTimeout(() => {
        // Si entretanto se guardó otro valor, lo borrará su propio temporizador.
        if (map.get(key) === value)
            map.delete(key);
    }, ms).unref();
}
/**
 * Servidores del usuario. Con `fresh` se salta la caché: se usa antes de
 * guardar, porque entre abrir el panel y guardar el usuario pudo perder el permiso.
 */
async function fetchUserGuilds(config, panel, fresh = false) {
    const cached = guildsCache.get(panel.user.id);
    if (!fresh && cached && cached.expiresAt > Date.now())
        return cached.guilds;
    const wait = (cooldowns.get(panel.user.id) ?? 0) - Date.now();
    if (wait > 0)
        throw new PanelRateLimitError(Math.ceil(wait / 1000));
    let response;
    try {
        const access = await freshToken(config, panel);
        response = await discordFetch('/users/@me/guilds', { headers: { Authorization: `Bearer ${access}` } });
    }
    catch (error) {
        if (error instanceof PanelRateLimitError) {
            const ms = error.retryAfter * 1000;
            setTemporarily(cooldowns, panel.user.id, Date.now() + ms, ms);
        }
        throw error;
    }
    if (response.status === 401)
        throw new PanelAuthError('Token rechazado');
    if (!response.ok)
        throw new Error(`Discord respondió ${response.status} a /users/@me/guilds`);
    const guilds = (await response.json()).map(({ id, name, icon, owner, permissions }) => ({ id, name, icon, owner, permissions }));
    setTemporarily(guildsCache, panel.user.id, { guilds, expiresAt: Date.now() + GUILDS_CACHE_MS }, GUILDS_CACHE_MS);
    return guilds;
}
/** Dueño o Administrador: ve todos los canales del servidor. */
function isAdministrator(guild) {
    return guild.owner || (BigInt(guild.permissions) & ADMINISTRATOR) === ADMINISTRATOR;
}
/** Puede configurar el servidor: dueño, Administrador o Gestionar servidor. */
function canManage(guild) {
    return isAdministrator(guild) || (BigInt(guild.permissions) & MANAGE_GUILD) === MANAGE_GUILD;
}
function forgetUser(userId) {
    guildsCache.delete(userId);
}
/**
 * Al cerrar sesión: el token deja de servir aunque alguien lo hubiera copiado.
 * Si falla solo queda en el registro, porque la sesión se cierra igualmente.
 */
async function revokeToken(config, token) {
    try {
        const response = await fetch(`${API}/oauth2/token/revoke`, {
            // «Salir» no puede quedarse esperando a Discord.
            signal: AbortSignal.timeout(REVOKE_TIMEOUT_MS),
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                client_id: config.clientId,
                client_secret: config.clientSecret,
                token: token.refresh,
                token_type_hint: 'refresh_token'
            })
        });
        // fetch no lanza con un 4xx o 5xx. El cuerpo no se registra: solo hace falta el código.
        if (!response.ok)
            console.error(`[web:panel] Discord no revocó el token al salir: respondió ${response.status}`);
    }
    catch (error) {
        console.error('[web:panel] No se pudo revocar el token de Discord:', error);
    }
}
function guildIconUrl(guild) {
    return guild.icon ? `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.webp?size=96` : null;
}
function userAvatarUrl(user, size = 64) {
    return user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.webp?size=${size}` : null;
}
/** El avatar que Discord asigna a quien no ha puesto uno. */
function defaultAvatarUrl(user) {
    return `https://cdn.discordapp.com/embed/avatars/${(BigInt(user.id) >> 22n) % 6n}.png`;
}
