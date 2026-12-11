"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const guild_1 = require("../schemas/guild");
const Guild = mongoose_1.default.model('Guild', guild_1.guildSchema);
exports.default = Guild;
