# Arquitectura del frontend

## Visión general

SPA Angular 21 con arquitectura basada en features:

- Standalone Components con `ChangeDetectionStrategy.OnPush`.
- Cambio de detección sin Zone.js (`provideZonelessChangeDetection`).
- Rutas con carga diferida por feature.
- Estado con Signals; RxJS para la composición asíncrona y para cancelar lecturas obsoletas.

No usa NgRx ni SSR.

```text
Navegador ──▶ Nginx (4200) ──/api/v1──▶ banking-payments-api (8080) ──▶ PostgreSQL (5432)
                 │
                 └── archivos estáticos de Angular + fallback SPA a index.html
```

## Capas

| Capa | Contenido |
|---|---|
| `core/config` | `APP_CONFIG` (nombre, `/api/v1`, timeout de 30 s, tamaño de página 20, opciones 10/20/50/100, USD, `es`), `SESSION_STORAGE` y el preset de tema de PrimeNG |
| `core/models` | Contrato REST tipado (`banking.model.ts`), envelope y `Page<T>`, `ApiError`, `LoadState<T>`, enums |
| `core/interceptors` | `idempotencyInterceptor` (añade `X-Idempotency-Key`) y `errorInterceptor` (timeout y normalización de errores) |
| `core/services` | `ApiClient`, `CustomerApiService`, `CustomerContextService`, `IdempotencyService`, `FinancialOperation`, `NotificationService` y mapeadores de errores |
| `core/guards` | `pendingOperationGuard`: avisa antes de abandonar una pantalla con una operación pendiente |
| `shared` | `TransactionReceiptComponent`, estado vacío y de error, etiqueta de estado de pago, pipes `money` y `maskedAccount`, y utilidades de dinero, codec JSON, validadores y paginación |
| `layout` | `MainLayout` (estados de carga, error y vacío del contexto), `Header` (selector de cliente) y `Sidebar` (colapsable en móvil) |
| `features` | Un directorio por funcionalidad, con sus `pages`, `components`, `services` y `models` |

Los componentes visuales no realizan peticiones HTTP: delegan en servicios de API (`AccountApiService`, `PaymentApiService`, `RefundApiService`, `MovementApiService` y `MerchantApiService`), que usan `ApiClient`.

## Rutas

| Ruta | Pantalla |
|---|---|
| `/` | Redirige a `/dashboard` |
| `/dashboard` | Saldo consolidado, tarjetas de cuenta, evolución reciente del saldo, movimientos recientes y acciones rápidas |
| `/accounts`, `/accounts/:accountId` | Listado de cuentas y detalle con el saldo confirmado |
| `/payments/new` | Pago en tres etapas (declarada antes de la ruta con parámetro) |
| `/payments` | Historial paginado en el servidor, con filtro por cuenta |
| `/payments/:paymentId` | Detalle, devoluciones y diálogo de devolución |
| `/movements` | Movimientos de una cuenta (selección obligatoria) |
| `**` | Página 404 |

Los parámetros de ruta y de query (`accountId`, `paymentId`) llegan a los componentes como `input()`, gracias a `withComponentInputBinding`.

## Contexto de cliente

`CustomerContextService` mantiene en signals privados la lista de clientes y el identificador seleccionado, y los expone en solo lectura.

- **Primera visita:** carga los clientes y selecciona el primero.
- **Recarga:** restaura el `customerId` guardado en `sessionStorage` solo si sigue existiendo; si no, lo sustituye por el primero.
- **Sin clientes:** estado vacío, sin operaciones dependientes.
- **Cambio de cliente:** se bloquea mientras haya una operación financiera en curso o con resultado incierto. Si se aplica, el selector navega al Dashboard.

Solo se persiste el `customerId`. Documentos, saldos, solicitudes y respuestas financieras nunca se guardan en el almacenamiento del navegador.

### Aislamiento entre clientes

- `AccountStore` etiqueta cada estado con el cliente al que pertenece y solo lo expone si coincide con el cliente activo. Una respuesta tardía del cliente anterior nunca se muestra.
- Las páginas con lecturas propias (historial, detalle, movimientos y detalle de cuenta) usan `switchMap`, que cancela las peticiones obsoletas, y descartan los resultados cuyo cliente ya no es el activo.
- Los flujos de pago y devolución se reinician al cambiar de cliente.

## Precisión monetaria

- `lossless-json` interpreta las respuestas sin pasar por `JSON.parse`:
  - los campos monetarios (`amount`, `balance`, `refundedAmount`, `refundableAmount`, `previousBalance` y `currentBalance`) se convierten en instancias de `Decimal` construidas desde el lexema exacto;
  - los contadores de paginación se convierten en `number` y se rechazan los valores no seguros;
  - cualquier otro número, como los identificadores `Long`, se conserva como cadena de dígitos exacta (`EntityId = string`).
- Los importes se capturan como texto, con un input de texto y `inputmode="decimal"`. `parseAmountInput` valida sin redondear: estrictamente positivo, máximo 2 decimales y 17 dígitos enteros, punto como separador y sin `NaN`, infinito, exponentes ni ceros a la izquierda.
- Los cálculos y comparaciones usan un constructor de Decimal aislado con precisión 50, suficiente para el importe máximo y para la suma de muchas cuentas.
- Los cuerpos de los POST se serializan con `LosslessNumber`, de modo que importes e IDs viajan como números JSON exactos, por ejemplo `{"customerId":1,"amount":150.00}`.
- El formato de presentación es `USD 1.234,56`. Es solo visual y nunca altera el valor.
- Las estimaciones (saldo posterior y remanente) se rotulan como tales. Los saldos mostrados como confirmados provienen siempre de una lectura del backend.

## Operaciones financieras e idempotencia

```text
Datos ──Continuar──▶ Confirmación ──Confirmar──▶ IdempotencyService.begin(UUID, tipo, cliente, ruta, cuerpo)
                                                     │
                                                     ▼
                                          FinancialOperation (servicio raíz)
                         ┌──────────────┬────────────┴───────┬─────────────────────────┐
                       201            400/404/409/422     500/503/timeout/red     respuesta 2xx inválida
                    succeeded          rejected              uncertain                uncertain
                 comprobante +      mensaje; corrección   reintento manual con la misma clave y el mismo
                 recarga saldos     = nueva operación     cuerpo; edición bloqueada; "dejar de seguir" explícito
```

- `PaymentFlowService` y `RefundFlowService` son servicios raíz. Cada uno es dueño de una `FinancialOperation`, así que navegar o destruir un componente nunca cancela un POST.
- `FinancialOperation` ignora un segundo envío mientras hay uno en curso o incierto. Junto con el botón deshabilitado, esto evita el doble clic.
- `idempotencyInterceptor` añade la clave que viaja en el `HttpContext` de la petición. No genera claves y solo actúa sobre `POST /payments` y `POST /payments/{id}/refunds`.
- No hay `retry()` automático: el único reintento es manual y repite exactamente la operación original.
- Después de un 201, `AccountStore` vuelve a leer los saldos. Si esa lectura falla, el comprobante se mantiene y se ofrece reintentar la lectura.
- Un replay idempotente devuelve el `data` original con un `header.uuid` nuevo. El detalle del pago siempre se vuelve a consultar.
- `pendingOperationGuard` y el aviso `beforeunload` advierten antes de salir con una operación pendiente.

**Limitación aprobada:** las operaciones pendientes viven solo en memoria. Si se recarga o se cierra la pestaña, se pierden la clave y la solicitud de una operación incierta. En ese caso hay que revisar el historial y los movimientos antes de iniciar una operación equivalente. Una coincidencia por importe o fecha no demuestra el resultado de forma inequívoca.

## Errores

- `errorInterceptor` aplica el timeout de cliente y convierte cualquier fallo en un `ApiError`. Ese objeto contiene:
  - la categoría (`validation`, `not-found`, `conflict`, `business-rule`, `server`, `unavailable`, `network`, `timeout`, `invalid-response`);
  - el estado HTTP;
  - el mensaje y el detalle públicos del envelope;
  - el `header.uuid`, solo si el backend respondió.
- `ApiClient` exige el envelope en las respuestas 2xx. HTML, JSON sin envelope o un `data` nulo cuentan como respuesta no válida.
- `error-message.mapper.ts` traduce los mensajes conocidos del backend al español y usa un mensaje por categoría para el resto. Nunca se muestran stack traces, HTML ni detalles internos.
- Cada pantalla decide cómo notificar (mensaje en línea, estado de error con reintento o Toast mediante `NotificationService`), así el interceptor no duplica notificaciones.

## Comprobantes

`TransactionReceiptComponent` se reutiliza para pagos y devoluciones. Se muestra solo tras un 201 válido y contiene el identificador, el cliente, el importe, la moneda, la cuenta enmascarada, la fecha, la referencia `header.uuid` y, cuando aplica, el comercio y el estado.

En las devoluciones, la moneda, el comercio y la cuenta provienen del detalle confirmado del pago y del contexto, porque la respuesta de devolución no los incluye.

## Paginación

`toPageRequest` traduce los eventos de PrimeNG (`first` y `rows`) a `page` y `size` en base cero. El historial y los movimientos usan `p-table` en modo lazy, con `lazyLoadOnInit=false`: la primera carga la dispara el contexto.

- Cambiar el filtro o el tamaño reinicia la página.
- Si una página deja de existir tras una actualización, se pide la última página válida.
- El orden (fecha DESC, ID DESC) es el del backend. No hay ordenación ni filtros locales.

## Diseño, SCSS y accesibilidad

- Tokens de diseño: azul marino `#0F2744`, azul `#2563EB`, gris `#F1F5F9`, blanco, verde `#16A34A`, rojo `#DC2626` y ámbar `#D97706`. Se definen en `styles/abstracts/_variables.scss`, se exponen como CSS Custom Properties en `base/_global.scss` y se aplican a PrimeNG mediante el preset `BankingPreset`.
- Para el texto pequeño se usan variantes oscuras (verde `#15803D`, rojo `#B91C1C` y ámbar `#B45309`), que alcanzan contraste AA sin cambiar la identidad visual.
- Breakpoints centralizados (576, 768, 1024 y 1440 px) con los mixins `respond-to` y `respond-below`. El sidebar queda fijo en escritorio y es un panel colapsable en móvil.
- Clases propias con BEM y estilos de cada componente en su propio `.scss`. No se usa `::ng-deep`.
- Accesibilidad:
  - enlace "Saltar al contenido";
  - landmarks `header`, `nav`, `aside` y `main`;
  - etiquetas asociadas (`ariaLabelledBy` en los selectores de PrimeNG);
  - `aria-label` y tooltip en los botones de solo icono;
  - errores con `role="alert"`;
  - estados con texto e icono, no solo con color;
  - foco visible;
  - respeto de `prefers-reduced-motion`.
- Para las lecturas se usa Skeleton; para las operaciones financieras, Progress Spinner.

## Pruebas

- **Unitarias y de componentes** (Vitest, TestBed y HttpTestingController con los interceptores reales) en `src/**/*.spec.ts`. Cubren:
  - utilidades de dinero y codec JSON;
  - paginación y validadores;
  - contexto de cliente;
  - `AccountStore` (incluidas respuestas tardías);
  - idempotencia y ciclo de vida de las operaciones;
  - interceptores;
  - los nueve endpoints, con su método, ruta, query, cuerpo exacto y cabecera;
  - el flujo de pago en tres etapas, el diálogo de devolución, el historial, los movimientos, el dashboard, el comprobante, el selector de cliente y las rutas.
- **End-to-End** (Playwright, en `e2e/`) contra el stack real en un entorno Docker aislado. Ver `banking-payments-web/README.md`.

## Dashboard financiero

El dashboard presenta información financiera obtenida
del backend y conserva la separación entre presentación,
estado de la aplicación y acceso a datos.

### Evolución del saldo

- Gráfico SVG sin dependencias adicionales de visualización.
- Reconstrucción del saldo a partir de los últimos
  20 movimientos de la cuenta seleccionada.
- Cálculos monetarios mediante Decimal.js.
- Conversión a valores numéricos únicamente para representar
  las coordenadas geométricas del gráfico.
- Visualización de pagos, devoluciones y saldo inicial
  del intervalo representado.
- Estado vacío cuando no existen movimientos.
- Interacción mediante teclado y puntero.

DashboardMovementsStore administra la consulta de movimientos
según el cliente y la cuenta seleccionados.

La utilización de RxJS switchMap permite cancelar consultas
anteriores cuando cambia el contexto de visualización.

## Centro de notificaciones

NotificationService centraliza las notificaciones
de operaciones financieras.

La implementación utiliza Angular Signals para administrar
el estado reactivo de las notificaciones.

- Notificaciones de éxito, advertencia y error.
- Indicador de notificaciones pendientes de lectura.
- Marcado individual y colectivo como leídas.
- Separación de notificaciones por contexto de cliente.
- Capacidad limitada de almacenamiento en memoria.
- Integración con los mensajes Toast.

Las notificaciones no constituyen un registro de auditoría
financiera y no se almacenan en PostgreSQL.

Al recargar la aplicación se pierde el historial local
de notificaciones.

El historial de pagos y movimientos del backend constituye
la fuente de verdad de las operaciones financieras.
