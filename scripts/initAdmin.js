/**
 * Script para inicializar el usuario administrador
 * Ejecutar: node scripts/initAdmin.js
 */

const bcrypt = require('bcrypt');
const mysql = require('mysql2/promise');
require('dotenv').config();

async function initAdmin() {
    console.log('\n=== Inicializando usuario administrador ===\n');

    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'escaner_red'
    });

    try {
        // Generar hash de contraseña
        const password = 'admin123';
        const passwordHash = await bcrypt.hash(password, 10);

        // Verificar si el usuario existe
        const [existing] = await connection.execute(
            'SELECT id FROM usuario WHERE username = ?',
            ['admin']
        );

        if (existing.length > 0) {
            // Actualizar contraseña del admin existente
            await connection.execute(
                'UPDATE usuario SET password_hash = ?, nombre_completo = ?, rol = ? WHERE username = ?',
                [passwordHash, 'Administrador', 'admin', 'admin']
            );
            console.log('Usuario admin actualizado');
        } else {
            // Crear usuario admin
            const [result] = await connection.execute(
                `INSERT INTO usuario (username, password_hash, nombre_completo, rol) 
                 VALUES (?, ?, ?, ?)`,
                ['admin', passwordHash, 'Administrador', 'admin']
            );

            // Crear configuración inicial
            await connection.execute(
                'INSERT INTO configuracion_usuario (usuario_id) VALUES (?)',
                [result.insertId]
            );
        }

    } catch (error) {
        console.error('Error:', error.message);
        
        if (error.code === 'ER_NO_SUCH_TABLE') {
            // console.log('\nLas tablas de usuario no existen.');
            // console.log('Ejecuta primero: mysql -u root -p escaner_red < database_usuarios.sql\n');
        }
    } finally {
        await connection.end();
    }
}

initAdmin();

