# Changelog

Todos los cambios relevantes de Maple Bot se documentarán en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto utiliza [versionado semántico](https://semver.org/lang/es/).

## [Sin publicar]

## [5.1.1] - 2026-12-26

### Añadido

- Registros en el [panel de Maple](https://maplebot.fyi/panel): elige desde el navegador el canal por defecto, qué se registra (mensajes, miembros y AutoMod) y, si quieres, un canal distinto para cada registro. Es la misma configuración que `/logs`, así que puedes usar cualquiera de los dos.
- Página propia para las direcciones que no existen, con Maple y un enlace para volver al inicio.

### Cambiado

- El botón «Panel» está ahora junto a «Invitar» en la portada y te lleva directo a Discord, o a tus servidores si ya habías entrado.
- El panel explica por qué te pide iniciar sesión de nuevo: si la sesión caducó mientras editabas, avisa de que no se guardó nada.

### Seguridad

- `mongoose` pasa a la `8.24.15` (GHSA-xfcm-rmv3-crmq, GHSA-25v4-hrwm-qj9f y GHSA-5554-xpxf-j3jr) y `ws` a la `8.23.4` (GHSA-37g9-w4hg-h9qr). Maple no usa las opciones de `mongoose` afectadas.

## [5.1.0] - 2026-12-11

### Añadido

- Panel de Maple en [maplebot.fyi/panel](https://maplebot.fyi/panel): entra con tu cuenta de Discord y configura desde el navegador el prefijo, el idioma, la bienvenida y la despedida de tus servidores. Solo aparecen los servidores que administras y en los que está Maple, y los cambios se aplican en menos de un minuto. El idioma admite «Automático», que sigue al del servidor en Discord.
- La vista previa de la bienvenida y la despedida en el panel se ve como en Discord: con el formato del texto (negrita, citas, listas, spoilers…), la mención y la imagen tal como la genera Maple.
- La bienvenida y la despedida se pueden desactivar sin perder su configuración, desde el panel o desde el menú de `/welcome configure` y `/farewell configure`. `test` sigue funcionando para revisarlas y avisa de que están desactivadas.

### Cambiado

- La política de privacidad explica el panel: qué datos pide a Discord, que tu acceso se guarda solo en el servidor y se revoca al salir, y qué guarda Maple de cada servidor (nombre, icono y los canales de texto que puede ver).

### Corregido

- Un color de fondo corto (`#RGB`) o con transparencia (`#RRGGBBAA`) impedía enviar la bienvenida o la despedida en formato embed.
- Un nombre de servidor con ciertos símbolos, como `$&`, estropeaba el texto de la bienvenida.
- Si la imagen de fondo de la bienvenida deja de cargar (los enlaces de archivos adjuntos de Discord caducan), Maple la envía con el color por defecto en vez de no enviar nada.
- `/welcome` y `/farewell` podían fallar con «La aplicación no respondió» cuando la conexión iba lenta.

## [5.0.2] - 2026-11-26

### Añadido

- `donate`: muestra cómo apoyar a Maple en Ko-fi. Donar no es obligatorio ni compra funciones: Maple sigue siendo gratis e igual para todos.
- `vote`: enlaza a la página de Maple en Top.gg para votar, y te dice si ya tienes un voto activo y cuándo puedes volver a votar.
- La página de Maple en Top.gg muestra ahora el número real de servidores, que se actualiza cada 30 minutos.

### Cambiado

- El comando `/purgue` pasa a llamarse `/purge`, que es como se escribe. Con el prefijo sigue funcionando `purgue` como alias, además de `purge`, `purgar` y `limpiar`.

## [5.0.1] - 2026-11-21

### Corregido

- Tras publicar una versión, la web podía verse a medias durante unas horas: el navegador combinaba la página nueva con estilos y scripts guardados de la anterior. En la 5.0.0, por ejemplo, el botón de cambio de tema no aparecía hasta recargar sin caché. Ahora cada versión pide sus propios archivos, así que la web se ve completa desde el primer momento.

## [5.0.0] - 2026-11-21

### Añadido

- Modo oscuro en toda la web de Maple y de NeeKuro. Por defecto sigue el tema de tu sistema, y un botón en la cabecera permite fijar el claro o el oscuro; la elección se recuerda en tu navegador.
- Página de apoyo en [maplebot.fyi/donations](https://maplebot.fyi/donations): explica a dónde va lo que se aporta, deja claro que donar no compra funciones y enlaza a Ko-fi. Está enlazada desde el pie de todas las páginas.

### Cambiado

- Maple 5.0 cierra la reorganización que empezó en la 4.5.6: el bot y la API de GIFs funcionan por un lado y la web por otro, cada uno con su dirección (`maplebot.fyi` y `api.maplebot.fyi`), y los datos se respaldan a diario, cifrados y fuera del hosting. Los comandos no cambian.
- Quien use la API con una versión de `neekuro` anterior a la `2.3.2` dejó de recibir GIFs en la 4.5.6: debe actualizar el paquete, o fijar la dirección con `SFW.setBaseURL()`. La ruta antigua `/api/sfw` sigue respondiendo.

## [4.5.10] - 2026-11-12

### Añadido

- Página de comandos en la web: [maplebot.fyi/comandos](https://maplebot.fyi/comandos) (y [maplebot.fyi/commands](https://maplebot.fyi/commands) en inglés) reúne todos los comandos de Maple por categoría, con sus alias, opciones, tiempos de espera y los permisos que necesitas tú y los que necesita Maple. Tiene un buscador por nombre o alias, y se genera a partir del propio bot en cada versión, así que siempre coincide con lo que está publicado.

### Cambiado

- El botón principal de la portada pasa a ser «Ver comandos» y lleva a esa página. La portada muestra además el número real de comandos.

## [4.5.9] - 2026-11-11

### Seguridad

- Cuatro avisos de `mongoose`, la librería con la que el bot y la API leen la base de datos, cerrados con la `8.24.8`. Dos son altos: un filtro de saneamiento de consultas configurado en la conexión que no se aplicaba ([GHSA-gg4r-jv3p-qx3c](https://github.com/advisories/GHSA-gg4r-jv3p-qx3c)) y un recorrido de propiedades heredadas al cargar documentos que permitía denegaciones de servicio ([GHSA-8332-j7wj-wjw4](https://github.com/advisories/GHSA-8332-j7wj-wjw4)). Los otros dos, moderados, son formas de contaminación de prototipos ([GHSA-wr5m-5jph-8m96](https://github.com/advisories/GHSA-wr5m-5jph-8m96) y [GHSA-6972-9mcm-vhwj](https://github.com/advisories/GHSA-6972-9mcm-vhwj)).
- Maple exige una versión de Node.js con las correcciones de seguridad del 10 de noviembre de 2026 (22.23.5, 24.22.3 o 26.13.1 en adelante), que cierran dieciséis fallos, siete de ellos altos, casi todos en TLS y HTTP/2.

## [4.5.8] - 2026-11-02

### Seguridad

- Once avisos de dependencias cerrados, cinco de ellos altos. El más relevante es `undici` `6.29.1`, la librería con la que el bot se conecta a Discord: corrige una forma de saltarse la validación de certificados TLS ([GHSA-2m5v-pch6-74hx](https://github.com/advisories/GHSA-2m5v-pch6-74hx)) y cuatro denegaciones de servicio. También se actualizan `body-parser` `2.4.0` ([GHSA-27r3-jxmh-p828](https://github.com/advisories/GHSA-27r3-jxmh-p828), denegación de servicio en la web y la API con cuerpos mal formados), `systeminformation` `5.33.19` (tres avisos, uno de ellos alto que solo afecta a Windows), `qs` `6.16.2` e `ip-address` `10.7.5`.
- Queda abierto un aviso moderado de `minimatch` ([GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249)): solo lo usa la herramienta de línea de comandos de `ejs`, que Maple nunca ejecuta, y corregirlo exige un salto de versión mayor.

## [4.5.7] - 2026-11-02

### Cambiado

- La API de GIFs (NeeKuro) se acorta a `https://api.maplebot.fyi/sfw`, sin el `/api` repetido. La ruta anterior, `https://api.maplebot.fyi/api/sfw`, sigue funcionando, así que nada deja de responder. La versión `2.3.3` del paquete `neekuro` usa ya la nueva.
- La dirección `https://api.maplebot.fyi/` responde con las rutas de la API y un enlace a su documentación, en lugar de un error.

## [4.5.6] - 2026-11-02

### Cambiado

- La API de GIFs (NeeKuro) tiene dirección propia: `https://api.maplebot.fyi/api/sfw`. La anterior, `maplebot.fyi/api/sfw`, ya no responde. Quien use el paquete `neekuro` debe actualizar a la `2.3.2`, o fijar la dirección nueva con `SFW.setBaseURL()`.
- El bot y la web funcionan por separado: si uno de los dos falla o se reinicia, el otro sigue en marcha.

### Seguridad

- Al regenerar o borrar un token de NeeKuro, el anterior deja de funcionar en un minuto como máximo, en lugar de cinco.

## [4.5.5] - 2026-10-22

### Cambiado

- La sección de la API de GIFs (NeeKuro) se rediseñó con la identidad de Maple, y su página de inicio es ahora la documentación de la API: URL base, autenticación, rutas, errores, el paquete `neekuro` y la lista de categorías, que se mantiene al día sola.
- Las páginas de cuenta de NeeKuro muestran los errores dentro del formulario en lugar de ventanas emergentes. El token se genera confirmando la contraseña en el propio panel y tiene un botón para copiarlo.
- La web carga más rápido: las imágenes se sirven al tamaño en que se muestran y la animación de la portada es un video en lugar de un GIF de 3.4 MB.
- El panel de `logs` explica que el texto de un mensaje borrado o editado solo aparece si el mensaje estaba en la caché del bot. Discord concedió el acceso al contenido de los mensajes, así que esos registros ya incluyen el texto.
- La ayuda de los comandos ya no muestra el campo «Filtro NSFW», que siempre decía desactivado.

### Corregido

- El registro y el cambio de contraseña de NeeKuro rechazaban las contraseñas con símbolos como `=` o `-`, habituales en las que sugiere el navegador. Ahora se acepta cualquier símbolo, con un máximo de 72 caracteres.
- Cambiar el nombre de usuario de NeeKuro a uno ya en uso devolvía un error del servidor en lugar de avisar.
- La retención de 30 días del historial de infracciones, anunciada en la `4.5.4`, no surtía efecto en una base de datos ya existente. El bot ajusta ahora el plazo al arrancar.
- Las vistas previas de los enlaces a la web vuelven a mostrar la imagen de Maple.
- La web es más accesible: foco visible al navegar con el teclado, enlace para saltar al contenido, colores con el contraste mínimo de WCAG AA y contenido visible aunque falle JavaScript.
- El menú de la portada ya no deja el título de cada sección tapado por la barra superior.

### Seguridad

- Maple exige una versión de Node.js con las correcciones de seguridad del 21 de octubre de 2026 (22.23.4, 24.22.1 o 26.12.1 en adelante): CVE-2026-111497 en el descompresor Brotli, CVE-2026-105483 y CVE-2026-106069 en la validación de certificados TLS, y CVE-2026-105482 en el procesamiento de nombres DNS.

## [4.5.4] - 2026-10-07

### Cambiado

- El historial de infracciones se conserva 30 días en lugar de 90, que es el máximo que Discord permite para datos que pueden incluir contenido de mensajes. Los pies de `infractions` muestran el plazo nuevo.
- La política de privacidad describe ahora el historial de moderación, cómo se trata el contenido de los mensajes en los registros y en AutoMod, y el uso de las entradas y salidas de miembros.

## [4.5.3] - 2026-10-07

### Cambiado

- El aviso de nueva versión se anuncia por serie y no por versión exacta: una corrección como `4.5.2` o `4.5.3` ya no vuelve a anunciarse, y solo se avisa al cambiar de `4.5` a `4.6`. Se sigue guardando la versión completa de cada servidor.

## [4.5.2] - 2026-10-07

### Corregido

- Confirmar la creación de una regla de AutoMod podía fallar con «Unknown interaction» y la regla no se creaba. El despachador de interacciones atendía también los botones que pertenecen a un colector y, al no reconocerlos, respondía «botón desconocido»; como una interacción de Discord es de un solo uso, el colector se quedaba sin ella. Ahora el despachador ignora los botones y menús que no son suyos.
- La paginación de listas compartía ese mismo defecto y podía dejar de responder por el mismo motivo.
- Un acuse de recibo fallido ya no cancela la creación de la regla: el resultado se informa con el mensaje del comando original.

## [4.5.1] - 2026-10-07

### Corregido

- Las vistas y las hojas de estilo pedían el CSS, el JS y las imágenes al dominio anterior, que dejó de resolver, y esas páginas quedaban sin estilos. Ahora usan rutas desde la raíz, así que funcionan con cualquier dominio.
- El bot fija la URL del API de GIFs al arrancar, configurable con `NEEKURO_API`. Antes la tomaba del valor por defecto del paquete `neekuro`, de modo que un cambio de dominio exigía publicar una versión nueva de la librería.
- Se retira de la dashboard el enlace a una hoja de estilos que ya no existe.

## [4.5.0] - 2026-10-06

### Añadido

- Sistema de registros configurable evento por evento: mensajes borrados, editados y purgados, entradas y salidas, bienvenidas y despedidas, y toda la actividad de AutoMod. Cada tipo se activa por separado y puede enviarse a su propio canal o a uno común.
- Panel de registros con menús y botones en `logs`, en lugar de subcomandos. La configuración anterior de AutoMod se traslada sola la primera vez que se lee.
- Categoría de comandos de reacción con veintiún comandos: un GIF distinto cada vez para responder sin escribir. Ninguna reacción puede dirigirse al bot.
- Comandos `kick` y `warn`. Ambos quedan en el historial de infracciones y los avisos suman para el escalado por reincidencia, que se evalúa en el acto. `warn retirar` borra el aviso más reciente.
- Comando `embed` con constructor interactivo: título, descripción, color, imágenes y vista previa antes de enviar.
- Comandos `color` y `roleinfo` en utilidades.
- Acciones `explosion`, `handhold`, `highfive` y `wave`.
- Comando `features` en información, que resume lo que trae la versión.
- Aviso de nueva versión, mostrado una sola vez por servidor al primer comando tras la actualización. Se puede desactivar con `features avisos off`, que requiere Gestionar servidor.
- Rotación diaria de la frase de presencia, programada para cada medianoche en lugar de un intervalo fijo, de modo que no deriva con los reinicios ni con el horario de verano.

### Cambiado

- La acción `read` queda activa, ya con GIF disponibles en la API.
- Los emojis personalizados se centralizan en un catálogo tipado, en lugar de repetir los identificadores por cinco archivos.
- La caché de mensajes se acota a doscientos por canal con limpieza cada treinta minutos, necesaria para que los registros de borrado y edición conserven el texto sin que la memoria crezca sin límite.
- El compilado se construye en un directorio temporal y se intercambia de golpe, así que un build fallido deja el despliegue anterior intacto.

### Eliminado

- Acción `handwash`, descontinuada. Su categoría permanece en la API.

### Corregido

- El panel de registros no podía guardar ningún ajuste: las claves de evento llevan un punto y Mongoose no lo admite en las claves de un mapa. Los guardados que abren una transacción confirman la interacción antes de escribir, para no agotar el plazo de tres segundos de Discord.
- Enviar un embed desde el panel fallaba indicando que el canal no existía.
- El interruptor de avisos solo respondía a `features off`, y no a la forma larga que el propio mensaje indicaba.
- La presencia del bot se perdía cuando Discord invalidaba la sesión; ahora se repone al reconectar.

### Seguridad

- Cinco avisos de dependencias cerrados, uno de ellos crítico: `proxy-addr` actualizado a `2.0.8` ([GHSA-9j49-pjc9-vhv5](https://github.com/advisories/GHSA-9j49-pjc9-vhv5), suplantación de IP mediante direcciones IPv4 asignadas en IPv6, que afectaba directamente a la configuración de `trust proxy`), junto a `undici` `6.28.1`, `brace-expansion` `2.1.7`, `ip-address` `10.7.1` y `moment` `2.31.0`. La auditoría de producción no reporta vulnerabilidades conocidas.
- Las infracciones manuales siguen la misma regla de privacidad que las automáticas: se guarda el motivo, nunca el contenido del mensaje.
- Maple no envía mensajes directos en ninguna sanción; el aviso llega mencionando al usuario en el canal.

## [4.4.1] - 2026-09-15

### Cambiado

- Las categorías de GIF que acepta la API se toman directamente del esquema de la base, en lugar de una lista mantenida aparte.
- Las rutas de reacción de la API validan la categoría y cachean el catálogo cinco minutos, igual que las de acción.

### Corregido

- El inicio de sesión en la web respondía como exitoso pero no daba acceso a la dashboard: el proxy del host no indica que la conexión es HTTPS y la cookie de sesión se descartaba.
- Cerrar sesión no borraba la cookie del navegador.
- Eliminar la cuenta desde la dashboard llamaba a una ruta inexistente. Ahora pide la contraseña, borra el token invalidándolo en el acto y cierra la sesión; las sesiones abiertas en otros dispositivos se cierran en su siguiente acceso.
- Las categorías de acción `read`, `wave`, `highfive` y `handhold` respondían 404 en la API pese a tener GIF cargados.
- Consultar una categoría de reacción inexistente, como `_id`, devolvía datos internos del documento en lugar de un 404.

### Seguridad

- Dependencia transitiva `qs` actualizada de `6.15.2` a `6.16.0`. La versión fijada anteriormente estaba afectada por dos avisos de denegación de servicio ([GHSA-x5fp-wj9c-mxmx](https://github.com/advisories/GHSA-x5fp-wj9c-mxmx) y [GHSA-4mjr-xmp4-gh2g](https://github.com/advisories/GHSA-4mjr-xmp4-gh2g)). La auditoría de producción no reporta vulnerabilidades conocidas.

### Inactivo

- `handwash` y `read`: pendientes en el bot. `read` ya dispone de GIF en la API; `handwash` todavía no.

## [4.4.0] - 2026-09-11

### Añadido

- Sistema de automoderación completo: `automod` cubre los cinco disparadores de Discord (palabras personalizadas, expresiones regulares, listas predefinidas, spam general, spam de menciones y perfil de miembro).
- Creación de reglas con vista previa y confirmación, que revalida permisos, conflictos de nombre y existencia de canales y roles antes de aplicar.
- Edición de reglas campo por campo mediante un menú de selección y formularios precargados con el valor actual, con menús de roles y canales en lugar de listas de identificadores.
- Registro de la actividad de AutoMod en un canal configurable: mensajes bloqueados y altas, cambios y bajas de reglas, con el responsable obtenido del registro de auditoría.
- Comando `logs` para elegir el canal y activar cada tipo de registro por separado.
- Historial de infracciones por usuario y resumen del servidor mediante el comando `infractions`, con navegación por páginas.
- Sanciones automáticas por reincidencia configurables con el comando `escalation`: escalera de avisos y aislamientos, ventana de reincidencia ajustable y desactivadas por defecto.
- Comando `ban` con baneo, softban para purgar mensajes sin expulsión permanente, baneo por identificador sobre cuentas ausentes y retirada de baneo.

### Cambiado

- `automod` deja de estar inactivo y pasa a ser un sistema completo.
- Las sanciones manuales quedan registradas en el historial junto a las automáticas, distinguidas por origen.
- Los comandos de barra se registran únicamente desde el primer shard, en lugar de una vez por proceso.
- Página principal actualizada para presentar Maple 4.4.0.

### Eliminado

- Categoría de comandos privados del servidor de soporte, que pasa a atenderse con un bot independiente.

### Seguridad

- Las infracciones almacenan solo la coincidencia detectada, nunca el contenido completo del mensaje, y se eliminan solas a los noventa días.
- El escalado automático se limita a sanciones reversibles: avisos y aislamientos, nunca expulsión ni baneo.
- La edición de reglas revalida los permisos al enviarse el formulario y no solo al abrirlo.

### Inactivo

- `handwash` y `read`: sin una categoría de GIF válida disponible actualmente en la API.

## [4.3.0] - 2026-08-28

### Añadido

- Idiomas configurables por servidor: español (`es-ES`) e inglés (`en-US`).
- Traducciones para los comandos, menús, modales, validaciones y mensajes del bot.
- Comando `language` para consultar o cambiar el idioma del servidor.
- Mención a Maple como alternativa al prefijo configurado.
- Nuevo núcleo compartido para moderación, aislamientos y bloqueo de canales.
- Menú de ayuda bilingüe con categorías y detalles de cada comando.
- Respuestas especiales al realizar repetidamente determinadas acciones contra Maple.
- Evento especial al intentar besar a Maple y recompensa única de experiencia.
- Posibilidad de jugar con Maple mediante el comando `play`.
- Catálogo validado de acciones compatibles con la API NeeKuro.

### Cambiado

- Refactorización completa de las categorías de utilidades, configuración y acciones.
- Refactorización de los siete comandos activos de moderación como un solo sistema.
- Bienvenidas y despedidas reorganizadas alrededor de una infraestructura compartida.
- Generación de imágenes de bienvenida y despedida centrada vertical y horizontalmente.
- Acciones sociales servidas con un GIF aleatorio en cada llamada.
- Cachés y consultas de MongoDB optimizados para reducir el consumo del plan gratuito.
- API de acciones optimizada para consultar únicamente la categoría solicitada.
- Página principal actualizada para presentar Maple 4.3.0.
- NeeKuro actualizado a `^2.2.0`.

### Corregido

- Errores inesperados ahora muestran una respuesta genérica localizada y conservan el detalle en consola.
- `help` ya no produce errores al consultar comandos mediante prefijo y recupera la cuadrícula de tres comandos por fila.
- `say` tolera que otra instancia haya eliminado previamente el mensaje original.
- `mute` no reemplaza la duración de un aislamiento que ya está activo.
- `unmute` no anuncia éxito después de una operación fallida.
- `unlock` restaura la herencia de permisos en lugar de forzar `SendMessages: true`.
- `lock`, `addrol` y `removerol` validan correctamente jerarquías, permisos y pertenencia al servidor.
- `purgue` utiliza cantidades enteras, maneja mensajes antiguos y evita incluir su propia respuesta slash.
- Resolución de miembros, roles y canales limitada al servidor donde se ejecuta el comando.
- Textos globales de permisos, NSFW y cooldown traducidos.
- Configuración de `trust proxy` corregida para hosts detrás de proxy.
- Generación de tokens web corregida para evitar documentos con `token: null`.

### Seguridad

- Los tokens nuevos de la API se almacenan mediante hash SHA-256 y solo se muestran una vez.
- Se añadieron límites de intentos a autenticación y generación de tokens.
- CORS queda cerrado por defecto y puede habilitarse mediante `CORS_ORIGINS`.
- Dependencia transitiva `brace-expansion` fijada en `2.1.4`; la auditoría de producción no reporta vulnerabilidades conocidas.

### Inactivo

- `automod`: reservado para una actualización posterior del sistema de automoderación.
- `handwash` y `read`: sin una categoría de GIF válida disponible actualmente en la API.

[Sin publicar]: https://github.com/CacaoNk0027/maplebot/compare/v4.5.3...HEAD
[4.5.3]: https://github.com/CacaoNk0027/maplebot/compare/v4.5.2...v4.5.3
[4.5.2]: https://github.com/CacaoNk0027/maplebot/compare/v4.5.1...v4.5.2
[4.5.1]: https://github.com/CacaoNk0027/maplebot/compare/v4.5.0...v4.5.1
[4.5.0]: https://github.com/CacaoNk0027/maplebot/compare/v4.4.1...v4.5.0
[4.4.1]: https://github.com/CacaoNk0027/maplebot/compare/v4.4.0...v4.4.1
[4.4.0]: https://github.com/CacaoNk0027/maplebot/compare/v4.3.0...v4.4.0
[4.3.0]: https://github.com/CacaoNk0027/maplebot/compare/v4.2.2...v4.3.0
