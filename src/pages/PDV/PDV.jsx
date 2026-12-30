import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    getStatusCaixa,
    buscarProdutos,
    getPdvConfig,
    savePdvConfig,
    playPdvBeep,
    heartbeatSessaoCaixa
} from '../../components/modules/pdvManager/pdvService';
import ProductSearch from '../../components/modules/pdvManager/ProductSearch';
import Cart from '../../components/modules/pdvManager/Cart';
import CaixaModal from '../../components/modules/pdvManager/CaixaModal';
import PaymentModal from '../../components/modules/pdvManager/PaymentModal';
import MovimentacaoModal from '../../components/modules/pdvManager/MovimentacaoModal';
import ClienteModal from '../../components/modules/pdvManager/ClienteModal';
import ReceberCrediarioModal from '../../components/modules/pdvManager/ReceberCrediarioModal';
import useVendaAberta from '../../components/modules/pdvManager/useVendaAberta';
import SalesHistory from '../../components/modules/pdvManager/SalesHistory';
import DailyReportModal from '../../components/modules/pdvManager/DailyReportModal';
import BarcodeScannerModal from '../../components/modules/pdvManager/BarcodeScannerModal';
import PdvConfigModal from '../../components/modules/pdvManager/PdvConfigModal';
import PdvHelpModal from '../../components/modules/pdvManager/PdvHelpModal';
import CaixaSelectorModal from '../../components/modules/pdvManager/CaixaSelectorModal';
import CaixaComandas from '../../components/comanda/CaixaComandas';
import AgendamentosCaixa from '../../components/modules/pdvManager/AgendamentosCaixa';

import ComandaList from '../../components/comanda/ComandaList';
import ComandaDetalhe from '../../components/comanda/ComandaDetalhe';

import {
    LogOut,
    User,
    Tag,
    Clock,
    ArrowUpCircle,
    ArrowDownCircle,
    Printer,
    ShoppingCart,
    Menu,
    ScanLine,
    Receipt,
    LayoutGrid,
    ArrowLeft,
    CalendarClock,
    Settings,
    ShieldCheck,
    FileText,
    Keyboard,
    Home,
    Monitor
} from 'lucide-react';
import { Offcanvas, Button, Badge } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { usePermission } from '../../hooks/usePermission';
import api from '../../services/api';
import '../../styles/pdv-site.css';

export default function PDV() {
    const navigate = useNavigate();
    const { can, user } = usePermission();
    const podeMovimentarCaixa = can('FINANCEIRO_MANAGE');
    const podeVerRelatorio = can('FINANCEIRO_VIEW');
    const podeAlternarModoFiscal = Boolean(
        user?.is_dono ||
        user?.isAdmin ||
        user?.role === 'ADMIN' ||
        can('FISCAL_MANAGE') ||
        can('PDV_ALTERAR_MODO_FISCAL')
    );

    const [abaAtiva, setAbaAtiva] = useState('PDV');
    const [statusCaixa, setStatusCaixa] = useState('FECHADO');
    const [resumo, setResumo] = useState(null);
    const [loadingInit, setLoadingInit] = useState(true);
    const [cart, setCart] = useState([]);
    const [clienteSelecionado, setClienteSelecionado] = useState(null);
    const [cpfCnpjNota, setCpfCnpjNota] = useState('');

    // 🔒 Caixa Cadastrado Selecionado para Operação na Web (Exclusividade de Terminal e Série 51/52)
    const [caixaSelecionado, setCaixaSelecionado] = useState(() => {
        try {
            const saved = sessionStorage.getItem('azun_pdv_caixa_selecionado');
            return saved ? JSON.parse(saved) : null;
        } catch {
            return null;
        }
    });
    const [sessionToken, setSessionToken] = useState(() => {
        return sessionStorage.getItem('azun_pdv_session_token') || '';
    });
    const [modalSelectorOpen, setModalSelectorOpen] = useState(false);

    // Configurações persistentes do PDV (Fiscal / Não Fiscal, Série, Cenário, Impressão, Atalhos)
    const [pdvConfig, setPdvConfig] = useState(() => getPdvConfig());
    const [modalConfigOpen, setModalConfigOpen] = useState(false);
    const [modalConfigTab, setModalConfigTab] = useState('fiscal');
    const [modalHelpOpen, setModalHelpOpen] = useState(false);

    // Controle da mesa visualizada no caixa
    const [mesaSelecionada, setMesaSelecionada] = useState(null);

    const [modalCaixaOpen, setModalCaixaOpen] = useState(false);
    const [modalPaymentOpen, setModalPaymentOpen] = useState(false);
    const [modalMovimentacao, setModalMovimentacao] = useState({ open: false, tipo: 'ENTRADA' });
    const [modalClienteOpen, setModalClienteOpen] = useState(false);
    const [clienteReceber, setClienteReceber] = useState(null);
    const [modalRelatorioOpen, setModalRelatorioOpen] = useState(false);
    const [showMobileCart, setShowMobileCart] = useState(false);
    const [showMobileMenu, setShowMobileMenu] = useState(false);

    const [modalScannerOpen, setModalScannerOpen] = useState(false);

    // Venda aberta compartilhada com o PDV de computador do mesmo caixa
    useVendaAberta({
        caixaId: caixaSelecionado?.id,
        cart, setCart,
        cliente: clienteSelecionado, setCliente: setClienteSelecionado,
        cpf: cpfCnpjNota, setCpf: setCpfCnpjNota,
        pausado: modalPaymentOpen
    });
    const searchInputRef = useRef(null);
    const barcodeBuffer = useRef('');
    const barcodeTimeout = useRef(null);
    const isProcessingRef = useRef(false);

    // Visual do site (papel, tinta, azul arara e amarelo) só nesta página, inclusive nos popups
    useEffect(() => {
        document.body.classList.add('pdv-site');
        return () => document.body.classList.remove('pdv-site');
    }, []);

    useEffect(() => {
        loadStatus();

        // 🟢 Recupera pedido cancelado/clonado para gerar novo pedido no PDV
        try {
            const rawClone = localStorage.getItem('azun_clone_order');
            if (rawClone) {
                const orderData = JSON.parse(rawClone);
                localStorage.removeItem('azun_clone_order');
                if (orderData?.itens && Array.isArray(orderData.itens) && orderData.itens.length > 0) {
                    setCart(orderData.itens);
                    if (orderData.cliente) {
                        setClienteSelecionado(orderData.cliente);
                    }
                    if (orderData.cpf_cnpj) {
                        setCpfCnpjNota(orderData.cpf_cnpj);
                    }
                    playPdvBeep('success');
                    toast.success(`Dados do Pedido #${orderData.origem_pedido_id || ''} importados com sucesso! Carrinho pronto para novo pedido.`);
                }
            }
        } catch (e) {
            console.error('Erro ao importar pedido clonado:', e);
        }
    }, []);

    // Alterna rapidamente entre Modo Fiscal (NFC-e) e Não Fiscal (Recibo)
    const handleToggleFiscalMode = useCallback(() => {
        if (!podeAlternarModoFiscal) {
            toast.error('Acesso restrito: Operadores de caixa não têm permissão para alterar o modo fiscal. Solicite a um gerente/administrador.');
            return;
        }
        if (pdvConfig?.caixa_fiscal === false && (pdvConfig.modo_fiscal === 'NAO_FISCAL' || pdvConfig.modo_fiscal === false)) {
            toast.warning('Este caixa é NÃO FISCAL: ele só vende sem nota. Para emitir NFC-e, selecione um caixa fiscal em Config (F10).');
            return;
        }
        setPdvConfig(prev => {
            const novoModo = (prev.modo_fiscal === 'NAO_FISCAL' || prev.modo_fiscal === false) ? 'NFCE' : 'NAO_FISCAL';
            const updated = savePdvConfig({ ...prev, modo_fiscal: novoModo });
            if (novoModo === 'NFCE') {
                toast.success('🟢 PDV alterado para MODO FISCAL (NFC-e SEFAZ)');
            } else {
                toast.info('⚪ PDV alterado para MODO NÃO FISCAL (Recibo Interno)');
            }
            return updated;
        });
    }, [podeAlternarModoFiscal, pdvConfig]);

    const abrirConfigPdv = (tab = 'caixas') => {
        setModalConfigTab(tab);
        setModalConfigOpen(true);
        setShowMobileMenu(false);
    };

    // Interceptador de saída da mesa
    const handleVoltarDasMesas = async () => {
        if (mesaSelecionada) {
            try {
                const { data } = await api.get('/comandas');
                const comandaAtual = data.find(c => c.id_pedido === mesaSelecionada.id_pedido);

                if (comandaAtual && (!comandaAtual.pedido_items || comandaAtual.pedido_items.length === 0)) {
                    const confirmar = window.confirm('A mesa está vazia.\nDeseja cancelar o atendimento e liberá-la?');
                    if (confirmar) {
                        await api.delete(`/comandas/${mesaSelecionada.id_pedido}`);
                        toast.success('Atendimento cancelado e mesa liberada!');
                    }
                }
            } catch (error) {
                console.error('Erro ao verificar status da comanda', error);
            }
            setMesaSelecionada(null);
        }
    };

    const mudarAba = (novaAba) => {
        if (abaAtiva === 'MESAS' && mesaSelecionada) {
            handleVoltarDasMesas();
        }
        setAbaAtiva(novaAba);
        setShowMobileMenu(false);
    };

    const processarCodigoBarras = async (codigoBruto) => {
        const codigo = codigoBruto?.trim();
        if (!codigo) return;

        if (isProcessingRef.current) return;
        isProcessingRef.current = true;

        try {
            const data = await buscarProdutos(codigo, 'geral');
            if (data && data.length === 1) {
                playPdvBeep('beep');
                handleAddProduct(data[0]);
                toast.success(`✅ ${data[0].nome} adicionado!`);
                setModalScannerOpen(false);
            } else if (data && data.length > 1) {
                toast.warning(`Mais de um produto compartilha o código ${codigo}. Use a barra de pesquisa.`);
            } else {
                playPdvBeep('error');
                toast.warning(`Nenhum produto encontrado com o código: ${codigo}`);
            }
        } catch (error) {
            toast.error('Erro ao buscar o produto pelo código.');
        } finally {
            setTimeout(() => { isProcessingRef.current = false; }, 500);
        }
    };

    // Atalhos Globais de Teclado (F1 a F10)
    useEffect(() => {
        const handleKeyDown = (e) => {
            // Se o modal de pagamento estiver aberto, ele gerencia seus próprios atalhos
            if (modalPaymentOpen) return;

            if (e.key === 'F1') {
                e.preventDefault();
                setModalHelpOpen(true);
                return;
            }
            if (e.key === 'F2') {
                e.preventDefault();
                if (cart.length > 0 && statusCaixa === 'ABERTO') {
                    setModalPaymentOpen(true);
                } else if (cart.length === 0) {
                    toast.info('Adicione pelo menos 1 produto na cesta para finalizar a venda (F2).');
                }
                return;
            }
            if (e.key === 'F3') {
                e.preventDefault();
                setModalClienteOpen(prev => !prev);
                return;
            }
            if (e.key === 'F4') {
                e.preventDefault();
                if (abaAtiva !== 'PDV') mudarAba('PDV');
                setTimeout(() => {
                    searchInputRef.current?.focus();
                    searchInputRef.current?.select?.();
                }, 50);
                return;
            }
            if (e.key === 'F5') {
                e.preventDefault();
                loadStatus();
                return;
            }
            if (e.key === 'F6') {
                e.preventDefault();
                mudarAba(abaAtiva === 'VENDAS' ? 'PDV' : 'VENDAS');
                return;
            }
            if (e.key === 'F7' && podeMovimentarCaixa) {
                e.preventDefault();
                setModalMovimentacao({ open: true, tipo: 'ENTRADA' });
                return;
            }
            if (e.key === 'F8' && podeMovimentarCaixa) {
                e.preventDefault();
                setModalMovimentacao({ open: true, tipo: 'SAIDA' });
                return;
            }
            if (e.key === 'F9') {
                e.preventDefault();
                handleToggleFiscalMode();
                return;
            }
            if (e.key === 'F10') {
                e.preventDefault();
                abrirConfigPdv('caixas');
                return;
            }

            // Leitor de código de barras quando foco não está em input
            if (statusCaixa === 'ABERTO' && abaAtiva === 'PDV') {
                if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'SELECT') {
                    if (e.key === 'Enter' && barcodeBuffer.current.length > 2) {
                        processarCodigoBarras(barcodeBuffer.current);
                        barcodeBuffer.current = '';
                        clearTimeout(barcodeTimeout.current);
                        return;
                    }

                    if (e.key.length === 1) {
                        barcodeBuffer.current += e.key;
                        clearTimeout(barcodeTimeout.current);
                        barcodeTimeout.current = setTimeout(() => {
                            barcodeBuffer.current = '';
                        }, 100);
                    }
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cart, statusCaixa, abaAtiva, modalPaymentOpen, podeMovimentarCaixa, handleToggleFiscalMode]);

    const loadStatus = async (caixaAlvo = null) => {
        const cx = caixaAlvo || caixaSelecionado;
        if (!cx) {
            setModalSelectorOpen(true);
            setLoadingInit(false);
            return;
        }

        setLoadingInit(true);
        try {
            const data = await getStatusCaixa();
            setStatusCaixa(data.status);
            if (data.status === 'ABERTO') {
                setResumo(data.dados);
                setModalCaixaOpen(false);
            } else {
                setModalCaixaOpen(true);
                setResumo(null);
            }
        } catch (error) {
            console.error('Erro ao verificar caixa:', error);
        } finally {
            setLoadingInit(false);
        }
    };

    const handleCaixaSelecionado = (caixa, token) => {
        setCaixaSelecionado(caixa);
        setSessionToken(token);
        sessionStorage.setItem('azun_pdv_caixa_selecionado', JSON.stringify(caixa));
        sessionStorage.setItem('azun_pdv_session_token', token);
        setModalSelectorOpen(false);

        // Atualiza a série web no config do PDV (Caixa 1 = 51, Caixa 2 = 52)
        const serieWebNum = caixa.serie_web || (50 + (caixa.numero_caixa || 1));
        setPdvConfig(prev => {
            const updated = savePdvConfig({
                ...prev,
                caixa_id: caixa.id,
                numero_caixa: caixa.numero_caixa,
                serie_numero: serieWebNum
            });
            return updated;
        });

        loadStatus(caixa);
    };

    // Heartbeat de Exclusividade: a cada 4 segundos checa se o Desktop (.EXE) assumiu este caixa
    useEffect(() => {
        if (!caixaSelecionado?.id || !sessionToken) return;

        const interval = setInterval(async () => {
            try {
                const data = await heartbeatSessaoCaixa({
                    caixa_id: caixaSelecionado.id,
                    session_token: sessionToken,
                    ambiente: 'WEB'
                });

                if (data?.desconectado) {
                    playPdvBeep('error');
                    toast.error(`⚠️ ${data.motivo || 'O caixa foi assumido no PDV Desktop (.EXE).'}`);
                    setCaixaSelecionado(null);
                    setSessionToken('');
                    sessionStorage.removeItem('azun_pdv_caixa_selecionado');
                    sessionStorage.removeItem('azun_pdv_session_token');
                    setModalSelectorOpen(true);
                }
            } catch (err) {
                console.warn('Heartbeat do caixa falhou temporariamente:', err);
            }
        }, 4000);

        return () => clearInterval(interval);
    }, [caixaSelecionado, sessionToken]);

    const handleAddProduct = (produto) => {
        setCart((prev) => {
            const exists = prev.find(p => p.id_produto === produto.id_produto);
            if (exists) {
                return prev.map(p => p.id_produto === produto.id_produto ? { ...p, quantidade: Number(p.quantidade) + 1 } : p);
            }
            return [...prev, { ...produto, quantidade: 1 }];
        });
    };

    const handleUpdateQuantity = (id, newQtd) => {
        if (newQtd <= 0 && newQtd !== '') return handleRemoveProduct(id);
        setCart(prev => prev.map(p => p.id_produto === id ? { ...p, quantidade: newQtd } : p));
    };

    const handleRemoveProduct = (id) => setCart(prev => prev.filter(p => p.id_produto !== id));

    const handleClearCart = () => {
        if (cart.length === 0) return;
        setCart([]);
        toast.info('Cesta limpa.');
    };

    const handleVendaSuccess = () => {
        setModalPaymentOpen(false);
        setCart([]);
        setClienteSelecionado(null);
        setCpfCnpjNota('');
        setShowMobileCart(false);
        loadStatus();
        setTimeout(() => searchInputRef.current?.focus(), 100);
    };

    const cartTotal = cart.reduce((acc, item) => acc + (Number(item.preco) * (Number(item.quantidade) || 0)), 0);
    const isFiscal = pdvConfig?.modo_fiscal && pdvConfig.modo_fiscal !== 'NAO_FISCAL';

    if (loadingInit) {
        return (
            <div className="d-flex vh-100 flex-column align-items-center justify-content-center" style={{ backgroundColor: 'var(--bg-main)' }}>
                <div className="spinner-border text-primary mb-3" role="status"></div>
                <strong className="text-uppercase small" style={{ color: 'var(--text-secondary)' }}>Sincronizando PDV Fiscal...</strong>
            </div>
        );
    }

    return (
        <div className="d-flex flex-column flex-md-row vh-100 overflow-hidden position-relative" style={{ backgroundColor: 'var(--bg-main)' }}>
            {/* Topbar Mobile */}
            <div className="pdv-mobilebar d-md-none p-3 d-flex justify-content-between align-items-center border-bottom shadow-sm z-3" style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)' }}>
                <Button variant="light" className="p-2 border-0 bg-transparent" onClick={() => setShowMobileMenu(true)} style={{ color: 'var(--text-primary)' }}>
                    <Menu size={24} />
                </Button>
                <div className="d-flex align-items-center gap-2">
                    <span className="fw-bold" style={{ color: 'var(--text-primary)', fontSize: '1.1rem' }}>PDV</span>
                    <Badge
                        bg={isFiscal ? 'success' : 'secondary'}
                        className="rounded-pill cursor-pointer"
                        onClick={handleToggleFiscalMode}
                        style={{ fontSize: '10px' }}
                    >
                        {isFiscal ? `FISCAL (${pdvConfig.modo_fiscal})` : 'NÃO FISCAL'}
                    </Badge>
                    <Button
                        variant="light"
                        className="p-1 px-2 border rounded-pill d-flex align-items-center gap-1 text-dark small"
                        onClick={() => setModalSelectorOpen(true)}
                        title="Alternar Caixa Cadastrado"
                    >
                        <Monitor size={12} className="text-primary" />
                        <span style={{ fontSize: '10px', fontWeight: 'bold' }}>{caixaSelecionado?.nome ? caixaSelecionado.nome.substring(0, 10) : 'Caixa'}</span>
                    </Button>
                </div>
                <div className="d-flex align-items-center gap-1">
                    <Button variant="light" className="p-1 border-0 bg-transparent text-secondary" onClick={() => abrirConfigPdv('FISCAL')} title="Configurações PDV">
                        <Settings size={20} />
                    </Button>
                    <Button variant="light" className="p-1 border-0 bg-transparent text-primary" onClick={() => setModalScannerOpen(true)} title="Câmera">
                        <ScanLine size={22} />
                    </Button>
                </div>
            </div>

            {/* Menu Lateral estilo Admin */}
            <Offcanvas
                show={showMobileMenu}
                onHide={() => setShowMobileMenu(false)}
                responsive="md"
                className="border-end shadow-sm"
                style={{ width: '94px', backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)' }}
            >
                <div className="d-flex flex-column align-items-center py-3 h-100">
                    {/* Botão Voltar ao Painel Admin */}
                    <div className="w-100 px-2 mb-2 pb-2 border-bottom text-center" style={{ borderColor: 'var(--border-color)' }}>
                        <button
                            type="button"
                            onClick={() => navigate('/')}
                            className="btn btn-sm border rounded-3 py-2 w-100 d-flex flex-column align-items-center justify-content-center hover-bg"
                            style={{ color: 'var(--text-secondary)', borderColor: 'var(--border-color)' }}
                            title="Voltar ao Painel Administrativo"
                        >
                            <Home size={18} className="mb-1 text-primary" />
                            <small style={{ fontSize: '9px', fontWeight: '700' }}>PAINEL</small>
                        </button>
                    </div>

                    {/* Navegação Principal do PDV */}
                    <div className="d-flex flex-column gap-2 w-100 px-2">
                        <button
                            type="button"
                            onClick={() => mudarAba('PDV')}
                            className={`btn border-0 rounded-4 py-2 d-flex flex-column align-items-center transition-all ${
                                abaAtiva === 'PDV' ? 'bg-primary text-white shadow-sm' : 'bg-transparent text-secondary hover-bg'
                            }`}
                        >
                            <ShoppingCart size={20} className="mb-1" />
                            <small style={{ fontSize: '9.5px', fontWeight: '700' }}>CAIXA</small>
                        </button>

                        <button
                            type="button"
                            onClick={() => mudarAba('MESAS')}
                            className={`btn border-0 rounded-4 py-2 d-flex flex-column align-items-center transition-all ${
                                abaAtiva === 'MESAS' ? 'bg-primary text-white shadow-sm' : 'bg-transparent text-secondary hover-bg'
                            }`}
                        >
                            <LayoutGrid size={20} className="mb-1" />
                            <small style={{ fontSize: '9.5px', fontWeight: '700' }}>MESAS</small>
                        </button>

                        <button
                            type="button"
                            onClick={() => mudarAba('COMANDAS')}
                            className={`btn border-0 rounded-4 py-2 d-flex flex-column align-items-center transition-all ${
                                abaAtiva === 'COMANDAS' ? 'bg-primary text-white shadow-sm' : 'bg-transparent text-secondary hover-bg'
                            }`}
                        >
                            <Receipt size={20} className="mb-1" />
                            <small style={{ fontSize: '9.5px', fontWeight: '700' }}>SALÃO</small>
                        </button>

                        <button
                            type="button"
                            onClick={() => mudarAba('AGENDAMENTOS')}
                            className={`btn border-0 rounded-4 py-2 d-flex flex-column align-items-center transition-all ${
                                abaAtiva === 'AGENDAMENTOS' ? 'bg-primary text-white shadow-sm' : 'bg-transparent text-secondary hover-bg'
                            }`}
                        >
                            <CalendarClock size={20} className="mb-1" />
                            <small style={{ fontSize: '9.5px', fontWeight: '700' }}>AGENDA</small>
                        </button>

                        <button
                            type="button"
                            onClick={() => mudarAba('VENDAS')}
                            className={`btn border-0 rounded-4 py-2 d-flex flex-column align-items-center transition-all ${
                                abaAtiva === 'VENDAS' ? 'bg-primary text-white shadow-sm' : 'bg-transparent text-secondary hover-bg'
                            }`}
                            title="Histórico de Vendas e Emissão Fiscal (F6)"
                        >
                            <Tag size={20} className="mb-1" />
                            <small style={{ fontSize: '9.5px', fontWeight: '700' }}>VENDAS</small>
                        </button>

                        <button
                            type="button"
                            onClick={() => { setModalClienteOpen(true); setShowMobileMenu(false); }}
                            className={`btn border-0 rounded-4 py-2 d-flex flex-column align-items-center transition-all ${
                                clienteSelecionado ? 'bg-success text-white shadow-sm' : 'bg-transparent text-secondary hover-bg'
                            }`}
                            title="Identificar Cliente (F3)"
                        >
                            <User size={20} className="mb-1" />
                            <small style={{ fontSize: '9.5px', fontWeight: '700' }}>{clienteSelecionado ? 'CLI OK' : 'CLIENTE'}</small>
                        </button>

                        <button
                            type="button"
                            onClick={() => abrirConfigPdv('FISCAL')}
                            className="btn border-0 rounded-4 py-2 d-flex flex-column align-items-center transition-all bg-transparent text-secondary hover-bg"
                            title="Configurações do PDV e Fiscal (F10)"
                        >
                            <Settings size={20} className="mb-1" />
                            <small style={{ fontSize: '9.5px', fontWeight: '700' }}>CONFIG</small>
                        </button>
                    </div>

                    {/* Ações Financeiras do Caixa */}
                    <div className="mt-auto w-100 px-2 d-flex flex-column gap-1">
                        <div className="border-top pt-2 mb-1" style={{ borderColor: 'var(--border-color)' }}>
                            {podeMovimentarCaixa && (
                                <>
                                    <button
                                        type="button"
                                        className="btn bg-transparent text-success border-0 rounded-3 py-1 w-100 mb-1 hover-bg"
                                        onClick={() => { setModalMovimentacao({ open: true, tipo: 'ENTRADA' }); setShowMobileMenu(false); }}
                                        title="Suprimento / Entrada no Caixa (F7)"
                                    >
                                        <ArrowUpCircle size={20} />
                                    </button>
                                    <button
                                        type="button"
                                        className="btn bg-transparent text-danger border-0 rounded-3 py-1 w-100 mb-1 hover-bg"
                                        onClick={() => { setModalMovimentacao({ open: true, tipo: 'SAIDA' }); setShowMobileMenu(false); }}
                                        title="Sangria / Retirada do Caixa (F8)"
                                    >
                                        <ArrowDownCircle size={20} />
                                    </button>
                                </>
                            )}
                            {podeVerRelatorio && (
                                <button
                                    type="button"
                                    className="btn bg-transparent text-secondary border-0 rounded-3 py-1 w-100 hover-bg"
                                    onClick={() => { setModalRelatorioOpen(true); setShowMobileMenu(false); }}
                                    title="Relatório de Fechamento Diário"
                                >
                                    <Printer size={20} />
                                </button>
                            )}
                        </div>
                        <button
                            type="button"
                            className="btn btn-dark border-0 rounded-4 py-2 w-100 shadow-sm"
                            onClick={() => { setModalCaixaOpen(true); setShowMobileMenu(false); }}
                            title={statusCaixa === 'ABERTO' ? 'Fechar Turno do Caixa' : 'Abrir Turno do Caixa'}
                        >
                            <LogOut size={18} />
                        </button>
                    </div>
                </div>
            </Offcanvas>

            {/* Coluna Central (Header + Conteúdo + Barra de Atalhos) */}
            <div className="flex-grow-1 d-flex flex-column overflow-hidden position-relative">
                {/* Header Desktop — estilo Mercado Pago (uma linha, sem quebra) */}
                <header className="pdv-topbar d-none d-md-flex align-items-center justify-content-between gap-3 px-3">
                    <style>{`
                        .pdv-topbar { height: 56px; background: var(--az-surface); box-shadow: 0 1px 0 var(--az-border); position: relative; z-index: 5; }
                        .pdv-topbar * { white-space: nowrap; }
                        .pdv-title { font-size: 16px; font-weight: 600; color: var(--az-text); }
                        .pdv-chip { display: inline-flex; align-items: center; gap: 6px; height: 24px; padding: 0 10px; border-radius: 999px; font-size: 12px; font-weight: 600; }
                        .pdv-chip .dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
                        .pdv-chip.ok { color: #00a650; background: rgba(0, 166, 80, .10); }
                        .pdv-chip.off { color: var(--az-danger); background: rgba(var(--az-danger-rgb), .10); }
                        .pdv-chip.neutral { color: var(--az-text-2); background: var(--az-hover); }
                        .pdv-hbtn { display: inline-flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px; border-radius: var(--az-radius); border: 1px solid var(--az-input-border); background: var(--az-surface); color: var(--az-text); font-size: 13px; font-weight: 600; transition: background-color .15s, border-color .15s; }
                        .pdv-hbtn:hover { background: var(--az-hover); }
                        .pdv-hbtn .ico { color: var(--az-primary); }
                        .pdv-hbtn.quiet { border-color: transparent; background: var(--az-primary-soft); color: var(--az-primary); }
                        .pdv-hbtn.quiet:hover { background: var(--az-primary-soft-hover); }
                        .pdv-hbtn.icon-only { width: 36px; padding: 0; justify-content: center; }
                        .pdv-kbd { font-size: 10px; font-weight: 700; padding: 1px 5px; border-radius: 4px; background: rgba(127,127,127,.18); color: inherit; }
                        .pdv-fiscal { color: var(--az-text-2); }
                        .pdv-fiscal.is-on { color: #00a650; border-color: rgba(0, 166, 80, .45); background: rgba(0, 166, 80, .08); }
                        .pdv-left { min-width: 0; flex: 1 1 auto; }
                        .pdv-caixa-name { max-width: 160px; overflow: hidden; text-overflow: ellipsis; }
                        @media (max-width: 1399px) { .pdv-hide-lg { display: none !important; } }
                        @media (max-width: 1199px) { .pdv-hide-md { display: none !important; } }
                        @media (max-width: 1099px) { .pdv-title { display: none; } }
                    `}</style>

                    {/* Esquerda: título, status, saldo, caixa e modo fiscal */}
                    <div className="pdv-left d-flex align-items-center gap-2 overflow-hidden">
                        <span className="pdv-title me-1">Frente de Caixa</span>

                        <span className={`pdv-chip ${statusCaixa === 'ABERTO' ? 'ok' : 'off'}`}>
                            <span className="dot"></span>
                            {statusCaixa === 'ABERTO' ? 'Caixa aberto' : 'Caixa fechado'}
                        </span>

                        {resumo && (
                            <span className="pdv-chip neutral pdv-hide-md">
                                Saldo R$ {Number(resumo.saldo_sistema).toFixed(2).replace('.', ',')}
                            </span>
                        )}

                        <span className="mx-1" style={{ width: 1, height: 24, background: 'var(--az-border)' }}></span>

                        {/* Seletor de Caixa e Série Web */}
                        <button
                            type="button"
                            onClick={() => setModalSelectorOpen(true)}
                            className="pdv-hbtn"
                            title="Clique para alternar o caixa cadastrado ou visualizar séries"
                        >
                            <Monitor size={15} className="ico" />
                            <span className="pdv-caixa-name">{caixaSelecionado ? caixaSelecionado.nome : 'Selecionar caixa'}</span>
                            {caixaSelecionado && (
                                <span className="pdv-kbd pdv-hide-lg">
                                    Série {caixaSelecionado.serie_web || (50 + (caixaSelecionado.numero_caixa || 1))}
                                </span>
                            )}
                        </button>

                        {/* Chave Fiscal vs Não Fiscal (F9) */}
                        <button
                            type="button"
                            className={`pdv-hbtn pdv-fiscal ${isFiscal ? "is-on" : ""}`}
                            onClick={handleToggleFiscalMode}
                            title="Clique ou pressione F9 para alternar entre Modo Fiscal (NFC-e) e Não Fiscal (Recibo)"
                        >
                            {isFiscal ? <ShieldCheck size={15} /> : <FileText size={15} />}
                            <span>{isFiscal ? "Fiscal NFC-e" : "Não fiscal"}</span>
                            <span className="pdv-kbd">F9</span>
                        </button>
                    </div>

                    {/* Direita: ações */}
                    <div className="d-flex align-items-center gap-2 flex-shrink-0">
                        <button
                            type="button"
                            className="pdv-hbtn quiet"
                            onClick={() => abrirConfigPdv('caixas')}
                            title="Gerenciar e Cadastrar Caixas & Séries NFC-e"
                        >
                            <Monitor size={15} /> <span className="pdv-hide-md">Caixas e séries</span>
                        </button>

                        <button
                            type="button"
                            className="pdv-hbtn"
                            onClick={() => setModalHelpOpen(true)}
                            title="Ajuda e Mapa de Teclas de Atalho (F1)"
                        >
                            <Keyboard size={15} className="ico" /> <span className="pdv-hide-lg">Atalhos</span> <span className="pdv-kbd">F1</span>
                        </button>

                        <button
                            type="button"
                            className="pdv-hbtn"
                            onClick={() => abrirConfigPdv('caixas')}
                            title="Configurações do PDV, Caixas e Séries NFC-e (F10)"
                        >
                            <Settings size={15} className="ico" /> <span className="pdv-hide-lg">Config</span> <span className="pdv-kbd">F10</span>
                        </button>
                    </div>
                </header>

                {/* Área Principal */}
                <main className="flex-grow-1 p-0 overflow-auto">
                    {abaAtiva === 'PDV' && (
                        statusCaixa === 'ABERTO' ? (
                            <div className="h-100 d-flex flex-column p-2">
                                <div
                                    className="flex-grow-1 rounded-4 overflow-hidden border shadow-sm d-flex flex-column"
                                    style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)' }}
                                >
                                    <ProductSearch
                                        onAddProduct={handleAddProduct}
                                        searchInputRef={searchInputRef}
                                    />
                                </div>
                                <div className="d-md-none" style={{ height: '90px' }}></div>
                            </div>
                        ) : (
                            <div className="h-100 d-flex align-items-center justify-content-center text-center p-4">
                                <div
                                    className="border shadow-lg rounded-4 p-5 w-100"
                                    style={{ maxWidth: '420px', backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)' }}
                                >
                                    <Clock size={60} className="text-primary mb-3 mx-auto opacity-75" />
                                    <h2 className="fw-bold h4 mb-2" style={{ color: 'var(--text-primary)' }}>Caixa Fechado</h2>
                                    <p className="mb-4 small" style={{ color: 'var(--text-secondary)' }}>
                                        Abra o turno financeiro para iniciar as vendas no PDV Fiscal / Não Fiscal.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setModalCaixaOpen(true)}
                                        className="btn btn-primary btn-lg w-100 py-3 rounded-4 shadow-sm fw-bold"
                                    >
                                        ABRIR CAIXA AGORA
                                    </button>
                                </div>
                            </div>
                        )
                    )}

                    {abaAtiva === 'MESAS' && (
                        <div className="h-100 d-flex flex-column">
                            {mesaSelecionada ? (
                                <>
                                    <div className="p-3 border-bottom d-flex align-items-center shadow-sm" style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)' }}>
                                        <Button variant="light" className="d-flex align-items-center gap-2 fw-bold text-secondary border" onClick={handleVoltarDasMesas}>
                                            <ArrowLeft size={18} /> Voltar para o Mapa
                                        </Button>
                                        <h5 className="mb-0 ms-4 fw-bold text-primary">Editando Mesa {mesaSelecionada.codigo_comanda}</h5>
                                    </div>
                                    <div className="flex-grow-1 overflow-auto p-3">
                                        <ComandaDetalhe
                                            comandaOriginal={mesaSelecionada}
                                            aoFechamentoCompleto={() => setMesaSelecionada(null)}
                                        />
                                    </div>
                                </>
                            ) : (
                                <div className="p-3 h-100 overflow-auto">
                                    <ComandaList
                                        aoClicarMesaLivre={() => toast.info('Mesa livre. Os atendimentos devem ser iniciados pelo Salão ou QR Code.')}
                                        aoClicarMesaOcupada={(mesa, comanda) => setMesaSelecionada(comanda)}
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {abaAtiva === 'COMANDAS' && (
                        <div className="p-3 h-100 overflow-hidden">
                            <CaixaComandas onVendaSuccess={loadStatus} />
                        </div>
                    )}

                    {abaAtiva === 'AGENDAMENTOS' && (
                        <div className="p-3 h-100 overflow-hidden">
                            <AgendamentosCaixa onVendaSuccess={loadStatus} />
                        </div>
                    )}

                    {abaAtiva === 'VENDAS' && (
                        <div className="p-3 h-100 overflow-hidden">
                            <SalesHistory />
                        </div>
                    )}
                </main>

                {/* Barra Inferior de Atalhos Rápidos (Desktop) */}
                {pdvConfig?.mostrar_atalhos !== false && (
                    <div
                        className="d-none d-md-flex px-3 py-1 border-top align-items-center justify-content-between gap-2 overflow-auto no-scrollbar"
                        style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)', fontSize: '11px' }}
                    >
                        <div className="d-flex align-items-center gap-3 flex-wrap">
                            <span
                                className="cursor-pointer text-secondary hover-text-primary d-inline-flex align-items-center gap-1"
                                onClick={() => abrirConfigPdv('ATALHOS')}
                            >
                                <kbd className="px-1 py-0 bg-dark text-white rounded" style={{ fontSize: '10px' }}>F1</kbd> Ajuda
                            </span>
                            <span
                                className="cursor-pointer text-secondary hover-text-primary d-inline-flex align-items-center gap-1"
                                onClick={() => cart.length > 0 && statusCaixa === 'ABERTO' && setModalPaymentOpen(true)}
                            >
                                <kbd className="px-1 py-0 bg-success text-white rounded" style={{ fontSize: '10px' }}>F2</kbd> Pagar
                            </span>
                            <span
                                className="cursor-pointer text-secondary hover-text-primary d-inline-flex align-items-center gap-1"
                                onClick={() => setModalClienteOpen(true)}
                            >
                                <kbd className="px-1 py-0 bg-dark text-white rounded" style={{ fontSize: '10px' }}>F3</kbd> Cliente
                            </span>
                            <span
                                className="cursor-pointer text-secondary hover-text-primary d-inline-flex align-items-center gap-1"
                                onClick={() => {
                                    if (abaAtiva !== 'PDV') mudarAba('PDV');
                                    setTimeout(() => searchInputRef.current?.focus(), 50);
                                }}
                            >
                                <kbd className="px-1 py-0 bg-dark text-white rounded" style={{ fontSize: '10px' }}>F4</kbd> Buscar Item
                            </span>
                            <span
                                className="cursor-pointer text-secondary hover-text-primary d-inline-flex align-items-center gap-1"
                                onClick={() => mudarAba(abaAtiva === 'VENDAS' ? 'PDV' : 'VENDAS')}
                            >
                                <kbd className="px-1 py-0 bg-dark text-white rounded" style={{ fontSize: '10px' }}>F6</kbd> Histórico/NFC-e
                            </span>
                            {podeMovimentarCaixa && (
                                <>
                                    <span
                                        className="cursor-pointer text-secondary hover-text-primary d-inline-flex align-items-center gap-1"
                                        onClick={() => setModalMovimentacao({ open: true, tipo: 'ENTRADA' })}
                                    >
                                        <kbd className="px-1 py-0 bg-dark text-white rounded" style={{ fontSize: '10px' }}>F7</kbd> Suprimento
                                    </span>
                                    <span
                                        className="cursor-pointer text-secondary hover-text-primary d-inline-flex align-items-center gap-1"
                                        onClick={() => setModalMovimentacao({ open: true, tipo: 'SAIDA' })}
                                    >
                                        <kbd className="px-1 py-0 bg-dark text-white rounded" style={{ fontSize: '10px' }}>F8</kbd> Sangria
                                    </span>
                                </>
                            )}
                            <span
                                className="cursor-pointer text-secondary hover-text-primary d-inline-flex align-items-center gap-1"
                                onClick={handleToggleFiscalMode}
                            >
                                <kbd className="px-1 py-0 bg-primary text-white rounded" style={{ fontSize: '10px' }}>F9</kbd> Fiscal / Não Fiscal
                            </span>
                            <span
                                className="cursor-pointer text-secondary hover-text-primary d-inline-flex align-items-center gap-1"
                                onClick={() => abrirConfigPdv('FISCAL')}
                            >
                                <kbd className="px-1 py-0 bg-dark text-white rounded" style={{ fontSize: '10px' }}>F10</kbd> Configurar PDV
                            </span>
                        </div>
                        <div className="text-muted d-none d-xl-block" style={{ fontSize: '10.5px' }}>
                            Ambiente SEFAZ: <strong>{pdvConfig?.ambiente_fiscal === 'PRODUCAO' ? 'Produção' : 'Homologação'}</strong>
                        </div>
                    </div>
                )}
            </div>

            {/* Coluna Direita: Cesta / Cupom (Desktop) */}
            {abaAtiva === 'PDV' && (
                <div
                    className="d-none d-md-flex col-md-4 col-lg-3 flex-column shadow-sm z-1"
                    style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)' }}
                >
                    <Cart
                        cart={cart}
                        onUpdateQuantity={handleUpdateQuantity}
                        onRemove={handleRemoveProduct}
                        onClearCart={handleClearCart}
                        onCheckout={() => setModalPaymentOpen(true)}
                        clienteSelecionado={clienteSelecionado}
                        onOpenClienteModal={() => setModalClienteOpen(true)}
                        onClearCliente={() => setClienteSelecionado(null)}
                        cpfCnpjNota={cpfCnpjNota}
                        onChangeCpfCnpjNota={setCpfCnpjNota}
                        pdvConfig={pdvConfig}
                        onToggleFiscalMode={handleToggleFiscalMode}
                    />
                </div>
            )}

            {/* Barra Flutuante Mobile */}
            {abaAtiva === 'PDV' && cart.length > 0 && (
                <div
                    className="pdv-mobilefoot d-md-none position-fixed bottom-0 start-0 w-100 border-top shadow-lg p-3 d-flex align-items-center justify-content-between z-3"
                    style={{ height: '90px', backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)' }}
                >
                    <div onClick={() => setShowMobileCart(true)} className="d-flex align-items-center gap-3 flex-grow-1 cursor-pointer px-2">
                        <div className="position-relative">
                            <ShoppingCart size={30} className="text-primary" />
                            <span className="position-absolute top-0 start-100 translate-middle badge rounded-circle bg-danger border border-white" style={{ padding: '4px 6px', fontSize: '10px' }}>
                                {cart.length}
                            </span>
                        </div>
                        <div className="ms-1">
                            <small className="d-block fw-bold text-uppercase" style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>Total a Pagar</small>
                            <span className="fw-bolder fs-4" style={{ color: 'var(--text-primary)', lineHeight: '1' }}>R$ {cartTotal.toFixed(2).replace('.', ',')}</span>
                        </div>
                    </div>
                    <Button
                        variant="success"
                        className="rounded-4 px-4 py-3 fw-bold shadow-sm d-flex align-items-center gap-2 border-0"
                        onClick={() => setModalPaymentOpen(true)}
                        style={{ fontSize: '14px' }}
                    >
                        PAGAR
                    </Button>
                </div>
            )}

            {/* Offcanvas Cesta Mobile */}
            <Offcanvas show={showMobileCart} onHide={() => setShowMobileCart(false)} placement="bottom" className="d-md-none rounded-top-4" style={{ height: '85vh', backgroundColor: 'var(--bg-sidebar)' }}>
                <Offcanvas.Header closeButton className="border-bottom py-3" style={{ borderColor: 'var(--border-color)' }}>
                    <Offcanvas.Title className="fs-6 fw-bold d-flex align-items-center" style={{ color: 'var(--text-primary)' }}>
                        <ShoppingCart size={20} className="me-2 text-primary" /> Cesta de Compras
                    </Offcanvas.Title>
                </Offcanvas.Header>
                <Offcanvas.Body className="p-0 d-flex flex-column">
                    <Cart
                        cart={cart}
                        onUpdateQuantity={handleUpdateQuantity}
                        onRemove={handleRemoveProduct}
                        onClearCart={handleClearCart}
                        onCheckout={() => { setShowMobileCart(false); setModalPaymentOpen(true); }}
                        isMobile={true}
                        clienteSelecionado={clienteSelecionado}
                        onOpenClienteModal={() => setModalClienteOpen(true)}
                        onClearCliente={() => setClienteSelecionado(null)}
                        cpfCnpjNota={cpfCnpjNota}
                        onChangeCpfCnpjNota={setCpfCnpjNota}
                        pdvConfig={pdvConfig}
                        onToggleFiscalMode={handleToggleFiscalMode}
                    />
                </Offcanvas.Body>
            </Offcanvas>

            {/* Modais Operacionais e de Configuração */}
            <CaixaModal
                isOpen={modalCaixaOpen}
                mode={statusCaixa === 'ABERTO' ? 'fechar' : 'abrir'}
                onClose={() => statusCaixa === 'ABERTO' && setModalCaixaOpen(false)}
                onSuccess={() => { setModalCaixaOpen(false); loadStatus(); }}
            />

            <PaymentModal
                isOpen={modalPaymentOpen}
                cart={cart}
                total={cartTotal}
                clienteId={clienteSelecionado?.id_usuario}
                clienteSelecionado={clienteSelecionado}
                cpfCnpjNota={cpfCnpjNota}
                onChangeCpfCnpjNota={setCpfCnpjNota}
                pdvConfig={pdvConfig}
                onClose={() => setModalPaymentOpen(false)}
                onFinishSuccess={handleVendaSuccess}
                onOpenClienteModal={() => setModalClienteOpen(true)}
                onClearCliente={() => setClienteSelecionado(null)}
                atalhosPausados={modalClienteOpen || Boolean(clienteReceber)}
            />

            <MovimentacaoModal
                isOpen={modalMovimentacao.open}
                tipoInicial={modalMovimentacao.tipo}
                onClose={() => setModalMovimentacao({ ...modalMovimentacao, open: false })}
                onSuccess={() => loadStatus()}
            />

            <ReceberCrediarioModal
                cliente={clienteReceber}
                idCaixa={resumo?.id_caixa}
                onClose={() => setClienteReceber(null)}
                onRecebido={(r) => { if (clienteSelecionado && clienteReceber && clienteSelecionado.id_usuario === clienteReceber.id_usuario) setClienteSelecionado(c => ({ ...c, crediario: r })); loadStatus(); }}
            />
            <ClienteModal
                isOpen={modalClienteOpen}
                onClose={() => setModalClienteOpen(false)}
                onSelectCliente={(c) => { setClienteSelecionado(c); setModalClienteOpen(false); }}
                onReceberCrediario={statusCaixa === 'ABERTO' ? (c) => setClienteReceber(c) : undefined}
            />

            <DailyReportModal
                isOpen={modalRelatorioOpen}
                onClose={() => setModalRelatorioOpen(false)}
            />

            <BarcodeScannerModal
                isOpen={modalScannerOpen}
                onClose={() => setModalScannerOpen(false)}
                onScan={processarCodigoBarras}
            />

            <PdvConfigModal
                isOpen={modalConfigOpen}
                initialTab={modalConfigTab}
                config={pdvConfig}
                onSave={(newCfg) => setPdvConfig(newCfg)}
                onClose={() => setModalConfigOpen(false)}
            />

            <PdvHelpModal
                isOpen={modalHelpOpen}
                onClose={() => setModalHelpOpen(false)}
            />

            {/* Modal de Seleção Obrigatória de Caixa Cadastrado */}
            <CaixaSelectorModal
                isOpen={modalSelectorOpen || !caixaSelecionado}
                onClose={() => {
                    if (caixaSelecionado) {
                        setModalSelectorOpen(false);
                    } else {
                        navigate('/');
                    }
                }}
                onCaixaSelecionado={handleCaixaSelecionado}
                usuarioLogado={user}
            />

            <style>{`
                .hover-bg:hover { background-color: var(--bg-hover) !important; }
                .hover-text-primary:hover { color: #0ea5e9 !important; }
                .cursor-pointer { cursor: pointer; }
                body.dark-mode .btn-close { filter: invert(1); }
            `}</style>
        </div>
    );
}