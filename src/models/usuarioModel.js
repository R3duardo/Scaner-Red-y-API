const db = require('../config/database');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

class UsuarioModel {
    // Crear usuario
    static async crear(username, password, nombreCompleto = null, rol = 'operador') {
        try {
            const passwordHash = await bcrypt.hash(password, 10);
            
            const [result] = await db.execute(
                `INSERT INTO usuario (username, password_hash, nombre_completo, rol) 
                 VALUES (?, ?, ?, ?)`,
                [username, passwordHash, nombreCompleto, rol]
            );

            const usuarioId = result.insertId;

            // Crear configuración inicial
            await db.execute(
                `INSERT INTO configuracion_usuario (usuario_id) VALUES (?)`,
                [usuarioId]
            );

            return { 
                success: true, 
                id: usuarioId, 
                message: 'Usuario creado correctamente' 
            };
        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return { success: false, message: 'El nombre de usuario ya existe' };
            }
            throw error;
        }
    }

    // Login
    static async login(username, password) {
        try {
            const [rows] = await db.execute(
                `SELECT id, username, password_hash, nombre_completo, rol, activo 
                 FROM usuario WHERE username = ?`,
                [username]
            );

            if (rows.length === 0) {
                return { success: false, message: 'Usuario no encontrado' };
            }

            const usuario = rows[0];

            if (!usuario.activo) {
                return { success: false, message: 'Usuario desactivado' };
            }

            const passwordValida = await bcrypt.compare(password, usuario.password_hash);

            if (!passwordValida) {
                return { success: false, message: 'Contraseña incorrecta' };
            }

            // Generar token
            const token = crypto.randomBytes(32).toString('hex');
            const expiraEn = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 horas

            // Guardar sesión
            await db.execute(
                `INSERT INTO sesion (usuario_id, token, expira_en) VALUES (?, ?, ?)`,
                [usuario.id, token, expiraEn]
            );

            // Actualizar último acceso
            await db.execute(
                `UPDATE usuario SET ultimo_acceso = CURRENT_TIMESTAMP WHERE id = ?`,
                [usuario.id]
            );

            return {
                success: true,
                token,
                usuario: {
                    id: usuario.id,
                    username: usuario.username,
                    nombreCompleto: usuario.nombre_completo,
                    rol: usuario.rol
                }
            };
        } catch (error) {
            throw error;
        }
    }

    // Verificar token
    static async verificarToken(token) {
        try {
            const [rows] = await db.execute(
                `SELECT s.usuario_id, s.expira_en, u.username, u.nombre_completo, u.rol, u.activo
                 FROM sesion s
                 INNER JOIN usuario u ON s.usuario_id = u.id
                 WHERE s.token = ? AND s.expira_en > CURRENT_TIMESTAMP`,
                [token]
            );

            if (rows.length === 0) {
                return { valid: false, message: 'Token inválido o expirado' };
            }

            const sesion = rows[0];

            if (!sesion.activo) {
                return { valid: false, message: 'Usuario desactivado' };
            }

            return {
                valid: true,
                usuario: {
                    id: sesion.usuario_id,
                    username: sesion.username,
                    nombreCompleto: sesion.nombre_completo,
                    rol: sesion.rol
                }
            };
        } catch (error) {
            throw error;
        }
    }

    // Logout
    static async logout(token) {
        try {
            await db.execute(`DELETE FROM sesion WHERE token = ?`, [token]);
            return { success: true };
        } catch (error) {
            throw error;
        }
    }

    // Obtener usuario por ID
    static async getById(id) {
        try {
            const [rows] = await db.execute(
                `SELECT id, username, nombre_completo, rol, activo, ultimo_acceso, created_at
                 FROM usuario WHERE id = ?`,
                [id]
            );
            return rows[0] || null;
        } catch (error) {
            throw error;
        }
    }

    // Obtener todos los usuarios (solo admin)
    static async getAll() {
        try {
            const [rows] = await db.execute(
                `SELECT id, username, nombre_completo, rol, activo, ultimo_acceso, created_at
                 FROM usuario ORDER BY created_at DESC`
            );
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Actualizar usuario
    static async actualizar(id, datos) {
        try {
            const campos = [];
            const valores = [];

            if (datos.nombreCompleto !== undefined) {
                campos.push('nombre_completo = ?');
                valores.push(datos.nombreCompleto);
            }
            if (datos.rol !== undefined) {
                campos.push('rol = ?');
                valores.push(datos.rol);
            }
            if (datos.activo !== undefined) {
                campos.push('activo = ?');
                valores.push(datos.activo);
            }
            if (datos.password) {
                campos.push('password_hash = ?');
                valores.push(await bcrypt.hash(datos.password, 10));
            }

            if (campos.length === 0) {
                return { success: false, message: 'No hay datos para actualizar' };
            }

            valores.push(id);

            await db.execute(
                `UPDATE usuario SET ${campos.join(', ')} WHERE id = ?`,
                valores
            );

            return { success: true, message: 'Usuario actualizado' };
        } catch (error) {
            throw error;
        }
    }

    // Cambiar contraseña
    static async cambiarPassword(id, passwordActual, passwordNueva) {
        try {
            const [rows] = await db.execute(
                `SELECT password_hash FROM usuario WHERE id = ?`,
                [id]
            );

            if (rows.length === 0) {
                return { success: false, message: 'Usuario no encontrado' };
            }

            const passwordValida = await bcrypt.compare(passwordActual, rows[0].password_hash);

            if (!passwordValida) {
                return { success: false, message: 'Contraseña actual incorrecta' };
            }

            const passwordHash = await bcrypt.hash(passwordNueva, 10);

            await db.execute(
                `UPDATE usuario SET password_hash = ? WHERE id = ?`,
                [passwordHash, id]
            );

            return { success: true, message: 'Contraseña actualizada' };
        } catch (error) {
            throw error;
        }
    }

    // Registrar actividad
    static async registrarActividad(usuarioId, accion, detalle = null, ip = null) {
        try {
            await db.execute(
                `INSERT INTO actividad_usuario (usuario_id, accion, detalle, ip_address) 
                 VALUES (?, ?, ?, ?)`,
                [usuarioId, accion, detalle, ip]
            );
        } catch (error) {
            console.error('Error registrando actividad:', error);
        }
    }

    // Obtener actividad del usuario
    static async getActividad(usuarioId, limite = 50) {
        try {
            const [rows] = await db.execute(
                `SELECT accion, detalle, ip_address, created_at
                 FROM actividad_usuario 
                 WHERE usuario_id = ?
                 ORDER BY created_at DESC
                 LIMIT ?`,
                [usuarioId, limite]
            );
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Limpiar sesiones expiradas
    static async limpiarSesionesExpiradas() {
        try {
            const [result] = await db.execute(
                `DELETE FROM sesion WHERE expira_en < CURRENT_TIMESTAMP`
            );
            return result.affectedRows;
        } catch (error) {
            throw error;
        }
    }
}

module.exports = UsuarioModel;

