"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.guildSnapshotSchema = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
/**
 * Foto mínima de cada servidor donde está Maple, para el panel web (fase 9).
 *
 * La web no tiene BOT_TOKEN y no puede preguntarle a Discord dónde está el bot,
 * así que cada shard escribe aquí sus servidores y la web solo lee. Guarda lo
 * justo para listar y reconocer un servidor (id, nombre e icono) y para elegir
 * canal: los de texto que Maple puede ver. Los demás no se guardan.
 */
const guild_snapshot_schema = new mongoose_1.default.Schema({
    guildId: {
        type: String,
        required: true,
        unique: true
    },
    name: {
        type: String,
        required: true
    },
    // Hash del icono de Discord, o null si el servidor no tiene.
    icon: {
        type: String,
        default: null
    },
    channels: {
        type: [{
                _id: false,
                id: String,
                name: String,
                category: { type: String, default: null },
                // Si @everyone lo ve. A quien no es administrador solo se le enseñan estos.
                everyone: Boolean,
                // Permisos que le faltan a Maple, de los que usa una bienvenida.
                missing: [String]
            }],
        // Sin valor por defecto: distingue «aún sin sincronizar» de «sin canales».
        default: undefined
    }
}, {
    timestamps: { createdAt: false, updatedAt: true },
    collection: 'guildsnapshots'
});
exports.guildSnapshotSchema = guild_snapshot_schema;
