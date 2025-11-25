const { exec } = require('child_process');
const { promisify } = require('util');
const net = require('net');
const os = require('os');

const execAsync = promisify(exec);

// Puertos comunes a escanear
const COMMON_PORTS = [
    21, 22, 23, 25, 53, 67, 68, 69, 80, 110, 123, 137, 138, 139, 143, 161, 162,
    443, 445, 500, 514, 520, 1433, 1434, 3306, 3389, 5432, 5900, 8080, 8443
];

// Mapa de servicios con protocolo
const SERVICE_MAP = {
    21: { service: 'FTP', protocol: 'TCP' },
    22: { service: 'SSH', protocol: 'TCP' },
    23: { service: 'Telnet', protocol: 'TCP' },
    25: { service: 'SMTP', protocol: 'TCP' },
    53: { service: 'DNS', protocol: 'TCP/UDP' },
    67: { service: 'DHCP Server', protocol: 'UDP' },
    68: { service: 'DHCP Client', protocol: 'UDP' },
    69: { service: 'TFTP', protocol: 'UDP' },
    80: { service: 'HTTP', protocol: 'TCP' },
    110: { service: 'POP3', protocol: 'TCP' },
    123: { service: 'NTP', protocol: 'UDP' },
    137: { service: 'NetBIOS Name', protocol: 'UDP' },
    138: { service: 'NetBIOS Datagram', protocol: 'UDP' },
    139: { service: 'NetBIOS Session', protocol: 'TCP' },
    143: { service: 'IMAP', protocol: 'TCP' },
    161: { service: 'SNMP', protocol: 'UDP' },
    162: { service: 'SNMP Trap', protocol: 'UDP' },
    443: { service: 'HTTPS', protocol: 'TCP' },
    445: { service: 'SMB', protocol: 'TCP' },
    500: { service: 'IKE/IPSec', protocol: 'UDP' },
    514: { service: 'Syslog', protocol: 'UDP' },
    520: { service: 'RIP', protocol: 'UDP' },
    1433: { service: 'MSSQL', protocol: 'TCP' },
    1434: { service: 'MSSQL Browser', protocol: 'UDP' },
    3306: { service: 'MySQL', protocol: 'TCP' },
    3389: { service: 'RDP', protocol: 'TCP' },
    5432: { service: 'PostgreSQL', protocol: 'TCP' },
    5900: { service: 'VNC', protocol: 'TCP' },
    8080: { service: 'HTTP-Alt', protocol: 'TCP' },
    8443: { service: 'HTTPS-Alt', protocol: 'TCP' }
};

// Función para obtener info de un puerto
function getPortInfo(port) {
    const info = SERVICE_MAP[port];
    if (info) {
        return info;
    }
    // Puertos bien conocidos (1-1023) generalmente TCP
    // Pero algunos son UDP
    return { service: 'Unknown', protocol: 'TCP' };
}

// Base de datos OUI de fabricantes comunes
const OUI_DATABASE = {
    '00-00-0C': 'Cisco Systems',
    '00-1A-2B': 'Ayecom Technology',
    '00-50-56': 'VMware',
    '08-00-27': 'Oracle VirtualBox',
    '00-0C-29': 'VMware',
    '00-15-5D': 'Microsoft Hyper-V',
    '00-1B-21': 'Intel Corporate',
    '00-1E-68': 'Quanta Computer',
    '00-23-24': 'G-PRO Computer',
    '00-24-D7': 'Intel Corporate',
    '00-26-B9': 'Dell',
    '00-50-B6': 'Good Way',
    '3C-D9-2B': 'Hewlett Packard',
    'AC-DE-48': 'Apple',
    'DC-A6-32': 'Raspberry Pi Foundation',
    'B8-27-EB': 'Raspberry Pi Foundation',
    '00-1A-11': 'Google',
    'F4-F5-D8': 'Google',
    '44-07-0B': 'Google',
    'E8-6F-38': 'Amazon Technologies',
    'A4-08-EA': 'Murata Manufacturing',
    'CC-50-E3': 'Amazon Technologies',
    '00-14-22': 'Dell',
    '00-21-9B': 'Dell',
    '00-1D-09': 'Dell',
    '00-1C-C0': 'Intel Corporate',
    '00-1F-3B': 'Intel Corporate',
    '00-22-FB': 'Intel Corporate',
    '00-24-D6': 'Intel Corporate',
    '00-26-C6': 'Intel Corporate',
    '00-27-10': 'Intel Corporate',
    '4C-72-B9': 'Pegatron',
    '70-54-D2': 'Pegatron',
    '00-16-17': 'MSI',
    '00-10-B5': 'Accton Technology',
    '00-17-31': 'ASUSTek Computer',
    '00-1A-92': 'ASUSTek Computer',
    '00-1E-8C': 'ASUSTek Computer',
    '00-22-15': 'ASUSTek Computer',
    '00-23-54': 'ASUSTek Computer',
    '00-24-8C': 'ASUSTek Computer',
    '00-26-18': 'ASUSTek Computer',
    '00-18-F3': 'ASUSTek Computer',
    '00-1D-60': 'ASUSTek Computer',
    '00-E0-18': 'ASUSTek Computer',
    'D4-3D-7E': 'Micro-Star',
    '00-1C-25': 'Hon Hai Precision (Foxconn)',
    '00-22-68': 'Hon Hai Precision (Foxconn)',
    '00-24-2C': 'Hon Hai Precision (Foxconn)',
    '00-26-22': 'Compal Electronics',
    '00-21-00': 'Gemtek Technology',
    '00-1B-9E': 'ASIX Electronics',
    '00-17-3F': 'Belkin International',
    '00-1C-DF': 'Belkin International',
    '94-10-3E': 'Belkin International',
    'C0-56-27': 'Belkin International',
    '00-14-BF': 'Cisco-Linksys',
    '00-18-39': 'Cisco-Linksys',
    '00-1A-70': 'Cisco-Linksys',
    '00-1C-10': 'Cisco-Linksys',
    '00-1D-7E': 'Cisco-Linksys',
    '00-1E-E5': 'Cisco-Linksys',
    '00-21-29': 'Cisco-Linksys',
    '00-22-6B': 'Cisco-Linksys',
    '00-23-69': 'Cisco-Linksys',
    '00-25-9C': 'Cisco-Linksys',
    'E8-9D-87': 'TP-Link',
    '00-23-CD': 'TP-Link',
    '64-66-B3': 'TP-Link',
    '94-0C-6D': 'TP-Link',
    'F4-F2-6D': 'TP-Link',
    '50-C7-BF': 'TP-Link',
    '00-1F-A4': 'D-Link',
    '00-22-B0': 'D-Link',
    '00-24-01': 'D-Link',
    '00-26-5A': 'D-Link',
    '1C-7E-E5': 'D-Link',
    '00-18-4D': 'Netgear',
    '00-1B-2F': 'Netgear',
    '00-1E-2A': 'Netgear',
    '00-1F-33': 'Netgear',
    '00-22-3F': 'Netgear',
    '00-24-B2': 'Netgear',
    '00-26-F2': 'Netgear',
    '20-4E-7F': 'Netgear',
    '04-A1-51': 'Netgear',
    'F8-1A-67': 'TP-Link',
    '28-6C-07': 'Xiaomi',
    '00-9E-C8': 'Xiaomi',
    '58-44-98': 'Xiaomi',
    '64-09-80': 'Xiaomi',
    '74-23-44': 'Xiaomi',
    '7C-1D-D9': 'Xiaomi',
    '8C-BE-BE': 'Xiaomi',
    'A4-77-33': 'Huawei',
    '00-25-9E': 'Huawei',
    '00-E0-FC': 'Huawei',
    '20-2B-C1': 'Huawei',
    '24-69-A5': 'Huawei',
    '28-31-52': 'Huawei',
    '00-1A-A0': 'Dell',
    '00-1E-4F': 'Dell',
    '00-21-70': 'Dell',
    '00-22-19': 'Dell',
    '00-23-AE': 'Dell',
    '00-24-E8': 'Dell',
    '00-25-64': 'Dell',
    '14-FE-B5': 'Dell',
    '18-A9-9B': 'Dell',
    '18-DB-F2': 'Dell',
    '1C-40-24': 'Dell',
    '24-B6-FD': 'Dell',
    '00-17-A4': 'Hewlett-Packard',
    '00-1A-4B': 'Hewlett-Packard',
    '00-1B-78': 'Hewlett-Packard',
    '00-1C-C4': 'Hewlett-Packard',
    '00-1E-0B': 'Hewlett-Packard',
    '00-1F-29': 'Hewlett-Packard',
    '00-21-5A': 'Hewlett-Packard',
    '00-22-64': 'Hewlett-Packard',
    '00-23-7D': 'Hewlett-Packard',
    '00-24-81': 'Hewlett-Packard',
    '00-25-B3': 'Hewlett-Packard',
    '00-26-55': 'Hewlett-Packard',
    '08-00-09': 'Hewlett-Packard',
    '10-1F-74': 'Hewlett-Packard',
    '00-04-AC': 'IBM',
    '00-09-6B': 'IBM',
    '00-0D-60': 'IBM',
    '00-11-25': 'IBM',
    '00-14-5E': 'IBM',
    '00-17-EF': 'IBM',
    '00-1A-64': 'IBM',
    '00-03-BA': 'Sun Microsystems',
    '00-14-4F': 'Oracle',
    '00-21-F6': 'Oracle',
    '00-25-90': 'Super Micro Computer',
    '00-30-48': 'Super Micro Computer',
    '00-0B-46': 'Cisco Systems',
    '00-0E-38': 'Cisco Systems',
    '00-0E-84': 'Cisco Systems',
    '00-12-00': 'Cisco Systems',
    '00-13-7F': 'Cisco Systems',
    '00-15-2B': 'Cisco Systems',
    '00-15-63': 'Cisco Systems',
    '00-16-47': 'Cisco Systems',
    '00-16-C8': 'Cisco Systems',
    '00-17-0F': 'Cisco Systems',
    '00-17-94': 'Cisco Systems',
    '00-18-18': 'Cisco Systems',
    '00-18-74': 'Cisco Systems',
    '00-19-06': 'Cisco Systems',
    '00-19-55': 'Cisco Systems',
    '00-1A-2F': 'Cisco Systems',
    '00-1A-6C': 'Cisco Systems',
    '00-1A-A1': 'Cisco Systems',
    '00-1B-0D': 'Cisco Systems',
    '00-1B-54': 'Cisco Systems',
    '00-1C-0E': 'Cisco Systems',
    '00-1C-57': 'Cisco Systems',
    '00-1D-45': 'Cisco Systems',
    '00-1D-70': 'Cisco Systems',
    '00-1E-13': 'Cisco Systems',
    '00-1E-4A': 'Cisco Systems',
    '00-1E-79': 'Cisco Systems',
    '00-1E-BD': 'Cisco Systems',
    '00-1E-F7': 'Cisco Systems',
    '00-1F-6C': 'Cisco Systems',
    '00-1F-9D': 'Cisco Systems',
    '00-1F-C9': 'Cisco Systems',
    '00-21-1B': 'Cisco Systems',
    '00-21-55': 'Cisco Systems',
    '00-21-A0': 'Cisco Systems',
    '00-21-D7': 'Cisco Systems',
    '00-22-0C': 'Cisco Systems',
    '00-22-55': 'Cisco Systems',
    '00-22-90': 'Cisco Systems',
    '00-22-BD': 'Cisco Systems',
    '00-23-04': 'Cisco Systems',
    '00-23-33': 'Cisco Systems',
    '00-23-5E': 'Cisco Systems',
    '00-23-AB': 'Cisco Systems',
    '00-23-EA': 'Cisco Systems',
    '00-24-13': 'Cisco Systems',
    '00-24-50': 'Cisco Systems',
    '00-24-97': 'Cisco Systems',
    '00-24-C4': 'Cisco Systems',
    '00-25-45': 'Cisco Systems',
    '00-25-83': 'Cisco Systems',
    '00-25-B4': 'Cisco Systems',
    '00-26-0A': 'Cisco Systems',
    '00-26-51': 'Cisco Systems',
    '00-26-98': 'Cisco Systems',
    '00-26-CB': 'Cisco Systems',
    '00-27-0D': 'Cisco Systems',
    '00-03-93': 'Apple',
    '00-05-02': 'Apple',
    '00-0A-27': 'Apple',
    '00-0A-95': 'Apple',
    '00-0D-93': 'Apple',
    '00-11-24': 'Apple',
    '00-14-51': 'Apple',
    '00-16-CB': 'Apple',
    '00-17-F2': 'Apple',
    '00-19-E3': 'Apple',
    '00-1B-63': 'Apple',
    '00-1C-B3': 'Apple',
    '00-1D-4F': 'Apple',
    '00-1E-52': 'Apple',
    '00-1E-C2': 'Apple',
    '00-1F-5B': 'Apple',
    '00-1F-F3': 'Apple',
    '00-21-E9': 'Apple',
    '00-22-41': 'Apple',
    '00-23-12': 'Apple',
    '00-23-32': 'Apple',
    '00-23-6C': 'Apple',
    '00-23-DF': 'Apple',
    '00-24-36': 'Apple',
    '00-25-00': 'Apple',
    '00-25-4B': 'Apple',
    '00-25-BC': 'Apple',
    '00-26-08': 'Apple',
    '00-26-4A': 'Apple',
    '00-26-B0': 'Apple',
    '00-26-BB': 'Apple',
    '04-0C-CE': 'Apple',
    '04-15-52': 'Apple',
    '04-1E-64': 'Apple',
    '04-26-65': 'Apple',
    '04-54-53': 'Apple',
    '10-40-F3': 'Apple',
    '10-93-E9': 'Apple',
    '10-9A-DD': 'Apple',
    '10-DD-B1': 'Apple',
    '14-10-9F': 'Apple',
    '14-5A-05': 'Apple',
    '14-8F-C6': 'Apple',
    '14-99-E2': 'Apple',
    '18-20-32': 'Apple',
    '18-34-51': 'Apple',
    '18-9E-FC': 'Apple',
    '18-AF-61': 'Apple',
    '18-AF-8F': 'Apple',
    '18-E7-F4': 'Apple',
    '18-EE-69': 'Apple',
    '1C-1A-C0': 'Apple',
    '1C-36-BB': 'Apple',
    '1C-5C-F2': 'Apple',
    '1C-E6-2B': 'Apple',
    '20-7D-74': 'Apple',
    '20-9B-CD': 'Apple',
    '20-AB-37': 'Apple',
    '20-C9-D0': 'Apple',
    '24-A0-74': 'Apple',
    '24-A2-E1': 'Apple',
    '24-AB-81': 'Apple',
    '24-E3-14': 'Apple',
    '24-F0-94': 'Apple',
    '28-0B-5C': 'Apple',
    '28-37-37': 'Apple',
    '28-5A-EB': 'Apple',
    '28-6A-B8': 'Apple',
    '28-6A-BA': 'Apple',
    '28-CF-DA': 'Apple',
    '28-CF-E9': 'Apple',
    '28-E0-2C': 'Apple',
    '28-E7-CF': 'Apple',
    '28-ED-6A': 'Apple',
    '2C-1F-23': 'Apple',
    '2C-B4-3A': 'Apple',
    '2C-BE-08': 'Apple',
    '2C-F0-EE': 'Apple',
    '30-10-E4': 'Apple',
    '30-35-AD': 'Apple',
    '30-63-6B': 'Apple',
    '30-90-AB': 'Apple',
    '30-F7-C5': 'Apple',
    '34-08-BC': 'Apple',
    '34-12-98': 'Apple',
    '34-15-9E': 'Apple',
    '34-36-3B': 'Apple',
    '34-51-C9': 'Apple',
    '34-A3-95': 'Apple',
    '34-AB-37': 'Apple',
    '34-C0-59': 'Apple',
    '34-E2-FD': 'Apple',
    '38-0F-4A': 'Apple',
    '38-48-4C': 'Apple',
    '38-66-F0': 'Apple',
    '38-71-DE': 'Apple',
    '38-B5-4D': 'Apple',
    '38-C9-86': 'Apple',
    '38-CA-DA': 'Apple',
    '3C-07-54': 'Apple',
    '3C-15-C2': 'Apple',
    '3C-AB-8E': 'Apple',
    '3C-D0-F8': 'Apple',
    '3C-E0-72': 'Apple',
    '40-30-04': 'Apple',
    '40-33-1A': 'Apple',
    '40-3C-FC': 'Apple',
    '40-4D-7F': 'Apple',
    '40-6C-8F': 'Apple',
    '40-A6-D9': 'Apple',
    '40-B3-95': 'Apple',
    '40-CB-C0': 'Apple',
    '40-D3-2D': 'Apple',
    '44-2A-60': 'Apple',
    '44-4C-0C': 'Apple',
    '44-D8-84': 'Apple',
    '44-FB-42': 'Apple',
    '48-43-7C': 'Apple',
    '48-4B-AA': 'Apple',
    '48-60-BC': 'Apple',
    '48-74-6E': 'Apple',
    '48-A1-95': 'Apple',
    '48-BF-6B': 'Apple',
    '48-D7-05': 'Apple',
    '48-E9-F1': 'Apple',
    '4C-32-75': 'Apple',
    '4C-57-CA': 'Apple',
    '4C-74-03': 'Apple',
    '4C-7C-5F': 'Apple',
    '4C-8D-79': 'Apple',
    '4C-B1-99': 'Apple',
    '50-32-75': 'Apple',
    '50-7A-55': 'Apple',
    '50-BC-96': 'Apple',
    '50-EA-D6': 'Apple',
    '54-26-96': 'Apple',
    '54-4E-90': 'Apple',
    '54-72-4F': 'Apple',
    '54-9F-13': 'Apple',
    '54-AE-27': 'Apple',
    '54-E4-3A': 'Apple',
    '54-EA-A8': 'Apple',
    '58-1F-AA': 'Apple',
    '58-40-4E': 'Apple',
    '58-55-CA': 'Apple',
    '58-7F-57': 'Apple',
    '58-B0-35': 'Apple',
    '5C-59-48': 'Apple',
    '5C-8D-4E': 'Apple',
    '5C-95-AE': 'Apple',
    '5C-97-F3': 'Apple',
    '5C-F5-DA': 'Apple',
    '5C-F7-E6': 'Apple',
    '5C-F9-38': 'Apple',
    '60-03-08': 'Apple',
    '60-33-4B': 'Apple',
    '60-69-44': 'Apple',
    '60-92-17': 'Apple',
    '60-9A-C1': 'Apple',
    '60-C5-47': 'Apple',
    '60-D9-C7': 'Apple',
    '60-F4-45': 'Apple',
    '60-F8-1D': 'Apple',
    '60-FA-CD': 'Apple',
    '60-FE-C5': 'Apple',
    '64-20-0C': 'Apple',
    '64-4B-F0': 'Apple',
    '64-70-33': 'Apple',
    '64-76-BA': 'Apple',
    '64-9A-BE': 'Apple',
    '64-A3-CB': 'Apple',
    '64-B0-A6': 'Apple',
    '64-B9-E8': 'Apple',
    '64-E6-82': 'Apple',
    '68-09-27': 'Apple',
    '68-5B-35': 'Apple',
    '68-64-4B': 'Apple',
    '68-96-7B': 'Apple',
    '68-9C-70': 'Apple',
    '68-A8-6D': 'Apple',
    '68-AB-1E': 'Apple',
    '68-AE-20': 'Apple',
    '68-D9-3C': 'Apple',
    '68-DB-CA': 'Apple',
    '68-FB-7E': 'Apple',
    '6C-19-C0': 'Apple',
    '6C-3E-6D': 'Apple',
    '6C-40-08': 'Apple',
    '6C-70-9F': 'Apple',
    '6C-72-E7': 'Apple',
    '6C-94-F8': 'Apple',
    '6C-96-CF': 'Apple',
    '6C-AB-31': 'Apple',
    '6C-C2-6B': 'Apple',
    '70-11-24': 'Apple',
    '70-3E-AC': 'Apple',
    '70-56-81': 'Apple',
    '70-73-CB': 'Apple',
    '70-81-EB': 'Apple',
    '70-A2-B3': 'Apple',
    '70-CD-60': 'Apple',
    '70-DE-E2': 'Apple',
    '70-E7-2C': 'Apple',
    '70-EC-E4': 'Apple',
    '70-F0-87': 'Apple',
    '74-1B-B2': 'Apple',
    '74-E1-B6': 'Apple',
    '74-E2-F5': 'Apple',
    '78-31-C1': 'Apple',
    '78-3A-84': 'Apple',
    '78-4F-43': 'Apple',
    '78-6C-1C': 'Apple',
    '78-7B-8A': 'Apple',
    '78-88-6D': 'Apple',
    '78-9F-70': 'Apple',
    '78-A3-E4': 'Apple',
    '78-CA-39': 'Apple',
    '78-D7-5F': 'Apple',
    '78-FD-94': 'Apple',
    '7C-01-91': 'Apple',
    '7C-04-D0': 'Apple',
    '7C-11-BE': 'Apple',
    '7C-50-49': 'Apple',
    '7C-6D-62': 'Apple',
    '7C-C3-A1': 'Apple',
    '7C-C5-37': 'Apple',
    '7C-D1-C3': 'Apple',
    '7C-F0-5F': 'Apple',
    '7C-FA-DF': 'Apple',
    '80-00-6E': 'Apple',
    '80-49-71': 'Apple',
    '80-82-23': 'Apple',
    '80-92-9F': 'Apple',
    '80-B0-3D': 'Apple',
    '80-E6-50': 'Apple',
    '80-EA-96': 'Apple',
    '84-29-99': 'Apple',
    '84-38-35': 'Apple',
    '84-78-8B': 'Apple',
    '84-85-06': 'Apple',
    '84-89-AD': 'Apple',
    '84-8E-0C': 'Apple',
    '84-A1-34': 'Apple',
    '84-B1-53': 'Apple',
    '84-FC-AC': 'Apple',
    '84-FC-FE': 'Apple',
    '88-1F-A1': 'Apple',
    '88-53-95': 'Apple',
    '88-63-DF': 'Apple',
    '88-66-A5': 'Apple',
    '88-6B-6E': 'Apple',
    '88-AE-1D': 'Apple',
    '88-C6-63': 'Apple',
    '88-CB-87': 'Apple',
    '88-E8-7F': 'Apple',
    '8C-00-6D': 'Apple',
    '8C-29-37': 'Apple',
    '8C-2D-AA': 'Apple',
    '8C-58-77': 'Apple',
    '8C-7B-9D': 'Apple',
    '8C-7C-92': 'Apple',
    '8C-85-90': 'Apple',
    '8C-8E-F2': 'Apple',
    '8C-FA-BA': 'Apple',
    '90-27-E4': 'Apple',
    '90-3C-92': 'Apple',
    '90-72-40': 'Apple',
    '90-84-0D': 'Apple',
    '90-8D-6C': 'Apple',
    '90-B0-ED': 'Apple',
    '90-B2-1F': 'Apple',
    '90-B9-31': 'Apple',
    '90-C1-C6': 'Apple',
    '90-FD-61': 'Apple',
    '94-94-26': 'Apple',
    '94-BF-2D': 'Apple',
    '94-E9-6A': 'Apple',
    '94-F6-A3': 'Apple',
    '98-01-A7': 'Apple',
    '98-03-D8': 'Apple',
    '98-10-E8': 'Apple',
    '98-5A-EB': 'Apple',
    '98-9E-63': 'Apple',
    '98-B8-E3': 'Apple',
    '98-D6-BB': 'Apple',
    '98-E0-D9': 'Apple',
    '98-F0-AB': 'Apple',
    '98-FE-94': 'Apple',
    '9C-04-EB': 'Apple',
    '9C-20-7B': 'Apple',
    '9C-35-EB': 'Apple',
    '9C-4F-DA': 'Apple',
    '9C-8B-A0': 'Apple',
    '9C-AD-EF': 'Apple',
    '9C-F3-87': 'Apple',
    '9C-FC-01': 'Apple',
    'A0-18-28': 'Apple',
    'A0-3B-E3': 'Apple',
    'A0-4E-A7': 'Apple',
    'A0-D7-95': 'Apple',
    'A0-ED-CD': 'Apple',
    'A0-F4-50': 'Apple',
    'A0-99-9B': 'Apple',
    'A4-5E-60': 'Apple',
    'A4-67-06': 'Apple',
    'A4-B1-97': 'Apple',
    'A4-B8-05': 'Apple',
    'A4-C3-61': 'Apple',
    'A4-D1-8C': 'Apple',
    'A4-D1-D2': 'Apple',
    'A4-D9-31': 'Apple',
    'A4-E9-75': 'Apple',
    'A4-F1-E8': 'Apple',
    'A8-20-66': 'Apple',
    'A8-5B-78': 'Apple',
    'A8-66-7F': 'Apple',
    'A8-86-DD': 'Apple',
    'A8-88-08': 'Apple',
    'A8-8E-24': 'Apple',
    'A8-96-8A': 'Apple',
    'A8-BB-CF': 'Apple',
    'A8-FA-D8': 'Apple',
    'AC-29-3A': 'Apple',
    'AC-3C-0B': 'Apple',
    'AC-61-EA': 'Apple',
    'AC-7F-3E': 'Apple',
    'AC-87-A3': 'Apple',
    'AC-BC-32': 'Apple',
    'AC-CF-5C': 'Apple',
    'AC-E4-B5': 'Apple',
    'AC-FD-CE': 'Apple',
    'B0-19-C6': 'Apple',
    'B0-34-95': 'Apple',
    'B0-48-1A': 'Apple',
    'B0-65-BD': 'Apple',
    'B0-70-2D': 'Apple',
    'B0-9F-BA': 'Apple',
    'B4-18-D1': 'Apple',
    'B4-4B-D2': 'Apple',
    'B4-8B-19': 'Apple',
    'B4-9C-DF': 'Apple',
    'B4-F0-AB': 'Apple',
    'B4-F6-1C': 'Apple',
    'B8-09-8A': 'Apple',
    'B8-17-C2': 'Apple',
    'B8-41-A4': 'Apple',
    'B8-44-D9': 'Apple',
    'B8-53-AC': 'Apple',
    'B8-63-4D': 'Apple',
    'B8-78-2E': 'Apple',
    'B8-8D-12': 'Apple',
    'B8-C1-11': 'Apple',
    'B8-C7-5D': 'Apple',
    'B8-E8-56': 'Apple',
    'B8-F6-B1': 'Apple',
    'B8-FF-61': 'Apple',
    'BC-3B-AF': 'Apple',
    'BC-4C-C4': 'Apple',
    'BC-52-B7': 'Apple',
    'BC-54-36': 'Apple',
    'BC-67-78': 'Apple',
    'BC-6C-21': 'Apple',
    'BC-92-6B': 'Apple',
    'BC-A9-20': 'Apple',
    'BC-EC-5D': 'Apple',
    'BC-FE-D9': 'Apple',
    'C0-1A-DA': 'Apple',
    'C0-63-94': 'Apple',
    'C0-84-7A': 'Apple',
    'C0-9F-42': 'Apple',
    'C0-A5-3E': 'Apple',
    'C0-CC-F8': 'Apple',
    'C0-CE-CD': 'Apple',
    'C0-D0-12': 'Apple',
    'C0-F2-FB': 'Apple',
    'C4-2C-03': 'Apple',
    'C4-B3-01': 'Apple',
    'C8-1E-E7': 'Apple',
    'C8-2A-14': 'Apple',
    'C8-33-4B': 'Apple',
    'C8-3C-85': 'Apple',
    'C8-69-CD': 'Apple',
    'C8-6F-1D': 'Apple',
    'C8-85-50': 'Apple',
    'C8-B5-B7': 'Apple',
    'C8-BC-C8': 'Apple',
    'C8-D0-83': 'Apple',
    'C8-E0-EB': 'Apple',
    'C8-F6-50': 'Apple',
    'CC-08-8D': 'Apple',
    'CC-20-E8': 'Apple',
    'CC-25-EF': 'Apple',
    'CC-29-F5': 'Apple',
    'CC-44-63': 'Apple',
    'CC-78-5F': 'Apple',
    'CC-C7-60': 'Apple',
    'D0-03-4B': 'Apple',
    'D0-23-DB': 'Apple',
    'D0-25-98': 'Apple',
    'D0-33-11': 'Apple',
    'D0-4F-7E': 'Apple',
    'D0-81-7A': 'Apple',
    'D0-A6-37': 'Apple',
    'D0-C5-F3': 'Apple',
    'D0-E1-40': 'Apple',
    'D4-61-9D': 'Apple',
    'D4-9A-20': 'Apple',
    'D4-DC-CD': 'Apple',
    'D4-F4-6F': 'Apple',
    'D8-00-4D': 'Apple',
    'D8-1D-72': 'Apple',
    'D8-30-62': 'Apple',
    'D8-8F-76': 'Apple',
    'D8-96-95': 'Apple',
    'D8-9E-3F': 'Apple',
    'D8-A2-5E': 'Apple',
    'D8-BB-2C': 'Apple',
    'D8-CF-9C': 'Apple',
    'D8-D1-CB': 'Apple',
    'DC-0C-5C': 'Apple',
    'DC-2B-2A': 'Apple',
    'DC-2B-61': 'Apple',
    'DC-37-14': 'Apple',
    'DC-41-5F': 'Apple',
    'DC-56-E7': 'Apple',
    'DC-86-D8': 'Apple',
    'DC-9B-9C': 'Apple',
    'E0-5F-45': 'Apple',
    'E0-66-78': 'Apple',
    'E0-6F-B5': 'Apple',
    'E0-AC-CB': 'Apple',
    'E0-B5-2D': 'Apple',
    'E0-B9-BA': 'Apple',
    'E0-C7-67': 'Apple',
    'E0-C9-7A': 'Apple',
    'E0-F5-C6': 'Apple',
    'E0-F8-47': 'Apple',
    'E4-25-E7': 'Apple',
    'E4-2B-34': 'Apple',
    'E4-8B-7F': 'Apple',
    'E4-98-D6': 'Apple',
    'E4-9A-79': 'Apple',
    'E4-B2-FB': 'Apple',
    'E4-C6-3D': 'Apple',
    'E4-CE-8F': 'Apple',
    'E4-E0-A6': 'Apple',
    'E4-E4-AB': 'Apple',
    'E8-04-0B': 'Apple',
    'E8-06-88': 'Apple',
    'E8-40-F2': 'Apple',
    'E8-80-2E': 'Apple',
    'E8-8D-28': 'Apple',
    'E8-B2-AC': 'Apple',
    'EC-35-86': 'Apple',
    'EC-85-2F': 'Apple',
    'F0-18-98': 'Apple',
    'F0-24-75': 'Apple',
    'F0-4F-7C': 'Apple',
    'F0-5B-7B': 'Apple',
    'F0-79-59': 'Apple',
    'F0-98-9D': 'Apple',
    'F0-99-BF': 'Apple',
    'F0-B0-E7': 'Apple',
    'F0-C1-F1': 'Apple',
    'F0-CB-A1': 'Apple',
    'F0-D1-A9': 'Apple',
    'F0-DB-E2': 'Apple',
    'F0-DC-E2': 'Apple',
    'F0-F6-1C': 'Apple',
    'F4-0F-24': 'Apple',
    'F4-1B-A1': 'Apple',
    'F4-37-B7': 'Apple',
    'F4-5C-89': 'Apple',
    'F4-5C-89': 'Apple',
    'F4-F1-5A': 'Apple',
    'F8-1E-DF': 'Apple',
    'F8-27-93': 'Apple',
    'F8-62-14': 'Apple',
    'FC-25-3F': 'Apple',
    'FC-D8-48': 'Apple',
    'FC-E9-98': 'Apple',
    'FC-FC-48': 'Apple',
    '00-17-88': 'Philips Lighting',
    'EC-B5-FA': 'Philips Lighting',
    '00-1F-E1': 'Hon Hai Precision (Foxconn)',
    '00-25-56': 'Hon Hai Precision (Foxconn)',
    '00-26-5E': 'Hon Hai Precision (Foxconn)',
    '00-16-EA': 'Intel Corporate',
    '00-18-DE': 'Intel Corporate',
    '00-19-D1': 'Intel Corporate',
    '00-1B-77': 'Intel Corporate',
    '00-1C-BF': 'Intel Corporate',
    '00-1D-E0': 'Intel Corporate',
    '00-1E-64': 'Intel Corporate',
    '00-1E-65': 'Intel Corporate',
    '00-1E-67': 'Intel Corporate',
    '00-1F-3A': 'Intel Corporate',
    '00-1F-3C': 'Intel Corporate',
    '00-20-E0': 'Intel Corporate',
    '00-21-5C': 'Intel Corporate',
    '00-21-5D': 'Intel Corporate',
    '00-21-6A': 'Intel Corporate',
    '00-21-6B': 'Intel Corporate',
    '00-22-FA': 'Intel Corporate',
    '00-22-FB': 'Intel Corporate',
    '00-23-14': 'Intel Corporate',
    '00-23-15': 'Intel Corporate',
    '00-24-D6': 'Intel Corporate',
    '00-24-D7': 'Intel Corporate',
    '00-26-C6': 'Intel Corporate',
    '00-26-C7': 'Intel Corporate',
    '00-27-10': 'Intel Corporate',
    '00-AA-00': 'Intel Corporate',
    '00-AA-01': 'Intel Corporate',
    '00-AA-02': 'Intel Corporate',
    '00-D0-B7': 'Intel Corporate',
    '10-02-B5': 'Intel Corporate',
    '28-B2-BD': 'Intel Corporate',
    '34-02-86': 'Intel Corporate',
    '34-13-E8': 'Intel Corporate',
    '34-E6-AD': 'Intel Corporate',
    '3C-A9-F4': 'Intel Corporate',
    '40-25-C2': 'Intel Corporate',
    '40-A3-CC': 'Intel Corporate',
    '4C-34-88': 'Intel Corporate',
    '4C-80-93': 'Intel Corporate',
    '5C-51-4F': 'Intel Corporate',
    '5C-AC-4C': 'Intel Corporate',
    '5C-C5-D4': 'Intel Corporate',
    '60-6C-66': 'Intel Corporate',
    '60-D8-19': 'Intel Corporate',
    '64-80-99': 'Intel Corporate',
    '64-D4-DA': 'Intel Corporate',
    '68-05-CA': 'Intel Corporate',
    '68-17-29': 'Intel Corporate',
    '6C-29-95': 'Intel Corporate',
    '6C-88-14': 'Intel Corporate',
    '70-1A-04': 'Intel Corporate',
    '74-E5-0B': 'Intel Corporate',
    '78-0C-B8': 'Intel Corporate',
    '78-24-AF': 'Intel Corporate',
    '78-2B-CB': 'Intel Corporate',
    '78-92-9C': 'Intel Corporate',
    '7C-5C-F8': 'Intel Corporate',
    '7C-7A-91': 'Intel Corporate',
    '7C-B0-C2': 'Intel Corporate',
    '80-00-0B': 'Intel Corporate',
    '80-19-34': 'Intel Corporate',
    '80-56-F2': 'Intel Corporate',
    '80-86-F2': 'Intel Corporate',
    '80-9B-20': 'Intel Corporate',
    '84-3A-4B': 'Intel Corporate',
    '84-A6-C8': 'Intel Corporate',
    '88-53-2E': 'Intel Corporate',
    '88-B1-11': 'Intel Corporate',
    '8C-70-5A': 'Intel Corporate',
    '8C-A9-82': 'Intel Corporate',
    '90-2E-1C': 'Intel Corporate',
    '94-65-9C': 'Intel Corporate',
    '98-4F-EE': 'Intel Corporate',
    '9C-4E-36': 'Intel Corporate',
    'A0-88-69': 'Intel Corporate',
    'A0-A8-CD': 'Intel Corporate',
    'A4-02-B9': 'Intel Corporate',
    'A4-34-D9': 'Intel Corporate',
    'A4-4E-31': 'Intel Corporate',
    'A4-C4-94': 'Intel Corporate',
    'AC-72-89': 'Intel Corporate',
    'AC-7B-A1': 'Intel Corporate',
    'AC-FD-EC': 'Intel Corporate',
    'B4-6D-83': 'Intel Corporate',
    'B4-B6-76': 'Intel Corporate',
    'B8-08-CF': 'Intel Corporate',
    'BC-77-37': 'Intel Corporate',
    'BC-EE-7B': 'Intel Corporate',
    'C4-8E-8F': 'Intel Corporate',
    'C4-D9-87': 'Intel Corporate',
    'C8-1F-66': 'Intel Corporate',
    'C8-5B-76': 'Intel Corporate',
    'C8-F7-33': 'Intel Corporate',
    'CC-3D-82': 'Intel Corporate',
    'D0-7E-35': 'Intel Corporate',
    'D4-3D-7E': 'Intel Corporate',
    'D4-85-64': 'Intel Corporate',
    'D4-C9-EF': 'Intel Corporate',
    'D8-FC-93': 'Intel Corporate',
    'DC-53-60': 'Intel Corporate',
    'E4-A4-71': 'Intel Corporate',
    'E8-B1-FC': 'Intel Corporate',
    'EC-0E-C4': 'Intel Corporate',
    'EC-F4-BB': 'Intel Corporate',
    'F4-06-69': 'Intel Corporate',
    'F4-8C-50': 'Intel Corporate',
    'F8-16-54': 'Intel Corporate',
    'F8-BC-12': 'Intel Corporate',
    'F8-CA-B8': 'Intel Corporate',
    'FC-F8-AE': 'Intel Corporate',
    '00-1A-4A': 'Qnap Systems',
    '00-08-9B': 'ICP Electronics',
    '00-60-E9': 'Atop Technologies',
    '00-0F-60': 'Modem Master',
    '00-1E-06': 'WIBRAIN',
    '00-0C-F1': 'Intel Corporate',
    '00-15-00': 'Intel Corporate',
    '00-03-47': 'Intel Corporate',
    '00-07-E9': 'Intel Corporate',
    '00-08-0D': 'Toshiba',
    '00-0E-7B': 'Toshiba',
    '00-14-D1': 'Trendnet',
    '00-C0-9F': 'Quanta Computer',
    '08-3E-8E': 'Samsung Electronics',
    '0C-14-20': 'Samsung Electronics',
    '10-1D-C0': 'Samsung Electronics',
    '14-49-E0': 'Samsung Electronics',
    '1C-5A-6B': 'Samsung Electronics',
    '1C-62-B8': 'Samsung Electronics',
    '24-4B-81': 'Samsung Electronics',
    '28-CC-01': 'Samsung Electronics',
    '2C-AE-2B': 'Samsung Electronics',
    '30-96-FB': 'Samsung Electronics',
    '34-23-BA': 'Samsung Electronics',
    '38-01-97': 'Samsung Electronics',
    '40-0E-85': 'Samsung Electronics',
    '44-4E-1A': 'Samsung Electronics',
    '48-44-F7': 'Samsung Electronics',
    '4C-3C-16': 'Samsung Electronics',
    '50-01-BB': 'Samsung Electronics',
    '50-F0-D3': 'Samsung Electronics',
    '54-40-AD': 'Samsung Electronics',
    '54-FA-3E': 'Samsung Electronics',
    '58-C3-8B': 'Samsung Electronics',
    '5C-3C-27': 'Samsung Electronics',
    '5C-F6-DC': 'Samsung Electronics',
    '64-B3-10': 'Samsung Electronics',
    '68-EB-AE': 'Samsung Electronics',
    '6C-2F-2C': 'Samsung Electronics',
    '70-28-8B': 'Samsung Electronics',
    '74-45-8A': 'Samsung Electronics',
    '78-25-AD': 'Samsung Electronics',
    '78-52-1A': 'Samsung Electronics',
    '7C-0B-C6': 'Samsung Electronics',
    '80-18-A7': 'Samsung Electronics',
    '84-11-9E': 'Samsung Electronics',
    '84-25-DB': 'Samsung Electronics',
    '84-38-38': 'Samsung Electronics',
    '84-55-A5': 'Samsung Electronics',
    '88-32-9B': 'Samsung Electronics',
    '8C-71-F8': 'Samsung Electronics',
    '90-18-7C': 'Samsung Electronics',
    '94-01-C2': 'Samsung Electronics',
    '94-35-0A': 'Samsung Electronics',
    '94-B1-0A': 'Samsung Electronics',
    '98-52-B1': 'Samsung Electronics',
    '9C-02-98': 'Samsung Electronics',
    '9C-3A-AF': 'Samsung Electronics',
    'A0-07-98': 'Samsung Electronics',
    'A0-82-1F': 'Samsung Electronics',
    'A4-EE-57': 'Samsung Electronics',
    'A8-06-00': 'Samsung Electronics',
    'AC-5F-3E': 'Samsung Electronics',
    'B4-07-F9': 'Samsung Electronics',
    'B4-3A-28': 'Samsung Electronics',
    'B4-79-A7': 'Samsung Electronics',
    'BC-14-01': 'Samsung Electronics',
    'BC-72-B1': 'Samsung Electronics',
    'C0-97-27': 'Samsung Electronics',
    'C4-73-1E': 'Samsung Electronics',
    'C8-BA-94': 'Samsung Electronics',
    'CC-07-AB': 'Samsung Electronics',
    'D0-22-BE': 'Samsung Electronics',
    'D0-59-E4': 'Samsung Electronics',
    'D4-87-D8': 'Samsung Electronics',
    'D8-57-EF': 'Samsung Electronics',
    'DC-74-A8': 'Samsung Electronics',
    'E4-12-1D': 'Samsung Electronics',
    'E4-7C-F9': 'Samsung Electronics',
    'E8-3A-12': 'Samsung Electronics',
    'EC-1F-72': 'Samsung Electronics',
    'F0-25-B7': 'Samsung Electronics',
    'F4-09-D8': 'Samsung Electronics',
    'F4-42-8F': 'Samsung Electronics',
    'F8-04-2E': 'Samsung Electronics',
    'FC-A1-3E': 'Samsung Electronics'
};

// Patrones de TTL para detección de SO
const TTL_OS_MAP = {
    64: ['Linux', 'macOS', 'iOS', 'Android', 'FreeBSD'],
    128: ['Windows'],
    255: ['Cisco IOS', 'Solaris', 'Network Device']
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

    // Verificar si un host está activo y obtener TTL
    static async isHostAlive(ip, timeout = 2000) {
        try {
            const platform = os.platform();
            let command;

            if (platform === 'win32') {
                command = `ping -n 1 -w ${timeout} ${ip}`;
            } else {
                command = `ping -c 1 -W ${Math.ceil(timeout / 1000)} ${ip}`;
            }

            const { stdout } = await execAsync(command);
            
            // En Windows, verificar que realmente haya respuesta exitosa
            // No basta con que el comando no falle - hay que verificar el contenido
            if (platform === 'win32') {
                // Buscar indicadores de que NO hay respuesta
                const noResponse = 
                    stdout.includes('tiempo de espera agotado') ||
                    stdout.includes('Tiempo de espera agotado') ||
                    stdout.includes('Request timed out') ||
                    stdout.includes('Destination host unreachable') ||
                    stdout.includes('Host de destino inaccesible') ||
                    stdout.includes('no se puede alcanzar') ||
                    stdout.includes('100% perdidos') ||
                    stdout.includes('100% loss') ||
                    stdout.includes('Perdidos = 1') ||
                    stdout.includes('Lost = 1');
                
                if (noResponse) {
                    return { alive: false, ttl: null };
                }
                
                // Verificar que hay respuesta exitosa (debe contener TTL)
                const ttlMatch = stdout.match(/TTL[=:](\d+)/i);
                if (!ttlMatch) {
                    return { alive: false, ttl: null };
                }
                
                return { alive: true, ttl: parseInt(ttlMatch[1]) };
            } else {
                // Linux/Mac - extraer TTL
                const ttlMatch = stdout.match(/ttl[=:](\d+)/i);
                const ttl = ttlMatch ? parseInt(ttlMatch[1]) : null;
                return { alive: true, ttl };
            }
        } catch (error) {
            return { alive: false, ttl: null };
        }
    }

    // Detectar sistema operativo basado en TTL y otros indicadores
    static async detectOS(ip, ttl) {
        let detectedOS = 'Desconocido';
        let osVersion = null;

        // Detección basada en TTL
        if (ttl) {
            if (ttl <= 64) {
                detectedOS = 'Linux/Unix/macOS';
            } else if (ttl <= 128) {
                detectedOS = 'Windows';
            } else if (ttl <= 255) {
                detectedOS = 'Dispositivo de red/Cisco';
            }
        }

        // Intentar detección más específica via SMB/NetBIOS en Windows
        try {
            const platform = os.platform();
            if (platform === 'win32') {
                // Intentar obtener info via nbtstat
                const { stdout: nbtOutput } = await execAsync(`nbtstat -A ${ip}`, { timeout: 3000 });
                
                if (nbtOutput.includes('MSBROWSE')) {
                    detectedOS = 'Windows';
                }
                
                // Buscar versión de Windows
                if (nbtOutput.includes('Workstation Service')) {
                    detectedOS = 'Windows';
                }
            }
        } catch (error) {
            // Ignorar errores de nbtstat
        }

        // Detección por puertos abiertos
        const portHints = {
            22: { os: 'Linux/Unix', hint: 'SSH típico de sistemas Unix' },
            135: { os: 'Windows', hint: 'RPC de Windows' },
            139: { os: 'Windows', hint: 'NetBIOS de Windows' },
            445: { os: 'Windows', hint: 'SMB de Windows' },
            548: { os: 'macOS', hint: 'AFP de macOS' },
            3389: { os: 'Windows', hint: 'RDP de Windows' },
            5900: { os: 'macOS/Linux', hint: 'VNC' },
            62078: { os: 'iOS', hint: 'Puerto de sincronización iOS' }
        };

        return {
            sistema_operativo: detectedOS,
            version_so: osVersion
        };
    }

    // Obtener hostname
    static async getHostname(ip) {
        try {
            const platform = os.platform();
            let hostname = null;

            // Método 1: nslookup
            try {
                const { stdout } = await execAsync(`nslookup ${ip}`, { timeout: 3000 });
                const match = stdout.match(/name\s*=\s*([^\s]+)/i);
                if (match) {
                    hostname = match[1].replace(/\.$/, '');
                }
            } catch (e) {}

            // Método 2: En Windows, intentar con nbtstat
            if (!hostname && platform === 'win32') {
                try {
                    const { stdout } = await execAsync(`nbtstat -A ${ip}`, { timeout: 3000 });
                    const lines = stdout.split('\n');
                    for (const line of lines) {
                        if (line.includes('<00>') && line.includes('UNIQUE')) {
                            const parts = line.trim().split(/\s+/);
                            if (parts[0] && !parts[0].startsWith('MAC')) {
                                hostname = parts[0];
                                break;
                            }
                        }
                    }
                } catch (e) {}
            }

            return hostname;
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

    // Obtener fabricante por MAC Address (OUI lookup)
    static getManufacturer(macAddress) {
        if (!macAddress) return null;
        
        // Extraer OUI (primeros 3 bytes)
        const oui = macAddress.substring(0, 8).toUpperCase();
        
        return OUI_DATABASE[oui] || null;
    }

    // Determinar tipo de dispositivo basado en información recopilada
    static determineDeviceType(osInfo, openPorts, manufacturer) {
        const portNumbers = openPorts.map(p => p.port);
        
        // Detección por fabricante
        if (manufacturer) {
            const mfgLower = manufacturer.toLowerCase();
            if (mfgLower.includes('cisco') || mfgLower.includes('netgear') || 
                mfgLower.includes('tp-link') || mfgLower.includes('d-link') ||
                mfgLower.includes('linksys')) {
                return 'Router/Switch';
            }
            if (mfgLower.includes('raspberry')) {
                return 'IoT/SBC';
            }
            if (mfgLower.includes('amazon') && mfgLower.includes('echo')) {
                return 'Smart Speaker';
            }
            if (mfgLower.includes('philips') && mfgLower.includes('lighting')) {
                return 'IoT/Iluminación';
            }
        }

        // Detección por puertos
        if (portNumbers.includes(80) && portNumbers.includes(443) && 
            !portNumbers.includes(22) && !portNumbers.includes(3389)) {
            return 'Servidor Web';
        }
        if (portNumbers.includes(3306) || portNumbers.includes(5432) || 
            portNumbers.includes(1433) || portNumbers.includes(1521)) {
            return 'Servidor BD';
        }
        if (portNumbers.includes(21) || portNumbers.includes(22)) {
            return 'Servidor';
        }
        if (portNumbers.includes(3389)) {
            return 'PC Windows';
        }
        if (portNumbers.includes(548) || portNumbers.includes(5900)) {
            return 'Mac';
        }
        if (portNumbers.includes(62078)) {
            return 'iPhone/iPad';
        }
        if (portNumbers.includes(5353)) {
            return 'Dispositivo Apple';
        }

        // Detección por SO
        if (osInfo && osInfo.sistema_operativo) {
            if (osInfo.sistema_operativo.toLowerCase().includes('windows')) {
                return 'PC';
            }
            if (osInfo.sistema_operativo.toLowerCase().includes('linux')) {
                return 'Servidor/PC Linux';
            }
            if (osInfo.sistema_operativo.toLowerCase().includes('mac')) {
                return 'Mac';
            }
        }

        return 'Desconocido';
    }

    // Escanear un puerto específico (TCP)
    static async scanPortTCP(ip, port, timeout = 2000) {
        return new Promise((resolve) => {
            const socket = new net.Socket();
            const startTime = Date.now();
            const portInfo = getPortInfo(port);

            socket.setTimeout(timeout);

            socket.on('connect', () => {
                const responseTime = Date.now() - startTime;
                socket.destroy();
                resolve({
                    port,
                    service: portInfo.service,
                    protocol: 'TCP',
                    state: 'open',
                    response_time_ms: responseTime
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

    // Escanear un puerto UDP (más complejo, usa dgram)
    static async scanPortUDP(ip, port, timeout = 2000) {
        const dgram = require('dgram');
        
        function buildProbes(p) {
            switch (p) {
                case 53: {
                    const header = Buffer.from([
                        0x12, 0x34,
                        0x01, 0x00,
                        0x00, 0x01,
                        0x00, 0x00,
                        0x00, 0x00,
                        0x00, 0x00,
                    ]);
                    const qname = Buffer.from([
                        0x07, 0x65, 0x78, 0x61, 0x6d, 0x70, 0x6c, 0x65,
                        0x03, 0x63, 0x6f, 0x6d,
                        0x00
                    ]);
                    const qtype_qclass = Buffer.from([0x00, 0x01, 0x00, 0x01]);
                    return [Buffer.concat([header, qname, qtype_qclass])];
                }
                case 123: {
                    const buf = Buffer.alloc(48);
                    buf[0] = 0x1B;
                    return [buf];
                }
                case 137: {
                    const packet = Buffer.from([
                        0x01, 0x10, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00,
                        0x20, 0x43, 0x4b, 0x41, 0x41, 0x41, 0x41, 0x41,
                        0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41,
                        0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41, 0x41,
                        0x41, 0x41, 0x41, 0x41, 0x00, 0x00, 0x20, 0x43,
                        0x4b
                    ]);
                    return [packet];
                }
                case 161: {
                    return [Buffer.from([
                        0x30, 0x26,
                        0x02, 0x01, 0x01,
                        0x04, 0x06,
                        0x70, 0x75, 0x62, 0x6c, 0x69, 0x63,
                        0xA0, 0x19,
                        0x02, 0x04, 0x00, 0x00, 0x00, 0x01,
                        0x02, 0x01, 0x00,
                        0x02, 0x01, 0x00,
                        0x30, 0x0B,
                        0x30, 0x09,
                        0x06, 0x08,
                        0x2b, 0x06, 0x01, 0x02, 0x01, 0x01, 0x01, 0x00,
                        0x05, 0x00
                    ])];
                }
                case 69: {
                    const filename = Buffer.from('net.txt\0');
                    const mode = Buffer.from('octet\0');
                    const rrq = Buffer.concat([Buffer.from([0x00, 0x01]), filename, mode]);
                    return [rrq];
                }
                case 514: {
                    return [Buffer.from('<13>Netscan')];
                }
                case 1434: {
                    return [Buffer.from('CLNT_UCAST_EX')];
                }
                default:
                    return [Buffer.alloc(0), Buffer.from('netscan'), Buffer.from('ping'), Buffer.from('HELLO'), Buffer.from('GET /')];
            }
        }

        return new Promise((resolve) => {
            const client = dgram.createSocket('udp4');
            const startTime = Date.now();
            const portInfo = getPortInfo(port);
            const probes = buildProbes(port);
            let responded = false;
            let hadError = false;

            const timer = setTimeout(() => {
                if (!responded) {
                    client.close();
                    resolve(null);
                }
            }, timeout);

            client.on('message', () => {
                responded = true;
                clearTimeout(timer);
                const responseTime = Date.now() - startTime;
                client.close();
                resolve({
                    port,
                    service: portInfo.service,
                    protocol: 'UDP',
                    state: 'open',
                    response_time_ms: responseTime
                });
            });

            client.on('error', (err) => {
                responded = true;
                clearTimeout(timer);
                client.close();
                hadError = true;
                resolve(null);
            });

            let idx = 0;
            const interval = Math.max(200, Math.floor(timeout / (probes.length + 1)));
            function sendNext() {
                if (responded || hadError || idx >= probes.length) return;
                client.send(probes[idx], port, ip);
                idx++;
                if (!responded && !hadError && idx < probes.length) {
                    setTimeout(sendNext, interval);
                }
            }
            try {
                client.once('listening', sendNext);
                client.bind(0);
            } catch {
                sendNext();
            }
        });
    }

    // Escanear un puerto (detecta automáticamente TCP/UDP)
    static async scanPort(ip, port, timeout = 2000) {
        const portInfo = getPortInfo(port);
        const [tcpResult, udpResult] = await Promise.all([
            this.scanPortTCP(ip, port, timeout),
            this.scanPortUDP(ip, port, timeout)
        ]);
        if (udpResult && udpResult.state === 'open') {
            return udpResult;
        }
        if (tcpResult && tcpResult.state === 'open') {
            return tcpResult;
        }
        return udpResult || tcpResult;
    }

    // Escanear múltiples puertos
    static async scanPorts(ip, ports = COMMON_PORTS, timeout = 2000) {
        const results = await Promise.all(
            ports.map(port => this.scanPort(ip, port, timeout))
        );
        
        return results.filter(result => result !== null);
    }

    // Parsear string de puertos a array
    // Acepta: "22,80,443" o "20-25" o "22,80,100-110,443"
    static parsePorts(portString) {
        if (!portString || portString.trim() === '') {
            return COMMON_PORTS;
        }

        const ports = new Set();
        const parts = portString.split(',').map(p => p.trim());

        for (const part of parts) {
            if (part.includes('-')) {
                // Es un rango
                const [start, end] = part.split('-').map(p => parseInt(p.trim()));
                if (!isNaN(start) && !isNaN(end) && start <= end && start > 0 && end <= 65535) {
                    for (let p = start; p <= end; p++) {
                        ports.add(p);
                    }
                }
            } else {
                // Es un puerto individual
                const port = parseInt(part);
                if (!isNaN(port) && port > 0 && port <= 65535) {
                    ports.add(port);
                }
            }
        }

        return ports.size > 0 ? Array.from(ports).sort((a, b) => a - b) : COMMON_PORTS;
    }

    // Obtener los puertos comunes por defecto
    static getCommonPorts() {
        return [...COMMON_PORTS];
    }

    // Escanear un host completo con toda la información
    static async scanHost(ip, timeout = 2000, customPorts = null) {
        const pingResult = await this.isHostAlive(ip, timeout);

        const portsToScan = customPorts || COMMON_PORTS;

        const openPorts = await this.scanPorts(ip, portsToScan, timeout);

        if (!pingResult.alive && (!openPorts || openPorts.length === 0)) {
            return null;
        }

        const [hostname, macAddress] = await Promise.all([
            this.getHostname(ip),
            this.getMACAddress(ip)
        ]);

        // Detectar SO basado en TTL
        const osInfo = await this.detectOS(ip, pingResult.ttl);

        // Obtener fabricante por MAC
        const manufacturer = this.getManufacturer(macAddress);

        // Determinar tipo de dispositivo
        const deviceType = this.determineDeviceType(osInfo, openPorts, manufacturer);

        return {
            ip_address: ip,
            hostname,
            mac_address: macAddress,
            fabricante: manufacturer,
            sistema_operativo: osInfo.sistema_operativo,
            version_so: osInfo.version_so,
            tipo_dispositivo: deviceType,
            ttl: pingResult.ttl,
            open_ports: openPorts,
            scan_timestamp: new Date().toISOString()
        };
    }

    // Escanear una red completa
    static async scanNetwork(cidr, options = {}) {
        const { timeout = 2000, concurrency = 50, ports = null } = options;
        
        // Parsear puertos si vienen como string
        const portsToScan = typeof ports === 'string' ? this.parsePorts(ports) : (ports || COMMON_PORTS);
        
        const ips = this.getIPRange(cidr);
        const results = [];

        console.log(`\n${'='.repeat(60)}`);
        console.log('ESCÁNER DE RED - ESCANEO COMPLETO');
        console.log(`${'='.repeat(60)}`);
        console.log(`Red a escanear: ${cidr}`);
        console.log(`Timeout: ${timeout}ms`);
        console.log(`Concurrencia: ${concurrency}`);
        console.log(`Puertos a escanear: ${portsToScan.length} (${portsToScan.slice(0, 5).join(', ')}${portsToScan.length > 5 ? '...' : ''})`);
        console.log(`${'='.repeat(60)}\n`);

        console.log(`Escaneando ${ips.length} direcciones IP...`);

        // Escanear en lotes para controlar concurrencia
        for (let i = 0; i < ips.length; i += concurrency) {
            const batch = ips.slice(i, i + concurrency);
            const batchResults = await Promise.all(
                batch.map(ip => this.scanHost(ip, timeout, portsToScan))
            );
            
            results.push(...batchResults.filter(result => result !== null));
            
            const progress = Math.min(i + concurrency, ips.length);
            const percentage = Math.round((progress / ips.length) * 100);
            process.stdout.write(`\r Progreso: ${progress}/${ips.length} IPs escaneadas (${percentage}%)...`);
        }

        console.log(`\n\n Escaneo completado. ${results.length} hosts activos encontrados.\n`);
        return results;
    }

    // Mostrar resultados en consola de forma detallada
    static printResults(results) {
        console.log(`${'='.repeat(60)}`);
        console.log(`RESULTADOS: ${results.length} hosts activos encontrados`);
        console.log(`${'='.repeat(60)}\n`);

        for (const host of results) {
            console.log(`${'─'.repeat(50)}`);
            console.log(`IP: ${host.ip_address}`);
            console.log(`Hostname: ${host.hostname || 'No detectado'}`);
            console.log(`MAC Address: ${host.mac_address || 'No detectado'}`);
            console.log(`Fabricante: ${host.fabricante || 'Desconocido'}`);
            console.log(`Sistema Operativo: ${host.sistema_operativo || 'Desconocido'}`);
            console.log(`Tipo de dispositivo: ${host.tipo_dispositivo || 'Desconocido'}`);
            console.log(`Fecha de escaneo: ${host.scan_timestamp}`);
            
            if (host.open_ports && host.open_ports.length > 0) {
                console.log(`\n Puertos abiertos en ${host.ip_address}:`);
                for (const port of host.open_ports) {
                    console.log(`   ├─ Puerto ${port.port} (${port.state})`);
                    console.log(`   │  └─ Servicio: ${port.service}`);
                    if (port.response_time_ms) {
                        console.log(`   │     └─ Tiempo respuesta: ${port.response_time_ms}ms`);
                    }
                }
            } else {
                console.log(`\nNo se encontraron puertos abiertos comunes`);
            }
            console.log('');
        }
    }
}

module.exports = NetworkScanner;
