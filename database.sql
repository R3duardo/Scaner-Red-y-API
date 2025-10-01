-- Crear base de datos para mysql
CREATE DATABASE IF NOT EXISTS escaner_red CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE escaner_red;

-- Tabla de hosts descubiertos
CREATE TABLE IF NOT EXISTS hosts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ip_address VARCHAR(45) NOT NULL UNIQUE,
    hostname VARCHAR(255),
    mac_address VARCHAR(17),
    last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ip (ip_address),
    INDEX idx_last_seen (last_seen)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla de puertos abiertos
CREATE TABLE IF NOT EXISTS ports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    host_id INT NOT NULL,
    port_number INT NOT NULL,
    service_name VARCHAR(100),
    protocol VARCHAR(10) DEFAULT 'TCP',
    state VARCHAR(20) DEFAULT 'open',
    last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (host_id) REFERENCES hosts(id) ON DELETE CASCADE,
    UNIQUE KEY unique_host_port (host_id, port_number),
    INDEX idx_port (port_number),
    INDEX idx_host_id (host_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Vista para consultas combinadas
CREATE OR REPLACE VIEW host_details AS
SELECT 
    h.id,
    h.ip_address,
    h.hostname,
    h.mac_address,
    h.last_seen,
    COUNT(p.id) as open_ports_count
FROM hosts h
LEFT JOIN ports p ON h.id = p.host_id
GROUP BY h.id, h.ip_address, h.hostname, h.mac_address, h.last_seen;

-- Procedimiento almacenado para limpiar registros antiguo
DELIMITER //
CREATE PROCEDURE clean_old_records(IN days_old INT)
BEGIN
    DELETE FROM hosts WHERE last_seen < DATE_SUB(NOW(), INTERVAL days_old DAY);
END //
DELIMITER ;
