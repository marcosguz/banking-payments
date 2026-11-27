# Banking Payments

Prueba técnica de desarrollo Full Stack — SLAB.

Aplicación bancaria para la gestión de cuentas, saldos, pagos,
devoluciones y movimientos financieros.

![Java](https://img.shields.io/badge/Java-21-ED8B00)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-4.2.0-6DB33F)
![Angular](https://img.shields.io/badge/Angular-21-DD0031)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17.12-336791)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED)
![Tests](https://img.shields.io/badge/Tests-318_passed-2EA44F)

## Contenido

- [Requisitos previos](#1-requisitos-previos)
- [Configuración inicial](#2-configuración-inicial)
- [Ejecución mediante Docker](#3-ejecución-mediante-docker)
- [Ejecución sin Docker](#4-ejecución-sin-docker)
- [Ejecución independiente mediante IDE](#5-ejecución-independiente-mediante-ide)
- [Ejecución híbrida](#6-ejecución-híbrida)
- [Validaciones iniciales](#7-validaciones-iniciales)
- [Pruebas automatizadas](#8-pruebas-automatizadas)
- [Diagnóstico](#9-diagnóstico)
- [Documentación técnica](#10-documentación-técnica)
- [Alcance y limitaciones](#11-alcance-y-limitaciones)

## 1. Requisitos previos

Seleccionar una modalidad de ejecución según las herramientas
disponibles en el equipo.

| Requisito | Docker | Local | Híbrida |
|---|:---:|:---:|:---:|
| Git | Sí | Sí | Sí |
| Docker Compose V2 con soporte --wait | Sí | No | Sí |
| Java JDK 21 | No | Sí | Sí |
| Maven 3.9.x | No | Sí | Sí |
| Node.js 24 (desde 24.15.0) | No | Sí | Sí |
| npm | No | Sí | Sí |
| Bash | Sí | Sí | Sí |
| curl | No | Sí | Sí |
| PostgreSQL 17 instalado localmente | No | Sí | No |

Se requiere acceso a los repositorios de dependencias e imágenes
durante la primera construcción.

En Windows, los comandos Bash pueden ejecutarse mediante Git Bash.

> La modalidad recomendada para evaluar la aplicación es
> Docker Compose, ya que no requiere instalar los entornos
> de desarrollo de Java y Angular.


## 2. Configuración inicial

### 2.1. Clonar el repositorio

Desde una terminal, ejecutar:

```bash
git clone https://github.com/marcosguz/banking-payments.git
cd banking-payments
```

Todos los comandos posteriores deben ejecutarse desde la
raíz del repositorio, salvo que se indique lo contrario.


### 2.2. Configurar las variables de entorno

Desde la raíz del repositorio, ejecutar:

```bash
test -f .env || cp .env.example .env
```

Este comando crea el archivo `.env` a partir de `.env.example`
si todavía no existe.

Verificar su contenido:

```bash
cat .env
```

El contenido predeterminado de una instalación nueva es:

```dotenv
# Copy to .env and adjust. Fictitious development values only; never commit real credentials.
DB_HOST=localhost
DB_PORT=5432
DB_NAME=banking_payments
DB_USERNAME=banking_app
DB_PASSWORD=change_me
SERVER_PORT=8080
CORS_ALLOWED_ORIGINS=http://localhost:4200
LOG_LEVEL=INFO
WEB_PORT=4200
```

Si los puertos predeterminados están disponibles y no existe
otra instancia Docker del proyecto, no es necesario modificar
el archivo `.env`.

Continuar directamente con la modalidad de ejecución seleccionada.

Si los puertos están ocupados o se necesita ejecutar una instancia
Docker independiente, seguir las instrucciones de la sección 2.4.


### 2.3. Variables de entorno

| Variable | Valor predeterminado | Descripción |
|---|---|---|
| DB_HOST | localhost | Host PostgreSQL para ejecución local |
| DB_PORT | 5432 | Puerto PostgreSQL |
| DB_NAME | banking_payments | Base de datos |
| DB_USERNAME | banking_app | Usuario PostgreSQL |
| DB_PASSWORD | change_me | Contraseña de demostración |
| SERVER_PORT | 8080 | Puerto backend |
| WEB_PORT | 4200 | Puerto frontend |
| CORS_ALLOWED_ORIGINS | http://localhost:4200 | Orígenes permitidos |
| LOG_LEVEL | INFO | Nivel de logging |
| COMPOSE_PROJECT_NAME | banking-payments | Identificador del entorno Docker |

Los valores proporcionados son exclusivamente de demostración.

El archivo `.env` está excluido del control de versiones.


### 2.4. Configuración alternativa de puertos (opcional)

Esta configuración únicamente es necesaria cuando los puertos
predeterminados están ocupados o se desea ejecutar una instancia
Docker independiente.

1. Abrir el archivo `.env` ubicado en la raíz del repositorio
   utilizando un editor de texto.

   En Windows, desde Git Bash:

   ```bash
   notepad.exe .env
   ```

2. Reemplazar **todo el contenido del archivo `.env`**
   por la siguiente configuración de demostración:

   ```dotenv
   # Fictitious development values only.
   DB_HOST=localhost
   DB_PORT=35432
   DB_NAME=banking_payments
   DB_USERNAME=banking_app
   DB_PASSWORD=change_me
   SERVER_PORT=38080
   CORS_ALLOWED_ORIGINS=http://localhost:34200
   LOG_LEVEL=INFO
   WEB_PORT=34200
   COMPOSE_PROJECT_NAME=banking-payments-validation
   ```

3. Guardar y cerrar el archivo.

4. Verificar la configuración:

   ```bash
   cat .env
   ```

No eliminar ninguna variable del ejemplo ni dejar sus valores
vacíos. Si se utilizan otros puertos, ajustar también
`CORS_ALLOWED_ORIGINS` según corresponda.

El valor de `COMPOSE_PROJECT_NAME` debe ser único para cada
instancia Docker que se desee mantener aislada.

Los puertos alternativos también deben estar disponibles
antes de iniciar la aplicación.

Con esta configuración, las direcciones de acceso son:

| Servicio | Dirección |
|---|---|
| Aplicación web | http://localhost:34200 |
| REST API | http://localhost:38080/api/v1 |
| Swagger UI | http://localhost:38080/swagger-ui/index.html |
| OpenAPI | http://localhost:38080/v3/api-docs |
| Actuator Health | http://localhost:38080/actuator/health |
| PostgreSQL | localhost:35432 |

Continuar con la sección 3 para ejecutar la aplicación mediante Docker.

Las siguientes secciones utilizan los puertos predeterminados.
Si se utiliza una configuración alternativa, acceder a los
servicios mediante los puertos definidos en `.env`.


## 3. Ejecución mediante Docker

### 3.1. Validar prerrequisitos

Antes de iniciar la aplicación, comprobar que Docker y
Docker Compose estén instalados:

```bash
docker --version
docker compose version
```

Verificar que el motor Docker esté disponible:

```bash
docker info
```

Comprobar que Docker Compose admite las opciones
necesarias para el arranque:

```bash
docker compose up --help | grep -E -- '--wait|--wait-timeout'
```

Desde la raíz del repositorio, validar la configuración
de Docker Compose y las variables de entorno:

```bash
docker compose config --quiet
```

Todos los comandos deben finalizar correctamente antes
de continuar.

Si Docker no está disponible, iniciar Docker Desktop
o el servicio Docker Engine, según el sistema operativo.

### 3.2. Iniciar la aplicación

Desde la raíz del repositorio, ejecutar:

```bash
docker compose up -d --build --wait
```

El comando construye e inicia:

- PostgreSQL.
- Backend Spring Boot.
- Frontend Angular servido mediante Nginx.

Verificar el estado de los servicios:

```bash
docker compose ps
```

Los tres contenedores deben alcanzar el estado `healthy`.


Abrir la aplicación en el navegador:

| Configuración | Dirección |
|---|---|
| Predeterminada (sección 2.2) | http://localhost:4200 |
| Alternativa (sección 2.4) | http://localhost:34200 |

Si se ha configurado otro puerto, utilizar el valor de
`WEB_PORT` definido en el archivo `.env`.


### Detener la aplicación

```bash
docker compose down
```

Los datos de PostgreSQL se conservan en un volumen persistente.

## 4. Ejecución sin Docker

### Validar prerrequisitos

Desde la raíz del repositorio:

```bash
bash scripts/verify-requirements.sh
```

### Preparar PostgreSQL

Con un usuario administrador de PostgreSQL, ejecutar las
siguientes instrucciones si el usuario y la base de datos
todavía no existen:

```sql
CREATE ROLE banking_app
    WITH LOGIN PASSWORD 'change_me';

CREATE DATABASE banking_payments
    OWNER banking_app;
```

Configurar `.env` con las credenciales y el puerto
de la instancia PostgreSQL.

Flyway crea automáticamente el esquema y los datos
iniciales de demostración.

### Iniciar la aplicación

```bash
bash scripts/start-local.sh
```

El script valida los prerrequisitos y la disponibilidad
de los servicios, construye las aplicaciones e inicia
el backend y frontend bajo un supervisor de procesos.

Mantener abierta la terminal de supervisión.

Abrir:

**http://127.0.0.1:4200**

Si se utiliza esta dirección, configurar en `.env`:

```dotenv
CORS_ALLOWED_ORIGINS=http://127.0.0.1:4200
```

### Detener la aplicación

Desde una segunda terminal, en la raíz del repositorio:

```bash
bash scripts/stop-local.sh
```

El comando detiene las aplicaciones sin detener PostgreSQL.

Los registros de ejecución permanecen disponibles en `.runtime/`.

## 5. Ejecución independiente mediante IDE

El backend y frontend pueden ejecutarse y desarrollarse
de forma independiente.

| Módulo | IDE recomendado | Instrucciones |
|---|---|---|
| Backend | IntelliJ IDEA | [Ejecución del backend](banking-payments-api/README.md#4-ejecución-local) |
| Frontend | VS Code / IntelliJ IDEA | [Desarrollo local del frontend](banking-payments-web/README.md#desarrollo-local) |

Esta modalidad requiere una instancia PostgreSQL disponible,
ya sea instalada localmente o ejecutada mediante Docker.

## 6. Ejecución híbrida

Permite utilizar PostgreSQL en Docker y ejecutar las
aplicaciones directamente en el equipo anfitrión.

Con `.env` configurado, ejecutar:

```bash
docker compose up -d --wait postgres
```

Después:

```bash
bash scripts/start-local.sh
```

Abrir:

**http://127.0.0.1:4200**

Para detener las aplicaciones:

```bash
bash scripts/stop-local.sh
```

Para detener PostgreSQL:

```bash
docker compose stop postgres
```

El script también admite archivos de configuración
alternativos:

```bash
bash scripts/start-local.sh .env.custom
```

Los archivos utilizados por los scripts locales deben
contener asignaciones válidas para Bash, utilizar finales
de línea LF y proceder de una fuente de confianza.

No ejecutar simultáneamente diferentes modalidades
sobre los mismos puertos ni varias instancias de los
scripts sobre la misma copia del repositorio.

## 7. Validaciones iniciales

### Servicios disponibles

Direcciones correspondientes a los puertos predeterminados.

| Servicio | Dirección |
|---|---|
| Aplicación web | http://localhost:4200 |
| REST API | http://localhost:8080/api/v1 |
| Swagger UI | http://localhost:8080/swagger-ui/index.html |
| OpenAPI | http://localhost:8080/v3/api-docs |
| Actuator Health | http://localhost:8080/actuator/health |
| PostgreSQL | localhost:5432 |

En ejecución local automatizada, utilizar `127.0.0.1`
como dirección del frontend.

### Disponibilidad del backend

Consultar:

http://localhost:8080/actuator/health

El estado esperado es `UP`.

### Datos iniciales

Una base de datos nueva contiene:

| Entidad | Cantidad |
|---|---:|
| Clientes ficticios | 3 |
| Cuentas bancarias | 6 |
| Comercios | 5 |
| Pagos | 0 |
| Devoluciones | 0 |
| Movimientos financieros | 0 |

### Verificación funcional

Desde la interfaz web:

1. Seleccionar un cliente y consultar sus cuentas.
2. Verificar el saldo consolidado.
3. Realizar un pago a un comercio.
4. Consultar el comprobante y el historial de pagos.
5. Realizar una devolución parcial o total.
6. Verificar el saldo y los movimientos financieros.
7. Cambiar de cliente y comprobar su contexto independiente.

## 8. Pruebas automatizadas

### Resultados de validación

| Categoría | Aprobadas | Fallidas |
|---|---:|---:|
| Backend - Unitarias | 39 | 0 |
| Backend - Integración | 91 | 0 |
| Frontend - Unitarias y componentes | 162 | 0 |
| End-to-End | 26 | 0 |
| **Total** | **318** | **0** |

### Ejecutar pruebas del backend

Requiere Java 21, Maven y Docker activo para Testcontainers.

```bash
cd banking-payments-api
mvn clean verify
```

Consultar la estrategia y cobertura en la
[documentación de pruebas del backend](banking-payments-api/README.md#15-pruebas-automatizadas).

### Ejecutar pruebas del frontend

Desde la raíz del repositorio:

```bash
bash scripts/verify-frontend.sh
```

Requiere Node.js, npm, Bash y Docker.

Incluye instalación de dependencias, Prettier, ESLint,
pruebas unitarias, cobertura, compilación de producción
y pruebas End-to-End en un entorno Docker aislado.

Los puertos 25432, 28080 y 24200 deben estar disponibles.

Para ejecutar la verificación sin Docker ni pruebas E2E:

```bash
bash scripts/verify-frontend.sh --skip-e2e
```

Consultar los detalles en la
[documentación de pruebas del frontend](banking-payments-web/README.md#pruebas-end-to-end).

## 9. Diagnóstico

### Logs de Docker

```bash
docker compose logs --tail=100
```

### Logs de ejecución local

```bash
tail -n 100 .runtime/backend.log
tail -n 100 .runtime/frontend.log
```

### Problemas frecuentes

| Problema | Acción |
|---|---|
| Puerto ocupado | Liberar el puerto o modificar .env |
| PostgreSQL no disponible | Verificar servicio, puerto y credenciales |
| Java incompatible | Configurar JAVA_HOME con JDK 21 |
| Maven incompatible | Utilizar Maven 3.9.x |
| Node.js incompatible | Utilizar Node.js 24.15.0 o posterior de la rama 24 |
| Backend no saludable | Consultar los logs del backend |
| Frontend sin conexión | Verificar puerto del backend y configuración del proxy |

### Restablecer el entorno Docker

Para eliminar los contenedores y datos de demostración:

```bash
docker compose down -v
```

> **Advertencia:** este comando elimina permanentemente
> el volumen de PostgreSQL del proyecto seleccionado.
> Utilizar únicamente cuando se desee reiniciar los datos.

## 10. Documentación técnica

| Componente | Documentación |
|---|---|
| Backend | [Banking Payments API](banking-payments-api/README.md) |
| Frontend | [Banking Payments Web](banking-payments-web/README.md) |
| Arquitectura backend | [Architecture](docs/architecture.md) |
| Modelo de datos | [Database](docs/database.md) |
| Decisiones técnicas backend | [Technical Decisions](docs/technical-decisions.md) |
| Arquitectura frontend | [Frontend Architecture](docs/frontend-architecture.md) |
| Decisiones técnicas frontend | [Frontend Technical Decisions](docs/frontend-technical-decisions.md) |

## 11. Alcance y limitaciones

- Aplicación desarrollada exclusivamente como prueba técnica.
- Utiliza datos financieros y clientes ficticios.
- No implementa autenticación ni autorización.
- Opera exclusivamente en USD.
- No está destinada a entornos productivos.
- Los resultados de pruebas no constituyen una prueba de carga.

La ejecución mediante Docker Compose, la ejecución híbrida
y los scripts de arranque y detención fueron validados
experimentalmente en Windows.

La ejecución con PostgreSQL instalado nativamente está
contemplada por la configuración, pero no fue verificada
experimentalmente.

La compatibilidad de los scripts con Linux y macOS
tampoco fue verificada experimentalmente.
