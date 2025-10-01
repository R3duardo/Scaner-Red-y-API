require('dotenv').config();
const NetworkScanner = require('./utils/networkScanner');
const HostModel = require('./models/hostModel');
const PortModel = require('./models/portModel');

async function runScan() {
    try {
        const network = process.env.SCAN_NETWORK || '192.168.1.0/24';
        const timeout = parseInt(process.env.SCAN_TIMEOUT) || 2000;
        const concurrency = parseInt(process.env.SCAN_CONCURRENCY) || 50;

        console.log('='.repeat(60));
        console.log('ESCÁNER DE RED');
        console.log('='.repeat(60));
        console.log(`Red a escanear: ${network}`);
        console.log(`Timeout: ${timeout}ms`);
        console.log(`Concurrencia: ${concurrency}`);
        console.log('='.repeat(60));
        console.log();

        // Ejecutar escaneo
        const results = await NetworkScanner.scanNetwork(network, { timeout, concurrency });

        console.log();
        console.log('='.repeat(60));
        console.log(`RESULTADOS: ${results.length} hosts activos encontrados`);
        console.log('='.repeat(60));
        console.log();

        // Guardar y mostrar resultados
        let savedHosts = 0;
        for (const result of results) {
            console.log(`IP: ${result.ip_address}`);
            
            if (result.hostname) {
                console.log(`Nombre del equipo: ${result.hostname}`);
            }
            
            if (result.mac_address) {
                console.log(`MAC Address: ${result.mac_address}`);
            }

            // Solo guardar si tiene puertos abiertos o información útil (hostname o MAC)
            const hasUsefulInfo = result.hostname || result.mac_address || result.open_ports.length > 0;

            // Guardar host
            const hostId = await HostModel.saveHost({
                ip_address: result.ip_address,
                hostname: result.hostname,
                mac_address: result.mac_address
            });

            savedHosts++;

            // Guardar y mostrar puertos
            if (result.open_ports.length > 0) {
                console.log(`Puertos abiertos en ${result.ip_address}:`);
                
                for (const port of result.open_ports) {
                    console.log(`  Puerto ${port.port} abierto`);
                    console.log(`  Servicio: ${port.service}`);

                    await PortModel.savePort({
                        host_id: hostId,
                        port_number: port.port,
                        service_name: port.service,
                        protocol: 'TCP',
                        state: port.state
                    });
                }
            } else {
                console.log('No se encontraron puertos abiertos (de los puertos comunes)');
            }

            console.log();
        }

        console.log(`Hosts guardados en BD: ${savedHosts}/${results.length}`);

        console.log('='.repeat(60));
        console.log('Escaneo completado y guardado en la base de datos');
        console.log('='.repeat(60));

        process.exit(0);
    } catch (error) {
        console.error('Error durante el escaneo:', error);
        process.exit(1);
    }
}

// Ejecutar escaneo
runScan();
