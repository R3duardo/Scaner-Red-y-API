const db = require('../config/database');

class ProtocoloUsadoModel {
    /**
     * Registrar uso de puerto con validación de 10 minutos
     * No registra si el mismo puerto fue usado en los últimos 10 minutos
     */
    static async registrarPuerto(datos) {
        const connection = await db.getConnection();
        
        try {
            // Obtener ID del protocolo (por defecto TCP)
            const protocoloNombre = datos.protocolo || datos.protocol || 'TCP';
            const [protocolos] = await connection.execute(
                'SELECT id FROM protocolo WHERE nombre = ? LIMIT 1',
                [protocoloNombre.toUpperCase()]
            );
            
            const protocoloId = protocolos[0]?.id || 1; // TCP por defecto

            // Mapear estado de inglés a español
            const estadoMap = {
                'open': 'abierto',
                'closed': 'cerrado',
                'filtered': 'filtrado',
                'open|filtered': 'filtrado',
                'abierto': 'abierto',
                'cerrado': 'cerrado',
                'filtrado': 'filtrado'
            };
            const estadoRaw = datos.estado || datos.state || 'open';
            const estado = estadoMap[estadoRaw.toLowerCase()] || 'abierto';

            // Llamar al procedimiento almacenado que valida los 10 minutos
            await connection.execute(
                `CALL registrar_puerto_usado(?, ?, ?, ?, ?, ?, ?, @resultado, @mensaje)`,
                [
                    datos.equipo_id,
                    protocoloId,
                    datos.numero_puerto || datos.port_number || datos.port,
                    datos.nombre_servicio || datos.service_name || datos.service || 'Unknown',
                    estado,
                    datos.tiempo_respuesta_ms || datos.response_time_ms || null,
                    datos.banner || null
                ]
            );

            // Obtener resultados del procedimiento
            const [results] = await connection.execute(
                'SELECT @resultado as resultado, @mensaje as mensaje'
            );

            const result = results[0];
            
            return {
                resultado: result.resultado,
                mensaje: result.mensaje,
                registrado: result.resultado === 'REGISTRADO'
            };
        } finally {
            connection.release();
        }
    }

    /**
     * Verificar si un puerto fue usado recientemente (últimos 10 minutos)
     */
    static async puertoUsadoRecientemente(equipoId, numeroPuerto) {
        const query = `
            SELECT COUNT(*) as count
            FROM protocolo_usado
            WHERE equipo_id = ? 
              AND numero_puerto = ?
              AND fecha_deteccion >= DATE_SUB(NOW(), INTERVAL 10 MINUTE)
        `;
        const [rows] = await db.execute(query, [equipoId, numeroPuerto]);
        return rows[0].count > 0;
    }

    /**
     * Obtener todos los registros de protocolos usados
     */
    static async getAllProtocolosUsados() {
        const query = `
            SELECT 
                pu.*,
                e.hostname,
                e.direccion_ip,
                e.mac_address,
                p.nombre as protocolo
            FROM protocolo_usado pu
            INNER JOIN equipo e ON pu.equipo_id = e.id
            INNER JOIN protocolo p ON pu.protocolo_id = p.id
            ORDER BY pu.fecha_deteccion DESC
        `;
        const [rows] = await db.execute(query);
        return rows;
    }

    /**
     * Obtener registros de un equipo específico
     */
    static async getByEquipoId(equipoId) {
        const query = `
            SELECT 
                pu.id,
                pu.numero_puerto,
                pu.nombre_servicio,
                pu.estado,
                pu.fecha_deteccion,
                pu.tiempo_respuesta_ms,
                pu.banner,
                p.nombre as protocolo
            FROM protocolo_usado pu
            INNER JOIN protocolo p ON pu.protocolo_id = p.id
            WHERE pu.equipo_id = ?
            ORDER BY pu.fecha_deteccion DESC
        `;
        const [rows] = await db.execute(query, [equipoId]);
        return rows;
    }

    /**
     * Obtener actividad de las últimas 24 horas
     */
    static async getActividadReciente(horas = 24) {
        const query = `
            SELECT 
                e.hostname,
                e.direccion_ip,
                e.mac_address,
                pu.numero_puerto,
                pu.nombre_servicio,
                p.nombre as protocolo,
                pu.estado,
                pu.fecha_deteccion,
                pu.tiempo_respuesta_ms
            FROM protocolo_usado pu
            INNER JOIN equipo e ON pu.equipo_id = e.id
            INNER JOIN protocolo p ON pu.protocolo_id = p.id
            WHERE pu.fecha_deteccion >= DATE_SUB(NOW(), INTERVAL ? HOUR)
            ORDER BY pu.fecha_deteccion DESC
        `;
        const [rows] = await db.execute(query, [horas]);
        return rows;
    }

    /**
     * Obtener puertos más utilizados
     */
    static async getPuertosMasUsados(limite = 10) {
        const query = `
            SELECT 
                numero_puerto,
                nombre_servicio,
                COUNT(*) as veces_detectado,
                COUNT(DISTINCT equipo_id) as equipos_unicos
            FROM protocolo_usado
            GROUP BY numero_puerto, nombre_servicio
            ORDER BY veces_detectado DESC
            LIMIT ?
        `;
        const [rows] = await db.execute(query, [limite]);
        return rows;
    }

    /**
     * Obtener historial de un puerto específico en un equipo
     */
    static async getHistorialPuerto(equipoId, numeroPuerto) {
        const query = `
            SELECT 
                pu.fecha_deteccion,
                pu.estado,
                pu.tiempo_respuesta_ms,
                pu.banner,
                p.nombre as protocolo
            FROM protocolo_usado pu
            INNER JOIN protocolo p ON pu.protocolo_id = p.id
            WHERE pu.equipo_id = ? AND pu.numero_puerto = ?
            ORDER BY pu.fecha_deteccion DESC
            LIMIT 100
        `;
        const [rows] = await db.execute(query, [equipoId, numeroPuerto]);
        return rows;
    }

    /**
     * Eliminar registros antiguos
     */
    static async eliminarAntiguos(diasAntiguedad = 30) {
        const query = `
            DELETE FROM protocolo_usado 
            WHERE fecha_deteccion < DATE_SUB(NOW(), INTERVAL ? DAY)
        `;
        const [result] = await db.execute(query, [diasAntiguedad]);
        return result.affectedRows;
    }

    /**
     * Obtener estadísticas de puertos
     */
    static async getEstadisticasPuertos() {
        const [totalRegistros] = await db.execute(
            'SELECT COUNT(*) as total FROM protocolo_usado'
        );
        const [registrosHoy] = await db.execute(
            'SELECT COUNT(*) as total FROM protocolo_usado WHERE DATE(fecha_deteccion) = CURDATE()'
        );
        const [puertosUnicos] = await db.execute(
            'SELECT COUNT(DISTINCT numero_puerto) as total FROM protocolo_usado'
        );

        return {
            total_registros: totalRegistros[0].total,
            registros_hoy: registrosHoy[0].total,
            puertos_unicos: puertosUnicos[0].total
        };
    }

    /**
     * Eliminar puertos que no fueron detectados en el escaneo actual de un equipo
     * Si la lista está vacía, elimina todos los puertos del equipo.
     */
    static async eliminarPuertosNoDetectados(equipoId, puertosActuales) {
        if (!equipoId) return 0;

        if (!puertosActuales || puertosActuales.length === 0) {
            const [result] = await db.execute(
                `DELETE FROM protocolo_usado WHERE equipo_id = ?`,
                [equipoId]
            );
            return result.affectedRows;
        }

        const placeholders = puertosActuales.map(() => '?').join(', ');
        const params = [equipoId, ...puertosActuales];
        const [result] = await db.execute(
            `DELETE FROM protocolo_usado 
             WHERE equipo_id = ? 
               AND numero_puerto NOT IN (${placeholders})`,
            params
        );
        return result.affectedRows;
    }
}

module.exports = ProtocoloUsadoModel;
