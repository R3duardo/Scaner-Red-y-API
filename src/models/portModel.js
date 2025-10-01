const db = require('../config/database');

class PortModel {
    // Guardar o actualizar puerto
    static async savePort(port) {
        const query = `
            INSERT INTO ports (host_id, port_number, service_name, protocol, state) 
            VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE 
                service_name = VALUES(service_name),
                state = VALUES(state),
                last_seen = CURRENT_TIMESTAMP
        `;
        
        const [result] = await db.execute(query, [
            port.host_id,
            port.port_number,
            port.service_name || 'Unknown',
            port.protocol || 'TCP',
            port.state || 'open'
        ]);

        return result.insertId || result.affectedRows;
    }

    // Obtener todos los puertos
    static async getAllPorts() {
        const query = `
            SELECT p.*, h.ip_address 
            FROM ports p
            JOIN hosts h ON p.host_id = h.id
            ORDER BY h.ip_address, p.port_number
        `;
        const [rows] = await db.execute(query);
        return rows;
    }

    // Obtener puertos por host ID
    static async getPortsByHostId(hostId) {
        const query = `
            SELECT id, host_id, port_number, service_name, protocol, state, last_seen, created_at 
            FROM ports 
            WHERE host_id = ? 
            ORDER BY port_number
        `;
        const [rows] = await db.execute(query, [hostId]);
        return rows;
    }

    // Eliminar puertos antiguos
    static async deleteOldPorts(daysOld) {
        const query = `
            DELETE FROM ports 
            WHERE last_seen < DATE_SUB(NOW(), INTERVAL ? DAY)
        `;
        const [result] = await db.execute(query, [daysOld]);
        return result.affectedRows;
    }
}

module.exports = PortModel;
