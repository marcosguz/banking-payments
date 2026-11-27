# Banking Payments API

API REST bancaria desarrollada con Java 21, Spring Boot y PostgreSQL como parte de la prueba técnica Full Stack de SLAB.

El backend permite gestionar pagos, devoluciones y consultas de información financiera, garantizando atomicidad, consistencia transaccional e idempotencia.

## 1. Stack tecnológico

| Tecnología | Versión |
|---|---|
| Java | 21 LTS |
| Spring Boot | 4.2.0 |
| Spring Framework | 7.1.0 |
| Hibernate ORM | 7.4.15.Final |
| PostgreSQL | 17.12 |
| Maven local | 3.9.11 |
| Maven Docker | 3.9.16 |
| MapStruct | 1.6.3 |
| SpringDoc OpenAPI | 3.2.1 |
| Testcontainers | 2.0.5 |
| Mockito | 5.24.0 |
| JaCoCo | 0.8.16 |
| Maven Surefire | 3.6.1 |
| Maven Failsafe | 3.6.1 |

Las dependencias compatibles se administran mediante el BOM de Spring Boot cuando corresponde.

## 2. Arquitectura

El backend implementa una arquitectura en capas con separación de responsabilidades:

```text
Controller → Service → Repository → PostgreSQL
```

### Estructura de paquetes

```text
com.slab.banking.payments/
├── config/
├── controller/
├── dto/
│   ├── common/
│   ├── request/
│   └── response/
├── exception/
├── logs/
├── model/
├── repository/
├── service/
│   ├── impl/
│   └── mapper/
│       └── impl/ (generado)
├── utils/
└── BankingPaymentsApplication.java
```

### Principios de implementación

- Inyección de dependencias mediante constructores explícitos.
- Servicios definidos mediante interfaces e implementaciones.
- DTOs inmutables mediante Java Records.
- Entidades JPA independientes de los contratos REST.
- Mapeo de objetos mediante MapStruct.
- Lógica de negocio centralizada en los servicios.
- Manejo centralizado de excepciones.
- Logging estructurado y correlación mediante MDC.
- Virtual Threads habilitados.
- Open Session in View desactivado.

## 3. Perfiles de ejecución

| Perfil | Propósito | Migraciones |
|---|---|---|
| local | Desarrollo local con PostgreSQL nativo o en Docker | Esquema y datos iniciales |
| docker | Ejecución mediante Docker Compose | Esquema y datos iniciales |
| test | Pruebas automatizadas con Testcontainers | Esquema sin datos iniciales |

## 4. Ejecución local

### 4.1. Requisitos previos

- Java JDK 21.
- Maven 3.9.x.
- PostgreSQL 17 disponible de forma nativa o mediante Docker.
- IntelliJ IDEA (opcional).

Validar las herramientas instaladas:

```bash
java -version
javac -version
mvn -version
```

Verificar que Maven utiliza Java 21.

### 4.2. Configuración inicial

Desde la raíz del repositorio:

```bash
test -f .env || cp .env.example .env
```

Configurar las credenciales y los parámetros de conexión
a PostgreSQL en `.env`.

Si se utiliza PostgreSQL instalado localmente, consultar
las instrucciones de preparación en el
[README principal](../README.md#4-ejecución-sin-docker).

Si se utiliza PostgreSQL mediante Docker:

```bash
docker compose up -d --wait postgres
```

### 4.3. Ejecución mediante Maven

Desde la raíz del repositorio, cargar las variables de entorno:

```bash
set -a
source .env
set +a
```

Iniciar el backend:

```bash
cd banking-payments-api
export SPRING_PROFILES_ACTIVE=local
mvn spring-boot:run
```

### 4.4. Ejecución mediante IntelliJ IDEA

1. Abrir el directorio `banking-payments-api`.
2. Importar el proyecto Maven mediante `pom.xml`.
3. Configurar Project SDK con Java 21.
4. Configurar el JDK utilizado por Maven con Java 21.
5. Abrir Run > Edit Configurations.
6. Crear una configuración de tipo Application.

Configurar los siguientes parámetros:

| Parámetro | Valor |
|---|---|
| Name | Banking Payments API |
| JDK | Java 21 |
| Main class | com.slab.banking.payments.BankingPaymentsApplication |
| Module | banking-payments-api |
| Working directory | Directorio raíz del módulo backend |

En Environment variables, configurar:

```dotenv
SPRING_PROFILES_ACTIVE=local
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=banking_payments
DB_USERNAME=banking_app
DB_PASSWORD=change_me
SERVER_PORT=8080
SERVER_ADDRESS=127.0.0.1
CORS_ALLOWED_ORIGINS=http://127.0.0.1:4200
LOG_LEVEL=INFO
```

Los valores deben corresponder a la instancia PostgreSQL
y al frontend utilizado.

Si el frontend se ejecuta mediante `localhost` en lugar
de `127.0.0.1`, ajustar el origen permitido.

Ejecutar la configuración mediante Run o Debug.

### 4.5. Validar disponibilidad

Consultar:

http://127.0.0.1:8080/actuator/health

El estado esperado es:

```json
{
  "status": "UP"
}
```

Los contratos REST pueden consultarse mediante Swagger UI:

http://127.0.0.1:8080/swagger-ui/index.html

Las direcciones corresponden al puerto predeterminado.

Flyway administra automáticamente las migraciones
y los datos iniciales mediante el perfil `local`.

No se requiere Docker para ejecutar el backend si existe
una instancia PostgreSQL nativa correctamente configurada.

Docker sí es necesario para las pruebas de integración
que utilizan Testcontainers.

## 5. Ejecución mediante Docker

Desde la raíz del proyecto:

```bash
docker compose up --build -d postgres banking-payments-api
```

Verificar el estado:

```bash
docker compose ps
```

Ambos contenedores deben alcanzar el estado `healthy`.

El backend y PostgreSQL publican sus puertos exclusivamente en `127.0.0.1`.

## 6. Variables de entorno

| Variable | Descripción | Valor de ejemplo |
|---|---|---|
| DB_HOST | Host PostgreSQL | localhost |
| DB_PORT | Puerto PostgreSQL | 5432 |
| DB_NAME | Nombre de la base de datos | banking_payments |
| DB_USERNAME | Usuario PostgreSQL | banking_app |
| DB_PASSWORD | Contraseña PostgreSQL | change_me |
| SERVER_PORT | Puerto HTTP | 8080 |
| CORS_ALLOWED_ORIGINS | Orígenes permitidos | http://localhost:4200 |
| LOG_LEVEL | Nivel de logging | INFO |

Dentro de Docker Compose, el backend utiliza `postgres` como host de base de datos y el puerto interno 5432.

Los valores de ejemplo corresponden exclusivamente a un entorno demostrativo.

## 7. Contratos REST

URL base:

```text
http://localhost:8080/api/v1
```

| Método | Endpoint | Descripción | HTTP |
|---|---|---|---|
| GET | /customers | Consultar clientes | 200 |
| GET | /customers/{customerId}/accounts | Consultar cuentas y saldos | 200 |
| GET | /customers/{customerId}/accounts/{accountId} | Consultar detalle de cuenta | 200 |
| GET | /merchants | Consultar comercios | 200 |
| POST | /payments | Registrar pago | 201 |
| GET | /customers/{customerId}/payments | Consultar pagos paginados | 200 |
| GET | /payments/{paymentId} | Consultar detalle de pago | 200 |
| POST | /payments/{paymentId}/refunds | Registrar devolución | 201 |
| GET | /customers/{customerId}/accounts/{accountId}/movements | Consultar movimientos | 200 |

### Parámetros de consulta

- Listado de pagos: `accountId` opcional, `page` y `size`.
- Detalle de pago: `customerId` obligatorio.
- Listado de movimientos: `page` y `size`.
- Paginación base cero.
- Tamaño predeterminado: 20 registros.
- Tamaño máximo: 100 registros.
- Orden descendente por fecha e identificador.

## 8. Estructura de respuestas

Todas las respuestas de negocio utilizan `EnvelopeResponse<T>`.

### Respuesta exitosa

```json
{
  "header": {
    "applicationId": "banking-payments-api",
    "uuid": "550e8400-e29b-41d4-a716-446655440000",
    "transactionTime": "2026-11-26T23:30:00Z"
  },
  "data": {
    "accountId": 1,
    "customerId": 1,
    "accountNumber": "1000000001",
    "balance": 5000.00,
    "currency": "USD"
  },
  "error": null
}
```

### Respuesta fallida

```json
{
  "header": {
    "applicationId": "banking-payments-api",
    "uuid": "550e8400-e29b-41d4-a716-446655440001",
    "transactionTime": "2026-11-26T23:30:00Z"
  },
  "data": null,
  "error": {
    "code": "422",
    "message": "Insufficient account balance",
    "details": "The requested amount exceeds the available balance",
    "date": "2026-11-26T23:30:00Z"
  }
}
```

El UUID de la cabecera se correlaciona con el identificador de traza registrado en MDC.

Las fechas utilizan el formato ISO 8601 en UTC.

### Códigos HTTP

| Código | Descripción |
|---|---|
| 200 | Consulta exitosa |
| 201 | Operación financiera exitosa |
| 400 | Solicitud, importe, parámetro o cabecera inválida |
| 404 | Recurso inexistente, no perteneciente al cliente o ruta/método no soportado |
| 409 | Conflicto de idempotencia o integridad |
| 422 | Incumplimiento de una regla de negocio |
| 500 | Error interno inesperado |
| 503 | Bloqueo no obtenido dentro del tiempo configurado |

## 9. Ejemplos de consumo

### Consultar clientes

```bash
curl -s http://localhost:8080/api/v1/customers
```

### Consultar cuentas

```bash
curl -s http://localhost:8080/api/v1/customers/1/accounts
```

### Consultar comercios

```bash
curl -s http://localhost:8080/api/v1/merchants
```

### Registrar un pago

```bash
curl -X POST http://localhost:8080/api/v1/payments \
  -H "Content-Type: application/json" \
  -H "X-Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -d '{"customerId":1,"accountId":1,"merchantId":2,"amount":150.00}'
```

### Consultar detalle de pago

```bash
curl -s "http://localhost:8080/api/v1/payments/1?customerId=1"
```

### Registrar una devolución parcial

```bash
curl -X POST http://localhost:8080/api/v1/payments/1/refunds \
  -H "Content-Type: application/json" \
  -H "X-Idempotency-Key: 550e8400-e29b-41d4-a716-446655440001" \
  -d '{"customerId":1,"amount":50.00}'
```

### Consultar movimientos

```bash
curl -s "http://localhost:8080/api/v1/customers/1/accounts/1/movements?page=0&size=20"
```

Los identificadores y las claves UUID de estos ejemplos son ilustrativos. Utilizar el `paymentId` devuelto por la creación del pago y una nueva clave UUID para cada nueva operación financiera.

Reutilizar la misma clave únicamente cuando se pretenda repetir la misma operación lógica.

## 10. Reglas de negocio

### Pagos

- El cliente, la cuenta y el comercio deben existir.
- La cuenta debe pertenecer al cliente.
- El importe debe ser estrictamente positivo.
- Se permiten hasta dos decimales y 17 dígitos enteros.
- La cuenta debe disponer de saldo suficiente.
- Se permite consumir exactamente el saldo disponible.
- Cada pago exitoso genera un movimiento financiero.
- El pago original permanece inmutable a través de la API.

### Devoluciones

- El pago debe existir y pertenecer al cliente.
- Se permiten devoluciones totales y parciales.
- Se permiten múltiples devoluciones sobre un mismo pago.
- La suma de devoluciones no puede superar el importe original.
- La devolución se acredita exclusivamente en la cuenta de origen.
- Cada devolución exitosa genera un movimiento financiero.
- Las devoluciones permanecen inmutables a través de la API.

### Estados del pago

| Estado | Descripción |
|---|---|
| COMPLETED | Pago sin devoluciones |
| PARTIALLY_REFUNDED | Pago devuelto parcialmente |
| REFUNDED | Pago devuelto completamente |

Los estados se calculan dinámicamente. No se almacenan en la tabla `payments`.

## 11. Consistencia transaccional

Las operaciones financieras se ejecutan mediante transacciones de Spring.

La estrategia implementada comprende:

- Aislamiento predeterminado READ_COMMITTED.
- Bloqueos pesimistas mediante PESSIMISTIC_WRITE.
- Orden de bloqueo Customer → Account → Payment.
- Validación del saldo y de las devoluciones acumuladas bajo bloqueo.
- Persistencia atómica de operaciones, movimientos e idempotencia.
- Rollback completo ante fallos.
- Confirmación de operaciones en logs después del commit.

El método `getPaymentById` utiliza REPEATABLE_READ para mantener una vista consistente entre los importes calculados y el listado de devoluciones durante modificaciones concurrentes.

### Configuración de tiempos de espera

| Parámetro | Valor |
|---|---:|
| PostgreSQL lock_timeout | 5000 ms |
| PostgreSQL lock_timeout en pruebas | 2000 ms |
| Hikari connection timeout | 3000 ms |
| Hikari maximum pool size | 10 |
| Hikari minimum idle | 2 |

El timeout de bloqueo no representa un límite absoluto para la duración completa de una solicitud HTTP.

## 12. Idempotencia

Los endpoints POST de pagos y devoluciones requieren la cabecera:

```text
X-Idempotency-Key
```

La clave debe ser un UUID válido.

La idempotencia se implementa mediante:

- Restricción única por cliente, tipo de operación y clave.
- Hash SHA-256 de la solicitud normalizada.
- Bloqueo transaccional del cliente.
- Persistencia de la respuesta exitosa junto con los efectos financieros.

| Escenario | Resultado |
|---|---|
| Nueva clave válida | Procesamiento de la operación |
| Misma clave y mismos datos confirmados | HTTP 201 y data original |
| Misma clave confirmada y datos diferentes | HTTP 409 |
| Cabecera ausente o inválida | HTTP 400 |
| Operación fallida | No se almacena un resultado idempotente |

Cada repetición genera un nuevo header de respuesta, pero conserva el data original de la operación confirmada.

El backend no realiza reintentos automáticos.

Las claves exitosas no tienen expiración automática, lo que constituye una limitación de retención del entorno demostrativo.

## 13. Persistencia

PostgreSQL administra siete tablas de negocio:

- customers
- accounts
- merchants
- payments
- refunds
- movements
- idempotency_records

Flyway administra las migraciones y los datos iniciales.

Todas las entidades incluyen auditoría de creación y actualización.

Los importes monetarios utilizan BigDecimal en Java y NUMERIC(19,2) en PostgreSQL.

La moneda única del sistema es USD.

## 14. Logging y observabilidad

Formato de logging:

```text
[TIMESTAMP] [LEVEL] [APPLICATION] [THREAD] [TRACE_ID] [CLASS] [METHOD] - MESSAGE
```

Los logs propios se escriben en español.

Cada solicitud dispone de un identificador de correlación generado mediante UUID.

Los manejadores de excepciones de integridad y errores inesperados registran categorías de excepción sin incluir directamente mensajes internos ni stack traces.

Los mensajes de validación registrados en los logs propios no incluyen los valores rechazados.

La configuración de logging de bibliotecas externas requeriría una revisión adicional para un eventual entorno productivo.

### Endpoints técnicos

| Recurso | URL |
|---|---|
| Swagger UI | http://localhost:8080/swagger-ui/index.html |
| OpenAPI 3.1 | http://localhost:8080/v3/api-docs |
| Health | http://localhost:8080/actuator/health |
| Info | http://localhost:8080/actuator/info |

## 15. Pruebas automatizadas

Ejecutar desde el directorio `banking-payments-api`:

```bash
mvn clean verify
```

Docker debe estar disponible para ejecutar las pruebas de integración.

### Estrategia

| Tipo | Herramientas |
|---|---|
| Unitarias | JUnit, Mockito, AssertJ |
| Integración | Spring Boot Test, MockMvc, Testcontainers |
| Persistencia | PostgreSQL real |
| Ejecución unitaria | Maven Surefire |
| Ejecución de integración | Maven Failsafe |
| Cobertura | JaCoCo |

Las pruebas incluyen escenarios positivos, negativos, concurrencia, rollback, idempotencia, validación HTTP, restricciones de base de datos y contratos OpenAPI.

Las pruebas concurrentes utilizan hilos y transacciones independientes, sincronizados mediante mecanismos de coordinación explícitos.

Mockito se ejecuta mediante un Java Agent configurado en Maven.

### Resultado final

| Indicador | Resultado |
|---|---:|
| Pruebas unitarias | 39 |
| Pruebas de integración | 91 |
| Total | 130 |
| Fallos | 0 |
| Errores | 0 |
| Omitidas | 0 |
| Resultado | BUILD SUCCESS |

### Cobertura JaCoCo

| Indicador | Cobertura |
|---|---:|
| Instrucciones | 97.36% |
| Ramas | 88.89% |
| Líneas | 97.36% |
| Métodos | 95.00% |
| Clases | 100.00% |
| Líneas de service.impl | 100.00% |
| Ramas de service.impl | 100.00% |

El reporte consolidado está disponible en:

```text
target/site/jacoco/index.html
```

Las implementaciones generadas por MapStruct se excluyen del cálculo.

No se establece un umbral obligatorio de cobertura.

## 16. MapStruct

Las interfaces de mapeo se encuentran en:

```text
service/mapper/
```

Las implementaciones se generan durante la compilación en:

```text
target/generated-sources/annotations/
```

El paquete de implementación generado corresponde a `service.mapper.impl`.

Se utiliza la política `unmappedTargetPolicy=ERROR` para detectar propiedades de destino sin mapear durante la compilación.

Las clases generadas no deben editarse ni incorporarse manualmente al repositorio.

## 17. Diagnóstico N+1

Se verificaron las sentencias SQL ejecutadas por Hibernate en los siete endpoints GET.

| Endpoint | Consultas observadas |
|---|---:|
| Clientes | 1 |
| Comercios | 1 |
| Listado de cuentas | 2 |
| Detalle de cuenta | 2 |
| Listado de pagos | 2 |
| Detalle de pago | 2 |
| Movimientos | 3 |

No se observaron consultas adicionales por cada registro recuperado en los escenarios evaluados.

Los listados paginados utilizan proyecciones de lectura. Las consultas restantes conservan el mapeo de entidades cuando corresponde.

El diagnóstico se efectuó con un volumen reducido de datos y no sustituye una prueba de carga.

## 18. Limitaciones

- No se implementa autenticación ni autorización.
- No se implementan comisiones, sobregiros ni conversión de moneda.
- No se realizan reintentos automáticos de operaciones financieras.
- Las claves de idempotencia exitosas se conservan indefinidamente.
- Los parámetros del pool de conexiones no proceden de pruebas de carga.
- La aplicación no está destinada a producción.

El identificador del cliente proporcionado en las solicitudes no constituye un mecanismo de control de acceso.

## 19. Documentación complementaria

- [README principal](../README.md)
- [Arquitectura](../docs/architecture.md)
- [Base de datos](../docs/database.md)
- [Decisiones técnicas](../docs/technical-decisions.md)
- [Documentación del frontend](../banking-payments-web/README.md)

## 20. Estado del backend

Implementación y validación técnica finalizadas.

Los nueve endpoints REST han sido verificados mediante pruebas automatizadas y consultas funcionales.

La ejecución mediante Docker Compose, la persistencia de datos y el estado saludable de los contenedores han sido comprobados.

El backend se encuentra integrado con el frontend Angular.

La integración Full Stack fue validada mediante Docker Compose,
ejecución híbrida y 26 pruebas automatizadas End-to-End con Playwright.

Consultar las modalidades de ejecución de la aplicación completa
en el [README principal](../README.md).
