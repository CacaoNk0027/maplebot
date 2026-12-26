"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LOG_PERMISSIONS = void 0;
exports.loadLogs = loadLogs;
exports.fingerprint = fingerprint;
exports.formOf = formOf;
exports.readForm = readForm;
exports.missingPermissions = missingPermissions;
exports.validate = validate;
exports.saveLogs = saveLogs;
exports.logCatalog = logCatalog;
const crypto_1 = __importDefault(require("crypto"));
const es_ES_json_1 = __importDefault(require("../../shared/bot/locales/es-ES.json"));
const log_events_1 = require("../../shared/config/log_events");
const logs_1 = require("../../shared/bot/schemas/logs");
const notifications_1 = require("./notifications");
/** Lo que usa el bot para enviar un registro: lo mismo que comprueba log_dispatch.ts. */
exports.LOG_PERMISSIONS = ['ViewChannel', 'SendMessages', 'EmbedLinks'];
const PERMISSION_NAMES = {
    ViewChannel: 'Ver canal',
    SendMessages: 'Enviar mensajes',
    EmbedLinks: 'Insertar enlaces'
};
/**
 * Los campos guardados, con la ruta que tienen en Mongo. La huella y la condición
 * de la escritura se hacen sobre todos: también los de la configuración vieja de
 * AutoMod, que cambia lo que se ve aunque nadie la toque desde el panel.
 */
const FIELDS = [
    'channel', 'automod.channel', 'automod.executions', 'automod.rules',
    ...log_events_1.LOG_EVENT_KEYS.flatMap((key) => [`events.${(0, logs_1.storageKey)(key)}.enabled`, `events.${(0, logs_1.storageKey)(key)}.channel`])
];
const read = (document, path) => path.split('.').reduce((value, key) => value?.[key], document) ?? null;
async function loadLogs(models, guildId) {
    const guild = await models.Guild.findOne({ guildId }).select('logs').lean();
    const document = guild?.logs ? await models.Logs.findById(guild.logs).lean() : null;
    if (!document)
        return null;
    return { id: document._id, raw: document, fields: Object.fromEntries(FIELDS.map((field) => [field, read(document, field)])) };
}
/** Identifica lo que había al abrir la página, para no pisar a otro administrador. */
function fingerprint(stored) {
    return stored ? crypto_1.default.createHash('sha256').update(JSON.stringify(FIELDS.map((field) => stored.fields[field]))).digest('hex') : 'none';
}
function formOf(stored) {
    const settings = (0, logs_1.settingsOf)(stored?.raw ?? {});
    const events = {};
    for (const key of log_events_1.LOG_EVENT_KEYS) {
        events[key] = { enabled: settings.events[key].enabled, channel: settings.events[key].channel ?? '' };
    }
    return { defaultChannel: settings.defaultChannel ?? '', events };
}
/**
 * Lee el formulario sin fiarse de nada. Los nombres van con dos puntos
 * (`enabled:message.delete`) porque el parser no interpreta ese carácter.
 */
function readForm(body) {
    const text = (name) => (typeof body?.[name] === 'string' ? body[name] : '').trim();
    const events = {};
    for (const key of log_events_1.LOG_EVENT_KEYS) {
        // Una casilla sin marcar no se envía.
        events[key] = { enabled: body?.[`enabled:${key}`] === 'on', channel: text(`channel:${key}`) };
    }
    return { defaultChannel: text('defaultChannel'), events };
}
function missingPermissions(channel) {
    return exports.LOG_PERMISSIONS.filter((permission) => channel.missing.includes(permission)).map((permission) => PERMISSION_NAMES[permission]);
}
/**
 * Un canal se valida solo si cambia: el que ya estaba se conserva aunque este
 * usuario no lo vea, o aunque Maple haya perdido permisos ahí, para que eso no
 * impida guardar lo demás. El panel ya avisa de esos canales al pintarlos.
 */
function checkChannel(field, chosen, before, channels, isAdmin) {
    if (!chosen || chosen === before)
        return null;
    const channel = (0, notifications_1.visibleChannels)(channels, isAdmin).find(({ id }) => id === chosen);
    if (!channel)
        return { field, text: 'Ese canal ya no existe o Maple no puede verlo. Elige otro.' };
    const missing = missingPermissions(channel);
    return missing.length > 0 ? { field, text: `A Maple le faltan permisos en ese canal: ${missing.join(', ')}. Dáselos en Discord o elige otro.` } : null;
}
/** Devuelve el campo y el motivo por el que no se puede guardar, o null si todo vale. */
function validate(form, stored, channels, isAdmin) {
    const before = formOf(stored);
    const problem = checkChannel('defaultChannel', form.defaultChannel, before.defaultChannel, channels, isAdmin);
    if (problem)
        return problem;
    for (const key of log_events_1.LOG_EVENT_KEYS) {
        const eventProblem = checkChannel(`channel:${key}`, form.events[key].channel, before.events[key].channel, channels, isAdmin);
        if (eventProblem)
            return eventProblem;
    }
    return null;
}
function sameForm(a, b) {
    return a.defaultChannel === b.defaultChannel
        && log_events_1.LOG_EVENT_KEYS.every((key) => a.events[key].enabled === b.events[key].enabled && a.events[key].channel === b.events[key].channel);
}
/**
 * Guarda solo si en la base sigue lo que había al abrir la página. La condición va
 * en la propia escritura: si otro administrador guarda a la vez, no coincide.
 */
async function saveLogs(models, guildId, form, expected) {
    let current = await loadLogs(models, guildId);
    if (fingerprint(current) !== expected)
        return 'conflict';
    if (sameForm(form, formOf(current)))
        return 'unchanged';
    if (!current) {
        await models.Logs.ensureForGuild(guildId);
        current = await loadLogs(models, guildId);
        if (!current)
            throw new Error(`No se pudo preparar los registros en ${guildId}`);
        // Entretanto otra persona pudo crearlos y guardar: solo vale si están recién creados.
        const fresh = new models.Logs().toObject({ flattenMaps: true });
        if (!FIELDS.every((field) => current.fields[field] === read(fresh, field)))
            return 'conflict';
    }
    const changes = { channel: form.defaultChannel || null };
    // Se escriben todos los eventos: así el bot ya no aplica los valores por defecto
    // de «canal estrenado» sobre lo que se eligió aquí.
    for (const key of log_events_1.LOG_EVENT_KEYS) {
        changes[`events.${(0, logs_1.storageKey)(key)}`] = { enabled: form.events[key].enabled, channel: form.events[key].channel || null };
    }
    // Lo de AutoMod viejo ya va trasladado en los valores de arriba.
    if ((0, logs_1.hasLegacy)(current.raw))
        changes.automod = { ...logs_1.LEGACY_CLEARED };
    // Directo a la colección: las rutas de la condición entran en un Map, y Mongoose
    // podría descartar o convertir alguna al preparar la consulta. Lo que se escribe
    // ya está validado arriba y tiene la forma exacta del esquema.
    const result = await models.Logs.collection.updateOne({ _id: current.id, ...current.fields }, { $set: changes });
    return result.matchedCount === 0 ? 'conflict' : 'saved';
}
const locale = es_ES_json_1.default;
/** Eventos agrupados por categoría, con los nombres que usa el bot. */
function logCatalog() {
    return log_events_1.LOG_CATEGORIES.map((category) => ({
        label: locale[(0, log_events_1.categoryLabelKey)(category)] ?? category,
        events: (0, log_events_1.eventsByCategory)(category).map((key) => ({
            key,
            label: locale[(0, log_events_1.eventLabelKey)(key)] ?? key,
            hint: locale[(0, log_events_1.eventHintKey)(key)] ?? '',
            needsMessageContent: Boolean(log_events_1.LOG_EVENTS[key].needsMessageContent)
        }))
    }));
}
