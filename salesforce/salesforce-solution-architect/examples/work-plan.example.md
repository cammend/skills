# Plan de trabajo DEMO

Todos los datos y las tareas son ficticios. Cada subtarea aparece debajo de su tarea general. `[ ]` indica Por hacer y `[X]` indica Hecho.

| # | Título | Descripción | Dependencias | Resultado esperado | Finalizado |
| --- | --- | --- | --- | --- | --- |
| **T1** | **Tarea uno · Marcar casos prioritarios** | Identificar los casos de prioridad alta para la revisión diaria de soporte. Atiende R1. | Definición DEMO aprobada. | La marca se activa y se desactiva al guardar según la prioridad. | `[ ]` |
| T1.1 | Crear el campo | Agregar la casilla `Case.Demo_Is_Priority__c`, con valor inicial falso. **Descripción del campo.** Indica si el caso tiene prioridad Alta y debe aparecer en la vista de revisión diaria de soporte. Se recalcula al crear o editar el caso. | Aprobación de la definición DEMO. | Campo disponible para el flujo y las pruebas. | `[X]` |
| T1.2 | Preparar las pruebas | Crear `DemoCaseClassificationTest`. **Comentario de la clase.** Verifica que guardar un caso con prioridad Alta active la marca, que cambiar su prioridad a Media la desactive y que el flujo conserve la clasificación habitual. | T1.1 | Pruebas preparadas para validar R1 y la clasificación existente. | `[ ]` |
| T1.3 | Ajustar el flujo | Actualizar `Demo_Case_Classification` para calcular la marca al crear o editar un caso y conservar las ramas existentes. **Descripción de la decisión del flujo.** Evalúa la prioridad del caso al guardarlo. El resultado «Prioridad alta» activa la marca y el resultado predeterminado la desactiva. | T1.2 | Todas las pruebas de T1.2 pasan y T1 puede cerrarse. | `[ ]` |
| **T2** | **Tarea dos · Consultar casos prioritarios** | Dar a soporte una vista con los casos que requieren revisión. Atiende R2. | T1 completada. | La vista muestra solo los casos marcados a los que puede acceder cada agente. | `[ ]` |
| T2.1 | Preparar los casos de prueba | Crear en el sandbox DEMO un caso marcado visible, uno sin marca visible y uno marcado fuera del acceso del agente. | T1 y confirmación de los usuarios ficticios de prueba. | Tres casos permiten verificar por separado el filtro y la visibilidad. | `[ ]` |
| T2.2 | Preparar la prueba de aceptación | Preparar un guion para abrir la vista como agente, verificar cuáles de los tres casos aparecen y comprobar que el caso visible desaparezca al cambiar su prioridad a Media. | T2.1 | Guion preparado para validar todos los criterios de R2. | `[ ]` |
| T2.3 | Configurar la vista | Crear `Demo_Priority_Cases` en Case, filtrar por `Demo_Is_Priority__c = true` y compartirla con `Demo_Support_Agents`. La vista sirve para la revisión diaria y aplica la visibilidad existente de registros. | T2.2 | Todas las comprobaciones de T2.2 pasan y T2 puede cerrarse. | `[ ]` |
