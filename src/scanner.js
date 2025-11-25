require('dotenv').config();
const NetworkScanner = require('./utils/networkScanner');
const EquipoModel = require('./models/equipoModel');
const ProtocoloUsadoModel = require('./models/protocoloUsadoModel');

async function runScan() {
    try {
        const network = process.env.SCAN_NETWORK || '192.168.1.0/24';
        const timeout = parseInt(process.env.SCAN_TIMEOUT) || 2000;
        const concurrency = parseInt(process.env.SCAN_CONCURRENCY) || 50;

        // Ejecutar escaneo
        const results = await NetworkScanner.scanNetwork(network, { timeout, concurrency });

        // Mostrar resultados detallados
        NetworkScanner.printResults(results);

        // Guardar en base de datos
        console.log(`\n${'='.repeat(60)}`);
        console.log('GUARDANDO EN BASE DE DATOS...');
        console.log(`${'='.repeat(60)}\n`);

        let equiposGuardados = 0;
        let equiposConflicto = 0;
        let puertosRegistrados = 0;
        let puertosOmitidos = 0;

        for (const result of results) {
            console.log(`\n Procesando: ${result.ip_address}`);
            
            // Guardar equipo con validaciones
            const equipoResult = await EquipoModel.saveEquipo({
                hostname: result.hostname,
                direccion_ip: result.ip_address,
                mac_address: result.mac_address,
                sistema_operativo: result.sistema_operativo,
                version_so: result.version_so,
                tipo_dispositivo: result.tipo_dispositivo
            });

            if (equipoResult.success) {
                console.log(`   ${equipoResult.resultado}: ${equipoResult.mensaje}`);
                equiposGuardados++;

                // Guardar puertos/protocolos usados
                if (result.open_ports && result.open_ports.length > 0) {
                    for (const port of result.open_ports) {
                        const puertoResult = await ProtocoloUsadoModel.registrarPuerto({
                            equipo_id: equipoResult.id,
                            numero_puerto: port.port,
                            nombre_servicio: port.service,
                            estado: port.state,
                            tiempo_respuesta_ms: port.response_time_ms,
                            protocolo: port.protocol || 'TCP'
                        });

                        if (puertoResult.registrado) {
                            puertosRegistrados++;
                            console.log(`   Puerto ${port.port} (${port.service}): REGISTRADO`);
                        } else {
                            puertosOmitidos++;
                            console.log(`   Puerto ${port.port}: ${puertoResult.mensaje}`);
                        }
                    }
                }
            } else {
                console.log(`   ${equipoResult.mensaje}`);
                equiposConflicto++;
            }
        }

        // Resumen final
        console.log(`\n${'='.repeat(60)}`);
        console.log('RESUMEN DEL ESCANEO');
        console.log(`${'='.repeat(60)}`);
        console.log(`Hosts detectados:       ${results.length}`);
        console.log(`Equipos guardados:      ${equiposGuardados}`);
        console.log(`Equipos con conflicto: ${equiposConflicto}`);
        console.log(`Puertos registrados:    ${puertosRegistrados}`);
        console.log(`Puertos omitidos (10m): ${puertosOmitidos}`);
        console.log(`${'='.repeat(60)}`);
        console.log('Escaneo completado exitosamente');
        console.log(`${'='.repeat(60)}\n`);

        process.exit(0);
    } catch (error) {
        console.error('\n Error durante el escaneo:', error);
        process.exit(1);
    }
}

// Ejecutar escaneo
runScan();
