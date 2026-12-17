# Instrucciones para asistentes de IA en Salesforce DX

Si eres un asistente de IA que trabaja en este proyecto, consulta las skills de Salesforce según la tarea. Identifica cada skill por el campo `name` de su `SKILL.md`.

| Skill | Cuándo usarla |
| --- | --- |
| `salesforce-solution-architect` | Definir requisitos, analizar el impacto en Salesforce y preparar o actualizar el plan de trabajo. |
| `salesforce-development` | Implementar ajustes aprobados, gestionar metadatos y variantes por ambiente, probar, validar y desplegar. |
| `salesforce-technical-documentation` | Crear o actualizar el manual técnico de una solución ya desarrollada, con sus flujos, componentes e imágenes. |
| `git-workflow` | Gestionar ramas, revisar el historial y los cambios, preparar commits y trabajar con pull requests. |

Busca primero una copia local en el proyecto, por ejemplo en `.agents/skills/<nombre>/SKILL.md` o en el directorio de skills configurado para este repositorio. Si no está ahí, consulta el catálogo o los directorios de skills del asistente que estés usando. Si tienes acceso al repositorio desde el que se instalaron las herramientas, también puedes consultar `salesforce/<nombre>/SKILL.md` desde su raíz.

Abre el `SKILL.md` correspondiente antes de aplicar su flujo. Resuelve los enlaces de la skill desde el archivo que los contiene. Si no puedes localizar una skill necesaria para la tarea, indica su nombre y pide la ubicación antes de ejecutar pasos que dependan de sus instrucciones.

La [guía de scripts](docs/SCRIPTS.md) explica cómo usar las herramientas instaladas en `scripts/node/` del proyecto SFDX. Ejecuta los comandos desde la raíz que contiene `sfdx-project.json`.
