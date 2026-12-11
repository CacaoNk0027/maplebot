// Panel de Maple. Sin JavaScript los formularios muestran todos sus campos y se
// guardan igual: aquí solo se ocultan los que no tocan, se pinta la vista previa y
// se avisa antes de salir con cambios sin guardar.

for (const form of document.querySelectorAll('[data-guard]')) {
    const state = () => new URLSearchParams(new FormData(form)).toString()
    // Tras un error de validación el formulario trae cambios que no están guardados.
    const initial = 'dirty' in form.dataset ? null : state()
    const button = form.querySelector('[data-busy]')
    const label = button.textContent
    let submitting = false
    form.addEventListener('submit', (event) => {
        // Un doble clic enviaría dos veces, y la segunda daría un conflicto consigo misma.
        if (submitting) return event.preventDefault()
        submitting = true
        button.textContent = button.dataset.busy
    })
    // Al volver con «Atrás», la página puede salir de la caché del navegador.
    window.addEventListener('pageshow', () => {
        submitting = false
        button.textContent = label
    })
    window.addEventListener('beforeunload', (event) => {
        if (!submitting && state() !== initial) event.preventDefault()
    })
}

// Markdown de Discord para la vista previa: lo justo para que un mensaje se vea como
// en Discord. Construye nodos y asigna texto, nunca HTML, así que lo que escriba
// quien configura no puede inyectar nada en la página.
const MENTION = '\uE000'
const INLINE = [
    ['escape', /\\([^\sA-Za-z0-9])/],
    ['code', /(`+)([\s\S]*?[^`])\1(?!`)/],
    ['strong-em', /\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/],
    ['strong', /\*\*(?=\S)([\s\S]*?\S)\*\*/],
    ['u', /__([\s\S]+?)__(?!_)/],
    ['em', /\*(?=[^\s*])([\s\S]*?[^\s*])\*(?!\*)/],
    ['em', /(?<![\p{L}\p{N}_])_([^_\n]+?)_(?![\p{L}\p{N}_])/u],
    ['s', /~~([\s\S]+?)~~/],
    ['spoiler', /\|\|([\s\S]+?)\|\|/],
    ['link', /\[([^\]\n]+)\]\(<?https?:\/\/[^\s)>]+>?\)/],
    ['mention', new RegExp(MENTION)]
]

const element = (tag, className) => {
    const node = document.createElement(tag)
    if (className) node.className = className
    return node
}

function inline(parent, text, mention) {
    while (text) {
        let best = null
        for (const [type, pattern] of INLINE) {
            const match = pattern.exec(text)
            if (match && (!best || match.index < best.match.index)) best = { type, match }
        }
        if (!best) return parent.append(text)
        const { type, match } = best
        if (match.index) parent.append(text.slice(0, match.index))
        text = text.slice(match.index + match[0].length)

        if (type === 'escape') parent.append(match[1])
        else if (type === 'code') parent.append(Object.assign(element('code'), { textContent: match[2] }))
        else if (type === 'mention') parent.append(Object.assign(element('span', 'pnl-md-mention'), { textContent: `@${mention}` }))
        else {
            const node = type === 'strong-em' ? element('strong')
                : type === 'spoiler' ? Object.assign(element('span', 'pnl-md-spoiler'), { tabIndex: 0 })
                : type === 'link' ? element('span', 'pnl-md-link') : element(type)
            const inner = type === 'strong-em' ? node.appendChild(element('em')) : node
            inline(inner, match[1], mention)
            parent.append(node)
        }
    }
}

/** Líneas de texto: citas, encabezados, listas y párrafos. */
function lines(parent, text, mention) {
    const rows = text.split('\n')
    for (let i = 0; i < rows.length;) {
        const row = rows[i]
        if (/^>>>( |$)/.test(row)) {
            // «>>>» cita todo lo que queda.
            const quote = parent.appendChild(element('blockquote'))
            lines(quote, [row.replace(/^>>> ?/, ''), ...rows.slice(i + 1)].join('\n'), mention)
            return
        }
        if (/^>( |$)/.test(row)) {
            const quoted = []
            while (i < rows.length && /^>( |$)/.test(rows[i]) && !/^>>>( |$)/.test(rows[i])) quoted.push(rows[i++].replace(/^> ?/, ''))
            lines(parent.appendChild(element('blockquote')), quoted.join('\n'), mention)
            continue
        }
        const heading = /^(#{1,3}) (.*\S.*)$/.exec(row) ?? /^(-#) (.*\S.*)$/.exec(row)
        if (heading) {
            const node = heading[1] === '-#' ? element('small', 'pnl-md-sub') : element(`h${heading[1].length + 3}`, 'pnl-md-heading')
            inline(node, heading[2], mention)
            parent.append(node)
            i++
            continue
        }
        const item = /^\s*(?:[-*]|(\d{1,9})\.) (.*)$/
        if (item.test(row)) {
            const ordered = Boolean(item.exec(row)[1])
            const list = element(ordered ? 'ol' : 'ul')
            if (ordered) list.start = Number(item.exec(row)[1])
            // Discord une los elementos seguidos en una lista del tipo del primero.
            while (i < rows.length && item.test(rows[i])) {
                inline(list.appendChild(element('li')), item.exec(rows[i++])[2], mention)
            }
            parent.append(list)
            continue
        }
        const paragraph = []
        const special = /^(>|#{1,3} |-# |\s*(?:[-*]|\d{1,9}\.) )/
        do paragraph.push(rows[i++])
        while (i < rows.length && !special.test(rows[i]))
        const node = parent.appendChild(element('div', 'pnl-md-p'))
        // Una línea en blanco entre bloques: vacía no ocupa nada, y en Discord deja hueco.
        if (paragraph.join('')) inline(node, paragraph.join('\n'), mention)
        else node.append(element('br'))
    }
}

/** Pinta `source` en `target`. Sin `blocks`, solo el formato de una línea (títulos). */
function markdown(target, source, { blocks = true, mention = '' } = {}) {
    target.replaceChildren()
    if (!blocks) return inline(target, source.replace(/\n/g, ' '), mention)
    const fence = /```(?:[\w+-]*\n)?([\s\S]*?)```/g
    let last = 0
    for (const match of source.matchAll(fence)) {
        if (match.index > last) lines(target, source.slice(last, match.index).replace(/^\n|\n$/g, ''), mention)
        const code = target.appendChild(element('pre')).appendChild(element('code'))
        code.textContent = match[1].replace(/\n$/, '')
        last = match.index + match[0].length
    }
    if (last < source.length) lines(target, source.slice(last).replace(/^\n/, ''), mention)
}

const form = document.querySelector('[data-notification]')
if (form) {
    const preview = form.querySelector('[data-preview]')
    const find = (name) => preview.querySelector(`[data-preview-${name}]`)
    const field = (name) => form.elements[name]
    const textOf = (name) => field(name).value.trim() || field(name).placeholder
    // La mención va como marca y markdown() la pinta como en Discord; en la imagen no hay menciones.
    const fill = (template, mention) => template.replaceAll(MENTION, '').replace(/\{(user|server|memberCount)\}/g, (_, key) => ({
        user: mention ? MENTION : preview.dataset.user, server: preview.dataset.server, memberCount: '128'
    })[key])
    const safeUrl = (value) => {
        try {
            const url = new URL(value)
            return url.protocol === 'https:' && /^(cdn\.discordapp\.com|media\.discordapp\.net|images-ext-\d+\.discordapp\.net)$/.test(url.hostname)
                ? url.href : ''
        } catch {
            return ''
        }
    }

    // Imágenes cargadas una vez por URL; al terminar de cargar se vuelve a pintar.
    const images = new Map()
    const load = (src) => {
        if (!src) return null
        if (!images.has(src)) {
            const image = new Image()
            image.addEventListener('load', () => update())
            image.addEventListener('error', () => update())
            image.src = src
            images.set(src, image)
        }
        const image = images.get(src)
        return image.complete && image.naturalWidth ? image : null
    }

    // Copia de Welcome#build de neekuro con el diseño centrado y los valores por
    // defecto que usa Maple. Si cambia allí, hay que cambiarlo aquí.
    const draw = (canvas, { background, color, avatar, border, title, titleColor, description, descriptionColor }) => {
        const ctx = canvas.getContext('2d')
        const { width, height } = canvas
        const font = (size) => `${size}px arial, sans-serif`
        const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

        ctx.clearRect(0, 0, width, height)
        if (background) {
            const ratio = Math.max(width / background.naturalWidth, height / background.naturalHeight)
            const [w, h] = [background.naturalWidth * ratio, background.naturalHeight * ratio]
            ctx.drawImage(background, (width - w) / 2, (height - h) / 2, w, h)
        } else {
            ctx.fillStyle = color
            ctx.fillRect(0, 0, width, height)
        }

        const fit = (text, size, max, min) => {
            ctx.font = font(size)
            while (ctx.measureText(text).width > max && size > min) ctx.font = font(--size)
            return size
        }
        const titleSize = fit(title, Math.min(55, height * 0.14), width * 0.8, 10)
        const descSize = fit(description, Math.min(35, height * 0.09), width * 0.9, 8)

        const borderSize = 6
        const avatarGap = clamp(height * 0.045, 16, 32)
        const textGap = clamp(height * 0.018, 8, 16)
        const radius = Math.min(120, Math.max(16, (height * 0.9 - titleSize - descSize - avatarGap - textGap) / 2 - borderSize))
        const outer = (radius + borderSize) * 2
        const startY = (height - (outer + avatarGap + titleSize + textGap + descSize)) / 2
        const [cx, cy] = [width / 2, startY + borderSize + radius]

        ctx.beginPath()
        ctx.fillStyle = border
        ctx.arc(cx, cy, radius + borderSize, 0, 2 * Math.PI)
        ctx.fill()
        ctx.save()
        ctx.beginPath()
        ctx.arc(cx, cy, radius, 0, 2 * Math.PI)
        ctx.clip()
        if (avatar) ctx.drawImage(avatar, cx - radius, cy - radius, radius * 2, radius * 2)
        else {
            ctx.fillStyle = '#99aab5'
            ctx.fill()
        }
        ctx.restore()

        const titleY = startY + outer + avatarGap + titleSize / 2
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.font = font(titleSize)
        ctx.fillStyle = titleColor
        ctx.fillText(title, cx, titleY)
        ctx.font = font(descSize)
        ctx.fillStyle = descriptionColor
        ctx.fillText(description, cx, titleY + titleSize / 2 + textGap + descSize / 2)
    }

    const update = () => {
        const type = field('messageType').value
        const image = field('backgroundType').value === 'image'
        for (const group of form.querySelectorAll('[data-for]')) group.hidden = !group.dataset.for.split(' ').includes(type)
        for (const group of form.querySelectorAll('[data-background]')) group.hidden = (group.dataset.background === 'image') !== image

        const mention = preview.dataset.mention
        markdown(find('text'), fill(textOf('message'), preview.dataset.kind === 'bienvenida'), { mention })
        markdown(find('title'), fill(textOf('title')), { blocks: false })
        markdown(find('description'), fill(textOf('description')))
        find('embed').hidden = type !== 'embed'
        find('banner').hidden = type !== 'image'

        const background = image ? safeUrl(field('backgroundImage').value.trim()) : ''
        find('embed').style.borderLeftColor = image ? '' : field('backgroundColor').value
        find('image').hidden = !background
        find('image').style.backgroundImage = background ? `url(${JSON.stringify(background)})` : ''
        if (type !== 'image') return

        const banner = find('banner')
        const title = fill(textOf('title'))
        const description = fill(textOf('description'))
        banner.setAttribute('aria-label', `${title}. ${description}`)
        draw(banner, {
            // Igual que el bot: si el fondo no carga, sale su color por defecto.
            background: load(background), color: image ? banner.dataset.fallback : field('backgroundColor').value,
            avatar: load(banner.dataset.avatar), border: field('borderColor').value,
            title, titleColor: field('titleColor').value,
            description, descriptionColor: field('descriptionColor').value
        })
    }

    preview.hidden = false
    form.addEventListener('input', update)
    window.addEventListener('pageshow', update)
    update()
    form.querySelector('[aria-invalid]')?.focus()
}
