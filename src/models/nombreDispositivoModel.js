const db = require('../config/database');

class NombreDispositivoModel {
    // Obtener nombre personalizado de un equipo para un usuario
    static async getByEquipoYUsuario(equipoId, usuarioId) {
        try {
            const [rows] = await db.execute(
                `SELECT * FROM nombre_dispositivo 
                 WHERE equipo_id = ? AND usuario_id = ?`,
                [equipoId, usuarioId]
            );
            return rows[0] || null;
        } catch (error) {
            throw error;
        }
    }

    // Obtener todos los nombres personalizados de un usuario
    static async getAllByUsuario(usuarioId) {
        try {
            const [rows] = await db.execute(
                `SELECT nd.*, e.direccion_ip, e.hostname, e.mac_address
                 FROM nombre_dispositivo nd
                 INNER JOIN equipo e ON nd.equipo_id = e.id
                 WHERE nd.usuario_id = ?
                 ORDER BY nd.favorito DESC, nd.nombre_personalizado ASC`,
                [usuarioId]
            );
            return rows;
        } catch (error) {
            throw error;
        }
    }

    // Guardar o actualizar nombre personalizado
    static async guardar(usuarioId, equipoId, datos) {
        try {
            const [existente] = await db.execute(
                `SELECT id FROM nombre_dispositivo WHERE usuario_id = ? AND equipo_id = ?`,
                [usuarioId, equipoId]
            );

            if (existente.length > 0) {
                // Actualizar
                const campos = [];
                const valores = [];

                if (datos.nombre !== undefined) {
                    campos.push('nombre_personalizado = ?');
                    valores.push(datos.nombre);
                }
                if (datos.descripcion !== undefined) {
                    campos.push('descripcion = ?');
                    valores.push(datos.descripcion);
                }
                if (datos.icono !== undefined) {
                    campos.push('icono = ?');
                    valores.push(datos.icono);
                }
                if (datos.color !== undefined) {
                    campos.push('color = ?');
                    valores.push(datos.color);
                }
                if (datos.favorito !== undefined) {
                    campos.push('favorito = ?');
                    valores.push(datos.favorito);
                }

                if (campos.length > 0) {
                    valores.push(existente[0].id);
                    await db.execute(
                        `UPDATE nombre_dispositivo SET ${campos.join(', ')} WHERE id = ?`,
                        valores
                    );
                }

                return { success: true, id: existente[0].id, action: 'updated' };
            } else {
                // Crear nuevo
                const [result] = await db.execute(
                    `INSERT INTO nombre_dispositivo 
                     (usuario_id, equipo_id, nombre_personalizado, descripcion, icono, color, favorito)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [
                        usuarioId, 
                        equipoId, 
                        datos.nombre || 'Sin nombre',
                        datos.descripcion || null,
                        datos.icono || 'computer',
                        datos.color || '#3b82f6',
                        datos.favorito || false
                    ]
                );

                return { success: true, id: result.insertId, action: 'created' };
            }
        } catch (error) {
            throw error;
        }
    }

    // Eliminar nombre personalizado
    static async eliminar(usuarioId, equipoId) {
        try {
            const [result] = await db.execute(
                `DELETE FROM nombre_dispositivo WHERE usuario_id = ? AND equipo_id = ?`,
                [usuarioId, equipoId]
            );
            return { success: result.affectedRows > 0 };
        } catch (error) {
            throw error;
        }
    }

    // Toggle favorito
    static async toggleFavorito(usuarioId, equipoId) {
        try {
            const actual = await this.getByEquipoYUsuario(equipoId, usuarioId);
            
            if (!actual) {
                const [result] = await db.execute(
                    `INSERT INTO nombre_dispositivo 
                     (usuario_id, equipo_id, nombre_personalizado, descripcion, icono, color, favorito)
                     VALUES (?, ?, ?, ?, ?, ?, TRUE)`,
                    [
                        usuarioId,
                        equipoId,
                        'Sin nombre',
                        null,
                        'computer',
                        '#3b82f6'
                    ]
                );
                return { success: true, favorito: true, id: result.insertId, action: 'created' };
            }

            await db.execute(
                `UPDATE nombre_dispositivo SET favorito = NOT favorito 
                 WHERE usuario_id = ? AND equipo_id = ?`,
                [usuarioId, equipoId]
            );

            return { success: true, favorito: !actual.favorito };
        } catch (error) {
            throw error;
        }
    }

    // Obtener favoritos
    static async getFavoritos(usuarioId) {
        try {
            const [rows] = await db.execute(
                `SELECT nd.*, e.direccion_ip, e.hostname, e.mac_address, e.estado,
                        f.nombre as fabricante
                 FROM nombre_dispositivo nd
                 INNER JOIN equipo e ON nd.equipo_id = e.id
                 LEFT JOIN fabricante f ON e.fabricante_id = f.id
                 WHERE nd.usuario_id = ? AND nd.favorito = TRUE
                 ORDER BY nd.nombre_personalizado ASC`,
                [usuarioId]
            );
            return rows;
        } catch (error) {
            throw error;
        }
    }
}

module.exports = NombreDispositivoModel;

