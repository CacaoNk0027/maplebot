"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const discord_js_1 = require("discord.js");
const guild_snapshot_1 = require("../structs/guild_snapshot");
// Perder un rol puede quitarle permisos a Maple.
const event = {
    name: discord_js_1.Events.GuildRoleDelete,
    async exec(role) {
        (0, guild_snapshot_1.scheduleSave)(role.guild);
    }
};
exports.default = event;
