"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const discord_js_1 = require("discord.js");
const guild_snapshot_1 = require("../structs/guild_snapshot");
// Solo interesa Maple: sus roles deciden qué canales ve.
const event = {
    name: discord_js_1.Events.GuildMemberUpdate,
    async exec(_old, member) {
        if (member.id === member.client.user.id)
            (0, guild_snapshot_1.scheduleSave)(member.guild);
    }
};
exports.default = event;
