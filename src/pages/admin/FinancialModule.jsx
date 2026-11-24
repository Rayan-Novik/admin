import React, { useState, useEffect, useCallback } from 'react';
import { 
    Container, Row, Col, Card, Table, Button, Badge, 
    Form, InputGroup, Modal, Tab, Tabs, Spinner, Alert 
} from 'react-bootstrap';
import { 
    Plus, Search, CheckCircle, AlertCircle, FileText,
    Store, Clock, DollarSign, Filter, User, CreditCard
} from 'lucide-react';
import api from '../../services/api'; 
import { toast } from 'react-toastify';

// --- HELPERS ---
const formatCurrency = (value) => 
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

const formatDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    date.setMinutes(date.getMinutes() + date.getTimezoneOffset());
    return date.toLocaleDateString('pt-BR');
};

const formatDateHora = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleString('pt-BR');
};

const getStatusBadge = (status) => {
    const map = {
        'PENDENTE': 'warning',
        'PAGO': 'success',
        'PARCIALMENTE_PAGO': 'info',
        'VENCIDO': 'danger',
        'CANCELADO': 'secondary'
    };
    return <Badge bg={map[status] || 'secondary'}>{status ? status.replace('_', ' ') : 'N/A'}</Badge>;
};

const getDaysDiff = (dateString) => {
    const today = new Date();
    today.setHours(0,0,0,0);
    const target = new Date(dateString);
    target.setMinutes(target.getMinutes() + target.getTimezoneOffset());
    const diffTime = target - today;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
};

const getLocalDateString = (date) => {
    const d = new Date(date);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().split('T')[0];
};

export default function FinancialModule() {
    const [activeTab, setActiveTab] = useState('payables'); 
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState([]);
    const [dashboard, setDashboard] = useState(null);
    const [errorMsg, setErrorMsg] = useState(''); 
    
    // 🟢 ESTADOS DO DRE
    const [dreData, setDreData] = useState(null);
    const [loadingDre, setLoadingDre] = useState(false);

    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    const [filters, setFilters] = useState({
        startDate: getLocalDateString(firstDay),
        endDate: getLocalDateString(lastDay), 
        status: 'TODOS',
        origemCaixa: 'TODOS' // 'TODOS', 'PAGO_CAIXA', 'PENDENTE_CAIXA', 'OUTROS'
    });

    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showSettleModal, setShowSettleModal] = useState(false);
    const [showNoteModal, setShowNoteModal] = useState(false); 
    const [selectedAccount, setSelectedAccount] = useState(null);
    const [noteData, setNoteData] = useState(null); 
    const [loadingNote, setLoadingNote] = useState(false); 

    const fetchDashboard = useCallback(async () => {
        try {
            setErrorMsg('');
            const res = await api.get('/admin/financial/dashboard', { 
                params: { startDate: filters.startDate, endDate: `${filters.endDate}T23:59:59` } 
            });
            setDashboard(res.data);
        } catch (error) {
            if (error.response?.status === 403) {
                setErrorMsg('🔒 Acesso Negado ao Dashboard.');
            }
        }
    }, [filters.startDate, filters.endDate]);

    const fetchAccounts = useCallback(async () => {
        if (activeTab === 'dre') return; // Se for aba DRE, não busca contas
        
        setLoading(true);
        try {
            const endpoint = activeTab === 'payables' ? '/admin/financial/payables' : '/admin/financial/receivables';
            
            const paramsToSend = {
                startDate: filters.startDate.split('T')[0],
                endDate: filters.endDate.split('T')[0]
            };

            if (filters.status && filters.status !== 'TODOS') {
                paramsToSend.status = filters.status;
            }

            const res = await api.get(endpoint, { params: paramsToSend });
            
            let arrayDeContas = [];
            if (Array.isArray(res.data)) arrayDeContas = res.data; 
            else if (res.data && Array.isArray(res.data.data)) arrayDeContas = res.data.data; 
            else if (res.data && Array.isArray(res.data.contas)) arrayDeContas = res.data.contas; 
            else if (res.data && Array.isArray(res.data.payables)) arrayDeContas = res.data.payables;
            else if (res.data && Array.isArray(res.data.receivables)) arrayDeContas = res.data.receivables;
            
            const sortedData = arrayDeContas.sort((a, b) => {
                if (a.status === 'PAGO' && b.status !== 'PAGO') return 1;
                if (a.status !== 'PAGO' && b.status === 'PAGO') return -1;
                return new Date(a.data_vencimento) - new Date(b.data_vencimento);
            });
            
            setData(sortedData);
        } catch (error) {
            if (error.response?.status === 403) {
                setErrorMsg('🔒 Acesso Negado: Sua conta não tem a permissão "CONTAS_MANAGE".');
            } else {
                setErrorMsg(`❌ Erro no Banco de Dados: ${error.response?.data?.message || error.message}`);
            }
            console.error("Erro na busca:", error);
            setData([]);
        } finally {
            setLoading(false);
        }
    }, [activeTab, filters]);

    // 🟢 Filtragem dinâmica e métricas da aba Contas a Receber (com foco em Caixa/PDV)
    const filteredData = React.useMemo(() => {
        if (activeTab !== 'receivables') return data;
        if (filters.origemCaixa === 'PAGO_CAIXA') {
            return data.filter(c => c.origem_caixa && (c.status === 'PAGO' || c.foi_pago_no_caixa));
        }
        if (filters.origemCaixa === 'PENDENTE_CAIXA') {
            return data.filter(c => c.origem_caixa && (c.status !== 'PAGO' || c.pendente_no_caixa));
        }
        if (filters.origemCaixa === 'OUTROS') {
            return data.filter(c => !c.origem_caixa);
        }
        return data;
    }, [data, activeTab, filters.origemCaixa]);

    const caixaMetrics = React.useMemo(() => {
        if (activeTab !== 'receivables') return null;
        let pagoCaixa = 0;
        let pendenteCaixa = 0;
        let totalPendenteGeral = 0;
        data.forEach(c => {
            if (c.origem_caixa) {
                if (c.status === 'PAGO' || c.foi_pago_no_caixa) {
                    pagoCaixa += Number(c.valor_total || 0);
                } else {
                    pendenteCaixa += Number(c.saldo_restante || c.valor_total || 0);
                }
            }
            if (c.status !== 'PAGO' && c.status !== 'CANCELADO') {
                totalPendenteGeral += Number(c.saldo_restante || c.valor_total || 0);
            }
        });
        return { pagoCaixa, pendenteCaixa, totalPendenteGeral };
    }, [data, activeTab]);

    // 🟢 BUSCA DO DRE
    const fetchDre = useCallback(async () => {
        setLoadingDre(true);
        try {
            const res = await api.get('/admin/financial/dre', { 
                params: { startDate: filters.startDate, endDate: filters.endDate } 
            });
            setDreData(res.data);
        } catch (err) {
            console.error("Erro ao buscar DRE", err);
            toast.error("Não foi possível carregar o relatório DRE.");
        } finally {
            setLoadingDre(false);
        }
    }, [filters.startDate, filters.endDate]);

    useEffect(() => {
        fetchDashboard();
        if (activeTab === 'dre') {
            fetchDre();
        } else {
            fetchAccounts();
        }
    }, [fetchDashboard, fetchAccounts, fetchDre, activeTab]);

    const handleOpenNoteModal = async (conta) => {
        setNoteData(conta); 
        setShowNoteModal(true);
        setLoadingNote(true);

        try {
            const type = activeTab === 'payables' ? 'payables' : 'receivables';
            const { data } = await api.get(`/admin/financial/${type}/${conta.id}`);
            setNoteData(data); 
        } catch (error) {
            alert("Não foi possível carregar os detalhes.");
        } finally {
            setLoadingNote(false);
        }
    };

    const CreateAccountModal = () => {
        const [formData, setFormData] = useState({
            descricao: '', valor_total: '', data_vencimento: getLocalDateString(today),
            parcelas: 1, id_categoria: '', id_fornecedor: '' 
        });

        const handleSubmit = async (e) => {
            e.preventDefault();
            try {
                if (activeTab === 'receivables') return alert("Criação bloqueada para recebíveis.");
                const payload = {
                    ...formData,
                    valor_total: parseFloat(formData.valor_total),
                    parcelas: parseInt(formData.parcelas),
                    id_fornecedor: formData.id_fornecedor ? parseInt(formData.id_fornecedor) : null
                };
                await api.post('/admin/financial/payables', payload);
                setShowCreateModal(false);
                fetchAccounts(); fetchDashboard();
            } catch (error) {
                alert("Erro: " + (error.response?.data?.message || error.message));
            }
        };

        return (
            <Modal show={showCreateModal} onHide={() => setShowCreateModal(false)}>
                <Modal.Header closeButton><Modal.Title>Nova Conta a Pagar</Modal.Title></Modal.Header>
                <Form onSubmit={handleSubmit}>
                    <Modal.Body>
                        <Form.Group className="mb-3">
                            <Form.Label>Descrição</Form.Label>
                            <Form.Control required type="text" onChange={e => setFormData({...formData, descricao: e.target.value})} />
                        </Form.Group>
                        <Row>
                            <Col>
                                <Form.Group className="mb-3">
                                    <Form.Label>Valor (R$)</Form.Label>
                                    <Form.Control required type="number" step="0.01" onChange={e => setFormData({...formData, valor_total: e.target.value})} />
                                </Form.Group>
                            </Col>
                            <Col>
                                <Form.Group className="mb-3">
                                    <Form.Label>Vencimento</Form.Label>
                                    <Form.Control required type="date" value={formData.data_vencimento} onChange={e => setFormData({...formData, data_vencimento: e.target.value})} />
                                </Form.Group>
                            </Col>
                        </Row>
                        <Row>
                            <Col>
                                <Form.Group className="mb-3">
                                    <Form.Label>Parcelas</Form.Label>
                                    <Form.Control type="number" min="1" max="60" value={formData.parcelas} onChange={e => setFormData({...formData, parcelas: e.target.value})} />
                                </Form.Group>
                            </Col>
                            <Col>
                                <Form.Group className="mb-3">
                                    <Form.Label>ID Fornecedor</Form.Label>
                                    <Form.Control type="number" onChange={e => setFormData({...formData, id_fornecedor: e.target.value})} />
                                </Form.Group>
                            </Col>
                        </Row>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setShowCreateModal(false)}>Cancelar</Button>
                        <Button variant="danger" type="submit">Gerar Contas</Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        );
    };

    const SettleModal = () => {
        const [baixaData, setBaixaData] = useState({
            valor: 0, data_baixa: getLocalDateString(today),
            forma_pagamento: 'PIX', juros: 0, desconto: 0, observacao: ''
        });

        useEffect(() => {
            if (selectedAccount) setBaixaData(prev => ({ ...prev, valor: selectedAccount.saldo_restante }));
        }, [selectedAccount]);

        const handleBaixa = async (e) => {
            e.preventDefault();
            try {
                const type = activeTab === 'payables' ? 'payables' : 'receivables';
                const action = activeTab === 'payables' ? 'pay' : 'receive';
                const payload = {
                    ...baixaData,
                    valor: parseFloat(baixaData.valor),
                    juros: parseFloat(baixaData.juros),
                    desconto: parseFloat(baixaData.desconto)
                };
                await api.post(`/admin/financial/${type}/${selectedAccount.id}/${action}`, payload);
                setShowSettleModal(false);
                fetchAccounts(); fetchDashboard();
            } catch (error) {
                alert("Erro: " + (error.response?.data?.message || error.message));
            }
        };

        if (!selectedAccount) return null;

        return (
            <Modal show={showSettleModal} onHide={() => setShowSettleModal(false)}>
                <Modal.Header closeButton className={activeTab === 'payables' ? 'bg-danger text-white' : 'bg-success text-white'}>
                    <Modal.Title>{activeTab === 'payables' ? 'Pagar Conta' : 'Receber Conta'} #{selectedAccount.id}</Modal.Title>
                </Modal.Header>
                <Form onSubmit={handleBaixa}>
                    <Modal.Body>
                        <Alert variant="light" className="mb-3 border">
                            <h5 className="mb-1">{selectedAccount.descricao}</h5>
                            <div className="d-flex justify-content-between text-muted">
                                <span>Vencimento: {formatDate(selectedAccount.data_vencimento)}</span>
                                <span>Saldo: <strong>{formatCurrency(selectedAccount.saldo_restante)}</strong></span>
                            </div>
                        </Alert>
                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Valor Pago</Form.Label>
                                    <InputGroup>
                                        <InputGroup.Text>R$</InputGroup.Text>
                                        <Form.Control type="number" step="0.01" required value={baixaData.valor} onChange={e => setBaixaData({...baixaData, valor: e.target.value})} />
                                    </InputGroup>
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Data Pagamento</Form.Label>
                                    <Form.Control type="date" required value={baixaData.data_baixa} onChange={e => setBaixaData({...baixaData, data_baixa: e.target.value})} />
                                </Form.Group>
                            </Col>
                        </Row>
                        <Row>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Meio de Pagto</Form.Label>
                                    <Form.Select value={baixaData.forma_pagamento} onChange={e => setBaixaData({...baixaData, forma_pagamento: e.target.value})}>
                                        <option value="PIX">Pix</option>
                                        <option value="DINHEIRO">Dinheiro</option>
                                        <option value="BOLETO">Boleto</option>
                                        <option value="CARTAO_CREDITO">Cartão Crédito</option>
                                        <option value="TRANSFERENCIA">Transferência</option>
                                    </Form.Select>
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group className="mb-3">
                                    <Form.Label>Juros / Multa</Form.Label>
                                    <Form.Control type="number" step="0.01" value={baixaData.juros} onChange={e => setBaixaData({...baixaData, juros: e.target.value})} />
                                </Form.Group>
                            </Col>
                        </Row>
                        <Form.Group className="mb-3">
                            <Form.Label>Observação</Form.Label>
                            <Form.Control as="textarea" rows={2} value={baixaData.observacao} onChange={e => setBaixaData({...baixaData, observacao: e.target.value})} />
                        </Form.Group>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="secondary" onClick={() => setShowSettleModal(false)}>Cancelar</Button>
                        <Button variant={activeTab === 'payables' ? 'danger' : 'success'} type="submit">Confirmar Baixa</Button>
                    </Modal.Footer>
                </Form>
            </Modal>
        );
    };

    const NoteModal = () => {
        if (!noteData) return null;
        const transacoes = noteData.baixas || noteData.pagamentos || [];

        return (
            <Modal show={showNoteModal} onHide={() => setShowNoteModal(false)} size="lg">
                <Modal.Header closeButton><Modal.Title>Detalhes da Conta #{noteData.id}</Modal.Title></Modal.Header>
                <Modal.Body>
                    {loadingNote ? (
                        <div className="text-center py-5"><Spinner animation="border" /></div>
                    ) : (
                        <>
                            <div className="mb-3 p-3 bg-light rounded border">
                                <h5 className="fw-bold mb-2">{noteData.descricao}</h5>
                                <Row className="text-muted small g-2">
                                    <Col sm={4}>Vencimento: <strong>{formatDate(noteData.data_vencimento)}</strong></Col>
                                    <Col sm={4}>Valor Original: <strong>{formatCurrency(noteData.valor_total)}</strong></Col>
                                    <Col sm={4}>Saldo a Liquidar: <strong className={noteData.saldo_restante > 0 ? 'text-danger' : 'text-success'}>{formatCurrency(noteData.saldo_restante)}</strong></Col>
                                </Row>
                            </div>

                            {/* Detalhes de Caixa / PDV */}
                            {(noteData.origem_caixa || noteData.id_caixa_pdv || noteData.id_pedido) && (
                                <div className="mb-4 p-3 rounded border border-primary-subtle bg-light">
                                    <div className="d-flex align-items-center gap-2 mb-2 text-primary fw-bold">
                                        <Store size={18} /> Detalhes do Caixa / PDV
                                    </div>
                                    <Row className="small g-2">
                                        <Col sm={6}>
                                            <strong>Sessão de Caixa:</strong> {noteData.id_caixa_pdv ? `#${noteData.id_caixa_pdv}` : 'Caixa Físico'}
                                        </Col>
                                        <Col sm={6}>
                                            <strong>Operador do Caixa:</strong> {noteData.operador_caixa || 'Não informado'}
                                        </Col>
                                        <Col sm={6}>
                                            <strong>Forma de Pagamento:</strong> {noteData.metodo_pagamento || 'Conforme PDV'}
                                        </Col>
                                        <Col sm={6}>
                                            <strong>Status no Caixa:</strong>{' '}
                                            {(noteData.status === 'PAGO' || noteData.foi_pago_no_caixa) ? (
                                                <Badge bg="success">PAGO NO CAIXA</Badge>
                                            ) : (
                                                <Badge bg="warning" text="dark">A RECEBER NO CAIXA</Badge>
                                            )}
                                        </Col>
                                        {noteData.id_pedido && (
                                            <Col sm={12}>
                                                <strong>Pedido de Origem:</strong> #{noteData.id_pedido}
                                            </Col>
                                        )}
                                    </Row>
                                </div>
                            )}

                            <h6 className="fw-bold mb-3">Histórico de Pagamentos e Baixas</h6>
                            {transacoes.length === 0 ? (
                                <Alert variant="warning" className="small">Nenhum registro de liquidação manual inserido para esta conta.</Alert>
                            ) : (
                                <Table striped bordered hover size="sm" responsive className="small">
                                    <thead className="table-dark">
                                        <tr><th>Data</th><th>Forma</th><th className="text-end">Bruto</th><th className="text-end">Taxas</th><th className="text-end">Líquido</th></tr>
                                    </thead>
                                    <tbody>
                                        {transacoes.map((tx, idx) => (
                                            <tr key={idx}>
                                                <td>{formatDateHora(tx.data_baixa)}</td>
                                                <td>{tx.forma_pagamento}</td>
                                                <td className="text-end">{formatCurrency(tx.valor)}</td>
                                                <td className="text-end text-danger">{tx.desconto > 0 ? `-${formatCurrency(tx.desconto)}` : '-'}</td>
                                                <td className="text-end fw-bold text-success">{formatCurrency(tx.valor_total_movimento)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </Table>
                            )}
                        </>
                    )}
                </Modal.Body>
            </Modal>
        );
    };

    return (
        <Container fluid className="py-4 bg-light min-vh-100">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <div>
                    <h3 className="fw-bold text-dark mb-0">Gestão Financeira</h3>
                    <small className="text-muted">Fluxo de Caixa, Contas e DRE</small>
                </div>
                {activeTab === 'payables' && !errorMsg && (
                    <Button variant="danger" onClick={() => setShowCreateModal(true)} className="d-flex align-items-center gap-2 shadow-sm">
                        <Plus size={20} /> Nova Despesa
                    </Button>
                )}
            </div>

            {errorMsg && (
                <Alert variant="danger" className="text-center rounded-4 fw-bold shadow-sm mb-4">
                    <AlertCircle className="me-2 mb-1" size={24} /> {errorMsg}
                </Alert>
            )}

            {!errorMsg && (
                <>
                    {dashboard && dashboard.resumo && (
                        <Row className="g-3 mb-4">
                            <Col md={3}><Card className="border-0 shadow-sm border-start border-4 border-success"><Card.Body><small className="text-muted fw-bold">ENTRADAS</small><h4 className="fw-bold text-success mb-0">{formatCurrency(dashboard.resumo.total_entradas)}</h4></Card.Body></Card></Col>
                            <Col md={3}><Card className="border-0 shadow-sm border-start border-4 border-danger"><Card.Body><small className="text-muted fw-bold">SAÍDAS</small><h4 className="fw-bold text-danger mb-0">{formatCurrency(dashboard.resumo.total_saidas)}</h4></Card.Body></Card></Col>
                            <Col md={3}><Card className={`border-0 shadow-sm border-start border-4 ${dashboard.resumo.saldo_periodo >= 0 ? 'border-primary' : 'border-warning'}`}><Card.Body><small className="text-muted fw-bold">SALDO LÍQUIDO</small><h4 className={`fw-bold mb-0 ${dashboard.resumo.saldo_periodo >= 0 ? 'text-primary' : 'text-warning'}`}>{formatCurrency(dashboard.resumo.saldo_periodo)}</h4></Card.Body></Card></Col>
                            <Col md={3}><Card className="border-0 shadow-sm bg-danger text-white"><Card.Body><div className="d-flex justify-content-between"><div><small className="text-white-50 fw-bold">ATRASADAS</small><h4 className="fw-bold mb-0">{formatCurrency(dashboard.resumo.divida_atrasada)}</h4></div></div></Card.Body></Card></Col>
                        </Row>
                    )}

                    {/* --- CARDS EXCLUSIVOS DO CAIXA / PDV NA ABA RECEBÍVEIS --- */}
                    {activeTab === 'receivables' && caixaMetrics && (
                        <Row className="g-3 mb-4">
                            <Col md={4}>
                                <Card className="border-0 shadow-sm border-start border-4 border-success bg-white">
                                    <Card.Body className="d-flex justify-content-between align-items-center">
                                        <div>
                                            <small className="text-muted fw-bold d-block text-uppercase">Recebido no Caixa (Pago)</small>
                                            <h4 className="fw-bold text-success mb-0">{formatCurrency(caixaMetrics.pagoCaixa)}</h4>
                                        </div>
                                        <div className="bg-success bg-opacity-10 p-2 rounded-circle text-success">
                                            <Store size={26} />
                                        </div>
                                    </Card.Body>
                                </Card>
                            </Col>
                            <Col md={4}>
                                <Card className="border-0 shadow-sm border-start border-4 border-warning bg-white">
                                    <Card.Body className="d-flex justify-content-between align-items-center">
                                        <div>
                                            <small className="text-muted fw-bold d-block text-uppercase">Pendente no Caixa (A Receber)</small>
                                            <h4 className="fw-bold text-warning mb-0">{formatCurrency(caixaMetrics.pendenteCaixa)}</h4>
                                        </div>
                                        <div className="bg-warning bg-opacity-10 p-2 rounded-circle text-warning">
                                            <Clock size={26} />
                                        </div>
                                    </Card.Body>
                                </Card>
                            </Col>
                            <Col md={4}>
                                <Card className="border-0 shadow-sm border-start border-4 border-primary bg-white">
                                    <Card.Body className="d-flex justify-content-between align-items-center">
                                        <div>
                                            <small className="text-muted fw-bold d-block text-uppercase">Total Pendente Geral</small>
                                            <h4 className="fw-bold text-primary mb-0">{formatCurrency(caixaMetrics.totalPendenteGeral)}</h4>
                                        </div>
                                        <div className="bg-primary bg-opacity-10 p-2 rounded-circle text-primary">
                                            <DollarSign size={26} />
                                        </div>
                                    </Card.Body>
                                </Card>
                            </Col>
                        </Row>
                    )}

                    <Card className="border-0 shadow-sm">
                        <Card.Header className="bg-white pt-3 pb-0 border-bottom-0">
                            <Row className="g-2 align-items-center mb-3">
                                <Col md={6}>
                                    <Tabs activeKey={activeTab} onSelect={(k) => setActiveTab(k)} className="border-bottom-0">
                                        <Tab eventKey="payables" title={<span className={activeTab === 'payables' ? 'text-danger fw-bold' : 'text-muted'}>🔴 Contas a Pagar</span>} />
                                        <Tab eventKey="receivables" title={<span className={activeTab === 'receivables' ? 'text-success fw-bold' : 'text-muted'}>🟢 Contas a Receber</span>} />
                                        <Tab eventKey="dre" title={<span className={activeTab === 'dre' ? 'text-primary fw-bold' : 'text-muted'}>📊 Relatório DRE</span>} />
                                    </Tabs>
                                </Col>
                                <Col md={6} className="d-flex gap-2 justify-content-end align-items-center flex-wrap pb-2">
                                    {activeTab === 'receivables' && (
                                        <Form.Select 
                                            size="sm" 
                                            style={{ maxWidth: '190px' }}
                                            value={filters.origemCaixa} 
                                            onChange={e => setFilters({...filters, origemCaixa: e.target.value})}
                                        >
                                            <option value="TODOS">Todos os Recebíveis</option>
                                            <option value="PAGO_CAIXA">✅ Pagos no Caixa</option>
                                            <option value="PENDENTE_CAIXA">⏳ A Receber no Caixa</option>
                                            <option value="OUTROS">Outros Recebíveis</option>
                                        </Form.Select>
                                    )}
                                    <Form.Control type="date" size="sm" value={filters.startDate} onChange={e => setFilters({...filters, startDate: e.target.value})} style={{maxWidth: '125px'}} />
                                    <span className="text-muted align-self-center">até</span>
                                    <Form.Control type="date" size="sm" value={filters.endDate} onChange={e => setFilters({...filters, endDate: e.target.value})} style={{maxWidth: '125px'}} />
                                    <Button size="sm" variant="outline-secondary" onClick={() => {
                                        fetchDashboard(); 
                                        if (activeTab === 'dre') fetchDre(); 
                                        else fetchAccounts();
                                    }}><Search size={16}/></Button>
                                </Col>
                            </Row>
                        </Card.Header>

                        {/* --- RENDERIZAÇÃO CONDICIONAL: DRE vs CONTAS --- */}
                        {activeTab === 'dre' ? (
                            loadingDre ? (
                                <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
                            ) : dreData ? (
                                <div className="table-responsive p-3">
                                    <Table hover className="align-middle mb-0 border">
                                        <thead className="bg-light">
                                            <tr>
                                                <th className="ps-4">Categoria Financeira</th>
                                                <th className="text-end text-success">Receitas (+)</th>
                                                <th className="text-end text-danger">Despesas (-)</th>
                                                <th className="text-end pe-4">Saldo Consolidado</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {dreData.detalhamento.length === 0 ? (
                                                <tr><td colSpan="4" className="text-center py-5 text-muted">Nenhum movimento financeiro baixado/pago neste período.</td></tr>
                                            ) : (
                                                dreData.detalhamento.map((item) => (
                                                    <tr key={item.id_categoria}>
                                                        <td className="ps-4 fw-medium text-dark">{item.categoria}</td>
                                                        <td className="text-end text-success">{formatCurrency(item.receitas)}</td>
                                                        <td className="text-end text-danger">{formatCurrency(item.despesas)}</td>
                                                        <td className={`text-end pe-4 fw-bold ${item.saldo >= 0 ? 'text-primary' : 'text-warning'}`}>
                                                            {formatCurrency(item.saldo)}
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                            
                                            {/* Linha de Resultado Final */}
                                            <tr className="bg-light border-top border-2">
                                                <td className="ps-4 fw-bold text-uppercase h6 pt-4 pb-4 mb-0">Resultado Líquido do Período</td>
                                                <td className="text-end fw-bold text-success pt-4 pb-4">{formatCurrency(dreData.resumo.receitaBruta)}</td>
                                                <td className="text-end fw-bold text-danger pt-4 pb-4">{formatCurrency(dreData.resumo.totalDespesas)}</td>
                                                <td className={`text-end pe-4 fw-bold h5 pt-4 pb-4 mb-0 ${dreData.resumo.lucroLiquido >= 0 ? 'text-success' : 'text-danger'}`}>
                                                    {formatCurrency(dreData.resumo.lucroLiquido)}
                                                    <div className="small fw-normal text-muted mt-1" style={{fontSize: '12px'}}>
                                                        Margem de Lucro: {dreData.resumo.margemLucro}
                                                    </div>
                                                </td>
                                            </tr>
                                        </tbody>
                                    </Table>
                                </div>
                            ) : null
                        ) : (
                            <div className="table-responsive">
                                <Table hover className="align-middle mb-0">
                                    <thead className="bg-light text-muted small text-uppercase">
                                        <tr>
                                            <th className="ps-4">Descrição</th>
                                            <th>Vencimento</th>
                                            <th>Parcela</th>
                                            <th>Valor</th>
                                            <th>Saldo</th>
                                            <th className="text-center">Status</th>
                                            <th className="text-end pe-4">Ação</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {loading ? (
                                            <tr><td colSpan="7" className="text-center py-5"><Spinner animation="border" variant="primary" /></td></tr>
                                        ) : filteredData.length === 0 ? (
                                            <tr><td colSpan="7" className="text-center py-5 text-muted">Nenhum registro encontrado para este período ou filtro.</td></tr>
                                        ) : (
                                            filteredData.map((conta) => {
                                                const daysDiff = getDaysDiff(conta.data_vencimento);
                                                const isLate = daysDiff < 0 && conta.status !== 'PAGO';
                                                const isToday = daysDiff === 0 && conta.status !== 'PAGO';

                                                return (
                                                    <tr key={conta.id} className={isLate ? 'table-danger' : ''}>
                                                        <td className="ps-4 fw-bold text-dark">
                                                            <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                                                                <span>{conta.descricao}</span>
                                                                {conta.origem_caixa && (
                                                                    <Badge bg="info" className="d-inline-flex align-items-center gap-1">
                                                                        <Store size={11} /> Caixa #{conta.id_caixa_pdv || 'PDV'}
                                                                    </Badge>
                                                                )}
                                                                {conta.origem_caixa && (
                                                                    (conta.status === 'PAGO' || conta.foi_pago_no_caixa) ? (
                                                                        <Badge bg="success" className="d-inline-flex align-items-center gap-1">
                                                                            <CheckCircle size={11} /> Pago no Caixa
                                                                        </Badge>
                                                                    ) : (
                                                                        <Badge bg="warning" text="dark" className="d-inline-flex align-items-center gap-1">
                                                                            <Clock size={11} /> A Receber no Caixa
                                                                        </Badge>
                                                                    )
                                                                )}
                                                            </div>
                                                            {conta.fornecedor && <div className="small text-muted fw-normal">{conta.fornecedor.nome_loja}</div>}
                                                            {activeTab === 'receivables' && (
                                                                <div className="small text-muted fw-normal d-flex gap-3 flex-wrap">
                                                                    {conta.usuarios && <span><User size={12} className="me-1" />{conta.usuarios.nome_completo}</span>}
                                                                    {conta.operador_caixa && <span><strong>Operador:</strong> {conta.operador_caixa}</span>}
                                                                    {conta.metodo_pagamento && <span><CreditCard size={12} className="me-1" />{conta.metodo_pagamento}</span>}
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td>
                                                            <div className="d-flex align-items-center gap-2">
                                                                <span className={isLate ? 'text-danger fw-bold' : (isToday ? 'text-warning fw-bold' : '')}>{formatDate(conta.data_vencimento)}</span>
                                                                {isLate && <Badge bg="danger">-{Math.abs(daysDiff)}d</Badge>}
                                                                {isToday && <Badge bg="warning" text="dark">Hoje</Badge>}
                                                            </div>
                                                        </td>
                                                        <td>{conta.parcela_total > 1 ? <Badge bg="secondary">{conta.parcela_numero}/{conta.parcela_total}</Badge> : <span className="text-muted">-</span>}</td>
                                                        <td>{formatCurrency(conta.valor_total)}</td>
                                                        <td className="fw-bold">{formatCurrency(conta.saldo_restante)}</td>
                                                        <td className="text-center">{getStatusBadge(conta.status)}</td>
                                                        <td className="text-end pe-4">
                                                            <div className="d-flex justify-content-end gap-2">
                                                                <Button variant="outline-secondary" size="sm" onClick={() => handleOpenNoteModal(conta)} title="Ver Detalhes"><FileText size={16} /></Button>
                                                                {conta.status !== 'PAGO' && conta.status !== 'CANCELADO' && (
                                                                    <Button size="sm" variant={activeTab === 'payables' ? 'outline-danger' : 'outline-success'} onClick={() => { setSelectedAccount(conta); setShowSettleModal(true); }}>
                                                                        <CheckCircle size={16} className="me-1" />{activeTab === 'payables' ? 'Pagar' : 'Receber'}
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </Table>
                            </div>
                        )}
                    </Card>
                </>
            )}

            <CreateAccountModal />
            <SettleModal />
            <NoteModal />
        </Container>
    );
}