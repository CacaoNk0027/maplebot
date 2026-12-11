"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getNotificationConfig = getNotificationConfig;
exports.showNotificationConfiguration = showNotificationConfiguration;
exports.showNotificationPreview = showNotificationPreview;
exports.renderNotificationTemplate = renderNotificationTemplate;
exports.buildNotificationPayload = buildNotificationPayload;
exports.sendConfiguredNotification = sendConfiguredNotification;
exports.notificationChannelMissingPermissions = notificationChannelMissingPermissions;
exports.showNotificationModal = showNotificationModal;
exports.handleNotificationModal = handleNotificationModal;
const discord_js_1 = require("discord.js");
const neekuro_1 = __importDefault(require("neekuro"));
const Welcome_1 = __importDefault(require("../../shared/bot/models/Welcome"));
const Farewell_1 = __importDefault(require("../../shared/bot/models/Farewell"));
const config_1 = require("./config");
const notifications_1 = require("../../shared/bot/notifications");
const menuIds = {
    welcome: 'menu.004',
    farewell: 'menu.005'
};
const modalIds = {
    welcome: {
        type: 'modal.001', channel: 'modal.002', title: 'modal.003', description: 'modal.004',
        message: 'modal.005', background: 'modal.006', colors: 'modal.007'
    },
    farewell: {
        type: 'modal.008', channel: 'modal.009', title: 'modal.010', description: 'modal.011',
        message: 'modal.012', background: 'modal.013', colors: 'modal.014'
    }
};
const actionByValue = {
    '001': 'type',
    '002': 'channel',
    '003': 'title',
    '004': 'description',
    '005': 'message',
    '006': 'background',
    '007': 'colors'
};
/** Opción del menú que activa o desactiva el envío, sin abrir ningún modal. */
const TOGGLE_VALUE = '008';
const notificationCache = new Map();
const NOTIFICATION_CACHE_TTL = 60_000;
async function getNotificationConfig(kind, guildId) {
    const cacheKey = `${kind}:${guildId}`;
    const cached = notificationCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now())
        return cached.value;
    const document = kind === 'welcome'
        ? await Welcome_1.default.getByGuildId(guildId)
        : await Farewell_1.default.getByGuildId(guildId);
    const value = document ? {
        enabled: document.enabled !== false,
        channel: document.channel,
        messageType: document.messageType,
        title: document.title,
        description: document.description,
        message: document.message,
        background: document.background ? { ...document.background } : null,
        colors: document.colors ? { ...document.colors } : null
    } : null;
    notificationCache.set(cacheKey, {
        value,
        expiresAt: Date.now() + NOTIFICATION_CACHE_TTL
    });
    return value;
}
async function showNotificationConfiguration(caller, kind) {
    const locale = await (0, config_1._locale)(caller.guild);
    if (!caller.guild) {
        await (0, config_1.send)(caller, 'warn', (0, config_1.text)(locale, 'system.004.guild_only'), true);
        return;
    }
    const ownerId = caller instanceof discord_js_1.Message ? caller.author.id : caller.user.id;
    const config = await getNotificationConfig(kind, caller.guild.id);
    await respond(caller, configurationPayload(kind, ownerId, config?.enabled ?? true, locale));
}
function configurationPayload(kind, ownerId, enabled, locale) {
    const state = enabled ? 'enabled' : 'disabled';
    const menu = new discord_js_1.StringSelectMenuBuilder()
        .setCustomId(`${menuIds[kind]}:${ownerId}`)
        .setPlaceholder((0, config_1.text)(locale, 'system.004.menu.placeholder'))
        .addOptions(...Object.entries(actionByValue).map(([value, action]) => ({
        label: (0, config_1.text)(locale, `system.004.menu.${action}.label`),
        value,
        description: (0, config_1.text)(locale, `system.004.menu.${action}.description`)
    })), {
        label: (0, config_1.text)(locale, `system.004.menu.toggle.${enabled ? 'disable' : 'enable'}.label`),
        value: TOGGLE_VALUE,
        description: (0, config_1.text)(locale, `system.004.menu.toggle.${enabled ? 'disable' : 'enable'}.description`)
    });
    return {
        embeds: [{
                title: (0, config_1.text)(locale, `system.004.${kind}.menu.title`),
                description: `${(0, config_1.text)(locale, `system.004.${kind}.menu.description`)}\n\n${(0, config_1.text)(locale, `system.004.state.${state}`)}`,
                color: enabled ? discord_js_1.Colors.Blurple : discord_js_1.Colors.Grey
            }],
        components: [new discord_js_1.ActionRowBuilder().addComponents(menu)]
    };
}
/** Activa o desactiva el envío y redibuja el menú con el estado nuevo. */
async function toggleNotification(interaction, kind, locale) {
    if (!interaction.guildId)
        return;
    const model = kind === 'welcome' ? Welcome_1.default : Farewell_1.default;
    // Sin caché: el panel web pudo cambiarlo hace menos de un minuto.
    const current = await model.getByGuildId(interaction.guildId);
    const enabled = current?.enabled === false;
    await model.setEnabled(interaction.guildId, enabled);
    notificationCache.delete(`${kind}:${interaction.guildId}`);
    await interaction.update(configurationPayload(kind, interaction.user.id, enabled, locale));
    if (!enabled)
        await (0, config_1.send)(interaction, 'ok', (0, config_1.text)(locale, `system.004.${kind}.disabled`), true);
    else if (current?.channel)
        await (0, config_1.send)(interaction, 'ok', (0, config_1.text)(locale, `system.004.${kind}.enabled`), true);
    else
        await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, `system.004.${kind}.enabled_no_channel`), true);
}
/** El slash llega ya confirmado (`deferReply`); el comando por prefijo responde al mensaje. */
async function respond(caller, payload) {
    if (!(caller instanceof discord_js_1.Message) && caller.deferred)
        await caller.editReply(payload);
    else
        await caller.reply(payload);
}
async function showNotificationPreview(caller, kind) {
    const locale = await (0, config_1._locale)(caller.guild);
    if (!caller.guild) {
        await (0, config_1.send)(caller, 'warn', (0, config_1.text)(locale, 'system.004.guild_only'), true);
        return;
    }
    const config = await getNotificationConfig(kind, caller.guild.id);
    if (!config) {
        await (0, config_1.send)(caller, 'warn', (0, config_1.text)(locale, `system.004.${kind}.not_configured`), true);
        return;
    }
    const userId = caller instanceof discord_js_1.Message ? caller.author.id : caller.user.id;
    const member = await caller.guild.members.fetch(userId);
    await respond(caller, await buildNotificationPayload(kind, config, member, locale));
    // La prueba funciona igual, para poder revisarla antes de activarla.
    // Con el slash, send() haría editReply y taparía la prueba: va como mensaje aparte.
    if (!config.enabled) {
        const notice = (0, config_1.text)(locale, `system.004.${kind}.preview_disabled`);
        if (caller instanceof discord_js_1.Message)
            await caller.reply({ content: notice, allowedMentions: { parse: [] } });
        else
            await caller.followUp({ content: notice, flags: ['Ephemeral'] });
    }
}
function renderNotificationTemplate(template, member, mentionUser = false) {
    return (0, notifications_1.fillTemplate)(template, {
        user: mentionUser ? `<@${member.id}>` : member.user.username,
        server: member.guild.name,
        memberCount: String(member.guild.memberCount)
    });
}
async function buildNotificationPayload(kind, config, member, locale) {
    const messageType = config.messageType ?? 'message';
    const contentTemplate = config.message ?? (0, config_1.text)(locale, `system.004.${kind}.default.message`);
    const titleTemplate = config.title ?? (0, config_1.text)(locale, `system.004.${kind}.default.title`);
    const descriptionTemplate = config.description ?? (0, config_1.text)(locale, `system.004.${kind}.default.description`);
    const content = renderNotificationTemplate(contentTemplate, member, kind === 'welcome');
    const allowedMentions = kind === 'welcome'
        ? { parse: [], users: [member.id] }
        : { parse: [] };
    if (messageType === 'message') {
        return { content, allowedMentions };
    }
    const background = safeBackground(config.background);
    if (messageType === 'embed') {
        const embed = new discord_js_1.EmbedBuilder()
            .setTitle(renderNotificationTemplate(titleTemplate, member))
            .setAuthor({
            name: member.guild.name,
            iconURL: member.guild.iconURL() ?? undefined
        })
            .setThumbnail(member.user.avatarURL({ forceStatic: false }))
            .setDescription(renderNotificationTemplate(descriptionTemplate, member));
        if (background.type === 'color')
            embed.setColor(((0, notifications_1.normalizeHexColor)(background.value) ?? notifications_1.NOTIFICATION_DEFAULTS.background));
        else
            embed.setImage(background.value);
        return { content, embeds: [embed], allowedMentions };
    }
    const draw = async (type, value) => {
        const image = new neekuro_1.default.Welcome()
            .setLayout('center')
            .setAvatar(member.user.displayAvatarURL({ extension: 'png', size: 512 }), {
            border: config.colors?.border ?? '#7289DA'
        })
            .setTitle(renderNotificationTemplate(titleTemplate, member), {
            text_color: config.colors?.title ?? '#FFFFFF'
        })
            .setDescription(renderNotificationTemplate(descriptionTemplate, member), {
            text_color: config.colors?.description ?? '#99AAB5'
        });
        image.setBackground(type, value);
        return image.build();
    };
    // Los enlaces de adjuntos de Discord caducan: sin esta reserva, un fondo que ya no
    // carga dejaría al servidor sin ninguna bienvenida. La URL no se registra.
    const buffer = await draw(background.type, background.value).catch((error) => {
        if (background.type !== 'image')
            throw error;
        console.warn(`[Notification:${kind}:WARN] No se pudo usar la imagen de fondo (servidor ${member.guild.id}); se envía con el color por defecto.`);
        return draw('color', notifications_1.NOTIFICATION_DEFAULTS.background);
    });
    const attachment = new discord_js_1.AttachmentBuilder(buffer, {
        name: `${kind}.png`,
        description: (0, config_1.text)(locale, `system.004.${kind}.image.description`)
    });
    return { content, files: [attachment], allowedMentions };
}
async function sendConfiguredNotification(kind, member) {
    const config = await getNotificationConfig(kind, member.guild.id);
    if (!config?.channel || !config.enabled)
        return;
    const locale = await (0, config_1._locale)(member.guild);
    const channel = member.guild.channels.cache.get(config.channel)
        ?? await member.guild.channels.fetch(config.channel).catch(() => null);
    if (!channel || channel.type !== discord_js_1.ChannelType.GuildText) {
        console.warn(`[Notification:${kind}:WARN] El canal configurado ya no existe o no es textual (${config.channel}).`);
        return;
    }
    const missingPermissions = notificationChannelMissingPermissions(member.guild, channel, config.messageType);
    if (missingPermissions.length > 0) {
        console.warn(`[Notification:${kind}:WARN] Faltan permisos en #${channel.name}: ${missingPermissions.join(', ')}`);
        return;
    }
    await channel.send(await buildNotificationPayload(kind, config, member, locale));
}
function notificationChannelMissingPermissions(guild, channel, messageType = 'message') {
    const me = guild.members.me;
    if (!me)
        return ['ViewChannel', 'SendMessages'];
    const permissions = channel.permissionsFor(me);
    return notifications_1.REQUIRED_PERMISSIONS[messageType]
        .filter(permission => !permissions?.has(permission));
}
async function showNotificationModal(interaction, kind) {
    const locale = await (0, config_1._locale)(interaction.guild);
    if (!interaction.memberPermissions?.has(discord_js_1.PermissionFlagsBits.ManageGuild)) {
        await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.permission.manage_guild'), true);
        return;
    }
    if (interaction.values[0] === TOGGLE_VALUE) {
        await toggleNotification(interaction, kind, locale);
        return;
    }
    const action = actionByValue[interaction.values[0]];
    if (!action) {
        await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.option.unknown'), true);
        return;
    }
    const modal = createNotificationModal(kind, action, locale);
    await interaction.showModal(modal);
}
async function handleNotificationModal(interaction, kind, action) {
    const locale = await (0, config_1._locale)(interaction.guild);
    try {
        if (!interaction.guildId || !interaction.guild) {
            await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.guild_only'), true);
            return;
        }
        if (!interaction.memberPermissions?.has(discord_js_1.PermissionFlagsBits.ManageGuild)) {
            await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.permission.manage_guild'), true);
            return;
        }
        const baseId = menuIds[kind];
        if (action === 'type') {
            const selected = interaction.fields.getStringSelectValues(`${baseId}.001`)[0];
            const types = { '1': 'embed', '2': 'image', '3': 'message' };
            const messageType = types[selected];
            if (!messageType) {
                await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.type.invalid'), true);
                return;
            }
            const current = await getNotificationConfig(kind, interaction.guildId);
            if (current?.channel) {
                const channel = interaction.guild.channels.cache.get(current.channel)
                    ?? await interaction.guild.channels.fetch(current.channel).catch(() => null);
                if (channel?.type === discord_js_1.ChannelType.GuildText) {
                    const missing = notificationChannelMissingPermissions(interaction.guild, channel, messageType);
                    if (missing.length > 0) {
                        await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.channel.permissions', missing.join(', ')), true);
                        return;
                    }
                }
            }
            await setNotificationValue(kind, interaction.guildId, action, messageType);
            await (0, config_1.send)(interaction, 'ok', (0, config_1.text)(locale, 'system.004.saved.type', (0, config_1.text)(locale, `system.004.type.${messageType}`)), true);
            return;
        }
        if (action === 'channel') {
            const channels = interaction.fields.getSelectedChannels(`${baseId}.002`, true, [discord_js_1.ChannelType.GuildText]);
            const channel = [...channels.values()][0];
            if (!channel || channel.type !== discord_js_1.ChannelType.GuildText) {
                await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.channel.invalid'), true);
                return;
            }
            const current = await getNotificationConfig(kind, interaction.guildId);
            const missing = notificationChannelMissingPermissions(interaction.guild, channel, current?.messageType);
            if (missing.length > 0) {
                await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.channel.permissions', missing.join(', ')), true);
                return;
            }
            await setNotificationValue(kind, interaction.guildId, action, channel.id);
            await (0, config_1.send)(interaction, 'ok', (0, config_1.text)(locale, 'system.004.saved.channel', `<#${channel.id}>`), true);
            return;
        }
        if (action === 'background') {
            const selected = interaction.fields.getStringSelectValues(`${baseId}.006`)[0];
            const value = interaction.fields.getTextInputValue(`${baseId}.006.value`).trim();
            if (selected === 'default') {
                const color = value || notifications_1.NOTIFICATION_DEFAULTS.background;
                if (!(0, notifications_1.isHexColor)(color)) {
                    await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.color.invalid'), true);
                    return;
                }
                await setNotificationBackground(kind, interaction.guildId, 'color', color);
                await (0, config_1.send)(interaction, 'ok', (0, config_1.text)(locale, 'system.004.saved.background.color', color), true);
                return;
            }
            if (selected === 'custom') {
                if (!(0, notifications_1.isSafeNotificationImageUrl)(value)) {
                    await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.image.invalid'), true);
                    return;
                }
                await setNotificationBackground(kind, interaction.guildId, 'image', value);
                await (0, config_1.send)(interaction, 'ok', (0, config_1.text)(locale, 'system.004.saved.background.image'), true);
                return;
            }
            await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.option.unknown'), true);
            return;
        }
        if (action === 'colors') {
            const colors = Object.fromEntries(Object.entries({
                title: interaction.fields.getTextInputValue(`${baseId}.007.text`).trim(),
                description: interaction.fields.getTextInputValue(`${baseId}.007.background`).trim(),
                border: interaction.fields.getTextInputValue(`${baseId}.007.border`).trim()
            }).filter(([, value]) => value.length > 0));
            if (Object.keys(colors).length === 0) {
                await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.colors.required'), true);
                return;
            }
            if (Object.values(colors).some(color => !(0, notifications_1.isHexColor)(color))) {
                await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.color.invalid'), true);
                return;
            }
            await setNotificationColors(kind, interaction.guildId, colors);
            await (0, config_1.send)(interaction, 'ok', (0, config_1.text)(locale, 'system.004.saved.colors'), true);
            return;
        }
        const fieldId = `${baseId}.${action === 'title' ? '003.title' : action === 'description' ? '004.description' : '005.message'}`;
        const value = interaction.fields.getTextInputValue(fieldId).trim();
        if (!value) {
            await (0, config_1.send)(interaction, 'warn', (0, config_1.text)(locale, 'system.004.value.required'), true);
            return;
        }
        await setNotificationValue(kind, interaction.guildId, action, value);
        await (0, config_1.send)(interaction, 'ok', (0, config_1.text)(locale, `system.004.saved.${action}`), true);
    }
    catch (error) {
        console.error(`[NotificationModal:${kind}:${action}:ERR] No se pudo guardar la configuración:`, error);
        await (0, config_1.send)(interaction, 'error', (0, config_1.text)(locale, 'reply.error'), true);
    }
}
function createNotificationModal(kind, action, locale) {
    const baseId = menuIds[kind];
    const modal = new discord_js_1.ModalBuilder()
        .setCustomId(modalIds[kind][action])
        .setTitle((0, config_1.text)(locale, `system.004.modal.${kind}.${action}.title`));
    if (action === 'type') {
        const selector = new discord_js_1.StringSelectMenuBuilder()
            .setCustomId(`${baseId}.001`)
            .setPlaceholder((0, config_1.text)(locale, 'system.004.select.placeholder'))
            .setRequired(true)
            .addOptions(option(locale, 'embed', '1'), option(locale, 'image', '2'), option(locale, 'message', '3'));
        modal.addLabelComponents(new discord_js_1.LabelBuilder()
            .setLabel((0, config_1.text)(locale, 'system.004.select.label'))
            .setStringSelectMenuComponent(selector));
        return modal;
    }
    if (action === 'channel') {
        const selector = new discord_js_1.ChannelSelectMenuBuilder()
            .setCustomId(`${baseId}.002`)
            .setChannelTypes(discord_js_1.ChannelType.GuildText)
            .setPlaceholder((0, config_1.text)(locale, 'system.004.channel.placeholder'))
            .setRequired(true);
        modal.addLabelComponents(new discord_js_1.LabelBuilder()
            .setLabel((0, config_1.text)(locale, 'system.004.channel.label'))
            .setChannelSelectMenuComponent(selector));
        return modal;
    }
    if (action === 'background') {
        const selector = new discord_js_1.StringSelectMenuBuilder()
            .setCustomId(`${baseId}.006`)
            .setPlaceholder((0, config_1.text)(locale, 'system.004.select.placeholder'))
            .setRequired(true)
            .addOptions(new discord_js_1.StringSelectMenuOptionBuilder()
            .setLabel((0, config_1.text)(locale, 'system.004.background.color'))
            .setDescription((0, config_1.text)(locale, 'system.004.background.color.description'))
            .setValue('default'), new discord_js_1.StringSelectMenuOptionBuilder()
            .setLabel((0, config_1.text)(locale, 'system.004.background.image'))
            .setDescription((0, config_1.text)(locale, 'system.004.background.image.description'))
            .setValue('custom'));
        modal.addLabelComponents(new discord_js_1.LabelBuilder().setLabel((0, config_1.text)(locale, 'system.004.background.label')).setStringSelectMenuComponent(selector), inputLabel(locale, `${baseId}.006.value`, 'background_value', 400, false));
        return modal;
    }
    if (action === 'colors') {
        modal.addLabelComponents(inputLabel(locale, `${baseId}.007.text`, 'color_title', 7, false), inputLabel(locale, `${baseId}.007.background`, 'color_description', 7, false), inputLabel(locale, `${baseId}.007.border`, 'color_border', 7, false));
        return modal;
    }
    const details = {
        title: { id: `${baseId}.003.title`, max: 40, style: discord_js_1.TextInputStyle.Short },
        description: { id: `${baseId}.004.description`, max: 60, style: discord_js_1.TextInputStyle.Short },
        message: { id: `${baseId}.005.message`, max: 400, style: discord_js_1.TextInputStyle.Paragraph }
    }[action];
    modal.addLabelComponents(inputLabel(locale, details.id, action, details.max, true, details.style));
    modal.addTextDisplayComponents(new discord_js_1.TextDisplayBuilder().setContent((0, config_1.text)(locale, 'system.004.parameters.help')));
    return modal;
}
function inputLabel(locale, customId, key, maxLength, required, style = discord_js_1.TextInputStyle.Short) {
    return new discord_js_1.LabelBuilder()
        .setLabel((0, config_1.text)(locale, `system.004.input.${key}.label`))
        .setTextInputComponent(new discord_js_1.TextInputBuilder()
        .setCustomId(customId)
        .setPlaceholder((0, config_1.text)(locale, `system.004.input.${key}.placeholder`))
        .setStyle(style)
        .setMaxLength(maxLength)
        .setRequired(required));
}
function option(locale, type, value) {
    return new discord_js_1.StringSelectMenuOptionBuilder()
        .setLabel((0, config_1.text)(locale, `system.004.type.${type}`))
        .setDescription((0, config_1.text)(locale, `system.004.type.${type}.description`))
        .setValue(value);
}
function safeBackground(background) {
    if (background?.type === 'image' && (0, notifications_1.isSafeNotificationImageUrl)(background.value)) {
        return { type: 'image', value: background.value };
    }
    // La imagen admite transparencia y formatos cortos, así que el valor guardado se
    // respeta; el embed lo convierte a #RRGGBB al usarlo.
    const color = background?.type === 'color' && (0, notifications_1.normalizeHexColor)(background.value)
        ? background.value
        : notifications_1.NOTIFICATION_DEFAULTS.background;
    return { type: 'color', value: color };
}
async function setNotificationValue(kind, guildId, action, value) {
    const model = kind === 'welcome' ? Welcome_1.default : Farewell_1.default;
    let result;
    if (action === 'type')
        result = await model.setMessageType(guildId, value);
    else if (action === 'channel')
        result = await model.setChannel(guildId, value);
    else if (action === 'title')
        result = await model.setTitle(guildId, value);
    else if (action === 'description')
        result = await model.setDescription(guildId, value);
    else if (action === 'message')
        result = await model.setMessage(guildId, value);
    else
        throw new Error(`Acción de configuración no soportada: ${action}`);
    notificationCache.delete(`${kind}:${guildId}`);
    return result;
}
async function setNotificationBackground(kind, guildId, type, value) {
    const result = kind === 'welcome'
        ? await Welcome_1.default.setBackground(guildId, type, value)
        : await Farewell_1.default.setBackground(guildId, type, value);
    notificationCache.delete(`${kind}:${guildId}`);
    return result;
}
async function setNotificationColors(kind, guildId, colors) {
    const result = kind === 'welcome'
        ? await Welcome_1.default.setColors(guildId, colors)
        : await Farewell_1.default.setColors(guildId, colors);
    notificationCache.delete(`${kind}:${guildId}`);
    return result;
}
