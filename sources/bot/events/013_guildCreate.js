"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const discord_js_1 = require("discord.js");
const guild_snapshot_1 = require("../structs/guild_snapshot");
// Maple entra en un servidor: el panel web ya puede mostrarlo como configurable.
const event = {
    name: discord_js_1.Events.GuildCreate,
    async exec(guild) {
        // Forzado: la limpieza pudo borrar su foto sin que esta shard lo sepa.
        await (0, guild_snapshot_1.saveGuild)(guild, true);
    }
};
exports.default = event;
