"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const discord_js_1 = require("discord.js");
const guild_snapshot_1 = require("../structs/guild_snapshot");
const ready = {
    name: discord_js_1.Events.ClientReady,
    once: true,
    async exec(client) {
        try {
            console.info('[Session] => Iniciando como:', client.user?.username);
        }
        catch (error) {
            console.error('Error en evento ready:', error);
        }
        // Foto de servidores para el panel web. Atrapa sus propios errores.
        await (0, guild_snapshot_1.syncShardGuilds)(client);
        (0, guild_snapshot_1.startSnapshotCleanup)(client);
    }
};
exports.default = ready;
