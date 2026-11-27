# Decisiones técnicas del frontend

## 1. Versiones verificadas (26/11/2026)

| Componente | Versión | Fuente y motivo |
|---|---|---|
| Angular | 21.2.26 (CLI y build 21.2.31) | Última versión de la línea 21. Angular 22.3.0 es la última estable, pero PrimeNG 22 dejó de ser MIT (ver punto 2). La línea 21 tiene soporte LTS hasta junio de 2027 y cumple el mínimo "Angular 21". Fuentes: angular.dev/reference/releases y el `package.json` publicado de `@angular/core@21` y `@angular/cli@21`. |
| PrimeNG | 21.1.10 | Última versión MIT. Sus `peerDependencies` exigen `@angular/* ^21` y `@angular/cdk ^21`. |
| `@primeuix/themes` | 2.0.3 | Comparte `@primeuix/styled ^0.7.4` con PrimeNG 21.1.10. |
| PrimeIcons | 7.0.0 | Licencia MIT. La 8.x declara otra licencia y se descarta. |
| TypeScript | 5.9.3 | Angular 21 admite `>=5.9.0 <6.0.0` (angular.dev/reference/versions). |
| RxJS | 7.8.2 | Rango `^6.5.3 \|\| ^7.4.0` de Angular 21. |
| Node.js | 24.22.3 LTS | Angular 21 admite `^20.19 \|\| ^22.12 \|\| ^24.0`. Node 26 es el LTS activo, pero queda fuera de ese rango. Node 24 está en mantenimiento hasta abril de 2028 y es compatible con jsdom 31, que pide `^24.15`. |
| Vitest y `@vitest/coverage-v8` | 4.1.12 | `@angular/build@21` declara `vitest ^4.0.8`. |
| jsdom | 31.0.1 | Entorno DOM de las pruebas unitarias. |
| Playwright | 1.65.1 | Última versión. Se usa la imagen `mcr.microsoft.com/playwright:v1.65.1-noble`, de la misma versión. |
| ESLint, `@eslint/js` | 10.15.0, 10.0.1 | angular-eslint 21.4.0 admite `eslint ^8.57 \|\| ^9 \|\| ^10`. |
| typescript-eslint | 8.73.0 | Admite TypeScript `>=4.8.4 <6.1.0`. |
| Prettier | 3.10.1 | Última de la rama 3. |
| Decimal.js | 10.6.0 | MIT; última estable. |
| lossless-json | 4.3.4 | MIT; última estable. Ver punto 4. |
| Imagen Node | `node:24.22.3-alpine` | Etiqueta oficial vigente. |
| Imagen Nginx | `nginx:1.30.8-alpine` | 1.30.8 es la rama estable vigente en Docker Hub. |

Todas las versiones directas se fijan sin rangos. `package-lock.json` se genera con la imagen oficial de Node y se versiona. No se usan versiones Alpha, Beta, RC ni next.

## 2. PrimeNG 21 (MIT) en lugar de PrimeNG 22

Desde la versión 22, PrimeNG se distribuye con la licencia PrimeUI:

- requiere una clave por desarrollador;
- la licencia Community es gratuita solo para organizaciones elegibles;
- la licencia Commercial cuesta desde 599 USD por desarrollador;
- el repositorio de código abierto quedó archivado.

PrimeNG 21 y las versiones anteriores siguen siendo MIT. Como el repositorio será público y cualquier evaluador debe poder construirlo sin licencias, se eligió **Angular 21 + PrimeNG 21.1.10**. La decisión fue validada con el usuario.

- **Beneficios:** sin licencias de terceros para clonar, construir ni evaluar. Ambas líneas tienen soporte de seguridad hasta 2027.
- **Limitaciones:** PrimeNG 21 solo recibe parches de seguridad. Habrá que reevaluar la librería de UI antes de migrar a Angular 22 o 23.

## 3. Arquitectura por features con Signals

Standalone Components con OnPush y sin Zone.js. Cada feature carga de forma diferida sus rutas, páginas, componentes y servicios.

- El estado de las features usa signals privados expuestos en solo lectura, y `computed()` para los valores derivados (saldo consolidado, estimaciones, estado del flujo).
- RxJS se usa para las peticiones, para `switchMap`, que cancela las lecturas obsoletas, y para el timeout.

| | |
|---|---|
| **Beneficio** | Pocas dependencias, cambio de detección predecible y estado explícito (`LoadState`: idle, loading, success, error). |
| **Trade-off** | Sin NgRx, la coordinación entre features (por ejemplo, la recarga de saldos tras un 201) se hace en servicios raíz. Para este alcance es suficiente y más simple. |

## 4. JSON sin pérdida y Decimal.js

`JSON.parse` convierte `99999999999999999.99` en un `number` binario que ya no es exacto, y los IDs `Long` mayores que 2^53 pierden dígitos. Por eso:

- se leen las respuestas como texto y se interpretan con `lossless-json`;
- el reviver es dirigido por el contrato: los campos monetarios pasan a `Decimal`, los contadores de paginación a `number` y el resto de números se conserva como cadena exacta;
- los cuerpos de los POST se serializan con `LosslessNumber`, así que se envían números JSON exactos y no cadenas.

| | |
|---|---|
| **Alternativa descartada** | Escribir un parser propio. La especificación lo prohíbe si existe una librería estable. |
| **Trade-off** | El reviver identifica los campos por nombre. Si el contrato añadiera un campo monetario nuevo, habría que incluirlo en `MONEY_FIELDS`. |

## 5. Ciclo de vida de las operaciones financieras

`FinancialOperation` modela los estados `idle → submitting → succeeded | rejected | uncertain`. Pertenece a servicios raíz, así que navegar no cancela un POST.

- Los errores 500, 503, el timeout, la pérdida de red y una respuesta 2xx no interpretable dejan la operación como incierta. Se conservan la clave, la ruta y el cuerpo, y se permite reintentar manualmente.
- Los errores 400, 404, 409 y 422 son rechazos definitivos: liberan la clave, y una solicitud corregida constituye una operación nueva.
- No existe reintento automático en Angular ni en Nginx (`proxy_next_upstream off`).

| | |
|---|---|
| **Decisión** | El usuario puede "dejar de seguir" una operación incierta, tras una confirmación que le pide revisar el historial. Así no queda bloqueado indefinidamente, y la aplicación nunca genera por su cuenta una clave nueva para resolver la incertidumbre. |
| **Limitación aprobada** | Las operaciones pendientes viven solo en memoria. Se advierte con `beforeunload` y con un guard de navegación. |

## 6. Bloqueo del cambio de cliente

Mientras haya una operación en curso o incierta, el selector de cliente queda deshabilitado y `CustomerContextService.select` responde `blocked`. Así una operación nunca se mezcla con el contexto de otro cliente.

## 7. Captura y validación de importes

Se usa un `input` de texto con `inputmode="decimal"`, en lugar de `p-inputNumber`, para que el valor nunca pase por un `number` impreciso. Solo se acepta el punto como separador decimal: así se evita la ambigüedad de "1,500".

- Un importe igual al saldo o al remanente es válido.
- Si el saldo no es conocido, el formulario no se puede confirmar.
- El backend vuelve a validar todo dentro de su transacción.

## 8. Accesibilidad de los componentes PrimeNG

`p-select` expone un elemento con `role="combobox"` que no es etiquetable con `<label for>`. Por eso se añadió `ariaLabelledBy`, que apunta a la etiqueta visible, y las pruebas E2E localizan los controles por su nombre accesible.

## 9. Contenerización

| Aspecto | Decisión |
|---|---|
| Dockerfile | Multietapa: Node solo para construir; la imagen final es Nginx con los estáticos. |
| Upstream | `API_UPSTREAM` se resuelve con el mecanismo de plantillas de la imagen oficial de Nginx, alineado con `SERVER_PORT` en Compose. |
| Puertos | Publicados solo en `127.0.0.1`: 4200 frontend, 8080 backend, 5432 PostgreSQL. |
| Nombres de contenedor | Derivan de `COMPOSE_PROJECT_NAME`, con `banking-payments` por defecto. El script de verificación genera un nombre de proyecto único, con contenedores, red y volumen independientes del entorno de demostración. |
| Arranque | El frontend espera a que el backend esté `healthy` (health check del Dockerfile del backend). |

## 10. Pruebas

- Las pruebas unitarias y de componentes usan los interceptores reales con `HttpTestingController`, y verifican el cuerpo HTTP efectivo y la cabecera de idempotencia.
- Las pruebas E2E se ejecutan contra el backend y PostgreSQL reales. La única simulación es la pérdida de la respuesta, que se hace con `route.fetch()` seguido de `route.abort()`: la petición llega al backend y se confirma, y el navegador no recibe la respuesta. Después se comprueba en el backend que existe una única operación.
- No se impone un umbral de cobertura; el informe se genera con `npm run test:coverage`.

## 11. Limitaciones

- No hay autenticación ni autorización. El selector de cliente no acredita identidad y la aplicación no es apta para producción.
- No hay filtros por fecha, comercio o estado, ni ordenación arbitraria, porque el contrato no los soporta.
- No hay modo oscuro, internacionalización, PWA ni exportación.

## 12. Visualización financiera

| Decisión | Justificación |
|---|---|
| Gráfico SVG | Evita incorporar dependencias adicionales de visualización. |
| Decimal.js | Conserva la precisión monetaria durante la reconstrucción de saldos. |
| Angular Signals | Actualización reactiva de la representación visual. |
| RxJS switchMap | Cancela consultas obsoletas al cambiar de cuenta. |
| Ventana de 20 movimientos | Limita la información necesaria para representar la evolución reciente del saldo. |

El gráfico representa un intervalo reciente de movimientos,
no la evolución histórica completa de la cuenta.

## 13. Gestión de notificaciones

| Decisión | Justificación |
|---|---|
| Almacenamiento en memoria | Evita infraestructura adicional. |
| Angular Signals | Centraliza el estado reactivo. |
| Contexto de cliente | Separa las notificaciones específicas de cada cliente. |
| Historial limitado | Controla el consumo de memoria durante la sesión. |

Las notificaciones no sustituyen los registros financieros
persistidos en PostgreSQL y se pierden al recargar la aplicación.

## 14. Proxy de desarrollo configurable

El archivo `proxy.conf.cjs` permite configurar el puerto
del backend mediante la variable `SERVER_PORT`.

El puerto predeterminado es 8080.

En Docker, Nginx utiliza `API_UPSTREAM` para determinar
la dirección del backend.

## 15. Automatización de la verificación

El script `scripts/verify-frontend.sh` centraliza las
validaciones estáticas, pruebas unitarias, cobertura,
compilación de producción y pruebas End-to-End.

Utiliza Node.js local y Docker Compose para construir
un entorno de integración aislado.

| Servicio | Puerto |
|---|---:|
| PostgreSQL | 25432 |
| Backend | 28080 |
| Frontend | 24200 |

El script interrumpe la ejecución ante errores y utiliza
un mecanismo de limpieza mediante `trap`.

La ejecución integral y la limpieza del entorno fueron
validadas satisfactoriamente en Windows mediante Git Bash.

La limpieza ante fallos deliberados y la portabilidad
a Linux y macOS no fueron verificadas experimentalmente.
