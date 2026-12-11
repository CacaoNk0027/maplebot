"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const discord_js_1 = require("discord.js");
const guild_snapshot_1 = require("../structs/guild_snapshot");
// Cambio de nombre o icono: el panel web lo muestra al momento.
const event = {
    name: discord_js_1.Events.GuildUpdate,
    async exec(oldGuild, newGuild) {
        if (oldGuild.name === newGuild.name && oldGuild.icon === newGuild.icon)
            return;
        await (0, guild_snapshot_1.saveGuild)(newGuild);
    }
};
exports.default = event;
