const express = require('express');
const router = express.Router();
const HostModel = require('../models/hostModel');
const db = require('../config/database');

// GET /api/hosts - Obtener todos los hosts
router.get('/', async (req, res) => {
    try {
        const hosts = await HostModel.getAllHostsWithPorts();
        res.json({ 
            success: true,
            count: hosts.length,
            hosts 
        });
    } catch (error) {
        console.error('Error al obtener hosts:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al obtener hosts' 
        });
    }
});

// GET /api/hosts/:ip - Obtener host específico por IP
router.get('/:ip', async (req, res) => {
    try {
        const { ip } = req.params;
        const host = await HostModel.getHostByIP(ip);

        if (!host) {
            return res.status(404).json({ 
                success: false,
                error: 'Host no encontrado' 
            });
        }

        host.ports = await HostModel.getPortsByHostId(host.id);

        res.json({ 
            success: true,
            host 
        });
    } catch (error) {
        console.error('Error al obtener host:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al obtener host' 
        });
    }
});

// GET /api/hosts/stats - Obtener estadísticas
router.get('/stats/all', async (req, res) => {
    try {
        const [hostsResult] = await db.execute('SELECT COUNT(*) as total FROM hosts');
        const [portsResult] = await db.execute('SELECT COUNT(*) as total FROM ports');
        
        res.json({
            success: true,
            stats: {
                total_hosts: hostsResult[0].total,
                total_ports: portsResult[0].total
            }
        });
    } catch (error) {
        console.error('Error al obtener estadísticas:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al obtener estadísticas' 
        });
    }
});

module.exports = router;
