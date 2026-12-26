import React, { useState, useEffect } from 'react';
import { Row, Col, Table, Button, Spinner, Form, Modal } from 'react-bootstrap';
import api from '../../services/api'; 
import { toast } from 'react-toastify';

const TenantsPage = () => {
    const [tenants, setTenants] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    
    // Lista de Planos Dinâmica
    const [planosDisponiveis, setPlanosDisponiveis] = useState([]);
    const [loadingPlanos, setLoadingPlanos] = useState(false);
    
    // Modal de Cadastro
    const [showModal, setShowModal] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formData, setFormData] = useState({
        nome_fantasia: '',
        razao_social: '',
        documento: '',
        email: '',
        telefone_contato: '',
        senha: '',
        plano: '' 
    });

    // 🚀 1. BUSCAR TODAS AS EMPRESAS 
    const fetchTenants = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/tenants/saas');
            setTenants(data);
        } catch (error) {
            console.error("Erro ao buscar empresas:", error);
            toast.error("Erro ao carregar a lista de empresas.");
        } finally {
            setLoading(false);
        }
    };

    // 🚀 BUSCAR OS PLANOS PARA O SELECT
    const fetchPlanos = async () => {
        setLoadingPlanos(true);
        try {
            const { data } = await api.get('/tenants/planos-publicos');
            const planosAtivos = data.filter(p => p.ativo);
            setPlanosDisponiveis(planosAtivos);
            
            if (planosAtivos.length > 0) {
                setFormData(prev => ({ ...prev, plano: planosAtivos[0].nome }));
            }
        } catch (error) {
            console.error("Erro ao buscar planos disponíveis", error);
        } finally {
            setLoadingPlanos(false);
        }
    };

    useEffect(() => {
        fetchTenants();
        fetchPlanos();
    }, []);

    // 🚀 2. FILTRAR EMPRESAS NA BUSCA
    const filteredTenants = tenants.filter(t => 
        t.nome_fantasia?.toLowerCase().includes(searchTerm.toLowerCase()) || 
        t.documento?.includes(searchTerm) ||
        t.email?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    // 🚀 3. CRIAR NOVA EMPRESA MANUAMENTE
    const handleSaveTenant = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await api.post('/tenants/register', formData);
            toast.success('Empresa criada com sucesso!');
            setShowModal(false);
            setFormData({ 
                nome_fantasia: '', razao_social: '', documento: '', email: '', 
                telefone_contato: '', senha: '', 
                plano: planosDisponiveis.length > 0 ? planosDisponiveis[0].nome : '' 
            });
            fetchTenants(); 
        } catch (error) {
            toast.error(error.response?.data?.message || 'Erro ao criar empresa.');
        } finally {
            setSaving(false);
        }
    };

    // 🚀 4. BLOQUEAR / DELETAR EMPRESA
    const [confirmacao, setConfirmacao] = useState(null); // { tipo: 'apagar'|'renovar', id, nome }
    const confirmar = async () => {
        const c = confirmacao; setConfirmacao(null);
        if (c?.tipo === 'apagar') await apagarTenant(c.id);
        if (c?.tipo === 'renovar') await renovarTenant(c.id, c.nome);
    };
    const handleDeleteTenant = (id, nome) => setConfirmacao({ tipo: 'apagar', id, nome });
    const handleRenovarAssinatura = (id, nome) => setConfirmacao({ tipo: 'renovar', id, nome });

    const apagarTenant = async (id) => {
        {
            try {
                await api.delete(`/tenants/saas/${id}`);
                toast.success('Empresa removida com sucesso!');
                fetchTenants();
            } catch (error) {
                toast.error('Erro ao remover empresa. Verifique se existem produtos vinculados a ela.');
            }
        }
    };

    // 🟢 5. RENOVAÇÃO MANUAL DE ASSINATURA
    const renovarTenant = async (id, nome) => {
        {
            try {
                await api.post(`/tenants/saas/${id}/renovar`, { dias: 30 });
                toast.success(`Assinatura de ${nome} renovada com sucesso!`);
                fetchTenants(); // Recarrega a tabela para atualizar a data de vencimento
            } catch (error) {
                toast.error(error.response?.data?.message || 'Erro ao renovar a assinatura.');
            }
        }
    };

    const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

    // Função utilitária para checar vencimento
    const isVencido = (dataVencimento) => {
        if (!dataVencimento) return false;
        return new Date(dataVencimento) < new Date();
    };

    const idDe = (t) => t.id || t.id_tenant;
    const resumo = tenants.reduce((r, t) => {
        if (t.ativo === false) r.bloqueadas++;
        else if (isVencido(t.data_vencimento)) r.inadimplentes++;
        else r.ativas++;
        return r;
    }, { ativas: 0, inadimplentes: 0, bloqueadas: 0 });

    return (
        <div className="container-fluid mt-3 pb-5">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
                <div>
                    <h4 className="fw-bold mb-1">Empresas cadastradas</h4>
                    <p className="text-muted mb-0">Todas as lojas que usam o sistema e a situação da assinatura de cada uma.</p>
                </div>
                <Button variant="primary" className="px-4" onClick={() => setShowModal(true)}>
                    <i className="bi bi-plus-lg me-2"></i>Nova empresa
                </Button>
            </div>

            <div className="az-forn-kpis mb-4">
                <div className="az-forn-kpi"><span className="az-forn-kpi-icone"><i className="bi bi-buildings"></i></span><span><span className="az-forn-kpi-rotulo">Empresas</span><span className="az-forn-kpi-valor">{tenants.length}</span></span></div>
                <div className="az-forn-kpi"><span className="az-forn-kpi-icone az-icone-ok"><i className="bi bi-check2-circle"></i></span><span><span className="az-forn-kpi-rotulo">Em dia</span><span className="az-forn-kpi-valor">{resumo.ativas}</span></span></div>
                <div className="az-forn-kpi"><span className="az-forn-kpi-icone az-icone-aviso"><i className="bi bi-clock-history"></i></span><span><span className="az-forn-kpi-rotulo">Vencidas</span><span className="az-forn-kpi-valor">{resumo.inadimplentes}</span></span></div>
                <div className="az-forn-kpi"><span className="az-forn-kpi-icone az-icone-alerta"><i className="bi bi-slash-circle"></i></span><span><span className="az-forn-kpi-rotulo">Bloqueadas</span><span className="az-forn-kpi-valor">{resumo.bloqueadas}</span></span></div>
            </div>

            <div className="az-saude-card p-0 overflow-hidden">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 border-bottom" style={{ borderColor: 'var(--az-border)' }}>
                    <div className="az-forn-busca flex-grow-1" style={{ maxWidth: 420 }}>
                        <i className="bi bi-search"></i>
                        <Form.Control type="text" placeholder="Buscar por nome, CPF/CNPJ ou e-mail" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                    </div>
                    <span className="small" style={{ color: 'var(--az-text-2)' }}>{filteredTenants.length} de {tenants.length} empresas</span>
                </div>

                {loading ? (
                    <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
                ) : (
                    <div className="table-responsive">
                        <Table hover className="align-middle mb-0 az-forn-tabela">
                            <thead>
                                <tr>
                                    <th className="ps-3">Empresa</th>
                                    <th>Contato</th>
                                    <th>Plano</th>
                                    <th>Assinatura</th>
                                    <th className="text-end pe-3">Ações</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredTenants.length > 0 ? filteredTenants.map((tenant) => {
                                    const id = idDe(tenant);
                                    const vencido = isVencido(tenant.data_vencimento);
                                    const situacao = tenant.ativo === false ? ['bloqueada', 'Bloqueada'] : vencido ? ['vencida', 'Vencida'] : ['ativa', 'Em dia'];
                                    const principal = id === 1;
                                    return (
                                        <tr key={id}>
                                            <td className="ps-3">
                                                <div className="fw-semibold">{tenant.nome_fantasia}{principal && <span className="az-tag ms-2">Principal</span>}</div>
                                                <div className="small text-muted">{tenant.documento} · ID {id}</div>
                                            </td>
                                            <td className="small">
                                                <div className="text-truncate" style={{ maxWidth: 230 }}>{tenant.email}</div>
                                                {tenant.telefone_contato && <div className="text-muted">{tenant.telefone_contato}</div>}
                                            </td>
                                            <td><span className="az-tag">{tenant.plano || 'TRIAL'}</span></td>
                                            <td>
                                                <span className={`az-status az-status-${situacao[0]}`}>{situacao[1]}</span>
                                                <div className={`small mt-1 ${vencido ? 'text-danger' : 'text-muted'}`}>
                                                    {tenant.data_vencimento ? `Vence em ${new Date(tenant.data_vencimento).toLocaleDateString('pt-BR')}` : 'Sem vencimento'}
                                                </div>
                                            </td>
                                            <td className="text-end pe-3 text-nowrap">
                                                <Button variant="light" size="sm" className="me-1" title="Registrar pagamento (+30 dias)" disabled={principal} onClick={() => handleRenovarAssinatura(id, tenant.nome_fantasia)}>
                                                    <i className="bi bi-calendar-plus me-1"></i>Renovar
                                                </Button>
                                                <Button variant="light" size="sm" className="me-1" title="Abrir o painel desta loja" onClick={() => window.open(`/?store=${tenant.slug}`, '_blank')}>
                                                    <i className="bi bi-box-arrow-up-right"></i>
                                                </Button>
                                                <Button variant="light" size="sm" className="az-btn-excluir" disabled={principal} title={principal ? 'A loja principal não pode ser apagada' : 'Apagar empresa'} onClick={() => handleDeleteTenant(id, tenant.nome_fantasia)}>
                                                    <i className="bi bi-trash3"></i>
                                                </Button>
                                            </td>
                                        </tr>
                                    );
                                }) : (
                                    <tr><td colSpan="5" className="text-center py-5 text-muted">Nenhuma empresa encontrada.</td></tr>
                                )}
                            </tbody>
                        </Table>
                    </div>
                )}
            </div>

            <Modal show={!!confirmacao} onHide={() => setConfirmacao(null)} centered>
                <Modal.Header closeButton>
                    <Modal.Title className="fs-5 fw-semibold">{confirmacao?.tipo === 'apagar' ? 'Apagar empresa' : 'Renovar assinatura'}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {confirmacao?.tipo === 'apagar' ? (
                        <>Apagar <strong>{confirmacao?.nome}</strong>? Todos os produtos e pedidos dessa loja também serão apagados. <strong>Não dá para desfazer.</strong></>
                    ) : (
                        <>Registrar o pagamento de <strong>{confirmacao?.nome}</strong> e somar <strong>30 dias</strong> à assinatura?</>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="light" onClick={() => setConfirmacao(null)}>Cancelar</Button>
                    <Button variant={confirmacao?.tipo === 'apagar' ? 'danger' : 'primary'} className="px-4" onClick={confirmar}>
                        {confirmacao?.tipo === 'apagar' ? 'Apagar empresa' : 'Renovar 30 dias'}
                    </Button>
                </Modal.Footer>
            </Modal>

            {/* MODAL DE NOVA EMPRESA */}
            <Modal show={showModal} onHide={() => setShowModal(false)} centered backdrop="static">
                <Modal.Header closeButton>
                    <Modal.Title className="fs-5 fw-semibold">Nova empresa</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form onSubmit={handleSaveTenant}>
                        <Row className="g-3">
                            <Col md={12}>
                                <Form.Group>
                                    <Form.Label>Nome Fantasia da Loja</Form.Label>
                                    <Form.Control required name="nome_fantasia" value={formData.nome_fantasia} onChange={handleChange} placeholder="Ex: Ararinha Modas" />
                                </Form.Group>
                            </Col>
                            <Col md={12}>
                                <Form.Group>
                                    <Form.Label>Razão Social / Titular</Form.Label>
                                    <Form.Control required name="razao_social" value={formData.razao_social} onChange={handleChange} placeholder="Ex: Ararinha Modas LTDA" />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>CPF ou CNPJ</Form.Label>
                                    <Form.Control required name="documento" value={formData.documento} onChange={handleChange} placeholder="Apenas números" />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>WhatsApp</Form.Label>
                                    <Form.Control required name="telefone_contato" value={formData.telefone_contato} onChange={handleChange} placeholder="(00) 00000-0000" />
                                </Form.Group>
                            </Col>
                            <Col md={12}>
                                <Form.Group>
                                    <Form.Label>E-mail de Acesso (Login)</Form.Label>
                                    <Form.Control required type="email" name="email" value={formData.email} onChange={handleChange} placeholder="admin@loja.com" />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>Senha Inicial</Form.Label>
                                    <Form.Control required type="password" name="senha" value={formData.senha} onChange={handleChange} minLength={6} placeholder="Mínimo 6 chars" />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>Plano</Form.Label>
                                    {loadingPlanos ? (
                                        <div className="d-flex align-items-center mt-2">
                                            <Spinner animation="border" size="sm" variant="primary" />
                                            <span className="ms-2 small text-muted">Carregando...</span>
                                        </div>
                                    ) : (
                                        <Form.Select name="plano" value={formData.plano} onChange={handleChange}>
                                            {planosDisponiveis.map(plano => (
                                                <option key={plano.id} value={plano.nome}>{plano.nome}</option>
                                            ))}
                                            {planosDisponiveis.length === 0 && (
                                                <option value="BASICO">Básico (Fallback)</option>
                                            )}
                                        </Form.Select>
                                    )}
                                </Form.Group>
                            </Col>
                        </Row>
                        <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
                            <Button variant="light" onClick={() => setShowModal(false)} disabled={saving} >Cancelar</Button>
                            <Button variant="primary" type="submit" disabled={saving || loadingPlanos} className="px-4">
                                {saving ? <Spinner size="sm" /> : 'Criar Conta da Loja'}
                            </Button>
                        </div>
                    </Form>
                </Modal.Body>
            </Modal>
        </div>
    );
};

export default TenantsPage;