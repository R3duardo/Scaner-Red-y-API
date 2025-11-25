const express = require('express');
const router = express.Router();
const UsuarioModel = require('../models/usuarioModel');
const ConfiguracionModel = require('../models/configuracionModel');
const NombreDispositivoModel = require('../models/nombreDispositivoModel');

// Middleware para verificar autenticación
const verificarAuth = async (req, res, next) => {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
        return res.status(401).json({ success: false, message: 'Token no proporcionado' });
    }

    const resultado = await UsuarioModel.verificarToken(token);

    if (!resultado.valid) {
        return res.status(401).json({ success: false, message: resultado.message });
    }

    req.usuario = resultado.usuario;
    next();
};

// Middleware para verificar rol de admin
const verificarAdmin = (req, res, next) => {
    if (req.usuario.rol !== 'admin') {
        return res.status(403).json({ success: false, message: 'Acceso denegado' });
    }
    next();
};

// POST /api/auth/login
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ 
                success: false, 
                message: 'Usuario y contraseña requeridos' 
            });
        }

        const resultado = await UsuarioModel.login(username, password);

        if (!resultado.success) {
            return res.status(401).json(resultado);
        }

        // Registrar actividad
        await UsuarioModel.registrarActividad(
            resultado.usuario.id, 
            'LOGIN', 
            'Inicio de sesión exitoso',
            req.ip
        );

        res.json(resultado);
    } catch (error) {
        console.error('Error en login:', error);
        res.status(500).json({ success: false, message: 'Error interno del servidor' });
    }
});

// POST /api/auth/logout
router.post('/logout', verificarAuth, async (req, res) => {
    try {
        const token = req.headers.authorization?.replace('Bearer ', '');
        
        await UsuarioModel.registrarActividad(
            req.usuario.id, 
            'LOGOUT', 
            'Cierre de sesión',
            req.ip
        );

        await UsuarioModel.logout(token);
        
        res.json({ success: true, message: 'Sesión cerrada' });
    } catch (error) {
        console.error('Error en logout:', error);
        res.status(500).json({ success: false, message: 'Error al cerrar sesión' });
    }
});

// GET /api/auth/me - Obtener usuario actual
router.get('/me', verificarAuth, async (req, res) => {
    try {
        const usuario = await UsuarioModel.getById(req.usuario.id);
        const config = await ConfiguracionModel.getByUsuarioId(req.usuario.id);

        res.json({ 
            success: true, 
            usuario: {
                id: usuario.id,
                username: usuario.username,
                nombreCompleto: usuario.nombre_completo,
                rol: usuario.rol,
                ultimoAcceso: usuario.ultimo_acceso
            },
            configuracion: config
        });
    } catch (error) {
        console.error('Error obteniendo usuario:', error);
        res.status(500).json({ success: false, message: 'Error al obtener usuario' });
    }
});

// PUT /api/auth/me - Actualizar perfil
router.put('/me', verificarAuth, async (req, res) => {
    try {
        const { nombreCompleto } = req.body;

        await UsuarioModel.actualizar(req.usuario.id, { nombreCompleto });

        res.json({ success: true, message: 'Perfil actualizado' });
    } catch (error) {
        console.error('Error actualizando perfil:', error);
        res.status(500).json({ success: false, message: 'Error al actualizar perfil' });
    }
});

// PUT /api/auth/password - Cambiar contraseña
router.put('/password', verificarAuth, async (req, res) => {
    try {
        const { passwordActual, passwordNueva } = req.body;

        if (!passwordActual || !passwordNueva) {
            return res.status(400).json({ 
                success: false, 
                message: 'Contraseña actual y nueva requeridas' 
            });
        }

        const resultado = await UsuarioModel.cambiarPassword(
            req.usuario.id, 
            passwordActual, 
            passwordNueva
        );

        if (!resultado.success) {
            return res.status(400).json(resultado);
        }

        await UsuarioModel.registrarActividad(
            req.usuario.id, 
            'CAMBIO_PASSWORD', 
            'Contraseña actualizada',
            req.ip
        );

        res.json(resultado);
    } catch (error) {
        console.error('Error cambiando contraseña:', error);
        res.status(500).json({ success: false, message: 'Error al cambiar contraseña' });
    }
});

// GET /api/auth/config - Obtener configuración del usuario
router.get('/config', verificarAuth, async (req, res) => {
    try {
        const config = await ConfiguracionModel.getByUsuarioId(req.usuario.id);
        res.json({ success: true, configuracion: config });
    } catch (error) {
        console.error('Error obteniendo configuración:', error);
        res.status(500).json({ success: false, message: 'Error al obtener configuración' });
    }
});

// PUT /api/auth/config - Actualizar configuración
router.put('/config', verificarAuth, async (req, res) => {
    try {
        const resultado = await ConfiguracionModel.actualizar(req.usuario.id, req.body);
        res.json(resultado);
    } catch (error) {
        console.error('Error actualizando configuración:', error);
        res.status(500).json({ success: false, message: 'Error al actualizar configuración' });
    }
});

// GET /api/auth/actividad - Obtener actividad del usuario
router.get('/actividad', verificarAuth, async (req, res) => {
    try {
        const limite = parseInt(req.query.limite) || 50;
        const actividad = await UsuarioModel.getActividad(req.usuario.id, limite);
        res.json({ success: true, actividad });
    } catch (error) {
        console.error('Error obteniendo actividad:', error);
        res.status(500).json({ success: false, message: 'Error al obtener actividad' });
    }
});

// ============================================================
// RUTAS DE NOMBRES PERSONALIZADOS DE DISPOSITIVOS
// ============================================================

// GET /api/auth/dispositivos - Obtener dispositivos con nombres personalizados
router.get('/dispositivos', verificarAuth, async (req, res) => {
    try {
        const dispositivos = await NombreDispositivoModel.getAllByUsuario(req.usuario.id);
        res.json({ success: true, dispositivos });
    } catch (error) {
        console.error('Error obteniendo dispositivos:', error);
        res.status(500).json({ success: false, message: 'Error al obtener dispositivos' });
    }
});

// GET /api/auth/dispositivos/favoritos
router.get('/dispositivos/favoritos', verificarAuth, async (req, res) => {
    try {
        const favoritos = await NombreDispositivoModel.getFavoritos(req.usuario.id);
        res.json({ success: true, favoritos });
    } catch (error) {
        console.error('Error obteniendo favoritos:', error);
        res.status(500).json({ success: false, message: 'Error al obtener favoritos' });
    }
});

// PUT /api/auth/dispositivos/:equipoId - Guardar nombre personalizado
router.put('/dispositivos/:equipoId', verificarAuth, async (req, res) => {
    try {
        const { equipoId } = req.params;
        const resultado = await NombreDispositivoModel.guardar(
            req.usuario.id, 
            parseInt(equipoId), 
            req.body
        );

        await UsuarioModel.registrarActividad(
            req.usuario.id, 
            'NOMBRAR_DISPOSITIVO', 
            `Dispositivo ${equipoId} nombrado: ${req.body.nombre}`,
            req.ip
        );

        res.json(resultado);
    } catch (error) {
        console.error('Error guardando nombre:', error);
        res.status(500).json({ success: false, message: 'Error al guardar nombre' });
    }
});

// DELETE /api/auth/dispositivos/:equipoId - Eliminar nombre personalizado
router.delete('/dispositivos/:equipoId', verificarAuth, async (req, res) => {
    try {
        const { equipoId } = req.params;
        const resultado = await NombreDispositivoModel.eliminar(
            req.usuario.id, 
            parseInt(equipoId)
        );
        res.json(resultado);
    } catch (error) {
        console.error('Error eliminando nombre:', error);
        res.status(500).json({ success: false, message: 'Error al eliminar nombre' });
    }
});

// POST /api/auth/dispositivos/:equipoId/favorito - Toggle favorito
router.post('/dispositivos/:equipoId/favorito', verificarAuth, async (req, res) => {
    try {
        const { equipoId } = req.params;
        const resultado = await NombreDispositivoModel.toggleFavorito(
            req.usuario.id, 
            parseInt(equipoId)
        );
        res.json(resultado);
    } catch (error) {
        console.error('Error toggling favorito:', error);
        res.status(500).json({ success: false, message: 'Error al cambiar favorito' });
    }
});

// ============================================================
// RUTAS DE ADMINISTRACIÓN (solo admin)
// ============================================================

// GET /api/auth/usuarios - Listar usuarios
router.get('/usuarios', verificarAuth, verificarAdmin, async (req, res) => {
    try {
        const usuarios = await UsuarioModel.getAll();
        res.json({ success: true, usuarios });
    } catch (error) {
        console.error('Error listando usuarios:', error);
        res.status(500).json({ success: false, message: 'Error al listar usuarios' });
    }
});

// POST /api/auth/usuarios - Crear usuario
router.post('/usuarios', verificarAuth, verificarAdmin, async (req, res) => {
    try {
        const { username, password, nombreCompleto, rol } = req.body;

        if (!username || !password) {
            return res.status(400).json({ 
                success: false, 
                message: 'Usuario y contraseña requeridos' 
            });
        }

        const resultado = await UsuarioModel.crear(username, password, nombreCompleto, rol);

        if (resultado.success) {
            await UsuarioModel.registrarActividad(
                req.usuario.id, 
                'CREAR_USUARIO', 
                `Usuario creado: ${username}`,
                req.ip
            );
        }

        res.json(resultado);
    } catch (error) {
        console.error('Error creando usuario:', error);
        res.status(500).json({ success: false, message: 'Error al crear usuario' });
    }
});

// PUT /api/auth/usuarios/:id - Actualizar usuario
router.put('/usuarios/:id', verificarAuth, verificarAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const resultado = await UsuarioModel.actualizar(parseInt(id), req.body);
        res.json(resultado);
    } catch (error) {
        console.error('Error actualizando usuario:', error);
        res.status(500).json({ success: false, message: 'Error al actualizar usuario' });
    }
});

// Exportar middleware para usar en otras rutas
module.exports = router;
module.exports.verificarAuth = verificarAuth;
module.exports.verificarAdmin = verificarAdmin;

