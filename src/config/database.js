const mysql = require('mysql2/promise');
require('dotenv').config();

// VARIABLES DE ENTONNO 
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'escaner_red',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Verificar conexión
pool.getConnection()
    .then(connection => {
        console.log('Conexión exitosa a MySQL');
        connection.release();
    })
    .catch(err => {
        console.error('Error al conectar a MySQL:', err.message);
        process.exit(1);
    });

module.exports = pool;
