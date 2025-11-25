const express = require('express');
const router = express.Router();
const EquipoModel = require('../models/equipoModel');
const ProtocoloUsadoModel = require('../models/protocoloUsadoModel');

// GET /api/hosts - Obtener todos los equipos
router.get('/', async (req, res) => {
    try {
        const equipos = await EquipoModel.getAllEquiposWithPorts();
        res.json({ 
            success: true,
            count: equipos.length,
            equipos 
        });
    } catch (error) {
        console.error('Error al obtener equipos:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al obtener equipos' 
        });
    }
});

// GET /api/hosts/stats/all - Obtener estadísticas
router.get('/stats/all', async (req, res) => {
    try {
        const stats = await EquipoModel.getEstadisticas();
        const puertoStats = await ProtocoloUsadoModel.getEstadisticasPuertos();
        
        res.json({
            success: true,
            stats: {
                ...stats,
                ...puertoStats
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

// GET /api/hosts/conflictos - Obtener conflictos de IP/MAC
router.get('/conflictos/all', async (req, res) => {
    try {
        const conflictosIP = await EquipoModel.buscarConflictosIP();
        const conflictosMAC = await EquipoModel.buscarConflictosMAC();
        
        res.json({
            success: true,
            conflictos: {
                ip: conflictosIP,
                mac: conflictosMAC
            }
        });
    } catch (error) {
        console.error('Error al buscar conflictos:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al buscar conflictos' 
        });
    }
});

// GET /api/hosts/actividad - Obtener actividad reciente
router.get('/actividad/reciente', async (req, res) => {
    try {
        const horas = parseInt(req.query.horas) || 24;
        const actividad = await ProtocoloUsadoModel.getActividadReciente(horas);
        
        res.json({
            success: true,
            horas,
            count: actividad.length,
            actividad
        });
    } catch (error) {
        console.error('Error al obtener actividad:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al obtener actividad reciente' 
        });
    }
});

// GET /api/hosts/puertos/top - Obtener puertos más usados
router.get('/puertos/top', async (req, res) => {
    try {
        const limite = parseInt(req.query.limite) || 10;
        const puertos = await ProtocoloUsadoModel.getPuertosMasUsados(limite);
        
        res.json({
            success: true,
            puertos
        });
    } catch (error) {
        console.error('Error al obtener puertos top:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al obtener puertos más usados' 
        });
    }
});

// GET /api/hosts/:ip - Obtener equipo específico por IP
router.get('/:ip', async (req, res) => {
    try {
        const { ip } = req.params;
        const equipo = await EquipoModel.getEquipoByIP(ip);

        if (!equipo) {
            return res.status(404).json({ 
                success: false,
                error: 'Equipo no encontrado' 
            });
        }

        equipo.puertos = await EquipoModel.getProtocolosUsadosByEquipoId(equipo.id);
        equipo.actividad_reciente = await EquipoModel.getActividadReciente(equipo.id);

        res.json({ 
            success: true,
            equipo 
        });
    } catch (error) {
        console.error('Error al obtener equipo:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al obtener equipo' 
        });
    }
});

// GET /api/hosts/mac/:mac - Obtener equipo por MAC Address
router.get('/mac/:mac', async (req, res) => {
    try {
        const { mac } = req.params;
        const equipo = await EquipoModel.getEquipoByMAC(mac);

        if (!equipo) {
            return res.status(404).json({ 
                success: false,
                error: 'Equipo no encontrado' 
            });
        }

        equipo.puertos = await EquipoModel.getProtocolosUsadosByEquipoId(equipo.id);

        res.json({ 
            success: true,
            equipo 
        });
    } catch (error) {
        console.error('Error al obtener equipo por MAC:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al obtener equipo' 
        });
    }
});

// POST /api/hosts/validar - Validar equipo antes de guardar
router.post('/validar', async (req, res) => {
    try {
        const { hostname, direccion_ip, mac_address } = req.body;
        
        if (!direccion_ip) {
            return res.status(400).json({
                success: false,
                error: 'La dirección IP es requerida'
            });
        }

        const validacion = await EquipoModel.validarEquipo(hostname, direccion_ip, mac_address);
        
        res.json({
            success: true,
            ...validacion
        });
    } catch (error) {
        console.error('Error al validar equipo:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al validar equipo' 
        });
    }
});

// GET /api/hosts/:id/historial/:puerto - Obtener historial de un puerto específico
router.get('/:id/historial/:puerto', async (req, res) => {
    try {
        const { id, puerto } = req.params;
        const historial = await ProtocoloUsadoModel.getHistorialPuerto(id, puerto);
        
        res.json({
            success: true,
            equipo_id: id,
            puerto: puerto,
            historial
        });
    } catch (error) {
        console.error('Error al obtener historial:', error);
        res.status(500).json({ 
            success: false,
            error: 'Error al obtener historial de puerto' 
        });
    }
});

module.exports = router;
