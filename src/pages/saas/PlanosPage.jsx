import React, { useState, useEffect } from 'react';
import { Button, Spinner, Modal } from 'react-bootstrap';
import PainelAcessos, { AcessoLinha } from '../../components/permissoes/PainelAcessos';
import api from '../../services/api'; 
import { GRUPOS_MODULOS, MODULOS_PLANO, MODELOS_PLANO, TODOS_MODULOS } from '../../services/modulosLoja';
import { toast } from 'react-toastify';

const TEXTOS_MODULOS = {
    itens: 'módulos',
    busca: 'Procurar módulo (ex.: PDV, iFood, crediário)',
    buscaRotulo: 'Procurar módulo',
    vazio: 'Nenhum módulo com',
    dicaModelo: 'O modelo marca os módulos mais usados nesse tipo de loja. Depois é só ajustar.',
};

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
        descricao: '',
        modulos: TODOS_MODULOS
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
                descricao: plano.descricao || '',
                // Plano antigo sem lista = todos os módulos liberados
                modulos: Array.isArray(plano.modulos) ? plano.modulos : TODOS_MODULOS
            });
        } else {
            setEditingId(null);
            setFormData({ nome: '', preco_mensal: '', dias_teste: 7, limite_produtos: 100, limite_usuarios: 1, limite_lojas: 1, limite_caixas: 1, destaque: false, ativo: true, descricao: '', modulos: TODOS_MODULOS });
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
                    <p className="text-muted mb-0">Preço, período de teste, limites e módulos de cada plano que as lojas podem contratar.</p>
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
                            <li><i className="bi bi-puzzle"></i><span>{!Array.isArray(plano.modulos) || plano.modulos.length === MODULOS_PLANO.length
                                ? <strong>Todos os {MODULOS_PLANO.length} módulos</strong>
                                : plano.modulos.length === 0
                                    ? 'Nenhum módulo extra'
                                    : <><strong>{plano.modulos.length}</strong> de {MODULOS_PLANO.length} módulos</>}</span></li>
                            {Array.isArray(plano.modulos) && plano.modulos.length > 0 && plano.modulos.length < MODULOS_PLANO.length && (
                                <li className="az-plano-modulos">
                                    {MODULOS_PLANO.filter(m => plano.modulos.includes(m.id)).map(m => (
                                        <span key={m.id} className="az-plano-modulo" title={m.ajuda}><i className={`bi ${m.icone}`} aria-hidden="true"></i>{m.nome}</span>
                                    ))}
                                </li>
                            )}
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
            <Modal show={showModal} onHide={() => setShowModal(false)} centered backdrop="static" size="lg" fullscreen="md-down" scrollable dialogClassName="az-cargo-modal">
                <Modal.Header closeButton>
                    <Modal.Title>{editingId ? 'Editar plano' : 'Novo plano'}</Modal.Title>
                </Modal.Header>
                <form onSubmit={handleSavePlano} className="az-cargo-form">
                    <Modal.Body className="az-plano-editor">
                        <section className="az-plano-editor__secao">
                            <h3 className="az-plano-editor__titulo"><span>1</span> Nome e preço</h3>
                            <div className="row g-3">
                                <div className="col-md-6">
                                    <label className="az-cargo-editor__campo mb-0">
                                        <span>Nome do plano</span>
                                        <input className="form-control text-uppercase" required name="nome" value={formData.nome} onChange={handleChange} placeholder="Ex.: Business, Premium" />
                                    </label>
                                </div>
                                <div className="col-6 col-md-3">
                                    <label className="az-cargo-editor__campo mb-0">
                                        <span>Preço por mês</span>
                                        <div className="input-group">
                                            <span className="input-group-text">R$</span>
                                            <input className="form-control" required type="number" step="0.01" min="0" name="preco_mensal" value={formData.preco_mensal} onChange={handleChange} placeholder="0,00" />
                                        </div>
                                    </label>
                                </div>
                                <div className="col-6 col-md-3">
                                    <label className="az-cargo-editor__campo mb-0">
                                        <span>Teste grátis</span>
                                        <div className="input-group">
                                            <input className="form-control" required type="number" min="0" name="dias_teste" value={formData.dias_teste} onChange={handleChange} />
                                            <span className="input-group-text">dias</span>
                                        </div>
                                    </label>
                                </div>
                                <div className="col-12">
                                    <label className="az-cargo-editor__campo mb-0">
                                        <span>Frase curta (opcional)</span>
                                        <textarea className="form-control" rows={2} name="descricao" value={formData.descricao} onChange={handleChange} placeholder="Ex.: Para lojas que vendem no balcão e no delivery." />
                                    </label>
                                </div>
                            </div>
                        </section>

                        <section className="az-plano-editor__secao">
                            <h3 className="az-plano-editor__titulo"><span>2</span> Limites</h3>
                            <div className="az-limites">
                                    <label className="az-limite">
                                        <span className="az-limite__icone"><i className="bi bi-box-seam"></i></span>
                                        <span className="az-limite__nome">Produtos</span>
                                        <input className="form-control" required type="number" name="limite_produtos" value={formData.limite_produtos} onChange={handleChange} min="1" />
                                    </label>
                                    <label className="az-limite">
                                        <span className="az-limite__icone"><i className="bi bi-people"></i></span>
                                        <span className="az-limite__nome">Usuários</span>
                                        <input className="form-control" required type="number" name="limite_usuarios" value={formData.limite_usuarios} onChange={handleChange} min="1" />
                                    </label>
                                    <label className="az-limite">
                                        <span className="az-limite__icone"><i className="bi bi-shop"></i></span>
                                        <span className="az-limite__nome">Lojas</span>
                                        <input className="form-control" required type="number" name="limite_lojas" value={formData.limite_lojas} onChange={handleChange} min="1" />
                                    </label>
                                    <label className="az-limite">
                                        <span className="az-limite__icone"><i className="bi bi-display"></i></span>
                                        <span className="az-limite__nome">Caixas no PDV</span>
                                        <input className="form-control" required type="number" name="limite_caixas" value={formData.limite_caixas} onChange={handleChange} min="1" />
                                    </label>
                            </div>
                            <button type="button" className={`az-acesso mt-2 ${Number(formData.limite_produtos) === 9999 ? 'is-on' : ''}`} role="switch" aria-checked={Number(formData.limite_produtos) === 9999} onClick={() => setFormData(f => ({ ...f, limite_produtos: Number(f.limite_produtos) === 9999 ? 100 : 9999 }))}>
                                <span className="az-acesso__icone"><i className="bi bi-infinity"></i></span>
                                <span className="az-acesso__texto"><span className="az-acesso__nome">Produtos ilimitados</span><span className="az-acesso__ajuda">Guarda 9999 como limite de produtos</span></span>
                                <span className="az-chave" aria-hidden="true"><span className="az-chave__bola"></span></span>
                            </button>
                        </section>

                        <section className="az-plano-editor__secao">
                            <h3 className="az-plano-editor__titulo"><span>3</span> Na vitrine</h3>
                            <div className="az-acessos__itens">
                                <AcessoLinha id="ativo" label="À venda" icon="bi-bag-check" ajuda="Aparece no site e pode ser contratado" ligado={!!formData.ativo} onToggle={() => setFormData(f => ({ ...f, ativo: !f.ativo }))} />
                                <AcessoLinha id="destaque" label="Destacar este plano" icon="bi-star" ajuda="Ganha o selo de mais escolhido na vitrine" ligado={!!formData.destaque} onToggle={() => setFormData(f => ({ ...f, destaque: !f.destaque }))} />
                            </div>
                        </section>

                        <section className="az-plano-editor__secao">
                            <h3 className="az-plano-editor__titulo"><span>4</span> Módulos incluídos</h3>
                            <PainelAcessos
                                grupos={GRUPOS_MODULOS}
                                marcados={formData.modulos}
                                onChange={(modulos) => setFormData(f => ({ ...f, modulos }))}
                                modelos={MODELOS_PLANO}
                                textos={TEXTOS_MODULOS}
                            />
                            <p className="text-muted small mt-2 mb-0">As lojas deste plano não veem no menu o que estiver desligado, e o servidor recusa o acesso. Vendas, produtos e loja virtual estão em todos os planos.</p>
                        </section>
                    </Modal.Body>
                    <Modal.Footer>
                        <button type="button" className="btn btn-light" onClick={() => setShowModal(false)} disabled={saving}>Cancelar</button>
                        <button type="submit" className="btn btn-primary px-4" disabled={saving}>
                            {saving && <Spinner size="sm" className="me-2" />}Salvar plano
                        </button>
                    </Modal.Footer>
                </form>
            </Modal>
        </div>
    );
};

export default PlanosPage;