"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = __importDefault(require("crypto"));
const express_1 = __importDefault(require("express"));
const express_rate_limit_1 = require("express-rate-limit");
const notifications_1 = require("../../shared/bot/notifications");
const prefix_1 = require("../../shared/bot/prefix");
const bot_db_1 = require("../panel/bot_db");
const config_1 = require("../panel/config");
const notifications_2 = require("../panel/notifications");
const logs_1 = require("../panel/logs");
const discord_1 = require("../panel/discord");
// Panel de Maple (fase 9 de PLAN_5.0.0.md): prefijo, idioma, bienvenida, despedida y registros.
//
// Quién es el usuario y qué administra lo dice Discord (OAuth); dónde está Maple
// lo dice la foto que escriben las shards (GuildSnapshot). La web no tiene
// BOT_TOKEN. Toda escritura revalida el permiso contra Discord, sin caché.
const router = express_1.default.Router();
const LANGUAGES = [
    { value: '', label: 'Automático', hint: 'el idioma que tenga el servidor en Discord' },
    { value: 'es-ES', label: 'Español', hint: '' },
    { value: 'en-US', label: 'English', hint: '' }
];
const GUILD_ID = /^\d{17,20}$/;
const loginLimiter = (0, express_rate_limit_1.rateLimit)({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: 'Demasiados intentos de inicio de sesión. Vuelve a intentarlo en unos minutos.'
});
const sessionOf = (req) => req.session;
const panelOf = (req) => sessionOf(req).panel;
function setFlash(req, flash) {
    sessionOf(req).panelFlash = flash;
}
function takeFlash(req) {
    const flash = sessionOf(req).panelFlash ?? null;
    delete sessionOf(req).panelFlash;
    return flash;
}
function sameToken(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string')
        return false;
    // Se compara el largo en bytes: con caracteres no ASCII difiere del de la cadena,
    // y timingSafeEqual lanza si no coinciden.
    const [left, right] = [Buffer.from(a), Buffer.from(b)];
    return left.length === right.length && crypto_1.default.timingSafeEqual(left, right);
}
function viewUser(panel) {
    return { name: panel.user.globalName || panel.user.username, avatar: (0, discord_1.userAvatarUrl)(panel.user) };
}
// Sin configuración, todo el panel responde con un aviso en vez de fallar.
router.use((req, res, next) => {
    const config = (0, config_1.panelConfig)();
    if (!config)
        return res.status(503).render('panel/unavailable.html');
    req.panelConfig = config;
    next();
});
function requireLogin(req, res, next) {
    if (panelOf(req))
        return next();
    // Salir con la sesión ya caducada no necesita explicación.
    if (req.path !== '/logout') {
        setFlash(req, { type: 'error', text: req.method === 'POST'
                ? 'Tu sesión caducó, así que no se guardó nada. Vuelve a iniciar sesión.'
                : 'Inicia sesión para abrir esa página. Si ya habías entrado, tu sesión caducó.' });
    }
    res.redirect('/panel');
}
// Errores de Discord, con un mensaje que diga qué hacer. Ante un 429, una carga
// (GET) responde una página y no redirige: redirigir a otra carga volvería a
// preguntarle a Discord, en bucle. Solo un POST vuelve al formulario con aviso.
function handleDiscordError(req, res, error, back) {
    if (error instanceof discord_1.PanelAuthError) {
        delete sessionOf(req).panel;
        setFlash(req, { type: 'error', text: 'Tu sesión de Discord caducó. Vuelve a iniciar sesión.' });
        return res.redirect('/panel');
    }
    if (error instanceof discord_1.PanelRateLimitError) {
        if (req.method === 'POST') {
            setFlash(req, { type: 'error', text: 'Discord está recibiendo demasiadas peticiones, así que no se guardó nada. Espera un momento y vuelve a intentarlo.' });
            return res.redirect(back);
        }
        const panel = panelOf(req);
        return res.status(503).set('Retry-After', String(error.retryAfter)).render('panel/unavailable.html', {
            reason: 'ratelimit',
            retryAfter: error.retryAfter,
            retryPath: back,
            user: panel && viewUser(panel),
            csrf: panel?.csrf,
            flash: takeFlash(req)
        });
    }
    console.error('[web:panel] Error al hablar con Discord:', error);
    return res.status(502).render('panel/unavailable.html', { reason: 'discord' });
}
router.get('/', async (req, res) => {
    const { panelConfig: config } = req;
    const panel = panelOf(req);
    if (!panel)
        return res.render('panel/login.html', { flash: takeFlash(req) });
    try {
        const manageable = (await (0, discord_1.fetchUserGuilds)(config, panel)).filter(discord_1.canManage);
        const { GuildSnapshot } = (0, bot_db_1.botModels)(config.botDatabaseUri);
        const present = new Set((await GuildSnapshot.find({ guildId: { $in: manageable.map((g) => g.id) } })
            .select('guildId').lean()).map((doc) => doc.guildId));
        const guilds = manageable
            .map((guild) => ({
            id: guild.id,
            name: guild.name,
            icon: (0, discord_1.guildIconUrl)(guild),
            initials: guild.name.split(/\s+/).map((word) => word[0]).join('').slice(0, 3),
            hasMaple: present.has(guild.id),
            invite: (0, config_1.inviteUrl)(config.clientId, guild.id)
        }))
            .sort((a, b) => Number(b.hasMaple) - Number(a.hasMaple) || a.name.localeCompare(b.name));
        res.render('panel/index.html', { user: viewUser(panel), csrf: panel.csrf, guilds, flash: takeFlash(req) });
    }
    catch (error) {
        handleDiscordError(req, res, error, '/panel');
    }
});
// La portada enlaza aquí: con sesión abierta lleva a los servidores, sin contar como intento.
router.get('/login', (req, res, next) => panelOf(req) ? res.redirect('/panel') : next(), loginLimiter, (req, res) => {
    const { panelConfig: config } = req;
    const state = crypto_1.default.randomBytes(16).toString('hex');
    sessionOf(req).panelOAuthState = state;
    req.session.save(() => res.redirect((0, discord_1.authorizeUrl)(config, state)));
});
router.get('/callback', loginLimiter, async (req, res) => {
    const { panelConfig: config } = req;
    const expected = sessionOf(req).panelOAuthState;
    delete sessionOf(req).panelOAuthState;
    // Cancelar en Discord vuelve con ?error=access_denied.
    if (typeof req.query.error === 'string') {
        setFlash(req, { type: 'error', text: 'No se completó el inicio de sesión con Discord.' });
        return res.redirect('/panel');
    }
    if (!sameToken(req.query.state, expected) || typeof req.query.code !== 'string') {
        setFlash(req, { type: 'error', text: 'El enlace de inicio de sesión caducó o no es válido. Vuelve a intentarlo.' });
        return res.redirect('/panel');
    }
    try {
        const token = await (0, discord_1.exchangeCode)(config, req.query.code);
        const user = await (0, discord_1.fetchUser)(token.access);
        // Sesión nueva al iniciar sesión (contra fijación de sesión), conservando
        // la cuenta de NeeKuro si ya había una abierta en este navegador.
        const neekuroUserId = sessionOf(req).userId;
        req.session.regenerate((error) => {
            if (error) {
                console.error('[web:panel] No se pudo regenerar la sesión:', error);
                return res.status(500).render('panel/unavailable.html');
            }
            if (neekuroUserId)
                sessionOf(req).userId = neekuroUserId;
            const panel = { user, token, csrf: crypto_1.default.randomBytes(24).toString('hex') };
            sessionOf(req).panel = panel;
            (0, discord_1.forgetUser)(user.id);
            req.session.save(() => res.redirect('/panel'));
        });
    }
    catch (error) {
        handleDiscordError(req, res, error, '/panel');
    }
});
router.post('/logout', requireLogin, async (req, res) => {
    const { panelConfig: config } = req;
    const panel = panelOf(req);
    if (!sameToken(req.body?.csrf, panel.csrf))
        return res.status(403).render('panel/unavailable.html', { reason: 'csrf' });
    await (0, discord_1.revokeToken)(config, panel.token);
    (0, discord_1.forgetUser)(panel.user.id);
    delete sessionOf(req).panel;
    setFlash(req, { type: 'ok', text: 'Cerraste sesión.' });
    req.session.save(() => res.redirect('/panel'));
});
/** El usuario puede configurar este servidor y Maple está en él. */
async function loadGuild(req, guildId, fresh) {
    const panel = panelOf(req);
    const userGuild = (await (0, discord_1.fetchUserGuilds)(req.panelConfig, panel, fresh)).find((g) => g.id === guildId);
    if (!userGuild || !(0, discord_1.canManage)(userGuild))
        return { error: 'forbidden' };
    const { Guild, GuildSnapshot } = (0, bot_db_1.botModels)(req.panelConfig.botDatabaseUri);
    const snapshot = await GuildSnapshot.findOne({ guildId }).lean();
    if (!snapshot)
        return { error: 'absent' };
    const settings = await Guild.findOne({ guildId }).select('prefix language').lean();
    return {
        guild: { id: guildId, name: snapshot.name, icon: (0, discord_1.guildIconUrl)({ id: guildId, icon: snapshot.icon }) },
        // Sin sincronizar todavía (foto anterior a los canales), queda en null.
        channels: (snapshot.channels ?? null),
        isAdmin: (0, discord_1.isAdministrator)(userGuild),
        stored: { prefix: settings?.prefix || '', language: settings?.language || '' }
    };
}
const CONFLICT = 'Otra persona cambió esta configuración mientras la editabas. Revisa los valores actuales y vuelve a guardar.';
const NOTIFICATIONS = {
    bienvenida: { kind: 'welcome', label: 'Bienvenida' },
    despedida: { kind: 'farewell', label: 'Despedida' }
};
const NOTIFICATION_PATHS = Object.keys(NOTIFICATIONS).map((slug) => `/:guildId/${slug}`);
function notificationPage(req, loaded, slug, stored, expected, form, flash, problem = null) {
    const panel = panelOf(req);
    const { kind, label } = NOTIFICATIONS[slug];
    const all = loaded.channels ?? [];
    const channels = (0, notifications_2.visibleChannels)(all, loaded.isAdmin);
    const currentId = stored?.channel ?? '';
    return {
        user: viewUser(panel),
        csrf: panel.csrf,
        guild: loaded.guild,
        section: 'notifications',
        // La vista previa usa a quien configura, con las reglas del bot: la mención
        // muestra el nombre visible; {user} en el resto, el nombre de usuario. El
        // recuadro solo lleva miniatura si hay avatar propio; la imagen, siempre.
        sample: {
            mention: panel.user.globalName || panel.user.username,
            username: panel.user.username,
            thumbnail: (0, discord_1.userAvatarUrl)(panel.user, 256),
            avatar: (0, discord_1.userAvatarUrl)(panel.user, 256) ?? (0, discord_1.defaultAvatarUrl)(panel.user)
        },
        slug,
        label,
        kinds: Object.entries(NOTIFICATIONS).map(([key, value]) => ({ slug: key, label: value.label })),
        form,
        problem,
        expected,
        limits: notifications_1.NOTIFICATION_LIMITS,
        fallbackBackground: notifications_1.NOTIFICATION_DEFAULTS.background,
        defaults: (0, notifications_2.defaultTexts)(kind, loaded.stored.language),
        synced: loaded.channels !== null,
        currentId,
        // El configurado puede no estar en la lista: borrado, o privado para este usuario.
        currentHidden: currentId !== '' && !channels.some(({ id }) => id === currentId),
        currentExists: all.some(({ id }) => id === currentId),
        onlyPublic: !loaded.isAdmin && channels.length < all.length,
        channels: channels.map((channel) => ({
            ...channel, warn: (0, notifications_2.missingPermissions)(channel, 'message').length > 0
        })),
        flash
    };
}
const absentOrForbidden = (error, saving) => ({
    type: 'error',
    text: error === 'absent'
        ? (saving ? 'Maple ya no está en ese servidor, así que no se guardó nada.' : 'Maple no está en ese servidor. Invítala desde la lista.')
        : (saving ? 'Ya no tienes permiso para configurar ese servidor, así que no se guardó nada.' : 'No tienes permiso para configurar ese servidor.')
});
router.get(NOTIFICATION_PATHS, requireLogin, async (req, res) => {
    const guildId = String(req.params.guildId);
    if (!GUILD_ID.test(guildId))
        return res.status(404).render('panel/unavailable.html', { reason: 'notfound' });
    const slug = req.path.split('/')[2];
    try {
        const loaded = await loadGuild(req, guildId, false);
        if ('error' in loaded) {
            setFlash(req, absentOrForbidden(loaded.error, false));
            return res.redirect('/panel');
        }
        const models = (0, bot_db_1.botModels)(req.panelConfig.botDatabaseUri);
        const stored = (await (0, notifications_2.loadNotification)(models, NOTIFICATIONS[slug].kind, guildId))?.stored ?? null;
        res.render('panel/notifications.html', notificationPage(req, loaded, slug, stored, (0, notifications_2.fingerprint)(stored), (0, notifications_2.formOf)(stored), takeFlash(req)));
    }
    catch (error) {
        handleDiscordError(req, res, error, `/panel/${guildId}/${slug}`);
    }
});
router.post(NOTIFICATION_PATHS, requireLogin, async (req, res) => {
    const guildId = String(req.params.guildId);
    if (!GUILD_ID.test(guildId))
        return res.status(404).render('panel/unavailable.html', { reason: 'notfound' });
    if (!sameToken(req.body?.csrf, panelOf(req).csrf))
        return res.status(403).render('panel/unavailable.html', { reason: 'csrf' });
    const slug = req.path.split('/')[2];
    const { kind, label } = NOTIFICATIONS[slug];
    const back = `/panel/${guildId}/${slug}`;
    try {
        // Sin caché: pudo perder el permiso desde que abrió la página.
        const loaded = await loadGuild(req, guildId, true);
        if ('error' in loaded) {
            setFlash(req, absentOrForbidden(loaded.error, true));
            return res.redirect('/panel');
        }
        const models = (0, bot_db_1.botModels)(req.panelConfig.botDatabaseUri);
        const stored = (await (0, notifications_2.loadNotification)(models, kind, guildId))?.stored ?? null;
        const expected = typeof req.body?.expected === 'string' ? req.body.expected : '';
        const form = (0, notifications_2.readForm)(req.body);
        if ((0, notifications_2.fingerprint)(stored) !== expected) {
            setFlash(req, { type: 'error', text: CONFLICT });
            return res.redirect(back);
        }
        const problem = (0, notifications_2.validate)(form, stored, loaded.channels ?? [], loaded.isAdmin);
        if (problem) {
            // Se vuelve a pintar lo que escribió, en vez de redirigir y perderlo.
            return res.status(422).render('panel/notifications.html', notificationPage(req, loaded, slug, stored, expected, form, { type: 'error', text: `${problem.text} No se guardó nada.` }, problem));
        }
        const result = await (0, notifications_2.saveNotification)(models, kind, guildId, form, expected);
        setFlash(req, result === 'conflict' ? { type: 'error', text: CONFLICT }
            : result === 'unchanged' ? { type: 'ok', text: 'No había cambios que guardar.' }
                : { type: 'ok', text: `${label} guardada. Maple la aplicará en menos de un minuto.` });
        res.redirect(back);
    }
    catch (error) {
        handleDiscordError(req, res, error, back);
    }
});
function logsPage(req, loaded, stored, expected, form, flash, problem = null) {
    const panel = panelOf(req);
    const all = loaded.channels ?? [];
    const channels = (0, notifications_2.visibleChannels)(all, loaded.isAdmin);
    const before = (0, logs_1.formOf)(stored);
    // Un canal ya configurado puede no estar en la lista: borrado, o privado para este usuario.
    const current = (id) => ({
        id,
        hidden: id !== '' && !channels.some((channel) => channel.id === id),
        exists: all.some((channel) => channel.id === id)
    });
    return {
        user: viewUser(panel),
        csrf: panel.csrf,
        guild: loaded.guild,
        section: 'logs',
        form,
        problem,
        expected,
        catalog: (0, logs_1.logCatalog)(),
        synced: loaded.channels !== null,
        onlyPublic: !loaded.isAdmin && channels.length < all.length,
        channels: channels.map((channel) => ({ ...channel, warn: (0, logs_1.missingPermissions)(channel).length > 0 })),
        currentDefault: current(before.defaultChannel),
        currentEvents: Object.fromEntries(Object.entries(before.events).map(([key, value]) => [key, current(value.channel)])),
        flash
    };
}
router.get('/:guildId/registros', requireLogin, async (req, res) => {
    const guildId = String(req.params.guildId);
    if (!GUILD_ID.test(guildId))
        return res.status(404).render('panel/unavailable.html', { reason: 'notfound' });
    try {
        const loaded = await loadGuild(req, guildId, false);
        if ('error' in loaded) {
            setFlash(req, absentOrForbidden(loaded.error, false));
            return res.redirect('/panel');
        }
        const stored = await (0, logs_1.loadLogs)((0, bot_db_1.botModels)(req.panelConfig.botDatabaseUri), guildId);
        res.render('panel/logs.html', logsPage(req, loaded, stored, (0, logs_1.fingerprint)(stored), (0, logs_1.formOf)(stored), takeFlash(req)));
    }
    catch (error) {
        handleDiscordError(req, res, error, `/panel/${guildId}/registros`);
    }
});
router.post('/:guildId/registros', requireLogin, async (req, res) => {
    const guildId = String(req.params.guildId);
    if (!GUILD_ID.test(guildId))
        return res.status(404).render('panel/unavailable.html', { reason: 'notfound' });
    if (!sameToken(req.body?.csrf, panelOf(req).csrf))
        return res.status(403).render('panel/unavailable.html', { reason: 'csrf' });
    const back = `/panel/${guildId}/registros`;
    try {
        // Sin caché: pudo perder el permiso desde que abrió la página.
        const loaded = await loadGuild(req, guildId, true);
        if ('error' in loaded) {
            setFlash(req, absentOrForbidden(loaded.error, true));
            return res.redirect('/panel');
        }
        const models = (0, bot_db_1.botModels)(req.panelConfig.botDatabaseUri);
        const stored = await (0, logs_1.loadLogs)(models, guildId);
        const expected = typeof req.body?.expected === 'string' ? req.body.expected : '';
        const form = (0, logs_1.readForm)(req.body);
        if ((0, logs_1.fingerprint)(stored) !== expected) {
            setFlash(req, { type: 'error', text: CONFLICT });
            return res.redirect(back);
        }
        const problem = (0, logs_1.validate)(form, stored, loaded.channels ?? [], loaded.isAdmin);
        if (problem) {
            // Se vuelve a pintar lo que eligió, en vez de redirigir y perderlo.
            return res.status(422).render('panel/logs.html', logsPage(req, loaded, stored, expected, form, { type: 'error', text: `${problem.text} No se guardó nada.` }, problem));
        }
        const result = await (0, logs_1.saveLogs)(models, guildId, form, expected);
        setFlash(req, result === 'conflict' ? { type: 'error', text: CONFLICT }
            : result === 'unchanged' ? { type: 'ok', text: 'No había cambios que guardar.' }
                : { type: 'ok', text: 'Registros guardados. Maple los aplicará en menos de un minuto.' });
        res.redirect(back);
    }
    catch (error) {
        handleDiscordError(req, res, error, back);
    }
});
router.get('/:guildId', requireLogin, async (req, res) => {
    const guildId = String(req.params.guildId);
    if (!GUILD_ID.test(guildId))
        return res.status(404).render('panel/unavailable.html', { reason: 'notfound' });
    const panel = panelOf(req);
    try {
        const loaded = await loadGuild(req, guildId, false);
        if ('error' in loaded) {
            setFlash(req, { type: 'error', text: loaded.error === 'absent'
                    ? 'Maple no está en ese servidor. Invítala desde la lista.'
                    : 'No tienes permiso para configurar ese servidor.' });
            return res.redirect('/panel');
        }
        res.render('panel/guild.html', {
            user: viewUser(panel),
            csrf: panel.csrf,
            guild: loaded.guild,
            section: 'general',
            stored: loaded.stored,
            prefixShown: loaded.stored.prefix || prefix_1.DEFAULT_PREFIX,
            defaultPrefix: prefix_1.DEFAULT_PREFIX,
            prefixMax: prefix_1.PREFIX_MAX_LENGTH,
            languages: LANGUAGES,
            flash: takeFlash(req)
        });
    }
    catch (error) {
        handleDiscordError(req, res, error, `/panel/${guildId}`);
    }
});
router.post('/:guildId', requireLogin, async (req, res) => {
    const guildId = String(req.params.guildId);
    if (!GUILD_ID.test(guildId))
        return res.status(404).render('panel/unavailable.html', { reason: 'notfound' });
    const back = `/panel/${guildId}`;
    const panel = panelOf(req);
    if (!sameToken(req.body?.csrf, panel.csrf))
        return res.status(403).render('panel/unavailable.html', { reason: 'csrf' });
    const parsed = (0, prefix_1.parsePrefix)(req.body?.prefix);
    if (!parsed) {
        setFlash(req, { type: 'error', text: `El prefijo debe tener de 1 a ${prefix_1.PREFIX_MAX_LENGTH} caracteres, sin espacios y sin ser una mención. No se guardó nada.` });
        return res.redirect(back);
    }
    const language = typeof req.body?.language === 'string' ? req.body.language : '';
    if (!LANGUAGES.some((option) => option.value === language)) {
        setFlash(req, { type: 'error', text: 'Ese idioma no está disponible. No se guardó nada.' });
        return res.redirect(back);
    }
    try {
        // Sin caché: pudo perder el permiso desde que abrió la página.
        const loaded = await loadGuild(req, guildId, true);
        if ('error' in loaded) {
            setFlash(req, { type: 'error', text: loaded.error === 'absent'
                    ? 'Maple ya no está en ese servidor, así que no se guardó nada.'
                    : 'Ya no tienes permiso para configurar ese servidor, así que no se guardó nada.' });
            return res.redirect('/panel');
        }
        // Si otro administrador cambió algo desde que se abrió la página, no se pisa.
        const expectedPrefix = typeof req.body?.expectedPrefix === 'string' ? req.body.expectedPrefix : '';
        const expectedLanguage = typeof req.body?.expectedLanguage === 'string' ? req.body.expectedLanguage : '';
        if (loaded.stored.prefix !== expectedPrefix || loaded.stored.language !== expectedLanguage) {
            setFlash(req, { type: 'error', text: 'Otra persona cambió esta configuración mientras la editabas. Revisa los valores actuales y vuelve a guardar.' });
            return res.redirect(back);
        }
        if (parsed.stored === loaded.stored.prefix && language === loaded.stored.language) {
            setFlash(req, { type: 'ok', text: 'No había cambios que guardar.' });
            return res.redirect(back);
        }
        // La condición va en la propia escritura: si alguien guarda justo entre la
        // lectura de arriba y esta línea, no coincide y no se pisa nada. Un campo
        // vacío puede estar guardado como '' o no existir (null lo cubre).
        const { Guild } = (0, bot_db_1.botModels)(req.panelConfig.botDatabaseUri);
        const update = { $set: { prefix: parsed.stored, language: language || null } };
        const result = await Guild.updateOne({
            guildId,
            prefix: expectedPrefix || { $in: ['', null] },
            language: expectedLanguage || null
        }, update, { runValidators: true });
        if (result.matchedCount === 0) {
            // Ningún documento coincide: o alguien cambió los valores, o el servidor
            // nunca se configuró. En el segundo caso se inserta; si otra persona lo
            // insertó a la vez, el índice único de guildId lo rechaza y es un conflicto.
            const conflict = async () => {
                setFlash(req, { type: 'error', text: 'Otra persona cambió esta configuración mientras la editabas. Revisa los valores actuales y vuelve a guardar.' });
                return res.redirect(back);
            };
            if (await Guild.exists({ guildId }))
                return conflict();
            try {
                await Guild.create({ guildId, ...update.$set });
            }
            catch (error) {
                if (error?.code === 11000)
                    return conflict();
                throw error;
            }
        }
        setFlash(req, { type: 'ok', text: 'Guardado. Maple lo aplicará en menos de un minuto.' });
        res.redirect(back);
    }
    catch (error) {
        handleDiscordError(req, res, error, back);
    }
});
exports.default = router;
