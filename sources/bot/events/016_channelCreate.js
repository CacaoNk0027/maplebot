"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const discord_js_1 = require("discord.js");
const guild_snapshot_1 = require("../structs/guild_snapshot");
// Canal nuevo: entra en la foto que usa el panel web.
const event = {
    name: discord_js_1.Events.ChannelCreate,
    async exec(channel) {
        (0, guild_snapshot_1.scheduleSave)(channel.guild);
    }
};
exports.default = event;
