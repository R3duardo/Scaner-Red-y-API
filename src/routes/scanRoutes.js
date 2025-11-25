const express = require('express');
const router = express.Router();
const NetworkScanner = require('../utils/networkScanner');
const EquipoModel = require('../models/equipoModel');
const ProtocoloUsadoModel = require('../models/protocoloUsadoModel');
const db = require('../config/database');

// Variable para rastrear estado del escaneo
let scanState = {
    scanning: false,
    startTime: null,
    network: null,
    ports: [],
    progress: 0,
    hostsFound: 0
};

// GET /api/scan/ports - Obtener puertos comunes disponibles
router.get('/ports', (req, res) => {
    const commonPorts = NetworkScanner.getCommonPorts();
    
    // Información detallada de puertos comunes con protocolo
    const portInfo = {
        21: { service: 'FTP', protocol: 'TCP', category: 'Transferencia', security: 'caution' },
        22: { service: 'SSH', protocol: 'TCP', category: 'Administración', security: 'secure' },
        23: { service: 'Telnet', protocol: 'TCP', category: 'Administración', security: 'insecure' },
        25: { service: 'SMTP', protocol: 'TCP', category: 'Correo', security: 'caution' },
        53: { service: 'DNS', protocol: 'TCP/UDP', category: 'Red', security: 'secure' },
        67: { service: 'DHCP Server', protocol: 'UDP', category: 'Red', security: 'caution' },
        68: { service: 'DHCP Client', protocol: 'UDP', category: 'Red', security: 'caution' },
        69: { service: 'TFTP', protocol: 'UDP', category: 'Transferencia', security: 'insecure' },
        80: { service: 'HTTP', protocol: 'TCP', category: 'Web', security: 'caution' },
        110: { service: 'POP3', protocol: 'TCP', category: 'Correo', security: 'caution' },
        123: { service: 'NTP', protocol: 'UDP', category: 'Red', security: 'secure' },
        137: { service: 'NetBIOS Name', protocol: 'UDP', category: 'Red', security: 'warning' },
        138: { service: 'NetBIOS Datagram', protocol: 'UDP', category: 'Red', security: 'warning' },
        139: { service: 'NetBIOS Session', protocol: 'TCP', category: 'Red', security: 'warning' },
        143: { service: 'IMAP', protocol: 'TCP', category: 'Correo', security: 'caution' },
        161: { service: 'SNMP', protocol: 'UDP', category: 'Monitoreo', security: 'warning' },
        162: { service: 'SNMP Trap', protocol: 'UDP', category: 'Monitoreo', security: 'warning' },
        443: { service: 'HTTPS', protocol: 'TCP', category: 'Web', security: 'secure' },
        445: { service: 'SMB', protocol: 'TCP', category: 'Archivos', security: 'warning' },
        500: { service: 'IKE/IPSec', protocol: 'UDP', category: 'VPN', security: 'secure' },
        514: { service: 'Syslog', protocol: 'UDP', category: 'Monitoreo', security: 'caution' },
        520: { service: 'RIP', protocol: 'UDP', category: 'Red', security: 'warning' },
        1433: { service: 'MSSQL', protocol: 'TCP', category: 'Base de datos', security: 'warning' },
        1434: { service: 'MSSQL Browser', protocol: 'UDP', category: 'Base de datos', security: 'warning' },
        3306: { service: 'MySQL', protocol: 'TCP', category: 'Base de datos', security: 'warning' },
        3389: { service: 'RDP', protocol: 'TCP', category: 'Administración', security: 'warning' },
        5432: { service: 'PostgreSQL', protocol: 'TCP', category: 'Base de datos', security: 'warning' },
        5900: { service: 'VNC', protocol: 'TCP', category: 'Administración', security: 'warning' },
        8080: { service: 'HTTP-Alt', protocol: 'TCP', category: 'Web', security: 'caution' },
        8443: { service: 'HTTPS-Alt', protocol: 'TCP', category: 'Web', security: 'secure' }
    };

    const portsWithInfo = commonPorts.map(port => ({
        port,
        ...portInfo[port] || { service: 'Unknown', protocol: 'TCP', category: 'Otro', security: 'unknown' }
    }));

    res.json({
        success: true,
        commonPorts,
        portsWithInfo,
        total: commonPorts.length,
        hint: 'Puedes usar: "22,80,443" o "20-25" o "22,80,100-110,443"'
    });
});

// POST /api/scan - Iniciar escaneo de red
router.post('/', async (req, res) => {
    try {
        // Verificar si ya hay un escaneo en progreso
        if (scanState.scanning) {
            return res.json({
                success: false,
                message: 'Ya hay un escaneo en progreso',
                scanning: true,
                startTime: scanState.startTime,
                network: scanState.network
            });
        }

        const { 
            network, // Requerido - viene de la configuración del usuario
            timeout = 2000,
            concurrency = 50,
            ports = null // String: "22,80,443" o "20-25" o "22,80,100-110,443"
        } = req.body;

        // Validar que se envió una red (sin log a consola)
        if (!network || network.trim() === '') {
            return res.json({
                success: false,
                message: 'Se requiere especificar la red a escanear. Configura tu red en Configuración.',
                requiresConfig: true
            });
        }

        // Parsear puertos
        const portsToScan = ports ? NetworkScanner.parsePorts(ports) : NetworkScanner.getCommonPorts();

        // Marcar como escaneando
        scanState = {
            scanning: true,
            startTime: new Date().toISOString(),
            network,
            ports: portsToScan,
            progress: 0,
            hostsFound: 0
        };

        // Responder inmediatamente
        res.json({
            success: true,
            message: 'Escaneo iniciado en segundo plano',
            network,
            timeout,
            concurrency,
            ports: portsToScan.length,
            portsList: portsToScan.slice(0, 20), // Mostrar primeros 20
            info: 'El escaneo incluye: SO, fabricante, hostname, MAC, IP, puertos con validación de 10 minutos'
        });

        // Ejecutar escaneo en segundo plano
        console.log(`\n Iniciando escaneo de red: ${network}`);
        console.log(` Puertos a escanear: ${portsToScan.length}`);
        
        try {
            const results = await NetworkScanner.scanNetwork(network, { timeout, concurrency, ports: portsToScan });

            // Guardar resultados en la base de datos
            let equiposGuardados = 0;
            let equiposConflicto = 0;
            let puertosRegistrados = 0;
            let puertosOmitidos = 0;

            for (const result of results) {
                // Guardar equipo con todas las validaciones
                const equipoResult = await EquipoModel.saveEquipo({
                    hostname: result.hostname,
                    direccion_ip: result.ip_address,
                    mac_address: result.mac_address,
                    sistema_operativo: result.sistema_operativo,
                    version_so: result.version_so,
                    tipo_dispositivo: result.tipo_dispositivo
                });

                if (equipoResult.success) {
                    equiposGuardados++;
                    scanState.hostsFound = equiposGuardados;

                    // Guardar puertos con validación de 10 minutos
                    const portsDetected = Array.isArray(result.open_ports) ? result.open_ports : [];
                    if (portsDetected.length > 0) {
                        for (const port of portsDetected) {
                            const puertoResult = await ProtocoloUsadoModel.registrarPuerto({
                                equipo_id: equipoResult.id,
                                numero_puerto: port.port,
                                nombre_servicio: port.service,
                                estado: port.state,
                                tiempo_respuesta_ms: port.response_time_ms,
                                protocolo: port.protocol || 'TCP'
                            });

                            if (puertoResult.registrado) {
                                puertosRegistrados++;
                            } else {
                                puertosOmitidos++;
                            }
                        }
                    }

                    // Eliminar puertos no detectados en este escaneo
                    try {
                        const actuales = portsDetected.map(p => p.port);
                        const eliminados = await ProtocoloUsadoModel.eliminarPuertosNoDetectados(equipoResult.id, actuales);
                        if (eliminados > 0) {
                            // opcional: log
                        }
                    } catch (e) {
                        console.log('   - No se pudieron limpiar puertos no detectados: ', e.message);
                    }
                } else {
                    equiposConflicto++;
                    console.log(` Conflicto: ${equipoResult.mensaje}`);
                }
            }

            console.log(`\n Escaneo completado:`);
            console.log(`   - Hosts detectados: ${results.length}`);
            console.log(`   - Equipos guardados: ${equiposGuardados}`);
            console.log(`   - Equipos con conflicto: ${equiposConflicto}`);
            console.log(`   - Puertos registrados: ${puertosRegistrados}`);
            console.log(`   - Puertos omitidos (10min): ${puertosOmitidos}\n`);

            // Marcar como inactivos los equipos en la red escaneada que no respondieron
            try {
                const ipsEscaneadas = NetworkScanner.getIPRange(network);
                const activosSet = new Set(results.map(r => r.ip_address));
                const ipsInactivas = ipsEscaneadas.filter(ip => !activosSet.has(ip));
                if (ipsInactivas.length > 0) {
                    const afectados = await EquipoModel.marcarInactivosPorIPs(ipsInactivas);
                    console.log(`   - Equipos marcados inactivos: ${afectados}`);
                }
            } catch (e) {
                console.log('   - No se pudo marcar inactivos por IPs: ', e.message);
            }

        } finally {
            // Marcar escaneo como terminado
            scanState.scanning = false;
            scanState.progress = 100;
        }

    } catch (error) {
        console.error('Error en el escaneo:', error);
        scanState.scanning = false;
    }
});

// GET /api/scan/status - Obtener estado del escaneo actual
router.get('/status', async (req, res) => {
    try {
        const [equiposResult] = await db.execute(`
            SELECT 
                COUNT(*) as total_equipos,
                COUNT(CASE WHEN estado = 'activo' THEN 1 END) as equipos_activos,
                MAX(ultima_deteccion) as ultimo_escaneo
            FROM equipo
        `);

        const [puertosResult] = await db.execute(`
            SELECT 
                COUNT(*) as total_registros,
                COUNT(DISTINCT equipo_id) as equipos_con_puertos,
                MAX(fecha_deteccion) as ultima_deteccion
            FROM protocolo_usado
        `);

        res.json({
            success: true,
            scanning: scanState.scanning,
            scanInfo: scanState.scanning ? {
                startTime: scanState.startTime,
                network: scanState.network,
                hostsFound: scanState.hostsFound
            } : null,
            status: {
                equipos: equiposResult[0],
                puertos: puertosResult[0]
            }
        });
    } catch (error) {
        console.error('Error al obtener estado:', error);
        res.status(500).json({ 
            success: false,
            scanning: scanState.scanning,
            error: 'Error al obtener estado' 
        });
    }
});

// POST /api/scan/ip/:ip - Escanear una IP específica
router.post('/ip/:ip', async (req, res) => {
    try {
        const { ip } = req.params;
        const timeout = parseInt(req.query.timeout) || 2000;

        console.log(` Escaneando IP específica: ${ip}`);
        
        const result = await NetworkScanner.scanHost(ip, timeout);

        if (!result) {
            return res.json({
                success: false,
                message: 'Host no responde o no está activo',
                ip
            });
        }

        // Guardar en base de datos
        const equipoResult = await EquipoModel.saveEquipo({
            hostname: result.hostname,
            direccion_ip: result.ip_address,
            mac_address: result.mac_address,
            sistema_operativo: result.sistema_operativo,
            version_so: result.version_so,
            tipo_dispositivo: result.tipo_dispositivo
        });

        let puertosRegistrados = 0;
        let puertosOmitidos = 0;

        if (equipoResult.success && result.open_ports) {
            for (const port of result.open_ports) {
                const puertoResult = await ProtocoloUsadoModel.registrarPuerto({
                    equipo_id: equipoResult.id,
                    numero_puerto: port.port,
                    nombre_servicio: port.service,
                    estado: port.state,
                    tiempo_respuesta_ms: port.response_time_ms,
                    protocolo: port.protocol || 'TCP'
                });

                if (puertoResult.registrado) {
                    puertosRegistrados++;
                } else {
                    puertosOmitidos++;
                }
            }
            // Limpiar puertos no detectados en este escaneo puntual
            try {
                const actuales = result.open_ports.map(p => p.port);
                await ProtocoloUsadoModel.eliminarPuertosNoDetectados(equipoResult.id, actuales);
            } catch (e) {
                // ignore
            }
        }

        res.json({
            success: true,
            equipo: {
                ...result,
                db_status: equipoResult.resultado,
                db_message: equipoResult.mensaje
            },
            puertos: {
                registrados: puertosRegistrados,
                omitidos: puertosOmitidos
            }
        });

    } catch (error) {
        console.error('Error al escanear IP:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al escanear IP' 
        });
    }
});

// DELETE /api/scan/cleanup - Limpiar registros antiguos
router.delete('/cleanup', async (req, res) => {
    try {
        const dias = parseInt(req.query.dias) || 30;
        
        const puertosEliminados = await ProtocoloUsadoModel.eliminarAntiguos(dias);
        const equiposInactivos = await EquipoModel.marcarInactivos(dias);

        res.json({
            success: true,
            message: `Limpieza completada`,
            resultado: {
                registros_puertos_eliminados: puertosEliminados,
                equipos_marcados_inactivos: equiposInactivos,
                dias_antiguedad: dias
            }
        });
    } catch (error) {
        console.error('Error en limpieza:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al realizar limpieza' 
        });
    }
});

module.exports = router;
