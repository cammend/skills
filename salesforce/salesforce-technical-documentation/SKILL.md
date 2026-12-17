---
name: salesforce-technical-documentation
description: Genera y actualiza manuales técnicos en Markdown de soluciones Salesforce ya desarrolladas, con descripción, flujo del proceso, flujo por usuario, componentes e imágenes. Usar cuando se pida documentar una feature o un hotfix, crear un manual técnico, preparar documentación de entrega para el área que da mantenimiento, explicar qué componente hace cada cosa, o agregar capturas a un manual existente, aunque no se mencione la palabra «manual».
---

# Documentación técnica de Salesforce

Prepara el manual de una solución terminada para que otra área la entienda y sepa qué componente revisar cuando deba corregirla.

La definición y el plan de una solución nueva corresponden a [Arquitectura de soluciones Salesforce](../salesforce-solution-architect/SKILL.md). Los cambios de código o configuración corresponden a [Desarrollo Salesforce](../salesforce-development/SKILL.md). Esta skill solo escribe documentación.

## 1. Definir el lector

El lector decide qué entra en el manual. Obtener estos datos de la petición y preguntar solo lo que falte y cambie el resultado:

- **Quién lo usará y con qué herramientas.** Si no se indica, asumir un área técnica que trabaja desde el navegador, en Setup, sin acceso al repositorio ni a SF CLI.
- **Autor y fecha de despliegue a producción** para el encabezado.
- **Si hacen falta capturas** y de qué ambiente.

Con un lector que trabaja desde el navegador, omitir rutas de archivos, comandos, Git, despliegues y referencias a documentos que no puede abrir. Indicar en su lugar la ubicación en Setup. Incluir ese contenido solo si el usuario lo pide.

## 2. Reunir la evidencia

Documentar lo que hace el código, no lo que dice la definición: los documentos de planificación suelen conservar decisiones reemplazadas.

1. Leer el `AGENTS.md`, el manifiesto y la definición en `feature/<nombre>/` o `hotfix/<nombre>/`. Usar el manifiesto como inventario y la definición para entender la necesidad.
2. Leer los metadatos de cada componente: flujos, procesos de aprobación, reglas de validación, Apex, triggers, LWC, colas, grupos, permisos y Custom Metadata. Seguir cada acción automática hasta el componente que la ejecuta.
3. Anotar el nombre API y la etiqueta, porque Setup muestra a veces uno y a veces la otra.
4. Si la versión desplegada puede diferir del repositorio, comparar en modo de solo lectura y avisar al usuario. Los ajustes de permisos o configuración entre ambientes no son el tema del manual.
5. Confirmar la fecha de despliegue en la org si el usuario duda de ella. Salesforce devuelve las fechas en UTC; convertirlas a la hora local antes de escribir el día.

Las consultas a PRD son de solo lectura. No modificar registros ni configuración para documentar.

## 3. Escribir el manual

Guardar en `.tmp/<nombre>/manual-tecnico/manual-tecnico.md`, con las imágenes en `imagenes/`, salvo que el usuario indique otra ruta. Para un hotfix, usar `.tmp/hotfix/<nombre>/manual-tecnico/`. Seguir el [ejemplo de manual](examples/technical-manual.example.md).

Si el manual ya existe, leerlo completo antes de editarlo y conservar los cambios del usuario, incluido el formato de las imágenes.

### Encabezado

```markdown
# Manual Técnico | <nombre de la solución>

**Realizado por:** <correo del autor>

**Fecha de despliegue a producción:** <día de mes de año>
```

### Secciones

Usar estas cuatro. Un índice corto se consulta mejor que uno con secciones de diagnóstico, pruebas o consultas que el lector no pidió.

| Sección | Contenido |
| --- | --- |
| **1. Descripción** | Qué necesidad del negocio originó la solución, qué resuelve, quién decide y qué controla o bloquea. Es la sección más explicativa: debe entenderse sin conocer Salesforce a fondo. Cerrar con cuándo se aplica |
| **2. Flujo general** | Diagrama del proceso, paso a paso, rechazos o devoluciones, bloqueos, documentos y avisos, según existan |
| **3. Flujo por usuario** | Tabla de usuarios con su perfil y participación. Después, una subsección por usuario con sus pasos numerados |
| **4. Componentes** | Tablas por tipo con la ubicación en Setup y qué hace cada uno. Al final, los casos conocidos, si hay |

### Diagrama

Usar Mermaid en horizontal (`flowchart LR`). Dividir las etiquetas largas con `<br/>` para que quepa a lo ancho. Usar líneas continuas para el avance normal y punteadas para rechazos y devoluciones, y explicarlo debajo.

### Acciones automáticas

Cada vez que el texto diga que algo ocurre automáticamente, nombrar el flujo, la clase, el trigger o el proceso que lo hace. Es el dato que permite al lector llegar al componente correcto:

- Insuficiente: «La solicitud se envía automáticamente al Analista».
- Útil: «La solicitud se envía automáticamente al Analista con el flujo `Enviar_Aprobacion`».

### Casos conocidos

El manual describe una solución que funciona. Incluir solo errores confirmados en el código y relevantes para el usuario, como un mensaje de éxito cuando la operación falló o datos que quedan distintos entre dos sistemas. Para cada uno: qué ocurre, causa, qué hacer con el registro y solución propuesta.

No listar todo lo que podría fallar ni explicar qué hacer si falla un envío o aviso que debe funcionar. Comunicar al usuario en la conversación los detalles menores, los riesgos no comprobados y las diferencias entre ambientes, para que decida si van en el manual. Aclarar si un error se reprodujo o solo se identificó leyendo el código.

### Redacción

Escribir en español, con frases directas y el mismo término para cada concepto. Usar los nombres exactos de etapas, campos, botones y mensajes. Poner los nombres API en formato de código y las etiquetas visibles en negrita. Preferir tablas para relaciones y listas numeradas para pasos.

## 4. Imágenes

Incluir únicamente las que ayudan a usar la solución: la página del registro, sus secciones y las acciones del usuario. Omitir flujos en Flow Builder, pantallas de Setup y resultados de pruebas, salvo que se pidan; las tablas ya cubren esa información.

Nombrarlas en orden de aparición, como `01-pagina-registro.png`, e insertarlas así:

```markdown
<figure style="text-align: center; margin: 15px 0;">
    <img src="imagenes/01-pagina-registro.png"
         style="width: 80%; height: auto;">
</figure>

*Figura 1. Página del registro con sus etapas y documentos.*
```

Ajustar el ancho a la forma de la imagen: cerca de 100 % para franjas horizontales, 80 % para páginas completas y 30 % para columnas angostas. El pie describe lo que realmente se ve.

Si todavía no hay captura, dejar la ruta y el pie listos, de modo que el pie indique qué imagen colocar y baste con guardar el archivo con ese nombre. Avisar cuáles faltan.

### Tomar capturas

Requiere autorización del usuario y un ambiente indicado por él. Usar un sandbox, no PRD, salvo petición expresa.

1. Abrir la org con la sesión de SF CLI y un navegador automatizado. Comprobar que el dominio corresponde al ambiente autorizado antes de navegar. La URL de acceso contiene la sesión: no mostrarla ni guardarla.
2. Navegar sin guardar, enviar, aprobar ni editar. Si una captura exige una acción que cambie datos, dejarla pendiente y explicar cómo tomarla.
3. Difuminar nombres de personas, correos, documentos de identidad, montos e identificadores de clientes antes de capturar.
4. Recortar el menú del navegador y los márgenes sin cortar contenido.
5. Abrir cada imagen final y comprobar que esté completa, legible, sin datos personales y que coincida con su pie.

Informar el avance mientras se toman, porque puede tardar varios minutos.

## 5. Verificar y entregar

Releer el manual completo y comprobar que los enlaces del índice funcionen, que cada imagen exista y tenga su pie con la numeración en orden, y que los nombres API coincidan con los metadatos.

Después, contrastar con el código las afirmaciones sobre condiciones, perfiles y destinos. Comprobar visualmente el diagrama si hay un navegador disponible.

Al entregar, resumir en pocas líneas qué contiene el manual, qué imágenes faltan, qué no se pudo comprobar y qué hallazgos quedaron fuera. Recordar que el `.md` se comparte junto con `imagenes/`. Si se retira contenido de un manual existente, conservar la versión anterior en una carpeta aparte.
