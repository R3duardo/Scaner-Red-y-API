const { exec } = require('child_process');
const { promisify } = require('util');
const net = require('net');
const os = require('os');

const execAsync = promisify(exec);

// Puertos comunes a escanear
const COMMON_PORTS = [
    21, 22, 23, 25, 53, 80, 110, 143, 443, 445, 
    3306, 3389, 5432, 8080, 8443
];

// Mapa de servicios
const SERVICE_MAP = {
    21: 'FTP',
    22: 'SSH',
    23: 'Telnet',
    25: 'SMTP',
    53: 'DNS',
    80: 'HTTP',
    110: 'POP3',
    143: 'IMAP',
    443: 'HTTPS',
    445: 'SMB',
    3306: 'MySQL',
    3389: 'RDP',
    5432: 'PostgreSQL',
    8080: 'HTTP-Alt',
    8443: 'HTTPS-Alt'
};

class NetworkScanner {
    // Generar lista de IPs desde CIDR
    static getIPRange(cidr) {
        const [baseIP, prefixLength] = cidr.split('/');
        const prefix = parseInt(prefixLength);
        
        const ipParts = baseIP.split('.').map(Number);
        const hostBits = 32 - prefix;
        const numHosts = Math.pow(2, hostBits);
        
        const ips = [];
        const baseIPNum = (ipParts[0] << 24) + (ipParts[1] << 16) + (ipParts[2] << 8) + ipParts[3];
        
        for (let i = 1; i < numHosts - 1; i++) {
            const ipNum = baseIPNum + i;
            const ip = [
                (ipNum >>> 24) & 0xFF,
                (ipNum >>> 16) & 0xFF,
                (ipNum >>> 8) & 0xFF,
                ipNum & 0xFF
            ].join('.');
            ips.push(ip);
        }
        
        return ips;
    }

    // Verificar si un host está activo
    static async isHostAlive(ip, timeout = 2000) {
        try {
            const platform = os.platform();
            let command;

            if (platform === 'win32') {
                command = `ping -n 1 -w ${timeout} ${ip}`;
            } else {
                command = `ping -c 1 -W ${Math.ceil(timeout / 1000)} ${ip}`;
            }

            await execAsync(command);
            return true;
        } catch (error) {
            return false;
        }
    }

    // Obtener hostname
    static async getHostname(ip) {
        try {
            const { stdout } = await execAsync(`nslookup ${ip}`);
            const match = stdout.match(/name\s*=\s*([^\s]+)/i);
            return match ? match[1].replace(/\.$/, '') : null;
        } catch (error) {
            return null;
        }
    }

    // Obtener dirección MAC
    static async getMACAddress(ip) {
        try {
            const platform = os.platform();
            let command;

            if (platform === 'win32') {
                command = `arp -a ${ip}`;
            } else {
                command = `arp -n ${ip}`;
            }

            const { stdout } = await execAsync(command);
            
            // Buscar patrón MAC
            const macPattern = /([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})/;
            const match = stdout.match(macPattern);
            
            if (match) {
                // Normalizar formato XX-XX-XX-XX-XX-XX
                return match[0].replace(/:/g, '-').toUpperCase();
            }
            
            return null;
        } catch (error) {
            return null;
        }
    }

    // Escanear un puerto específico
    static async scanPort(ip, port, timeout = 2000) {
        return new Promise((resolve) => {
            const socket = new net.Socket();
            let isOpen = false;

            socket.setTimeout(timeout);

            socket.on('connect', () => {
                isOpen = true;
                socket.destroy();
                resolve({
                    port,
                    service: SERVICE_MAP[port] || 'Unknown',
                    state: 'open'
                });
            });

            socket.on('timeout', () => {
                socket.destroy();
                resolve(null);
            });

            socket.on('error', () => {
                socket.destroy();
                resolve(null);
            });

            socket.connect(port, ip);
        });
    }

    // Escanear múltiples puertos
    static async scanPorts(ip, ports = COMMON_PORTS, timeout = 2000) {
        const results = await Promise.all(
            ports.map(port => this.scanPort(ip, port, timeout))
        );
        
        return results.filter(result => result !== null);
    }

    // Escanear un host completo
    static async scanHost(ip, timeout = 2000) {
        const isAlive = await this.isHostAlive(ip, timeout);
        
        if (!isAlive) {
            return null;
        }

        const [hostname, macAddress, openPorts] = await Promise.all([
            this.getHostname(ip),
            this.getMACAddress(ip),
            this.scanPorts(ip, COMMON_PORTS, timeout)
        ]);

        return {
            ip_address: ip,
            hostname,
            mac_address: macAddress,
            open_ports: openPorts
        };
    }

    // Escanear una red completa
    static async scanNetwork(cidr, options = {}) {
        const { timeout = 2000, concurrency = 50 } = options;
        
        const ips = this.getIPRange(cidr);
        const results = [];

        console.log(`Escaneando ${ips.length} direcciones IP...`);

        // Escanear en lotes para controlar concurrencia
        for (let i = 0; i < ips.length; i += concurrency) {
            const batch = ips.slice(i, i + concurrency);
            const batchResults = await Promise.all(
                batch.map(ip => this.scanHost(ip, timeout))
            );
            
            results.push(...batchResults.filter(result => result !== null));
            
            const progress = Math.min(i + concurrency, ips.length);
            console.log(`Progreso: ${progress}/${ips.length} IPs escaneadas...`);
        }

        console.log(`Escaneo completado. ${results.length} hosts activos encontrados.`);
        return results;
    }
}

module.exports = NetworkScanner;
