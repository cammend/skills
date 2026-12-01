# Definición DEMO

## Definición inicial del cliente

- **Necesidad.** El equipo DEMO de soporte revisa manualmente los casos para identificar cuáles requieren atención prioritaria.
- **Objetivo.** Marcar y mostrar los casos de prioridad alta en Salesforce para que los agentes puedan encontrarlos durante su revisión diaria.
- **Personas involucradas.** Persona DEMO A (responsable de soporte), Persona DEMO B (agente) y Persona DEMO C (arquitectura).

## Definición refinada

**Estado DEMO** `APROBADO` por Persona DEMO A el 10 de enero de 2026. La aprobación es parte del escenario ficticio.

El alcance cubre la creación y edición de casos y una vista de lista para el equipo de soporte. Se excluyeron las notificaciones, los cambios de permisos y el recálculo masivo de casos históricos.

| ID | Requisito | Criterios de aceptación |
| --- | --- | --- |
| R1 | Marcar los casos de prioridad alta. | Al guardar un caso con prioridad Alta, la marca queda activa. Al cambiar su prioridad a Media, la marca queda inactiva. |
| R2 | Mostrar los casos marcados en una vista compartida con soporte. | Un agente de soporte ve en la lista el caso marcado al que tiene acceso. El caso desaparece al desmarcarlo y la vista respeta la visibilidad de registros existente. |

Se acordó ampliar el flujo DEMO de clasificación de casos y utilizar la nueva marca como filtro de la vista. En una primera iteración se consideró enviar un correo por cada caso prioritario. Soporte eligió la vista compartida porque su proceso diario ya comienza con una revisión de listas.
