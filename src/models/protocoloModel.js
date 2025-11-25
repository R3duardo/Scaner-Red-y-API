const db = require('../config/database');

class ProtocoloModel {
    /**
     * Obtener protocolo por nombre
     */
    static async getByNombre(nombre) {
        const query = `
            SELECT id, nombre, descripcion, puerto_por_defecto
            FROM protocolo
            WHERE nombre = ?
        `;
        const [rows] = await db.execute(query, [nombre.toUpperCase()]);
        return rows[0] || null;
    }

    /**
     * Obtener protocolo por ID
     */
    static async getById(id) {
        const query = `
            SELECT id, nombre, descripcion, puerto_por_defecto
            FROM protocolo
            WHERE id = ?
        `;
        const [rows] = await db.execute(query, [id]);
        return rows[0] || null;
    }

    /**
     * Obtener todos los protocolos
     */
    static async getAll() {
        const query = `
            SELECT id, nombre, descripcion, puerto_por_defecto, created_at
            FROM protocolo
            ORDER BY nombre
        `;
        const [rows] = await db.execute(query);
        return rows;
    }

    /**
     * Agregar nuevo protocolo
     */
    static async crear(protocolo) {
        const query = `
            INSERT INTO protocolo (nombre, descripcion, puerto_por_defecto)
            VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE
                descripcion = VALUES(descripcion),
                puerto_por_defecto = VALUES(puerto_por_defecto)
        `;
        const [result] = await db.execute(query, [
            protocolo.nombre.toUpperCase(),
            protocolo.descripcion || null,
            protocolo.puerto_por_defecto || null
        ]);
        return result.insertId || result.affectedRows;
    }

    /**
     * Obtener protocolo por puerto por defecto
     */
    static async getByPuerto(puerto) {
        const query = `
            SELECT id, nombre, descripcion, puerto_por_defecto
            FROM protocolo
            WHERE puerto_por_defecto = ?
        `;
        const [rows] = await db.execute(query, [puerto]);
        return rows[0] || null;
    }

    /**
     * Obtener ID de TCP (protocolo más común)
     */
    static async getTCPId() {
        const tcp = await this.getByNombre('TCP');
        return tcp ? tcp.id : 1;
    }

    /**
     * Obtener ID de UDP
     */
    static async getUDPId() {
        const udp = await this.getByNombre('UDP');
        return udp ? udp.id : 2;
    }

    /**
     * Obtener estadísticas de uso de protocolos
     */
    static async getEstadisticasUso() {
        const query = `
            SELECT 
                p.nombre as protocolo,
                p.descripcion,
                COUNT(pu.id) as veces_usado,
                COUNT(DISTINCT pu.equipo_id) as equipos_unicos,
                COUNT(DISTINCT pu.numero_puerto) as puertos_distintos
            FROM protocolo p
            LEFT JOIN protocolo_usado pu ON p.id = pu.protocolo_id
            GROUP BY p.id, p.nombre, p.descripcion
            ORDER BY veces_usado DESC
        `;
        const [rows] = await db.execute(query);
        return rows;
    }
}

module.exports = ProtocoloModel;

