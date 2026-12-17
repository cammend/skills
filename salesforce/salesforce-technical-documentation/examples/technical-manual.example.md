# Manual Técnico | Solicitud de Descuento

**Realizado por:** autor@example.com

**Fecha de despliegue a producción:** 15 de enero de 2026

<!-- Ejemplo con una solución ficticia. Adaptar las subsecciones a lo que exista en la solución real. -->

## Contenido

1. [Descripción](#1-descripción)
2. [Flujo general](#2-flujo-general)
3. [Flujo por usuario](#3-flujo-por-usuario)
4. [Componentes](#4-componentes)

---

## 1. Descripción

Los descuentos especiales deben ser autorizados por gerencia antes de presentar la cotización al cliente. La solución lleva esa autorización a Salesforce y la conecta con la cotización, para que no avance sin la respuesta correspondiente.

Para ello se creó el objeto **Solicitud de Descuento** (`Solicitud_Descuento__c`), que reúne el porcentaje solicitado, la justificación y el historial de aprobación.

La solución cubre estas necesidades:

- **Justificar el descuento.** La solicitud no se puede enviar sin una justificación.
- **Asignar la decisión a su responsable.** Gerencia de Ventas aprueba o rechaza.
- **Bloquear la cotización.** No se puede presentar mientras el descuento esté pendiente.

Se aplica a las cotizaciones con un descuento mayor al 10 %.

<figure style="text-align: center; margin: 15px 0;">
    <img src="imagenes/01-pagina-solicitud.png"
         style="width: 80%; height: auto;">
</figure>

*Figura 1. Solicitud de Descuento con su etapa, porcentaje y justificación.*

---

## 2. Flujo general

```mermaid
flowchart LR
    A[Borrador] -->|Ventas envía| B[Pendiente<br/>Autorización]
    B -->|Gerencia<br/>aprueba| C[Autorizado]
    B -.->|Gerencia<br/>rechaza| A
```

Las líneas continuas muestran el avance normal; las punteadas, los rechazos.

### 2.1. Paso a paso

| Paso | Qué ocurre | Quién o qué lo hace |
| --- | --- | --- |
| 1 | Se registra un descuento mayor al 10 % en la cotización | Asesor de ventas |
| 2 | Se crea la solicitud en **Borrador** | Automático: flujo `Crear_Solicitud_Descuento` |
| 3 | Se envía la solicitud con **Enviar para aprobación** | Asesor de ventas; proceso `Autorizacion_Descuento` |
| 4 | Se aprueba y pasa a **Autorizado** | Gerencia de Ventas; proceso `Autorizacion_Descuento` |
| 5 | La cotización ya puede presentarse | Flujo `Validar_Presentacion_Cotizacion` |

### 2.2. Rechazos

Al rechazar, la solicitud vuelve a Borrador y el flujo `Crear_Tarea_Correccion` crea automáticamente una tarea para el propietario.

---

## 3. Flujo por usuario

| Usuario | Perfil | Participación |
| --- | --- | --- |
| Asesor de ventas | Ventas | Envía y corrige la solicitud |
| Gerencia de Ventas | Gerencia | Autoriza o rechaza |

### 3.1. Asesor de ventas

1. Abre la solicitud creada desde la cotización.
2. Completa **Justificación**.
3. Selecciona **Enviar para aprobación**.

### 3.2. Gerencia de Ventas

Recibe las solicitudes en la cola **Autorización de Descuentos**.

1. Revisa el porcentaje y la justificación.
2. Selecciona **Aprobar** o **Rechazar**.

---

## 4. Componentes

Todos se consultan desde **Setup**. Use el nombre API para localizarlos.

### 4.1. Flujos

**Ubicación:** Setup > Flows

| Flujo | Qué hace |
| --- | --- |
| `Crear_Solicitud_Descuento` | Crea la solicitud desde la cotización |
| `Validar_Presentacion_Cotizacion` | Bloquea la cotización sin descuento autorizado |
| `Crear_Tarea_Correccion` | Crea la tarea después de un rechazo |

### 4.2. Procesos de aprobación y colas

**Ubicación:** Setup > Approval Processes y Setup > Queues

| Proceso | Cuándo se usa | Cola que aprueba |
| --- | --- | --- |
| `Autorizacion_Descuento` | Al enviar una solicitud | Autorización de Descuentos (`Autorizacion_Descuentos`) |

### 4.3. Reglas de validación

**Ubicación:** Setup > Object Manager > Solicitud de Descuento > Validation Rules

| Regla | Qué controla |
| --- | --- |
| `Justificacion_Requerida` | No se puede salir de Borrador sin justificación |

### 4.4. Casos conocidos

#### La solicitud muestra un porcentaje anterior

- **Qué ocurre:** el porcentaje de la solicitud no cambia al modificar la cotización.
- **Causa:** el flujo `Crear_Solicitud_Descuento` copia el valor solo al crear la solicitud.
- **Qué hacer con el registro:** actualizar el porcentaje en la solicitud antes de enviarla.
- **Solución propuesta:** actualizar la solicitud en Borrador cuando cambie el descuento de la cotización.
