/**
 * Motor de Impressão Térmica 100% SEM QZ Tray (USB + Rede TCP/IP + Navegador)
 *
 * Ordem de prioridade automática:
 * 1. AzunService Local (http://127.0.0.1:18456) — Nativo Windows (Spooler USB RAW + Rede TCP 9100), zero Java, zero QZ Tray.
 * 2. Web Serial API (Chrome/Edge) — Conexão USB COM direta pelo navegador sem instalar nada.
 * 3. Impressão Térmica Direta do Navegador (@page 80mm/58mm) — Funciona em 100% das impressoras USB/Rede instaladas no Windows sem instalar nada.
 */

export const AZUN_SERVICE_URL = 'http://127.0.0.1:18456';
export const AZUN_SERVICE_DOWNLOAD_URL = 'https://backcore.azun.com.br/downloads/AzunService.exe';

let activeSerialPort = null;

export function sanitizeThermalText(str) {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '');
}

export function parseNetworkTarget(rawAddress) {
    const clean = String(rawAddress || '').trim().replace(/^raw:\/\//i, '');
    if (!clean) return { host: '', port: 9100 };
    const parts = clean.split(':');
    const host = (parts[0] || '').trim();
    const portNum = parseInt(parts[1], 10);
    return {
        host,
        port: !Number.isNaN(portNum) && portNum > 0 && portNum <= 65535 ? portNum : 9100
    };
}

export function isWebSerialSupported() {
    return typeof navigator !== 'undefined' && 'serial' in navigator;
}

export function hasConnectedWebSerial() {
    return Boolean(activeSerialPort);
}

/**
 * Conecta em uma impressora térmica USB via porta COM virtual (Web Serial API — Chrome/Edge, 0 instalação).
 */
export async function connectWebSerialPrinter(baudRate = 9600) {
    if (!isWebSerialSupported()) {
        throw new Error('Seu navegador não suporta Web Serial. Use Google Chrome ou Microsoft Edge no computador.');
    }
    const port = await navigator.serial.requestPort();
    if (!port.readable && !port.writable) {
        await port.open({ baudRate });
    }
    activeSerialPort = port;
    return port;
}

export async function disconnectWebSerialPrinter() {
    if (activeSerialPort) {
        try {
            await activeSerialPort.close();
        } catch (_) {}
        activeSerialPort = null;
    }
}

async function writeToWebSerial(escPosString) {
    if (!activeSerialPort || !activeSerialPort.writable) {
        throw new Error('Nenhuma impressora USB Web Serial conectada.');
    }
    const writer = activeSerialPort.writable.getWriter();
    try {
        const bytes = new Uint8Array(escPosString.length);
        for (let i = 0; i < escPosString.length; i++) {
            bytes[i] = escPosString.charCodeAt(i) & 0xff;
        }
        await writer.write(bytes);
    } finally {
        writer.releaseLock();
    }
}

/**
 * Verifica se o Agente Azun Local (AzunService.exe em http://127.0.0.1:18456) está ativo.
 */
export async function checkAzunServiceStatus() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1600);
    try {
        const res = await fetch(`${AZUN_SERVICE_URL}/health`, { signal: ctrl.signal });
        if (!res.ok) return { online: false };
        const data = await res.json().catch(() => ({}));
        return { online: true, data };
    } catch (_) {
        return { online: false };
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Retorna status dos motores nativos (sem QZ Tray).
 */
export async function checkLocalPrintBridges() {
    const azunRes = await checkAzunServiceStatus();
    return {
        azunService: Boolean(azunRes.online),
        webSerialSupported: isWebSerialSupported(),
        webSerialConnected: hasConnectedWebSerial()
    };
}

/**
 * Lista impressoras instaladas no Windows usando o Agente Azun Local (sem QZ Tray!).
 */
export async function listLocalPrinters() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    try {
        const res = await fetch(`${AZUN_SERVICE_URL}/api/printer/list`, { signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) {
            throw new Error(`AzunService respondeu HTTP ${res.status}. Atualize o AzunService.exe para a versão mais recente.`);
        }
        const json = await res.json();
        if (json?.ok && Array.isArray(json.printers)) {
            return { engine: 'AzunService', printers: json.printers };
        }
        throw new Error('Resposta inesperada do AzunService.');
    } catch (err) {
        clearTimeout(timer);
        throw new Error(
            'Agente Azun Local (AzunService) não detectado nesta máquina. ' +
            'Você pode baixar e abrir o AzunService.exe (botão no topo), conectar via USB Direto (Navegador) ou digitar o nome da impressora manualmente.'
        );
    }
}

function stringToBase64Bytes(str) {
    let bin = '';
    for (let i = 0; i < str.length; i++) {
        bin += String.fromCharCode(str.charCodeAt(i) & 0xff);
    }
    return btoa(bin);
}

/**
 * Remove sequências binárias ESC/POS para exibir texto limpo na impressão térmica do navegador.
 */
function stripEscPosToPlain(str) {
    return String(str || '')
        .replace(/\x1B\x70[\s\S]{3}/g, '')
        .replace(/\x1B\x40/g, '')
        .replace(/\x1B[\x21-\x7E][\s\S]?/g, '')
        .replace(/\x1D\x56[\s\S]{1,2}/g, '')
        .replace(/\x1D[\x21-\x7E][\s\S]?/g, '')
        .trim();
}

/**
 * Monta cupom de teste ESC/POS (80mm = 48 col, 58mm = 32 col).
 */
export function buildTestEscPosTicket(imp) {
    const cols = Number(imp?.largura_papel) === 58 ? 32 : 48;
    const sep = '-'.repeat(cols) + '\n';
    const isRede = String(imp?.tipo_conexao || '').toUpperCase() === 'REDE';
    const destino = isRede
        ? (() => {
            const { host, port } = parseNetworkTarget(imp.endereco_ip);
            return `${host}:${port}`;
        })()
        : String(imp?.endereco_ip || 'Impressora Local');

    return [
        '\x1B\x40',
        '\x1B\x61\x01',
        '\x1B\x45\x01',
        'AZUN WEB - TESTE IMPRESSORA\n',
        '\x1B\x45\x00',
        sep,
        '\x1B\x61\x00',
        `Nome...: ${sanitizeThermalText(imp?.nome || 'Termica')}\n`,
        `Conexao: ${sanitizeThermalText(imp?.tipo_conexao || 'USB')}\n`,
        `Destino: ${sanitizeThermalText(destino)}\n`,
        `Papel..: ${cols === 32 ? '58mm (32 col)' : '80mm (48 col)'}\n`,
        `Data...: ${new Date().toLocaleString('pt-BR')}\n`,
        sep,
        '\x1B\x61\x01',
        '\x1B\x45\x01IMPRESSAO TERMICA OK!\x1B\x45\x00\n\n\n\n',
        '\x1D\x56\x41\x03'
    ].join('');
}

/**
 * Impressão térmica formatada direto pelo Navegador (80mm / 58mm — 0 instalação, funciona com qualquer driver Windows USB/Rede).
 */
export function printThermalViaBrowser(imp, rawOrLines) {
    const widthMm = Number(imp?.largura_papel) === 58 ? 58 : 80;
    let contentText = '';
    if (Array.isArray(rawOrLines)) {
        contentText = rawOrLines.join('\n');
    } else if (typeof rawOrLines === 'string' && rawOrLines.trim()) {
        contentText = stripEscPosToPlain(rawOrLines);
    } else {
        contentText = [
            'AZUN WEB - TESTE IMPRESSORA',
            '--------------------------------',
            `Nome: ${imp?.nome || 'Térmica'}`,
            `Conexão: ${imp?.tipo_conexao || 'USB'}`,
            `Destino: ${imp?.endereco_ip || 'Driver do Navegador'}`,
            `Papel: ${widthMm}mm`,
            `Data: ${new Date().toLocaleString('pt-BR')}`,
            '--------------------------------',
            'IMPRESSAO TERMICA OK!'
        ].join('\n');
    }

    const win = window.open('', '_blank', 'width=380,height=560');
    if (!win) {
        throw new Error('Pop-up bloqueado pelo navegador. Libere pop-ups para imprimir pelo navegador.');
    }
    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Cupom Térmico (${widthMm}mm)</title>
  <style>
    @page { size: ${widthMm}mm auto; margin: 2mm; }
    body {
      font-family: 'Courier New', monospace;
      font-size: 12px;
      line-height: 1.3;
      width: ${widthMm - 4}mm;
      margin: 0 auto;
      white-space: pre-wrap;
      color: #000;
    }
  </style>
</head>
<body>${contentText.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => {
        win.print();
        win.close();
    }, 250);
    return { engine: 'Navegador (Driver Windows)', target: imp?.endereco_ip || 'Impressora Padrão' };
}

/**
 * Envia impressão ESC/POS 100% SEM QZ TRAY:
 * 1) AzunService Local (silencioso USB RAW + Rede TCP 9100)
 * 2) Web Serial USB Direto (se conectado no Chrome/Edge)
 * 3) Fallback automático para Impressão Térmica do Navegador (se allowBrowserFallback !== false)
 */
export async function printRawEscPos(imp, escPosString, options = {}) {
    const { allowBrowserFallback = true } = options;
    const tipo = String(imp?.tipo_conexao || 'USB').toUpperCase();
    const rawAddr = String(imp?.endereco_ip || '').trim();
    const { host, port } = parseNetworkTarget(rawAddr);

    // 1. Tenta via AzunService Local (silencioso, nativo Windows USB + TCP/IP 9100)
    const azun = await checkAzunServiceStatus();
    if (azun.online) {
        if (!rawAddr) {
            throw new Error(tipo === 'REDE' ? 'Informe o IP da impressora de rede.' : 'Informe ou busque o nome da impressora USB.');
        }
        const res = await fetch(`${AZUN_SERVICE_URL}/api/printer/print`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                tipo_conexao: tipo,
                destino: tipo === 'REDE' ? host : rawAddr,
                porta: port,
                raw_base64: stringToBase64Bytes(escPosString)
            })
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            throw new Error(json.error || `Falha ao imprimir via AzunService (HTTP ${res.status}).`);
        }
        return { engine: 'AzunService (Silencioso)', target: tipo === 'REDE' ? `${host}:${port}` : rawAddr };
    }

    // 2. Se for USB e houver porta Web Serial conectada no navegador, imprime ESC/POS direto!
    if (tipo !== 'REDE' && hasConnectedWebSerial()) {
        await writeToWebSerial(escPosString);
        return { engine: 'USB Direto (Web Serial)', target: rawAddr || 'Porta COM USB' };
    }

    // 3. Fallback direto pelo Navegador (Driver Windows 80mm/58mm — funciona sem instalar nada!)
    if (allowBrowserFallback) {
        return printThermalViaBrowser(imp, escPosString);
    }

    throw new Error(
        tipo === 'REDE'
            ? `Para imprimir direto no IP ${host}:${port} sem diálogo do navegador, abra o Agente Azun (AzunService.exe) neste computador.`
            : 'Para imprimir silenciosamente na USB, abra o Agente Azun (AzunService.exe) ou clique em "Conectar USB Direto (Navegador)".'
    );
}
