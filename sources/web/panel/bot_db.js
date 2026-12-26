"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.botModels = botModels;
const mongoose_1 = __importDefault(require("mongoose"));
const guild_1 = require("../../shared/bot/schemas/guild");
const guild_snapshot_1 = require("../../shared/bot/schemas/guild_snapshot");
const notification_1 = require("../../shared/bot/schemas/notification");
const logs_1 = require("../../shared/bot/schemas/logs");
// Segunda conexión de la web, a la base del bot (URI_DBBOT). La conexión por
// defecto de la web es la de NeeKuro, y las dos bases tienen modelos con el
// mismo nombre (Action), así que los del bot viven solo en esta conexión. Se
// importan los esquemas y nunca los modelos, que se registrarían en la otra.
// Se abre la primera vez que alguien usa el panel.
let connection = null;
function botConnection(uri) {
    if (!connection) {
        // Las colecciones y los índices son cosa del bot.
        connection = mongoose_1.default.createConnection(uri, { autoCreate: false, autoIndex: false });
        connection.on('error', (error) => console.error('[web:panel] Error en la conexión a la base del bot:', error));
    }
    return connection;
}
function botModels(uri) {
    const db = botConnection(uri);
    const notification = (name, schema) => (db.models[name] ?? db.model(name, schema));
    return {
        Guild: db.models.Guild ?? db.model('Guild', guild_1.guildSchema),
        GuildSnapshot: db.models.GuildSnapshot ?? db.model('GuildSnapshot', guild_snapshot_1.guildSnapshotSchema),
        welcome: notification('Welcome', notification_1.welcomeSchema),
        farewell: notification('Farewell', notification_1.farewellSchema),
        Logs: (db.models.Logs ?? db.model('Logs', logs_1.logsSchema))
    };
}
