const db = require('../config/database');

class FabricanteModel {
    /**
     * Obtener fabricante por código OUI
     */
    static async getByOUI(oui) {
        const query = `
            SELECT id, codigo_oui, nombre, descripcion
            FROM fabricante
            WHERE codigo_oui = ?
        `;
        const [rows] = await db.execute(query, [oui.toUpperCase()]);
        return rows[0] || null;
    }

    /**
     * Obtener fabricante por MAC Address (extrae OUI automáticamente)
     */
    static async getByMAC(macAddress) {
        if (!macAddress || macAddress.length < 8) return null;
        
        const oui = macAddress.substring(0, 8).toUpperCase();
        return this.getByOUI(oui);
    }

    /**
     * Obtener todos los fabricantes
     */
    static async getAll() {
        const query = `
            SELECT id, codigo_oui, nombre, descripcion, created_at
            FROM fabricante
            ORDER BY nombre
        `;
        const [rows] = await db.execute(query);
        return rows;
    }

    /**
     * Agregar nuevo fabricante
     */
    static async crear(fabricante) {
        const query = `
            INSERT INTO fabricante (codigo_oui, nombre, descripcion)
            VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE
                nombre = VALUES(nombre),
                descripcion = VALUES(descripcion)
        `;
        const [result] = await db.execute(query, [
            fabricante.codigo_oui.toUpperCase(),
            fabricante.nombre,
            fabricante.descripcion || null
        ]);
        return result.insertId || result.affectedRows;
    }

    /**
     * Buscar fabricantes por nombre
     */
    static async buscarPorNombre(nombre) {
        const query = `
            SELECT id, codigo_oui, nombre, descripcion
            FROM fabricante
            WHERE nombre LIKE ?
            ORDER BY nombre
        `;
        const [rows] = await db.execute(query, [`%${nombre}%`]);
        return rows;
    }

    /**
     * Obtener estadísticas de fabricantes detectados
     */
    static async getEstadisticas() {
        const query = `
            SELECT 
                f.nombre as fabricante,
                f.codigo_oui,
                COUNT(e.id) as cantidad_equipos,
                GROUP_CONCAT(DISTINCT e.tipo_dispositivo) as tipos_dispositivos
            FROM fabricante f
            INNER JOIN equipo e ON e.fabricante_id = f.id
            GROUP BY f.id, f.nombre, f.codigo_oui
            ORDER BY cantidad_equipos DESC
        `;
        const [rows] = await db.execute(query);
        return rows;
    }

    /**
     * Agregar múltiples fabricantes (para importación masiva de OUI)
     */
    static async agregarMultiples(fabricantes) {
        if (!fabricantes || fabricantes.length === 0) return 0;

        const values = fabricantes.map(f => [
            f.codigo_oui.toUpperCase(),
            f.nombre,
            f.descripcion || null
        ]);

        const placeholders = fabricantes.map(() => '(?, ?, ?)').join(', ');
        const flatValues = values.flat();

        const query = `
            INSERT INTO fabricante (codigo_oui, nombre, descripcion)
            VALUES ${placeholders}
            ON DUPLICATE KEY UPDATE
                nombre = VALUES(nombre),
                descripcion = VALUES(descripcion)
        `;

        const [result] = await db.execute(query, flatValues);
        return result.affectedRows;
    }
}

module.exports = FabricanteModel;

