# Decisiones técnicas

## 1. Propósito

Este documento consolida las decisiones técnicas y arquitectónicas adoptadas durante el desarrollo de Banking Payments API.

Cada decisión describe su justificación, beneficios, limitaciones y, cuando corresponde, las alternativas consideradas.

Se prioriza la simplicidad arquitectónica, la consistencia financiera, la mantenibilidad y el cumplimiento de los requisitos de la prueba técnica Full Stack de SLAB.

## 2. Selección del stack tecnológico

**Estado:** implementado y validado operativamente.

| Componente | Versión |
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

### Justificación

Java 21 proporciona características modernas del lenguaje, soporte LTS y Virtual Threads.

Spring Boot facilita la configuración de componentes, la gestión transaccional, la exposición de servicios REST y la integración con PostgreSQL.

Las dependencias administradas por Spring Boot utilizan su BOM cuando corresponde.

### Beneficios

- Compatibilidad operativa comprobada.
- Ecosistema de desarrollo consolidado.
- Integración con herramientas de persistencia y pruebas.
- Reducción de configuraciones manuales.

### Evidencia

La combinación tecnológica fue validada mediante compilación, 130 pruebas automatizadas, ejecución local y construcción de imágenes Docker.

La condición de última versión estable y las fechas oficiales de publicación requieren verificación documental independiente.

### Referencias oficiales

- Java: https://docs.oracle.com/en/java/javase/21/
- Spring Boot: https://docs.spring.io/spring-boot/
- PostgreSQL: https://www.postgresql.org/docs/17/
- MapStruct: https://mapstruct.org/
- SpringDoc: https://springdoc.org/
- Testcontainers: https://java.testcontainers.org/
- JaCoCo: https://www.jacoco.org/jacoco/

Estas referencias corresponden a los proyectos oficiales y no constituyen por sí mismas una comprobación de las fechas de publicación de las versiones utilizadas.

## 3. Arquitectura monolítica en capas

**Estado:** implementado.

### Decisión

Utilizar una arquitectura en capas:

```text
Controller → Service → Repository
```

Los servicios se definen mediante interfaces e implementaciones.

### Justificación

El alcance funcional no requiere una arquitectura distribuida ni el despliegue independiente de componentes de negocio.

### Beneficios

- Separación clara de responsabilidades.
- Facilidad de mantenimiento.
- Pruebas unitarias independientes de la infraestructura.
- Centralización de reglas de negocio.
- Menor complejidad operacional.

### Trade-off

La separación mediante interfaces incrementa la cantidad de archivos, pero establece contratos explícitos entre componentes.

### Alternativas descartadas

- Arquitectura de microservicios.
- Arquitectura hexagonal con múltiples adaptadores.
- Infraestructura distribuida de mensajería.

Estas alternativas incorporarían complejidad que no está justificada por los requisitos actuales.

## 4. Inyección de dependencias por constructor

**Estado:** implementado.

### Decisión

Utilizar dependencias private final e inyección mediante constructores explícitos.

### Justificación

Las dependencias requeridas por cada componente deben estar claramente definidas.

### Beneficios

- Dependencias explícitas.
- Facilidad de construcción en pruebas unitarias.
- Ausencia de inyección directa sobre campos.
- Menor posibilidad de inicialización incompleta.

La inyección mediante campos fue descartada para los componentes propios de producción.

## 5. Java Records y separación de entidades JPA

**Estado:** implementado.

### Decisión

Utilizar Java Records para los DTOs y clases convencionales para las entidades JPA.

### Justificación

Los contratos REST representan estructuras de transferencia de información que no requieren comportamiento de persistencia.

Las entidades JPA necesitan características específicas para su administración mediante Hibernate.

### Beneficios

- Contratos de API explícitos.
- Inmutabilidad superficial de los DTOs.
- Separación entre persistencia y presentación.
- Prevención de exposición directa de entidades.
- Reducción de código repetitivo.

Los objetos mutables contenidos dentro de un record no se convierten automáticamente en inmutables.

## 6. PostgreSQL como motor de persistencia

**Estado:** implementado y validado.

### Decisión

Utilizar PostgreSQL como única base de datos de la aplicación.

### Justificación

Las operaciones financieras requieren transacciones ACID, integridad referencial, restricciones y mecanismos de concurrencia.

### Beneficios

- Bloqueos transaccionales a nivel de fila.
- Tipos numéricos de precisión fija.
- Restricciones CHECK y UNIQUE.
- Claves foráneas compuestas.
- Índices parciales.
- Almacenamiento JSONB para idempotencia.

### Alternativa descartada

El almacenamiento exclusivamente en memoria o mediante bases no relacionales incrementaría la complejidad necesaria para garantizar las reglas financieras del sistema.

## 7. Precisión monetaria

**Estado:** implementado.

### Decisión

Utilizar BigDecimal en Java y NUMERIC(19,2) en PostgreSQL.

### Justificación

Los importes monetarios requieren operaciones decimales exactas y no deben depender de las aproximaciones propias del punto flotante binario.

### Reglas

- Máximo 17 dígitos enteros.
- Máximo dos decimales.
- Importes de operaciones estrictamente positivos.
- Saldos no negativos.
- Normalización sin redondeo mediante RoundingMode.UNNECESSARY.
- Comparaciones numéricas mediante compareTo.

### Alternativa descartada

No utilizar float ni double para cálculos monetarios en el backend.

La moneda única del sistema es USD.

## 8. Bloqueo pesimista y concurrencia

**Estado:** implementado y validado mediante pruebas concurrentes.

### Decisión

Utilizar PESSIMISTIC_WRITE con aislamiento READ_COMMITTED para las operaciones financieras.

El orden de adquisición de bloqueos es:

```text
Customer → Account → Payment
```

El bloqueo de Payment corresponde a las operaciones de devolución.

### Justificación

Dos solicitudes concurrentes pueden intentar utilizar el mismo saldo disponible o devolver simultáneamente un mismo pago.

Las validaciones financieras deben ejecutarse sobre datos consistentes y protegidos contra modificaciones concurrentes.

### Beneficios

- Prevención de débitos concurrentes que excedan el saldo.
- Prevención de devoluciones acumuladas superiores al pago.
- Coordinación de operaciones idempotentes concurrentes.
- Control de concurrencia administrado por PostgreSQL.

El orden consistente reduce el riesgo de interbloqueos, pero no garantiza su ausencia absoluta.

### Trade-off

El bloqueo del cliente serializa sus operaciones financieras, incluso cuando afectan cuentas diferentes.

Esta decisión reduce el paralelismo por cliente, pero simplifica la coordinación de idempotencia y consistencia financiera.

### Alternativas consideradas

**Bloqueo optimista mediante @Version:** requiere gestionar conflictos de actualización y una estrategia de reintentos.

**Sincronización mediante synchronized:** no coordina operaciones entre diferentes instancias de la aplicación.

**Bloqueos consultivos de PostgreSQL:** permitirían una granularidad diferente, pero incrementarían la complejidad de implementación.

Se mantiene el bloqueo pesimista porque responde adecuadamente al alcance definido y fue validado mediante pruebas de integración.

## 9. Tiempos de espera de infraestructura

**Estado:** implementado y validado.

### Decisión

Configurar tiempos de espera diferenciados para bloqueos y adquisición de conexiones.

| Parámetro | Valor |
|---|---:|
| PostgreSQL lock_timeout | 5000 ms |
| PostgreSQL lock_timeout en pruebas | 2000 ms |
| Hikari connection timeout | 3000 ms |
| Hikari maximum pool size | 10 |
| Hikari minimum idle | 2 |

### Justificación

Las solicitudes no deben permanecer indefinidamente esperando conexiones o bloqueos.

### Beneficios

- Control de esperas de adquisición de bloqueos.
- Liberación de recursos ante fallos transaccionales.
- Respuesta HTTP 503 cuando no se obtiene el bloqueo dentro del límite configurado.

### Limitaciones

lock_timeout limita la espera de adquisición de cada bloqueo y no la duración completa de una transacción.

connection-timeout de Hikari limita la espera de una conexión disponible.

Los valores configurados son parámetros iniciales y no resultados de pruebas de carga.

## 10. Atomicidad de las operaciones financieras

**Estado:** implementado y validado.

### Decisión

Ejecutar las modificaciones financieras dentro de una única transacción.

La transacción incluye:

- Actualización del saldo.
- Registro del pago o devolución.
- Registro del movimiento financiero.
- Persistencia del resultado idempotente.

Las operaciones de persistencia correspondientes de MovementService e IdempotencyService utilizan Propagation.MANDATORY.

### Justificación

Una operación parcialmente confirmada podría producir inconsistencias entre saldos, pagos, devoluciones e historial.

### Evidencia

TransactionRollbackIT verifica el rollback mediante fallos inducidos durante el registro de movimientos.

Las pruebas comprueban que los efectos financieros y el registro idempotente no se confirmen parcialmente.

Los mensajes de confirmación de pagos y devoluciones se emiten después del commit.

## 11. Idempotencia persistente

**Estado:** implementado y validado.

### Decisión

Utilizar una clave UUID obligatoria mediante la cabecera X-Idempotency-Key para pagos y devoluciones.

El ámbito de unicidad corresponde a:

```text
customer_id + operation_type + idempotency_key
```

Se almacena un hash SHA-256 de los datos normalizados de la solicitud.

El identificador del pago recibido en la ruta forma parte del hash de devolución.

### Estrategia

1. Bloquear transaccionalmente el cliente.
2. Consultar la clave de idempotencia.
3. Comparar el hash cuando existe un resultado confirmado.
4. Procesar la operación si no existe un resultado previo.
5. Persistir el resultado exitoso junto con los efectos financieros.

### Semántica

| Escenario | Resultado |
|---|---|
| Clave nueva | Procesamiento normal |
| Clave confirmada y mismo hash | HTTP 201 y data original |
| Clave confirmada y hash diferente | HTTP 409 |
| Operación fallida | No persistir resultado idempotente |
| Cabecera ausente o inválida | HTTP 400 |

Cada solicitud repetida genera una nueva cabecera de respuesta con su propio UUID de correlación.

Los datos almacenados representan el resultado original de la operación, no una consulta actualizada del estado del pago.

### Beneficios

- Prevención de efectos financieros duplicados.
- Coordinación de solicitudes concurrentes.
- Persistencia del resultado después de reiniciar la aplicación.
- Ausencia de registros idempotentes incompletos.

### Trade-off

Los registros exitosos no tienen expiración automática, por lo que su almacenamiento crece con el número de operaciones.

Una implementación productiva requeriría políticas de retención acordes con los requisitos financieros y operacionales.

### Alternativas descartadas

- Caché exclusivamente en memoria.
- Redis como infraestructura adicional.
- Validación de duplicados mediante una consulta previa sin coordinación transaccional.

## 12. Estado calculado del pago

**Estado:** implementado y validado.

### Decisión

Calcular el estado del pago a partir de las devoluciones existentes.

No almacenar status, refundedAmount ni refundableAmount como columnas redundantes.

### Justificación

Las devoluciones constituyen la fuente de información para determinar el importe pendiente de devolución.

### Beneficios

- Reducción de datos redundantes.
- Menor necesidad de sincronizar valores derivados.
- Simplificación del modelo de persistencia.

### Trade-off

Las consultas deben calcular el importe acumulado de devoluciones.

Se utiliza una subconsulta correlacionada y un índice sobre refunds.payment_id.

No se dispone de benchmarks que cuantifiquen su coste para grandes volúmenes de información.

## 13. Aislamiento REPEATABLE_READ para detalle de pago

**Estado:** implementado y validado mediante prueba de regresión específica.

### Decisión

Aplicar REPEATABLE_READ exclusivamente al método getPaymentById.

### Justificación

El detalle del pago requiere consultar los importes acumulados y posteriormente recuperar el listado de devoluciones.

Con READ_COMMITTED, ambas consultas pueden observar instantáneas diferentes si una devolución se confirma concurrentemente.

### Beneficios

- Consistencia interna de la respuesta.
- Una misma instantánea transaccional para las consultas del detalle.
- Ausencia de cambios innecesarios en el aislamiento de las demás operaciones.

### Evidencia

PaymentDetailConsistencyIT reproduce una devolución concurrente entre las consultas del detalle.

La prueba con READ_COMMITTED reprodujo la inconsistencia.

La ejecución con REPEATABLE_READ comprobó que los datos del pago y sus devoluciones correspondieran a una misma instantánea.

### Trade-off

La transacción de lectura observa el estado correspondiente a su instantánea, aunque existan confirmaciones posteriores realizadas por otras transacciones.

Este comportamiento es intencional.

## 14. Estrategia de consultas JPA y diagnóstico N+1

**Estado:** validado para los escenarios evaluados.

### Decisión

Utilizar proyecciones de lectura en listados paginados y mantener el mapeo de entidades en otras consultas cuando no se observe un problema N+1.

### Configuración

- Relaciones LAZY.
- Open Session in View desactivado.
- Proyecciones PaymentView y MovementView.
- Consultas JPQL explícitas cuando corresponde.
- Ausencia de paginación sobre colecciones con fetch join.

### Evidencia

| Endpoint | Consultas SQL observadas |
|---|---:|
| Clientes | 1 |
| Comercios | 1 |
| Listado de cuentas | 2 |
| Detalle de cuenta | 2 |
| Listado de pagos | 2 |
| Detalle de pago | 2 |
| Movimientos | 3 |

No se observaron consultas adicionales individuales por cada registro recuperado.

### Decisión posterior al diagnóstico

No introducir AccountView ni RefundView únicamente para sustituir implementaciones que no presentaron el defecto investigado.

Las proyecciones adicionales podrán considerarse si futuras mediciones justifican su necesidad.

### Limitaciones

El diagnóstico se realizó con datos de demostración.

No constituye una garantía universal de ausencia de N+1 ni una prueba de escalabilidad.

La cantidad de consultas paginadas puede aumentar cuando se requiere una consulta de conteo.

La configuración temporal de logging SQL fue retirada al finalizar la evaluación.

## 15. Integridad mediante restricciones de PostgreSQL

**Estado:** implementado y validado.

### Decisión

Complementar las validaciones del servicio mediante restricciones de base de datos.

### Mecanismos

- CHECK para importes positivos y saldos no negativos.
- Claves foráneas.
- Claves foráneas compuestas.
- Restricciones UNIQUE.
- Índices únicos parciales.
- Validaciones de coherencia de movimientos.

### Beneficios

- Defensa en profundidad.
- Protección frente a inconsistencias individuales y referenciales.
- Prevención de movimientos duplicados por operación.

### Limitaciones

Las restricciones individuales no garantizan por sí solas todas las reglas financieras.

La suma acumulada de devoluciones y la existencia de exactamente un movimiento por operación requieren validación transaccional.

No se utilizan triggers ni procedimientos almacenados para implementar reglas de negocio.

## 16. Flyway como administrador del esquema

**Estado:** implementado.

### Decisión

Administrar el esquema mediante migraciones Flyway.

Hibernate utiliza ddl-auto: validate.

### Migraciones

| Versión | Responsabilidad |
|---|---|
| V1 | Creación del esquema |
| V2 | Creación de índices |
| V3 | Datos ficticios |

La migración V3 se ejecuta exclusivamente en los perfiles local y docker.

### Beneficios

- Reproducibilidad del esquema.
- Separación entre estructura y datos iniciales.
- Historial verificable de migraciones.
- Pruebas independientes de los datos demostrativos.

### Trade-off

El historial de migraciones del perfil test difiere de local y docker debido a la exclusión intencional de los datos iniciales.

## 17. MapStruct para mapeo de objetos

**Estado:** implementado y validado durante compilación.

### Decisión

Utilizar MapStruct para generar automáticamente implementaciones de mapeo.

Las interfaces se encuentran en service.mapper y las implementaciones generadas en service.mapper.impl.

### Configuración

- Modelo de componentes Spring.
- Procesamiento de anotaciones mediante Maven.
- Integración con Lombok mediante lombok-mapstruct-binding.
- unmappedTargetPolicy=ERROR.

### Beneficios

- Mapeos generados durante compilación.
- Detección de propiedades de destino sin mapear.
- Ausencia de reflexión durante los mapeos generados.
- Separación de entidades y DTOs.

### Alternativas consideradas

El mapeo manual incrementa el código repetitivo.

Los mapeadores basados en reflexión trasladan determinadas validaciones al tiempo de ejecución.

Las implementaciones generadas no deben editarse ni versionarse manualmente.

## 18. Contrato REST y manejo uniforme de errores

**Estado:** implementado y validado.

### Decisión

Utilizar EnvelopeResponse para las respuestas de negocio.

ApiResponseFactory centraliza su construcción y GlobalExceptionHandler administra las excepciones.

### Códigos HTTP

| Código | Uso |
|---|---|
| 200 | Consulta exitosa |
| 201 | Operación financiera exitosa |
| 400 | Validación |
| 404 | Recurso inexistente o no perteneciente |
| 409 | Conflicto |
| 422 | Regla de negocio incumplida |
| 500 | Error interno |
| 503 | Bloqueo no obtenido |

Las rutas o métodos no soportados devuelven 404 conforme al catálogo de respuestas definido para la implementación.

La ausencia de 405 es una decisión específica del contrato actual y no una recomendación general para APIs REST.

### Beneficios

- Contrato consistente para el frontend.
- Separación entre errores públicos y causas internas.
- Correlación mediante UUID.
- Simplificación del tratamiento de errores.

La validación de pertenencia no sustituye la autorización del usuario.

## 19. Contrato OpenAPI 3.1

**Estado:** implementado y validado mediante pruebas automatizadas.

### Decisión

Documentar los nueve endpoints REST mediante SpringDoc OpenAPI.

Se diferencian explícitamente los esquemas de respuestas exitosas y fallidas.

### Contratos

- Respuesta exitosa: data con contenido y error nulo.
- Respuesta fallida: data nulo y error con contenido.
- Cabecera de idempotencia obligatoria en operaciones financieras.
- refundId permite valores enteros o nulos en movimientos.
- Respuestas HTTP 500 documentadas en los nueve endpoints.

### Evidencia

OpenApiContractIT verifica rutas, esquemas, campos requeridos, ejemplos de error y cabeceras de idempotencia.

### Limitación

Las pruebas verifican el contrato generado en los aspectos definidos, pero no sustituyen una validación exhaustiva mediante un validador externo de OpenAPI.

## 20. Logging centralizado y confidencialidad

**Estado:** implementado y validado.

### Decisión

Utilizar SLF4J, Logback, LoggerConfig y RequestLoggingFilter.

Formato:

```text
[TIMESTAMP] [LEVEL] [APPLICATION] [THREAD] [TRACE_ID] [CLASS] [METHOD] - MESSAGE
```

Los mensajes propios se escriben en español.

### Correlación

El UUID generado por RequestLoggingFilter se incorpora al MDC y se reutiliza en la cabecera de respuesta.

El contexto MDC se limpia mediante finally.

### Confidencialidad

Los manejadores de errores inesperados e integridad registran la categoría de la excepción sin adjuntar directamente el Throwable.

Los mensajes propios de validación no incluyen los valores rechazados.

### Evidencia

GlobalExceptionHandlerTest verifica que los datos sensibles sintéticos utilizados en las pruebas no aparezcan en los mensajes emitidos por los manejadores evaluados.

También verifica la conservación del identificador de correlación.

### Trade-off

No registrar directamente el stack trace reduce la exposición de información interna, pero también disminuye el detalle disponible para diagnosticar fallos inesperados.

Un entorno productivo podría requerir mecanismos de diagnóstico restringidos y políticas específicas de sanitización.

El patrón %M de Logback introduce un coste asociado a la obtención del método emisor.

Los logs internos de bibliotecas externas requieren una revisión adicional antes de un despliegue productivo.

## 21. Virtual Threads

**Estado:** configurado.

### Decisión

Habilitar Virtual Threads de Java 21.

### Justificación

El backend utiliza operaciones bloqueantes de entrada y salida mediante Spring MVC y JDBC.

Los hilos virtuales permiten reducir el coste asociado a mantener numerosos hilos de plataforma bloqueados.

### Limitaciones

Virtual Threads no incrementa automáticamente la capacidad de PostgreSQL ni elimina los límites del pool de conexiones.

No se han realizado pruebas de carga que permitan atribuir una capacidad específica de solicitudes concurrentes a esta configuración.

## 22. Estrategia de pruebas automatizadas

**Estado:** implementado y validado.

### Decisión

Separar pruebas unitarias y pruebas de integración.

| Tipo | Herramientas |
|---|---|
| Unitarias | JUnit, Mockito, AssertJ |
| Integración | Spring Boot Test, MockMvc, Testcontainers |
| Base de datos de integración | PostgreSQL 17.12 |
| Ejecución unitaria | Maven Surefire |
| Ejecución de integración | Maven Failsafe |
| Cobertura | JaCoCo |

Las pruebas de concurrencia utilizan hilos y transacciones independientes, con coordinación explícita.

### Mockito Java Agent

Mockito se configura como Java Agent durante la ejecución de Surefire y Failsafe.

Esta configuración evita depender de la carga dinámica del agente durante las pruebas.

### Alternativa descartada

No utilizar H2 como sustituto de PostgreSQL para verificar bloqueos, transacciones y restricciones específicas del motor.

### Resultado definitivo

| Indicador | Resultado |
|---|---:|
| Pruebas unitarias | 39 |
| Pruebas de integración | 91 |
| Total | 130 |
| Fallos | 0 |
| Errores | 0 |
| Omitidas | 0 |

El comando mvn clean verify finalizó con BUILD SUCCESS.

## 23. Cobertura JaCoCo

**Estado:** validado.

### Decisión

Generar un informe consolidado de cobertura unitaria y de integración.

Las implementaciones generadas mediante MapStruct se excluyen del cálculo.

### Resultados

| Indicador | Cobertura |
|---|---:|
| Instrucciones | 97.36% |
| Ramas | 88.89% |
| Líneas | 97.36% |
| Métodos | 95.00% |
| Clases | 100.00% |
| Líneas de service.impl | 100.00% |
| Ramas de service.impl | 100.00% |

### Criterio

No se establece un umbral obligatorio ni se incorporan pruebas exclusivamente para incrementar porcentajes.

La cobertura es un indicador complementario de calidad y no una garantía de ausencia de defectos.

## 24. Docker y reproducibilidad

**Estado:** implementado y validado.

### Decisión

Utilizar Docker Compose para ejecutar PostgreSQL y el backend.

El backend utiliza una construcción multietapa:

- Imagen de compilación Maven con Java 21.
- Imagen de ejecución Eclipse Temurin JRE 21.
- Usuario no privilegiado durante la ejecución.

### Infraestructura

- Red interna banking-network.
- Volumen persistente postgres-data.
- Variables de entorno mediante archivo .env.
- Health checks para los servicios.

### Evidencia

Se comprobó la construcción de la imagen, el estado healthy de ambos contenedores, la disponibilidad de Actuator y la conservación de datos financieros después de reconstruir el backend.

## 25. Restricción de exposición de puertos

**Estado:** implementado y validado.

### Decisión

Publicar los servicios exclusivamente mediante la interfaz local.

| Servicio | Dirección |
|---|---|
| PostgreSQL | 127.0.0.1:5432 |
| Backend | 127.0.0.1:8080 |

### Justificación

El entorno corresponde a una demostración sin autenticación ni autorización.

No se requiere exponer directamente sus servicios a otros equipos de la red.

### Beneficios

- Reducción de la exposición local.
- Conservación del acceso mediante Swagger y clientes HTTP locales.
- Comunicación interna entre contenedores.

### Limitación

La publicación restringida a localhost no sustituye los mecanismos de seguridad de una aplicación productiva.

## 26. Exclusión de autenticación y autorización

**Estado:** decisión de alcance.

### Decisión

No incorporar Spring Security, OAuth2, JWT ni mecanismos de autenticación durante esta prueba técnica.

### Justificación

La especificación funcional se concentra en pagos, devoluciones, consultas y consistencia financiera.

### Limitación

El customerId proporcionado por el consumidor no representa una identidad autenticada.

Las validaciones de pertenencia verifican relaciones de negocio, pero no constituyen controles de autorización efectivos.

Un sistema productivo debería obtener la identidad del cliente mediante un mecanismo de autenticación validado y aplicar políticas de autorización.

La aplicación no es apta para producción.

## 27. Exclusión de infraestructura distribuida

**Estado:** decisión de alcance.

### Decisión

No incorporar Kafka, RabbitMQ, Redis, Kubernetes ni Resilience4j.

### Justificación

Las operaciones aprobadas son síncronas y no dependen de integraciones externas.

PostgreSQL proporciona los mecanismos necesarios para coordinar las transacciones y la idempotencia dentro del alcance definido.

### Beneficios

- Menor complejidad arquitectónica.
- Menor cantidad de dependencias operacionales.
- Facilidad de ejecución y evaluación.
- Reducción de infraestructura innecesaria.

La incorporación de estas tecnologías requeriría necesidades verificables adicionales.

## 28. Limitaciones conocidas

- Ausencia de autenticación y autorización.
- Ausencia de pruebas de carga y estrés.
- Retención indefinida de registros idempotentes exitosos.
- Serialización de operaciones financieras por cliente.
- Moneda única USD.
- Ausencia de comisiones, sobregiros y conversión monetaria.
- Ausencia de reintentos automáticos en el backend.
- Diagnóstico N+1 limitado a escenarios con datos de demostración.
- Verificación documental independiente de versiones oficiales pendiente.
- Revisión adicional de logging de bibliotecas externas para producción.

Estas limitaciones no se ocultan ni se presentan como capacidades verificadas.

## 29. Estado final de las decisiones

Las decisiones técnicas correspondientes al backend se encuentran implementadas y validadas operativamente según las evidencias obtenidas.

No se realizarán refactorizaciones adicionales salvo que se identifique un defecto verificable o un incumplimiento obligatorio.

El diseño del frontend Angular, la integración completa mediante Docker Compose y la publicación conjunta del proyecto se realizarán en sus respectivas fases.

La incorporación de nuevas tecnologías deberá justificarse mediante requisitos concretos, evitando ampliar innecesariamente el alcance de la solución.