const db = require('../config/database');

class HostModel {
    // Guardar o actualizar host
    static async saveHost(host) {
        const query = `
            INSERT INTO hosts (ip_address, hostname, mac_address) 
            VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE 
                hostname = VALUES(hostname), 
                mac_address = VALUES(mac_address),
                last_seen = CURRENT_TIMESTAMP
        `;
        
        const [result] = await db.execute(query, [
            host.ip_address,
            host.hostname || null,
            host.mac_address || null
        ]);

        // Obtener el ID del host
        if (result.insertId) {
            return result.insertId;
        } else {
            const [rows] = await db.execute(
                'SELECT id FROM hosts WHERE ip_address = ?',
                [host.ip_address]
            );
            return rows[0].id;
        }
    }

    // Obtener todos los hosts
    static async getAllHosts() {
        const query = `
            SELECT id, ip_address, hostname, mac_address, last_seen, created_at 
            FROM hosts 
            ORDER BY last_seen DESC
        `;
        const [rows] = await db.execute(query);
        return rows;
    }

    // Obtener host por IP
    static async getHostByIP(ip) {
        const query = `
            SELECT id, ip_address, hostname, mac_address, last_seen, created_at 
            FROM hosts 
            WHERE ip_address = ?
        `;
        const [rows] = await db.execute(query, [ip]);
        return rows[0] || null;
    }

    // Obtener hosts con sus puertos
    static async getAllHostsWithPorts() {
        const hosts = await this.getAllHosts();
        
        for (let host of hosts) {
            host.ports = await this.getPortsByHostId(host.id);
        }
        
        return hosts;
    }

    // Obtener puertos de un host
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

    // Eliminar hosts antiguos
    static async deleteOldHosts(daysOld) {
        const query = `
            DELETE FROM hosts 
            WHERE last_seen < DATE_SUB(NOW(), INTERVAL ? DAY)
        `;
        const [result] = await db.execute(query, [daysOld]);
        return result.affectedRows;
    }
}

module.exports = HostModel;
