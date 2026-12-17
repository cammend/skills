# Skills y herramientas por sistema

Repositorio de skills para asistentes de IA, organizadas por sistema. Cada sistema tiene su propia carpeta y un README que describe las skills y herramientas disponibles.

## Sistemas disponibles

| Sistema                            | Contenido                                                                                    |
| ---------------------------------- | -------------------------------------------------------------------------------------------- |
| [Salesforce](salesforce/README.md) | Arquitectura de soluciones, desarrollo, documentación técnica, flujo de trabajo con Git y scripts de Salesforce DX. |

## Skills y herramientas de Salesforce

| Skill                                                                           | Cuándo usarla                                                                        |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [Arquitectura de soluciones Salesforce](salesforce/salesforce-solution-architect/SKILL.md) | Definir requisitos, evaluar alternativas y preparar el plan de trabajo.              |
| [Desarrollo Salesforce](salesforce/salesforce-development/SKILL.md)                        | Implementar el plan, gestionar metadatos y validar o desplegar cambios por ambiente. |
| [Documentación técnica Salesforce](salesforce/salesforce-technical-documentation/SKILL.md) | Crear o actualizar el manual técnico de una solución ya desarrollada.                |
| [Git](salesforce/git-workflow/SKILL.md)                                                    | Trabajar con ramas, revisar cambios y gestionar commits.                            |

### Instalar las skills de Salesforce

Con Node.js 22 o posterior, ejecuta el [instalador de skills](salesforce/install-skills.js) desde la raíz de este repositorio. Pasa el directorio donde tu asistente busca skills. Por ejemplo, para instalarlas localmente en un proyecto:

```bash
node salesforce/install-skills.js "/ruta/a/mi proyecto Salesforce/.agents/skills"
```

La ruta base se crea si hace falta. El instalador copia directamente ahí las carpetas `git-workflow/`, `salesforce-development/`, `salesforce-solution-architect/` y `salesforce-technical-documentation/` con sus `SKILL.md`, ejemplos de documentación y bitácoras, y plantillas de configuración. Al reinstalar, reemplaza los archivos coincidentes. Los scripts se copian al proyecto SFDX con el instalador de herramientas.

### Instalar las herramientas de Salesforce

Con Node.js 22 o posterior, ejecuta el [instalador](salesforce/install-tools.js) desde la raíz de este repositorio. Pasa la ruta de un proyecto Salesforce DX existente que contenga `sfdx-project.json`.

```bash
node salesforce/install-tools.js "/ruta/a/mi proyecto Salesforce"
```

| Destino en el proyecto | Contenido |
| --- | --- |
| `README.md` | Guía de trabajo del proyecto Salesforce DX. |
| `AGENTS.md` | Identificación y ubicación de las skills para asistentes de IA. |
| `scripts/node/` | Scripts y `package.json`. |
| `.env.example` | Plantilla de configuración del proyecto. |
| `sandbox/retrieve-by-sandbox-config.example` | Plantilla de la lista de metadatos por ambiente. |
| `docs/SCRIPTS.md` | Guía de instalación, configuración y uso manual de los scripts. |

Cada ejecución reemplaza los archivos de la tabla si ya existen. Revisa los cambios con `git diff` y los archivos nuevos con `git status --short`. Para copiar los archivos `SKILL.md`, usa el instalador de skills de la sección anterior.

El instalador también crea `.tmp/`, `sandbox/dev/force-app/main/default/` y `sandbox/uat/force-app/main/default/` si faltan. Conserva el contenido existente de esas carpetas.

Después de la copia, entra en la raíz del proyecto Salesforce y ejecuta `npm install --prefix scripts/node`. Si te falta `.env`, créalo a partir de `.env.example`. Para descargar variantes de sandbox, prepara `sandbox/retrieve-by-sandbox-config` a partir de su plantilla. Consulta la [guía de scripts de Salesforce](salesforce/docs/SCRIPTS.md) para ver su uso.
