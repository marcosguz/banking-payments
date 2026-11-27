# Arquitectura del backend

## 1. Visión general

Banking Payments API implementa una arquitectura en capas orientada a la separación de responsabilidades, mantenibilidad, consistencia transaccional e integridad financiera.

Se prioriza una arquitectura monolítica modular, evitando incorporar infraestructura distribuida innecesaria para el alcance de la prueba técnica.

```mermaid
flowchart TD
    Client[HTTP Client / Angular]
    Filter[RequestLoggingFilter]
    Interceptor[IdempotencyKeyInterceptor]
    Controller[REST Controllers]
    Service[Business Services]
    Mapper[MapStruct Mappers]
    Repository[Spring Data JPA]
    Database[(PostgreSQL)]
    Handler[GlobalExceptionHandler]
    Response[ApiResponseFactory]

    Client --> Filter
    Filter --> Interceptor
    Interceptor --> Controller
    Controller --> Service
    Service --> Repository
    Service --> Mapper
    Repository --> Database
    Controller --> Response
    Controller -. Exceptions .-> Handler
    Handler --> Response
    Response --> Client
```

El interceptor de idempotencia aplica a los endpoints de creación de pagos y devoluciones.

## 2. Principios arquitectónicos

- Separación de responsabilidades.
- Inversión de dependencias mediante interfaces.
- Inyección de dependencias por constructor explícito.
- Centralización de reglas de negocio.
- DTOs inmutables mediante Java Records.
- Separación entre persistencia y contratos HTTP.
- Atomicidad de las operaciones financieras.
- Manejo centralizado de excepciones.
- Trazabilidad de solicitudes.
- Simplicidad arquitectónica.

## 3. Arquitectura en capas

| Paquete | Responsabilidad |
|---|---|
| controller | Exposición de endpoints REST, validación y delegación |
| service | Contratos de servicios |
| service.impl | Implementación de reglas de negocio y gestión transaccional |
| service.mapper | Interfaces de mapeo mediante MapStruct |
| service.mapper.impl | Implementaciones generadas automáticamente |
| repository | Consultas, persistencia, proyecciones y bloqueos |
| model | Entidades JPA, auditoría y enumeraciones |
| dto.request | Contratos de entrada |
| dto.response | Contratos de salida |
| dto.common | Estructuras compartidas de respuesta |
| exception | Excepciones, metadatos y manejo centralizado de errores |
| config | Configuración de componentes e infraestructura |
| logs | Logging centralizado y correlación MDC |
| utils | Utilidades y constantes sin estado |

El flujo principal de dependencias sigue la dirección:

```text
Controller → Service → Repository
```

Los controladores no implementan reglas de negocio ni acceden directamente a los repositorios.

Las entidades JPA no se exponen directamente a través de la API.

## 4. Componentes funcionales

| Servicio | Responsabilidad |
|---|---|
| CustomerService | Consultas y validación de clientes |
| AccountService | Consultas de cuentas, saldos y pertenencia |
| MerchantService | Consulta de comercios |
| PaymentService | Procesamiento y consulta de pagos |
| RefundService | Procesamiento de devoluciones |
| MovementService | Registro y consulta de movimientos |
| IdempotencyService | Control de ejecución única de operaciones financieras |

Los cinco controladores exponen nueve endpoints REST.

PaymentController delega las operaciones de devolución a RefundService.

## 5. Flujo transaccional de pagos

```mermaid
sequenceDiagram
    participant C as Client
    participant API as PaymentController
    participant S as PaymentService
    participant DB as PostgreSQL

    C->>API: POST /payments + UUID
    API->>S: createPayment()
    S->>DB: Lock customer
    S->>DB: Find idempotency record

    alt Existing successful request
        DB-->>S: Stored response
        S-->>API: Original data
        API-->>C: HTTP 201
    else New request
        S->>DB: Validate merchant
        S->>DB: Lock account
        S->>S: Validate ownership and balance
        S->>DB: Debit account
        S->>DB: Insert payment
        S->>DB: Insert movement
        S->>DB: Insert idempotency record
        S->>DB: Commit
        S-->>API: PaymentResponseDTO
        API-->>C: HTTP 201
    end
```

### Secuencia de procesamiento

1. Validar los parámetros de entrada y la cabecera de idempotencia.
2. Normalizar el importe y calcular el hash SHA-256.
3. Bloquear el cliente mediante PESSIMISTIC_WRITE.
4. Consultar el registro de idempotencia.
5. Validar la existencia del comercio.
6. Bloquear la cuenta y verificar su pertenencia.
7. Validar el saldo disponible bajo bloqueo.
8. Debitar la cuenta.
9. Registrar el pago.
10. Registrar el movimiento financiero.
11. Persistir la respuesta idempotente.
12. Confirmar la transacción.

Si se reutiliza una clave previamente confirmada con datos diferentes, la operación se rechaza con HTTP 409.

Ante un incumplimiento de negocio o un fallo que provoque rollback, no se confirman modificaciones financieras parciales.

## 6. Flujo transaccional de devoluciones

```mermaid
sequenceDiagram
    participant C as Client
    participant API as PaymentController
    participant S as RefundService
    participant DB as PostgreSQL

    C->>API: POST /payments/{paymentId}/refunds
    API->>S: createRefund()
    S->>DB: Lock customer
    S->>DB: Find idempotency record

    alt Existing successful request
        DB-->>S: Stored response
        S-->>API: Original data
        API-->>C: HTTP 201
    else New request
        S->>DB: Find payment and validate ownership
        S->>DB: Lock original account
        S->>DB: Lock payment
        S->>DB: Calculate accumulated refunds
        S->>S: Validate refundable amount
        S->>DB: Credit original account
        S->>DB: Insert refund
        S->>DB: Insert movement
        S->>DB: Insert idempotency record
        S->>DB: Commit
        S-->>API: RefundResponseDTO
        API-->>C: HTTP 201
    end
```

La devolución siempre se acredita en la cuenta bancaria asociada al pago original.

La suma acumulada de devoluciones no puede superar el importe original del pago.

Las devoluciones parciales pueden ejecutarse múltiples veces mientras exista un importe pendiente de devolución.

## 7. Gestión transaccional y concurrencia

### 7.1. Aislamiento transaccional

El nivel de aislamiento predeterminado es READ_COMMITTED.

Las operaciones financieras utilizan transacciones administradas mediante Spring y bloqueos pesimistas de PostgreSQL.

### 7.2. Orden de adquisición de bloqueos

```text
Customer
   ↓
Account
   ↓
Payment
```

El bloqueo de Payment se utiliza en las operaciones de devolución.

Mantener un orden consistente de adquisición de bloqueos reduce el riesgo de interbloqueos entre las operaciones implementadas.

No constituye una garantía de ausencia absoluta de interbloqueos ante otras transacciones o modificaciones externas.

### 7.3. Tiempos de espera

| Configuración | Valor |
|---|---:|
| PostgreSQL lock_timeout | 5000 ms |
| PostgreSQL lock_timeout en pruebas | 2000 ms |
| Hikari connection timeout | 3000 ms |
| Hikari maximum pool size | 10 |
| Hikari minimum idle | 2 |

El timeout de PostgreSQL limita la espera de adquisición de cada bloqueo.

El timeout de HikariCP limita la espera de una conexión disponible.

Ninguno de estos parámetros constituye por sí solo un límite absoluto para la duración de una solicitud HTTP.

Cuando no se obtiene un bloqueo dentro del tiempo configurado, se responde HTTP 503 y se revierte la transacción correspondiente.

### 7.4. Atomicidad

Las siguientes modificaciones forman parte de una misma transacción financiera:

- Actualización del saldo.
- Persistencia del pago o devolución.
- Registro del movimiento.
- Persistencia del resultado idempotente.

MovementService e IdempotencyService utilizan Propagation.MANDATORY en las operaciones de persistencia que requieren una transacción financiera existente.

Los logs de confirmación de pagos y devoluciones se emiten después del commit.

## 8. Consistencia de lectura del detalle de pago

El método getPaymentById utiliza una transacción de solo lectura con aislamiento REPEATABLE_READ.

```java
@Transactional(
    readOnly = true,
    isolation = Isolation.REPEATABLE_READ
)
```

El detalle del pago requiere dos consultas:

1. Recuperar los datos del pago y calcular el importe acumulado de devoluciones.
2. Recuperar el listado de devoluciones.

Con READ_COMMITTED, una devolución confirmada concurrentemente entre ambas consultas podría provocar una respuesta internamente inconsistente.

REPEATABLE_READ permite que ambas consultas observen una misma instantánea transaccional de PostgreSQL.

Esta decisión fue validada mediante PaymentDetailConsistencyIT, utilizando transacciones independientes y coordinación explícita entre hilos.

También se realizó una prueba de control con READ_COMMITTED, reproduciendo la inconsistencia que motivó la corrección.

El cambio de aislamiento se limita al método que requiere esta garantía de lectura.

## 9. Idempotencia

La idempotencia utiliza almacenamiento persistente en PostgreSQL.

La clave está compuesta por:

```text
customer_id + operation_type + idempotency_key
```

Cada solicitud financiera se representa mediante un hash SHA-256 de sus datos normalizados.

El hash de una devolución incluye el identificador del pago recibido en la ruta.

| Escenario | Comportamiento |
|---|---|
| Clave nueva | Procesar operación |
| Clave confirmada y mismo hash | Retornar data original |
| Clave confirmada y hash diferente | HTTP 409 |
| Operación rechazada | No persistir resultado idempotente |
| Fallo transaccional | Rollback del registro y efectos financieros |

El bloqueo transaccional del cliente permite coordinar solicitudes concurrentes dentro del mismo ámbito.

La restricción única de PostgreSQL proporciona una protección adicional contra registros duplicados.

Cada repetición exitosa devuelve el código HTTP 201 y los datos originales, utilizando una nueva cabecera de respuesta con su propio UUID de correlación.

El estado almacenado en la respuesta idempotente corresponde al momento de ejecución original, no necesariamente al estado financiero actual del pago.

## 10. Estado calculado del pago

El estado financiero no se almacena directamente en la tabla payments.

```text
refundableAmount = amount - refundedAmount
```

| Estado | Condición |
|---|---|
| COMPLETED | No existen importes devueltos |
| PARTIALLY_REFUNDED | El importe devuelto es inferior al pago y superior a cero |
| REFUNDED | El importe devuelto coincide con el pago original |

PaymentRepository obtiene la información financiera mediante una proyección que incorpora la suma de las devoluciones.

El estado calculado evita mantener una columna redundante que tendría que sincronizarse con las devoluciones.

## 11. Persistencia y optimización de consultas

### 11.1. Estrategia JPA

- Relaciones configuradas mediante carga LAZY.
- Open Session in View desactivado.
- Proyecciones de lectura para listados paginados.
- Consultas JPQL con JOIN cuando corresponde.
- Paginación sin fetch join sobre colecciones.
- Mapeo de entidades a DTOs dentro de los límites de lectura correspondientes.

Las consultas de pagos y movimientos utilizan las proyecciones PaymentView y MovementView.

En determinadas consultas de cuentas y devoluciones se accede únicamente al identificador de la relación, sin necesidad de cargar completamente la entidad relacionada en los escenarios evaluados.

### 11.2. Diagnóstico N+1

Se habilitó temporalmente el logging SQL de Hibernate y se evaluaron los siete endpoints GET.

| Endpoint | Registros recuperados | SQL observadas |
|---|---:|---:|
| Listado de clientes | 3 | 1 |
| Listado de comercios | 5 | 1 |
| Listado de cuentas | 2 | 2 |
| Detalle de cuenta | 1 | 2 |
| Listado de pagos | 1 | 2 |
| Detalle de pago | 1 pago y 3 devoluciones | 2 |
| Listado de movimientos | 4 | 3 |

No se observaron consultas adicionales ejecutadas individualmente por cada registro recuperado.

Se mantuvieron los repositorios, servicios y mappers existentes porque no se identificó un defecto N+1 que justificara su refactorización.

La cantidad de consultas en endpoints paginados puede variar cuando se requiere ejecutar una consulta adicional de conteo.

El diagnóstico se limita a los volúmenes y escenarios evaluados. No constituye una prueba de escalabilidad ni un benchmark de rendimiento.

La configuración temporal de logging SQL fue retirada después del diagnóstico.

## 12. Contrato de respuestas HTTP

ApiResponseFactory centraliza la construcción de respuestas de negocio mediante EnvelopeResponse.

```text
EnvelopeResponse<T>
├── Header
│   ├── applicationId
│   ├── uuid
│   └── transactionTime
├── Data
└── Error
    ├── code
    ├── message
    ├── details
    └── date
```

Las respuestas exitosas contienen data y error nulo.

Las respuestas fallidas contienen data nulo y un objeto error.

El contrato OpenAPI 3.1 documenta ambos escenarios mediante esquemas diferenciados.

## 13. Manejo centralizado de excepciones

GlobalExceptionHandler administra la traducción de excepciones a respuestas HTTP uniformes.

| HTTP | Tipo de respuesta |
|---|---|
| 400 | Validación |
| 404 | Recurso no encontrado |
| 409 | Conflicto |
| 422 | Regla de negocio incumplida |
| 500 | Error interno |
| 503 | Servicio temporalmente no disponible |

Los componentes AppException, ExceptionType y ErrorMetadata centralizan la clasificación y los mensajes públicos de error.

Las respuestas no incluyen consultas SQL, stack traces ni mensajes internos de infraestructura.

Los manejadores de errores inesperados y de integridad registran la categoría de la excepción sin adjuntar directamente el objeto Throwable.

Los rechazos de validación no incluyen los valores rechazados en los mensajes de logging propios.

## 14. Logging y trazabilidad

El sistema utiliza SLF4J y Logback.

Formato:

```text
[TIMESTAMP] [LEVEL] [APPLICATION] [THREAD] [TRACE_ID] [CLASS] [METHOD] - MESSAGE
```

RequestLoggingFilter administra el ciclo de vida del identificador de correlación:

1. Generar UUID.
2. Incorporar el identificador al MDC.
3. Registrar el inicio de la solicitud.
4. Ejecutar la cadena de filtros.
5. Registrar el estado HTTP y duración.
6. Limpiar el MDC mediante finally.

HeaderConfig utiliza el mismo identificador de correlación para construir la cabecera de respuesta.

LoggerConfig proporciona un Logger de ámbito prototipo y utiliza InjectionPoint para conservar la categoría correspondiente a cada clase.

El nombre del método se obtiene mediante el patrón %M de Logback. Su coste por evento emitido se acepta para cumplir el formato requerido.

### Niveles de logging

| Nivel | Uso |
|---|---|
| TRACE | Seguimiento detallado |
| DEBUG | Validaciones y operaciones internas |
| INFO | Solicitudes y operaciones confirmadas |
| WARN | Rechazos controlados |
| ERROR | Fallos inesperados e integridad |

Los mensajes propios de la aplicación se escriben en español.

Se evita registrar datos personales, números completos de cuenta, credenciales y payloads financieros completos.

La sanitización de los logs propios de los manejadores evaluados fue comprobada mediante pruebas automatizadas.

Los mensajes internos de bibliotecas externas requieren una revisión adicional para un eventual entorno productivo.

## 15. Infraestructura

```mermaid
flowchart LR
    Host[Local browser / HTTP client]

    subgraph Docker
        API[Spring Boot API]
        DB[(PostgreSQL 17.12)]
        Volume[(Persistent volume)]

        API -->|Internal network:5432| DB
        DB --> Volume
    end

    Host -->|127.0.0.1:8080| API
    Host -->|127.0.0.1:5432| DB
```

Docker Compose administra los servicios y la red interna.

El backend utiliza el nombre del servicio postgres para conectarse a la base de datos dentro de Docker.

Ambos servicios publican sus puertos exclusivamente en localhost.

El backend utiliza una imagen multietapa con Java 21 y un usuario no privilegiado en tiempo de ejecución.

Los datos se conservan mediante un volumen persistente.

La incorporación del frontend y su configuración de red se realizará durante la fase correspondiente.

## 16. Validación arquitectónica

La arquitectura fue evaluada mediante:

- 39 pruebas unitarias.
- 91 pruebas de integración con PostgreSQL real.
- Pruebas de concurrencia e idempotencia.
- Pruebas de rollback transaccional.
- Pruebas de consistencia de lectura.
- Verificación automatizada del contrato OpenAPI.
- Pruebas de confidencialidad de logs propios.
- Inspección de consultas SQL de los siete endpoints GET.
- Validación funcional mediante Swagger.
- Ejecución y reconstrucción mediante Docker Compose.

Resultado de la regresión definitiva: 130 pruebas exitosas, sin fallos, errores ni pruebas omitidas.

## 17. Alcance y limitaciones

La arquitectura responde a los requisitos de una prueba técnica bancaria y no pretende representar una plataforma financiera productiva.

No se implementa autenticación, autorización, infraestructura distribuida, procesamiento asíncrono ni sistemas externos de mensajería.

El bloqueo del cliente serializa sus operaciones financieras, incluso cuando se realizan sobre cuentas diferentes. Esta decisión simplifica la consistencia de la idempotencia, a cambio de reducir el paralelismo por cliente.

No se han realizado pruebas de carga que permitan establecer una capacidad máxima de procesamiento.

La restricción de los puertos a localhost reduce la exposición del entorno demostrativo, pero no reemplaza los mecanismos de seguridad de una aplicación productiva.