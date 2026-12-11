"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const discord_js_1 = require("discord.js");
const guild_snapshot_1 = require("../structs/guild_snapshot");
// Maple sale del servidor. Si el servidor solo dejó de estar disponible (una
// caída de Discord), Maple sigue dentro y no se toca la foto.
const event = {
    name: discord_js_1.Events.GuildDelete,
    async exec(guild) {
        if (!guild.available)
            return;
        await (0, guild_snapshot_1.removeGuild)(guild.id);
    }
};
exports.default = event;
