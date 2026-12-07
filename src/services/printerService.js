import qz from 'qz-tray';

const AZUN_SERVICE_URL = 'http://127.0.0.1:18456';
let qzSecurityConfigured = false;

/**
 * Configura promessas de segurança do QZ Tray 2.x (modo unsigned/interativo)
 * para evitar rejeição silenciosa ou travamento no connect()/print().
 */
function ensureQzSecurity() {
    if (qzSecurityConfigured) return;
    try {
        qz.security.setCertificatePromise((resolve) => {
            resolve();
        });
        qz.security.setSignatureAlgorithm('SHA512');
        qz.security.setSignaturePromise(() => (resolve) => {
            resolve();
        });
        qzSecurityConfigured = true;
    } catch (_) {}
}

/**
 * Remove acentos/caracteres não-ASCII para impressão ESC/POS 100% limpa em qualquer térmica.
 */
export function sanitizeThermalText(str) {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\x09\x0A\x0D\x20-\x7E]/g, '');
}

/**
 * Separa host e porta de um endereço de rede ("192.168.1.110" ou "192.168.1.110:9100").
 */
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

/**
 * Verifica se o AzunService local (http://127.0.0.1:18456) está ativo nesta máquina.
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
 * Conecta no QZ Tray local com timeout seguro e mensagens de erro legíveis.
 */
export async function connectQzTray() {
    ensureQzSecurity();
    if (qz.websocket.isActive()) return true;
    try {
        await qz.websocket.connect({ retries: 1, delay: 0.5 });
        return true;
    } catch (err) {
        const msg = err?.message || String(err || '');
        if (/unable to establish|connection refused|closed|failed/i.test(msg)) {
            throw new Error('QZ Tray não está aberto nesta máquina. Abra o QZ Tray (ícone na bandeja do Windows) ou instale o AzunService.');
        }
        throw new Error(msg || 'Falha ao conectar no QZ Tray.');
    }
}

/**
 * Verifica status dos dois conectores locais (AzunService + QZ Tray).
 */
export async function checkLocalPrintBridges() {
    const [azunRes, qzOnline] = await Promise.all([
        checkAzunServiceStatus(),
        (async () => {
            try {
                await connectQzTray();
                return true;
            } catch (_) {
                return false;
            }
        })()
    ]);
    return {
        azunService: Boolean(azunRes.online),
        qzTray: Boolean(qzOnline)
    };
}

/**
 * Lista impressoras instaladas no Windows (tenta AzunService primeiro; fallback QZ Tray).
 */
export async function listLocalPrinters() {
    // 1. Tenta via AzunService Local (nativo Windows Spooler, sem Java/QZ Tray)
    try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 2500);
        const res = await fetch(`${AZUN_SERVICE_URL}/api/printer/list`, { signal: ctrl.signal });
        clearTimeout(timer);
        if (res.ok) {
            const json = await res.json();
            if (json?.ok && Array.isArray(json.printers)) {
                return { engine: 'AzunService', printers: json.printers };
            }
        }
    } catch (_) {}

    // 2. Fallback: QZ Tray 2.x
    await connectQzTray();
    const list = await qz.printers.find();
    return {
        engine: 'QZ Tray',
        printers: Array.isArray(list) ? list : (list ? [list] : [])
    };
}

function stringToBase64Bytes(str) {
    let bin = '';
    for (let i = 0; i < str.length; i++) {
        bin += String.fromCharCode(str.charCodeAt(i) & 0xff);
    }
    return btoa(bin);
}

/**
 * Monta um cupom de teste ESC/POS limpo (80mm = 48 cols, 58mm = 32 cols).
 */
export function buildTestEscPosTicket(imp) {
    const cols = Number(imp.largura_papel) === 58 ? 32 : 48;
    const sep = '-'.repeat(cols) + '\n';
    const destino = imp.tipo_conexao === 'REDE'
        ? (() => {
            const { host, port } = parseNetworkTarget(imp.endereco_ip);
            return `${host}:${port}`;
        })()
        : String(imp.endereco_ip || '');

    return [
        '\x1B\x40',                 // ESC @ Inicializa
        '\x1B\x61\x01',             // Centralizar
        '\x1B\x45\x01',             // Negrito
        'AZUN WEB - TESTE IMPRESSORA\n',
        '\x1B\x45\x00',
        sep,
        '\x1B\x61\x00',             // Esquerda
        `Nome...: ${sanitizeThermalText(imp.nome)}\n`,
        `Conexao: ${sanitizeThermalText(imp.tipo_conexao)}\n`,
        `Destino: ${sanitizeThermalText(destino)}\n`,
        `Papel..: ${cols === 32 ? '58mm (32 col)' : '80mm (48 col)'}\n`,
        `Data...: ${new Date().toLocaleString('pt-BR')}\n`,
        sep,
        '\x1B\x61\x01',
        '\x1B\x45\x01IMPRESSAO TERMICA OK!\x1B\x45\x00\n\n\n\n',
        '\x1D\x56\x41\x03'          // Corte parcial guilhotina
    ].join('');
}

/**
 * Envia ESC/POS bruto para uma impressora USB ou REDE (TCP 9100).
 * Tenta AzunService local primeiro (se ativo); senão usa QZ Tray 2.x corrigido!
 */
export async function printRawEscPos(imp, escPosString) {
    if (!imp) throw new Error('Dados da impressora não informados.');
    const tipo = String(imp.tipo_conexao || 'REDE').toUpperCase();
    const rawAddr = String(imp.endereco_ip || '').trim();
    if (!rawAddr) {
        throw new Error(tipo === 'REDE' ? 'Informe o IP da impressora de rede.' : 'Selecione ou informe o nome da impressora USB.');
    }

    const { host, port } = parseNetworkTarget(rawAddr);

    // 1. Tenta via AzunService Local (http://127.0.0.1:18456/api/printer/print)
    const azun = await checkAzunServiceStatus();
    if (azun.online) {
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
        return { engine: 'AzunService', target: tipo === 'REDE' ? `${host}:${port}` : rawAddr };
    }

    // 2. Envia via QZ Tray 2.x (CORRIGIDO: objeto { host, port } para REDE e nome do spooler para USB!)
    await connectQzTray();
    let config;
    let targetLabel;

    if (tipo === 'REDE') {
        if (!host) throw new Error('Endereço IP inválido para impressora de rede.');
        // ✅ API OFICIAL QZ Tray 2.x para TCP/IP Raw Socket (substitui o antigo raw://ip:9100 que falhava!)
        config = qz.configs.create({ host, port });
        targetLabel = `${host}:${port}`;
    } else {
        config = qz.configs.create(rawAddr, { encoding: 'CP850' });
        targetLabel = rawAddr;
    }

    try {
        await qz.print(config, [{ type: 'raw', format: 'plain', data: escPosString }]);
        return { engine: 'QZ Tray', target: targetLabel };
    } catch (err) {
        const msg = err?.message || String(err || '');
        if (/cannot find printer|not found/i.test(msg)) {
            throw new Error(`Impressora "${targetLabel}" não encontrada no Windows. Clique em "Buscar" para selecionar o nome exato.`);
        }
        if (/timed out|refused|connect|host|unreachable/i.test(msg)) {
            throw new Error(`Não foi possível conectar na impressora de rede ${targetLabel}. Verifique o IP, a porta ${port} e se o PC está na mesma rede.`);
        }
        if (/rejected|denied|canceled|trust/i.test(msg)) {
            throw new Error('Permissão negada no QZ Tray. Clique em "Allow / Permitir" na janela do QZ Tray.');
        }
        throw new Error(`QZ Tray: ${msg || 'falha desconhecida ao imprimir.'}`);
    }
}

/**
 * Fallback instantâneo via janela de impressão térmica do navegador (80mm / 58mm)
 * para testar ou imprimir mesmo sem QZ Tray nem AzunService instalados.
 */
export function printThermalViaBrowser(imp, linesOrTitle) {
    const widthMm = Number(imp?.largura_papel) === 58 ? 58 : 80;
    const contentText = Array.isArray(linesOrTitle)
        ? linesOrTitle.join('\n')
        : (linesOrTitle || [
            'AZUN WEB - TESTE IMPRESSORA',
            '--------------------------------',
            `Nome: ${imp?.nome || 'Térmica'}`,
            `Conexão: ${imp?.tipo_conexao || 'USB'}`,
            `Destino: ${imp?.endereco_ip || 'Driver do Navegador'}`,
            `Papel: ${widthMm}mm`,
            `Data: ${new Date().toLocaleString('pt-BR')}`,
            '--------------------------------',
            'IMPRESSAO VIA NAVEGADOR OK!'
        ].join('\n'));

    const win = window.open('', '_blank', 'width=380,height=560');
    if (!win) {
        throw new Error('Pop-up bloqueado pelo navegador. Libere pop-ups para imprimir pelo navegador.');
    }
    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Impressão Térmica (${widthMm}mm)</title>
  <style>
    @page { size: ${widthMm}mm auto; margin: 2mm; }
    body {
      font-family: 'Courier New', monospace;
      font-size: 12px;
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
}
