# Modelo de base de datos

## 1. Descripción general

Banking Payments utiliza PostgreSQL como sistema de gestión de base de datos relacional.

El modelo está diseñado para preservar la integridad referencial, la precisión monetaria, la trazabilidad de operaciones financieras y la consistencia transaccional.

| Característica | Configuración |
|---|---|
| Motor | PostgreSQL |
| Versión | 17.12 |
| Base de datos | banking_payments |
| Esquema | public |
| Convención de nombres | snake_case |
| Gestión del esquema | Flyway |
| ORM | Hibernate |
| Precisión monetaria | NUMERIC(19,2) |
| Zona horaria | UTC |
| Moneda | USD |
| Aislamiento predeterminado | READ_COMMITTED |

Hibernate valida el esquema existente mediante `ddl-auto: validate`. La creación y evolución del esquema son responsabilidad de Flyway.

## 2. Modelo entidad-relación

```mermaid
erDiagram
    customers ||--o{ accounts : owns
    customers ||--o{ idempotency_records : scopes
    accounts ||--o{ payments : pays
    accounts ||--o{ movements : records
    merchants ||--o{ payments : receives
    payments ||--o{ refunds : has
    payments ||--o{ movements : produces
    refunds o|--o| movements : produces

    customers {
        bigint customer_id PK
        varchar name
        varchar identity_document UK
    }

    accounts {
        bigint account_id PK
        bigint customer_id FK
        varchar account_number UK
        numeric balance
    }

    merchants {
        bigint merchant_id PK
        varchar name
    }

    payments {
        bigint payment_id PK
        bigint account_id FK
        bigint merchant_id FK
        numeric amount
        timestamptz payment_date
    }

    refunds {
        bigint refund_id PK
        bigint payment_id FK
        numeric amount
        timestamptz refund_date
    }

    movements {
        bigint movement_id PK
        bigint account_id FK
        bigint payment_id FK
        bigint refund_id FK "Nullable"
        varchar type
        numeric amount
        numeric previous_balance
        numeric current_balance
        timestamptz movement_date
    }

    idempotency_records {
        bigint idempotency_record_id PK
        uuid idempotency_key
        bigint customer_id FK
        varchar operation_type
        varchar request_hash
        jsonb response_body
        smallint http_status
    }
```

Las columnas de auditoría se omiten del diagrama para facilitar su lectura.

## 3. Tablas del sistema

| Tabla | Responsabilidad |
|---|---|
| customers | Información de clientes |
| accounts | Cuentas bancarias y saldos disponibles |
| merchants | Comercios receptores de pagos |
| payments | Registro de pagos |
| refunds | Registro de devoluciones |
| movements | Historial de movimientos financieros |
| idempotency_records | Resultados de operaciones financieras confirmadas |
| flyway_schema_history | Control técnico de migraciones |

El modelo contiene siete tablas de negocio y una tabla técnica administrada por Flyway.

## 4. Diccionario de datos

Las columnas son obligatorias salvo indicación expresa.

### 4.1. customers

Almacena la información de los clientes.

| Columna | Tipo | Restricción |
|---|---|---|
| customer_id | BIGINT | PK, IDENTITY |
| name | VARCHAR(150) | NOT NULL |
| identity_document | VARCHAR(20) | NOT NULL, UNIQUE |

### 4.2. accounts

Almacena las cuentas bancarias y sus saldos disponibles.

| Columna | Tipo | Restricción |
|---|---|---|
| account_id | BIGINT | PK, IDENTITY |
| customer_id | BIGINT | FK, NOT NULL |
| account_number | VARCHAR(20) | NOT NULL, UNIQUE |
| balance | NUMERIC(19,2) | NOT NULL, CHECK >= 0 |

Cada cuenta pertenece a un único cliente.

### 4.3. merchants

Contiene los comercios habilitados para recibir pagos.

| Columna | Tipo | Restricción |
|---|---|---|
| merchant_id | BIGINT | PK, IDENTITY |
| name | VARCHAR(150) | NOT NULL |

### 4.4. payments

Almacena las operaciones de pago confirmadas.

| Columna | Tipo | Restricción |
|---|---|---|
| payment_id | BIGINT | PK, IDENTITY |
| account_id | BIGINT | FK, NOT NULL |
| merchant_id | BIGINT | FK, NOT NULL |
| amount | NUMERIC(19,2) | NOT NULL, CHECK > 0 |
| payment_date | TIMESTAMPTZ | NOT NULL |

El identificador del cliente se obtiene mediante la relación con la cuenta bancaria.

El estado del pago no se almacena físicamente.

### 4.5. refunds

Almacena las devoluciones asociadas a pagos existentes.

| Columna | Tipo | Restricción |
|---|---|---|
| refund_id | BIGINT | PK, IDENTITY |
| payment_id | BIGINT | FK, NOT NULL |
| amount | NUMERIC(19,2) | NOT NULL, CHECK > 0 |
| refund_date | TIMESTAMPTZ | NOT NULL |

Un pago puede tener múltiples devoluciones.

La suma de devoluciones no puede superar el importe original del pago. Esta regla se valida transaccionalmente en la capa de servicios.

### 4.6. movements

Registra los movimientos financieros generados por pagos y devoluciones.

| Columna | Tipo | Restricción |
|---|---|---|
| movement_id | BIGINT | PK, IDENTITY |
| account_id | BIGINT | FK, NOT NULL |
| payment_id | BIGINT | FK, NOT NULL |
| refund_id | BIGINT | FK, NULL permitido |
| type | VARCHAR(20) | PAYMENT o REFUND |
| amount | NUMERIC(19,2) | NOT NULL, CHECK > 0 |
| previous_balance | NUMERIC(19,2) | NOT NULL, CHECK >= 0 |
| current_balance | NUMERIC(19,2) | NOT NULL, CHECK >= 0 |
| movement_date | TIMESTAMPTZ | NOT NULL |

Los movimientos permiten reconstruir las variaciones del saldo asociadas a las operaciones financieras.

### 4.7. idempotency_records

Almacena el resultado de las operaciones financieras exitosas para controlar solicitudes repetidas.

| Columna | Tipo | Restricción |
|---|---|---|
| idempotency_record_id | BIGINT | PK, IDENTITY |
| idempotency_key | UUID | NOT NULL |
| customer_id | BIGINT | FK, NOT NULL |
| operation_type | VARCHAR(20) | PAYMENT o REFUND |
| request_hash | VARCHAR(64) | NOT NULL |
| response_body | JSONB | NOT NULL |
| http_status | SMALLINT | NOT NULL |

La combinación de las siguientes columnas es única:

```text
customer_id + operation_type + idempotency_key
```

El registro contiene los datos originales de la respuesta exitosa y su código HTTP.

No se almacenan resultados de operaciones fallidas.

## 5. Relaciones y cardinalidades

| Entidad principal | Entidad relacionada | Cardinalidad física |
|---|---|---|
| customers | accounts | 1:N |
| customers | idempotency_records | 1:N |
| accounts | payments | 1:N |
| accounts | movements | 1:N |
| merchants | payments | 1:N |
| payments | refunds | 1:N |
| payments | movements | 1:N |
| refunds | movements | 0..1:0..1 |

Cada movimiento pertenece obligatoriamente a una cuenta y a un pago.

La referencia a una devolución es opcional porque los movimientos de tipo PAYMENT no tienen una devolución asociada.

Las restricciones de unicidad permiten como máximo un movimiento por devolución y como máximo un movimiento PAYMENT por pago.

La existencia de exactamente un movimiento por operación financiera exitosa se garantiza mediante el procesamiento transaccional de la aplicación.

## 6. Auditoría

Las siete tablas de negocio incluyen las siguientes columnas:

| Columna | Tipo | Descripción |
|---|---|---|
| created_at | TIMESTAMPTZ | Fecha de creación |
| updated_at | TIMESTAMPTZ | Fecha de última actualización |

Ambas columnas son NOT NULL.

La auditoría se administra mediante Spring Data JPA Auditing y la clase abstracta AuditableEntity.

Los datos temporales utilizan Instant en Java y TIMESTAMPTZ en PostgreSQL.

No se implementa auditoría de usuarios ni eliminación lógica, debido al alcance aprobado de la prueba técnica.

## 7. Identificadores y precisión monetaria

### Identificadores

Los identificadores utilizan:

- BIGINT GENERATED BY DEFAULT AS IDENTITY en PostgreSQL.
- Long en Java.
- GenerationType.IDENTITY en JPA.

### Importes monetarios

Los valores financieros utilizan:

- BigDecimal en Java.
- NUMERIC(19,2) en PostgreSQL.
- Máximo 17 dígitos enteros y dos decimales.
- Validación de precisión antes de persistir.
- RoundingMode.UNNECESSARY durante la normalización.

No se utilizan tipos de punto flotante para efectuar cálculos monetarios en el backend.

La moneda USD se representa mediante una constante de aplicación y no mediante una columna redundante en cada tabla.

## 8. Restricciones de integridad

### 8.1. Restricciones CHECK

| Restricción | Regla |
|---|---|
| ck_accounts_balance_non_negative | Saldo no negativo |
| ck_payments_amount_positive | Importe del pago positivo |
| ck_refunds_amount_positive | Importe de devolución positivo |
| ck_movements_amount_positive | Importe del movimiento positivo |
| ck_movements_*_balance_non_negative | Saldos anterior y posterior no negativos |
| ck_movements_type | Tipo de movimiento válido |
| ck_movements_type_consistency | Coherencia entre tipo, referencia y variación de saldo |
| ck_idempotency_records_* | Tipo de operación válido y longitud del hash |

### 8.2. Consistencia de movimientos

Para movimientos PAYMENT:

```text
refund_id = NULL

current_balance = previous_balance - amount
```

Para movimientos REFUND:

```text
refund_id IS NOT NULL

current_balance = previous_balance + amount
```

El importe del movimiento siempre es positivo. El tipo determina si corresponde a un débito o crédito.

### 8.3. Restricciones referenciales

| Restricción | Propósito |
|---|---|
| fk_movements_payment_account | Garantizar que la cuenta del movimiento coincide con la cuenta del pago |
| fk_movements_refund_payment | Garantizar que la devolución del movimiento pertenece al mismo pago |

Las restricciones compuestas verifican la coherencia entre las referencias financieras.

Las restricciones uk_payments_payment_account y uk_refunds_refund_payment proporcionan las combinaciones únicas requeridas como destino de las claves foráneas compuestas.

### 8.4. Restricciones de unicidad

| Restricción o índice único | Propósito |
|---|---|
| uk_customers_identity_document | Documento de identidad único |
| uk_accounts_account_number | Número de cuenta único |
| uk_movements_payment_movement | Como máximo un movimiento PAYMENT por pago |
| uk_movements_refund_id | Como máximo un movimiento por devolución |
| uk_idempotency_records_scope | Evitar duplicación de claves dentro del mismo ámbito |

Las claves foráneas no utilizan eliminación en cascada.

La API no expone operaciones para modificar o eliminar pagos, devoluciones ni movimientos.

Esta inmutabilidad corresponde al contrato de aplicación. No implica que PostgreSQL impida cualquier modificación realizada directamente por un usuario con privilegios suficientes.

## 9. Índices

Los índices están orientados a las consultas implementadas por el backend.

| Índice | Columnas | Propósito |
|---|---|---|
| idx_accounts_customer_id | customer_id | Consultar cuentas por cliente |
| idx_payments_account_date_id | account_id, payment_date, payment_id | Consultar pagos ordenados |
| idx_payments_merchant_id | merchant_id | Acceso por referencia de comercio |
| idx_refunds_payment_id | payment_id | Consultar devoluciones y calcular acumulados |
| idx_movements_account_date_id | account_id, movement_date, movement_id | Consultar movimientos ordenados |
| idx_movements_payment_id | payment_id | Consultar movimientos de un pago |
| uk_movements_refund_id | refund_id | Unicidad y acceso por devolución |
| uk_movements_payment_movement | payment_id | Unicidad parcial de movimientos PAYMENT |
| uk_idempotency_records_scope | customer_id, operation_type, idempotency_key | Búsqueda y unicidad idempotente |

Los índices B-tree permiten recorridos inversos para consultas con orden descendente cuando el plan de ejecución lo considera apropiado.

Se evita crear índices independientes redundantes sobre columnas ya cubiertas adecuadamente por claves primarias o restricciones UNIQUE.

No se han realizado benchmarks de índices ni pruebas de rendimiento con volúmenes productivos.

## 10. Estado calculado del pago

El estado del pago se obtiene mediante el importe original y la suma acumulada de devoluciones.

```text
refundedAmount = SUM(refunds.amount)

refundableAmount = amount - refundedAmount
```

Cuando no existen devoluciones, refundedAmount es cero.

| Estado | Condición |
|---|---|
| COMPLETED | Importe devuelto igual a cero |
| PARTIALLY_REFUNDED | Importe devuelto positivo e inferior al pago |
| REFUNDED | Importe devuelto igual al pago |

El cálculo evita almacenar valores derivados que podrían quedar desactualizados.

Para consultar el detalle de un pago, el backend utiliza REPEATABLE_READ, permitiendo que los importes acumulados y el listado de devoluciones correspondan a una misma instantánea transaccional.

## 11. Transacciones e integridad financiera

Las operaciones de pago y devolución se ejecutan dentro de una única transacción.

Las modificaciones de saldo, pagos, devoluciones, movimientos y registros de idempotencia se confirman de forma conjunta.

La estrategia de concurrencia utiliza bloqueos pesimistas con el siguiente orden:

```text
Customer → Account → Payment
```

Las restricciones de PostgreSQL proporcionan protección adicional frente a inconsistencias individuales y referenciales.

Sin embargo, determinadas reglas requieren validaciones entre múltiples filas, como:

- Impedir que la suma de devoluciones supere el importe original.
- Garantizar la existencia de un movimiento por cada operación exitosa.
- Mantener la consistencia entre el saldo y las operaciones financieras.

Estas reglas se implementan y verifican mediante la lógica transaccional del servicio.

No se utilizan triggers ni procedimientos almacenados para implementar reglas de negocio.

## 12. Migraciones Flyway

Las migraciones se encuentran en:

```text
banking-payments-api/src/main/resources/db/
├── migration/
│   ├── V1__create_database_schema.sql
│   └── V2__create_database_indexes.sql
└── seed/
    └── V3__insert_initial_data.sql
```

| Migración | Propósito |
|---|---|
| V1 | Creación de tablas, claves y restricciones |
| V2 | Creación de índices y unicidades parciales |
| V3 | Inserción de datos ficticios y sincronización de secuencias |

### Ejecución por perfil

| Perfil | V1 | V2 | V3 |
|---|---|---|---|
| local | Sí | Sí | Sí |
| docker | Sí | Sí | Sí |
| test | Sí | Sí | No |

Las pruebas de integración utilizan fixtures independientes y no dependen de los datos iniciales del entorno demostrativo.

## 13. Datos iniciales

### Clientes

| ID | Nombre | Documento ficticio |
|---:|---|---|
| 1 | James Wilson | TEST000001 |
| 2 | Emily Carter | TEST000002 |
| 3 | Michael Anderson | TEST000003 |

### Cuentas bancarias

| ID | Cliente | Número de cuenta | Saldo inicial USD |
|---:|---:|---|---:|
| 1 | 1 | 1000000001 | 5000.00 |
| 2 | 1 | 1000000002 | 1500.00 |
| 3 | 2 | 1000000003 | 2500.00 |
| 4 | 2 | 1000000004 | 100.00 |
| 5 | 3 | 1000000005 | 0.00 |
| 6 | 3 | 1000000006 | 750.00 |

### Comercios

| ID | Nombre |
|---:|---|
| 1 | Tech Store |
| 2 | Supermarket |
| 3 | Digital Services |
| 4 | Energy Services |
| 5 | Telecommunications |

No se insertan pagos, devoluciones, movimientos ni registros de idempotencia iniciales.

Las secuencias IDENTITY se sincronizan mediante setval después de insertar los identificadores explícitos.

Los datos corresponden exclusivamente a registros ficticios de demostración.

## 14. Consultas de verificación

Las siguientes consultas permiten inspeccionar el estado de la base de datos sin modificar sus registros.

### Consultar cuentas y saldos

```sql
SELECT
    account_id,
    customer_id,
    account_number,
    balance
FROM accounts
ORDER BY account_id;
```

### Consultar pagos

```sql
SELECT
    payment_id,
    account_id,
    merchant_id,
    amount,
    payment_date
FROM payments
ORDER BY payment_id;
```

### Consultar devoluciones acumuladas

```sql
SELECT
    p.payment_id,
    p.amount AS payment_amount,
    COALESCE(SUM(r.amount), 0) AS refunded_amount,
    p.amount - COALESCE(SUM(r.amount), 0) AS refundable_amount
FROM payments p
LEFT JOIN refunds r
    ON r.payment_id = p.payment_id
GROUP BY p.payment_id, p.amount
ORDER BY p.payment_id;
```

### Consultar movimientos financieros

```sql
SELECT
    movement_id,
    account_id,
    payment_id,
    refund_id,
    type,
    amount,
    previous_balance,
    current_balance,
    movement_date
FROM movements
ORDER BY movement_date DESC, movement_id DESC;
```

### Consultar registros de idempotencia

```sql
SELECT
    idempotency_record_id,
    customer_id,
    operation_type,
    http_status,
    created_at
FROM idempotency_records
ORDER BY idempotency_record_id;
```

### Consultar historial de migraciones

```sql
SELECT
    installed_rank,
    version,
    description,
    success
FROM flyway_schema_history
ORDER BY installed_rank;
```

## 15. Infraestructura y persistencia

PostgreSQL se ejecuta mediante la imagen Docker:

```text
postgres:17.12
```

La base de datos utiliza el volumen persistente postgres-data y la red interna banking-network.

| Parámetro | Valor |
|---|---|
| Contenedor | banking-payments-db |
| Puerto interno | 5432 |
| Puerto local predeterminado | 5432 |
| Dirección publicada | 127.0.0.1 |
| Volumen | postgres-data |
| Red | banking-network |

El backend utiliza el nombre del servicio postgres para acceder a la base de datos desde Docker.

La reconstrucción del backend no elimina el volumen de PostgreSQL.

Para detener los servicios conservando los datos:

```bash
docker compose down
```

Para eliminar los servicios y sus volúmenes:

```bash
docker compose down -v
```

**Advertencia:** eliminar los volúmenes destruye los datos persistidos. Esta operación debe utilizarse únicamente cuando se requiera reiniciar deliberadamente el entorno.

## 16. Validación del modelo

La persistencia fue validada mediante PostgreSQL real y Testcontainers.

Se verificaron:

- Creación del esquema mediante Flyway.
- Validación del esquema mediante Hibernate.
- Restricciones de integridad y unicidad.
- Relaciones entre cuentas, pagos, devoluciones y movimientos.
- Precisión monetaria.
- Consistencia de saldos.
- Idempotencia secuencial y concurrente.
- Rollback de operaciones financieras.
- Consistencia de lectura bajo concurrencia.
- Persistencia de datos después de reconstruir el backend.

La regresión definitiva del backend finalizó con 130 pruebas exitosas, incluyendo 91 pruebas de integración.

## 17. Limitaciones

- No se dispone de pruebas de rendimiento con grandes volúmenes de datos.
- Los registros exitosos de idempotencia se conservan indefinidamente.
- No se implementan políticas productivas de retención, archivado ni recuperación ante desastres.
- Las operaciones financieras dependen de las transacciones y restricciones definidas en PostgreSQL.
- La base de datos forma parte de un entorno demostrativo sin autenticación ni autorización en la capa REST.

La implementación no constituye una infraestructura bancaria preparada para producción.