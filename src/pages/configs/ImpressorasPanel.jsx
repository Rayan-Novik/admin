import React, { useState, useEffect, useCallback } from 'react';
import {
    Printer,
    Network,
    Settings,
    Plus,
    Usb,
    Cpu,
    RefreshCw,
    CheckCircle2,
    XCircle,
    Edit3,
    Star,
    Globe,
    Download,
    Play,
    Plug,
    Cloud,
    CloudOff
} from 'lucide-react';
import { Spinner, Table, Form, Badge, Button, Modal, Card, Row, Col, Alert } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';
import {
    AZUN_IMPRESSORA_DOWNLOAD_URL,
    checkLocalPrintBridges,
    pairLocalPrintServiceWithCloud,
    listLocalPrinters,
    buildTestEscPosTicket,
    printRawEscPos,
    printThermalViaBrowser,
    parseNetworkTarget,
    connectWebSerialPrinter,
    disconnectWebSerialPrinter
} from '../../services/printerService';

export default function ImpressorasPanel() {
    const [abaAtiva, setAbaAtiva] = useState('maquinas');
    const [impressoras, setImpressoras] = useState([]);
    const [categorias, setCategorias] = useState([]);
    const [loading, setLoading] = useState(true);

    // Status do serviço dedicado AzunImpressora (services.msc) + Nuvem (site fechado) + Web Serial
    const [bridgeStatus, setBridgeStatus] = useState({
        azunImpressora: false,
        serviceName: 'AzunImpressora',
        serviceMode: null,
        serviceVersion: null,
        printersCount: null,
        cloudConfigured: false,
        cloudConnected: false,
        cloudTenantId: 0,
        cloudStoreName: '',
        cloudLastError: '',
        cloudPrintedCount: 0,
        remoteAgentOnline: false,
        remoteAgentHost: null,
        needsUpgrade: false,
        webSerialSupported: false,
        webSerialConnected: false,
        checking: true
    });
    const [pareandoNuvem, setPareandoNuvem] = useState(false);

    // Modal de criação/edição
    const [modalOpen, setModalOpen] = useState(false);
    const [editandoId, setEditandoId] = useState(null);
    const [tipoConexaoModal, setTipoConexaoModal] = useState('USB');
    const [novaImpressora, setNovaImpressora] = useState({
        nome: '',
        endereco_ip: '',
        porta: '9100',
        largura_papel: 80,
        is_padrao: false
    });
    const [localPrinters, setLocalPrinters] = useState([]);
    const [buscandoPrinters, setBuscandoPrinters] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [testandoId, setTestandoId] = useState(null);
    const [ultimoErroTeste, setUltimoErroTeste] = useState(null);

    // Automação
    const [configAutomacao, setConfigAutomacao] = useState({
        IMPRIMIR_TERMICA_AUTO: false,
        IMPRIMIR_A4_AUTO: false
    });
    const [loadingConfig, setLoadingConfig] = useState(false);

    const verificarConectores = useCallback(async ({ forcePair = false } = {}) => {
        setBridgeStatus(prev => ({ ...prev, checking: true }));
        let remoteStatus = null;
        let needsUpgrade = false;

        try {
            // Tenta parear automaticamente o serviço AzunImpressora local com esta loja
            const pairRes = await pairLocalPrintServiceWithCloud(api, { force: forcePair });
            if (pairRes?.reason === 'upgrade_required') {
                needsUpgrade = true;
            }
            if (pairRes?.creds) {
                remoteStatus = pairRes.creds;
            }
        } catch (_) {}

        if (!remoteStatus) {
            try {
                const { data } = await api.get('/impressoras/agente/credenciais');
                remoteStatus = data;
            } catch (_) {}
        }

        const st = await checkLocalPrintBridges();
        setBridgeStatus({
            ...st,
            remoteAgentOnline: Boolean(remoteStatus?.agent_online),
            remoteAgentHost: remoteStatus?.agent_host || null,
            needsUpgrade,
            checking: false
        });
    }, []);

    const handleParearNuvem = async () => {
        try {
            setPareandoNuvem(true);
            const res = await pairLocalPrintServiceWithCloud(api, { force: true });
            if (res.ok) {
                toast.success('AzunImpressora conectado à nuvem! Agora imprime mesmo com o navegador fechado.');
            } else if (res.reason === 'upgrade_required') {
                toast.warning('Baixe e execute o AzunImpressora.exe v2.0 para ativar a impressão com o site fechado.');
            } else if (res.reason === 'service_offline') {
                toast.warning('Instale e inicie o AzunImpressora.exe neste computador primeiro.');
            } else {
                toast.error(res.error || 'Não foi possível parear o serviço com a loja.');
            }
            await verificarConectores();
        } finally {
            setPareandoNuvem(false);
        }
    };

    const carregarDados = async () => {
        try {
            setLoading(true);
            const [resImp, resCat, resConfigTermica, resConfigA4] = await Promise.all([
                api.get('/impressoras'),
                api.get('/categorias'),
                api.get('/configuracoes/IMPRIMIR_TERMICA_AUTO').catch(() => ({ data: { valor: 'false' } })),
                api.get('/configuracoes/IMPRIMIR_A4_AUTO').catch(() => ({ data: { valor: 'false' } }))
            ]);

            setImpressoras(resImp.data || []);
            setCategorias(resCat.data || []);

            setConfigAutomacao({
                IMPRIMIR_TERMICA_AUTO: resConfigTermica.data?.valor === 'true',
                IMPRIMIR_A4_AUTO: resConfigA4.data?.valor === 'true'
            });
        } catch (error) {
            toast.error('Erro ao carregar configurações de impressão.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        carregarDados();
        verificarConectores();
    }, [verificarConectores]);

    const handleToggleAutomacao = async (chave, valorAtual) => {
        try {
            setLoadingConfig(true);
            const novoValor = !valorAtual;
            await api.post('/configuracoes', { chave, valor: String(novoValor) });
            setConfigAutomacao(prev => ({ ...prev, [chave]: novoValor }));
            toast.success('Preferência de automação atualizada!');
        } catch (error) {
            toast.error('Erro ao salvar preferência.');
        } finally {
            setLoadingConfig(false);
        }
    };

    const handleConectarWebSerial = async () => {
        try {
            if (bridgeStatus.webSerialConnected) {
                await disconnectWebSerialPrinter();
                toast.info('Impressora USB Web Serial desconectada.');
            } else {
                await connectWebSerialPrinter(9600);
                toast.success('Impressora USB conectada direto no navegador (Web Serial)!');
            }
            verificarConectores();
        } catch (err) {
            if (err?.name !== 'NotFoundError') {
                toast.error(err?.message || 'Não foi possível conectar na porta USB.');
            }
        }
    };

    const abrirModalNova = () => {
        setEditandoId(null);
        setTipoConexaoModal('USB');
        setNovaImpressora({
            nome: '',
            endereco_ip: '',
            porta: '9100',
            largura_papel: 80,
            is_padrao: impressoras.length === 0
        });
        setLocalPrinters([]);
        setModalOpen(true);
    };

    const abrirModalEditar = (imp) => {
        setEditandoId(imp.id_impressora);
        const tipo = String(imp.tipo_conexao || 'REDE').toUpperCase();
        setTipoConexaoModal(tipo === 'REDE' ? 'REDE' : 'USB');
        if (tipo === 'REDE') {
            const { host, port } = parseNetworkTarget(imp.endereco_ip);
            setNovaImpressora({
                nome: imp.nome || '',
                endereco_ip: host,
                porta: String(port || 9100),
                largura_papel: Number(imp.largura_papel) || 80,
                is_padrao: Boolean(imp.is_padrao)
            });
        } else {
            setNovaImpressora({
                nome: imp.nome || '',
                endereco_ip: imp.endereco_ip || '',
                porta: '9100',
                largura_papel: Number(imp.largura_papel) || 80,
                is_padrao: Boolean(imp.is_padrao)
            });
        }
        setModalOpen(true);
    };

    const handleSalvarImpressora = async () => {
        const nomeLimpo = String(novaImpressora.nome || '').trim();
        let enderecoFinal = String(novaImpressora.endereco_ip || '').trim();

        if (!nomeLimpo) return toast.warning('Digite um nome para identificar a impressora (ex: Caixa ou Cozinha).');
        if (!enderecoFinal) {
            if (tipoConexaoModal === 'REDE') {
                return toast.warning('Informe o endereço IP da impressora de rede (ex: 192.168.1.110).');
            }
            enderecoFinal = 'Impressora Padrão Windows';
        }

        if (tipoConexaoModal === 'REDE') {
            const { host } = parseNetworkTarget(enderecoFinal);
            const portaNum = parseInt(novaImpressora.porta, 10) || 9100;
            enderecoFinal = portaNum !== 9100 ? `${host}:${portaNum}` : host;
        }

        setSalvando(true);
        try {
            const payload = {
                nome: nomeLimpo,
                tipo_conexao: tipoConexaoModal,
                endereco_ip: enderecoFinal,
                largura_papel: Number(novaImpressora.largura_papel) || 80,
                is_padrao: Boolean(novaImpressora.is_padrao || (!editandoId && impressoras.length === 0))
            };

            if (editandoId) {
                await api.put(`/impressoras/${editandoId}`, payload);
                toast.success('Impressora atualizada com sucesso!');
            } else {
                await api.post('/impressoras', payload);
                toast.success('Impressora cadastrada com sucesso!');
            }
            setModalOpen(false);
            carregarDados();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Erro ao salvar impressora.');
        } finally {
            setSalvando(false);
        }
    };

    const handleDefinirPadrao = async (imp) => {
        try {
            await api.put(`/impressoras/${imp.id_impressora}`, { is_padrao: true });
            toast.success(`"${imp.nome}" definida como impressora padrão!`);
            carregarDados();
        } catch (_) {
            toast.error('Erro ao definir impressora padrão.');
        }
    };

    const handleRemoverImpressora = async (id) => {
        if (!window.confirm('Deseja realmente remover esta impressora? As categorias vinculadas voltarão para o padrão.')) return;
        try {
            await api.delete(`/impressoras/${id}`);
            toast.success('Impressora removida!');
            carregarDados();
        } catch (error) {
            toast.error('Erro ao remover impressora.');
        }
    };

    const handleVincularCategoria = async (idCategoria, idImpressora) => {
        try {
            await api.put(`/impressoras/categorias/${idCategoria}`, { id_impressora: idImpressora || null });
            setCategorias(prev => prev.map(c => c.id_categoria === idCategoria ? { ...c, id_impressora: idImpressora ? Number(idImpressora) : null } : c));
            toast.success('Regra de roteamento atualizada!');
        } catch (error) {
            toast.error('Erro ao atualizar regra.');
        }
    };

    const buscarImpressorasLocais = async () => {
        setBuscandoPrinters(true);
        try {
            const { engine, printers } = await listLocalPrinters();
            setLocalPrinters(printers);
            if (printers.length > 0 && !novaImpressora.endereco_ip) {
                setNovaImpressora(prev => ({ ...prev, endereco_ip: printers[0] }));
            }
            toast.success(`${printers.length} impressora(s) encontrada(s) via ${engine}!`);
            verificarConectores();
        } catch (error) {
            toast.info(error.message, { autoClose: 6000 });
        } finally {
            setBuscandoPrinters(false);
        }
    };

    const testarImpressao = async (imp) => {
        setTestandoId(imp.id_impressora);
        setUltimoErroTeste(null);
        try {
            const escpos = buildTestEscPosTicket(imp);
            const result = await printRawEscPos(imp, escpos, { allowBrowserFallback: true });
            toast.success(`Teste enviado via ${result.engine}!`);
            verificarConectores();
        } catch (error) {
            const msg = error?.message || 'Erro ao enviar teste de impressão.';
            setUltimoErroTeste({ imp, message: msg });
            toast.error(msg, { autoClose: 6000 });
        } finally {
            setTestandoId(null);
        }
    };

    const testarPeloNavegador = (imp) => {
        try {
            printThermalViaBrowser(imp);
            toast.info('Janela de impressão térmica aberta pelo navegador!');
        } catch (err) {
            toast.error(err.message);
        }
    };

    if (loading) return <div className="text-center mt-5"><Spinner animation="border" variant="primary" /></div>;

    return (
        <div className="bg-white rounded-4 shadow-sm border overflow-hidden">
            <div className="d-flex border-bottom bg-light">
                <button
                    className={`btn flex-grow-1 py-3 border-0 rounded-0 fw-bold d-flex justify-content-center align-items-center gap-2 ${abaAtiva === 'maquinas' ? 'bg-white text-primary border-bottom border-primary border-3' : 'text-secondary'}`}
                    onClick={() => setAbaAtiva('maquinas')}
                >
                    <Printer size={20} /> Máquinas
                </button>
                <button
                    className={`btn flex-grow-1 py-3 border-0 rounded-0 fw-bold d-flex justify-content-center align-items-center gap-2 ${abaAtiva === 'regras' ? 'bg-white text-primary border-bottom border-primary border-3' : 'text-secondary'}`}
                    onClick={() => setAbaAtiva('regras')}
                >
                    <Settings size={20} /> Roteamento
                </button>
                <button
                    className={`btn flex-grow-1 py-3 border-0 rounded-0 fw-bold d-flex justify-content-center align-items-center gap-2 ${abaAtiva === 'automacao' ? 'bg-white text-primary border-bottom border-primary border-3' : 'text-secondary'}`}
                    onClick={() => setAbaAtiva('automacao')}
                >
                    <Cpu size={20} /> Automação e Fluxo
                </button>
            </div>

            <div className="p-4">
                {abaAtiva === 'maquinas' && (
                    <>
                        {/* Painel do Serviço Dedicado AzunImpressora (services.msc) — 100% SEM QZ TRAY */}
                        <div className="p-3 rounded-4 border bg-light mb-4 d-flex flex-wrap justify-content-between align-items-center gap-3">
                            <div className="d-flex flex-wrap align-items-center gap-3">
                                <div className="d-flex align-items-center gap-2">
                                    {bridgeStatus.checking ? (
                                        <Spinner size="sm" animation="border" variant="primary" />
                                    ) : bridgeStatus.azunImpressora ? (
                                        <CheckCircle2 size={20} className="text-success" />
                                    ) : (
                                        <XCircle size={20} className="text-danger" />
                                    )}
                                    <div>
                                        <span className="fw-bold small d-block lh-1">
                                            Serviço Windows: {bridgeStatus.serviceName || 'AzunImpressora'} {bridgeStatus.serviceVersion ? `v${bridgeStatus.serviceVersion}` : ''} (services.msc)
                                        </span>
                                        <small className={bridgeStatus.azunImpressora ? 'text-success fw-semibold d-block mt-1' : 'text-muted d-block mt-1'} style={{ fontSize: '11px' }}>
                                            {bridgeStatus.azunImpressora
                                                ? `Ativo em 127.0.0.1:18457${bridgeStatus.printersCount !== null ? ` • ${bridgeStatus.printersCount} impressora(s) no Windows` : ''} — USB RAW + Rede TCP 9100`
                                                : 'Não instalado/iniciado neste PC — baixe o AzunImpressora.exe e dê 2 cliques para registrar no services.msc'}
                                        </small>
                                        <small className="d-flex align-items-center gap-1 mt-1" style={{ fontSize: '11px' }}>
                                            {bridgeStatus.cloudConnected ? (
                                                <span className="text-success fw-bold d-inline-flex align-items-center gap-1">
                                                    <Cloud size={13} /> Nuvem conectada ({bridgeStatus.cloudStoreName || `Loja #${bridgeStatus.cloudTenantId}`}) — imprime do app Comanda MESMO com o navegador fechado!
                                                    {bridgeStatus.cloudPrintedCount > 0 ? ` (${bridgeStatus.cloudPrintedCount} impresso(s))` : ''}
                                                </span>
                                            ) : bridgeStatus.remoteAgentOnline ? (
                                                <span className="text-success fw-semibold d-inline-flex align-items-center gap-1">
                                                    <Cloud size={13} /> Serviço em nuvem ativo no PC "{bridgeStatus.remoteAgentHost || 'Caixa'}" — pronto para imprimir do app Comanda com o site fechado!
                                                </span>
                                            ) : bridgeStatus.needsUpgrade ? (
                                                <span className="text-warning fw-bold d-inline-flex align-items-center gap-1">
                                                    <CloudOff size={13} /> Versão antiga instalada — clique em "Atualizar AzunImpressora.exe" para imprimir com o site fechado.
                                                </span>
                                            ) : (
                                                <span className="text-secondary d-inline-flex align-items-center gap-1">
                                                    <CloudOff size={13} /> {bridgeStatus.cloudLastError ? `Nuvem: ${bridgeStatus.cloudLastError}` : 'Modo segundo plano (site fechado) aguardando pareamento com o PC da loja.'}
                                                </span>
                                            )}
                                        </small>
                                    </div>
                                </div>
                            </div>

                            <div className="d-flex flex-wrap align-items-center gap-2">
                                <a
                                    href={AZUN_IMPRESSORA_DOWNLOAD_URL}
                                    download="AzunImpressora.exe"
                                    className={`btn btn-sm ${(!bridgeStatus.azunImpressora || bridgeStatus.needsUpgrade) ? 'btn-primary' : 'btn-outline-secondary'} d-flex align-items-center gap-1 fw-bold`}
                                    title="Baixe e execute 1 vez para instalar/atualizar o serviço AzunImpressora v2.0 no services.msc"
                                >
                                    <Download size={14} /> {bridgeStatus.needsUpgrade ? 'Atualizar AzunImpressora.exe' : bridgeStatus.azunImpressora ? 'Reinstalar AzunImpressora.exe' : 'Baixar AzunImpressora.exe'}
                                </a>
                                {bridgeStatus.azunImpressora && !bridgeStatus.needsUpgrade && !bridgeStatus.cloudConnected && (
                                    <Button
                                        size="sm"
                                        variant="success"
                                        onClick={handleParearNuvem}
                                        disabled={pareandoNuvem}
                                        className="d-flex align-items-center gap-1 fw-bold"
                                        title="Vincula este computador à loja para imprimir mesmo com o navegador fechado"
                                    >
                                        {pareandoNuvem ? <Spinner size="sm" animation="border" /> : <Cloud size={14} />}
                                        Conectar Nuvem
                                    </Button>
                                )}
                                {bridgeStatus.webSerialSupported && (
                                    <Button
                                        size="sm"
                                        variant={bridgeStatus.webSerialConnected ? 'success' : 'outline-dark'}
                                        onClick={handleConectarWebSerial}
                                        className="d-flex align-items-center gap-1 fw-semibold"
                                        title="Conecta direto em impressora térmica USB (porta COM) pelo Chrome/Edge"
                                    >
                                        <Plug size={14} /> {bridgeStatus.webSerialConnected ? 'USB Direto Ativo' : 'USB Direto'}
                                    </Button>
                                )}
                                <Button
                                    size="sm"
                                    variant="outline-primary"
                                    onClick={verificarConectores}
                                    disabled={bridgeStatus.checking}
                                    className="d-flex align-items-center gap-1 fw-semibold"
                                >
                                    <RefreshCw size={14} className={bridgeStatus.checking ? 'spin-icon' : ''} /> Reverificar
                                </Button>
                            </div>
                        </div>

                        {ultimoErroTeste && (
                            <Alert variant="warning" dismissible onClose={() => setUltimoErroTeste(null)} className="rounded-4 mb-4">
                                <div className="fw-bold mb-1">Falha ao testar "{ultimoErroTeste.imp.nome}"</div>
                                <div className="small mb-2">{ultimoErroTeste.message}</div>
                                <div className="d-flex flex-wrap gap-2">
                                    <Button size="sm" variant="dark" onClick={() => testarPeloNavegador(ultimoErroTeste.imp)} className="d-flex align-items-center gap-1">
                                        <Globe size={14} /> Imprimir pelo Navegador
                                    </Button>
                                    <Button size="sm" variant="outline-dark" onClick={() => abrirModalEditar(ultimoErroTeste.imp)}>
                                        Corrigir IP / Nome
                                    </Button>
                                </div>
                            </Alert>
                        )}

                        <div className="d-flex justify-content-between align-items-center mb-4">
                            <div>
                                <h5 className="fw-bold mb-0">Dispositivos Ativos</h5>
                                <small className="text-secondary">Configure impressoras térmicas USB ou Rede TCP/IP — sem precisar de QZ Tray.</small>
                            </div>
                            <Button variant="primary" className="fw-bold d-flex align-items-center gap-2" onClick={abrirModalNova}>
                                <Plus size={18} /> Nova Impressora
                            </Button>
                        </div>

                        {impressoras.length === 0 ? (
                            <div className="text-center py-5 border rounded-4 bg-light">
                                <Printer size={40} className="text-secondary mb-2 opacity-50" />
                                <h6 className="fw-bold">Nenhuma impressora cadastrada</h6>
                                <p className="small text-secondary mb-3">Cadastre uma impressora térmica USB ou de Rede para imprimir cupons e comandas.</p>
                                <Button variant="primary" onClick={abrirModalNova}>Cadastrar Primeira Impressora</Button>
                            </div>
                        ) : (
                            <div className="row g-3">
                                {impressoras.map(imp => {
                                    const isRede = String(imp.tipo_conexao).toUpperCase() === 'REDE';
                                    const net = isRede ? parseNetworkTarget(imp.endereco_ip) : null;
                                    const destinoLabel = isRede ? `${net.host}:${net.port}` : (imp.endereco_ip || 'Impressora Padrão Windows');
                                    const isTestando = testandoId === imp.id_impressora;

                                    return (
                                        <div className="col-md-6 col-lg-4" key={imp.id_impressora}>
                                            <div className="border rounded-4 p-3 position-relative bg-white shadow-sm h-100 d-flex flex-column">
                                                <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                                                    <div className="d-flex align-items-center gap-2">
                                                        <span className={`p-2 rounded-3 ${isRede ? 'bg-primary-subtle text-primary' : 'bg-info-subtle text-info'}`}>
                                                            {isRede ? <Network size={18} /> : <Usb size={18} />}
                                                        </span>
                                                        <div>
                                                            <h6 className="fw-bold mb-0">{imp.nome}</h6>
                                                            <small className="text-secondary">{imp.largura_papel || 80}mm • {isRede ? 'Rede TCP/IP' : 'USB / Local'}</small>
                                                        </div>
                                                    </div>
                                                    {imp.is_padrao && <Badge bg="success">Padrão</Badge>}
                                                </div>

                                                <div className="bg-light rounded-3 px-2.5 py-2 my-2 small text-dark font-monospace text-truncate" title={destinoLabel}>
                                                    {destinoLabel}
                                                </div>

                                                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 border-top pt-2 mt-auto">
                                                    <div className="d-flex gap-2">
                                                        <Button
                                                            size="sm"
                                                            variant="primary"
                                                            disabled={isTestando}
                                                            onClick={() => testarImpressao(imp)}
                                                            className="d-flex align-items-center gap-1 fw-semibold"
                                                        >
                                                            {isTestando ? <Spinner size="sm" animation="border" /> : <Play size={13} />}
                                                            Testar
                                                        </Button>
                                                        <Button
                                                            size="sm"
                                                            variant="outline-secondary"
                                                            onClick={() => testarPeloNavegador(imp)}
                                                            title="Imprimir cupom de teste pela janela do navegador"
                                                        >
                                                            <Globe size={14} />
                                                        </Button>
                                                    </div>

                                                    <div className="d-flex align-items-center gap-2">
                                                        {!imp.is_padrao && (
                                                            <Button
                                                                variant="link"
                                                                className="text-success p-0 text-decoration-none small"
                                                                onClick={() => handleDefinirPadrao(imp)}
                                                                title="Definir como padrão"
                                                            >
                                                                <Star size={15} />
                                                            </Button>
                                                        )}
                                                        <Button
                                                            variant="link"
                                                            className="text-secondary p-0 text-decoration-none small"
                                                            onClick={() => abrirModalEditar(imp)}
                                                            title="Editar"
                                                        >
                                                            <Edit3 size={15} />
                                                        </Button>
                                                        <Button
                                                            variant="link"
                                                            className="text-danger p-0 text-decoration-none small"
                                                            onClick={() => handleRemoverImpressora(imp.id_impressora)}
                                                        >
                                                            Remover
                                                        </Button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}

                {abaAtiva === 'regras' && (
                    <div className="border rounded-4 overflow-hidden">
                        <Table hover className="mb-0 align-middle">
                            <thead className="bg-light">
                                <tr>
                                    <th className="py-3 px-4 small text-uppercase">Categoria</th>
                                    <th className="py-3 px-4 small text-uppercase">Destino</th>
                                </tr>
                            </thead>
                            <tbody>
                                {categorias.map(cat => (
                                    <tr key={cat.id_categoria}>
                                        <td className="px-4 py-3 fw-bold">{cat.nome}</td>
                                        <td className="px-4 py-3">
                                            <Form.Select
                                                value={cat.id_impressora || ''}
                                                onChange={(e) => handleVincularCategoria(cat.id_categoria, e.target.value)}
                                                className="shadow-sm border-light-subtle"
                                            >
                                                <option value="">Impressora Padrão (Caixa)</option>
                                                {impressoras.map(imp => (
                                                    <option key={imp.id_impressora} value={imp.id_impressora}>{imp.nome} ({imp.tipo_conexao})</option>
                                                ))}
                                            </Form.Select>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    </div>
                )}

                {abaAtiva === 'automacao' && (
                    <div>
                        <div className="mb-4">
                            <h5 className="fw-bold mb-0">Impressão em Tempo Real</h5>
                            <small className="text-secondary">Determine o comportamento do sistema assim que novos pedidos caírem no e-commerce ou iFood.</small>
                        </div>

                        <Row className="g-3">
                            <Col md={6}>
                                <Card className="border rounded-4 p-3 bg-light shadow-sm">
                                    <div className="d-flex justify-content-between align-items-start">
                                        <div>
                                            <h6 className="fw-bold mb-1 text-dark">Cupom Térmico Automático</h6>
                                            <p className="small text-secondary mb-0">Manda ordens diretamente para a impressora padrão do caixa sem intervenção humana.</p>
                                        </div>
                                        <Form.Check
                                            type="switch"
                                            id="termica-auto-switch"
                                            disabled={loadingConfig}
                                            checked={configAutomacao.IMPRIMIR_TERMICA_AUTO}
                                            onChange={() => handleToggleAutomacao('IMPRIMIR_TERMICA_AUTO', configAutomacao.IMPRIMIR_TERMICA_AUTO)}
                                            style={{ transform: 'scale(1.2)' }}
                                        />
                                    </div>
                                </Card>
                            </Col>

                            <Col md={6}>
                                <Card className="border rounded-4 p-3 bg-light shadow-sm">
                                    <div className="d-flex justify-content-between align-items-start">
                                        <div>
                                            <h6 className="fw-bold mb-1 text-dark">Abertura Automática A4</h6>
                                            <p className="small text-secondary mb-0">Abre uma janela pop-up com a folha de expedição A4 no monitor principal ao receber a venda.</p>
                                        </div>
                                        <Form.Check
                                            type="switch"
                                            id="a4-auto-switch"
                                            disabled={loadingConfig}
                                            checked={configAutomacao.IMPRIMIR_A4_AUTO}
                                            onChange={() => handleToggleAutomacao('IMPRIMIR_A4_AUTO', configAutomacao.IMPRIMIR_A4_AUTO)}
                                            style={{ transform: 'scale(1.2)' }}
                                        />
                                    </div>
                                </Card>
                            </Col>
                        </Row>
                    </div>
                )}
            </div>

            <Modal show={modalOpen} onHide={() => setModalOpen(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title className="fw-bold">{editandoId ? 'Editar Impressora' : 'Adicionar Impressora'}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <div className="d-flex gap-2 mb-4">
                        <Button
                            variant={tipoConexaoModal === 'USB' ? 'primary' : 'outline-secondary'}
                            className="flex-grow-1 fw-bold d-flex align-items-center justify-content-center gap-2"
                            onClick={() => {
                                setTipoConexaoModal('USB');
                                if (tipoConexaoModal !== 'USB') {
                                    setNovaImpressora(prev => ({ ...prev, endereco_ip: '' }));
                                }
                            }}
                        >
                            <Usb size={16} /> USB / Local
                        </Button>
                        <Button
                            variant={tipoConexaoModal === 'REDE' ? 'primary' : 'outline-secondary'}
                            className="flex-grow-1 fw-bold d-flex align-items-center justify-content-center gap-2"
                            onClick={() => {
                                setTipoConexaoModal('REDE');
                                if (tipoConexaoModal !== 'REDE') {
                                    setNovaImpressora(prev => ({ ...prev, endereco_ip: '', porta: '9100' }));
                                }
                            }}
                        >
                            <Network size={16} /> Rede / Wi-Fi
                        </Button>
                    </div>

                    <Form.Group className="mb-3">
                        <Form.Label className="fw-bold small text-secondary">Nome na Tela</Form.Label>
                        <Form.Control
                            type="text"
                            placeholder={tipoConexaoModal === 'REDE' ? 'Ex: Cozinha Quente' : 'Ex: Impressora do Caixa'}
                            value={novaImpressora.nome}
                            onChange={e => setNovaImpressora({ ...novaImpressora, nome: e.target.value })}
                        />
                    </Form.Group>

                    {tipoConexaoModal === 'REDE' ? (
                        <Row className="g-2 mb-3">
                            <Col xs={8}>
                                <Form.Group>
                                    <Form.Label className="fw-bold small text-secondary">Endereço IP</Form.Label>
                                    <Form.Control
                                        type="text"
                                        placeholder="Ex: 192.168.1.110"
                                        value={novaImpressora.endereco_ip}
                                        onChange={e => setNovaImpressora({ ...novaImpressora, endereco_ip: e.target.value })}
                                    />
                                </Form.Group>
                            </Col>
                            <Col xs={4}>
                                <Form.Group>
                                    <Form.Label className="fw-bold small text-secondary">Porta TCP</Form.Label>
                                    <Form.Control
                                        type="number"
                                        placeholder="9100"
                                        value={novaImpressora.porta}
                                        onChange={e => setNovaImpressora({ ...novaImpressora, porta: e.target.value })}
                                    />
                                </Form.Group>
                            </Col>
                        </Row>
                    ) : (
                        <div className="bg-light p-3 rounded-4 border mb-3">
                            <Form.Group className="mb-2">
                                <Form.Label className="fw-bold small text-secondary">Impressora Instalada no Windows</Form.Label>
                                <div className="d-flex gap-2 mb-2">
                                    <Form.Select
                                        value={localPrinters.includes(novaImpressora.endereco_ip) ? novaImpressora.endereco_ip : ''}
                                        onChange={e => setNovaImpressora({ ...novaImpressora, endereco_ip: e.target.value })}
                                        disabled={localPrinters.length === 0}
                                    >
                                        <option value="">
                                            {localPrinters.length > 0
                                                ? 'Selecione uma impressora detectada...'
                                                : 'Clique em Buscar (com serviço AzunImpressora ativo)'}
                                        </option>
                                        {localPrinters.map(p => <option key={p} value={p}>{p}</option>)}
                                    </Form.Select>
                                    <Button variant="dark" onClick={buscarImpressorasLocais} disabled={buscandoPrinters}>
                                        {buscandoPrinters ? <Spinner size="sm" animation="border" /> : 'Buscar'}
                                    </Button>
                                </div>
                                <Form.Control
                                    type="text"
                                    size="sm"
                                    placeholder="Ou digite o nome (ex: POS-80, ELGIN i9) — ou deixe em branco para usar o Navegador"
                                    value={novaImpressora.endereco_ip}
                                    onChange={e => setNovaImpressora({ ...novaImpressora, endereco_ip: e.target.value })}
                                />
                            </Form.Group>
                        </div>
                    )}

                    <Row className="g-2 align-items-end">
                        <Col xs={7}>
                            <Form.Group>
                                <Form.Label className="fw-bold small text-secondary">Largura do Papel</Form.Label>
                                <Form.Select
                                    value={novaImpressora.largura_papel}
                                    onChange={e => setNovaImpressora({ ...novaImpressora, largura_papel: Number(e.target.value) })}
                                >
                                    <option value={80}>80mm (48 colunas — Padrão)</option>
                                    <option value={58}>58mm (32 colunas — Compacta)</option>
                                </Form.Select>
                            </Form.Group>
                        </Col>
                        <Col xs={5}>
                            <Form.Check
                                type="switch"
                                id="chk-imp-padrao"
                                label="Padrão"
                                className="fw-semibold small mb-2"
                                checked={novaImpressora.is_padrao}
                                onChange={e => setNovaImpressora({ ...novaImpressora, is_padrao: e.target.checked })}
                            />
                        </Col>
                    </Row>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="primary" className="w-100 fw-bold" disabled={salvando} onClick={handleSalvarImpressora}>
                        {salvando ? <Spinner size="sm" animation="border" /> : (editandoId ? 'Salvar Alterações' : 'Salvar Máquina')}
                    </Button>
                </Modal.Footer>
            </Modal>

            <style>{`
                .spin-icon { animation: spinIcon 1s linear infinite; }
                @keyframes spinIcon { 100% { transform: rotate(360deg); } }
            `}</style>
        </div>
    );
}
