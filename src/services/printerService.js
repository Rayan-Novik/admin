/**
 * Motor de Impressão Térmica Dedicado — AzunImpressora (Windows Service em services.msc)
 * 100% SEM QZ Tray e SEM Java!
 *
 * Ordem automática:
 * 1. AzunImpressora (http://127.0.0.1:18457) — Serviço Windows dedicado (services.msc) para USB RAW/GDI + Rede TCP 9100.
 * 2. AzunService legado (http://127.0.0.1:18456) — Fallback se o cliente tiver o serviço antigo do PDV rodando.
 * 3. Web Serial API (Chrome/Edge) — USB COM direto pelo navegador sem instalar nada.
 * 4. Impressão Térmica Direta do Navegador (@page 80mm/58mm) — Fallback universal via driver Windows.
 */

export const AZUN_IMPRESSORA_URL = 'http://127.0.0.1:18457';
export const AZUN_SERVICE_FALLBACK_URL = 'http://127.0.0.1:18456';
export const AZUN_IMPRESSORA_DOWNLOAD_URL = 'https://backcore.azun.com.br/downloads/AzunImpressora.exe';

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

async function probeBridge(baseUrl) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1600);
    try {
        const res = await fetch(`${baseUrl}/health`, { signal: ctrl.signal });
        if (!res.ok) return { online: false, baseUrl };
        const data = await res.json().catch(() => ({}));
        return { online: true, baseUrl, data };
    } catch (_) {
        return { online: false, baseUrl };
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Encontra o serviço local ativo: prioriza AzunImpressora (18457) e faz fallback para AzunService (18456).
 */
export async function resolveActivePrintService() {
    const primary = await probeBridge(AZUN_IMPRESSORA_URL);
    if (primary.online) {
        return {
            online: true,
            serviceName: primary.data?.service || 'AzunImpressora',
            mode: primary.data?.mode || 'windows-service',
            version: primary.data?.version || '1.0.0',
            baseUrl: AZUN_IMPRESSORA_URL,
            printersCount: primary.data?.printers_count ?? null
        };
    }
    const fallback = await probeBridge(AZUN_SERVICE_FALLBACK_URL);
    if (fallback.online) {
        return {
            online: true,
            serviceName: 'AzunService',
            mode: 'windows-service',
            version: fallback.data?.version || '1.0.0',
            baseUrl: AZUN_SERVICE_FALLBACK_URL,
            printersCount: null
        };
    }
    return {
        online: false,
        serviceName: 'AzunImpressora',
        mode: null,
        version: null,
        baseUrl: AZUN_IMPRESSORA_URL,
        printersCount: null
    };
}

export async function checkLocalPrintBridges() {
    const svc = await resolveActivePrintService();
    return {
        azunImpressora: svc.online,
        serviceName: svc.serviceName,
        serviceMode: svc.mode,
        serviceVersion: svc.version,
        serviceUrl: svc.baseUrl,
        printersCount: svc.printersCount,
        webSerialSupported: isWebSerialSupported(),
        webSerialConnected: hasConnectedWebSerial()
    };
}

/**
 * Lista todas as impressoras instaladas no Windows via serviço AzunImpressora (services.msc).
 */
export async function listLocalPrinters() {
    const svc = await resolveActivePrintService();
    if (!svc.online) {
        throw new Error(
            'Serviço AzunImpressora não está rodando nesta máquina. ' +
            'Clique em "Baixar AzunImpressora.exe" no topo da tela e execute uma vez para instalar no services.msc.'
        );
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    try {
        const res = await fetch(`${svc.baseUrl}/api/printer/list`, { signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) {
            throw new Error(`${svc.serviceName} respondeu HTTP ${res.status}.`);
        }
        const json = await res.json();
        if (json?.ok && Array.isArray(json.printers)) {
            return { engine: svc.serviceName, printers: json.printers };
        }
        throw new Error(`Resposta inesperada do serviço ${svc.serviceName}.`);
    } catch (err) {
        clearTimeout(timer);
        throw err;
    }
}

function stringToBase64Bytes(str) {
    let bin = '';
    for (let i = 0; i < str.length; i++) {
        bin += String.fromCharCode(str.charCodeAt(i) & 0xff);
    }
    return btoa(bin);
}

function stripEscPosToPlain(str) {
    return String(str || '')
        .replace(/\x1B\x70[\s\S]{3}/g, '')
        .replace(/\x1B\x40/g, '')
        .replace(/\x1B[\x21-\x7E][\s\S]?/g, '')
        .replace(/\x1D\x56[\s\S]{1,2}/g, '')
        .replace(/\x1D[\x21-\x7E][\s\S]?/g, '')
        .trim();
}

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
        'AZUN IMPRESSORA - TESTE OK\n',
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

export function printThermalViaBrowser(imp, rawOrLines) {
    const widthMm = Number(imp?.largura_papel) === 58 ? 58 : 80;
    let contentText = '';
    if (Array.isArray(rawOrLines)) {
        contentText = rawOrLines.join('\n');
    } else if (typeof rawOrLines === 'string' && rawOrLines.trim()) {
        contentText = stripEscPosToPlain(rawOrLines);
    } else {
        contentText = [
            'AZUN IMPRESSORA - TESTE OK',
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
 * Envia impressão ESC/POS via serviço AzunImpressora (services.msc), Web Serial ou Navegador.
 */
export async function printRawEscPos(imp, escPosString, options = {}) {
    const { allowBrowserFallback = true } = options;
    const tipo = String(imp?.tipo_conexao || 'USB').toUpperCase();
    const rawAddr = String(imp?.endereco_ip || '').trim();
    const { host, port } = parseNetworkTarget(rawAddr);

    // 1. Serviço Windows dedicado AzunImpressora (127.0.0.1:18457) ou fallback AzunService (18456)
    const svc = await resolveActivePrintService();
    if (svc.online) {
        if (!rawAddr) {
            throw new Error(tipo === 'REDE' ? 'Informe o IP da impressora de rede.' : 'Informe ou busque o nome da impressora USB.');
        }
        const res = await fetch(`${svc.baseUrl}/api/printer/print`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                tipo_conexao: tipo,
                destino: tipo === 'REDE' ? host : rawAddr,
                porta: port,
                largura_papel: Number(imp?.largura_papel) || 80,
                nome: imp?.nome || '',
                raw_base64: stringToBase64Bytes(escPosString)
            })
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            throw new Error(json.error || `Falha ao imprimir via ${svc.serviceName} (HTTP ${res.status}).`);
        }
        return {
            engine: `${svc.serviceName} (services.msc)`,
            target: tipo === 'REDE' ? `${host}:${port}` : rawAddr
        };
    }

    // 2. Web Serial USB Direto (se conectado)
    if (tipo !== 'REDE' && hasConnectedWebSerial()) {
        await writeToWebSerial(escPosString);
        return { engine: 'USB Direto (Web Serial)', target: rawAddr || 'Porta COM USB' };
    }

    // 3. Fallback direto pelo Navegador
    if (allowBrowserFallback) {
        return printThermalViaBrowser(imp, escPosString);
    }

    throw new Error(
        tipo === 'REDE'
            ? `Serviço AzunImpressora não encontrado. Baixe e instale o AzunImpressora.exe para imprimir direto no IP ${host}:${port}.`
            : 'Serviço AzunImpressora não encontrado. Baixe e instale o AzunImpressora.exe (services.msc) para imprimir silenciosamente na USB.'
    );
}
