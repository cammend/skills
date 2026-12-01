# Scripts de Salesforce

`install-tools.js` instala los scripts en `scripts/node/` del proyecto Salesforce DX (SFDX) y esta guía en `docs/SCRIPTS.md` del mismo proyecto. Ejecuta todos los comandos desde la raíz de ese proyecto, donde está `sfdx-project.json`. Las rutas de los comandos, las plantillas y la configuración de esta guía son relativas a esa raíz.

| Para hacer esto | Usa |
| --- | --- |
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

Para los comandos que reciben el nombre de la mejora, los ejemplos usan `mi-mejora`. Si estás en la rama `feature/mi-mejora`, puedes omitir ese argumento. Los manifiestos se buscan en `feature/mi-mejora/manifest/`.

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

Usa `feature/mi-mejora/manifest/package.xml` y el alias de `.env`. En DEV y UAT prepara un paquete temporal con las variantes del ambiente. En PRD usa el proyecto raíz y requiere autorización explícita incluso para validar.

Revisa el destino, el manifiesto y las pruebas que muestra el script. Presiona Enter para confirmar o Ctrl+C para cancelar. El comando ejecuta una validación con pruebas Apex especificadas. Busca el resultado y el identificador de validación en el reporte JSON bajo `.tmp/mi-mejora/deploy/<ambiente>/`. Si corresponde aplicar la mejora, Quick Deploy es una operación posterior que usa una validación exitosa de la misma org.

## Desplegar un ajuste puntual

```bash
node scripts/node/fast-deploy.js mi-mejora
```

Usa `feature/mi-mejora/manifest/package-fast-deploy.xml` con los componentes del ajuste aprobado. Utiliza `SF_ENV=dev` o `SF_ENV=uat`. Para UAT, obtén aprobación explícita del alcance y destino.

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
