const express = require('express');
const router = express.Router();
const NetworkScanner = require('../utils/networkScanner');
const HostModel = require('../models/hostModel');
const PortModel = require('../models/portModel');

// POST /api/scan - Iniciar escaneo de red
router.post('/', async (req, res) => {
    try {
        const { 
            network = process.env.SCAN_NETWORK || '192.168.1.0/24',
            timeout = parseInt(process.env.SCAN_TIMEOUT) || 2000,
            concurrency = parseInt(process.env.SCAN_CONCURRENCY) || 50
        } = req.body;

        // Responder inmediatamente
        res.json({
            success: true,
            message: 'Escaneo iniciado en segundo plano',
            network,
            timeout,
            concurrency
        });

        // Ejecutar escaneo en segundo plano
        const results = await NetworkScanner.scanNetwork(network, { timeout, concurrency });

        // Guardar resultados en la base de datos (solo hosts con información útil)
        let savedHosts = 0;
        for (const result of results) {
            // Solo guardar si tiene puertos abiertos o información útil (hostname o MAC)
            const hasUsefulInfo = result.hostname || result.mac_address || result.open_ports.length > 0;
            
            if (!hasUsefulInfo) {
                continue; // Saltar hosts sin información útil
            }

            // Guardar host
            const hostId = await HostModel.saveHost({
                ip_address: result.ip_address,
                hostname: result.hostname,
                mac_address: result.mac_address
            });

            savedHosts++;

            // Guardar puertos
            for (const port of result.open_ports) {
                await PortModel.savePort({
                    host_id: hostId,
                    port_number: port.port,
                    service_name: port.service,
                    protocol: 'TCP',
                    state: port.state
                });
            }
        }

        console.log(`Escaneo completado. Guardados: ${savedHosts}/${results.length} hosts`);
    } catch (error) {
        console.error('Error en el escaneo:', error);
    }
});

// GET /api/scan/status - Obtener estado del último escaneo
router.get('/status', async (req, res) => {
    try {
        const [result] = await db.execute(`
            SELECT 
                COUNT(*) as total_hosts,
                MAX(last_seen) as last_scan
            FROM hosts
        `);

        res.json({
            success: true,
            status: result[0]
        });
    } catch (error) {
        console.error('Error al obtener estado:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al obtener estado' 
        });
    }
});

module.exports = router;
