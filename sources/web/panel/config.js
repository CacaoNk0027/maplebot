"use strict";
// Configuración del panel de Maple (fase 9). Es opcional: si falta alguna
// variable, la web arranca igual y /panel avisa de que no está disponible, en
// vez de tumbar el resto de la web.
Object.defineProperty(exports, "__esModule", { value: true });
exports.panelConfig = panelConfig;
exports.inviteUrl = inviteUrl;
const REQUIRED = ['DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET', 'PANEL_REDIRECT_URI', 'URI_DBBOT'];
let warned = false;
function panelConfig() {
    const missing = REQUIRED.filter((name) => !process.env[name]?.trim());
    if (missing.length > 0) {
        if (!warned) {
            console.warn(`[web:panel] Panel desactivado; faltan: ${missing.join(', ')}`);
            warned = true;
        }
        return null;
    }
    return {
        clientId: process.env.DISCORD_CLIENT_ID.trim(),
        clientSecret: process.env.DISCORD_CLIENT_SECRET.trim(),
        redirectUri: process.env.PANEL_REDIRECT_URI.trim(),
        botDatabaseUri: process.env.URI_DBBOT.trim()
    };
}
// Invitación con el servidor ya elegido, para el botón «Invitar» de la lista.
function inviteUrl(clientId, guildId) {
    const params = new URLSearchParams({
        client_id: clientId,
        permissions: '1477740719158',
        integration_type: '0',
        scope: 'applications.commands bot',
        guild_id: guildId,
        disable_guild_select: 'true'
    });
    return `https://discord.com/oauth2/authorize?${params}`;
}
