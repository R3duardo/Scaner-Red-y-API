const express = require('express');
const cors = require('cors');
require('dotenv').config();

const hostRoutes = require('./routes/hostRoutes');
const scanRoutes = require('./routes/scanRoutes');
const authRoutes = require('./routes/authRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logger middleware
app.use((req, res, next) => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ${req.method} ${req.path}`);
    next();
});

// Rutas
app.get('/', (req, res) => {
    res.json({
        message: 'Escáner de Red API v2.0',
        version: '2.0.0',
        descripcion: 'API para escaneo de red con detección de SO, fabricante y validación de conflictos',
        endpoints: {
            autenticacion: {
                login: 'POST /api/auth/login',
                logout: 'POST /api/auth/logout',
                perfil: 'GET /api/auth/me',
                configuracion: 'GET/PUT /api/auth/config',
                cambiar_password: 'PUT /api/auth/password'
            },
            dispositivos_usuario: {
                listar: 'GET /api/auth/dispositivos',
                favoritos: 'GET /api/auth/dispositivos/favoritos',
                guardar_nombre: 'PUT /api/auth/dispositivos/:equipoId',
                toggle_favorito: 'POST /api/auth/dispositivos/:equipoId/favorito'
            },
            equipos: {
                listar: 'GET /api/hosts',
                por_ip: 'GET /api/hosts/:ip',
                por_mac: 'GET /api/hosts/mac/:mac',
                validar: 'POST /api/hosts/validar',
                historial_puerto: 'GET /api/hosts/:id/historial/:puerto'
            },
            estadisticas: {
                general: 'GET /api/hosts/stats/all',
                conflictos: 'GET /api/hosts/conflictos/all',
                actividad: 'GET /api/hosts/actividad/reciente?horas=24',
                puertos_top: 'GET /api/hosts/puertos/top?limite=10'
            },
            escaneo: {
                iniciar: 'POST /api/scan',
                estado: 'GET /api/scan/status',
                escanear_ip: 'POST /api/scan/ip/:ip'
            }
        },
        caracteristicas: [
            'Sistema de autenticación con tokens',
            'Nombres personalizados de dispositivos por usuario',
            'Configuración personalizada por usuario',
            'Detección de Sistema Operativo por TTL',
            'Identificación de Fabricante por MAC (OUI)',
            'Registro de fecha/hora de uso de puertos',
            'Regla de 10 minutos para evitar duplicados',
            'Validación de conflictos IP/MAC',
            'Estadísticas y reportes de actividad'
        ]
    });
});

app.use('/api/auth', authRoutes);
app.use('/api/hosts', hostRoutes);
app.use('/api/scan', scanRoutes);

// Manejo de rutas no encontradas
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Endpoint no encontrado',
        sugerencia: 'Visita / para ver los endpoints disponibles'
    });
});

// Manejo de errores
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({
        success: false,
        error: 'Error interno del servidor',
        mensaje: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log('\n' + '='.repeat(60));
    console.log('ESCÁNER DE RED API v2.0');
    console.log('='.repeat(60));
    console.log(`Servidor iniciado en http://localhost:${PORT}`);
    console.log(`API disponible en http://localhost:${PORT}/api`);
    console.log('='.repeat(60) + '\n');
});

module.exports = app;
