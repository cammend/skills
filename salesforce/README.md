# Proyecto Salesforce DX

Ejecuta los comandos de Salesforce CLI y Git desde la raíz del proyecto, donde está `sfdx-project.json`. Para los ejemplos de Salesforce necesitas acceso a un sandbox.

- `sfdx-project.json` define los directorios de paquetes y la versión de la API.
- `force-app/main/default/` contiene los metadatos si el proyecto usa la estructura predeterminada.
- `main` es la rama de referencia para producción (PRD).

## Salesforce CLI

Sustituye el dominio de ejemplo por el de tu sandbox y usa el alias de la org en cada comando.

```bash
sf org login web --alias proyecto-dev --instance-url https://mi-dominio--dev.sandbox.my.salesforce.com
sf org list
sf org open --target-org proyecto-dev
```

Usa la ruta del `package.xml` de tu cambio para descargar metadatos o previsualizar un despliegue.

```bash
sf project retrieve start --manifest manifest/package.xml --target-org proyecto-dev
sf project deploy preview --manifest manifest/package.xml --target-org proyecto-dev
```

[Referencia de Salesforce CLI](https://github.com/salesforcecli/cli#readme)

## Scripts del proyecto

Los scripts se instalan en `scripts/node/`. La [guía de scripts](docs/SCRIPTS.md) reúne la configuración y los ejemplos de uso.

| Script | Para qué sirve |
| --- | --- |
| [`create-change.js`](docs/SCRIPTS.md#crear-una-feature-o-un-hotfix) | Crea la rama y los archivos iniciales de una feature o un hotfix. |
| [`merge-change.js`](docs/SCRIPTS.md#integrar-un-cambio-y-sincronizar-prd) | Integra una rama en `main` y registra los cambios recuperados de PRD. |
| [`retrieve-by-sandbox.js`](docs/SCRIPTS.md#descargar-variantes-de-un-sandbox) | Descarga variantes de metadatos desde DEV o UAT. |
| [`validate.js`](docs/SCRIPTS.md#validar-la-mejora-completa) | Valida el cambio y ejecuta pruebas Apex. |
| [`fast-deploy.js`](docs/SCRIPTS.md#desplegar-un-ajuste-puntual) | Despliega un ajuste puntual en DEV o UAT. |
| [`profile-snapshot.js`](docs/SCRIPTS.md#consultar-permisos-de-perfiles) | Consulta permisos de perfiles. |
| [`clone-project.js`](docs/SCRIPTS.md#preparar-un-paquete-o-localizar-un-archivo) | Prepara un paquete temporal o localiza un archivo. |

## Trabajar con ramas

Usa `create-change.js` para crear el cambio desde el `main` local. El script deja la rama nueva activa y prepara la documentación, la bitácora y los manifiestos. Ejecuta el comando que corresponda al tipo de cambio.

```bash
node scripts/node/create-change.js feature mi-mejora
node scripts/node/create-change.js hotfix mi-correccion
```

Revisa tus cambios, prepara los archivos que correspondan y publica la rama activa. Mantén `.env`, las credenciales y `.tmp/` fuera de los commits.

```bash
git diff
git add -- ruta/al/archivo
git diff --cached
git commit -m "Describe el cambio"
git push -u origin HEAD
```

Estos comandos muestran las ramas y los cambios de tu rama frente a `main`.

```bash
git fetch origin
git branch -avv
git log --oneline origin/main..HEAD
git diff origin/main...HEAD
```

## Integrar en main y sincronizar los metadatos de PRD

Empieza con el árbol de trabajo limpio. La rama puede estar solo en local o también en `origin`. Si está en ambos lados, deben estar igualadas.

1. Ejecuta el script con la rama del cambio. Valida todo antes de cambiar el repositorio, actualiza `main`, aplica squash con `-X theirs` y crea el commit `Integra feature/mi-mejora`. Si un paso falla o quedan conflictos, muestra el error de Git y qué hacer, y guarda el avance en `.tmp/`. Al volver a ejecutar el mismo comando continúa desde ahí.

   ```bash
   node scripts/node/merge-change.js feature/mi-mejora
   ```

2. Cuando el cambio ya esté desplegado en PRD, ejecuta el retrieve que muestra el script. Usa `manifest/package.xml` del proyecto y el alias `<SF_PROJECT_NAME>-prd`. El retrieve descarga directamente en el proyecto los perfiles y los demás metadatos del manifiesto, incluidos los ajustes de otras personas que ya estén en PRD.

3. Revisa los cambios del retrieve y vuelve a ejecutar el script con `--sync-prd`. Si hay cambios en los directorios de paquetes, crea el commit `Sincroniza metadatos desde PRD para feature/mi-mejora`.

   ```bash
   node scripts/node/merge-change.js feature/mi-mejora --sync-prd
   git push origin main
   ```

Para un hotfix, usa `hotfix/mi-correccion` en ambos comandos. [Guía de integración y sincronización](docs/SCRIPTS.md#integrar-un-cambio-y-sincronizar-prd)
