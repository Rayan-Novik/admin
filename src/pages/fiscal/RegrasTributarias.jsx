import React, { useState, useEffect } from 'react';
import { Row, Col, Form, Spinner, Badge, Card } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { CustomInput } from '../../components/ui/SearchInput/SearchInput';
import { CtaButton, LightButton, RedButton } from '../../components/ui/buttons/CtaButton';
import { Plus, Edit, Trash2, Calculator, ShieldCheck, RefreshCw, Sparkles, HelpCircle } from 'lucide-react';
import {
    CollapsibleAdvanced,
    FriendlyFieldHelp,
    HumanCodeDisplay,
    explainCsosn,
    explainCstIbsCbs,
    explainClassTrib
} from '../../components/fiscal/FiscalHelper';
import CalculadoraFiscal from '../../components/fiscal/CalculadoraFiscal';
import FiscalSaudeCard from '../../components/fiscal/FiscalSaudeCard';

const UFS = [
    'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA',
    'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN',
    'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO', 'EX'
];

const RegrasTributarias = () => {
    const [abaAtiva, setAbaAtiva] = useState('icms');
    const [regras, setRegras] = useState([]);
    const [cstsIbs, setCstsIbs] = useState([]);
    const [loading, setLoading] = useState(false);
    const [salvando, setSalvando] = useState(false);

    const initialForm = {
        id: '',
        nome_regra: '',
        validade_inicio: new Date().toISOString().split('T')[0],
        validade_fim: '',
        uf_origem: '',
        uf_destino: '',
        ncm: '',
        cfop: '',
        cst_csosn: '102',
        cst: '',
        cClassTrib: '',
        mva_st: '',
        aliquota_icms: '',
        aliquota_icms_st: '',
        aliquota: '',
        aliquota_pis: '',
        aliquota_cofins: '',
        aliquota_ibs: '0.10',
        aliquota_cbs: '0.90'
    };

    const [formData, setFormData] = useState(initialForm);

    // Assistente amigável para IBS/CBS
    const [assistenteTipo, setAssistenteTipo] = useState('normal'); // 'normal' | 'reduzido' | 'isento' | 'avancado'

    // Estado do Simulador Tributário Unificado
    const [simForm, setSimForm] = useState({
        uf_origem: 'AM',
        uf_destino: 'AM',
        ncm: '22021000',
        cfop: '5102',
        cst: '000',
        cClassTrib: '000001',
        valor_item: '100.00',
        frete: '0',
        seguro: '0',
        outros: '0',
        desconto: '0'
    });
    const [simResult, setSimResult] = useState(null);
    const [rtcResult, setRtcResult] = useState(null);
    const [simulando, setSimulando] = useState(false);

    const flatSelectStyle = {
        height: '48px',
        border: '1px solid var(--az-border)',
        borderRadius: 'var(--az-radius-lg)',
        backgroundColor: 'var(--bg-sidebar, var(--az-surface-2))'
    };

    const fetchRegras = async () => {
        if (abaAtiva === 'simulador') return;
        setLoading(true);
        try {
            const { data } = await api.get(`/fiscal/regras/${abaAtiva}`);
            setRegras(Array.isArray(data) ? data : []);
        } catch (error) {
            toast.error('Erro ao carregar regras tributárias.');
        } finally {
            setLoading(false);
        }
    };

    const fetchCstIbs = async () => {
        try {
            const { data } = await api.get('/fiscal/tabelas/cst-ibs-com-classificacoes');
            setCstsIbs(Array.isArray(data) ? data : []);
        } catch (error) {
            console.error('Erro ao buscar CSTs IBS:', error);
        }
    };

    useEffect(() => {
        setFormData(initialForm);
        fetchRegras();
        if (abaAtiva === 'ibs-cbs') {
            fetchCstIbs();
        }
    }, [abaAtiva]);

    const handleSave = async (e) => {
        e.preventDefault();
        if (!formData.nome_regra || !formData.validade_inicio) {
            return toast.warning('Preencha o Nome da Regra e a Validade Inicial.');
        }
        setSalvando(true);
        try {
            const payload = { ...formData };
            if (!payload.id) delete payload.id;
            await api.post(`/fiscal/regras/${abaAtiva}`, payload);
            toast.success('Regra tributária salva com sucesso!');
            setFormData(initialForm);
            fetchRegras();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Erro ao salvar regra tributária.');
        } finally {
            setSalvando(false);
        }
    };

    const handleEdit = (r) => {
        setFormData({
            id: r.id,
            nome_regra: r.nome_regra || '',
            validade_inicio: r.validade_inicio ? new Date(r.validade_inicio).toISOString().split('T')[0] : '',
            validade_fim: r.validade_fim ? new Date(r.validade_fim).toISOString().split('T')[0] : '',
            uf_origem: r.uf_origem || '',
            uf_destino: r.uf_destino || '',
            ncm: r.ncm || '',
            cfop: r.cfop || '',
            cst_csosn: r.cst_csosn || '',
            cst: r.cst || '',
            cClassTrib: r.cClassTrib || '',
            mva_st: r.mva_st ?? '',
            aliquota_icms: r.aliquota ?? r.aliquota_icms ?? '',
            aliquota_icms_st: r.aliquota_st ?? r.aliquota_icms_st ?? '',
            aliquota: r.aliquota ?? '',
            aliquota_pis: r.aliquota_pis ?? '',
            aliquota_cofins: r.aliquota_cofins ?? '',
            aliquota_ibs: r.aliquota_ibs ?? '0.10',
            aliquota_cbs: r.aliquota_cbs ?? '0.90'
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Deseja realmente excluir esta regra tributária?')) return;
        try {
            await api.delete(`/fiscal/regras/${abaAtiva}/${id}`);
            toast.success('Regra excluída com sucesso.');
            fetchRegras();
        } catch (error) {
            toast.error('Erro ao excluir regra.');
        }
    };

    // Executa simulação unificada (Motor Local + Motor Oficial RTC)
    const handleSimular = async (e) => {
        if (e && e.preventDefault) e.preventDefault();
        setSimulando(true);
        setSimResult(null);
        setRtcResult(null);

        // 1. Motor Local (ICMS, PIS, COFINS, IPI)
        try {
            const { data } = await api.post('/fiscal/regras/calcular-item', {
                uf_origem: simForm.uf_origem,
                uf_destino: simForm.uf_destino,
                ncm: simForm.ncm,
                cfop: simForm.cfop,
                valor_item: Number(simForm.valor_item || 0),
                frete: Number(simForm.frete || 0),
                seguro: Number(simForm.seguro || 0),
                outros: Number(simForm.outros || 0),
                desconto: Number(simForm.desconto || 0)
            });
            setSimResult(data);
        } catch (error) {
            console.error('Erro no cálculo local:', error);
            toast.warning('Aviso: motor de regras locais não retornou resultado completo.');
        }

        // 2. Motor Oficial RTC Receita Federal (IBS, CBS, IS)
        try {
            const { data: rtcData } = await api.post('/tabelas-fiscais/rtc/simular', {
                ncm: simForm.ncm,
                cst: simForm.cst || '000',
                cClassTrib: simForm.cClassTrib || '000001',
                valor: Number(simForm.valor_item || 0),
                uf: simForm.uf_destino || 'AM'
            });
            if (rtcData && rtcData.ok) {
                setRtcResult(rtcData);
            }
        } catch (rtcErr) {
            console.warn('Simulação RTC indisponível ou erro:', rtcErr);
        } finally {
            setSimulando(false);
            toast.success('Simulação concluída!');
        }
    };

    // Classificações e CST ativo para IBS/CBS
    const activeCstObj = cstsIbs.find(c => c.codigo === formData.cst);
    const activeClassificacoes = activeCstObj?.classificacoes || [];
    const classTribDetails = activeClassificacoes.find(c => c.codigo === formData.cClassTrib);

    // Ajuste do assistente amigável de IBS/CBS
    const handleEscolherTipoIbs = (tipo) => {
        setAssistenteTipo(tipo);
        if (tipo === 'normal') {
            setFormData(prev => ({
                ...prev,
                cst: '000',
                cClassTrib: '000001',
                aliquota_ibs: '0.10',
                aliquota_cbs: '0.90'
            }));
        } else if (tipo === 'reduzido') {
            setFormData(prev => ({
                ...prev,
                cst: '200',
                cClassTrib: '200003',
                aliquota_ibs: '0.00',
                aliquota_cbs: '0.00'
            }));
        } else if (tipo === 'isento') {
            setFormData(prev => ({
                ...prev,
                cst: '410',
                cClassTrib: '410001',
                aliquota_ibs: '0.00',
                aliquota_cbs: '0.00'
            }));
        }
    };

    const tabs = [
        { id: 'icms', label: 'ICMS (Estadual)' },
        { id: 'pis-cofins', label: 'PIS e COFINS (Federal)' },
        { id: 'ipi', label: 'IPI (Produtos Industriais)' },
        { id: 'ibs-cbs', label: 'Reforma Tributária (IBS / CBS)' },
        { id: 'simulador', label: 'Simulador de Impostos' }
    ];

    return (
        <div className="container-fluid mt-4 pb-5">
            {/* Modo simples: "Posso vender?" + configuração recomendada */}
            <FiscalSaudeCard
                onAbrirAba={(aba) => setAbaAtiva(aba)}
                onConfigurado={fetchRegras}
            />

            {/* Regras detalhadas (para o contador) */}
            <div id="regras-detalhadas" className="mb-2">
                <h6 className="fw-bold mb-1">Regras detalhadas</h6>
                <p className="small text-muted mb-3">
                    Para casos especiais (outro estado, substituição tributária, produto com imposto diferente). Se você não sabe o que mudar aqui, deixe como está e fale com seu contador.
                </p>
            </div>
            <div className="d-flex justify-content-between align-items-center mb-3">
                <div className="d-flex flex-wrap gap-2">
                    {tabs.map(t => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setAbaAtiva(t.id)}
                            className={`btn rounded-pill px-4 py-2 fw-semibold small transition-all ${
                                abaAtiva === t.id
                                    ? 'btn-primary shadow-sm'
                                    : 'btn-light text-secondary border'
                            }`}
                        >
                            {t.id === 'simulador' && <Calculator size={15} className="me-1.5" />}
                            {t.label}
                        </button>
                    ))}
                </div>
                {abaAtiva !== 'simulador' && (
                    <LightButton onClick={fetchRegras}>
                        <RefreshCw size={15} className="me-2" /> Atualizar Lista
                    </LightButton>
                )}
            </div>

            {/* CONTEÚDO DA ABA SIMULADOR */}
            {abaAtiva === 'simulador' ? (
                <div>
                    {/* Componente Hero Calculadora Fiscal RTC Oficial */}
                    <div className="mb-4">
                        <CalculadoraFiscal
                            defaultNcm="22021000"
                            defaultValor={100}
                            onCalculated={(res) => {
                                if (res && res.ncm) {
                                    setSimForm(prev => ({ ...prev, ncm: res.ncm, valor_item: String(res.valor || 100) }));
                                }
                            }}
                        />
                    </div>

                    {/* Comparativo Detalhado: Impostos Atuais vs Reforma Tributária */}
                    <Row className="g-4">
                        <Col lg={5}>
                            <div className="bg-white rounded-4 border p-4 shadow-sm">
                                <h5 className="fw-bold mb-3 d-flex align-items-center">
                                    <Calculator size={20} className="me-2 text-primary" />
                                    Simular Cálculo Completo
                                </h5>
                                <p className="small text-muted mb-3">
                                    Informe os dados da operação para calcular lado a lado os tributos atuais (ICMS/PIS/COFINS) e os novos tributos (IBS/CBS/IS).
                                </p>
                                <Form onSubmit={handleSimular}>
                                    <Row className="g-3">
                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">
                                                UF Origem <FriendlyFieldHelp text="Estado de onde sai o produto (geralmente onde fica sua loja)." />
                                            </Form.Label>
                                            <Form.Select
                                                style={flatSelectStyle}
                                                value={simForm.uf_origem}
                                                onChange={e => setSimForm({ ...simForm, uf_origem: e.target.value })}
                                            >
                                                {UFS.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                                            </Form.Select>
                                        </Col>
                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">
                                                UF Destino <FriendlyFieldHelp text="Estado do comprador. Para vendas no balcão, é o mesmo da loja." />
                                            </Form.Label>
                                            <Form.Select
                                                style={flatSelectStyle}
                                                value={simForm.uf_destino}
                                                onChange={e => setSimForm({ ...simForm, uf_destino: e.target.value })}
                                            >
                                                {UFS.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                                            </Form.Select>
                                        </Col>
                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">
                                                NCM do Produto <FriendlyFieldHelp text="Código de 8 dígitos na nota de compra que identifica o produto." />
                                            </Form.Label>
                                            <CustomInput
                                                value={simForm.ncm}
                                                onChange={e => setSimForm({ ...simForm, ncm: e.target.value })}
                                                placeholder="Ex: 22021000"
                                            />
                                        </Col>
                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">
                                                CFOP da Operação <FriendlyFieldHelp text="5102 = Venda comum dentro do estado." />
                                            </Form.Label>
                                            <CustomInput
                                                value={simForm.cfop}
                                                onChange={e => setSimForm({ ...simForm, cfop: e.target.value })}
                                                placeholder="Ex: 5102"
                                            />
                                        </Col>
                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">Valor do Produto (R$)</Form.Label>
                                            <CustomInput
                                                type="number"
                                                step="0.01"
                                                value={simForm.valor_item}
                                                onChange={e => setSimForm({ ...simForm, valor_item: e.target.value })}
                                            />
                                        </Col>
                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">Desconto (R$)</Form.Label>
                                            <CustomInput
                                                type="number"
                                                step="0.01"
                                                value={simForm.desconto}
                                                onChange={e => setSimForm({ ...simForm, desconto: e.target.value })}
                                            />
                                        </Col>
                                        <Col md={12} className="pt-2">
                                            <CtaButton type="submit" className="w-100" disabled={simulando}>
                                                {simulando ? <Spinner size="sm" /> : 'Calcular Todos os Tributos'}
                                            </CtaButton>
                                        </Col>
                                    </Row>
                                </Form>
                            </div>
                        </Col>

                        <Col lg={7}>
                            <div className="bg-white rounded-4 border p-4 shadow-sm h-100">
                                <h5 className="fw-bold mb-3 d-flex align-items-center">
                                    <ShieldCheck size={20} className="me-2 text-success" />
                                    Resultado Comparativo de Impostos
                                </h5>

                                {!simResult && !rtcResult ? (
                                    <div className="text-center py-5 text-muted">
                                        <Calculator size={40} className="opacity-25 mb-3" />
                                        <p className="mb-0">Clique em <strong>Calcular Todos os Tributos</strong> para simular o resultado das regras.</p>
                                    </div>
                                ) : (
                                    <Row className="g-3">
                                        {/* Card Impostos Atuais */}
                                        <Col md={6}>
                                            <Card className="border rounded-4 p-3 h-100 bg-light bg-opacity-50">
                                                <div className="d-flex justify-content-between align-items-center mb-2">
                                                    <h6 className="fw-bold text-primary mb-0">Impostos Atuais</h6>
                                                    <Badge bg="primary" className="bg-opacity-10 text-primary">Regime Vigente</Badge>
                                                </div>
                                                <div className="small space-y-2">
                                                    <div className="p-2 rounded-3 bg-white border mb-2">
                                                        <strong className="d-block text-secondary">ICMS (Estadual)</strong>
                                                        <div>Regra: {simResult?.tributacao?.icms?.regra_aplicada || 'Geral Simples'}</div>
                                                        <div>CST/CSOSN: <Badge bg="secondary">{simResult?.tributacao?.icms?.cst_csosn || '102'}</Badge></div>
                                                        <div>Alíquota: {Number(simResult?.tributacao?.icms?.aliquota || 0).toFixed(2)}%</div>
                                                        <div className="fw-bold text-dark">Valor: R$ {Number(simResult?.tributacao?.icms?.valor || 0).toFixed(2)}</div>
                                                    </div>

                                                    <div className="p-2 rounded-3 bg-white border mb-2">
                                                        <strong className="d-block text-secondary">PIS / COFINS (Federal)</strong>
                                                        <div>PIS: R$ {Number(simResult?.tributacao?.pis?.valor || 0).toFixed(2)} ({simResult?.tributacao?.pis?.aliquota || 0}%)</div>
                                                        <div>COFINS: R$ {Number(simResult?.tributacao?.cofins?.valor || 0).toFixed(2)} ({simResult?.tributacao?.cofins?.aliquota || 0}%)</div>
                                                    </div>

                                                    <div className="p-2 rounded-3 bg-white border">
                                                        <strong className="d-block text-secondary">IPI</strong>
                                                        <div>Valor: R$ {Number(simResult?.tributacao?.ipi?.valor || 0).toFixed(2)}</div>
                                                    </div>
                                                </div>
                                            </Card>
                                        </Col>

                                        {/* Card Reforma Tributária Oficial */}
                                        <Col md={6}>
                                            <Card className="border rounded-4 p-3 h-100 bg-success bg-opacity-10 border-success border-opacity-25">
                                                <div className="d-flex justify-content-between align-items-center mb-2">
                                                    <h6 className="fw-bold text-success mb-0">Reforma Tributária</h6>
                                                    <Badge bg="success">Motor Oficial RFB</Badge>
                                                </div>
                                                <div className="small">
                                                    <div className="p-2 rounded-3 bg-white border mb-2">
                                                        <strong className="d-block text-success">IBS (Estadual/Municipal)</strong>
                                                        <div>Alíquota 2026: {rtcResult?.aliquotas?.ibs ?? 0.10}%</div>
                                                        <div className="fw-bold text-dark">
                                                            Valor: R$ {Number(rtcResult?.ibs ?? 0.10).toFixed(2)}
                                                        </div>
                                                    </div>

                                                    <div className="p-2 rounded-3 bg-white border mb-2">
                                                        <strong className="d-block text-info">CBS (Federal)</strong>
                                                        <div>Alíquota 2026: {rtcResult?.aliquotas?.cbs ?? 0.90}%</div>
                                                        <div className="fw-bold text-dark">
                                                            Valor: R$ {Number(rtcResult?.cbs ?? 0.90).toFixed(2)}
                                                        </div>
                                                    </div>

                                                    <div className="p-2 rounded-3 bg-white border mb-2">
                                                        <strong className="d-block text-warning text-dark">IS (Imposto Seletivo)</strong>
                                                        <div className="fw-bold text-dark">
                                                            Valor: R$ {Number(rtcResult?.is ?? 0.00).toFixed(2)}
                                                        </div>
                                                    </div>

                                                    <div className="p-2 rounded-3 bg-success text-white text-center fw-bold">
                                                        Total Reforma (2026): R$ {Number(rtcResult?.total ?? 1.00).toFixed(2)} (1,00%)
                                                    </div>
                                                </div>
                                            </Card>
                                        </Col>
                                    </Row>
                                )}
                            </div>
                        </Col>
                    </Row>
                </div>
            ) : (
                <>
                    {/* ABA IBS/CBS: ASSISTENTE AMIGÁVEL PARA O DONO DA LOJA */}
                    {abaAtiva === 'ibs-cbs' && (
                        <div className="bg-white rounded-4 border p-4 shadow-sm mb-4">
                            <div className="d-flex align-items-center gap-2 mb-3">
                                <Sparkles size={20} className="text-primary" />
                                <h6 className="fw-bold mb-0">Passo 1: Qual o tipo de tributação deste produto na Reforma Tributária?</h6>
                            </div>
                            <Row className="g-3 mb-4">
                                <Col md={3}>
                                    <div
                                        onClick={() => handleEscolherTipoIbs('normal')}
                                        className={`p-3 rounded-4 border text-center cursor-pointer transition-all ${
                                            assistenteTipo === 'normal'
                                                ? 'border-primary bg-primary bg-opacity-10 shadow-sm'
                                                : 'hover-shadow bg-light'
                                        }`}
                                        style={{ cursor: 'pointer' }}
                                    >
                                        <div className="fw-bold text-primary mb-1">🟢 Imposto Normal</div>
                                        <small className="text-muted d-block">Maioria dos produtos gerais do comércio</small>
                                        <span className="badge bg-secondary mt-2">CST 000 • cClass 000001</span>
                                    </div>
                                </Col>
                                <Col md={3}>
                                    <div
                                        onClick={() => handleEscolherTipoIbs('reduzido')}
                                        className={`p-3 rounded-4 border text-center cursor-pointer transition-all ${
                                            assistenteTipo === 'reduzido'
                                                ? 'border-warning bg-warning bg-opacity-10 shadow-sm'
                                                : 'hover-shadow bg-light'
                                        }`}
                                        style={{ cursor: 'pointer' }}
                                    >
                                        <div className="fw-bold text-dark mb-1">🟡 Alimentos e Básicos</div>
                                        <small className="text-muted d-block">Cesta básica, saúde, medicamentos com redução</small>
                                        <span className="badge bg-secondary mt-2">CST 200 • cClass 200003</span>
                                    </div>
                                </Col>
                                <Col md={3}>
                                    <div
                                        onClick={() => handleEscolherTipoIbs('isento')}
                                        className={`p-3 rounded-4 border text-center cursor-pointer transition-all ${
                                            assistenteTipo === 'isento'
                                                ? 'border-success bg-success bg-opacity-10 shadow-sm'
                                                : 'hover-shadow bg-light'
                                        }`}
                                        style={{ cursor: 'pointer' }}
                                    >
                                        <div className="fw-bold text-success mb-1">🔵 Isento / Imune</div>
                                        <small className="text-muted d-block">Livros, jornais ou operações sem tributação</small>
                                        <span className="badge bg-secondary mt-2">CST 410 • cClass 410001</span>
                                    </div>
                                </Col>
                                <Col md={3}>
                                    <div
                                        onClick={() => handleEscolherTipoIbs('avancado')}
                                        className={`p-3 rounded-4 border text-center cursor-pointer transition-all ${
                                            assistenteTipo === 'avancado'
                                                ? 'border-dark bg-dark bg-opacity-10 shadow-sm'
                                                : 'hover-shadow bg-light'
                                        }`}
                                        style={{ cursor: 'pointer' }}
                                    >
                                        <div className="fw-bold text-dark mb-1">🟣 Outro Caso (Contador)</div>
                                        <small className="text-muted d-block">Escolha manual de CST e classificação da Receita</small>
                                        <span className="badge bg-secondary mt-2">Personalizado</span>
                                    </div>
                                </Col>
                            </Row>
                        </div>
                    )}

                    {/* Formulário Principal de Regras */}
                    <div className="bg-white rounded-4 border p-4 shadow-sm mb-4">
                        <h5 className="fw-bold mb-3">
                            {formData.id ? `Editando Regra (${abaAtiva.toUpperCase()})` : `Nova Regra de ${abaAtiva.toUpperCase()}`}
                        </h5>
                        <Form onSubmit={handleSave}>
                            <Row className="g-3">
                                <Col md={6}>
                                    <Form.Label className="small fw-semibold mb-1">
                                        Nome da Regra <FriendlyFieldHelp text="Dê um nome fácil de lembrar. Ex: Produtos da Mercearia, Eletrônicos..." />
                                    </Form.Label>
                                    <CustomInput
                                        value={formData.nome_regra}
                                        onChange={e => setFormData({ ...formData, nome_regra: e.target.value })}
                                        placeholder="Ex: Venda Normal no Balcão"
                                    />
                                </Col>

                                {abaAtiva === 'icms' && (
                                    <>
                                        <Col md={3}>
                                            <Form.Label className="small fw-semibold mb-1">
                                                Situação Tributária (CST / CSOSN)
                                                <FriendlyFieldHelp text="Para Simples Nacional, 102 é o mais comum (sem crédito). Para Regime Normal, 00 ou 20." />
                                            </Form.Label>
                                            <CustomInput
                                                value={formData.cst_csosn}
                                                onChange={e => setFormData({ ...formData, cst_csosn: e.target.value })}
                                                placeholder="102"
                                            />
                                        </Col>
                                        <Col md={3}>
                                            <Form.Label className="small fw-semibold mb-1">Alíquota ICMS (%)</Form.Label>
                                            <CustomInput
                                                type="number"
                                                step="0.01"
                                                value={formData.aliquota_icms}
                                                onChange={e => setFormData({ ...formData, aliquota_icms: e.target.value })}
                                                placeholder="0.00"
                                            />
                                        </Col>
                                    </>
                                )}

                                {abaAtiva === 'pis-cofins' && (
                                    <>
                                        <Col md={4}>
                                            <Form.Label className="small fw-semibold mb-1">CST PIS/COFINS</Form.Label>
                                            <CustomInput
                                                value={formData.cst}
                                                onChange={e => setFormData({ ...formData, cst: e.target.value })}
                                                placeholder="Ex: 49 (Outras Operações) ou 01"
                                            />
                                        </Col>
                                        <Col md={4}>
                                            <Form.Label className="small fw-semibold mb-1">Alíquota PIS (%)</Form.Label>
                                            <CustomInput
                                                type="number"
                                                step="0.01"
                                                value={formData.aliquota_pis}
                                                onChange={e => setFormData({ ...formData, aliquota_pis: e.target.value })}
                                                placeholder="0.00"
                                            />
                                        </Col>
                                        <Col md={4}>
                                            <Form.Label className="small fw-semibold mb-1">Alíquota COFINS (%)</Form.Label>
                                            <CustomInput
                                                type="number"
                                                step="0.01"
                                                value={formData.aliquota_cofins}
                                                onChange={e => setFormData({ ...formData, aliquota_cofins: e.target.value })}
                                                placeholder="0.00"
                                            />
                                        </Col>
                                    </>
                                )}

                                {abaAtiva === 'ipi' && (
                                    <>
                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">CST IPI</Form.Label>
                                            <CustomInput
                                                value={formData.cst}
                                                onChange={e => setFormData({ ...formData, cst: e.target.value })}
                                                placeholder="Ex: 53 (Não tributado)"
                                            />
                                        </Col>
                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">Alíquota IPI (%)</Form.Label>
                                            <CustomInput
                                                type="number"
                                                step="0.01"
                                                value={formData.aliquota}
                                                onChange={e => setFormData({ ...formData, aliquota: e.target.value })}
                                                placeholder="0.00"
                                            />
                                        </Col>
                                    </>
                                )}

                                {abaAtiva === 'ibs-cbs' && (
                                    <>
                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">
                                                CST IBS/CBS
                                                <FriendlyFieldHelp text="Código de Situação Tributária oficial do novo modelo de tributação do consumo." />
                                            </Form.Label>
                                            <Form.Select
                                                style={flatSelectStyle}
                                                value={formData.cst}
                                                onChange={e => setFormData({ ...formData, cst: e.target.value, cClassTrib: '' })}
                                            >
                                                <option value="">Selecione o CST...</option>
                                                {cstsIbs.map(c => (
                                                    <option key={c.id} value={c.codigo}>
                                                        {c.codigo} - {c.descricao}
                                                    </option>
                                                ))}
                                            </Form.Select>
                                        </Col>

                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">
                                                Classificação Tributária (cClassTrib)
                                                <FriendlyFieldHelp text="Subdivisão que detalha alíquota e eventuais reduções concedidas pela Receita Federal." />
                                            </Form.Label>
                                            <Form.Select
                                                style={flatSelectStyle}
                                                value={formData.cClassTrib}
                                                disabled={!formData.cst}
                                                onChange={e => setFormData({ ...formData, cClassTrib: e.target.value })}
                                            >
                                                <option value="">{formData.cst ? 'Selecione a classificação...' : 'Selecione o CST primeiro'}</option>
                                                {activeClassificacoes.map(c => (
                                                    <option key={c.id} value={c.codigo}>
                                                        {c.codigo} - {c.descricao_reduzida}
                                                    </option>
                                                ))}
                                            </Form.Select>
                                        </Col>

                                        {classTribDetails && (
                                            <Col md={12}>
                                                <div className="p-3 rounded-4 border bg-light small d-flex flex-wrap gap-3">
                                                    <div><strong>Classificação:</strong> {classTribDetails.codigo}</div>
                                                    <div><strong>Redução IBS:</strong> {classTribDetails.reducao_percentual_ibs || 0}%</div>
                                                    <div><strong>Redução CBS:</strong> {classTribDetails.reducao_percentual_cbs || 0}%</div>
                                                    <div><strong>Tributação Regular:</strong> {classTribDetails.tributacao_regular ? 'Sim' : 'Não'}</div>
                                                </div>
                                            </Col>
                                        )}

                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">Alíquota IBS (%) [Transição 2026: 0,10%]</Form.Label>
                                            <CustomInput
                                                type="number"
                                                step="0.01"
                                                value={formData.aliquota_ibs}
                                                onChange={e => setFormData({ ...formData, aliquota_ibs: e.target.value })}
                                                placeholder="0.10"
                                            />
                                        </Col>
                                        <Col md={6}>
                                            <Form.Label className="small fw-semibold mb-1">Alíquota CBS (%) [Transição 2026: 0,90%]</Form.Label>
                                            <CustomInput
                                                type="number"
                                                step="0.01"
                                                value={formData.aliquota_cbs}
                                                onChange={e => setFormData({ ...formData, aliquota_cbs: e.target.value })}
                                                placeholder="0.90"
                                            />
                                        </Col>
                                    </>
                                )}
                            </Row>

                            {/* Seção Dobrável para Configurações Avançadas do Contador */}
                            <CollapsibleAdvanced title="Configurações avançadas e filtros (para contador)">
                                <Row className="g-3">
                                    <Col md={3}>
                                        <Form.Label className="small fw-semibold mb-1">Validade Início</Form.Label>
                                        <CustomInput
                                            type="date"
                                            value={formData.validade_inicio}
                                            onChange={e => setFormData({ ...formData, validade_inicio: e.target.value })}
                                        />
                                    </Col>
                                    <Col md={3}>
                                        <Form.Label className="small fw-semibold mb-1">Validade Fim (Opcional)</Form.Label>
                                        <CustomInput
                                            type="date"
                                            value={formData.validade_fim}
                                            onChange={e => setFormData({ ...formData, validade_fim: e.target.value })}
                                        />
                                    </Col>
                                    <Col md={3}>
                                        <Form.Label className="small fw-semibold mb-1">NCM Específico (Vazio = Todos)</Form.Label>
                                        <CustomInput
                                            value={formData.ncm}
                                            onChange={e => setFormData({ ...formData, ncm: e.target.value })}
                                            placeholder="Ex: 21069090"
                                        />
                                    </Col>
                                    <Col md={3}>
                                        <Form.Label className="small fw-semibold mb-1">CFOP Específico (Vazio = Todos)</Form.Label>
                                        <CustomInput
                                            value={formData.cfop}
                                            onChange={e => setFormData({ ...formData, cfop: e.target.value })}
                                            placeholder="Ex: 5102"
                                        />
                                    </Col>

                                    {abaAtiva === 'icms' && (
                                        <>
                                            <Col md={3}>
                                                <Form.Label className="small fw-semibold mb-1">UF Origem</Form.Label>
                                                <Form.Select
                                                    style={flatSelectStyle}
                                                    value={formData.uf_origem}
                                                    onChange={e => setFormData({ ...formData, uf_origem: e.target.value })}
                                                >
                                                    <option value="">Todas (*)</option>
                                                    {UFS.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                                                </Form.Select>
                                            </Col>
                                            <Col md={3}>
                                                <Form.Label className="small fw-semibold mb-1">UF Destino</Form.Label>
                                                <Form.Select
                                                    style={flatSelectStyle}
                                                    value={formData.uf_destino}
                                                    onChange={e => setFormData({ ...formData, uf_destino: e.target.value })}
                                                >
                                                    <option value="">Todas (*)</option>
                                                    {UFS.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                                                </Form.Select>
                                            </Col>
                                            <Col md={3}>
                                                <Form.Label className="small fw-semibold mb-1">MVA ST (%)</Form.Label>
                                                <CustomInput
                                                    type="number"
                                                    step="0.01"
                                                    value={formData.mva_st}
                                                    onChange={e => setFormData({ ...formData, mva_st: e.target.value })}
                                                    placeholder="0.00"
                                                />
                                            </Col>
                                            <Col md={3}>
                                                <Form.Label className="small fw-semibold mb-1">Alíquota ICMS ST (%)</Form.Label>
                                                <CustomInput
                                                    type="number"
                                                    step="0.01"
                                                    value={formData.aliquota_icms_st}
                                                    onChange={e => setFormData({ ...formData, aliquota_icms_st: e.target.value })}
                                                    placeholder="0.00"
                                                />
                                            </Col>
                                        </>
                                    )}
                                </Row>
                            </CollapsibleAdvanced>

                            <div className="d-flex gap-2 pt-3">
                                <CtaButton type="submit" disabled={salvando}>
                                    <Plus size={18} className="me-1" />
                                    {salvando ? 'Salvando...' : formData.id ? 'Atualizar Regra' : 'Salvar Regra'}
                                </CtaButton>
                                {formData.id && (
                                    <LightButton type="button" onClick={() => setFormData(initialForm)}>
                                        Cancelar Edição
                                    </LightButton>
                                )}
                            </div>
                        </Form>
                    </div>

                    {/* Tabela de Regras Cadastradas */}
                    {loading ? (
                        <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
                    ) : (
                        <div className="bg-white rounded-4 border p-0 overflow-hidden shadow-sm">
                            <table className="table table-hover mb-0 align-middle">
                                <thead className="bg-light">
                                    <tr>
                                        <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">NOME DA REGRA</th>
                                        <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">VIGÊNCIA</th>
                                        <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">TRIBUTAÇÃO APLICADA</th>
                                        <th className="py-3 px-4 text-end text-muted small fw-semibold border-bottom-0">AÇÕES</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {regras.map(r => (
                                        <tr key={r.id}>
                                            <td className="py-3 px-4 fw-bold">{r.nome_regra}</td>
                                            <td className="py-3 px-4 small text-muted">
                                                {r.validade_inicio ? new Date(r.validade_inicio).toLocaleDateString('pt-BR') : '-'} até{' '}
                                                {r.validade_fim ? new Date(r.validade_fim).toLocaleDateString('pt-BR') : 'Vigente'}
                                            </td>
                                            <td className="py-3 px-4 small">
                                                {abaAtiva === 'icms' && (
                                                    <div className="d-flex flex-column gap-1">
                                                        <div>
                                                            <HumanCodeDisplay code={r.cst_csosn} type="csosn" badgeBg="secondary" />
                                                        </div>
                                                        <span className="text-muted">
                                                            Alíquota: <strong>{Number(r.aliquota ?? r.aliquota_icms ?? 0)}%</strong>
                                                            {r.uf_origem || r.uf_destino ? ` | ${r.uf_origem || '*'} → ${r.uf_destino || '*'}` : ''}
                                                            {r.ncm ? ` | NCM: ${r.ncm}` : ''}
                                                        </span>
                                                    </div>
                                                )}
                                                {abaAtiva === 'pis-cofins' && (
                                                    <div className="d-flex flex-column gap-1">
                                                        <Badge bg="info" text="dark" className="w-fit">CST: {r.cst}</Badge>
                                                        <span className="text-muted">
                                                            PIS: <strong>{Number(r.aliquota_pis || 0)}%</strong> | COFINS: <strong>{Number(r.aliquota_cofins || 0)}%</strong>
                                                        </span>
                                                    </div>
                                                )}
                                                {abaAtiva === 'ipi' && (
                                                    <div className="d-flex flex-column gap-1">
                                                        <Badge bg="warning" text="dark" className="w-fit">CST: {r.cst}</Badge>
                                                        <span className="text-muted">Alíquota: <strong>{Number(r.aliquota || 0)}%</strong></span>
                                                    </div>
                                                )}
                                                {abaAtiva === 'ibs-cbs' && (
                                                    <div className="d-flex flex-column gap-1">
                                                        <div className="d-flex gap-2">
                                                            <HumanCodeDisplay code={r.cst || '000'} type="cstIbsCbs" badgeBg="success" />
                                                            {r.cClassTrib && (
                                                                <HumanCodeDisplay code={r.cClassTrib} type="classTrib" badgeBg="dark" />
                                                            )}
                                                        </div>
                                                        <span className="text-muted">
                                                            IBS: <strong>{Number(r.aliquota_ibs ?? 0.10)}%</strong> | CBS: <strong>{Number(r.aliquota_cbs ?? 0.90)}%</strong>
                                                        </span>
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-3 px-4 text-end">
                                                <LightButton className="btn-sm me-2 px-2" onClick={() => handleEdit(r)}>
                                                    <Edit size={16} />
                                                </LightButton>
                                                <RedButton className="btn-sm px-2 bg-transparent text-danger border-0" onClick={() => handleDelete(r.id)}>
                                                    <Trash2 size={16} />
                                                </RedButton>
                                            </td>
                                        </tr>
                                    ))}
                                    {regras.length === 0 && (
                                        <tr>
                                            <td colSpan="4" className="text-center py-5 text-muted">
                                                Nenhuma regra tributária cadastrada nesta categoria.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default RegrasTributarias;
