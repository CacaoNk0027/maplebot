"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const guild_snapshot_1 = require("../schemas/guild_snapshot");
const GuildSnapshot = mongoose_1.default.model('GuildSnapshot', guild_snapshot_1.guildSnapshotSchema);
exports.default = GuildSnapshot;
