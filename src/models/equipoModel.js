const db = require('../config/database');

class EquipoModel {
    /**
     * Guardar o actualizar equipo con validación de conflictos
     * Usa el procedimiento almacenado que valida MAC e IP
     */
    static async saveEquipo(equipo) {
        const connection = await db.getConnection();
        
        try {
            // Llamar al procedimiento almacenado que incluye validaciones
            await connection.execute(
                `CALL guardar_equipo(?, ?, ?, ?, ?, ?, @equipo_id, @resultado, @mensaje)`,
                [
                    equipo.hostname || null,
                    equipo.direccion_ip || equipo.ip_address,
                    equipo.mac_address || null,
                    equipo.sistema_operativo || null,
                    equipo.version_so || null,
                    equipo.tipo_dispositivo || null
                ]
            );

            // Obtener resultados del procedimiento
            const [results] = await connection.execute(
                'SELECT @equipo_id as equipo_id, @resultado as resultado, @mensaje as mensaje'
            );

            const result = results[0];
            
            return {
                id: result.equipo_id,
                resultado: result.resultado,
                mensaje: result.mensaje,
                success: result.resultado !== 'ERROR'
            };
        } finally {
            connection.release();
        }
    }

    /**
     * Validar que no haya conflictos de MAC e IP con otros hostnames
     */
    static async validarEquipo(hostname, direccionIP, macAddress) {
        const connection = await db.getConnection();
        
        try {
            await connection.execute(
                `CALL validar_equipo(?, ?, ?, @valido, @mensaje)`,
                [hostname, direccionIP, macAddress]
            );

            const [results] = await connection.execute(
                'SELECT @valido as valido, @mensaje as mensaje'
            );

            const result = results[0];
            
            return {
                valido: result.valido === 1,
                mensaje: result.mensaje
            };
        } finally {
            connection.release();
        }
    }

    /**
     * Obtener todos los equipos
     */
    static async getAllEquipos() {
        const query = `
            SELECT 
                e.id,
                e.hostname,
                e.direccion_ip,
                e.mac_address,
                e.sistema_operativo,
                e.version_so,
                e.tipo_dispositivo,
                e.estado,
                e.primera_deteccion,
                e.ultima_deteccion,
                f.nombre as fabricante,
                f.codigo_oui
            FROM equipo e
            LEFT JOIN fabricante f ON e.fabricante_id = f.id
            ORDER BY e.ultima_deteccion DESC
        `;
        const [rows] = await db.execute(query);
        return rows;
    }

    /**
     * Obtener equipo por IP
     */
    static async getEquipoByIP(ip) {
        const query = `
            SELECT 
                e.id,
                e.hostname,
                e.direccion_ip,
                e.mac_address,
                e.sistema_operativo,
                e.version_so,
                e.tipo_dispositivo,
                e.estado,
                e.primera_deteccion,
                e.ultima_deteccion,
                f.nombre as fabricante,
                f.codigo_oui
            FROM equipo e
            LEFT JOIN fabricante f ON e.fabricante_id = f.id
            WHERE e.direccion_ip = ?
        `;
        const [rows] = await db.execute(query, [ip]);
        return rows[0] || null;
    }

    /**
     * Obtener equipo por MAC Address
     */
    static async getEquipoByMAC(mac) {
        const query = `
            SELECT 
                e.id,
                e.hostname,
                e.direccion_ip,
                e.mac_address,
                e.sistema_operativo,
                e.version_so,
                e.tipo_dispositivo,
                e.estado,
                e.primera_deteccion,
                e.ultima_deteccion,
                f.nombre as fabricante,
                f.codigo_oui
            FROM equipo e
            LEFT JOIN fabricante f ON e.fabricante_id = f.id
            WHERE e.mac_address = ?
        `;
        const [rows] = await db.execute(query, [mac]);
        return rows[0] || null;
    }

    /**
     * Obtener equipos con sus puertos/protocolos usados
     */
    static async getAllEquiposWithPorts() {
        const equipos = await this.getAllEquipos();
        
        for (let equipo of equipos) {
            equipo.puertos = await this.getProtocolosUsadosByEquipoId(equipo.id);
        }
        
        return equipos;
    }

    /**
     * Obtener protocolos/puertos usados de un equipo
     */
    static async getProtocolosUsadosByEquipoId(equipoId) {
        const query = `
            SELECT 
                pu.id,
                pu.equipo_id,
                pu.numero_puerto,
                pu.nombre_servicio,
                pu.estado,
                pu.fecha_deteccion,
                pu.tiempo_respuesta_ms,
                pu.banner,
                p.nombre as protocolo
            FROM protocolo_usado pu
            INNER JOIN protocolo p ON pu.protocolo_id = p.id
            INNER JOIN (
                SELECT numero_puerto, MAX(fecha_deteccion) as max_fecha
                FROM protocolo_usado
                WHERE equipo_id = ?
                GROUP BY numero_puerto
            ) latest ON latest.numero_puerto = pu.numero_puerto AND latest.max_fecha = pu.fecha_deteccion
            WHERE pu.equipo_id = ?
            ORDER BY pu.numero_puerto ASC
        `;
        const [rows] = await db.execute(query, [equipoId, equipoId]);
        return rows;
    }

    /**
     * Obtener actividad reciente de un equipo (últimas 24 horas)
     */
    static async getActividadReciente(equipoId) {
        const query = `
            SELECT 
                pu.numero_puerto,
                pu.nombre_servicio,
                p.nombre as protocolo,
                pu.estado,
                pu.fecha_deteccion,
                pu.tiempo_respuesta_ms
            FROM protocolo_usado pu
            INNER JOIN protocolo p ON pu.protocolo_id = p.id
            WHERE pu.equipo_id = ?
              AND pu.fecha_deteccion >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
            ORDER BY pu.fecha_deteccion DESC
        `;
        const [rows] = await db.execute(query, [equipoId]);
        return rows;
    }

    /**
     * Marcar equipos como inactivos si no se han visto en X días
     */
    static async marcarInactivos(diasInactividad = 7) {
        const query = `
            UPDATE equipo 
            SET estado = 'inactivo' 
            WHERE ultima_deteccion < DATE_SUB(NOW(), INTERVAL ? DAY)
              AND estado = 'activo'
        `;
        const [result] = await db.execute(query, [diasInactividad]);
        return result.affectedRows;
    }

    static async marcarInactivosPorIPs(ipList) {
        if (!ipList || ipList.length === 0) return 0;

        const placeholders = ipList.map(() => '?').join(', ');
        const query = `
            UPDATE equipo
            SET estado = 'inactivo'
            WHERE direccion_ip IN (${placeholders})
              AND estado = 'activo'
        `;
        const [result] = await db.execute(query, ipList);
        return result.affectedRows;
    }

    /**
     * Buscar equipos por conflictos de IP (misma IP, diferente hostname)
     */
    static async buscarConflictosIP() {
        const query = `
            SELECT direccion_ip, COUNT(*) as count, GROUP_CONCAT(hostname) as hostnames
            FROM equipo
            WHERE hostname IS NOT NULL AND hostname != ''
            GROUP BY direccion_ip
            HAVING count > 1
        `;
        const [rows] = await db.execute(query);
        return rows;
    }

    /**
     * Buscar equipos por conflictos de MAC (misma MAC, diferente hostname)
     */
    static async buscarConflictosMAC() {
        const query = `
            SELECT mac_address, COUNT(*) as count, GROUP_CONCAT(hostname) as hostnames
            FROM equipo
            WHERE mac_address IS NOT NULL AND mac_address != ''
              AND hostname IS NOT NULL AND hostname != ''
            GROUP BY mac_address
            HAVING count > 1
        `;
        const [rows] = await db.execute(query);
        return rows;
    }

    /**
     * Obtener estadísticas generales
     */
    static async getEstadisticas() {
        const [totalEquipos] = await db.execute('SELECT COUNT(*) as total FROM equipo');
        const [equiposActivos] = await db.execute("SELECT COUNT(*) as total FROM equipo WHERE estado = 'activo'");
        const [totalPuertos] = await db.execute('SELECT COUNT(*) as total FROM protocolo_usado');
        const [fabricantes] = await db.execute(`
            SELECT f.nombre, COUNT(e.id) as cantidad
            FROM equipo e
            INNER JOIN fabricante f ON e.fabricante_id = f.id
            GROUP BY f.id, f.nombre
            ORDER BY cantidad DESC
            LIMIT 10
        `);
        const [sistemasOperativos] = await db.execute(`
            SELECT sistema_operativo, COUNT(*) as cantidad
            FROM equipo
            WHERE sistema_operativo IS NOT NULL
            GROUP BY sistema_operativo
            ORDER BY cantidad DESC
        `);

        return {
            total_equipos: totalEquipos[0].total,
            equipos_activos: equiposActivos[0].total,
            total_registros_puertos: totalPuertos[0].total,
            fabricantes_top: fabricantes,
            sistemas_operativos: sistemasOperativos
        };
    }
}

module.exports = EquipoModel;
