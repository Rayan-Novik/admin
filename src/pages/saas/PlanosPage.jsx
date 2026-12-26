import React, { useState, useEffect } from 'react';
import { Row, Col, Button, Spinner, Form, Modal, InputGroup } from 'react-bootstrap';
import api from '../../services/api'; 
import { toast } from 'react-toastify';

const PlanosPage = () => {
    const [planos, setPlanos] = useState([]);
    const [loading, setLoading] = useState(true);
    
    // Controle do Modal
    const [showModal, setShowModal] = useState(false);
    const [saving, setSaving] = useState(false);
    const [editingId, setEditingId] = useState(null);
    
    const [formData, setFormData] = useState({
        nome: '',
        preco_mensal: '',
        dias_teste: 7, 
        limite_produtos: 100,
        limite_usuarios: 1,
        limite_lojas: 1,
        limite_caixas: 1,
        destaque: false,
        ativo: true,
        descricao: ''
    });

    // 🚀 1. BUSCAR PLANOS
    const fetchPlanos = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/tenants/saas/planos');
            setPlanos(data);
        } catch (error) {
            console.error("Erro ao buscar planos:", error);
            // Fallback com o novo limite
            setPlanos([
                { id: 1, nome: 'TRIAL', preco_mensal: 0, dias_teste: 7, limite_produtos: 50, limite_usuarios: 1, limite_lojas: 1, destaque: false, ativo: true, descricao: 'Para conhecer a plataforma' },
                { id: 2, nome: 'BASICO', preco_mensal: 49.90, dias_teste: 0, limite_produtos: 500, limite_usuarios: 3, limite_lojas: 1, destaque: false, ativo: true, descricao: 'Ideal para quem está começando' },
                { id: 3, nome: 'PRO', preco_mensal: 89.90, dias_teste: 0, limite_produtos: 9999, limite_usuarios: 10, limite_lojas: 3, destaque: true, ativo: true, descricao: 'Para lojas consolidadas' }
            ]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchPlanos();
    }, []);

    // 🚀 2. ABRIR MODAL (Para Criar ou Editar)
    const handleOpenModal = (plano = null) => {
        if (plano) {
            setEditingId(plano.id);
            setFormData({
                nome: plano.nome,
                preco_mensal: plano.preco_mensal,
                dias_teste: plano.dias_teste,
                limite_produtos: plano.limite_produtos,
                limite_usuarios: plano.limite_usuarios,
                limite_lojas: plano.limite_lojas || 1,
                limite_caixas: plano.limite_caixas || 1,
                destaque: plano.destaque,
                ativo: plano.ativo,
                descricao: plano.descricao || ''
            });
        } else {
            setEditingId(null);
            setFormData({ nome: '', preco_mensal: '', dias_teste: 7, limite_produtos: 100, limite_usuarios: 1, limite_lojas: 1, limite_caixas: 1, destaque: false, ativo: true, descricao: '' });
        }
        setShowModal(true);
    };

    // 🚀 3. SALVAR PLANO (Criar ou Atualizar)
    const handleSavePlano = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            if (editingId) {
                await api.put(`/tenants/saas/planos/${editingId}`, formData);
                toast.success('Plano atualizado com sucesso!');
            } else {
                await api.post('/tenants/saas/planos', formData);
                toast.success('Novo plano criado!');
            }
            setShowModal(false);
            fetchPlanos();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Erro ao salvar o plano.');
        } finally {
            setSaving(false);
        }
    };

    // 🚀 4. DELETAR PLANO
    const [apagando, setApagando] = useState(null); // { id, nome }
    const handleDeletePlano = (id, nome) => setApagando({ id, nome });
    const confirmarApagar = async () => {
        const { id } = apagando; setApagando(null);
        {
            try {
                await api.delete(`/tenants/saas/planos/${id}`);
                toast.success('Plano removido com sucesso!');
                fetchPlanos();
            } catch (error) {
                toast.error('Erro ao remover plano.');
            }
        }
    };

    const handleChange = (e) => {
        const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
        setFormData({ ...formData, [e.target.name]: value });
    };

    if (loading) return <div className="text-center p-5"><Spinner animation="border" variant="primary" /></div>;

    return (
        <div className="container-fluid mt-3 pb-5">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
                <div>
                    <h4 className="fw-bold mb-1">Planos</h4>
                    <p className="text-muted mb-0">Preço, período de teste e limites de cada plano que as lojas podem contratar.</p>
                </div>
                <Button variant="primary" className="px-4" onClick={() => handleOpenModal()}>
                    <i className="bi bi-plus-lg me-2"></i>Novo plano
                </Button>
            </div>

            <div className="az-planos">
                {planos.map((plano) => (
                    <div key={plano.id} className={`az-saude-card az-plano ${plano.destaque ? 'destaque' : ''}`}>
                        <div className="d-flex justify-content-between align-items-center gap-2">
                            <span className="fw-semibold">{plano.nome}</span>
                            <span className="d-flex gap-1">
                                {plano.destaque && <span className="az-tag" style={{ color: 'var(--az-primary)' }}>Destaque</span>}
                                <span className={`az-status ${plano.ativo ? 'az-status-ativa' : 'az-status-bloqueada'}`} style={{ fontSize: 12 }}>{plano.ativo ? 'À venda' : 'Fora de venda'}</span>
                            </span>
                        </div>
                        <div className="az-plano-preco">
                            {Number(plano.preco_mensal).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} <small>/ mês</small>
                        </div>
                        <ul className="az-plano-lista flex-grow-1">
                            <li><i className="bi bi-clock-history"></i><span><strong>{plano.dias_teste}</strong> dias de teste grátis</span></li>
                            <li><i className="bi bi-box-seam"></i><span>{plano.limite_produtos === 9999 ? <strong>Produtos ilimitados</strong> : <>Até <strong>{plano.limite_produtos}</strong> produtos</>}</span></li>
                            <li><i className="bi bi-people"></i><span>Até <strong>{plano.limite_usuarios}</strong> usuários</span></li>
                            <li><i className="bi bi-shop"></i><span>Até <strong>{plano.limite_lojas || 1}</strong> loja(s)</span></li>
                            <li><i className="bi bi-display"></i><span>Até <strong>{plano.limite_caixas || 1}</strong> caixa(s) no PDV</span></li>
                            {plano.descricao && <li><i className="bi bi-info-circle"></i><span>{plano.descricao}</span></li>}
                        </ul>
                        <div className="d-flex gap-2">
                            <Button variant="light" className="flex-grow-1" onClick={() => handleOpenModal(plano)}>
                                <i className="bi bi-pencil me-2"></i>Editar
                            </Button>
                            <Button variant="light" className="az-btn-excluir" title="Apagar plano" onClick={() => handleDeletePlano(plano.id, plano.nome)}>
                                <i className="bi bi-trash3"></i>
                            </Button>
                        </div>
                    </div>
                ))}
            </div>

            <Modal show={!!apagando} onHide={() => setApagando(null)} centered>
                <Modal.Header closeButton><Modal.Title className="fs-5 fw-semibold">Apagar plano</Modal.Title></Modal.Header>
                <Modal.Body>Apagar o plano <strong>{apagando?.nome}</strong>? As lojas que usam este plano podem ser afetadas.</Modal.Body>
                <Modal.Footer>
                    <Button variant="light" onClick={() => setApagando(null)}>Cancelar</Button>
                    <Button variant="danger" className="px-4" onClick={confirmarApagar}>Apagar plano</Button>
                </Modal.Footer>
            </Modal>

            {/* MODAL CRIAR/EDITAR PLANO */}
            <Modal show={showModal} onHide={() => setShowModal(false)} centered backdrop="static" size="lg">
                <Modal.Header closeButton>
                    <Modal.Title className="fs-5 fw-semibold">{editingId ? 'Editar plano' : 'Novo plano'}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form onSubmit={handleSavePlano}>
                        <Row className="g-3">
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>Nome do Plano</Form.Label>
                                    <Form.Control required name="nome" value={formData.nome} onChange={handleChange} placeholder="Ex: Básico, Pro, VIP" className="text-uppercase" />
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>Valor Mensal (R$)</Form.Label>
                                    <InputGroup>
                                        <InputGroup.Text>R$</InputGroup.Text>
                                        <Form.Control required type="number" step="0.01" name="preco_mensal" value={formData.preco_mensal} onChange={handleChange} placeholder="0.00" />
                                    </InputGroup>
                                </Form.Group>
                            </Col>

                            <Col md={4}>
                                <Form.Group>
                                    <Form.Label>Dias de Teste</Form.Label>
                                    <InputGroup>
                                        <Form.Control required type="number" name="dias_teste" value={formData.dias_teste} onChange={handleChange} min="0" />
                                        <InputGroup.Text>Dias</InputGroup.Text>
                                    </InputGroup>
                                </Form.Group>
                            </Col>
                            <Col md={4}>
                                <Form.Group>
                                    <Form.Label>Limite de Produtos</Form.Label>
                                    <Form.Control required type="number" name="limite_produtos" value={formData.limite_produtos} onChange={handleChange} />
                                </Form.Group>
                            </Col>
                            <Col md={4}>
                                <Form.Group>
                                    <Form.Label>Limite Usuários</Form.Label>
                                    <Form.Control required type="number" name="limite_usuarios" value={formData.limite_usuarios} onChange={handleChange} min="1"/>
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>Limite de Lojas</Form.Label>
                                    <Form.Control required type="number" name="limite_lojas" value={formData.limite_lojas} onChange={handleChange} min="1"/>
                                </Form.Group>
                            </Col>
                            <Col md={6}>
                                <Form.Group>
                                    <Form.Label>Limite de Caixas PDV</Form.Label>
                                    <Form.Control required type="number" name="limite_caixas" value={formData.limite_caixas} onChange={handleChange} min="1"/>
                                </Form.Group>
                            </Col>

                            <Col md={12}>
                                <Form.Group>
                                    <Form.Label>Descrição Curta (Opcional)</Form.Label>
                                    <Form.Control as="textarea" rows={2} name="descricao" value={formData.descricao} onChange={handleChange} placeholder="Ex: O plano perfeito para lojas em crescimento." />
                                </Form.Group>
                            </Col>

                            <Col md={6} className="mt-4">
                                <Form.Check 
                                    type="switch"
                                    id="destaque-switch"
                                    name="destaque"
                                    label={<span>Destacar este plano na vitrine?</span>}
                                    checked={formData.destaque}
                                    onChange={handleChange}
                                />
                            </Col>
                            <Col md={6} className="mt-4">
                                <Form.Check 
                                    type="switch"
                                    id="ativo-switch"
                                    name="ativo"
                                    label={<span>Plano Ativo (Disponível para vendas)</span>}
                                    checked={formData.ativo}
                                    onChange={handleChange}
                                />
                            </Col>
                        </Row>

                        <div className="d-flex justify-content-end gap-2 mt-4 pt-3 border-top">
                            <Button variant="light" onClick={() => setShowModal(false)} disabled={saving} >Cancelar</Button>
                            <Button variant="primary" type="submit" disabled={saving} className="px-4">
                                {saving ? <Spinner size="sm" /> : 'Salvar Plano'}
                            </Button>
                        </div>
                    </Form>
                </Modal.Body>
            </Modal>
        </div>
    );
};

export default PlanosPage;