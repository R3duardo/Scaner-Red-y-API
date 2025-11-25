const db = require('../config/database');

class ConfiguracionModel {
    // Obtener configuración del usuario
    static async getByUsuarioId(usuarioId) {
        try {
            const [rows] = await db.execute(
                `SELECT * FROM configuracion_usuario WHERE usuario_id = ?`,
                [usuarioId]
            );

            if (rows.length === 0) {
                // Crear configuración por defecto
                await db.execute(
                    `INSERT INTO configuracion_usuario (usuario_id) VALUES (?)`,
                    [usuarioId]
                );
                return this.getByUsuarioId(usuarioId);
            }

            return rows[0];
        } catch (error) {
            throw error;
        }
    }

    // Actualizar configuración
    static async actualizar(usuarioId, config) {
        try {
            const campos = [];
            const valores = [];

            const camposPermitidos = [
                'red_escaneo', 'timeout_ms', 'concurrencia', 'escaneo_automatico',
                'intervalo_escaneo', 'alertas_activas', 'tema', 'sidebar_colapsado'
            ];

            for (const campo of camposPermitidos) {
                if (config[campo] !== undefined) {
                    campos.push(`${campo} = ?`);
                    valores.push(config[campo]);
                }
            }

            if (campos.length === 0) {
                return { success: false, message: 'No hay datos para actualizar' };
            }

            valores.push(usuarioId);

            await db.execute(
                `UPDATE configuracion_usuario SET ${campos.join(', ')} WHERE usuario_id = ?`,
                valores
            );

            return { success: true, message: 'Configuración actualizada' };
        } catch (error) {
            throw error;
        }
    }
}

module.exports = ConfiguracionModel;

