"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultTexts = defaultTexts;
exports.loadNotification = loadNotification;
exports.fingerprint = fingerprint;
exports.formOf = formOf;
exports.readForm = readForm;
exports.visibleChannels = visibleChannels;
exports.missingPermissions = missingPermissions;
exports.validate = validate;
exports.saveNotification = saveNotification;
const crypto_1 = __importDefault(require("crypto"));
const es_ES_json_1 = __importDefault(require("../../shared/bot/locales/es-ES.json"));
const en_US_json_1 = __importDefault(require("../../shared/bot/locales/en-US.json"));
const notifications_1 = require("../../shared/bot/notifications");
const FIELDS = [
    'enabled', 'channel', 'messageType', 'title', 'description', 'message', 'background.type', 'background.value',
    'colors.title', 'colors.description', 'colors.border'
];
const COLORS = [
    ['titleColor', 'colors.title', notifications_1.NOTIFICATION_DEFAULTS.title],
    ['descriptionColor', 'colors.description', notifications_1.NOTIFICATION_DEFAULTS.description],
    ['borderColor', 'colors.border', notifications_1.NOTIFICATION_DEFAULTS.border]
];
const PERMISSION_NAMES = {
    ViewChannel: 'Ver canal',
    SendMessages: 'Enviar mensajes',
    EmbedLinks: 'Insertar enlaces',
    AttachFiles: 'Adjuntar archivos'
};
function defaultTexts(kind, language) {
    const locale = (language === 'en-US' ? en_US_json_1.default : es_ES_json_1.default);
    const read = (key) => locale[`system.004.${kind}.default.${key}`];
    return { title: read('title'), description: read('description'), message: read('message') };
}
async function loadNotification(models, kind, guildId) {
    const guild = await models.Guild.findOne({ guildId }).select(kind).lean();
    const document = guild?.[kind] ? await models[kind].findById(guild[kind]).lean() : null;
    if (!document)
        return null;
    const stored = Object.fromEntries(FIELDS.map((field) => [
        field, field.split('.').reduce((value, key) => value?.[key], document) ?? null
    ]));
    return { id: document._id, stored };
}
/** Identifica lo que había al abrir la página, para no pisar a otro administrador. */
function fingerprint(stored) {
    return stored ? crypto_1.default.createHash('sha256').update(JSON.stringify(FIELDS.map((field) => stored[field]))).digest('hex') : 'none';
}
function formOf(stored) {
    const image = stored?.['background.type'] === 'image';
    return {
        // Ausente equivale a activada, como en el bot.
        enabled: stored?.enabled !== false,
        channel: stored?.channel ?? '',
        messageType: stored?.messageType ?? 'message',
        title: stored?.title ?? '',
        description: stored?.description ?? '',
        message: stored?.message ?? '',
        backgroundType: image ? 'image' : 'color',
        backgroundColor: (!image && (0, notifications_1.normalizeHexColor)(stored?.['background.value'])) || notifications_1.NOTIFICATION_DEFAULTS.background,
        backgroundImage: image ? stored?.['background.value'] ?? '' : '',
        titleColor: (0, notifications_1.normalizeHexColor)(stored?.['colors.title']) ?? notifications_1.NOTIFICATION_DEFAULTS.title,
        descriptionColor: (0, notifications_1.normalizeHexColor)(stored?.['colors.description']) ?? notifications_1.NOTIFICATION_DEFAULTS.description,
        borderColor: (0, notifications_1.normalizeHexColor)(stored?.['colors.border']) ?? notifications_1.NOTIFICATION_DEFAULTS.border
    };
}
/** Lee el formulario sin fiarse de nada: todo acaba siendo texto o un valor conocido. */
function readForm(body) {
    // Un formulario envía los saltos de línea como \r\n; el navegador los cuenta como uno.
    const read = (name) => (typeof body?.[name] === 'string' ? body[name] : '').replace(/\r\n?/g, '\n').trim();
    return {
        // Una casilla sin marcar no se envía.
        enabled: body?.enabled === 'on',
        channel: read('channel'),
        messageType: read('messageType'),
        title: read('title'),
        description: read('description'),
        message: read('message'),
        backgroundType: read('backgroundType'),
        backgroundColor: read('backgroundColor'),
        backgroundImage: read('backgroundImage'),
        titleColor: read('titleColor'),
        descriptionColor: read('descriptionColor'),
        borderColor: read('borderColor')
    };
}
/**
 * Canales que se le pueden enseñar a este usuario. Discord no nos dice qué canales
 * ve cada uno, así que a quien solo tiene «Gestionar servidor» se le muestran los
 * que ve todo el mundo; si no, el panel filtraría nombres de canales privados.
 */
function visibleChannels(channels, isAdmin) {
    return isAdmin ? channels : channels.filter((channel) => channel.everyone);
}
function missingPermissions(channel, type) {
    return notifications_1.REQUIRED_PERMISSIONS[type].filter((permission) => channel.missing.includes(permission)).map((permission) => PERMISSION_NAMES[permission]);
}
/** Devuelve el campo y el motivo por el que no se puede guardar, o null si todo vale. */
function validate(form, stored, channels, isAdmin) {
    const problem = (field, text) => ({ field, text });
    if (!Object.hasOwn(notifications_1.REQUIRED_PERMISSIONS, form.messageType))
        return problem('messageType', 'Ese formato no está disponible. Elige otro.');
    for (const [name, label] of [['title', 'El título'], ['description', 'La descripción'], ['message', 'El mensaje']]) {
        if (form[name].length > notifications_1.NOTIFICATION_LIMITS[name])
            return problem(name, `${label} admite ${notifications_1.NOTIFICATION_LIMITS[name]} caracteres como máximo.`);
    }
    if (form.backgroundType === 'image') {
        if (form.backgroundImage.length > notifications_1.NOTIFICATION_LIMITS.imageUrl || !(0, notifications_1.isSafeNotificationImageUrl)(form.backgroundImage)) {
            return problem('backgroundImage', 'La imagen de fondo debe ser un enlace HTTPS de Discord (cdn.discordapp.com o media.discordapp.net).');
        }
    }
    else if (form.backgroundType !== 'color')
        return problem('backgroundType', 'Ese tipo de fondo no está disponible. Elige otro.');
    for (const name of ['backgroundColor', 'titleColor', 'descriptionColor', 'borderColor']) {
        if (!(0, notifications_1.isHexColor)(form[name]))
            return problem(name, 'Los colores deben tener el formato #RRGGBB.');
    }
    if (!form.channel)
        return stored?.channel ? problem('channel', 'Elige un canal de la lista.') : null;
    // Desactivada y con el canal de antes, no se exige que siga sirviendo: si se borró o Maple
    // perdió permisos, desactivarla es justo lo que hay que poder hacer. Activarla lo revalida.
    if (!form.enabled && form.channel === stored?.channel)
        return null;
    // El canal que ya estaba configurado se puede conservar aunque este usuario no lo vea en la lista.
    const allowed = form.channel === stored?.channel ? channels : visibleChannels(channels, isAdmin);
    const channel = allowed.find(({ id }) => id === form.channel);
    if (!channel)
        return problem('channel', 'Ese canal ya no existe o Maple no puede verlo. Elige otro.');
    const missing = missingPermissions(channel, form.messageType);
    return missing.length > 0 ? problem('channel', `A Maple le faltan permisos en ese canal: ${missing.join(', ')}. Dáselos en Discord o elige otro.`) : null;
}
/** Valores que se escriben. Lo que el formulario no cambió se queda exactamente como estaba. */
function valuesOf(form, stored) {
    const before = formOf(stored);
    // Un color antiguo (#RGB o con transparencia) solo se convierte si se edita.
    const keep = (changed, field, value) => changed ? value : stored[field] ?? value;
    const backgroundChanged = form.backgroundType !== before.backgroundType
        || (form.backgroundType === 'image'
            ? form.backgroundImage !== before.backgroundImage
            : form.backgroundColor.toLowerCase() !== before.backgroundColor.toLowerCase());
    const values = {
        // Sin tocar la casilla se conserva el valor, también la ausencia de los documentos viejos.
        enabled: form.enabled === (stored.enabled !== false) ? stored.enabled : form.enabled,
        channel: form.channel || null,
        messageType: form.messageType,
        title: form.title || null,
        description: form.description || null,
        message: form.message || null,
        'background.type': form.backgroundType,
        'background.value': keep(backgroundChanged, 'background.value', form.backgroundType === 'image' ? form.backgroundImage : form.backgroundColor)
    };
    for (const [name, field] of COLORS) {
        values[field] = keep(form[name].toLowerCase() !== before[name].toLowerCase(), field, form[name]);
    }
    return values;
}
/**
 * Guarda solo si en la base sigue lo que había al abrir la página. La condición va
 * en la propia escritura: si otro administrador guarda a la vez, no coincide.
 */
async function saveNotification(models, kind, guildId, form, expected) {
    let current = await loadNotification(models, kind, guildId);
    if (fingerprint(current?.stored ?? null) !== expected)
        return 'conflict';
    if (!current) {
        await models[kind].ensureForGuild(guildId);
        current = await loadNotification(models, kind, guildId);
        if (!current)
            throw new Error(`No se pudo preparar ${kind} en ${guildId}`);
        // Entretanto otra persona pudo crearla y guardar: solo vale si está recién creada.
        const fresh = new models[kind]().toObject();
        const isFresh = FIELDS.every((field) => current.stored[field] === (field.split('.').reduce((value, key) => value?.[key], fresh) ?? null));
        if (!isFresh)
            return 'conflict';
    }
    const { id, stored } = current;
    const values = valuesOf(form, stored);
    if (FIELDS.every((field) => values[field] === stored[field]))
        return 'unchanged';
    const unchanged = Object.fromEntries(FIELDS.map((field) => [field, stored[field]]));
    // Sin tocar la casilla, `enabled` no se escribe: en un documento antiguo $set lo crearía a null.
    const { enabled, ...rest } = values;
    const changes = enabled === stored.enabled ? rest : values;
    const result = await models[kind].updateOne({ _id: id, ...unchanged }, { $set: changes }, { runValidators: true });
    return result.matchedCount === 0 ? 'conflict' : 'saved';
}
