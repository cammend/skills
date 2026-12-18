# Scripts de Salesforce

`install-tools.js` instala los scripts en `scripts/node/` del proyecto Salesforce DX (SFDX) y esta guía en `docs/SCRIPTS.md` del mismo proyecto. Ejecuta todos los comandos desde la raíz de ese proyecto, donde está `sfdx-project.json`. Las rutas de los comandos, las plantillas y la configuración de esta guía son relativas a esa raíz.

| Para hacer esto | Usa |
| --- | --- |
| Crear la rama y los archivos iniciales de una feature o un hotfix | [create-change.js](#crear-una-feature-o-un-hotfix) |
| Integrar una rama y registrar la sincronización desde PRD | [merge-change.js](#integrar-un-cambio-y-sincronizar-prd) |
| Descargar variantes de metadatos desde DEV o UAT | [retrieve-by-sandbox.js](#descargar-variantes-de-un-sandbox) |
| Validar la mejora completa y ejecutar sus pruebas Apex | [validate.js](#validar-la-mejora-completa) |
| Aplicar un ajuste puntual en DEV o UAT | [fast-deploy.js](#desplegar-un-ajuste-puntual) |
| Consultar los permisos de uno o varios perfiles | [profile-snapshot.js](#consultar-permisos-de-perfiles) |
| Inspeccionar el paquete temporal o localizar un archivo | [clone-project.js](#preparar-un-paquete-o-localizar-un-archivo) |

## Preparación

1. Instala Node.js 22 o posterior y Salesforce CLI (`sf`). Comprueba que la org correspondiente esté autenticada con `sf org list`.
2. `install-tools.js` prepara `.tmp/` y las carpetas `sandbox/dev/force-app/main/default/` y `sandbox/uat/force-app/main/default/`. Con las herramientas copiadas, instala las dependencias con `npm install --prefix scripts/node`. npm genera `scripts/node/package-lock.json` en el proyecto.
3. Crea `.env` a partir de `.env.example` en la raíz del proyecto si aún no existe. Revisa sus valores y mantenlo fuera de Git.

```dotenv
SF_PROJECT_NAME=autos
SF_ENV=dev
SF_VALIDATION_TEST_CLASS=RevisionCotizacionFunctionalTest
```

`SF_PROJECT_NAME` es el nombre base, sin el sufijo de ambiente. `SF_ENV` puede ser `dev`, `uat` o `prd`, según el script. En el ejemplo, el alias es `autos-dev`. `SF_VALIDATION_TEST_CLASS` solo se usa si el manifiesto de validación no incluye clases Apex de prueba. Si la necesitas, usa el nombre API de una clase de prueba que exista en la org destino.

Si omites el argumento, los scripts usan la rama activa como ruta de trabajo. Por ejemplo, `feature/mi-mejora` busca manifiestos en `feature/mi-mejora/manifest/` y `hotfix/permisos-casos` en `hotfix/permisos-casos/manifest/`. Puedes indicar la rama completa como argumento. El nombre corto `mi-mejora` sigue apuntando a `feature/mi-mejora`.

## Crear una feature o un hotfix

```bash
node scripts/node/create-change.js feature mejoras-sv
node scripts/node/create-change.js hotfix permisos-casos
```

El comando parte de la rama local `main`, crea y activa la rama solicitada e inicializa la carpeta con el mismo nombre. Verifica antes que `main` corresponda a la base que quieres usar. El script requiere que los archivos rastreados estén limpios y que `sfdx-project.json` de `main` declare `sourceApiVersion`. Los manifiestos usan esa versión y quedan listos para agregar los componentes del cambio.

- `feature/<nombre>/` incluye la definición, el análisis, el plan de trabajo, la bitácora de decisiones, las dos bitácoras de desarrollo y los manifiestos `package.xml` y `package-fast-deploy.xml`.
- `hotfix/<nombre>/` incluye `documentation/definition.md`, `development/development-log.md` y los manifiestos `package.xml` y `package-fast-deploy.xml` en `manifest/`.

Los archivos se crean en el árbol de trabajo para que puedas revisarlos y completarlos antes de hacer commit.

## Integrar un cambio y sincronizar PRD

Con el árbol de trabajo limpio, ejecuta:

```bash
node scripts/node/merge-change.js feature/mejoras-sv
```

Antes de ejecutar cualquier comando de Git que cambie ramas, el índice o archivos, el script valida y muestra cada punto:

- Identidad de Git (`user.name` y `user.email`), `.tmp/` ignorado en `.gitignore`, ninguna operación de Git en curso y el árbol de trabajo limpio, incluidos los archivos sin seguimiento.
- `git fetch --prune origin`, la única operación que se conecta a GitHub. No cambia tus ramas ni tus archivos.
- `main` frente a `origin/main`: si está atrás, se avanza con fast-forward. Si tiene commits propios sin publicar, como integraciones anteriores, se integra encima con un aviso. Si los dos lados se separaron, se detiene.
- La rama del cambio puede existir solo en local, para un ajuste rápido que no subiste, o solo en GitHub. Si existe en ambos lados, las dos deben apuntar al mismo commit. Si no, el script se detiene e indica si falta un `git push` o un `git pull`.
- Una simulación del squash con `git merge-tree`, sin tocar archivos. Detecta si la revisión ya está integrada o no aporta cambios, qué archivos quedarán con conflictos, qué archivos cambiaron en ambos lados (con `-X theirs` gana la rama) y si algún archivo ignorado se sobrescribiría.

Después muestra los comandos que ejecutará: cambiar a `main`, avanzar `main` si hace falta, aplicar el squash con `-X theirs` y crear el commit `Integra feature/mejoras-sv` con la revisión de origen en el cuerpo. Si la simulación prevé conflictos, pide Enter para continuar. Cada paso muestra el comando, la salida de Git, el resultado y el estado del repositorio.

Si un paso falla, el script muestra el mensaje original de Git y qué hacer en español, y guarda el avance en `.tmp/<nombre>/merge/estado-integracion.json`, o en `.tmp/hotfix/<nombre>/merge/` para un hotfix. Corrige la causa y vuelve a ejecutar el mismo comando. Si el squash dejó conflictos, resuélvelos y agrega los archivos con `git add`. El script valida la resolución y crea el commit. Si falló el commit, por ejemplo por un hook, el script retoma desde ese paso. Si el fallo ocurrió antes del squash, valida todo de nuevo. El archivo de avance se elimina al terminar. Para abandonar una integración con conflictos, ejecuta `git reset --merge` y borra ese archivo.

Si tu llave SSH tiene frase, Git la pide en la consola durante el `git fetch`. Para no escribirla en cada ejecución, cárgala en `ssh-agent`. En Windows, con el agente de OpenSSH del sistema, configura una vez el servicio desde una terminal de administrador y luego agrega la llave:

```powershell
Get-Service ssh-agent | Set-Service -StartupType Automatic; Start-Service ssh-agent
ssh-add $HOME\.ssh\id_ed25519
git config --global core.sshCommand C:/Windows/System32/OpenSSH/ssh.exe
```

La última línea hace que Git use ese mismo agente. Comprueba el acceso con `ssh -T git@github.com`.

Cuando el cambio esté desplegado en PRD, ejecuta el retrieve que muestra la consola. Usa el `manifest/package.xml` de la raíz para abarcar los perfiles y los demás metadatos del proyecto que quieras sincronizar. Incluye en ese manifiesto los componentes cuyos permisos necesitas recuperar junto con los perfiles. Los archivos se descargan directamente al proyecto. Para el alias, el script lee `SF_PROJECT_NAME` de `.env` y usa el sufijo `-prd`. [Perfiles en Metadata API](https://developer.salesforce.com/docs/platform/api-metadata/references/meta-types/metadata-profile.html)

En `main`, revisa los cambios del retrieve y ejecuta:

```bash
node scripts/node/merge-change.js feature/mejoras-sv --sync-prd
```

El script valida que la integración de ese cambio haya terminado, que estés en `main` sin squash ni conflictos pendientes y que el índice no contenga archivos fuera de los directorios definidos en `packageDirectories` de `sfdx-project.json`. Lista los archivos del retrieve que guardará y avisa si hay cambios en otras rutas que no se incluirán. Luego prepara esos directorios y crea el commit `Sincroniza metadatos desde PRD para feature/mejoras-sv`. Si falla, guarda el avance en `estado-sync-prd.json` junto al de la integración. Al volver a ejecutarlo, repite la preparación y el commit. Para hotfixes usa la ruta `hotfix/<nombre>` en ambos comandos. Publica `main` después de revisar los commits.

## Descargar variantes de un sandbox

Copia la plantilla `sandbox/retrieve-by-sandbox-config.example` del proyecto Salesforce a `sandbox/retrieve-by-sandbox-config`. Es un archivo de texto sin extensión, compartido por DEV y UAT, con un `Tipo:NombreAPI` exacto por línea. Se admiten los tres tipos del ejemplo, sin comodines. Puedes dejar líneas vacías o agregar comentarios que empiecen con `#`.

```text
CustomMetadata:Configuracion_API.Integracion
NamedCredential:Integracion_API
ExternalCredential:Integracion_API
```

```bash
node scripts/node/retrieve-by-sandbox.js
node scripts/node/retrieve-by-sandbox.js autos-uat
```

El primer comando usa el alias de `.env`. El segundo usa el alias indicado y guarda en `sandbox/uat/force-app/main/default/`. Para DEV, la ruta es `sandbox/dev/force-app/main/default/`. El script comprueba que la org sea un sandbox y descarga la lista en una sola operación con `--output-dir`. La ruta de salida debe quedar fuera de los directorios de paquete de `sfdx-project.json`. Una configuración con solo `force-app` cumple esa condición.

Para usar otro listado, agrega `--config ruta/al/archivo`.

Los archivos existentes pueden sobrescribirse. Revisa las modificaciones con `git diff` y los archivos nuevos con `git status --short`. Las versiones de PRD se toman de la rama `main`.

## Validar la mejora completa

```bash
node scripts/node/validate.js mi-mejora
```

Usa `manifest/package.xml` de la rama seleccionada y el alias de `.env`. En DEV y UAT prepara un paquete temporal con las variantes del ambiente. En PRD usa el proyecto raíz y requiere autorización explícita incluso para validar. Los reportes del hotfix se guardan en `.tmp/hotfix/<nombre>/deploy/<ambiente>/`.

Revisa el destino, el manifiesto y las pruebas que muestra el script. Presiona Enter para confirmar o Ctrl+C para cancelar. El comando ejecuta una validación con pruebas Apex especificadas. Busca el resultado y el identificador de validación en el reporte JSON bajo `.tmp/mi-mejora/deploy/<ambiente>/`. Si corresponde aplicar la mejora, Quick Deploy es una operación posterior que usa una validación exitosa de la misma org.

## Desplegar un ajuste puntual

```bash
node scripts/node/fast-deploy.js mi-mejora
```

Para features y hotfixes, usa `manifest/package-fast-deploy.xml` de la rama seleccionada con los componentes del ajuste aprobado. Si un hotfix existente aún carece de ese archivo, créalo con los componentes que quieras probar. Utiliza `SF_ENV=dev` o `SF_ENV=uat`. Para UAT, obtén aprobación explícita del alcance y destino.

El script comprueba que la org sea un sandbox, muestra el comando y espera Enter. Ctrl+C cancela. El despliegue aplica cambios con `NoTestRun`. Si el alcance y el destino ya están autorizados, puedes pasar `--yes` para omitir la confirmación interactiva.

## Consultar permisos de perfiles

```bash
node scripts/node/profile-snapshot.js "Perfil A;Perfil B"
node scripts/node/profile-snapshot.js "Perfil A" report.txt
```

Usa los nombres de los perfiles tal como aparecen en Salesforce. Para consultar varios, sepáralos con punto y coma dentro del mismo argumento entre comillas. El nombre de archivo es opcional y se pasa sin ruta. El script consulta la org de `.env` en modo de solo lectura y guarda los informes y `queries.jsonl` en `.tmp/profiles/<alias>/<ejecución>/`.

## Preparar un paquete o localizar un archivo

```bash
node scripts/node/clone-project.js mi-mejora
node scripts/node/clone-project.js --resolver-ruta Procesar_Cotizacion.flow-meta.xml
node scripts/node/clone-project.js --resolver-ruta Integracion_API.namedCredential-meta.xml sandbox/uat/force-app
```

El primer comando prepara un proyecto DX temporal para DEV o UAT con `package.xml`. Devuelve las rutas del proyecto temporal y del manifiesto, junto con el alias. `validate.js` y `fast-deploy.js` invocan este auxiliar automáticamente.

En ambos manifiestos, marca cada miembro que tenga una variante con un comentario que incluya `variable-por-ambiente` inmediatamente antes de su etiqueta `<members>`. El empaquetador busca esos miembros en el sandbox correspondiente y falla si falta una variante. Los demás miembros se toman de `force-app/`.

El modo `--resolver-ruta` devuelve rutas absolutas en JSON y busca en `force-app` por defecto. En Linux requiere `rg` y en Windows usa PowerShell.

Consulta [AGENTS.md](../AGENTS.md) para localizar las skills que describen la estructura del proyecto, las autorizaciones y el flujo de trabajo.
