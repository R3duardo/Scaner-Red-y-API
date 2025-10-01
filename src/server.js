const express = require('express');
const cors = require('cors');
require('dotenv').config();

const hostRoutes = require('./routes/hostRoutes');
const scanRoutes = require('./routes/scanRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logger middleware
app.use((req, res, next) => {
    console.log(`${req.method} ${req.path}`);
    next();
});

// Rutas
app.get('/', (req, res) => {
    res.json({
        message: '🔍 Escáner de Red API',
        version: '1.0.0',
        endpoints: {
            hosts: '/api/hosts',
            host_by_ip: '/api/hosts/:ip',
            stats: '/api/hosts/stats/all',
            scan: 'POST /api/scan'
        }
    });
});

app.use('/api/hosts', hostRoutes);
app.use('/api/scan', scanRoutes);

// Manejo de rutas no encontradas
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Endpoint no encontrado'
    });
});

// Manejo de errores
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({
        success: false,
        error: 'Error interno del servidor'
    });
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`Servidor iniciado en http://localhost:${PORT}`);
    console.log(`API disponible en http://localhost:${PORT}/api`);
});

module.exports = app;
