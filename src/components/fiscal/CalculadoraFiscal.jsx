import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Form, Button, Spinner, Alert, Badge, Modal } from 'react-bootstrap';
import api from '../../services/api';
import { FriendlyFieldHelp } from './FiscalHelper';

const PRESET_TRIBUTOS = [
    {
        id: 'padrao',
        label: 'Imposto Normal (Padrão)',
        sub: 'Maioria dos produtos comerciais',
        cst: '000',
        cClassTrib: '000001',
        badge: 'Regra Geral'
    },
    {
        id: 'alimentos',
        label: 'Alimentos / Cesta Básica (Reduzido)',
        sub: 'Alimentos para consumo humano (Anexo I)',
        cst: '200',
        cClassTrib: '200003',
        badge: 'Alíquota Zero / Reduzida'
    },
    {
        id: 'saude',
        label: 'Saúde e Medicamentos (Reduzido)',
        sub: 'Dispositivos médicos e remédios essenciais',
        cst: '200',
        cClassTrib: '200004',
        badge: 'Reduzido'
    },
    {
        id: 'restaurante',
        label: 'Bares e Restaurantes',
        sub: 'Fornecimento de refeições e alimentação',
        cst: '200',
        cClassTrib: '200047',
        badge: 'Regime Especial'
    },
    {
        id: 'isento',
        label: 'Isento / Não Tributado',
        sub: 'Bonificações, amostras ou sem incidência',
        cst: '410',
        cClassTrib: '410001',
        badge: 'Isento'
    }
];

const CalculadoraFiscal = ({ onResultadoCalculo, initialNcm = '22021000', initialValor = 100 }) => {
    // Entradas
    const [ncm, setNcm] = useState(initialNcm);
    const [valor, setValor] = useState(initialValor);
    const [presetSelecionado, setPresetSelecionado] = useState('padrao');
    const [cstCustom, setCstCustom] = useState('000');
    const [cClassCustom, setCClassCustom] = useState('000001');
    const [isCustom, setIsCustom] = useState(false);

    // Seleção rápida por produto cadastrado
    const [produtos, setProdutos] = useState([]);
    const [produtoSelecionadoId, setProdutoSelecionadoId] = useState('');
    const [loadingProdutos, setLoadingProdutos] = useState(false);

    // Estados de cálculo e retorno
    const [calculando, setCalculando] = useState(false);
    const [resultado, setResultado] = useState(null);
    const [erroCalculadora, setErroCalculadora] = useState(null);

    // Versão da Calculadora RTC
    const [versaoRtc, setVersaoRtc] = useState(null);
    const [showMemoriaModal, setShowMemoriaModal] = useState(false);

    // Carrega versão da RTC e produtos ao montar
    useEffect(() => {
        let isCancelled = false;

        const carregarVersao = async () => {
            try {
                const res = await api.get('/tabelas-fiscais/rtc/versao');
                if (!isCancelled && res.data?.ok) {
                    setVersaoRtc(res.data.data || res.data);
                }
            } catch {
                // Silencioso
            }
        };

        const carregarProdutos = async () => {
            try {
                setLoadingProdutos(true);
                const res = await api.get('/produtos');
                if (!isCancelled) {
                    const list = Array.isArray(res.data) ? res.data : (res.data?.produtos || []);
                    setProdutos(list);
                }
            } catch {
                // Silencioso
            } finally {
                if (!isCancelled) setLoadingProdutos(false);
            }
        };

        carregarVersao();
        carregarProdutos();

        return () => { isCancelled = true; };
    }, []);

    // Quando o usuário escolhe um produto cadastrado na lista
    const handleSelectProduto = (e) => {
        const prodId = e.target.value;
        setProdutoSelecionadoId(prodId);
        if (!prodId) return;

        const prod = produtos.find(p => String(p.id_produto || p.id) === String(prodId));
        if (prod) {
            if (prod.ncm) setNcm(prod.ncm);
            if (prod.preco || prod.preco_venda) {
                setValor(Number(prod.preco || prod.preco_venda) || 100);
            }
            if (prod.cClassTrib) {
                setCClassCustom(prod.cClassTrib);
                setCstCustom(prod.cst_ibs_cbs || '000');
                setIsCustom(true);
            }
        }
    };

    // Ação de simular cálculo
    const handleCalcular = async () => {
        setCalculando(true);
        setErroCalculadora(null);

        const cstFinal = isCustom ? cstCustom : (PRESET_TRIBUTOS.find(p => p.id === presetSelecionado)?.cst || '000');
        const cClassFinal = isCustom ? cClassCustom : (PRESET_TRIBUTOS.find(p => p.id === presetSelecionado)?.cClassTrib || '000001');

        try {
            const res = await api.post('/tabelas-fiscais/rtc/simular', {
                ncm: String(ncm || '22021000').replace(/\D/g, ''),
                cst: cstFinal,
                cClassTrib: cClassFinal,
                valor: Number(valor) || 100
            });

            if (res.data?.ok) {
                setResultado(res.data);
                if (onResultadoCalculo) onResultadoCalculo(res.data);
            } else {
                setErroCalculadora(res.data?.erro || 'Calculadora oficial indisponível no momento.');
            }
        } catch (err) {
            setErroCalculadora(err.response?.data?.message || err.message || 'Falha ao conectar com o serviço de cálculo.');
        } finally {
            setCalculando(false);
        }
    };

    // Auto-calcula ao abrir pela primeira vez se ainda não tem resultado
    useEffect(() => {
        handleCalcular();
    }, []);

    const formatCurrency = (val) => {
        return Number(val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    };

    return (
        <Card className="border-0 shadow-sm rounded-4 overflow-hidden mb-4">
            <Card.Header className="bg-white border-bottom p-3 p-md-4 d-flex flex-wrap justify-content-between align-items-center gap-2">
                <div className="d-flex align-items-center gap-2">
                    <div className="rounded-3 p-2 bg-primary bg-opacity-10 text-primary d-flex align-items-center justify-content-center" style={{ width: '38px', height: '38px' }}>
                        <i className="bi bi-calculator-fill fs-5"></i>
                    </div>
                    <div>
                        <h6 className="fw-bold mb-0 text-dark">Calculadora Fiscal Oficial (Reforma Tributária)</h6>
                        <small className="text-secondary">Simule o IBS, CBS e Imposto Seletivo pelo motor oficial da Receita Federal</small>
                    </div>
                </div>

                {/* Selo da versão da base oficial no canto */}
                {versaoRtc && (
                    <div className="d-flex align-items-center gap-2 small">
                        <span className="text-muted" style={{ fontSize: '12px' }}>
                            Motor: <strong>v{versaoRtc.versaoAplicacaoLocal || '1.6.1'}</strong> (Base {versaoRtc.versaoDbLocal || 'V0059'})
                        </span>
                        {versaoRtc.dbAtualizada === false && (
                            <Badge bg="warning" text="dark" className="fw-normal" title="Base local de homologação da Receita Federal">
                                Base desatualizada
                            </Badge>
                        )}
                    </div>
                )}
            </Card.Header>

            <Card.Body className="p-3 p-md-4">
                <Row className="g-3 mb-4">
                    {/* Atalho por Produto Cadastrado */}
                    <Col md={12}>
                        <Form.Group>
                            <Form.Label className="small fw-semibold text-dark mb-1">
                                Escolher produto já cadastrado na loja (opcional):
                                <FriendlyFieldHelp text="Selecione um produto da sua loja para puxar automaticamente o valor e o código NCM dele." />
                            </Form.Label>
                            <Form.Select
                                value={produtoSelecionadoId}
                                onChange={handleSelectProduto}
                                className="rounded-3 shadow-none border"
                                style={{ height: '42px', fontSize: '14px' }}
                                disabled={loadingProdutos}
                            >
                                <option value="">-- Ou digite os dados manualmente abaixo --</option>
                                {produtos.map(p => (
                                    <option key={p.id_produto || p.id} value={p.id_produto || p.id}>
                                        {p.nome || p.descricao} — {formatCurrency(p.preco || p.preco_venda || 0)} (NCM: {p.ncm || 'Não def.'})
                                    </option>
                                ))}
                            </Form.Select>
                        </Form.Group>
                    </Col>

                    {/* NCM */}
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label className="small fw-semibold text-dark mb-1">
                                Código NCM (8 dígitos):
                                <FriendlyFieldHelp text="O NCM identifica o tipo de mercadoria. Fica impresso na nota de compra do fornecedor." />
                            </Form.Label>
                            <Form.Control
                                type="text"
                                value={ncm}
                                onChange={(e) => setNcm(e.target.value)}
                                placeholder="Ex: 22021000"
                                maxLength={8}
                                className="rounded-3 shadow-none border"
                                style={{ height: '44px', fontSize: '14px' }}
                            />
                        </Form.Group>
                    </Col>

                    {/* Valor da Venda */}
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label className="small fw-semibold text-dark mb-1">
                                Valor da Venda (R$):
                                <FriendlyFieldHelp text="Valor bruto em reais da venda para calcular os impostos proporcionais." />
                            </Form.Label>
                            <Form.Control
                                type="number"
                                step="0.01"
                                value={valor}
                                onChange={(e) => setValor(e.target.value)}
                                placeholder="100.00"
                                className="rounded-3 shadow-none border"
                                style={{ height: '44px', fontSize: '14px' }}
                            />
                        </Form.Group>
                    </Col>

                    {/* Tipo de Tributação Simples */}
                    <Col md={4}>
                        <Form.Group>
                            <Form.Label className="small fw-semibold text-dark mb-1">
                                Tipo de Imposto:
                                <FriendlyFieldHelp text="A maioria dos produtos normais paga Imposto Cheio. Alimentos básicos e remédios têm alíquotas reduzidas." />
                            </Form.Label>
                            <Form.Select
                                value={isCustom ? 'custom' : presetSelecionado}
                                onChange={(e) => {
                                    if (e.target.value === 'custom') {
                                        setIsCustom(true);
                                    } else {
                                        setIsCustom(false);
                                        setPresetSelecionado(e.target.value);
                                    }
                                }}
                                className="rounded-3 shadow-none border"
                                style={{ height: '44px', fontSize: '14px' }}
                            >
                                {PRESET_TRIBUTOS.map(p => (
                                    <option key={p.id} value={p.id}>
                                        {p.label}
                                    </option>
                                ))}
                                <option value="custom">Outro (avançado / para contador)...</option>
                            </Form.Select>
                        </Form.Group>
                    </Col>

                    {/* Campos Custom se escolher avançado */}
                    {isCustom && (
                        <Col md={12}>
                            <div className="p-3 bg-light rounded-3 border d-flex flex-wrap gap-3 align-items-center">
                                <div style={{ minWidth: '160px' }}>
                                    <Form.Label className="small fw-semibold text-secondary mb-1">CST IBS/CBS:</Form.Label>
                                    <Form.Control
                                        size="sm"
                                        value={cstCustom}
                                        onChange={(e) => setCstCustom(e.target.value)}
                                        placeholder="000"
                                    />
                                </div>
                                <div style={{ minWidth: '200px' }}>
                                    <Form.Label className="small fw-semibold text-secondary mb-1">cClassTrib:</Form.Label>
                                    <Form.Control
                                        size="sm"
                                        value={cClassCustom}
                                        onChange={(e) => setCClassCustom(e.target.value)}
                                        placeholder="000001"
                                    />
                                </div>
                                <div className="small text-muted pt-3">
                                    <i className="bi bi-info-circle me-1"></i> Códigos de enquadramento da LC 214/2025.
                                </div>
                            </div>
                        </Col>
                    )}

                    <Col md={12} className="d-flex justify-content-between align-items-center pt-2">
                        <span className="small text-muted">
                            <i className="bi bi-geo-alt me-1 text-primary"></i>
                            Calculando com alíquotas de <strong>Manaus / AM</strong> (Regime Regular LC 214/2025)
                        </span>

                        <Button
                            variant="primary"
                            onClick={handleCalcular}
                            disabled={calculando}
                            className="px-4 py-2 rounded-3 fw-semibold shadow-sm"
                        >
                            {calculando ? (
                                <>
                                    <Spinner animation="border" size="sm" className="me-2" />
                                    Calculando...
                                </>
                            ) : (
                                <>
                                    <i className="bi bi-arrow-repeat me-2"></i>
                                    Calcular Impostos
                                </>
                            )}
                        </Button>
                    </Col>
                </Row>

                {/* Aviso se a calculadora falhou/estiver offline */}
                {erroCalculadora && (
                    <Alert variant="warning" className="rounded-3 border-0 shadow-sm d-flex align-items-start gap-2 mb-4">
                        <i className="bi bi-exclamation-triangle-fill fs-5 mt-1 text-warning"></i>
                        <div>
                            <strong className="d-block">Calculadora oficial indisponível no momento.</strong>
                            <span className="small">Suas vendas continuam funcionando normalmente. O sistema usará as tabelas locais de contingência.</span>
                        </div>
                    </Alert>
                )}

                {/* CARDS GRANDES DE RESULTADO */}
                {resultado && (
                    <div className="pt-2">
                        <div className="text-secondary small fw-semibold text-uppercase ls-1 mb-2">
                            Resultado do Cálculo Oficial:
                        </div>

                        <div className="p-3 p-md-4 rounded-4" style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                            <Row className="g-3">
                                {/* IBS */}
                                <Col xs={6} md={3}>
                                    <div className="p-3 bg-white rounded-3 border h-100 shadow-sm">
                                        <div className="d-flex align-items-center justify-content-between mb-1">
                                            <span className="small text-muted fw-semibold">IBS (Estadual/Mun.)</span>
                                            <Badge bg="info" className="fw-normal" style={{ fontSize: '11px' }}>
                                                {resultado.aliquotas?.ibs || 0}%
                                            </Badge>
                                        </div>
                                        <h4 className="fw-bold mb-0 text-dark">
                                            {formatCurrency(resultado.ibs)}
                                        </h4>
                                        <small className="text-muted" style={{ fontSize: '11px' }}>Imposto sobre Bens e Serviços</small>
                                    </div>
                                </Col>

                                {/* CBS */}
                                <Col xs={6} md={3}>
                                    <div className="p-3 bg-white rounded-3 border h-100 shadow-sm">
                                        <div className="d-flex align-items-center justify-content-between mb-1">
                                            <span className="small text-muted fw-semibold">CBS (Federal)</span>
                                            <Badge bg="primary" className="fw-normal" style={{ fontSize: '11px' }}>
                                                {resultado.aliquotas?.cbs || 0}%
                                            </Badge>
                                        </div>
                                        <h4 className="fw-bold mb-0 text-dark">
                                            {formatCurrency(resultado.cbs)}
                                        </h4>
                                        <small className="text-muted" style={{ fontSize: '11px' }}>Contribuição sobre Bens e Serviços</small>
                                    </div>
                                </Col>

                                {/* Imposto Seletivo */}
                                <Col xs={6} md={3}>
                                    <div className="p-3 bg-white rounded-3 border h-100 shadow-sm">
                                        <div className="d-flex align-items-center justify-content-between mb-1">
                                            <span className="small text-muted fw-semibold">Imposto Seletivo</span>
                                            <Badge bg="secondary" className="fw-normal" style={{ fontSize: '11px' }}>
                                                {resultado.is > 0 ? `${resultado.aliquotas?.is || 0}%` : 'Não se aplica'}
                                            </Badge>
                                        </div>
                                        <h4 className="fw-bold mb-0 text-dark">
                                            {formatCurrency(resultado.is)}
                                        </h4>
                                        <small className="text-muted" style={{ fontSize: '11px' }}>Tributo sobre produtos nocivos</small>
                                    </div>
                                </Col>

                                {/* Total */}
                                <Col xs={6} md={3}>
                                    <div className="p-3 bg-primary bg-opacity-10 rounded-3 border border-primary border-opacity-25 h-100 shadow-sm">
                                        <div className="d-flex align-items-center justify-content-between mb-1">
                                            <span className="small text-primary fw-bold">Total Reforma</span>
                                            <Badge bg="success" className="fw-semibold" style={{ fontSize: '11px' }}>
                                                {resultado.aliquotas?.total || 1}%
                                            </Badge>
                                        </div>
                                        <h4 className="fw-bold mb-0 text-primary">
                                            {formatCurrency(resultado.total)}
                                        </h4>
                                        <small className="text-muted" style={{ fontSize: '11px' }}>De {formatCurrency(resultado.baseCalculo)} de venda</small>
                                    </div>
                                </Col>
                            </Row>

                            {/* Frase explicativa da transição 2026 */}
                            <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mt-3 pt-3 border-top">
                                <div className="small text-muted">
                                    <i className="bi bi-calendar-check me-1 text-primary"></i>
                                    <strong>Em 2026 a Reforma Tributária está em fase de teste:</strong> as alíquotas são simbólicas (0,1% de IBS + 0,9% de CBS).
                                </div>
                                <Button
                                    variant="link"
                                    size="sm"
                                    className="p-0 text-decoration-none text-primary fw-semibold small"
                                    onClick={() => setShowMemoriaModal(true)}
                                >
                                    <i className="bi bi-file-earmark-code me-1"></i>
                                    Ver detalhes do cálculo (para contador)
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </Card.Body>

            {/* Modal com a memória de cálculo completa / JSON para contabilidade */}
            <Modal show={showMemoriaModal} onHide={() => setShowMemoriaModal(false)} size="lg" centered>
                <Modal.Header closeButton>
                    <Modal.Title className="fw-bold fs-6">
                        <i className="bi bi-cpu me-2 text-primary"></i>
                        Memória de Cálculo Oficial da Receita Federal (RTC)
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body className="p-3">
                    <div className="small text-secondary mb-3">
                        Estes dados são gerados pelo motor oficial da Receita Federal com base na Lei Complementar 214/2025:
                    </div>
                    {resultado?.explicacao && (
                        <div className="alert alert-light border small mb-3">
                            {resultado.explicacao.ibsUf && <div className="mb-1"><strong>IBS Estadual:</strong> {resultado.explicacao.ibsUf}</div>}
                            {resultado.explicacao.cbs && <div><strong>CBS Federal:</strong> {resultado.explicacao.cbs}</div>}
                        </div>
                    )}
                    <pre className="bg-dark text-light p-3 rounded-3 small overflow-auto" style={{ maxHeight: '350px', fontSize: '12px' }}>
                        {JSON.stringify(resultado?.memoria || resultado, null, 2)}
                    </pre>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" size="sm" onClick={() => setShowMemoriaModal(false)}>
                        Fechar
                    </Button>
                </Modal.Footer>
            </Modal>
        </Card>
    );
};

export default CalculadoraFiscal;
