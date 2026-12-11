"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const discord_js_1 = require("discord.js");
const guild_snapshot_1 = require("../structs/guild_snapshot");
// Solo importan los permisos: pueden cambiar lo que Maple ve o puede hacer.
const event = {
    name: discord_js_1.Events.GuildRoleUpdate,
    async exec(oldRole, role) {
        if (!oldRole.permissions.equals(role.permissions))
            (0, guild_snapshot_1.scheduleSave)(role.guild);
    }
};
exports.default = event;
