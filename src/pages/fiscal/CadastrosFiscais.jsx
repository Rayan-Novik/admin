import React, { useState, useEffect } from 'react';
import { Row, Col, Form, Modal, Spinner, Badge, Card } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { CustomInput } from '../../components/ui/SearchInput/SearchInput';
import { CtaButton, LightButton, RedButton } from '../../components/ui/buttons/CtaButton';
import {
    Plus, Edit, Trash2, Hash, CreditCard, Users, Webhook, Ban, Monitor, Edit3,
    CheckCircle2, AlertTriangle, ShieldCheck, HelpCircle
} from 'lucide-react';
import {
    ScreenHelpCard,
    FriendlyFieldHelp,
    CollapsibleAdvanced
} from '../../components/fiscal/FiscalHelper';

const UFS = [
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
    'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
    'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO', 'EX'
];

const CODIGOS_SEFAZ_PAGAMENTO = [
    { value: '01', label: '01 - Dinheiro em espécie' },
    { value: '02', label: '02 - Cheque' },
    { value: '03', label: '03 - Cartão de Crédito' },
    { value: '04', label: '04 - Cartão de Débito' },
    { value: '05', label: '05 - Cartão da Loja (Private Label)' },
    { value: '10', label: '10 - Vale Alimentação' },
    { value: '11', label: '11 - Vale Refeição' },
    { value: '12', label: '12 - Vale Presente' },
    { value: '13', label: '13 - Vale Combustível' },
    { value: '15', label: '15 - Boleto Bancário' },
    { value: '16', label: '16 - Depósito Bancário' },
    { value: '17', label: '17 - Pagamento Instantâneo (PIX) - Dinâmico' },
    { value: '18', label: '18 - Transferência Bancária / Carteira Digital' },
    { value: '19', label: '19 - Programa de Fidelidade / Cashback' },
    { value: '20', label: '20 - Pagamento Instantâneo (PIX) - Estático' },
    { value: '90', label: '90 - Sem Pagamento' },
    { value: '99', label: '99 - Outros' }
];

// Cada aba virou uma página própria (rota passa "aba"). Os caixas ficam em "Caixas do PDV" (/admin/caixas).
const PAGINAS = {
    series: {
        title: 'Séries',
        description: 'Numeração das notas fiscais (NF-e e NFC-e) de cada unidade. Cada caixa fiscal usa uma série própria.',
        statusText: 'Numeração sob controle',
        inutilizar: true
    },
    'formas-pagamento': {
        title: 'Finalizadoras',
        description: 'Formas de pagamento da loja. Elas aparecem no PDV, no Novo pedido e saem na nota fiscal com o código da SEFAZ.',
        statusText: 'Usadas no PDV e nos pedidos'
    },
    destinatarios: {
        title: 'Cadastro de clientes',
        description: 'Clientes com CPF ou CNPJ e endereço completos, prontos para sair na nota fiscal.',
        statusText: 'Clientes para nota'
    },
    avancado: {
        title: 'Inutilização e webhooks',
        description: 'Inutilize faixas de numeração que não foram usadas e avise outros sistemas quando uma nota for emitida.',
        statusText: 'Opções avançadas',
        inutilizar: true
    }
};

const CadastrosFiscais = ({ aba }) => {
    const [abaAtiva, setAbaAtiva] = useState(aba || 'series');
    useEffect(() => { if (aba) setAbaAtiva(aba); }, [aba]);
    const pagina = PAGINAS[abaAtiva] || PAGINAS.series;
    const [loading, setLoading] = useState(false);

    // 1. Séries & Inutilização
    const [series, setSeries] = useState([]);
    const [estabelecimentos, setEstabelecimentos] = useState([]);
    const [serieForm, setSerieForm] = useState({ estabelecimento_id: '', modelo: '55', serie: '1' });
    const [inutModal, setInutModal] = useState(false);
    const [inutLoading, setInutLoading] = useState(false);
    const [inutForm, setInutForm] = useState({
        estabelecimento_id: '',
        modelo: '55',
        serie: '1',
        numero_inicial: '',
        numero_final: '',
        justificativa: ''
    });

    // 1.5 Caixas & Séries NFC-e
    const [caixasData, setCaixasData] = useState({ caixas: [], total_caixas: 0, limite_caixas: 1, pode_adicionar: true });
    const [modalNovoCaixa, setModalNovoCaixa] = useState(false);
    const [novoCaixaForm, setNovoCaixaForm] = useState({ nome: '', numero_caixa: '', serie_numero: '', ultimo_numero: 0, fiscal: true });
    const [salvandoCaixa, setSalvandoCaixa] = useState(false);
    const [modalEditarNumero, setModalEditarNumero] = useState(false);
    const [caixaEditando, setCaixaEditando] = useState(null);
    const [novoUltimoNumero, setNovoUltimoNumero] = useState('');
    const [salvandoNumero, setSalvandoNumero] = useState(false);

    // 2. Formas de Pagamento SEFAZ
    const [formas, setFormas] = useState([]);
    const [formaForm, setFormaForm] = useState({ id: '', descricao: '', codigo_sefaz: '01', int_method: '', int_provider: '', fin_modo: '', fin_dias: '', fin_dias_uteis: false, fin_parcelas: 1, fin_intervalo_dias: 30, fin_taxa_percent: 0, fin_taxa_fixa: 0, fin_taxa_tratamento: 'DESPESA', fin_baixa_auto: false, fin_id_categoria: '', fin_crediario: false });
    const [opcoesIntegracao, setOpcoesIntegracao] = useState(null); // tipos de pagamento das integrações
    const [salvandoForma, setSalvandoForma] = useState(false);

    // 3. Destinatários Fiscais
    const [destinatarios, setDestinatarios] = useState([]);
    const [destForm, setDestForm] = useState({
        id: '',
        cpf_cnpj: '',
        razao_social: '',
        ie: '',
        tipo_contribuinte: 'NAO_CONTRIBUINTE',
        logradouro: '',
        numero: '',
        bairro: '',
        cep: '',
        municipio: '',
        uf: 'PA',
        codigo_municipio_ibge: ''
    });

    // 4. Webhooks Fiscais
    const [webhooks, setWebhooks] = useState([]);
    const [webhookForm, setWebhookForm] = useState({ url: '', eventos: 'ALL', secret: '' });

    const flatSelectStyle = {
        height: '48px',
        border: '1px solid var(--az-border)',
        borderRadius: 'var(--az-radius-lg)',
        backgroundColor: 'var(--bg-sidebar, var(--az-surface-2))'
    };

    const carregarDados = async () => {
        setLoading(true);
        try {
            if (abaAtiva === 'series') {
                const [resSeries, resEst] = await Promise.all([
                    api.get('/fiscal/series'),
                    api.get('/fiscal/estabelecimentos')
                ]);
                const listaSeries = Array.isArray(resSeries.data) ? resSeries.data : [];
                const listaEst = Array.isArray(resEst.data) ? resEst.data : [];
                setSeries(listaSeries);
                setEstabelecimentos(listaEst);
                if (listaEst.length > 0 && !serieForm.estabelecimento_id) {
                    setSerieForm(prev => ({ ...prev, estabelecimento_id: listaEst[0].id }));
                    setInutForm(prev => ({ ...prev, estabelecimento_id: listaEst[0].id }));
                }
            } else if (abaAtiva === 'caixas') {
                const { data } = await api.get('/pdv/caixas');
                setCaixasData(data || { caixas: [] });
            } else if (abaAtiva === 'formas-pagamento') {
                const [resFormas, resInt] = await Promise.all([
                    api.get('/fiscal/formas-pagamento'),
                    api.get('/fiscal/formas-pagamento/integracoes').catch(() => ({ data: null }))
                ]);
                setFormas(Array.isArray(resFormas.data) ? resFormas.data : []);
                setOpcoesIntegracao(resInt.data);
            } else if (abaAtiva === 'destinatarios') {
                const { data } = await api.get('/fiscal/destinatarios');
                setDestinatarios(Array.isArray(data) ? data : []);
            } else if (abaAtiva === 'avancado') {
                const [resWh, resEst] = await Promise.all([
                    api.get('/fiscal/webhooks'),
                    api.get('/fiscal/estabelecimentos')
                ]);
                setWebhooks(Array.isArray(resWh.data) ? resWh.data : []);
                const listaEst = Array.isArray(resEst.data) ? resEst.data : [];
                setEstabelecimentos(listaEst);
                if (listaEst.length > 0 && !inutForm.estabelecimento_id) {
                    setInutForm(prev => ({ ...prev, estabelecimento_id: listaEst[0].id }));
                }
            }
        } catch (error) {
            toast.error('Erro ao carregar dados fiscais.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        carregarDados();
    }, [abaAtiva]);

    // Handlers Séries
    const handleSalvarSerie = async (e) => {
        e.preventDefault();
        if (!serieForm.estabelecimento_id || !serieForm.serie) {
            return toast.warning('Selecione o estabelecimento e informe o número da série.');
        }
        try {
            await api.post('/fiscal/series', {
                estabelecimento_id: serieForm.estabelecimento_id,
                modelo: serieForm.modelo,
                serie: Number(serieForm.serie)
            });
            toast.success('Série fiscal criada com sucesso!');
            carregarDados();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Erro ao criar série.');
        }
    };

    const handleInutilizar = async (e) => {
        e.preventDefault();
        if (!inutForm.justificativa || inutForm.justificativa.length < 15) {
            return toast.warning('A justificativa deve ter no mínimo 15 caracteres.');
        }
        setInutLoading(true);
        try {
            const { data } = await api.post('/fiscal/notas/inutilizar', {
                estabelecimento_id: inutForm.estabelecimento_id,
                modelo: Number(inutForm.modelo),
                serie: Number(inutForm.serie),
                numero_inicial: Number(inutForm.numero_inicial),
                numero_final: Number(inutForm.numero_final),
                justificativa: inutForm.justificativa
            });
            toast.success(data.mensagem || 'Faixa de numeração inutilizada com sucesso na SEFAZ!');
            setInutModal(false);
        } catch (error) {
            toast.error(error.response?.data?.error || 'Erro ao inutilizar numeração na SEFAZ.');
        } finally {
            setInutLoading(false);
        }
    };

    // Handlers Formas de Pagamento
    const handleSalvarForma = async (e) => {
        e.preventDefault();
        if (!formaForm.descricao || !formaForm.codigo_sefaz) {
            return toast.warning('Preencha a descrição e o código oficial SEFAZ.');
        }
        const tipoEscolhido = opcoesIntegracao?.tipos?.find(t => t.method === formaForm.int_method);
        if (tipoEscolhido?.online && !formaForm.int_provider) {
            return toast.warning('Escolha a integração que vai fazer o pagamento.');
        }
        setSalvandoForma(true);
        try {
            const { data: salva } = await api.post('/fiscal/formas-pagamento', {
                id: formaForm.id || undefined,
                descricao: formaForm.descricao,
                codigo_sefaz: formaForm.codigo_sefaz,
                fin_modo: formaForm.fin_modo || null,
                fin_dias: formaForm.fin_dias,
                fin_dias_uteis: formaForm.fin_dias_uteis,
                fin_parcelas: formaForm.fin_parcelas,
                fin_intervalo_dias: formaForm.fin_intervalo_dias,
                fin_taxa_percent: formaForm.fin_taxa_percent,
                fin_taxa_fixa: formaForm.fin_taxa_fixa,
                fin_taxa_tratamento: formaForm.fin_taxa_tratamento,
                fin_baixa_auto: formaForm.fin_baixa_auto,
                fin_id_categoria: formaForm.fin_id_categoria || null,
                fin_crediario: formaForm.fin_crediario
            });
            // Sincroniza a integração só se mudou (ou se é nova e escolheu uma)
            const original = formas.find(x => x.id === formaForm.id)?.integracao || null;
            const mudou = (original?.method || '') !== formaForm.int_method || (original?.provider || '') !== (tipoEscolhido?.online ? formaForm.int_provider : (formaForm.int_method ? 'OFFLINE' : ''));
            if (opcoesIntegracao && mudou && salva?.id) {
                const { data: resp } = await api.put(`/fiscal/formas-pagamento/${salva.id}/integracao`, {
                    method: formaForm.int_method || null,
                    provider: formaForm.int_provider || null
                });
                toast.success(resp?.message || 'Finalizadora salva.', { autoClose: 6000 });
            } else {
                toast.success('Finalizadora salva.');
            }
            setFormaForm({ id: '', descricao: '', codigo_sefaz: '01', int_method: '', int_provider: '', fin_modo: '', fin_dias: '', fin_dias_uteis: false, fin_parcelas: 1, fin_intervalo_dias: 30, fin_taxa_percent: 0, fin_taxa_fixa: 0, fin_taxa_tratamento: 'DESPESA', fin_baixa_auto: false, fin_id_categoria: '', fin_crediario: false });
            carregarDados();
        } catch (error) {
            toast.error(error.response?.data?.message || error.response?.data?.error || 'Erro ao salvar a finalizadora.');
            carregarDados();
        } finally {
            setSalvandoForma(false);
        }
    };

    const handleExcluirForma = async (id) => {
        if (!window.confirm('Excluir esta forma de pagamento?')) return;
        try {
            await api.delete(`/fiscal/formas-pagamento/${id}`);
            toast.success('Forma de pagamento excluída.');
            carregarDados();
        } catch (error) {
            toast.error('Erro ao excluir forma de pagamento.');
        }
    };

    // Handlers Destinatários
    const handleSalvarDestinatario = async (e) => {
        e.preventDefault();
        if (!destForm.cpf_cnpj || !destForm.razao_social) {
            return toast.warning('CPF/CNPJ e Nome/Razão Social são obrigatórios.');
        }
        try {
            if (destForm.id) {
                await api.put(`/fiscal/destinatarios/${destForm.id}`, destForm);
                toast.success('Destinatário atualizado!');
            } else {
                await api.post('/fiscal/destinatarios', destForm);
                toast.success('Destinatário cadastrado!');
            }
            setDestForm({
                id: '', cpf_cnpj: '', razao_social: '', ie: '', tipo_contribuinte: 'NAO_CONTRIBUINTE',
                logradouro: '', numero: '', bairro: '', cep: '', municipio: '', uf: 'PA', codigo_municipio_ibge: ''
            });
            carregarDados();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Erro ao salvar destinatário.');
        }
    };

    const handleExcluirDestinatario = async (id) => {
        if (!window.confirm('Deseja excluir este destinatário?')) return;
        try {
            await api.delete(`/fiscal/destinatarios/${id}`);
            toast.success('Destinatário removido.');
            carregarDados();
        } catch (error) {
            toast.error('Erro ao remover destinatário.');
        }
    };

    // Handlers Webhooks
    const handleSalvarWebhook = async (e) => {
        e.preventDefault();
        if (!webhookForm.url) return toast.warning('Informe a URL do Webhook.');
        try {
            await api.post('/fiscal/webhooks', webhookForm);
            toast.success('Webhook cadastrado!');
            setWebhookForm({ url: '', eventos: 'ALL', secret: '' });
            carregarDados();
        } catch (error) {
            toast.error('Erro ao cadastrar webhook.');
        }
    };

    const handleToggleWebhook = async (wh) => {
        try {
            await api.put(`/fiscal/webhooks/${wh.id}`, { ativo: !wh.ativo });
            carregarDados();
        } catch (error) {
            toast.error('Erro ao atualizar status do webhook.');
        }
    };

    const handleExcluirWebhook = async (id) => {
        if (!window.confirm('Excluir este webhook?')) return;
        try {
            await api.delete(`/fiscal/webhooks/${id}`);
            toast.success('Webhook removido.');
            carregarDados();
        } catch (error) {
            toast.error('Erro ao excluir webhook.');
        }
    };

    // Handlers Caixas & Séries NFC-e
    const handleSalvarNovoCaixa = async (e) => {
        e.preventDefault();
        setSalvandoCaixa(true);
        try {
            await api.post('/pdv/caixas', {
                nome: novoCaixaForm.nome,
                numero_caixa: Number(novoCaixaForm.numero_caixa),
                fiscal: novoCaixaForm.fiscal,
                serie_numero: novoCaixaForm.fiscal ? Number(novoCaixaForm.serie_numero) : undefined,
                ultimo_numero: novoCaixaForm.fiscal ? (Number(novoCaixaForm.ultimo_numero) || 0) : 0
            });
            toast.success(novoCaixaForm.fiscal ? 'Caixa fiscal cadastrado!' : 'Caixa não fiscal cadastrado!');
            setModalNovoCaixa(false);
            carregarDados();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Erro ao cadastrar caixa.');
        } finally {
            setSalvandoCaixa(false);
        }
    };

    const handleSalvarEditarNumero = async (e) => {
        e.preventDefault();
        if (!caixaEditando) return;
        setSalvandoNumero(true);
        try {
            await api.put(`/pdv/caixas/${caixaEditando.id}`, {
                ultimo_numero: Number(novoUltimoNumero)
            });
            toast.success('Sequência do caixa atualizada com sucesso!');
            setModalEditarNumero(false);
            carregarDados();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Erro ao atualizar numeração.');
        } finally {
            setSalvandoNumero(false);
        }
    };

    const handleExcluirCaixa = async (caixa) => {
        if (!window.confirm(`Tem certeza que deseja excluir o ${caixa.nome}?`)) return;
        try {
            await api.delete(`/pdv/caixas/${caixa.id}`);
            toast.success('Caixa excluído com sucesso!');
            carregarDados();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Erro ao excluir caixa.');
        }
    };

    const tabs = [
        { id: 'series', label: 'Numeração de Notas (Séries)', icon: Hash },
        { id: 'formas-pagamento', label: 'Formas de Pagamento', icon: CreditCard },
        { id: 'destinatarios', label: 'Clientes para Nota', icon: Users },
        { id: 'avancado', label: 'Avançado (Inutilização & Webhooks)', icon: Webhook }
    ];

    return (
        <div className="container-fluid mt-4 pb-5">
            {/* Top Hero Card Explicativo */}
            <ScreenHelpCard
                title={pagina.title}
                description={pagina.description}
                status="ok"
                statusText={pagina.statusText}
                actionLabel={pagina.inutilizar ? 'Inutilizar numeração' : undefined}
                onAction={pagina.inutilizar ? () => setInutModal(true) : undefined}
            />

            {/* Navegação de Abas (só quando a página é aberta sem "aba") */}
            {!aba && <div className="d-flex flex-wrap gap-2 mb-4 border-bottom pb-3">
                {tabs.map(t => {
                    const Icon = t.icon;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setAbaAtiva(t.id)}
                            className={`btn rounded-pill px-4 py-2 fw-semibold small transition-all ${
                                abaAtiva === t.id ? 'btn-primary shadow-sm' : 'btn-light text-secondary border'
                            }`}
                        >
                            <Icon size={15} className="me-2" />
                            {t.label}
                        </button>
                    );
                })}
            </div>}

            {loading ? (
                <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
            ) : (
                <>
                    {/* ABA 1: CAIXAS & TERMINAIS PDV (NFC-E) */}
                    {abaAtiva === 'caixas' && (
                        <>
                            <div className="bg-white rounded-4 border p-4 shadow-sm mb-4">
                                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                    <div>
                                        <h6 className="fw-bold mb-1">Caixas da loja</h6>
                                        <small className="text-muted">
                                            <strong>Caixa fiscal</strong> emite cupom (NFC-e) com série própria na SEFAZ. <strong>Caixa não fiscal</strong> só registra a venda, sem nota, e não precisa de certificado.
                                        </small>
                                    </div>
                                    <div className="d-flex align-items-center gap-2">
                                        <Badge bg={caixasData.pode_adicionar ? 'primary' : 'warning'} className="px-3 py-2 rounded-pill">
                                            {caixasData.total_caixas} de {caixasData.limite_caixas} caixas do plano
                                        </Badge>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const prox = Math.max(0, ...(caixasData.caixas || []).map(c => Number(c.numero_caixa) || 0)) + 1;
                                                setNovoCaixaForm({
                                                    nome: `Caixa ${String(prox).padStart(2, '0')}`,
                                                    numero_caixa: prox,
                                                    serie_numero: prox,
                                                    ultimo_numero: 0,
                                                    fiscal: caixasData.tem_config_fiscal !== false
                                                });
                                                setModalNovoCaixa(true);
                                            }}
                                            disabled={!caixasData.pode_adicionar}
                                            className="btn btn-primary btn-sm rounded-pill px-3 py-2 fw-bold d-flex align-items-center gap-1 shadow-sm"
                                        >
                                            <Plus size={16} /> Cadastrar caixa
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <h6 className="fw-bold mb-2 mt-1">Caixas fiscais (com NFC-e)</h6>

                            <div className="bg-white rounded-4 border p-0 overflow-hidden shadow-sm">
                                <table className="table table-hover mb-0 align-middle">
                                    <thead className="bg-light">
                                        <tr>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">NOME DO CAIXA</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">Nº TERMINAL</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">SÉRIE DO CUPOM (NFC-E)</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">ÚLTIMO CUPOM EMITIDO</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">PRÓXIMO CUPOM</th>
                                            <th className="py-3 px-4 text-end text-muted small fw-semibold border-bottom-0">AÇÕES</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {caixasData.caixas?.filter(c => c.fiscal !== false).map(c => (
                                            <tr key={c.id}>
                                                <td className="py-3 px-4">
                                                    <div className="d-flex align-items-center gap-2">
                                                        <Monitor size={18} className="text-primary" />
                                                        <span className="fw-bold">{c.nome}</span>
                                                    </div>
                                                </td>
                                                <td className="py-3 px-4">
                                                    <Badge bg="dark" className="rounded-pill font-monospace">
                                                        Caixa {String(c.numero_caixa).padStart(2, '0')}
                                                    </Badge>
                                                </td>
                                                <td className="py-3 px-4 fw-bold text-primary">
                                                    Série {c.serie_numero || c.serie?.serie || c.numero_caixa}
                                                </td>
                                                <td className="py-3 px-4 font-monospace fw-bold text-secondary">
                                                    #{c.ultimo_numero ?? 0}
                                                </td>
                                                <td className="py-3 px-4 font-monospace text-success fw-bold">
                                                    #{c.proximo_numero || (Number(c.ultimo_numero || 0) + 1)}
                                                </td>
                                                <td className="py-3 px-4 text-end">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setCaixaEditando(c);
                                                            setNovoUltimoNumero(String(c.ultimo_numero ?? 0));
                                                            setModalEditarNumero(true);
                                                        }}
                                                        className="btn btn-sm btn-outline-secondary rounded-pill px-2.5 py-1 me-1"
                                                        title="Ajustar Sequência de Numeração"
                                                    >
                                                        <Edit3 size={13} className="me-1" /> Ajustar Numeração
                                                    </button>
                                                    {caixasData.caixas.length > 1 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleExcluirCaixa(c)}
                                                            className="btn btn-sm btn-outline-danger rounded-pill p-1.5"
                                                            title="Excluir Caixa"
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                        {!(caixasData.caixas || []).some(c => c.fiscal !== false) && (
                                            <tr>
                                                <td colSpan="6" className="text-center py-5 text-muted">
                                                    {caixasData.tem_config_fiscal === false
                                                        ? 'Sem Configuração Fiscal (empresa e certificado) a loja não emite NFC-e. Use um caixa não fiscal.'
                                                        : 'Nenhum caixa fiscal cadastrado.'}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <h6 className="fw-bold mb-2 mt-4">Caixas não fiscais (sem nota)</h6>
                            <div className="bg-white rounded-4 border p-0 overflow-hidden shadow-sm">
                                <table className="table table-hover mb-0 align-middle">
                                    <thead className="bg-light">
                                        <tr>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">NOME DO CAIXA</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">Nº TERMINAL</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">COMO VENDE</th>
                                            <th className="py-3 px-4 text-end text-muted small fw-semibold border-bottom-0">AÇÕES</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {caixasData.caixas?.filter(c => c.fiscal === false).map(c => (
                                            <tr key={c.id}>
                                                <td className="py-3 px-4">
                                                    <div className="d-flex align-items-center gap-2">
                                                        <Monitor size={18} className="text-secondary" />
                                                        <span className="fw-bold">{c.nome}</span>
                                                    </div>
                                                </td>
                                                <td className="py-3 px-4">
                                                    <Badge bg="dark" className="rounded-pill font-monospace">
                                                        Caixa {String(c.numero_caixa).padStart(2, '0')}
                                                    </Badge>
                                                </td>
                                                <td className="py-3 px-4 text-muted">Registra a venda e imprime recibo, sem nota fiscal</td>
                                                <td className="py-3 px-4 text-end">
                                                    {caixasData.caixas.length > 1 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleExcluirCaixa(c)}
                                                            className="btn btn-sm btn-outline-danger rounded-pill p-1.5"
                                                            title="Excluir Caixa"
                                                        >
                                                            <Trash2 size={13} />
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                        {!(caixasData.caixas || []).some(c => c.fiscal === false) && (
                                            <tr>
                                                <td colSpan="4" className="text-center py-4 text-muted">
                                                    Nenhum caixa não fiscal. Use para balcão, eventos ou lojas sem certificado.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {/* ABA 2: SÉRIES DE NOTAS */}
                    {abaAtiva === 'series' && (
                        <>
                            <div className="bg-white rounded-4 border p-4 shadow-sm mb-4">
                                <h6 className="fw-bold mb-1">Cadastrar Nova Série Fiscal</h6>
                                <p className="small text-muted mb-3">
                                    Uma série funciona como um bloco de notas exclusivo da sua empresa na SEFAZ. Cada série tem sua própria sequência (1, 2, 3...).
                                </p>
                                <Form onSubmit={handleSalvarSerie}>
                                    <Row className="g-3 align-items-end">
                                        <Col md={5}>
                                            <Form.Label className="small fw-semibold mb-1">Estabelecimento Emitente</Form.Label>
                                            <Form.Select
                                                style={flatSelectStyle}
                                                value={serieForm.estabelecimento_id}
                                                onChange={e => setSerieForm({ ...serieForm, estabelecimento_id: e.target.value })}
                                            >
                                                <option value="">Selecione...</option>
                                                {estabelecimentos.map(est => (
                                                    <option key={est.id} value={est.id}>
                                                        {est.cnpj} - {est.nome || 'Matriz'}
                                                    </option>
                                                ))}
                                            </Form.Select>
                                        </Col>
                                        <Col md={3}>
                                            <Form.Label className="small fw-semibold mb-1">Tipo de Nota</Form.Label>
                                            <Form.Select
                                                style={flatSelectStyle}
                                                value={serieForm.modelo}
                                                onChange={e => setSerieForm({ ...serieForm, modelo: e.target.value })}
                                            >
                                                <option value="55">NF-e (Nota Grande para Empresas)</option>
                                                <option value="65">NFC-e (Cupom de Venda no Balcão)</option>
                                            </Form.Select>
                                        </Col>
                                        <Col md={2}>
                                            <Form.Label className="small fw-semibold mb-1">
                                                Número da Série
                                                <FriendlyFieldHelp text="Geralmente 1 para a primeira série, 2 para a segunda, etc." />
                                            </Form.Label>
                                            <CustomInput
                                                type="number"
                                                value={serieForm.serie}
                                                onChange={e => setSerieForm({ ...serieForm, serie: e.target.value })}
                                            />
                                        </Col>
                                        <Col md={2}>
                                            <CtaButton type="submit" className="w-100">
                                                <Plus size={16} className="me-1" /> Criar Série
                                            </CtaButton>
                                        </Col>
                                    </Row>
                                </Form>
                            </div>

                            <div className="bg-white rounded-4 border p-0 overflow-hidden shadow-sm">
                                <table className="table table-hover mb-0 align-middle">
                                    <thead className="bg-light">
                                        <tr>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">TIPO DE NOTA</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">NÚMERO DA SÉRIE</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">ÚLTIMO NÚMERO EMITIDO</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">PRÓXIMA NOTA NA SEFAZ</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {series.map(s => {
                                            const ultimo = s.numeracoes?.ultimo_numero ?? 0;
                                            return (
                                                <tr key={s.id}>
                                                    <td className="py-3 px-4">
                                                        <Badge bg={s.modelo === '55' ? 'primary' : 'info'} className="bg-opacity-15 text-dark fw-bold">
                                                            {s.modelo === '55' ? 'NF-e — Nota Grande (Mod 55)' : 'NFC-e — Cupom Fiscal (Mod 65)'}
                                                        </Badge>
                                                    </td>
                                                    <td className="py-3 px-4 fw-bold">Série {s.serie}</td>
                                                    <td className="py-3 px-4 font-monospace fw-bold text-secondary">#{ultimo}</td>
                                                    <td className="py-3 px-4 font-monospace text-success fw-bold">#{ultimo + 1}</td>
                                                </tr>
                                            );
                                        })}
                                        {series.length === 0 && (
                                            <tr><td colSpan="4" className="text-center py-5 text-muted">Nenhuma série fiscal cadastrada.</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {/* ABA 3: FORMAS DE PAGAMENTO */}
                    {abaAtiva === 'formas-pagamento' && (
                        <>
                            {opcoesIntegracao?.sem_finalizadora?.length > 0 && (
                                <div className="alert alert-warning py-2 mb-3 small">
                                    Estes pagamentos estão ligados no site mas sem finalizadora:{' '}
                                    <strong>{opcoesIntegracao.sem_finalizadora.map(x => `${x.nome_tipo} (${x.nome_integracao})`).join(', ')}</strong>.
                                    Edite a finalizadora certa e escolha o tipo de pagamento para a nota sair com ela.
                                </div>
                            )}
                            <div className="bg-white rounded-4 border p-4 shadow-sm mb-4">
                                <h6 className="fw-bold mb-1">
                                    {formaForm.id ? 'Editar Forma de Pagamento' : 'Cadastrar Forma de Pagamento'}
                                </h6>
                                <p className="small text-muted mb-3">
                                    Ao emitir qualquer nota ou cupom, a SEFAZ exige saber exatamente como o cliente pagou (Dinheiro, Cartão, PIX...).
                                </p>
                                <Form onSubmit={handleSalvarForma}>
                                    <Row className="g-3">
                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">
                                                Nome no Caixa (Descrição Amigável)
                                            </Form.Label>
                                            <CustomInput
                                                value={formaForm.descricao}
                                                onChange={e => setFormaForm({ ...formaForm, descricao: e.target.value })}
                                                placeholder="Ex: PIX Balcão, Cartão Crédito Stone, Dinheiro"
                                            />
                                        </Col>
                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">
                                                Código Oficial SEFAZ (tPag)
                                                <FriendlyFieldHelp text="Código padronizado nacionalmente pela Receita Federal e SEFAZ." />
                                            </Form.Label>
                                            <Form.Select
                                                style={flatSelectStyle}
                                                value={formaForm.codigo_sefaz}
                                                onChange={e => setFormaForm({ ...formaForm, codigo_sefaz: e.target.value })}
                                            >
                                                {CODIGOS_SEFAZ_PAGAMENTO.map(c => (
                                                    <option key={c.value} value={c.value}>{c.label}</option>
                                                ))}
                                            </Form.Select>
                                        </Col>
                                    </Row>

                                    {/* Integração: qual gateway faz este pagamento no site */}
                                    {opcoesIntegracao && (() => {
                                        const tipo = opcoesIntegracao.tipos.find(t => t.method === formaForm.int_method);
                                        const outraUsando = tipo?.em_uso_por && tipo.em_uso_por !== formaForm.id
                                            ? formas.find(x => x.id === tipo.em_uso_por)?.descricao : null;
                                        return (
                                            <div className="az-fin-integracao mt-3">
                                                <div className="fw-semibold small mb-1">Integração de pagamento</div>
                                                <p className="small text-muted mb-2">
                                                    Escolha se esta finalizadora é cobrada por uma integração no site (ex.: PIX com QR Code pelo Mercado Pago).
                                                    Deixe "Sem integração" para pagamentos recebidos no balcão.
                                                </p>
                                                <Row className="g-3">
                                                    <Col md={6}>
                                                        <Form.Label className="small fw-semibold mb-1">Tipo de pagamento</Form.Label>
                                                        <Form.Select
                                                            style={flatSelectStyle}
                                                            value={formaForm.int_method}
                                                            onChange={e => {
                                                                const novo = opcoesIntegracao.tipos.find(t => t.method === e.target.value);
                                                                const conectada = novo?.integracoes?.find(i => i.conectada && i.provider !== 'OFFLINE');
                                                                setFormaForm({ ...formaForm, int_method: e.target.value, int_provider: novo?.online ? (conectada?.provider || '') : '' });
                                                            }}
                                                        >
                                                            <option value="">Sem integração</option>
                                                            <optgroup label="No site (online)">
                                                                {opcoesIntegracao.tipos.filter(t => t.online).map(t => <option key={t.method} value={t.method}>{t.nome}</option>)}
                                                            </optgroup>
                                                            <optgroup label="Pago na entrega">
                                                                {opcoesIntegracao.tipos.filter(t => !t.online).map(t => <option key={t.method} value={t.method}>{t.nome}</option>)}
                                                            </optgroup>
                                                        </Form.Select>
                                                    </Col>
                                                    {tipo?.online && (
                                                        <Col md={6}>
                                                            <Form.Label className="small fw-semibold mb-1">Integração</Form.Label>
                                                            <Form.Select
                                                                style={flatSelectStyle}
                                                                value={formaForm.int_provider}
                                                                onChange={e => setFormaForm({ ...formaForm, int_provider: e.target.value })}
                                                            >
                                                                <option value="">Escolha…</option>
                                                                {tipo.integracoes.filter(i => i.provider !== 'OFFLINE').map(i => (
                                                                    <option key={i.provider} value={i.provider} disabled={!i.conectada}>
                                                                        {i.nome}{i.conectada ? '' : ' (não conectado)'}
                                                                    </option>
                                                                ))}
                                                            </Form.Select>
                                                        </Col>
                                                    )}
                                                </Row>
                                                {tipo && <small className="d-block text-muted mt-2">{tipo.descricao}</small>}
                                                {tipo?.online && !tipo.integracoes.some(i => i.conectada && i.provider !== 'OFFLINE') && (
                                                    <small className="d-block text-danger mt-1">
                                                        Nenhuma integração conectada faz este tipo. Conecte uma em Integrações → Meios de Pagamento.
                                                    </small>
                                                )}
                                                {outraUsando && (
                                                    <small className="d-block mt-1" style={{ color: 'var(--az-warning)' }}>
                                                        Hoje "{outraUsando}" usa este tipo no site. Ao salvar, ela deixa de usar.
                                                    </small>
                                                )}
                                            </div>
                                        );
                                    })()}

                                    {/* Financeiro: como a venda com esta finalizadora entra em Contas a Receber */}
                                    {(() => {
                                        const modo = formaForm.fin_modo;
                                        const set = (k, v) => setFormaForm({ ...formaForm, [k]: v });
                                        const pct = Number(String(formaForm.fin_taxa_percent || 0).replace(',', '.')) || 0;
                                        const fixa = Number(String(formaForm.fin_taxa_fixa || 0).replace(',', '.')) || 0;
                                        const exTaxa = Math.round((100 * pct / 100 + fixa) * 100) / 100;
                                        const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                                        const MODOS = [
                                            { id: '', nome: 'Como sempre', desc: 'Venda paga entra como recebida; venda não paga fica em aberto.' },
                                            { id: 'NA_HORA', nome: 'Recebido na hora', desc: 'Dinheiro, PIX, débito: a conta já nasce recebida.' },
                                            { id: 'A_PRAZO', nome: 'Cai na conta depois', desc: 'Cartão de crédito: fica a receber até o dinheiro cair.' },
                                            { id: 'EM_ABERTO', nome: 'Fica em aberto', desc: 'Fiado, boleto, a prazo: alguém registra quando o cliente pagar.' }
                                        ];
                                        let exemplo = '';
                                        if (modo === 'NA_HORA') exemplo = `Venda de R$ 100,00 → recebida na hora${exTaxa > 0 ? (formaForm.fin_taxa_tratamento === 'LIQUIDO' ? `, entra ${brl(100 - exTaxa)} (já sem a taxa)` : `, e ${brl(exTaxa)} de taxa vira despesa paga`) : ''}.`;
                                        if (modo === 'A_PRAZO' || modo === 'EM_ABERTO') {
                                            const n = Math.max(Number(formaForm.fin_parcelas) || 1, 1);
                                            const total = formaForm.fin_taxa_tratamento === 'LIQUIDO' && modo === 'A_PRAZO' ? 100 - exTaxa : 100;
                                            exemplo = `Venda de R$ 100,00 → ${n > 1 ? `${n}x de ${brl(total / n)}` : brl(total)} a receber, ${n > 1 ? 'a primeira ' : ''}em ${formaForm.fin_dias || 0} dia(s) ${formaForm.fin_dias_uteis ? 'úteis' : 'corridos'}${n > 1 ? `, depois a cada ${formaForm.fin_intervalo_dias || 30} dia(s)` : ''}`;
                                            if (modo === 'A_PRAZO' && exTaxa > 0 && formaForm.fin_taxa_tratamento !== 'LIQUIDO') exemplo += `; ${brl(exTaxa)} de taxa vira despesa paga`;
                                            exemplo += modo === 'A_PRAZO' && formaForm.fin_baixa_auto ? '; baixa sozinha no dia.' : '.';
                                        }
                                        return (
                                            <div className="az-fin-integracao mt-3">
                                                <div className="fw-semibold small mb-1">Financeiro (baixa automática)</div>
                                                <p className="small text-muted mb-2">Como a venda paga com esta finalizadora entra em Contas a Receber.</p>
                                                <div className="az-fin-modos mb-2">
                                                    {MODOS.map(m => (
                                                        <button type="button" key={m.id || 'padrao'} className={(modo || '') === m.id ? 'ativo' : ''} onClick={() => setFormaForm({
                                                            ...formaForm, fin_modo: m.id,
                                                            fin_dias: m.id === 'A_PRAZO' ? (formaForm.fin_dias || 30) : m.id === 'EM_ABERTO' ? (formaForm.fin_dias || 30) : formaForm.fin_dias
                                                        })}>
                                                            <strong>{m.nome}</strong><small>{m.desc}</small>
                                                        </button>
                                                    ))}
                                                </div>
                                                {modo && (
                                                    <Row className="g-3">
                                                        {modo !== 'NA_HORA' && (
                                                            <>
                                                                <Col sm={3}>
                                                                    <Form.Label className="small fw-semibold mb-1">{modo === 'A_PRAZO' ? 'Cai em quantos dias' : 'Prazo (dias)'}</Form.Label>
                                                                    <Form.Control type="number" min="0" max="365" value={formaForm.fin_dias ?? ''} onChange={e => set('fin_dias', e.target.value)} />
                                                                </Col>
                                                                <Col sm={3}>
                                                                    <Form.Label className="small fw-semibold mb-1">Parcelas</Form.Label>
                                                                    <Form.Control type="number" min="1" max="60" value={formaForm.fin_parcelas || 1} onChange={e => set('fin_parcelas', e.target.value)} />
                                                                </Col>
                                                                {Number(formaForm.fin_parcelas) > 1 && (
                                                                    <Col sm={3}>
                                                                        <Form.Label className="small fw-semibold mb-1">Entre parcelas (dias)</Form.Label>
                                                                        <Form.Control type="number" min="1" max="365" value={formaForm.fin_intervalo_dias || 30} onChange={e => set('fin_intervalo_dias', e.target.value)} />
                                                                    </Col>
                                                                )}
                                                                <Col sm={3} className="d-flex align-items-end">
                                                                    <Form.Check type="switch" id="fin-uteis" label="Contar só dias úteis" checked={Boolean(formaForm.fin_dias_uteis)} onChange={e => set('fin_dias_uteis', e.target.checked)} />
                                                                </Col>
                                                            </>
                                                        )}
                                                        <Col sm={3}>
                                                            <Form.Label className="small fw-semibold mb-1">Taxa (%)</Form.Label>
                                                            <Form.Control type="number" min="0" max="100" step="0.01" value={formaForm.fin_taxa_percent ?? 0} onChange={e => set('fin_taxa_percent', e.target.value)} />
                                                        </Col>
                                                        <Col sm={3}>
                                                            <Form.Label className="small fw-semibold mb-1">Taxa fixa (R$)</Form.Label>
                                                            <Form.Control type="number" min="0" step="0.01" value={formaForm.fin_taxa_fixa ?? 0} onChange={e => set('fin_taxa_fixa', e.target.value)} />
                                                        </Col>
                                                        {(pct > 0 || fixa > 0) && (
                                                            <Col sm={6}>
                                                                <Form.Label className="small fw-semibold mb-1">A taxa</Form.Label>
                                                                <Form.Select style={flatSelectStyle} value={formaForm.fin_taxa_tratamento || 'DESPESA'} onChange={e => set('fin_taxa_tratamento', e.target.value)}>
                                                                    <option value="DESPESA">Vira despesa paga (Taxas de cartão e bancárias)</option>
                                                                    <option value="LIQUIDO">É descontada do valor a receber</option>
                                                                </Form.Select>
                                                            </Col>
                                                        )}
                                                        <Col sm={6}>
                                                            <Form.Label className="small fw-semibold mb-1">Categoria da receita</Form.Label>
                                                            <Form.Select style={flatSelectStyle} value={formaForm.fin_id_categoria || ''} onChange={e => set('fin_id_categoria', e.target.value)}>
                                                                <option value="">Padrão (Vendas PDV / Vendas E-commerce)</option>
                                                                {(opcoesIntegracao?.categorias_receita || []).map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                                                            </Form.Select>
                                                        </Col>
                                                        {modo === 'EM_ABERTO' && (
                                                            <Col xs={12}>
                                                                <Form.Check type="switch" id="fin-crediario" label="É crediário: só vende para cliente cadastrado e dentro do limite dele (Financeiro → Crediário)" checked={Boolean(formaForm.fin_crediario)} onChange={e => set('fin_crediario', e.target.checked)} />
                                                            </Col>
                                                        )}
                                                        {modo === 'A_PRAZO' && (
                                                            <Col sm={6} className="d-flex align-items-end">
                                                                <Form.Check type="switch" id="fin-auto" label="Dar baixa sozinho no dia em que o dinheiro cai" checked={Boolean(formaForm.fin_baixa_auto)} onChange={e => set('fin_baixa_auto', e.target.checked)} />
                                                            </Col>
                                                        )}
                                                    </Row>
                                                )}
                                                {exemplo && <small className="d-block mt-2 az-fin-exemplo">Exemplo: {exemplo}</small>}
                                            </div>
                                        );
                                    })()}

                                    <div className="d-flex justify-content-end gap-2 mt-3">
                                        {formaForm.id && (
                                            <button type="button" className="btn btn-outline-secondary" onClick={() => setFormaForm({ id: '', descricao: '', codigo_sefaz: '01', int_method: '', int_provider: '', fin_modo: '', fin_dias: '', fin_dias_uteis: false, fin_parcelas: 1, fin_intervalo_dias: 30, fin_taxa_percent: 0, fin_taxa_fixa: 0, fin_taxa_tratamento: 'DESPESA', fin_baixa_auto: false, fin_id_categoria: '', fin_crediario: false })}>
                                                Cancelar
                                            </button>
                                        )}
                                        <CtaButton type="submit" disabled={salvandoForma}>
                                            {salvandoForma ? <Spinner size="sm" /> : <><Plus size={16} className="me-1" /> Salvar</>}
                                        </CtaButton>
                                    </div>
                                </Form>
                            </div>

                            <div className="bg-white rounded-4 border p-0 overflow-hidden shadow-sm">
                                <table className="table table-hover mb-0 align-middle">
                                    <thead className="bg-light">
                                        <tr>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">NOME NO SISTEMA</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">CÓDIGO OFICIAL SEFAZ</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">INTEGRAÇÃO</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">FINANCEIRO</th>
                                            <th className="py-3 px-4 text-end text-muted small fw-semibold border-bottom-0">AÇÕES</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {formas.map(f => {
                                            const sefazInfo = CODIGOS_SEFAZ_PAGAMENTO.find(c => c.value === f.codigo_sefaz);
                                            return (
                                                <tr key={f.id}>
                                                    <td className="py-3 px-4 fw-bold">{f.descricao}</td>
                                                    <td className="py-3 px-4">
                                                        <span className="fw-semibold me-2">{sefazInfo?.label || f.codigo_sefaz}</span>
                                                        <Badge bg="secondary" className="font-monospace">tPag {f.codigo_sefaz}</Badge>
                                                    </td>
                                                    <td className="py-3 px-4">
                                                        {f.integracao ? (
                                                            <span className="az-caixa-tipo fiscal">{f.integracao.nome_integracao} · {f.integracao.nome_tipo}</span>
                                                        ) : <span className="text-muted small">Sem integração</span>}
                                                    </td>
                                                    <td className="py-3 px-4 small">
                                                        {f.fin_modo === 'NA_HORA' ? 'Recebido na hora'
                                                            : f.fin_modo === 'A_PRAZO' ? `Cai em ${f.fin_dias ?? 30} dia(s)${f.fin_parcelas > 1 ? ` · ${f.fin_parcelas}x` : ''}`
                                                            : f.fin_modo === 'EM_ABERTO' ? `${f.fin_crediario ? 'Crediário' : 'Em aberto'} · ${f.fin_dias ?? 30} dia(s)${f.fin_parcelas > 1 ? ` · ${f.fin_parcelas}x` : ''}`
                                                            : <span className="text-muted">Como sempre</span>}
                                                        {Number(f.fin_taxa_percent) > 0 && <span className="text-muted"> · taxa {Number(f.fin_taxa_percent).toLocaleString('pt-BR')}%</span>}
                                                    </td>
                                                    <td className="py-3 px-4 text-end">
                                                        <LightButton className="btn-sm me-2 px-2" title="Editar" onClick={() => { setFormaForm({ id: f.id, descricao: f.descricao, codigo_sefaz: f.codigo_sefaz, int_method: f.integracao?.method || '', int_provider: f.integracao?.provider === 'OFFLINE' ? '' : (f.integracao?.provider || ''), fin_modo: f.fin_modo || '', fin_dias: f.fin_dias ?? '', fin_dias_uteis: Boolean(f.fin_dias_uteis), fin_parcelas: f.fin_parcelas || 1, fin_intervalo_dias: f.fin_intervalo_dias || 30, fin_taxa_percent: Number(f.fin_taxa_percent || 0), fin_taxa_fixa: Number(f.fin_taxa_fixa || 0), fin_taxa_tratamento: f.fin_taxa_tratamento || 'DESPESA', fin_baixa_auto: Boolean(f.fin_baixa_auto), fin_id_categoria: f.fin_id_categoria || '', fin_crediario: Boolean(f.fin_crediario) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                                                            <Edit size={16} />
                                                        </LightButton>
                                                        <RedButton className="btn-sm px-2 bg-transparent text-danger border-0" onClick={() => handleExcluirForma(f.id)}>
                                                            <Trash2 size={16} />
                                                        </RedButton>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                        {formas.length === 0 && (
                                            <tr><td colSpan="5" className="text-center py-5 text-muted">Nenhuma finalizadora cadastrada.</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {/* ABA 4: DESTINATÁRIOS FISCAIS */}
                    {abaAtiva === 'destinatarios' && (
                        <>
                            <div className="bg-white rounded-4 border p-4 shadow-sm mb-4">
                                <h6 className="fw-bold mb-1">
                                    {destForm.id ? 'Editando Dados do Cliente' : 'Novo Cliente para Emissão de Nota (NF-e)'}
                                </h6>
                                <p className="small text-muted mb-3">
                                    Clientes cadastrados facilitam a emissão rápida de notas fiscais grandes (NF-e modelo 55) no caixa ou no faturamento.
                                </p>
                                <Form onSubmit={handleSalvarDestinatario}>
                                    <Row className="g-3">
                                        <Col md={3}>
                                            <Form.Label className="small fw-semibold mb-1">CPF ou CNPJ</Form.Label>
                                            <CustomInput
                                                value={destForm.cpf_cnpj}
                                                onChange={e => setDestForm({ ...destForm, cpf_cnpj: e.target.value })}
                                                placeholder="Somente números"
                                            />
                                        </Col>
                                        <Col md={5}>
                                            <Form.Label className="small fw-semibold mb-1">Nome Completo ou Razão Social</Form.Label>
                                            <CustomInput
                                                value={destForm.razao_social}
                                                onChange={e => setDestForm({ ...destForm, razao_social: e.target.value })}
                                            />
                                        </Col>
                                        <Col md={2}>
                                            <Form.Label className="small fw-semibold mb-1">Inscrição Estadual (IE)</Form.Label>
                                            <CustomInput
                                                value={destForm.ie}
                                                onChange={e => setDestForm({ ...destForm, ie: e.target.value })}
                                                placeholder="ISENTO ou número"
                                            />
                                        </Col>
                                        <Col md={2}>
                                            <Form.Label className="small fw-semibold mb-1">Tipo de Contribuinte</Form.Label>
                                            <Form.Select
                                                style={flatSelectStyle}
                                                value={destForm.tipo_contribuinte}
                                                onChange={e => setDestForm({ ...destForm, tipo_contribuinte: e.target.value })}
                                            >
                                                <option value="NAO_CONTRIBUINTE">Pessoa Física / Não Contribuinte</option>
                                                <option value="CONTRIBUINTE">Empresa com IE (Contribuinte)</option>
                                                <option value="ISENTO">Empresa Isenta</option>
                                            </Form.Select>
                                        </Col>

                                        <Col md={4}>
                                            <Form.Label className="small fw-semibold mb-1">Endereço (Rua / Avenida)</Form.Label>
                                            <CustomInput
                                                value={destForm.logradouro}
                                                onChange={e => setDestForm({ ...destForm, logradouro: e.target.value })}
                                            />
                                        </Col>
                                        <Col md={2}>
                                            <Form.Label className="small fw-semibold mb-1">Número</Form.Label>
                                            <CustomInput
                                                value={destForm.numero}
                                                onChange={e => setDestForm({ ...destForm, numero: e.target.value })}
                                            />
                                        </Col>
                                        <Col md={3}>
                                            <Form.Label className="small fw-semibold mb-1">Bairro</Form.Label>
                                            <CustomInput
                                                value={destForm.bairro}
                                                onChange={e => setDestForm({ ...destForm, bairro: e.target.value })}
                                            />
                                        </Col>
                                        <Col md={3}>
                                            <Form.Label className="small fw-semibold mb-1">CEP</Form.Label>
                                            <CustomInput
                                                value={destForm.cep}
                                                onChange={e => setDestForm({ ...destForm, cep: e.target.value })}
                                            />
                                        </Col>
                                        <Col md={4}>
                                            <Form.Label className="small fw-semibold mb-1">Cidade</Form.Label>
                                            <CustomInput
                                                value={destForm.municipio}
                                                onChange={e => setDestForm({ ...destForm, municipio: e.target.value })}
                                            />
                                        </Col>
                                        <Col md={2}>
                                            <Form.Label className="small fw-semibold mb-1">Estado (UF)</Form.Label>
                                            <Form.Select
                                                style={flatSelectStyle}
                                                value={destForm.uf}
                                                onChange={e => setDestForm({ ...destForm, uf: e.target.value })}
                                            >
                                                {UFS.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                                            </Form.Select>
                                        </Col>
                                        <Col md={3}>
                                            <Form.Label className="small fw-semibold mb-1">
                                                Código IBGE da Cidade
                                                <FriendlyFieldHelp text="Código de 7 dígitos da cidade no IBGE. Ex: Manaus é 1302603, Belém é 1501402." />
                                            </Form.Label>
                                            <CustomInput
                                                value={destForm.codigo_municipio_ibge}
                                                onChange={e => setDestForm({ ...destForm, codigo_municipio_ibge: e.target.value })}
                                                placeholder="Ex: 1302603"
                                            />
                                        </Col>
                                        <Col md={3} className="d-flex align-items-end gap-2">
                                            <CtaButton type="submit" className="w-100">
                                                <Plus size={16} className="me-1" /> {destForm.id ? 'Atualizar Cliente' : 'Salvar Cliente'}
                                            </CtaButton>
                                        </Col>
                                    </Row>
                                </Form>
                            </div>

                            <div className="bg-white rounded-4 border p-0 overflow-hidden shadow-sm">
                                <table className="table table-hover mb-0 align-middle">
                                    <thead className="bg-light">
                                        <tr>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">CPF / CNPJ</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">NOME OU RAZÃO SOCIAL</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">CIDADE / ESTADO</th>
                                            <th className="py-3 px-4 text-end text-muted small fw-semibold border-bottom-0">AÇÕES</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {destinatarios.map(d => (
                                            <tr key={d.id}>
                                                <td className="py-3 px-4 font-monospace">{d.cpf_cnpj}</td>
                                                <td className="py-3 px-4 fw-bold">{d.razao_social}</td>
                                                <td className="py-3 px-4 text-muted">{d.municipio || '-'} / {d.uf || '-'}</td>
                                                <td className="py-3 px-4 text-end">
                                                    <LightButton className="btn-sm me-2 px-2" onClick={() => setDestForm({ ...d, ie: d.ie || '' })}>
                                                        <Edit size={16} />
                                                    </LightButton>
                                                    <RedButton className="btn-sm px-2 bg-transparent text-danger border-0" onClick={() => handleExcluirDestinatario(d.id)}>
                                                        <Trash2 size={16} />
                                                    </RedButton>
                                                </td>
                                            </tr>
                                        ))}
                                        {destinatarios.length === 0 && (
                                            <tr><td colSpan="4" className="text-center py-5 text-muted">Nenhum cliente cadastrado ainda.</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {/* ABA 5: AVANÇADO (INUTILIZAÇÃO SEFAZ & WEBHOOKS) */}
                    {abaAtiva === 'avancado' && (
                        <div>
                            {/* Card de Inutilização SEFAZ */}
                            <div className="bg-white rounded-4 border p-4 shadow-sm mb-4">
                                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                                    <div>
                                        <h6 className="fw-bold text-danger d-flex align-items-center mb-1">
                                            <Ban size={18} className="me-2" /> Inutilização de Faixa de Numeração SEFAZ
                                        </h6>
                                        <small className="text-muted">
                                            Se por falha no sistema ou erro operacional algum número de nota foi "pulado" sem ser emitido, a legislação fiscal obriga a inutilizar essa faixa na SEFAZ até o 10º dia do mês seguinte.
                                        </small>
                                    </div>
                                    <RedButton onClick={() => setInutModal(true)}>
                                        <Ban size={16} className="me-2" /> Inutilizar Números
                                    </RedButton>
                                </div>
                            </div>

                            {/* Seção Webhooks */}
                            <div className="bg-white rounded-4 border p-4 shadow-sm mb-4">
                                <h6 className="fw-bold mb-1">Webhooks Fiscais (Notificações em Tempo Real)</h6>
                                <p className="small text-muted mb-3">
                                    Para desenvolvedores ou sistemas integrados: envie notificações automáticas via HTTP sempre que uma nota for autorizada ou cancelada.
                                </p>
                                <Form onSubmit={handleSalvarWebhook}>
                                    <Row className="g-3 align-items-end">
                                        <Col md={5}>
                                            <Form.Label className="small fw-semibold mb-1">URL do Endpoint de Destino</Form.Label>
                                            <CustomInput
                                                value={webhookForm.url}
                                                onChange={e => setWebhookForm({ ...webhookForm, url: e.target.value })}
                                                placeholder="https://seu-sistema.com.br/webhook/sefaz"
                                            />
                                        </Col>
                                        <Col md={3}>
                                            <Form.Label className="small fw-semibold mb-1">Eventos Escutados</Form.Label>
                                            <CustomInput
                                                value={webhookForm.eventos}
                                                onChange={e => setWebhookForm({ ...webhookForm, eventos: e.target.value })}
                                                placeholder="ALL, NFE_AUTORIZADA..."
                                            />
                                        </Col>
                                        <Col md={2}>
                                            <Form.Label className="small fw-semibold mb-1">Chave Secreta (HMAC)</Form.Label>
                                            <CustomInput
                                                value={webhookForm.secret}
                                                onChange={e => setWebhookForm({ ...webhookForm, secret: e.target.value })}
                                                placeholder="Opcional"
                                            />
                                        </Col>
                                        <Col md={2}>
                                            <CtaButton type="submit" className="w-100">
                                                <Plus size={16} className="me-1" /> Salvar Webhook
                                            </CtaButton>
                                        </Col>
                                    </Row>
                                </Form>
                            </div>

                            <div className="bg-white rounded-4 border p-0 overflow-hidden shadow-sm">
                                <table className="table table-hover mb-0 align-middle">
                                    <thead className="bg-light">
                                        <tr>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">URL DO WEBHOOK</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">EVENTOS</th>
                                            <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">STATUS</th>
                                            <th className="py-3 px-4 text-end text-muted small fw-semibold border-bottom-0">AÇÕES</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {webhooks.map(wh => (
                                            <tr key={wh.id}>
                                                <td className="py-3 px-4 font-monospace small">{wh.url}</td>
                                                <td className="py-3 px-4"><Badge bg="info" text="dark">{wh.eventos}</Badge></td>
                                                <td className="py-3 px-4">
                                                    <Badge
                                                        bg={wh.ativo ? 'success' : 'secondary'}
                                                        style={{ cursor: 'pointer' }}
                                                        onClick={() => handleToggleWebhook(wh)}
                                                    >
                                                        {wh.ativo ? 'ATIVO' : 'INATIVO'}
                                                    </Badge>
                                                </td>
                                                <td className="py-3 px-4 text-end">
                                                    <RedButton className="btn-sm px-2 bg-transparent text-danger border-0" onClick={() => handleExcluirWebhook(wh.id)}>
                                                        <Trash2 size={16} />
                                                    </RedButton>
                                                </td>
                                            </tr>
                                        ))}
                                        {webhooks.length === 0 && (
                                            <tr><td colSpan="4" className="text-center py-5 text-muted">Nenhum webhook cadastrado.</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* Modal de Inutilização SEFAZ */}
            <Modal show={inutModal} onHide={() => setInutModal(false)} centered>
                <Modal.Header closeButton className="border-0 pb-0">
                    <Modal.Title className="fw-bold fs-5 text-danger d-flex align-items-center">
                        <Ban size={20} className="me-2" /> Inutilizar Faixa de Numeração SEFAZ
                    </Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleInutilizar}>
                    <Modal.Body>
                        <div className="p-3 rounded-4 border mb-3 small bg-warning bg-opacity-10 border-warning border-opacity-25">
                            <strong>Quando usar esta função:</strong>
                            <p className="mb-0 mt-1">
                                Utilize apenas se números de notas foram pulados ou perdidos sem transmissão à SEFAZ. A inutilização avisa a SEFAZ que essas notas nunca foram emitidas.
                            </p>
                        </div>
                        <Row className="g-3">
                            <Col md={12}>
                                <Form.Label className="small fw-semibold mb-1">Estabelecimento Emitente</Form.Label>
                                <Form.Select
                                    style={flatSelectStyle}
                                    value={inutForm.estabelecimento_id}
                                    onChange={e => setInutForm({ ...inutForm, estabelecimento_id: e.target.value })}
                                >
                                    {estabelecimentos.map(est => (
                                        <option key={est.id} value={est.id}>{est.cnpj} - {est.nome || 'Matriz'}</option>
                                    ))}
                                </Form.Select>
                            </Col>
                            <Col md={6}>
                                <Form.Label className="small fw-semibold mb-1">Tipo de Documento</Form.Label>
                                <Form.Select
                                    style={flatSelectStyle}
                                    value={inutForm.modelo}
                                    onChange={e => setInutForm({ ...inutForm, modelo: e.target.value })}
                                >
                                    <option value="55">55 - NF-e (Nota Grande)</option>
                                    <option value="65">65 - NFC-e (Cupom de Venda)</option>
                                </Form.Select>
                            </Col>
                            <Col md={6}>
                                <Form.Label className="small fw-semibold mb-1">Número da Série</Form.Label>
                                <CustomInput
                                    type="number"
                                    value={inutForm.serie}
                                    onChange={e => setInutForm({ ...inutForm, serie: e.target.value })}
                                />
                            </Col>
                            <Col md={6}>
                                <Form.Label className="small fw-semibold mb-1">Número Inicial Pulado</Form.Label>
                                <CustomInput
                                    type="number"
                                    value={inutForm.numero_inicial}
                                    onChange={e => setInutForm({ ...inutForm, numero_inicial: e.target.value })}
                                    required
                                />
                            </Col>
                            <Col md={6}>
                                <Form.Label className="small fw-semibold mb-1">Número Final Pulado</Form.Label>
                                <CustomInput
                                    type="number"
                                    value={inutForm.numero_final}
                                    onChange={e => setInutForm({ ...inutForm, numero_final: e.target.value })}
                                    required
                                />
                            </Col>
                            <Col md={12}>
                                <Form.Label className="small fw-semibold mb-1">
                                    Justificativa (Mínimo de 15 caracteres)
                                </Form.Label>
                                <Form.Control
                                    as="textarea"
                                    rows={3}
                                    value={inutForm.justificativa}
                                    onChange={e => setInutForm({ ...inutForm, justificativa: e.target.value })}
                                    placeholder="Ex: Quebra de sequência de numeração por falha técnica no sistema emissor."
                                    required
                                />
                            </Col>
                        </Row>
                    </Modal.Body>
                    <Modal.Footer className="border-0 pt-0">
                        <LightButton type="button" onClick={() => setInutModal(false)}>Cancelar</LightButton>
                        <RedButton type="submit" disabled={inutLoading}>
                            {inutLoading ? <Spinner size="sm" /> : 'Transmitir Inutilização'}
                        </RedButton>
                    </Modal.Footer>
                </Form>
            </Modal>

            {/* MODAL: CADASTRAR NOVO CAIXA */}
            <Modal
                show={modalNovoCaixa}
                onHide={() => setModalNovoCaixa(false)}
                centered
                contentClassName="border-0 shadow-lg rounded-4 overflow-hidden"
            >
                <div className="p-3 px-4 border-bottom d-flex justify-content-between align-items-center bg-light">
                    <div className="d-flex align-items-center gap-2">
                        <div className="p-2 rounded-3 bg-primary bg-opacity-10 text-primary">
                            <Plus size={20} />
                        </div>
                        <h6 className="fw-bold mb-0 text-dark">Cadastrar caixa</h6>
                    </div>
                    <button type="button" className="btn-close" onClick={() => setModalNovoCaixa(false)}></button>
                </div>

                <Form onSubmit={handleSalvarNovoCaixa}>
                    <Modal.Body className="p-4">
                        <Row className="g-3">
                            <Col md={12}>
                                <Form.Label className="small fw-bold text-muted mb-1">Tipo de caixa</Form.Label>
                                <div className="btn-group w-100 az-inicio-periodo" role="group">
                                    <button
                                        type="button"
                                        className={`btn ${novoCaixaForm.fiscal ? 'ativo' : ''}`}
                                        disabled={caixasData.tem_config_fiscal === false}
                                        onClick={() => setNovoCaixaForm({ ...novoCaixaForm, fiscal: true })}
                                    >
                                        Fiscal (NFC-e)
                                    </button>
                                    <button
                                        type="button"
                                        className={`btn ${!novoCaixaForm.fiscal ? 'ativo' : ''}`}
                                        onClick={() => setNovoCaixaForm({ ...novoCaixaForm, fiscal: false })}
                                    >
                                        Não fiscal (sem nota)
                                    </button>
                                </div>
                                <Form.Text className="text-muted small">
                                    {novoCaixaForm.fiscal
                                        ? 'Emite cupom fiscal. Precisa da Configuração Fiscal (empresa e certificado).'
                                        : 'Só registra a venda e imprime recibo. Não precisa de certificado e nunca emite nota.'}
                                    {caixasData.tem_config_fiscal === false && ' A loja ainda não tem Configuração Fiscal, então só dá para criar caixa não fiscal.'}
                                </Form.Text>
                            </Col>
                            <Col md={12}>
                                <Form.Label className="small fw-bold text-muted mb-1">Nome do Caixa</Form.Label>
                                <Form.Control
                                    required
                                    value={novoCaixaForm.nome}
                                    onChange={e => setNovoCaixaForm({ ...novoCaixaForm, nome: e.target.value })}
                                    placeholder="Ex: Caixa 02 - Salão Principal"
                                />
                            </Col>
                            <Col md={6}>
                                <Form.Label className="small fw-bold text-muted mb-1">Número do Terminal</Form.Label>
                                <Form.Control
                                    type="number"
                                    required
                                    value={novoCaixaForm.numero_caixa}
                                    onChange={e => setNovoCaixaForm({ ...novoCaixaForm, numero_caixa: e.target.value, serie_numero: e.target.value })}
                                    min="1"
                                />
                            </Col>
                            {novoCaixaForm.fiscal && (<>
                            <Col md={6}>
                                <Form.Label className="small fw-bold text-muted mb-1">Série NFC-e (Cupom Fiscal)</Form.Label>
                                <Form.Control
                                    type="number"
                                    required
                                    value={novoCaixaForm.serie_numero}
                                    onChange={e => setNovoCaixaForm({ ...novoCaixaForm, serie_numero: e.target.value })}
                                    min="1"
                                />
                            </Col>
                            <Col md={12}>
                                <Form.Label className="small fw-bold text-muted mb-1">Último Número Emitido</Form.Label>
                                <Form.Control
                                    type="number"
                                    value={novoCaixaForm.ultimo_numero}
                                    onChange={e => setNovoCaixaForm({ ...novoCaixaForm, ultimo_numero: e.target.value })}
                                    min="0"
                                />
                                <Form.Text className="text-muted small">
                                    Deixe 0 se este caixa for novo. O primeiro cupom emitido começará no número 1.
                                </Form.Text>
                            </Col>
                            </>)}
                        </Row>
                    </Modal.Body>

                    <div className="p-3 px-4 border-top bg-light d-flex justify-content-end gap-2">
                        <button
                            type="button"
                            className="btn btn-light border rounded-pill px-3 py-2 small fw-bold"
                            onClick={() => setModalNovoCaixa(false)}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={salvandoCaixa}
                            className="btn btn-primary rounded-pill px-4 py-2 small fw-bold d-flex align-items-center gap-2"
                        >
                            {salvandoCaixa ? <Spinner animation="border" size="sm" /> : <Plus size={16} />}
                            Salvar Caixa
                        </button>
                    </div>
                </Form>
            </Modal>

            {/* MODAL: AJUSTAR SEQUÊNCIA DO CAIXA */}
            <Modal
                show={modalEditarNumero}
                onHide={() => setModalEditarNumero(false)}
                centered
                contentClassName="border-0 shadow-lg rounded-4 overflow-hidden"
            >
                <div className="p-3 px-4 border-bottom d-flex justify-content-between align-items-center bg-light">
                    <div className="d-flex align-items-center gap-2">
                        <div className="p-2 rounded-3 bg-warning bg-opacity-10 text-warning">
                            <Hash size={20} />
                        </div>
                        <h6 className="fw-bold mb-0 text-dark">
                            Ajustar Sequência SEFAZ: {caixaEditando?.nome}
                        </h6>
                    </div>
                    <button type="button" className="btn-close" onClick={() => setModalEditarNumero(false)}></button>
                </div>

                <Form onSubmit={handleSalvarEditarNumero}>
                    <Modal.Body className="p-4">
                        <div
                            className="p-3 rounded-4 border mb-3 small"
                            style={{ backgroundColor: 'rgba(239, 68, 68, 0.05)', borderColor: 'rgba(239, 68, 68, 0.2)' }}
                        >
                            <strong className="text-danger d-block mb-1">Atenção com a Sequência Fiscal:</strong>
                            A SEFAZ rejeita notas fiscais com números já emitidos anteriormente. Altere este campo apenas se você estiver migrando de outro sistema e precisa continuar de onde parou.
                        </div>

                        <Form.Group className="mb-3">
                            <Form.Label className="small fw-bold text-muted">
                                Último Número Emitido na Série {caixaEditando?.serie_numero || caixaEditando?.serie?.serie}
                            </Form.Label>
                            <Form.Control
                                type="number"
                                required
                                value={novoUltimoNumero}
                                onChange={e => setNovoUltimoNumero(e.target.value)}
                                min="0"
                                className="font-monospace fw-bold fs-5"
                            />
                            <Form.Text className="text-muted small">
                                O próximo cupom emitido neste caixa será o número: <strong>{Number(novoUltimoNumero || 0) + 1}</strong>
                            </Form.Text>
                        </Form.Group>
                    </Modal.Body>

                    <div className="p-3 px-4 border-top bg-light d-flex justify-content-end gap-2">
                        <button
                            type="button"
                            className="btn btn-light border rounded-pill px-3 py-2 small fw-bold"
                            onClick={() => setModalEditarNumero(false)}
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={salvandoNumero}
                            className="btn btn-primary rounded-pill px-4 py-2 small fw-bold d-flex align-items-center gap-2"
                        >
                            {salvandoNumero ? <Spinner animation="border" size="sm" /> : <Plus size={16} />}
                            Confirmar Alteração
                        </button>
                    </div>
                </Form>
            </Modal>
        </div>
    );
};

export default CadastrosFiscais;
