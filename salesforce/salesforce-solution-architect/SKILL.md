---
name: salesforce-solution-architect
description: Define soluciones Salesforce y prepara requisitos, criterios de aceptación y planes técnicos para aprobación.
---

# Arquitectura de soluciones Salesforce

Define con el usuario la solución Salesforce y prepara el plan que guiará su implementación.

## Propósito y alcance

Acordar con el usuario la definición de la solución, el plan de trabajo o ambos, según el encargo. Leer el `AGENTS.md` aplicable y la documentación existente. Consultar fuentes pertinentes en modo de solo lectura cuando ayuden a tomar una decisión. Esta skill modifica únicamente los documentos de planificación. La implementación, la configuración de Salesforce, las pruebas y el despliegue corresponden a la etapa de desarrollo.

## Definición de la solución

Antes de escribir, identificar la [rama activa y su carpeta](../git-workflow/SKILL.md#rama-activa-y-carpeta-del-cambio). En `feature/<nombre>`, aplicar el flujo completo de definición y planificación. En `hotfix/<nombre>`, aplicar la definición breve de hotfix.

### Definición breve de hotfix

Usar únicamente `hotfix/<nombre>/documentation/definition.md` para documentar y aprobar el alcance. Describir el problema observado en PRD, la corrección y los componentes afectados, cómo verificar el resultado y cualquier paso de puesta en servicio con su responsable. Si se crea un componente, incluir los [accesos aplicables](#accesos-a-componentes-nuevos). Marcar el documento como `APROBADO` con aprobación explícita y entregarlo a [Desarrollo Salesforce](../salesforce-development/SKILL.md). Registrar los refinamientos del alcance en el mismo documento. Omitir el análisis, el plan por tareas y la bitácora de decisiones independientes.

### Definición de una feature

1. Identificar el problema, el objetivo, las personas involucradas, las reglas de negocio y los límites del alcance. Redactar criterios de aceptación que describan resultados observables.
2. Revisar los procesos y capacidades existentes que sean pertinentes. Registrar la evidencia que sustenta las decisiones, las suposiciones y las preguntas abiertas. Consultar al usuario cuando quede pendiente una decisión que afecte el alcance o la solución.
3. Comparar alternativas viables cuando exista una decisión que tomar. Considerar la reutilización de capacidades actuales, el impacto para los usuarios, las dependencias y los riesgos. Recomendar una opción y documentar la que el usuario elija, con su justificación.

## Plan de trabajo y aprobación

1. Traducir la solución acordada en tareas ordenadas. Para cada tarea, indicar su ID, el requisito que atiende, los componentes previstos, las dependencias, el resultado esperado y cómo verificar los criterios de aceptación.
2. Registrar las decisiones pendientes y señalar cuáles impiden iniciar alguna tarea. Revisar que el plan cubra los requisitos acordados y que los criterios de aceptación permitan validar el resultado.
3. Presentar la definición o el plan para revisión. Marcar el entregable como `APROBADO` solo con aprobación explícita. Si se solicita revisar un acuerdo aprobado, confirmar con el usuario su reapertura y registrar los cambios en la bitácora. Entregar el plan aprobado a [Desarrollo Salesforce](../salesforce-development/SKILL.md) para su implementación.

### Accesos a componentes nuevos

Evaluar el acceso de cada componente nuevo aunque la solicitud omita los permisos. Identificar quién debe usarlo (usuarios de negocio, usuarios de integración o automatizaciones), qué operaciones necesita y por qué vía. Para objetos y campos, revisar los permisos de objeto (CRUD), la seguridad a nivel de campo (FLS) y, cuando corresponda, el acceso a registros y la exposición en la interfaz. Para otros componentes, revisar los controles aplicables, como ejecución de Flow o Apex, visibilidad de aplicaciones y pestañas o compartición de vistas y carpetas.

Registrar en `work-plan.md` para una feature o en `definition.md` para un hotfix el nombre API del componente, los destinatarios, el acceso mínimo requerido y el mecanismo concreto con su nombre cuando corresponda (perfil, conjunto de permisos, grupo de conjuntos de permisos, regla de compartición u otro). Revisar qué configuración existente se puede reutilizar y si hacen falta cambios de metadatos o asignaciones por ambiente. Para cada asignación necesaria, indicar destinatarios, ambiente, responsable y momento de ejecución. Si el acceso existente es suficiente o el componente carece de controles de acceso aplicables, registrar el motivo.

Incluir los cambios de acceso y sus dependencias como subtareas en una feature o en el alcance de un hotfix. Agregar criterios de aceptación que comprueben el uso efectivo por un destinatario representativo y las restricciones pertinentes. Si faltan destinatarios o niveles de acceso y la configuración existente no permite determinarlos, resolver la decisión con el usuario antes de aprobar el alcance afectado.

## Documentación de la feature

Guardar los documentos nuevos en `feature/<feature-name>/documentation/`, siguiendo la convención de nombres de [Git y GitHub](../git-workflow/SKILL.md).

```text
feature/<feature-name>/documentation/
├── definition.md
├── salesforce-analysis.md
├── work-plan.md
└── decision-log.md
```

- `definition.md` describe la necesidad, el alcance, los requisitos, los criterios de aceptación y la solución acordada.
  - Durante el desarrollo, modificar la definición únicamente cuando se acuerde explícitamente un cambio de alcance.
  - Organizar el documento en dos secciones. La primera recoge la definición inicial del cliente. La segunda recoge los problemas y la solución tal como se precisaron durante las iteraciones.
  - Consultar el [ejemplo de definición](examples/definition.example.md).
- `salesforce-analysis.md` reúne los hallazgos sobre los componentes existentes que se pueden reutilizar. Para cada modificación prevista, identificar las funcionalidades que podrían verse afectadas y clasificar el riesgo de fallo como bajo, medio o alto según la importancia o la complejidad del proceso.
  - Consultar el [ejemplo de análisis](examples/salesforce-analysis.example.md).
- `work-plan.md` describe las tareas, su orden, sus dependencias y los resultados esperados.
  - Presentar las tareas y subtareas en una tabla Markdown. Usar las columnas `#` (ID), `Título`, `Descripción`, `Dependencias`, `Resultado esperado` y `Finalizado`. Registrar el estado como `[ ]` (Por hacer) o `[X]` (Hecho). Resaltar en negrita el ID y el título de cada tarea general.
  - Organizar el plan en tareas generales que se puedan cargar en una plataforma de gestión de proyectos y que sean comprensibles para áreas no técnicas. Cada tarea general incluye un ID (`T1`, `T2`, `T3`), un título, una descripción y una casilla de estado (Hecho o Por hacer).
  - Desglosar cada tarea general en subtareas técnicas con ID (`T1.1`, `T1.2`, `T2.1`), título, descripción y casilla de estado. Detallar el trabajo en Salesforce, MuleSoft, SAP o los sistemas pertinentes, incluidos objetos, campos, flujos o clases Apex cuando corresponda. Las subtareas deben incluir lo necesario para implementar el cambio directamente en Salesforce cuando aplique.
  - Redactar cada subtarea con suficiente detalle para que, durante el desarrollo, su contenido se pueda usar para documentar todos los componentes que lo admitan. Explicar el propósito de cada componente, la regla de negocio que aplica y el comportamiento relevante. Incluir el texto de la descripción del objeto o campo, de una decisión o de sus resultados en un nodo de Flow, o del comentario en una clase Apex, según corresponda.
  - Incluir siempre una subtarea de pruebas para cada tarea general. Ordenar las subtareas así:
    1. Crear los componentes que sirvan de base para la implementación.
    2. Preparar las pruebas que validan toda la tarea general. Cuando corresponda, usar una clase de pruebas para comprobar que la tarea se completó.
    3. Implementar el código, los flujos u otros componentes previstos. Usar las pruebas para verificar el avance y dar por terminada la tarea general cuando todas pasen.
  - Consultar el [ejemplo de plan de trabajo](examples/work-plan.example.md).
- `decision-log.md` registra las decisiones, los cambios de alcance y las aprobaciones durante la definición técnica y sus iteraciones. Durante la implementación, [Desarrollo Salesforce](../salesforce-development/SKILL.md#registros-de-desarrollo) registra los ajustes en su propia bitácora de desarrollo.
  - Usar exclusivamente una tabla Markdown con las columnas `Fecha/Hora`, `Realizado por` y `Descripción del refinamiento`, en ese orden.
  - Cuando un refinamiento cambie la descripción de una subtarea o de sus componentes, registrar en `Descripción del refinamiento` el ID de la subtarea, los componentes afectados y qué se precisó. Incorporar el detalle necesario para la implementación en la subtarea del plan de trabajo.
  - Consultar el [ejemplo de bitácora](examples/decision-log.example.md).
