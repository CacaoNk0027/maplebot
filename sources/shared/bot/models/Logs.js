"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
// El esquema busca el modelo Guild en su conexión: tiene que estar registrado.
require("./Guild");
const logs_1 = require("../schemas/logs");
const Logs = mongoose_1.default.model('Logs', logs_1.logsSchema);
exports.default = Logs;
