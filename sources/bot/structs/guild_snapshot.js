"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncShardGuilds = syncShardGuilds;
exports.scheduleSave = scheduleSave;
exports.saveGuild = saveGuild;
exports.removeGuild = removeGuild;
exports.startSnapshotCleanup = startSnapshotCleanup;
const crypto_1 = require("crypto");
const discord_js_1 = require("discord.js");
const GuildSnapshot_1 = __importDefault(require("../../shared/bot/models/GuildSnapshot"));
const notifications_1 = require("../../shared/bot/notifications");
// Mantiene la foto de servidores que lee el panel web (shared/bot/models/GuildSnapshot.ts).
// Nada de aquí debe tumbar una shard: cada función atrapa sus errores.
const CLEANUP_INTERVAL_MS = 30 * 60 * 1000;
const CLEANUP_FIRST_DELAY_MS = 10 * 60 * 1000;
const SAVE_DELAY_MS = 5_000;
const BATCH_SIZE = 100;
const CHECKED_PERMISSIONS = [...new Set(Object.values(notifications_1.REQUIRED_PERMISSIONS).flat())];
// Guardados pendientes y huella de lo último escrito, para no repetir escrituras.
const pending = new Map();
const written = new Map();
/** Canales de texto que Maple puede ver, en el orden en que los muestra Discord. */
function channelsOf(guild, me) {
    // Los canales sin categoría van antes que cualquier categoría.
    const key = (channel) => [channel.parent ? channel.parent.rawPosition : -1, channel.rawPosition];
    return [...guild.channels.cache.values()]
        .filter((channel) => channel.type === discord_js_1.ChannelType.GuildText)
        .filter((channel) => channel.permissionsFor(me).has(discord_js_1.PermissionFlagsBits.ViewChannel))
        .sort((a, b) => key(a)[0] - key(b)[0] || key(a)[1] - key(b)[1] || a.id.localeCompare(b.id))
        .map((channel) => {
        const permissions = channel.permissionsFor(me);
        return {
            id: channel.id,
            name: channel.name,
            category: channel.parent?.name ?? null,
            everyone: channel.permissionsFor(guild.roles.everyone).has(discord_js_1.PermissionFlagsBits.ViewChannel),
            missing: CHECKED_PERMISSIONS.filter((permission) => !permissions.has(permission))
        };
    });
}
function snapshotOf(guild) {
    const me = guild.members.me;
    // Sin el miembro de Maple no se pueden calcular permisos: se conserva lo que hubiera.
    // Con Partials.GuildMember, si falta, discord.js inventa uno incompleto y sin roles.
    return { name: guild.name, icon: guild.icon ?? null, ...(me && !me.partial ? { channels: channelsOf(guild, me) } : {}) };
}
const fingerprint = (snapshot) => (0, crypto_1.createHash)('sha1').update(JSON.stringify(snapshot)).digest('base64');
/** Al arrancar, cada shard escribe todos sus servidores de una vez. */
async function syncShardGuilds(client) {
    const guilds = [...client.guilds.cache.values()].filter((guild) => guild.available);
    if (guilds.length === 0)
        return;
    for (let start = 0; start < guilds.length; start += BATCH_SIZE) {
        try {
            const batch = guilds.slice(start, start + BATCH_SIZE).map((guild) => ({ guildId: guild.id, snapshot: snapshotOf(guild) }));
            await GuildSnapshot_1.default.bulkWrite(batch.map(({ guildId, snapshot }) => ({
                updateOne: { filter: { guildId }, update: { $set: snapshot }, upsert: true }
            })), { ordered: false });
            for (const { guildId, snapshot } of batch)
                written.set(guildId, fingerprint(snapshot));
        }
        catch (error) {
            console.error('[GuildSnapshot:ERR] No se pudo sincronizar la foto de servidores:', error);
        }
    }
}
/**
 * Canales, roles o permisos que cambian. Reordenar canales dispara decenas de
 * eventos seguidos: se agrupan en una sola escritura, con lo que haya al final.
 */
function scheduleSave(guild) {
    if (pending.has(guild.id))
        return;
    pending.set(guild.id, setTimeout(() => {
        pending.delete(guild.id);
        void saveGuild(guild);
    }, SAVE_DELAY_MS).unref());
}
/** Entrada en un servidor o cambio en sus datos. No escribe si no cambió nada. */
async function saveGuild(guild, force = false) {
    // Maple pudo salir mientras el guardado esperaba.
    if (!guild.available || !guild.client.guilds.cache.has(guild.id))
        return;
    try {
        const snapshot = snapshotOf(guild);
        const hash = fingerprint(snapshot);
        if (!force && written.get(guild.id) === hash)
            return;
        await GuildSnapshot_1.default.updateOne({ guildId: guild.id }, { $set: snapshot }, { upsert: true });
        written.set(guild.id, hash);
    }
    catch (error) {
        console.error('[GuildSnapshot:ERR] No se pudo guardar el servidor', guild.id, error);
    }
}
/** Maple salió del servidor (o la echaron). */
async function removeGuild(guildId) {
    clearTimeout(pending.get(guildId));
    pending.delete(guildId);
    written.delete(guildId);
    try {
        await GuildSnapshot_1.default.deleteOne({ guildId });
    }
    catch (error) {
        console.error('[GuildSnapshot:ERR] No se pudo quitar el servidor', guildId, error);
    }
}
/**
 * Red de seguridad para las salidas que se pierden (un `guildDelete` mientras
 * el bot estaba apagado). Solo la shard 0 la ejecuta, cada 30 min, y solo
 * borra si todas las shards respondieron: con una lista incompleta borraría
 * servidores donde Maple sigue estando.
 */
function startSnapshotCleanup(client) {
    const shardIds = client.shard?.ids ?? [0];
    if (!shardIds.includes(0))
        return;
    const cleanup = async () => {
        try {
            let ids;
            if (client.shard) {
                // Una respuesta por shard; falla si alguna no está lista.
                const perShard = await client.shard.broadcastEval((c) => [...c.guilds.cache.keys()]);
                if (perShard.length !== client.shard.count)
                    return;
                ids = perShard.flat();
            }
            else {
                ids = [...client.guilds.cache.keys()];
            }
            if (ids.length === 0)
                return;
            await GuildSnapshot_1.default.deleteMany({ guildId: { $nin: ids } });
        }
        catch (error) {
            // Una shard aún arrancando hace fallar la consulta: se reintenta en la próxima vuelta.
            console.error('[GuildSnapshot:ERR] No se pudo limpiar la foto de servidores:', error);
        }
    };
    setTimeout(() => {
        void cleanup();
        setInterval(() => void cleanup(), CLEANUP_INTERVAL_MS);
    }, CLEANUP_FIRST_DELAY_MS);
}
