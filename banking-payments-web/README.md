# Banking Payments Web

Aplicación web Angular de Banking Payments. Consume los nueve endpoints de `banking-payments-api`, que es la fuente de verdad financiera.

> La selección de un cliente ficticio no es un inicio de sesión ni un control de acceso. Es una demostración técnica, **no apta para producción**.

## Stack

| Tecnología                                  | Versión                                      |
| ------------------------------------------- | -------------------------------------------- |
| Angular (framework)                         | 21.2.26                                      |
| Angular CLI / `@angular/build`              | 21.2.31                                      |
| Angular CDK                                 | 21.2.14                                      |
| PrimeNG (MIT)                               | 21.1.10                                      |
| `@primeuix/themes`                          | 2.0.3                                        |
| PrimeIcons (MIT)                            | 7.0.0                                        |
| TypeScript (modo estricto)                  | 5.9.3                                        |
| RxJS                                        | 7.8.2                                        |
| Decimal.js                                  | 10.6.0                                       |
| lossless-json                               | 4.3.4                                        |
| Vitest / `@vitest/coverage-v8` / jsdom      | 4.1.12 / 4.1.12 / 31.0.1                     |
| Playwright                                  | 1.65.1                                       |
| ESLint / angular-eslint / typescript-eslint | 10.15.0 / 21.4.0 / 8.73.0                    |
| Prettier                                    | 3.10.1                                       |
| Node.js (imagen de construcción)            | 24.22.3 LTS (`node:24.22.3-alpine`)          |
| Nginx (imagen de ejecución)                 | 1.30.8, rama estable (`nginx:1.30.8-alpine`) |

Las versiones se fijan de forma exacta en `package.json` y se instalan con `npm ci` a partir de `package-lock.json`. La justificación y las fuentes están en [docs/frontend-technical-decisions.md](../docs/frontend-technical-decisions.md).

## Scripts

| Script                  | Comando                            | Propósito                                                                                        |
| ----------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------ |
| `npm start`             | `ng serve`                         | Servidor de desarrollo en http://localhost:4200, con proxy `/api/v1` hacia http://localhost:8080 |
| `npm run build`         | `ng build`                         | Compilación de producción en `dist/banking-payments-web/browser`                                 |
| `npm test`              | `ng test --watch=false`            | Pruebas unitarias y de componentes (Vitest + TestBed + jsdom)                                    |
| `npm run test:coverage` | `ng test --watch=false --coverage` | Igual, con informe de cobertura en `coverage/` (sin umbral obligatorio)                          |
| `npm run lint`          | `ng lint`                          | ESLint con reglas de Angular, plantillas y accesibilidad                                         |
| `npm run format:check`  | `prettier --check .`               | Comprobación de formato                                                                          |
| `npm run format`        | `prettier --write .`               | Aplicar formato                                                                                  |
| `npm run e2e`           | `playwright test`                  | Pruebas End-to-End (requieren el stack completo; ver más abajo)                                  |

## Desarrollo local

### Requisitos previos

- Node.js 24 (versión 24.15.0 o posterior dentro de la rama 24).
- npm.
- Backend Spring Boot disponible.
- VS Code o IntelliJ IDEA (opcional).

No es necesario instalar Angular CLI globalmente.

Validar las herramientas instaladas:

```bash
node --version
npm --version
```

### Preparar el backend

El backend puede ejecutarse de forma nativa, mediante
IntelliJ IDEA o Docker.

Consultar las instrucciones en la
[documentación del backend](../banking-payments-api/README.md).

Si se utiliza Docker, configurar previamente `.env`
y ejecutar desde la raíz del repositorio:

```bash
docker compose up -d --build --wait postgres banking-payments-api
```

### Ejecutar el frontend

Abrir el directorio `banking-payments-web` en el IDE
o acceder mediante una terminal:

```bash
cd banking-payments-web
```

Instalar las dependencias:

```bash
npm ci --no-audit --no-fund
```

Iniciar el servidor de desarrollo:

```bash
npm start -- --host 127.0.0.1
```

Abrir en el navegador:

http://127.0.0.1:4200

### Configuración del proxy

El archivo `proxy.conf.cjs` reenvía las solicitudes
`/api/v1` hacia el backend local.

El puerto predeterminado del backend es 8080.
Puede modificarse mediante la variable de entorno
`SERVER_PORT`.

Ejemplo de ejecución con puertos personalizados:

```bash
SERVER_PORT=18080 npm start -- --host 127.0.0.1 --port 14200
```

En este ejemplo:

| Servicio | Dirección              |
| -------- | ---------------------- |
| Frontend | http://127.0.0.1:14200 |
| Backend  | http://127.0.0.1:18080 |

El backend debe estar configurado con el puerto
correspondiente y permitir el origen del frontend.

Los servicios Angular utilizan rutas relativas (`/api/v1`).
Las direcciones de infraestructura y las credenciales
de PostgreSQL no se incorporan al bundle.

### Detener el servidor de desarrollo

Presionar `Ctrl + C` en la terminal donde se ejecuta Angular.

Si se utiliza la ejecución automatizada Full Stack,
consultar el [README principal](../README.md).

## Ejecución en Docker

El `Dockerfile` es multietapa:

1. `node:24.22.3-alpine` ejecuta `npm ci` y `npm run build`.
2. `nginx:1.30.8-alpine` sirve solo los archivos estáticos generados.

`nginx.conf` se procesa como plantilla y solo sustituye `${API_UPSTREAM}`:

- Resuelve las rutas de la SPA con un fallback a `index.html`, así que recargar `/payments/7` o `/movements` funciona.
- Reenvía `/api/v1/` al backend sin alterarlo: conserva método, ruta, query, cuerpo, `Content-Type`, `X-Idempotency-Key`, códigos de estado y envelope.
- No sustituye los errores de la API por `index.html` (`proxy_intercept_errors off`) y no reintenta peticiones (`proxy_next_upstream off`).
- Expone `/health` para el health check del contenedor.

El servicio se integra en el `docker-compose.yml` raíz (ver el [README principal](../README.md)).

## Pruebas automatizadas

### Pruebas unitarias y de componentes

Las pruebas utilizan Vitest, Angular TestBed y jsdom.

Desde el directorio `banking-payments-web`:

```bash
npm test
```

Para generar el reporte de cobertura:

```bash
npm run test:coverage
```

### Validaciones de calidad

```bash
npm run format:check
npm run lint
npm run build
```

### Pruebas End-to-End

Playwright ejecuta pruebas contra el stack real:

- Angular servido mediante Nginx.
- Backend Spring Boot.
- PostgreSQL.

La verificación utiliza un proyecto Docker aislado,
con nombre único, red independiente y volumen exclusivo.

Desde la raíz del repositorio:

```bash
bash scripts/verify-frontend.sh
```

Requisitos:

- Node.js 24 compatible.
- npm.
- Bash.
- Docker activo.
- Docker Compose con soporte para `--wait`.

El script realiza las siguientes operaciones:

1. Instalación reproducible mediante npm ci.
2. Validación de formato mediante Prettier.
3. Análisis estático mediante ESLint.
4. Pruebas unitarias y de componentes con cobertura.
5. Compilación de producción.
6. Construcción Docker sin caché.
7. Inicialización y comprobación de servicios.
8. Instalación del navegador Chromium para Playwright.
9. Ejecución de pruebas End-to-End.
10. Limpieza del entorno Docker aislado.

Los siguientes puertos deben estar disponibles:

| Servicio   | Puerto |
| ---------- | -----: |
| PostgreSQL |  25432 |
| Backend    |  28080 |
| Frontend   |  24200 |

La verificación no modifica el volumen de PostgreSQL
del entorno principal.

### Verificación sin Docker

Desde la raíz:

```bash
bash scripts/verify-frontend.sh --skip-e2e
```

Esta modalidad ejecuta las validaciones estáticas,
pruebas unitarias, cobertura y compilación,
sin ejecutar las pruebas End-to-End.

### Ejecución E2E independiente

Si existe un entorno de pruebas previamente configurado,
ejecutar desde `banking-payments-web`:

```bash
npx playwright install chromium
E2E_BASE_URL=http://127.0.0.1:24200 npm run e2e
```

Las pruebas E2E modifican saldos y generan operaciones
financieras. Deben ejecutarse exclusivamente contra
una base de datos de demostración desechable.

### Resultados de validación

| Indicador                          | Resultado |
| ---------------------------------- | --------: |
| Archivos de pruebas unitarias      |        31 |
| Pruebas unitarias y de componentes |       162 |
| Pruebas End-to-End                 |        26 |
| Total de pruebas aprobadas         |       188 |
| Pruebas fallidas                   |         0 |
| Prettier                           |  Aprobado |
| ESLint                             |  Aprobado |
| Compilación de producción          |  Aprobada |
| Construcción Docker sin caché      |  Aprobada |

### Cobertura Vitest

| Indicador  | Cobertura |
| ---------- | --------: |
| Sentencias |    87.70% |
| Ramas      |    84.28% |
| Funciones  |    81.43% |
| Líneas     |    89.82% |

No se establece un umbral obligatorio de cobertura.

### Escenarios End-to-End

| Categoría                      | Pruebas aprobadas |
| ------------------------------ | ----------------: |
| Cuentas y comercios            |                 3 |
| Contexto del cliente           |                 2 |
| Navegación, proxy y responsive |                11 |
| Pagos                          |                 6 |
| Devoluciones                   |                 1 |
| Resiliencia y recuperación     |                 3 |
| Total                          |                26 |

Las pruebas verifican, entre otros escenarios,
la prevención de pagos duplicados, la reutilización
de claves de idempotencia ante respuestas perdidas,
la recuperación de errores de lectura y la conservación
de comprobantes de operaciones confirmadas.

### Reportes y evidencias

Los resultados se generan localmente en:

| Directorio                     | Contenido                   |
| ------------------------------ | --------------------------- |
| coverage/                      | Cobertura Vitest            |
| playwright-report/             | Reporte HTML de Playwright  |
| test-results/                  | Resultados y evidencias E2E |
| ../verification-logs/frontend/ | Logs de verificación        |

Para consultar el reporte HTML de Playwright:

```bash
npx playwright show-report
```

Los reportes generados están excluidos del control
de versiones.

La verificación integral fue ejecutada satisfactoriamente
en Windows mediante Git Bash. La compatibilidad con Linux
y macOS no fue comprobada experimentalmente.

## Estructura

```text
src/
├── app/
│   ├── core/        config, guards, interceptors, models y servicios transversales (API, contexto, idempotencia)
│   ├── shared/      componentes (comprobante, estados), pipes y utilidades (dinero, JSON sin pérdida, paginación)
│   ├── layout/      main-layout, header y sidebar
│   └── features/    customers, dashboard, accounts, payments, refunds, movements, not-found
├── styles/          abstracts, base, components, layout y utilities (SCSS modular)
├── testing/         utilidades compartidas por las pruebas (excluidas del build)
└── styles.scss
e2e/                 pruebas Playwright
```

La arquitectura se describe en [docs/frontend-architecture.md](../docs/frontend-architecture.md).
