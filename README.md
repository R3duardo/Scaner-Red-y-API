# Escáner de Red - Node.js + Express + MySQL

Aplicacion de escaner de red desarrollada en Node.js con Express para detectar dispositivos activos, identificar puertos abiertos y almacenar la información en una base datos.

## Requisitos

- **Node.js 16+** - [Descargar Node.js](https://nodejs.org/)
- **MySQL 5.7+** o **MariaDB 10.3+**
- **Windows/Linux/macOS**

## Instalacion

### 1. Instalar Node.js

Si no tienes Node.js instalado:
- Descarga desde: https://nodejs.org/
- Instala la versión LTS recomendada
- Verifica la instalación:
```bash
node --version
npm --version
```

### 2. Instalar dependencias del proyecto

```bash
npm install
```

### 3. Configurar la base de datos

Ejecutar el script SQL para crear la base de datos:

```bash
mysql -u root -p < database.sql
```

O importar manualmente el archivo `database.sql` usando MySQL Workbench, phpMyAdmin, etc.

### 4. Configurar variables de entorno

Copiar el archivo de ejemplo y editarlo:

```bash
copy .env.example .env
```

Editar `.env` con tus configuraciones:

```env
# Base de datos MySQL
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=tu_contraseña
DB_NAME=escaner_red

# Servidor API
PORT=3000

# Configuración del escáner
SCAN_NETWORK=192.168.1.0/24
SCAN_TIMEOUT=2000
SCAN_CONCURRENCY=50
```

## Uso

### Opción 1: Ejecutar el escáner de red (CLI)

```bash
npm run scan
```

Este comando:
- Escanea la red configurada en `SCAN_NETWORK`
- Detecta hosts activos mediante ping
- Escanea puertos comunes en cada host
- Guarda toda la información en MySQL
- Muestra los resultados en consola

**Salida esperada:**
```
============================================================
ESCANER DE RED
============================================================
Red a escanear: 192.168.1.0/24
Timeout: 2000ms
Concurrencia: 50
============================================================

Escaneando 254 direcciones IP...
Progreso: 50/254 IPs escaneadas...
Progreso: 100/254 IPs escaneadas...
Progreso: 150/254 IPs escaneadas...
Progreso: 200/254 IPs escaneadas...
Progreso: 254/254 IPs escaneadas...
Escaneo completado. 3 hosts activos encontrados.

============================================================
RESULTADOS: 3 hosts activos encontrados
============================================================

IP: 192.168.1.10
Nombre del equipo: DESKTOP-ABC123
MAC Address: 00-1A-2B-3C-4D-5E
Puertos abiertos en 192.168.1.10:
  Puerto 80 abierto
  Servicio: HTTP
  Puerto 443 abierto
  Servicio: HTTPS
```

### Opción 2: Ejecutar el servidor API

```bash
npm start
```

O para desarrollo con auto-reload:
```bash
npm run dev
```

El servidor estará disponible en: **http://localhost:3000**

## API REST

### Endpoints disponibles

#### 1. **GET /** - Información de la API
```bash
curl http://localhost:3000/
```

**Respuesta:**
```json
{
  "message": "Escáner de Red API",
  "version": "1.0.0",
  "endpoints": {
    "hosts": "/api/hosts",
    "host_by_ip": "/api/hosts/:ip",
    "stats": "/api/hosts/stats/all",
    "scan": "POST /api/scan"
  }
}
```

#### 2. **GET /api/hosts** - Obtener todos los hosts
```bash
curl http://localhost:3000/api/hosts
```

**Respuesta:**
```json
{
  "success": true,
  "count": 3,
  "hosts": [
    {
      "id": 1,
      "ip_address": "192.168.1.10",
      "hostname": "DESKTOP-ABC123",
      "mac_address": "00-1A-2B-3C-4D-5E",
      "last_seen": "2025-09-30T15:30:00.000Z",
      "created_at": "2025-09-30T15:00:00.000Z",
      "ports": [
        {
          "id": 1,
          "host_id": 1,
          "port_number": 80,
          "service_name": "HTTP",
          "protocol": "TCP",
          "state": "open",
          "last_seen": "2025-09-30T15:30:00.000Z",
          "created_at": "2025-09-30T15:00:00.000Z"
        },
        {
          "id": 2,
          "host_id": 1,
          "port_number": 443,
          "service_name": "HTTPS",
          "protocol": "TCP",
          "state": "open",
          "last_seen": "2025-09-30T15:30:00.000Z",
          "created_at": "2025-09-30T15:00:00.000Z"
        }
      ]
    }
  ]
}
```

#### 3. **GET /api/hosts/:ip** - Obtener host específico
```bash
curl http://localhost:3000/api/hosts/192.168.1.10
```

**Respuesta:**
```json
{
  "success": true,
  "host": {
    "id": 1,
    "ip_address": "192.168.1.10",
    "hostname": "DESKTOP-ABC123",
    "mac_address": "00-1A-2B-3C-4D-5E",
    "last_seen": "2025-09-30T15:30:00.000Z",
    "created_at": "2025-09-30T15:00:00.000Z",
    "ports": [...]
  }
}
```

#### 4. **GET /api/hosts/stats/all** - Obtener estadísticas
```bash
curl http://localhost:3000/api/hosts/stats/all
```

**Respuesta:**
```json
{
  "success": true,
  "stats": {
    "total_hosts": 15,
    "total_ports": 47
  }
}
```

#### 5. **POST /api/scan** - Iniciar escaneo manual
```bash
curl -X POST http://localhost:3000/api/scan \
  -H "Content-Type: application/json" \
  -d '{
    "network": "192.168.1.0/24",
    "timeout": 2000,
    "concurrency": 50
  }'
```

**Respuesta:**
```json
{
  "success": true,
  "message": "Escaneo iniciado en segundo plano",
  "network": "192.168.1.0/24",
  "timeout": 2000,
  "concurrency": 50
}
```

## Base de Datos

### Estructura de tablas

#### Tabla `hosts`
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | INT | ID único (auto-increment) |
| ip_address | VARCHAR(45) | Dirección IP (única) |
| hostname | VARCHAR(255) | Nombre del equipo |
| mac_address | VARCHAR(17) | Dirección MAC |
| last_seen | TIMESTAMP | Última detección |
| created_at | TIMESTAMP | Primera detección |

#### Tabla `ports`
| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | INT | ID único (auto-increment) |
| host_id | INT | Referencia a hosts |
| port_number | INT | Número de puerto |
| service_name | VARCHAR(100) | Nombre del servicio |
| protocol | VARCHAR(10) | Protocolo (TCP/UDP) |
| state | VARCHAR(20) | Estado (open/closed) |
| last_seen | TIMESTAMP | Última detección |
| created_at | TIMESTAMP | Primera detección |

## Puertos Escaneados

Por defecto se escanean estos puertos comunes:

| Puerto | Servicio |
|--------|----------|
| 21 | FTP |
| 22 | SSH |
| 23 | Telnet |
| 25 | SMTP |
| 53 | DNS |
| 80 | HTTP |
| 110 | POP3 |
| 143 | IMAP |
| 443 | HTTPS |
| 445 | SMB |
| 3306 | MySQL |
| 3389 | RDP |
| 5432 | PostgreSQL |
| 8080 | HTTP-Alt |
| 8443 | HTTPS-Alt |

Puedes modificar la lista en `src/utils/networkScanner.js`

## Scripts NPM

```bash
# Iniciar servidor en producción
npm start

# Iniciar servidor en modo desarrollo (con nodemon)
npm run dev

# Ejecutar escáner de red
npm run scan
```

## 📄 Licencia

Este proyecto es de código abierto y está disponible bajo la licencia MIT.

## Autor REDUARDO

Desarrollado por Reduardo con ❤️ para escaneo y monitoreo de redes locales.
