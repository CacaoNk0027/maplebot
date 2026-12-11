"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const discord_js_1 = require("discord.js");
const guild_snapshot_1 = require("../structs/guild_snapshot");
// Nombre, categoría, posición o permisos de un canal.
const event = {
    name: discord_js_1.Events.ChannelUpdate,
    async exec(_old, channel) {
        if ('guild' in channel)
            (0, guild_snapshot_1.scheduleSave)(channel.guild);
    }
};
exports.default = event;
