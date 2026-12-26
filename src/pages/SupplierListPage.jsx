import React, { useState, useEffect } from 'react';
import { Modal, Form, Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../services/api';

// --- MÁSCARAS ---
const formatDocument = (value) => {
    if (!value) return '';
    const raw = value.replace(/\D/g, '');
    if (raw.length <= 11) {
        return raw.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/g, '$1.$2.$3-$4').substring(0, 14);
    }
    return raw.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/g, '$1.$2.$3/$4-$5').substring(0, 18);
};
const formatPhone = (v) => {
    const d = String(v || '').replace(/\D/g, '');
    if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
    if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
    return v || '';
};
const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'];

const FORM_VAZIO = {
    nome_loja: '', documento: '', contato_whats: '', email: '',
    responsavel: '', endereco: '', reputacao: 3, prazo_medio: '', status: 'Ativo',
    inscricao_estadual: '', uf: '', cidade: '', cep: ''
};

// Cartão de número (clicável)
const Kpi = ({ rotulo, valor, icone, ativo, onClick }) => (
    <button type="button" className={`az-forn-kpi ${ativo ? 'ativo' : ''}`} onClick={onClick}>
        <span className="az-forn-kpi-icone"><i className={`bi ${icone}`}></i></span>
        <span className="text-start">
            <span className="az-forn-kpi-rotulo">{rotulo}</span>
            <span className="az-forn-kpi-valor">{valor}</span>
        </span>
    </button>
);

const SupplierListPage = () => {
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState('Todos');

    // Produtos vinculados
    const [produtosModal, setProdutosModal] = useState(null);

    // Notas de compra
    const [notasModal, setNotasModal] = useState(null);

    // Cadastro / edição
    const [showModal, setShowModal] = useState(false);
    const [editMode, setEditMode] = useState(false);
    const [selectedId, setSelectedId] = useState(null);
    const [salvando, setSalvando] = useState(false);
    const [formData, setFormData] = useState(FORM_VAZIO);
    const setCampo = (campo, valor) => setFormData(f => ({ ...f, [campo]: valor }));

    // Exclusão
    const [excluir, setExcluir] = useState(null);

    const fetchSuppliers = async () => {
        try {
            setLoading(true);
            const { data } = await api.get('/fornecedores');
            setSuppliers(data);
        } catch (error) {
            toast.error('Erro ao carregar os fornecedores.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchSuppliers(); }, []);

    const handleViewProducts = async (supplier = null) => {
        setProdutosModal({ nome: supplier ? supplier.nome_loja : 'Todos os fornecedores', carregando: true, lista: [] });
        try {
            const { data } = await api.get('/produtos');
            const lista = supplier
                ? data.filter(p => p.id_fornecedor === supplier.id_fornecedor)
                : data.filter(p => p.id_fornecedor !== null && p.id_fornecedor !== undefined);
            setProdutosModal({ nome: supplier ? supplier.nome_loja : 'Todos os fornecedores', lista });
        } catch (error) {
            setProdutosModal(null);
            toast.error('Erro ao buscar os produtos vinculados.');
        }
    };

    const handleViewNotas = async (supplier) => {
        setNotasModal({ nome: supplier.nome_loja, carregando: true });
        try {
            const { data } = await api.get(`/fornecedores/${supplier.id_fornecedor}/notas`);
            setNotasModal({ nome: supplier.nome_loja, ...data });
        } catch (error) {
            setNotasModal(null);
            toast.error(error.response?.data?.message || 'Erro ao buscar as notas.');
        }
    };

    const handleOpenModal = (supplier = null) => {
        if (supplier) {
            setEditMode(true);
            setSelectedId(supplier.id_fornecedor);
            setFormData({
                nome_loja: supplier.nome_loja,
                documento: formatDocument(supplier.documento || ''),
                contato_whats: supplier.contato_whats || '',
                email: supplier.email || '',
                responsavel: supplier.responsavel || '',
                endereco: supplier.endereco || '',
                reputacao: supplier.reputacao || 3,
                prazo_medio: supplier.prazo_medio || '',
                status: supplier.status || 'Ativo',
                inscricao_estadual: supplier.inscricao_estadual || '',
                uf: supplier.uf || '',
                cidade: supplier.cidade || '',
                cep: supplier.cep || ''
            });
        } else {
            setEditMode(false);
            setSelectedId(null);
            setFormData(FORM_VAZIO);
        }
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const dataToSubmit = { ...formData, documento: formData.documento.replace(/\D/g, '') };
        setSalvando(true);
        try {
            if (editMode) {
                await api.put(`/fornecedores/${selectedId}`, dataToSubmit);
                toast.success('Fornecedor atualizado.');
            } else {
                await api.post('/fornecedores', dataToSubmit);
                toast.success('Fornecedor cadastrado.');
            }
            setShowModal(false);
            fetchSuppliers();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Erro ao salvar o fornecedor.');
        } finally {
            setSalvando(false);
        }
    };

    const confirmarExclusao = async () => {
        if (!excluir) return;
        try {
            await api.delete(`/fornecedores/${excluir.id_fornecedor}`);
            toast.success('Fornecedor excluído.');
            fetchSuppliers();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Não foi possível excluir o fornecedor.');
        } finally {
            setExcluir(null);
        }
    };

    const filteredSuppliers = suppliers.filter(s => {
        const search = searchTerm.toLowerCase();
        const docRaw = s.documento ? s.documento.replace(/\D/g, '') : '';
        const searchRaw = search.replace(/\D/g, '');
        const matchesSearch = s.nome_loja.toLowerCase().includes(search) || (searchRaw !== '' && docRaw.includes(searchRaw));
        const matchesCard = filterStatus === 'Todos' ? true : s.status === filterStatus;
        return matchesSearch && matchesCard;
    });

    const totalProdutos = suppliers.reduce((acc, s) => acc + (s._count?.produtos || 0), 0);
    const totalNotas = suppliers.reduce((acc, s) => acc + (s._count?.notas_fiscais || 0), 0);
    const incompletos = suppliers.filter(s => s.documento && !s.uf).length;

    return (
        <div className="container-fluid mt-3 pb-5">
            {/* Cabeçalho */}
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
                <div>
                    <h4 className="fw-bold mb-1">Fornecedores</h4>
                    <p className="text-muted mb-0">Cadastro dos seus fornecedores, produtos vinculados e notas de compra.</p>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => handleOpenModal()}>
                    <i className="bi bi-plus-lg me-2"></i>Novo fornecedor
                </button>
            </div>

            {/* Números */}
            <div className="az-forn-kpis mb-4">
                <Kpi rotulo="Fornecedores" valor={suppliers.length} icone="bi-buildings" ativo={filterStatus === 'Todos'} onClick={() => setFilterStatus('Todos')} />
                <Kpi rotulo="Ativos" valor={suppliers.filter(s => s.status === 'Ativo').length} icone="bi-check2-circle" ativo={filterStatus === 'Ativo'} onClick={() => setFilterStatus('Ativo')} />
                <Kpi rotulo="Produtos vinculados" valor={totalProdutos} icone="bi-box-seam" onClick={() => handleViewProducts(null)} />
                <Kpi rotulo="Notas de compra" valor={totalNotas} icone="bi-receipt" onClick={() => setFilterStatus('Todos')} />
            </div>

            {incompletos > 0 && (
                <div className="az-saude-aviso small mb-3">
                    <i className="bi bi-exclamation-triangle me-2"></i>
                    {incompletos} fornecedor(es) sem UF e Inscrição Estadual. Esses dados são preenchidos sozinhos ao lançar uma nota de compra (XML), ou você pode completar na ficha.
                </div>
            )}

            {/* Lista */}
            <div className="az-saude-card p-0 overflow-hidden">
                <div className="d-flex flex-wrap gap-2 align-items-center p-3 border-bottom" style={{ borderColor: 'var(--az-border)' }}>
                    <div className="az-forn-busca flex-grow-1">
                        <i className="bi bi-search"></i>
                        <Form.Control value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Buscar por nome, CPF ou CNPJ" />
                    </div>
                    <div className="btn-group" role="group" aria-label="Filtrar por status">
                        {['Todos', 'Ativo', 'Suspenso'].map(st => (
                            <button key={st} type="button" className={`btn ${filterStatus === st ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setFilterStatus(st)}>
                                {st === 'Todos' ? 'Todos' : st === 'Ativo' ? 'Ativos' : 'Suspensos'}
                            </button>
                        ))}
                    </div>
                </div>

                {loading ? (
                    <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
                ) : filteredSuppliers.length === 0 ? (
                    <div className="text-center py-5 px-3" style={{ color: 'var(--az-text-2)' }}>
                        <i className="bi bi-truck fs-1 d-block mb-2 opacity-50"></i>
                        {suppliers.length === 0 ? 'Nenhum fornecedor cadastrado ainda.' : 'Nenhum fornecedor encontrado com esse filtro.'}
                    </div>
                ) : (
                    <div className="table-responsive">
                        <table className="table align-middle mb-0 az-forn-tabela">
                            <thead>
                                <tr>
                                    <th className="ps-3">Fornecedor</th>
                                    <th>Contato</th>
                                    <th className="text-center">Produtos</th>
                                    <th className="text-center">Notas</th>
                                    <th>Avaliação</th>
                                    <th>Status</th>
                                    <th className="text-end pe-3">Ações</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredSuppliers.map(s => (
                                    <tr key={s.id_fornecedor}>
                                        <td className="ps-3">
                                            <div className="d-flex align-items-center gap-2">
                                                <span className="az-forn-avatar">{s.nome_loja.charAt(0).toUpperCase()}</span>
                                                <div className="min-w-0">
                                                    <div className="fw-semibold text-truncate" style={{ maxWidth: 260 }}>{s.nome_loja}</div>
                                                    <div className="small" style={{ color: 'var(--az-text-2)' }}>
                                                        {formatDocument(s.documento) || 'Sem documento'}
                                                        {s.uf && ` · ${s.cidade ? `${s.cidade}/` : ''}${s.uf}`}
                                                    </div>
                                                    {!s.uf && s.documento && (
                                                        <div className="small" style={{ color: 'var(--az-warning)' }}>Dados fiscais incompletos</div>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td>
                                            <div className="text-truncate" style={{ maxWidth: 200 }}>{s.responsavel || '—'}</div>
                                            {s.contato_whats ? (
                                                <a className="small text-decoration-none" href={`https://wa.me/55${s.contato_whats.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">
                                                    <i className="bi bi-whatsapp me-1"></i>{formatPhone(s.contato_whats)}
                                                </a>
                                            ) : (
                                                <div className="small" style={{ color: 'var(--az-text-3)' }}>{s.email || 'Sem contato'}</div>
                                            )}
                                        </td>
                                        <td className="text-center">
                                            <button type="button" className="btn btn-link btn-sm p-0 fw-semibold" onClick={() => handleViewProducts(s)}>
                                                {s._count?.produtos || 0}
                                            </button>
                                        </td>
                                        <td className="text-center">
                                            <button type="button" className="btn btn-link btn-sm p-0 fw-semibold" onClick={() => handleViewNotas(s)}>
                                                {s._count?.notas_fiscais || 0}
                                            </button>
                                        </td>
                                        <td>
                                            <span className="az-forn-estrelas" title={`${s.reputacao || 0} de 5`}>
                                                {Array.from({ length: 5 }).map((_, i) => (
                                                    <i key={i} className={`bi ${i < (s.reputacao || 0) ? 'bi-star-fill' : 'bi-star'}`}></i>
                                                ))}
                                            </span>
                                            {s.prazo_medio ? <div className="small" style={{ color: 'var(--az-text-2)' }}>Entrega em {s.prazo_medio} dia(s)</div> : null}
                                        </td>
                                        <td>
                                            <span className={`az-forn-status ${s.status === 'Ativo' ? 'ok' : 'off'}`}>{s.status === 'Ativo' ? 'Ativo' : 'Suspenso'}</span>
                                        </td>
                                        <td className="text-end pe-3 text-nowrap">
                                            <button type="button" className="btn btn-light btn-sm me-1" title="Editar" onClick={() => handleOpenModal(s)}>
                                                <i className="bi bi-pencil"></i>
                                            </button>
                                            <button type="button" className="btn btn-light btn-sm text-danger" title="Excluir" onClick={() => setExcluir(s)}>
                                                <i className="bi bi-trash"></i>
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Produtos vinculados */}
            <Modal show={!!produtosModal} onHide={() => setProdutosModal(null)} centered size="lg">
                <Modal.Header closeButton>
                    <Modal.Title className="h5 fw-bold">Produtos vinculados · {produtosModal?.nome}</Modal.Title>
                </Modal.Header>
                <Modal.Body className="p-0" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
                    {produtosModal?.carregando ? (
                        <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
                    ) : !produtosModal?.lista?.length ? (
                        <div className="text-center py-5" style={{ color: 'var(--az-text-2)' }}>Nenhum produto ligado a este fornecedor.</div>
                    ) : (
                        <table className="table align-middle mb-0">
                            <tbody>
                                {produtosModal.lista.map(p => (
                                    <tr key={p.id_produto}>
                                        <td className="ps-3" style={{ width: 56 }}>
                                            <img src={p.imagem_url || 'https://placehold.co/40?text=Img'} alt="" className="rounded" style={{ width: 40, height: 40, objectFit: 'cover' }} />
                                        </td>
                                        <td className="fw-medium">{p.nome}</td>
                                        <td className="text-end pe-3 fw-semibold">{brl(p.preco)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </Modal.Body>
            </Modal>

            {/* Notas de compra */}
            <Modal show={!!notasModal} onHide={() => setNotasModal(null)} centered size="lg">
                <Modal.Header closeButton>
                    <Modal.Title className="h5 fw-bold">Notas de compra · {notasModal?.nome}</Modal.Title>
                </Modal.Header>
                <Modal.Body className="p-0">
                    {notasModal?.carregando ? (
                        <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
                    ) : !notasModal?.notas?.length ? (
                        <div className="text-center py-5 px-4" style={{ color: 'var(--az-text-2)' }}>
                            Nenhuma nota de compra lançada. Lance em Produtos e Estoque → Entrada de Notas (XML).
                        </div>
                    ) : (
                        <div className="table-responsive">
                            <table className="table table-sm align-middle mb-0">
                                <thead><tr><th className="ps-3">Emissão</th><th>Nota</th><th>Chave de acesso</th><th className="text-center">Itens</th><th className="text-end pe-3">Valor</th></tr></thead>
                                <tbody>
                                    {notasModal.notas.map(n => (
                                        <tr key={n.id_nota}>
                                            <td className="ps-3">{n.data_emissao ? new Date(n.data_emissao).toLocaleDateString('pt-BR') : '-'}</td>
                                            <td>{n.numero_nota}/{n.serie}</td>
                                            <td className="font-monospace small text-break">{n.chave_acesso || '-'}</td>
                                            <td className="text-center">{n._count?.itens || 0}</td>
                                            <td className="text-end pe-3 fw-semibold">{brl(n.valor_total)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </Modal.Body>
                {notasModal?.notas?.length > 0 && (
                    <Modal.Footer className="d-flex justify-content-between">
                        <span className="small" style={{ color: 'var(--az-text-2)' }}>{notasModal.quantidade} nota(s)</span>
                        <span>Total comprado: <strong>{brl(notasModal.total_comprado)}</strong></span>
                    </Modal.Footer>
                )}
            </Modal>

            {/* Confirmar exclusão */}
            <Modal show={!!excluir} onHide={() => setExcluir(null)} centered>
                <Modal.Header closeButton>
                    <Modal.Title className="h5 fw-bold">Excluir fornecedor</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    Excluir <strong>{excluir?.nome_loja}</strong>? Se ele tiver notas de compra ou produtos ligados, a exclusão não é permitida: mude o status para Suspenso.
                </Modal.Body>
                <Modal.Footer>
                    <button type="button" className="btn btn-light" onClick={() => setExcluir(null)}>Cancelar</button>
                    <button type="button" className="btn btn-danger" onClick={confirmarExclusao}>Excluir</button>
                </Modal.Footer>
            </Modal>

            {/* Cadastro / edição */}
            <Modal show={showModal} onHide={() => setShowModal(false)} centered size="lg">
                <Form onSubmit={handleSubmit}>
                    <Modal.Header closeButton>
                        <Modal.Title className="h5 fw-bold">{editMode ? 'Editar fornecedor' : 'Novo fornecedor'}</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        <div className="az-forn-secao">Identificação</div>
                        <div className="row g-3 mb-4">
                            <div className="col-md-7">
                                <Form.Label className="small fw-semibold">Razão social ou nome</Form.Label>
                                <Form.Control required value={formData.nome_loja} onChange={(e) => setCampo('nome_loja', e.target.value)} placeholder="Nome da empresa" />
                            </div>
                            <div className="col-md-5">
                                <Form.Label className="small fw-semibold">CPF ou CNPJ</Form.Label>
                                <Form.Control required value={formData.documento} onChange={(e) => setCampo('documento', formatDocument(e.target.value))} placeholder="00.000.000/0000-00" inputMode="numeric" />
                            </div>
                        </div>

                        <div className="az-forn-secao">Dados fiscais</div>
                        <div className="small mb-2" style={{ color: 'var(--az-text-2)' }}>Preenchidos sozinhos ao lançar uma nota de compra (XML) deste fornecedor.</div>
                        <div className="row g-3 mb-4">
                            <div className="col-md-4">
                                <Form.Label className="small fw-semibold">Inscrição Estadual</Form.Label>
                                <Form.Control value={formData.inscricao_estadual} onChange={(e) => setCampo('inscricao_estadual', e.target.value)} placeholder="Números ou ISENTO" />
                            </div>
                            <div className="col-md-2">
                                <Form.Label className="small fw-semibold">UF</Form.Label>
                                <Form.Select value={formData.uf} onChange={(e) => setCampo('uf', e.target.value)}>
                                    <option value="">--</option>
                                    {UFS.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                                </Form.Select>
                            </div>
                            <div className="col-md-4">
                                <Form.Label className="small fw-semibold">Cidade</Form.Label>
                                <Form.Control value={formData.cidade} onChange={(e) => setCampo('cidade', e.target.value)} />
                            </div>
                            <div className="col-md-2">
                                <Form.Label className="small fw-semibold">CEP</Form.Label>
                                <Form.Control value={formData.cep} onChange={(e) => setCampo('cep', e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="00000000" inputMode="numeric" />
                            </div>
                            <div className="col-12">
                                <Form.Label className="small fw-semibold">Endereço</Form.Label>
                                <Form.Control value={formData.endereco} onChange={(e) => setCampo('endereco', e.target.value)} placeholder="Rua, número, bairro" />
                            </div>
                        </div>

                        <div className="az-forn-secao">Contato</div>
                        <div className="row g-3 mb-4">
                            <div className="col-md-4">
                                <Form.Label className="small fw-semibold">WhatsApp</Form.Label>
                                <Form.Control value={formData.contato_whats} onChange={(e) => setCampo('contato_whats', e.target.value)} placeholder="DDD + número" inputMode="tel" />
                            </div>
                            <div className="col-md-4">
                                <Form.Label className="small fw-semibold">E-mail</Form.Label>
                                <Form.Control type="email" value={formData.email} onChange={(e) => setCampo('email', e.target.value)} placeholder="email@empresa.com" />
                            </div>
                            <div className="col-md-4">
                                <Form.Label className="small fw-semibold">Pessoa de contato</Form.Label>
                                <Form.Control value={formData.responsavel} onChange={(e) => setCampo('responsavel', e.target.value)} />
                            </div>
                        </div>

                        <div className="az-forn-secao">Situação</div>
                        <div className="row g-3">
                            <div className="col-md-4">
                                <Form.Label className="small fw-semibold">Status</Form.Label>
                                <Form.Select value={formData.status} onChange={(e) => setCampo('status', e.target.value)}>
                                    <option value="Ativo">Ativo</option>
                                    <option value="Suspenso">Suspenso</option>
                                </Form.Select>
                            </div>
                            <div className="col-md-4">
                                <Form.Label className="small fw-semibold">Avaliação</Form.Label>
                                <Form.Select value={formData.reputacao} onChange={(e) => setCampo('reputacao', Number(e.target.value))}>
                                    {[1, 2, 3, 4, 5].map(v => <option key={v} value={v}>{v} estrela{v > 1 ? 's' : ''}</option>)}
                                </Form.Select>
                            </div>
                            <div className="col-md-4">
                                <Form.Label className="small fw-semibold">Prazo médio de entrega (dias)</Form.Label>
                                <Form.Control type="number" min="0" value={formData.prazo_medio} onChange={(e) => setCampo('prazo_medio', e.target.value)} />
                            </div>
                        </div>
                    </Modal.Body>
                    <Modal.Footer>
                        <button type="button" className="btn btn-light" onClick={() => setShowModal(false)}>Cancelar</button>
                        <button type="submit" className="btn btn-primary" disabled={salvando}>
                            {salvando ? <Spinner size="sm" animation="border" /> : editMode ? 'Salvar alterações' : 'Cadastrar fornecedor'}
                        </button>
                    </Modal.Footer>
                </Form>
            </Modal>
        </div>
    );
};

export default SupplierListPage;
