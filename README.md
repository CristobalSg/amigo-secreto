# Amigo Secreto

Juego web en español para grupos de 3 a 40 personas. Incluye invitaciones individuales, acceso por contraseña, sorteo manual del organizador, ruleta y consulta posterior del mismo resultado. El presupuesto en pesos chilenos y el día del intercambio son opcionales.

## Probarlo ahora sin Supabase

Descomprime todo en la raíz de tu repositorio, incluidos los archivos ocultos. Si ya tienes un repositorio con otros archivos, revisa las coincidencias antes de reemplazar nada. Abre una terminal junto a `package.json`. Usa Node.js 24 con npm.

```bash
npm ci
npm run dev:local
```

Abre la dirección que imprime Vite. El modo local arranca una base PostgreSQL embebida con PGlite y aplica la migración al crearla. Guarda los datos en `.local-db/` en tu computador. Para partir de cero, detén el servidor y cambia el nombre de esa carpeta. No la subas al repositorio. El entorno local utiliza una firma fija de desarrollo, así que úsalo solo para pruebas con datos ficticios. Los enlaces a localhost funcionan en tu propio computador. Para invitar a otras personas usa el despliegue público con Supabase.

### Simular una partida

1. Crea un grupo, por ejemplo con Camila, Diego y Francisca. Crea la clave de organizador y guarda también el código de ocho caracteres. La clave del organizador no tiene recuperación automática.
2. En **Invitar**, copia cada enlace y ábrelo en un perfil distinto del navegador. También puedes registrar a todos uno por uno, saliendo de la cuenta de participante entre registros. Una ventana privada puede compartir sesión con otras ventanas privadas del mismo navegador.
3. Cada persona confirma su nombre preasignado creando su propia contraseña. Si también juegas, inclúyete en la lista y usa **Soy [tu nombre]** en tu fila. Puedes mantener abiertas a la vez una sesión de organizador y una de participante.
4. Cuando todos hayan confirmado, pulsa **Realizar sorteo** y acepta la confirmación. Si alguien se retira, quítalo antes de sortear. El grupo debe conservar al menos tres integrantes. Después del reparto la lista queda cerrada.
5. Los participantes que están esperando verán aparecer la ruleta al actualizarse la página, en unos 9 segundos. Al pulsar **Girar la ruleta**, el servidor entrega únicamente la asignación de esa persona. La animación se omite si está activada la preferencia de reducir movimiento.
6. Para volver, abre la invitación e ingresa la contraseña o usa **Ya tengo grupo** con código, nombre y contraseña. Puedes ver el resultado directamente o repetir la animación. El nombre debe conservar los acentos. Si dos personas se llaman igual, usa además su apellido.
7. Si se pierde una clave de participante, verifica su identidad por un canal privado y usa la llave de su fila para renovar el acceso. Envía el nuevo enlace por privado. La recuperación conserva la asignación previa e invalida la sesión, el enlace y la clave anteriores.

## Configurar Supabase cuando quieras publicar

1. En un proyecto de Supabase abre el SQL Editor y ejecuta una sola vez el archivo completo [202612180001_amigo_secreto.sql](supabase/migrations/202612180001_amigo_secreto.sql). Está pensado para una instalación nueva. También puedes usar tu flujo de migraciones con Supabase CLI en lugar del SQL Editor.
2. Obtén la URL del proyecto y la clave secreta del servidor. La Data API debe estar habilitada para el esquema público. Mantén el esquema interno `amigo` fuera de los esquemas expuestos.
3. Copia `.env.example` a `.env.local` para probar la conexión desde tu computador. En Vercel configura las mismas variables en el proyecto, sin subir archivos de credenciales.

| Variable | Qué poner |
| --- | --- |
| SUPABASE_URL | URL del proyecto, por ejemplo https://TU-REF.supabase.co, sin /rest/v1 |
| SUPABASE_SECRET_KEY | Clave de servidor sb_secret_... de Supabase. El adaptador también acepta una clave JWT service_role heredada. |
| APP_SECRET | Secreto aleatorio propio y estable para firmar invitaciones y sesiones. Mínimo 32 caracteres. |

Para generar APP_SECRET ejecuta una vez y guarda el resultado de forma privada.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Ninguna de estas variables lleva el prefijo `VITE_`. Nunca pegues la clave de servidor en el frontend. Mantén APP_SECRET estable entre despliegues. Si lo cambias, las sesiones y enlaces antiguos dejarán de funcionar. Las asignaciones se conservan y los usuarios registrados pueden ingresar con el código y su contraseña.

```bash
npm run dev
```

Este comando usa la conexión real del servidor, sin sustitución automática por datos de prueba. Si faltan variables aparecerá un aviso al intentar realizar una operación. No hay que configurar correo, OAuth ni Realtime.

## Vercel

1. Sube el contenido del ZIP a Git e importa el repositorio en Vercel. La carpeta raíz debe contener `package.json`, `api/` y `vercel.json`.
2. Usa el preset Vite, Node.js 24, instalación con `npm ci`, compilación con `npm run build` y salida `dist`. Conserva las dependencias de desarrollo durante la compilación.
3. Agrega las tres variables del servidor antes de desplegar. Si las agregas después, vuelve a desplegar. Usa un entorno separado para pruebas si lo necesitas.
4. Desde el dominio definitivo realiza una partida de prueba con tres personas antes de enviar invitaciones reales. Comprueba la recuperación y que no se pueda volver a sortear.
5. Envía cada invitación por WhatsApp individualmente. El botón abre un mensaje preparado para que elijas el destinatario. No publica ni envía nada por sí solo.

La aplicación necesita la función Node de `api/game.mjs`. Subir solamente `dist/` a un hosting estático deja la interfaz sin API. Las rutas de navegación usan el fragmento de la URL, por lo que no se necesita una redirección general que pueda interceptar la API.

## Arquitectura y límites

- React, TypeScript, Vite y Tailwind para la interfaz. Fuentes distribuidas con la aplicación. La ruleta está dibujada en canvas.
- La API procesa contraseñas mediante scrypt con sal individual, firma enlaces y sesiones con HMAC y utiliza cookies HttpOnly de 12 horas. Cierra sesión en equipos compartidos. Se limitan los intentos por dirección y por acceso en intervalos de 10 minutos.
- La base usa un esquema privado con RLS y una función RPC concedida a service_role. El frontend nunca recibe una lista de asignaciones. El servidor verifica el rol y la sesión antes de llamar a la RPC. No concedas acceso a la RPC a anon ni authenticated.
- El sorteo bloquea la fila del grupo, verifica las altas, baraja a los participantes y forma un círculo donde cada persona regala a la siguiente. Todas las asignaciones y el cierre se guardan en la misma transacción. Las restricciones impiden autorregalos, destinatarios repetidos y cruces entre grupos. Esta elección excluye parejas recíprocas. No se incluyen exclusiones personalizadas.
- El panel indica quién solicitó su resultado. La marca se guarda al comenzar la revelación, incluso si se cierra el navegador antes de terminar la animación.
- La organización requiere confianza. Quien reciba primero un enlace sin activar puede registrar ese acceso. El organizador no ve los destinatarios en su panel, pero tiene facultad para renovar accesos. Quien controle la base de datos puede leer las asignaciones. No hay cifrado de extremo a extremo.
- La creación de grupos está abierta en el dominio publicado. Para uso masivo conviene añadir controles de abuso y supervisar consumo. Los grupos permanecen en la base hasta su eliminación administrativa. No hay borrado automático.
- La partida de prueba local está aislada de Supabase. Nunca se copia a producción.

## Verificación y diagnóstico

```bash
npm run check
```

Ejecuta la comprobación TypeScript, la compilación y las pruebas de Node con PGlite. Las pruebas incluyen los permisos SQL, un doble intento de sorteo, varios tamaños de grupo, la recuperación, los accesos por rol, el contrato HTTP y la repetición del resultado. El transporte remoto se prueba contra un servidor RPC local. Este control no valida las credenciales, la Data API del proyecto real ni el despliegue en Vercel.

| Síntoma | Revisión |
| --- | --- |
| La API devuelve HTML o 404 | Comprueba que desplegaste la raíz completa y que existe la función /api/game. |
| Error de conexión o migración | Revisa variables, URL base, permisos de la RPC y ejecución completa del SQL. Consulta los registros de la función sin exponer secretos. |
| Enlace inválido | Comprueba que estás en el dominio correcto y que el enlace incluye todo lo que sigue a #i/. Revisa si se regeneró el acceso. |
| Sorteo deshabilitado | Falta una confirmación o hay un acceso pendiente de renovación. |
| Acceso temporalmente limitado | Espera diez minutos antes de volver a probar. |
