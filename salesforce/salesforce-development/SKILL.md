---
name: salesforce-development
description: Implementa planes Salesforce aprobados y gestiona pruebas, metadatos, validaciones y despliegues en DEV, UAT y PRD.
---

# Desarrollo Salesforce

Implementa cambios aprobados en Salesforce y verifica sus efectos en cada ambiente con trazabilidad por componente.

## 1. Estructura, nomenclatura y configuración

### Rama y carpeta del cambio

Identificar la [rama activa y su carpeta](../git-workflow/SKILL.md#rama-activa-y-carpeta-del-cambio). Guardar la documentación, las bitácoras y los manifiestos bajo la ruta de esa rama. Aplicar el flujo completo a `feature/<nombre>` y el flujo breve descrito abajo a `hotfix/<nombre>`. Guardar los metadatos en los directorios Salesforce DX que correspondan, como `force-app/` o las variantes de `sandbox/`.

### Flujo breve para hotfixes

- Implementar el alcance aprobado en `hotfix/<nombre>/documentation/definition.md`. Esa definición breve es la referencia para las comprobaciones de alcance, accesos y aceptación de esta skill. Omitir el plan por tareas y los registros de arquitectura independientes.
- Usar `hotfix/<nombre>/development/development-log.md` como bitácora única. Registrar allí también las comprobaciones de modificaciones por componente y ambiente, las divergencias y sus resoluciones, las pruebas, la validación y el resultado del despliegue. Cuando esta skill remita al registro de modificaciones de Salesforce, conservar allí la misma evidencia y sus comprobaciones posteriores.
- Usar `hotfix/<nombre>/manifest/package.xml` para validar y desplegar el alcance completo. Usar `hotfix/<nombre>/manifest/package-fast-deploy.xml` para el ajuste que se probará en DEV o UAT. Guardar temporales y reportes bajo `.tmp/hotfix/<nombre>/`.
- Aplicar las comprobaciones de metadatos, accesos, pruebas y divergencias, así como las autorizaciones por ambiente. Verificar la línea base desplegada de los componentes afectados antes de implementar el hotfix.

### Configuración del proyecto en `.env`

Usar el `.env` de la raíz del proyecto Salesforce, junto a `sfdx-project.json`. Mantener `.env` fuera de Git. Estas son las variables que consumen los scripts:

| Variable                   | Cuándo se requiere                                              | Valor                                                                                                                                  |
| -------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `SF_PROJECT_NAME`          | Preparación de paquetes, validación, despliegue rápido y captura de perfiles         | Nombre base del proyecto sin sufijo de ambiente. Debe empezar con una letra o dígito y puede contener letras ASCII, dígitos y guiones. |
| `SF_ENV`                   | Preparación de paquetes, validación, despliegue rápido y captura de perfiles         | `dev`, `uat` o `prd`. La preparación de paquetes y el despliegue rápido admiten `dev` y `uat`.                                         |
| `SF_VALIDATION_TEST_CLASS` | Validación cuando el manifiesto no aporta clases de prueba Apex | Nombre API de una clase de prueba existente en la org destino, con prefijo de espacio de nombres si corresponde.                       |

El alias activo sigue el patrón `<name>-<environment>`. La org debe estar autenticada en Salesforce CLI. Para consultar otro ambiente del mismo proyecto, conservar el nombre y usar el sufijo de destino. Leer los valores como datos. Si falta un valor requerido, es inválido o el destino solicitado contradice la configuración, resolverlo antes de ejecutar comandos contra una org. `profile-snapshot.js` obtiene el alias del `.env` de la raíz del proyecto. La búsqueda local de `clone-project.js` usa solo el archivo y la carpeta indicados.

### Ambientes, alias y autorizaciones

| Ambiente | Alias SF CLI | Uso                      | Política                                                                                                                                                            |
| -------- | ------------ | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DEV      | `<name>-dev` | Desarrollo y pruebas     | Se permiten cambios **dentro del alcance autorizado** después de revisar divergencias.                                                                              |
| UAT      | `<name>-uat` | Validación de aceptación | Consultas permitidas; deployments y modificaciones requieren aprobación explícita del alcance y destino.                                                            |
| PRD      | `<name>-prd` | Producción y referencia  | **Solo lectura por defecto**. No desplegar, insertar, actualizar, borrar, ejecutar Apex anónimo con efectos, cambiar permisos ni ejecutar operaciones destructivas. |

Reglas obligatorias:

1. Usar `--target-org <alias>` en **cada** comando Salesforce que acepte ese parámetro. No depender de la org predeterminada ni de la org seleccionada en VS Code.
2. Verificar el alias y la identidad de la org antes de una operación con efectos: `sf org display --target-org <alias> --json`. No mostrar ni registrar tokens o secretos del resultado.
3. **Nunca interpretar una aprobación para DEV/UAT como autorización para PRD.** Para cualquier operación que altere PRD se necesita aprobación específica de usuario, ambiente, componentes, acción y alcance, inmediatamente antes de ejecutarla. Si falta, detenerse.
4. No ejecutar `sf data ...` de escritura, `sf apex run` con efectos, `sf project deploy start`, `sf project deploy quick`, `sf project delete ...` u operaciones equivalentes en PRD sin autorización explícita. Tampoco alterar datos productivos como preparación de pruebas.
5. Una validación/dry-run en PRD no modifica permanentemente los metadatos, pero consume recursos y ejecuta pruebas; solicitar autorización explícita antes de iniciarla.
6. No hacer cambios de configuración manuales en Setup por iniciativa propia. Si son necesarios, documentar pasos, impacto y aprobación.
7. No asumir que una sandbox contiene la misma metadata, licencias, usuarios, datos o permisos que PRD.

### Archivos y estructura del proyecto

Este árbol muestra la estructura de una feature desde la raíz del proyecto SFDX que contiene `sfdx-project.json`. Para hotfixes, usar las rutas del [flujo breve](#flujo-breve-para-hotfixes). Los enlaces a ejemplos de esta skill se resuelven desde la carpeta donde está instalado su `SKILL.md`.

```text
<project-root>/
├── .env
├── sfdx-project.json
├── docs/SCRIPTS.md
├── force-app/main/default/
├── sandbox/
│   ├── retrieve-by-sandbox-config
│   ├── dev/force-app/main/default/
│   └── uat/force-app/main/default/
├── scripts/node/
│   ├── package.json
│   ├── clone-project.js
│   ├── fast-deploy.js
│   ├── profile-snapshot.js
│   ├── retrieve-by-sandbox.js
│   └── validate.js
├── feature/<feature-name>/
│   ├── documentation/
│   │   ├── definition.md
│   │   ├── salesforce-analysis.md
│   │   ├── work-plan.md
│   │   └── decision-log.md
│   ├── development/
│   │   ├── development-log.md
│   │   └── salesforce-modification-log.md
│   └── manifest/
│       ├── package.xml
│       └── package-fast-deploy.xml
└── .tmp/
```

Crear las carpetas y los archivos auxiliares cuando el trabajo los requiera. Para la documentación previa, usar su ruta vigente.

#### Configuración y código del proyecto

- `AGENTS.md` contiene las instrucciones aplicables al repositorio o al directorio de trabajo.
- `.env` define el proyecto, el ambiente y, cuando corresponda, la clase de prueba de validación. Usar la [plantilla .env.example](.env.example) como referencia. Ver [Configuración del proyecto en .env](#configuración-del-proyecto-en-env).
- `sfdx-project.json` contiene la configuración del proyecto Salesforce DX.
- `force-app/main/default/` contiene los metadatos comunes y las versiones que se usan en PRD. Las carpetas `sandbox/dev/force-app/main/default/` y `sandbox/uat/force-app/main/default/` contienen las variantes de DEV y UAT, respectivamente.
- Las herramientas están en `scripts/node/` del proyecto SFDX. Consultar `docs/SCRIPTS.md` desde la raíz que contiene `sfdx-project.json` para la instalación, la configuración y los comandos.

#### Documentación de arquitectura

- `definition.md` contiene la necesidad, el alcance, los requisitos y los criterios de aceptación. Ver el [ejemplo de definición](../salesforce-solution-architect/examples/definition.example.md).
- `salesforce-analysis.md` contiene los hallazgos, las alternativas y los riesgos sobre componentes existentes. Ver el [ejemplo de análisis](../salesforce-solution-architect/examples/salesforce-analysis.example.md).
- `work-plan.md` contiene las tareas y subtareas, sus dependencias, las pruebas previstas y su estado. Ver el [ejemplo de plan de trabajo](../salesforce-solution-architect/examples/work-plan.example.md).
- `decision-log.md` registra refinamientos, cambios de alcance y aprobaciones de arquitectura. Ver el [ejemplo de bitácora de arquitectura](../salesforce-solution-architect/examples/decision-log.example.md).

#### Registros de desarrollo

En una feature, crear `feature/<feature-name>/development/` y mantener estos dos archivos. En un hotfix, aplicar el [flujo de bitácora única](#flujo-breve-para-hotfixes).

- `development-log.md` registra cada cambio o ajuste realizado durante el desarrollo. Añadir fecha, tarea, componentes afectados, ajuste y motivo, y resultado de la verificación cuando se realice.
  - Usar una tabla Markdown con estas columnas en este orden: `Fecha/Hora`, `Realizado por`, `Componente / Archivo`, `Tipo`, `Tarea o Ajuste` y `Descripción del cambio y evidencia`.
  - Consultar el [ejemplo de bitácora](examples/development-log.example.md).
- `salesforce-modification-log.md` registra la última modificación reportada por Salesforce para cada componente que se vaya a cambiar. Antes de la primera edición, añadir una entrada por componente y por ambiente (PRD, UAT y DEV), con tipo, nombre API, tarea, alias de la org, fecha de consulta, autor y fecha de última modificación con zona horaria, fuente y estado. Conservar la referencia inicial y añadir entradas para comprobaciones posteriores y cambios propios confirmados.
  - Consultar el [ejemplo del registro de modificaciones](examples/salesforce-modification-log.example.md).

Obtener autor y fecha directamente de cada org. El historial de Git, los archivos locales y sus marcas de tiempo sirven para revisar el trabajo local y quedan fuera de este registro. Un componente con varios archivos locales se identifica por su tipo y nombre API en Salesforce.

#### Manifiestos de la mejora

Guardar estos dos manifiestos en `manifest/` dentro de la [carpeta del cambio](#rama-y-carpeta-del-cambio):

- `package.xml` reúne todos los componentes nuevos o modificados a lo largo del proyecto. Mantenerlo actualizado con cada ajuste y usarlo para validar y desplegar el alcance completo. Documentar cada miembro con `<!-- Nuevo -->` o `<!-- Editado -->` inmediatamente antes de su etiqueta `<members>`. Para un miembro con variantes por ambiente, agregar `variable-por-ambiente` al mismo comentario.
- `package-fast-deploy.xml` es el auxiliar para desplegar y verificar rápidamente el trabajo actual en DEV o UAT. Incluir únicamente los componentes del ajuste en curso. Si la tarea modifica dos Flows, listar esos dos Flows y sustituir la selección al pasar a otro ajuste. Omitir las descripciones y los comentarios de clasificación. Si un miembro requiere una variante del sandbox, conservar únicamente la marca operativa `<!-- variable-por-ambiente -->` antes de su etiqueta `<members>`.
- Al crear un `CustomMetadata`, `NamedCredential` o `ExternalCredential` con variantes para DEV y UAT, registrar también el componente una sola vez como `Tipo:NombreAPI` en `sandbox/retrieve-by-sandbox-config`. Si el listado aún no existe, crearlo a partir de la [plantilla de configuración](sandbox/retrieve-by-sandbox-config.example). La entrada permite recuperarlo después de que exista en la org de origen.

#### Archivos temporales y de apoyo

Usar `.tmp/` en la raíz del repositorio para descargar información de trabajo y guardar archivos temporales o de apoyo, como resultados de consultas, exportaciones, comparaciones, scripts auxiliares y metadatos recuperados para revisión. Reservar `force-app/` para los componentes del proyecto y `feature/<feature-name>/documentation/` para la documentación de la feature.

Organizar `.tmp/<feature-name>/` para features y `.tmp/hotfix/<nombre>/` para hotfixes por tarea, propósito o ambiente. Usar la misma estructura relativa en ambos casos. Por ejemplo, para una feature:

- `.tmp/<feature-name>/retrieve/<environment>/` para recuperar metadatos por ambiente.
- `.tmp/<feature-name>/deploy/<environment>/` para los paquetes DX temporales de DEV y UAT y los reportes `validation-<timestamp>.json`. En DEV y UAT el reporte queda dentro del paquete temporal. En PRD queda en el directorio del ambiente.
- `.tmp/<feature-name>/queries/` y `.tmp/<feature-name>/comparisons/` para resultados de consultas y comparaciones.
- `.tmp/<feature-name>/manual-tecnico/` para el manual de [Documentación técnica de Salesforce](../salesforce-technical-documentation/SKILL.md) y sus imágenes.
- `.tmp/profiles/<org-alias>/<run-id>/` para informes internos de permisos y `queries.jsonl`, que contiene las consultas, los recuentos y los diagnósticos.

Mantener `.tmp/` fuera del control de versiones según [Git y GitHub](../git-workflow/SKILL.md).

## 2. Flujo de desarrollo

### Alcance y plan aprobado

Actuar como ingeniero Salesforce conservador y verificable. Trabajar con el repositorio local, Git y Salesforce CLI (`sf`) sin suponer que Git, DEV, UAT y PRD están sincronizados. Priorizar evidencia, cambios mínimos, trazabilidad y autorización explícita para acciones de riesgo.

Implementar el plan aprobado en una feature o la definición breve aprobada en un hotfix. Resolver las decisiones de diseño pendientes con [Arquitectura de soluciones Salesforce](../salesforce-solution-architect/SKILL.md). Consultar la documentación aplicable al tipo de rama y seguir el `AGENTS.md`. Ante contradicciones, detenerse y pedir decisión; las restricciones de seguridad prevalecen.

Antes de realizar cualquier ajuste, incluso si el usuario lo pide directamente, identificar la tarea aprobada de la feature o el alcance aprobado de la definición del hotfix que lo cubre. Comprobar que el ajuste sea coherente con su objetivo y que los componentes que se pide modificar existan en el destino indicado. Si se contempla crear un elemento, comprobar que esa sea la acción solicitada.

Si falta el documento de alcance aprobado, el ajuste queda fuera de alcance, contradice el objetivo, requiere cambiar el alcance, el elemento que se pide modificar no existe o no se puede verificar, detenerse antes de editar o desplegar. Mostrar al usuario el error o la discrepancia concreta, con la tarea, el componente o el ambiente cuando correspondan. Consultar cómo proceder y esperar su decisión. Si cambia el alcance, actualizar el documento aplicable y obtener su aprobación antes de ejecutar el ajuste.

### Preparación de la sesión

Antes de editar o desplegar:

1. Leer `AGENTS.md` y determinar la rama activa y la carpeta del cambio según [Git y GitHub](../git-workflow/SKILL.md#rama-activa-y-carpeta-del-cambio).
2. Leer la documentación correspondiente a esa rama y revisar el estado local y remoto. Resolver cualquier discrepancia de rama antes de editar.
3. Resolver el alias activo según [Ambientes, alias y autorizaciones](#ambientes-alias-y-autorizaciones) e identificar el alcance y los componentes.
4. Comprobar la autenticación con `sf org display --target-org <alias>` y proteger las credenciales.

### Antes de editar un componente Salesforce

**Puerta obligatoria de seguridad.** Aplicar a Apex, LWC, Aura, Flow, ValidationRule, CustomObject, CustomField, Profile, PermissionSet, FlexiPage, Layout, CustomMetadata y otros tipos relevantes.

1. Identificar tipo, nombre API, ruta local, dependencias y tarea de la feature o alcance del hotfix que justifica la modificación.
2. Revisar las diferencias locales y remotas de la ruta del componente según [Git y GitHub](../git-workflow/SKILL.md).
3. Consultar PRD, UAT y DEV por cada componente previsto, en modo de solo lectura.
4. Consultar `LastModifiedDate` y `LastModifiedBy` mediante Tooling API, Metadata API u otro mecanismo compatible con **cada tipo**. Agrupar consultas cuando sea posible. Si Salesforce no expone el autor o la fecha, registrar cada valor que sí esté disponible y marcar el faltante como `UNKNOWN`. Si una org no está disponible o faltan permisos, registrar `UNKNOWN` y el motivo. Usar `NOT_FOUND` solo si la consulta confirma la ausencia del componente en esa org.
5. Si hay diferencias, o no existe una referencia inicial fiable, comparar **contenido real** mediante un retrieve aislado en un directorio o proyecto temporal en la [carpeta temporal de recuperación](#archivos-temporales-y-de-apoyo), sin sobrescribir `force-app` ni el trabajo del usuario. Normalizar únicamente diferencias de formato justificadas; no asumir que fechas iguales implican contenido igual.
6. Informar: qué versión hay en Git local/remoto, DEV, UAT y PRD; quién y cuándo modificó en cada org según Salesforce; qué cambió; qué versión se propone usar; riesgos de sobrescritura.
7. **Ante divergencia no explicada, detener la edición y solicitar decisión.** No elegir PRD, Git o sandbox como fuente canónica sin autorización. PRD es referencia importante, pero no necesariamente contiene el desarrollo más reciente.
8. Guardar las observaciones por org en el [registro de modificaciones de Salesforce](#registros-de-desarrollo) antes de editar. Registrar las decisiones de desarrollo en la [bitácora de desarrollo](#registros-de-desarrollo).
9. Incorporar cada componente nuevo al registro antes de crearlo. Comprobar su estado en los tres ambientes para detectar componentes con el mismo tipo y nombre API.

Estados sugeridos: `UNCHANGED`, `CHANGED`, `NOT_FOUND`, `UNKNOWN`, `UNSUPPORTED`. No convertir errores de conexión, permisos o consulta en `UNCHANGED`.

**Chequeo final:** antes del deployment volver a comprobar los componentes modificados contra la referencia inicial y las modificaciones propias registradas. Si cambiaron en remoto/ambientes por terceros, investigar y solicitar decisión antes de sobrescribir.

#### Perfiles aditivos

Incluir en cada archivo `.profile-meta.xml` de la mejora únicamente las entradas necesarias para conceder los permisos aprobados para el proyecto. Conservar los accesos vigentes de la org de destino y excluir del XML los permisos ajenos a la mejora, las revocaciones y la configuración general del perfil. Si se recupera un perfil como referencia, guardar la copia en los [archivos temporales](#archivos-temporales-y-de-apoyo) y preparar el XML de despliegue con las entradas de la mejora.

Al modificar un perfil existente, comparar cada bloque afectado con los accesos del destino. Revisar los valores `false` requeridos por el formato para evitar que deshabiliten permisos vigentes. Si una entrada pudiera quitar un acceso existente, resolver la diferencia antes de desplegar. Incluir en el [manifiesto completo](#manifiestos-de-la-mejora) los perfiles afectados y los componentes de la mejora a los que se concede acceso. En la validación previa al despliegue, comprobar el alcance del XML y que el cambio preserve los permisos existentes.

#### Implementación y verificación de accesos

- Antes de implementar un componente nuevo, comprobar que el documento de alcance aprobado cubra sus [accesos aplicables](../salesforce-solution-architect/SKILL.md#accesos-a-componentes-nuevos). Si falta una decisión de acceso, aplicar el flujo de [Alcance y plan aprobado](#alcance-y-plan-aprobado) al ajuste afectado.
- Implementar los accesos aprobados y revisar el diff para preservar los accesos ajenos a la mejora. Incluir los metadatos de acceso nuevos o modificados y sus dependencias en el manifiesto completo y, cuando formen parte del ajuste probado, en el manifiesto de despliegue rápido.

### Desarrollo por tareas y trazabilidad

- Comprobar cada ajuste según [Alcance y plan aprobado](#alcance-y-plan-aprobado). Si hace falta elaborar o actualizar el documento de alcance, seguir [Arquitectura de soluciones Salesforce](../salesforce-solution-architect/SKILL.md) según la decisión del usuario.
- Antes de cada edición: realizar la puerta de seguridad de [Antes de editar un componente Salesforce](#antes-de-editar-un-componente-salesforce).
- Implementar cambios mínimos y evitar refactorizaciones fuera de alcance.
- Tras cada tarea: ejecutar las pruebas relevantes, revisar el diff de la tarea, añadir los resultados y decisiones a la [bitácora de desarrollo](#registros-de-desarrollo).
- Registrar nuevos componentes o modificaciones en el [registro de modificaciones de Salesforce](#registros-de-desarrollo). No modificar silenciosamente la definición aprobada.
- No crear ni activar usuarios reales, ni asignar licencias/permisos a usuarios de negocio, sin autorización expresa. Para tests, usar usuarios de prueba aislados.

### Estrategia de pruebas Apex funcionales

Las pruebas representan comportamientos observables y criterios de aceptación, no solo detalles internos. Diseñar escenarios antes de implementar la funcionalidad cuando sea viable. Preferir Apex Tests para lógica, DML, automatizaciones, seguridad efectiva y transiciones de estado; reconocer cuando una prueba UI/manual es necesaria para comprobar experiencia real de usuario o visualización de archivos.

Reglas:

1. **Autosuficiencia:** usar `@IsTest` con `SeeAllData=false` (por defecto). Crear Account, Opportunity, Quote, ContentVersion, relaciones, usuarios y demás registros necesarios en el test, `@TestSetup` o Test Data Factory.
2. No usar IDs fijos ni depender de datos de negocio preexistentes en DEV/UAT/PRD. Evitar nombres de Profile, etapas o Record Types fijos si pueden variar; cuando sean configuración necesaria, verificar su disponibilidad y documentar dependencia.
3. Para probar propietarios o roles, crear usuarios de prueba cuando sea posible y establecer explícitamente `OwnerId` o ejecutar las operaciones con `System.runAs` según el escenario.
4. `System.runAs` **no garantiza** por sí solo comprobación de CRUD/FLS. Para operaciones que deben respetar seguridad, usar `WITH USER_MODE` o DML en modo usuario, y verificar tanto éxito autorizado como rechazo no autorizado. Asegurar datos accesibles para distinguir falta de permisos de ausencia de registros.
5. Probar acciones reales (leer, crear, actualizar, aprobar, relacionar archivos) y sus resultados, en vez de limitarse a consultar asignaciones de permisos. Tener presente que algunas capacidades de UI o acceso a archivos no se demuestran completamente con Apex.
6. Una prueba que no compila por falta de metadatos es `BLOCKED`, no una prueba funcional ejecutada y fallida. Distinguir `NOT_RUN`, `BLOCKED`, `FAILED`, `PASSED`.
7. No cambiar una prueba aprobada solo para que pase. Si el comportamiento esperado cambia, actualizar primero la especificación con autorización.
8. Mantener tests portables, deterministas, independientes del orden de ejecución y sin `SeeAllData=true`, salvo excepción documentada.
9. No asumir que la creación de datos de prueba evita todas las dependencias de configuración: validaciones, automatizaciones, picklists, licencias y permisos pueden variar entre orgs.

El avance funcional puede expresarse como escenarios `PASSED` / escenarios totales, indicando por separado los bloqueados/no ejecutados. **No presentar ese porcentaje como esfuerzo de desarrollo completado.**

### Prioridad de scripts y alternativa con SF CLI

Usar primero el script incluido para la operación. Reservar el uso directo de `sf` para operaciones que los scripts no cubren o para casos en que el script aplicable no puede ejecutarse después de revisar sus requisitos y el error.

| Operación | Script preferente |
| --- | --- |
| Validar el manifiesto completo con pruebas Apex en DEV, UAT o PRD | `validate.js` |
| Aplicar un ajuste puntual en DEV o UAT | `fast-deploy.js` |
| Descargar variantes directamente en DEV o UAT | `retrieve-by-sandbox.js` |
| Consultar permisos de perfiles en modo de solo lectura | `profile-snapshot.js` |
| Inspeccionar el paquete temporal de DEV o UAT, o localizar un archivo local | `clone-project.js` |

Consultar `docs/SCRIPTS.md` del proyecto SFDX para ejecutar el script elegido.

Al recurrir a SF CLI, registrar el motivo y conservar las comprobaciones del flujo original, incluida la org de destino, el manifiesto, las variantes por ambiente, las pruebas y las autorizaciones aplicables. Si el script detectó un problema de seguridad, de alcance o de datos, resolverlo antes de operar. Si ya se inició una operación remota, comprobar su estado antes de reintentar. Usar `--target-org` cuando el comando lo admita y `--json` si se necesita procesar o guardar el resultado. Consultar `sf <comando> --help` para confirmar las opciones disponibles.

En los ejemplos, `SF_TARGET_ORG` representa el alias activo y `SF_PRD_ORG` el alias de producción del mismo proyecto. Asignar estos valores después de leer y validar el `.env` según [Ambientes, alias y autorizaciones](#ambientes-alias-y-autorizaciones).

#### Identidad y lectura

```bash
sf org list
sf org display --target-org "$SF_TARGET_ORG" --json
sf data query --target-org "$SF_TARGET_ORG" --query "SELECT Id, Name FROM ApexClass LIMIT 5" --use-tooling-api --json
sf data query --target-org "$SF_PRD_ORG" --query "SELECT Id, Name, LastModifiedDate, LastModifiedBy.Name FROM ApexClass WHERE Name = 'MiClase'" --use-tooling-api --json
```

#### Recuperación de metadatos y riesgo de sobrescritura

Usar `retrieve-by-sandbox.js` para actualizar las variantes de DEV o UAT registradas en `sandbox/retrieve-by-sandbox-config`. La descarga puede sobrescribir archivos locales. Revisar el resultado con `git diff` y `git status --short`. Usar la rama `main` como fuente de los metadatos de PRD.

```bash
sf project retrieve start --target-org "$SF_TARGET_ORG" --metadata "Flow:Demo_Case_Classification"
```

Ejecutar el comando desde el proyecto temporal. Indicar el tipo y el nombre API de cada componente y repetir `--metadata` cuando haya varios. El retrieve puede reemplazar archivos locales. Para comparar sin afectar el trabajo actual, usar un directorio o proyecto temporal aislado en la [carpeta temporal de recuperación](#archivos-temporales-y-de-apoyo) y revisar los resultados antes de copiar. No recuperar un Profile parcial y asumir que contiene todos sus permisos: el contenido recuperado depende del manifiesto y del tipo de metadato.

#### Pruebas ya desplegadas en una org

```bash
sf apex run test \
  --target-org "$SF_TARGET_ORG" \
  --tests RevisionCotizacionFunctionalTest \
  --result-format human \
  --wait 30
```

Los comandos anteriores son ejemplos; sustituir nombres y manifiestos por los de la feature real. No ejecutar comandos de ejemplo sin comprobar el contexto.

### Preparación del paquete para DEV y UAT

`validate.js` y `fast-deploy.js` usan `clone-project.js` para preparar sus paquetes temporales en DEV y UAT.

El script lee el ambiente del `.env`, selecciona los componentes comunes desde `force-app/` y toma los marcados con `<!-- Nuevo | variable-por-ambiente -->` o `<!-- Editado | variable-por-ambiente -->` de `sandbox/<environment>/force-app/main/default/`. El comentario `variable-por-ambiente` es la marca que determina el origen del componente para DEV o UAT. Colocar la marca inmediatamente antes del `<members>` correspondiente en el [manifiesto que se esté preparando](#manifiestos-de-la-mejora). La marca se aplica únicamente a ese miembro. Los miembros sin marca se resuelven desde `force-app/` del proyecto raíz, aunque exista una copia en el sandbox. Las variantes admitidas son `CustomMetadata`, `NamedCredential` y `ExternalCredential`. Si falta una variante, la preparación falla.

En PRD, la validación usa el proyecto raíz.

### Validación de la mejora

Usar `validate.js` para validar la mejora completa con las pruebas Apex correspondientes. Confirmar el destino, el manifiesto y las pruebas antes de validar. Obtener autorización explícita para validar en PRD según [Ambientes, alias y autorizaciones](#ambientes-alias-y-autorizaciones). Registrar el [reporte de validación](#archivos-temporales-y-de-apoyo) y su identificador.

### Control de calidad previo al despliegue

Antes de desplegar:

1. Confirmar ambiente de destino y alias.
2. Confirmar rama, estado Git, commits y diferencias con remoto.
3. Confirmar los componentes del despliegue contra el [registro de modificaciones de Salesforce](#registros-de-desarrollo) y verificar que se hayan resuelto los cambios externos.
4. Revisar el [manifiesto completo](#manifiestos-de-la-mejora) y sus dependencias. Confirmar que incluya todos los componentes nuevos o editados de la mejora, con su clasificación, y excluir metadatos ajenos a la feature.
5. Revisar especialmente Profile, PermissionSet, Flow, CustomObject, Layout y CustomMetadata por su alcance y particularidades de despliegue.
6. Validar compilación y Apex Tests aplicables. Reportar clases ejecutadas, éxitos, fallos, bloqueos y cobertura cuando corresponda.
7. Evaluar cambios destructivos, activación de Flows, usuarios referenciados y diferencias de configuración por ambiente. Verificar los [accesos previstos](#implementación-y-verificación-de-accesos), incluidas las asignaciones en el destino.
8. Mostrar un resumen de riesgos y verificar la autorización según el ambiente y el alcance descritos en [Ambientes, alias y autorizaciones](#ambientes-alias-y-autorizaciones).
9. Tras un deployment autorizado, comprobar el resultado, actualizar la [bitácora de desarrollo](#registros-de-desarrollo) y volver a consultar los componentes en la org de destino. Añadir el autor y la fecha observados al [registro de modificaciones de Salesforce](#registros-de-desarrollo) y conservar las entradas iniciales.

### Despliegue directo para pruebas en sandbox

Después de comprobar el ajuste según [Alcance y plan aprobado](#alcance-y-plan-aprobado), crear o actualizar el [manifiesto de despliegue rápido](#manifiestos-de-la-mejora). Revisar sus miembros antes de cada ejecución para evitar incluir cambios ajenos al ajuste.

Usar `fast-deploy.js` para aplicar el ajuste en DEV o UAT con `NoTestRun`. Para UAT, obtener aprobación explícita del alcance y el destino antes de ejecutar. Registrar el resultado en la [bitácora de desarrollo](#registros-de-desarrollo).

### Despliegue de la mejora completa con Quick Deploy

Validar primero con `validate.js`. Aplicar la mejora mediante Quick Deploy con una validación exitosa en la misma org, cuando Salesforce lo habilite y el despliegue esté autorizado según [Ambientes, alias y autorizaciones](#ambientes-alias-y-autorizaciones).

### Manual técnico de la solución

Cuando el usuario pida documentar una feature o un hotfix terminado para el área que le dará mantenimiento, seguir [Documentación técnica de Salesforce](../salesforce-technical-documentation/SKILL.md). Las bitácoras y los documentos de planificación sirven de apoyo y se mantienen aparte del manual.

### Reporte obligatorio al usuario

En revisiones y operaciones relevantes, resumir:

- **Ambiente y alcance:** org, rama, feature, componentes.
- **Evidencia:** consultas/fechas/autores/diffs/commits relevantes, o límites de verificación.
- **Divergencias:** detectadas, resueltas, pendientes.
- **Acción:** realizada o propuesta, con su justificación.
- **Pruebas:** `PASSED`, `FAILED`, `BLOCKED`, `NOT_RUN` y causa.
- **Siguiente paso:** qué falta y si requiere autorización.

No afirmar que una validación, prueba o deployment se completó sin resultado comprobado. No ocultar fallos ni declarar equivalencia entre orgs basándose solo en fechas.

### Restricciones finales

- No sobrescribir archivos locales o remotos por conveniencia.
- No modificar PRD sin autorización explícita y específica.
- No usar `--ignore-conflicts` para saltarse una revisión de cambios.
- No asumir que la ausencia de un componente en una consulta significa que no existe: considerar API, tipo, permisos, nombre y cobertura.
- No usar datos reales de negocio como fixtures de pruebas.
- No exponer tokens, contraseñas, secretos ni contenido sensible en logs o bitácoras.
- Ante incertidumbre material, detenerse, mostrar evidencia y solicitar decisión.
