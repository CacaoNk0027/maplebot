"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.farewellSchema = exports.welcomeSchema = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const hex_color_regex_1 = __importDefault(require("hex-color-regex"));
// El modelo Guild de la misma conexión: en el bot la de por defecto, en la web la segunda.
const guildModel = (db) => db.model('Guild');
const messageTypes = ['embed', 'image', 'message'];
const createSchema = (kind) => new mongoose_1.default.Schema({
    enabled: { type: Boolean, default: true },
    channel: { type: String, default: null },
    messageType: { type: String, enum: messageTypes, default: 'message' },
    title: { type: String, default: null, trim: true, maxlength: 40 },
    description: { type: String, default: null, trim: true, maxlength: 60 },
    message: { type: String, default: null, trim: true, maxlength: 400 },
    background: {
        type: { type: String, enum: ['color', 'image'], default: 'color' },
        value: { type: String, default: '#1a1d1f' }
    },
    colors: {
        title: {
            type: String,
            default: '#FFFFFF',
            validate: {
                validator: (v) => (0, hex_color_regex_1.default)({ strict: true }).test(v),
                message: (prop) => `${prop.value} no es un color valido`
            }
        },
        description: {
            type: String,
            default: '#99AAB5',
            validate: {
                validator: (v) => (0, hex_color_regex_1.default)({ strict: true }).test(v),
                message: (prop) => `${prop.value} no es un color valido`
            }
        },
        border: {
            type: String,
            default: '#7289DA',
            validate: {
                validator: (v) => (0, hex_color_regex_1.default)({ strict: true }).test(v),
                message: (prop) => `${prop.value} no es un color valido`
            }
        }
    }
}, {
    statics: {
        async getByGuildId(guildId) {
            const guild = await guildModel(this.db).findOne({ guildId });
            if (!guild?.[kind])
                return null;
            return await this.findById(guild[kind]);
        },
        async ensureForGuild(guildId) {
            if (!guildId)
                throw new Error(`Se requiere un servidor para configurar ${kind}.`);
            const session = await this.db.startSession();
            try {
                let result;
                await session.withTransaction(async () => {
                    const guild = await guildModel(this.db).findOneAndUpdate({ guildId }, { $setOnInsert: { guildId } }, { new: true, upsert: true, session });
                    if (guild[kind]) {
                        const existing = await this.findById(guild[kind]).session(session);
                        if (existing) {
                            result = existing;
                            return;
                        }
                    }
                    const notification = new this();
                    await notification.save({ session });
                    guild[kind] = notification.id;
                    await guild.save({ session });
                    result = notification;
                });
                if (!result)
                    throw new Error(`No se pudo preparar la configuración de ${kind}.`);
                return result;
            }
            finally {
                await session.endSession();
            }
        },
        async updateForGuild(guildId, changes) {
            const notification = await this.ensureForGuild(guildId);
            if (typeof changes.enabled === 'boolean')
                notification.enabled = changes.enabled;
            if ('channel' in changes)
                notification.channel = changes.channel;
            if (changes.messageType) {
                if (!messageTypes.includes(changes.messageType)) {
                    throw new Error(`Tipo de mensaje de ${kind} no válido.`);
                }
                notification.messageType = changes.messageType;
            }
            if ('title' in changes)
                notification.title = changes.title;
            if ('description' in changes)
                notification.description = changes.description;
            if ('message' in changes)
                notification.message = changes.message;
            if (changes.background) {
                notification.background = {
                    type: changes.background.type || notification.background?.type || 'color',
                    value: changes.background.value || notification.background?.value || '#1a1d1f'
                };
            }
            if (changes.colors) {
                notification.colors = {
                    title: changes.colors.title || notification.colors?.title || '#FFFFFF',
                    description: changes.colors.description || notification.colors?.description || '#99AAB5',
                    border: changes.colors.border || notification.colors?.border || '#7289DA'
                };
            }
            await notification.save();
            return notification;
        },
        async setEnabled(guildId, enabled) {
            return await this.updateForGuild(guildId, { enabled });
        },
        async setChannel(guildId, channelId) {
            return await this.updateForGuild(guildId, { channel: channelId });
        },
        async setMessageType(guildId, type) {
            return await this.updateForGuild(guildId, { messageType: type });
        },
        async setTitle(guildId, title) {
            return await this.updateForGuild(guildId, { title });
        },
        async setDescription(guildId, description) {
            return await this.updateForGuild(guildId, { description });
        },
        async setMessage(guildId, message) {
            return await this.updateForGuild(guildId, { message });
        },
        async setBackground(guildId, type, value) {
            return await this.updateForGuild(guildId, { background: { type, value } });
        },
        async setColors(guildId, colors) {
            return await this.updateForGuild(guildId, { colors });
        },
        async migrateMessageTypes(defaultType = 'message') {
            const result = await this.updateMany({ messageType: { $exists: false } }, { $set: { messageType: defaultType } });
            return result.modifiedCount;
        }
    }
});
exports.welcomeSchema = createSchema('welcome');
exports.farewellSchema = createSchema('farewell');
