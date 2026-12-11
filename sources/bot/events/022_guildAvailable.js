"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const discord_js_1 = require("discord.js");
const guild_snapshot_1 = require("../structs/guild_snapshot");
// Un servidor que no estaba disponible al arrancar se quedó fuera de la foto.
const event = {
    name: discord_js_1.Events.GuildAvailable,
    async exec(guild) {
        (0, guild_snapshot_1.scheduleSave)(guild);
    }
};
exports.default = event;
