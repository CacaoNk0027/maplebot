"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const discord_js_1 = require("discord.js");
const guild_snapshot_1 = require("../structs/guild_snapshot");
// Canal borrado: sale de la foto que usa el panel web.
const event = {
    name: discord_js_1.Events.ChannelDelete,
    async exec(channel) {
        if ('guild' in channel)
            (0, guild_snapshot_1.scheduleSave)(channel.guild);
    }
};
exports.default = event;
