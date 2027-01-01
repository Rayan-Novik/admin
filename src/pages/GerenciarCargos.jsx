import React, { useState, useEffect } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../services/api';

import PainelAcessos, { IconeGrupo } from '../components/permissoes/PainelAcessos';
import AppGestorPermissoes from '../components/permissoes/AppGestorPermissoes';
import { GESTOR_IDS } from '../components/permissoes/appGestorModulos';

// 🟢 PERMISSÕES FOCADAS NA OPERAÇÃO + CONFIGURAÇÕES DA LOJA
const PERMISSOES_AGRUPADAS = [
    {
        categoria: 'Módulos do PDV Caixa (Desktop)',
        icone: 'bi-pc-display',
        itens: [
            { id: 'PDV_ACCESS', label: 'Acessar Caixa / PDV', icon: 'bi-pc-display' },
            { id: 'PDV_MESAS', label: 'Operar Mesas & Comandas', icon: 'bi-grid-3x3-gap' },
            { id: 'PDV_SALAO', label: 'Gerenciar Ambientes do Salão', icon: 'bi-diagram-3' },
            { id: 'PDV_AGENDA', label: 'Visualizar e Operar Agenda', icon: 'bi-calendar-check' },
            { id: 'PDV_VENDAS', label: 'Histórico de Vendas do Caixa', icon: 'bi-clock-history' },
            { id: 'PDV_ENTREGAS_MAPA', label: 'Visualizar Mapa de Entregas no PDV Desktop', icon: 'bi-geo-alt' },
            { id: 'PDV_CONFIG', label: 'Acessar Configurações do Caixa (F10)', icon: 'bi-gear' },
            { id: 'PDV_SANGRIA_SUPRIMENTO', label: 'Realizar Sangria e Suprimento', icon: 'bi-cash-stack' },
            { id: 'PDV_CANCELAR_CUPOM', label: 'Cancelar Venda ou Cupom Fiscal', icon: 'bi-x-circle' }
        ]
    },
    {
        categoria: 'Vendas & Pedidos',
        icone: 'bi-cart-check',
        itens: [
            { id: 'PEDIDOS_VIEW', label: 'Visualizar Pedidos Online', icon: 'bi-receipt' },
            { id: 'PEDIDOS_MANAGE', label: 'Despachar / Editar Status de Pedidos', icon: 'bi-truck' },
            { id: 'PEDIDOS_CRIAR', label: 'Criar pedidos (vendedor)', icon: 'bi-cart-plus' },
            { id: 'PEDIDOS_EDITAR', label: 'Editar pedidos abertos (ainda pendentes e sem pagamento)', icon: 'bi-pencil' },
            { id: 'PEDIDOS_TODOS', label: 'Ver e editar pedidos de todos os vendedores', icon: 'bi-people' },
            { id: 'PEDIDOS_RECEBER', label: 'Marcar pedido como pago', icon: 'bi-cash-coin' },
            { id: 'CLIENTES_MANAGE', label: 'Gerenciar Clientes', icon: 'bi-person-vcard' }
        ]
    },
    {
        categoria: 'Notas fiscais',
        icone: 'bi-receipt',
        itens: [
            { id: 'FISCAL_EMITIR', label: 'Emitir notas fiscais (NF-e, NFS-e, crédito e débito)', icon: 'bi-receipt', ajuda: 'A NFC-e do caixa continua saindo sozinha na venda.' },
            { id: 'FISCAL_CANCELAR', label: 'Cancelar, corrigir e inutilizar notas', icon: 'bi-x-octagon' },
            { id: 'FISCAL_MANAGE', label: 'Configurar o fiscal (certificado, séries, tributação)', icon: 'bi-gear' }
        ]
    },
    {
        categoria: 'Logística & Entregas',
        icone: 'bi-geo-alt',
        itens: [
            { id: 'ENTREGAS_MAPA_VIEW', label: 'Visualizar Mapa de Entregas & Radar de Motoboys', icon: 'bi-map' },
            { id: 'DRIVER_APP_ACCESS', label: 'Acesso ao Aplicativo do Entregador (App Mobile)', icon: 'bi-phone' }
        ]
    },
    {
        categoria: 'Ifood',
        icone: '/images/ifood-logo-0.png',
        itens: [
            { id: 'IFOOD_VIEW', label: 'Visualizar Pedidos do Ifood', icon: 'bi-receipt' },
            { id: 'IFOOD_SEND', label: 'Enviar Mensagens no Ifood', icon: 'bi-send' },
            { id: 'IFOOD_MANAGE', label: 'Administrar Pedidos & Produtos Ifood', icon: 'bi-truck' }
        ]
    },
    {
        categoria: 'Produtos & Estoque',
        icone: 'bi-box-seam',
        itens: [
            { id: 'PRODUTOS_VIEW', label: 'Visualizar Lista de Produtos', icon: 'bi-eye' },
            { id: 'PRODUTOS_MANAGE', label: 'Criar / Editar / Excluir Produtos', icon: 'bi-pencil-square' },
            { id: 'ESTOQUE_MANAGE', label: 'Gerenciar Estoque e Fornecedores', icon: 'bi-boxes' },
            { id: 'AVALIACOES_MANAGE', label: 'Gerenciar Avaliações de Clientes', icon: 'bi-star-half' }
        ]
    },
    {
        categoria: 'Marketing & Vitrine',
        icone: 'bi-megaphone',
        itens: [
            { id: 'MARKETING_VIEW', label: 'Visualizar Campanhas e Resultados', icon: 'bi-bar-chart' },
            { id: 'MARKETING_MANAGE', label: 'Criar e Gerenciar Campanhas', icon: 'bi-badge-ad' }
        ]
    },
    {
        categoria: 'Caixa & Relatórios',
        icone: 'bi-graph-up-arrow',
        itens: [
            { id: 'DASHBOARD_VIEW', label: 'Visualizar Dashboard Principal', icon: 'bi-speedometer2' },
            { id: 'RELATORIOS_VIEW', label: 'Visualizar Relatórios e Faturamento', icon: 'bi-pie-chart' },
            { id: 'FINANCEIRO_MANAGE', label: 'Fazer Sangria/Suprimento no Caixa', icon: 'bi-cash-coin' }
        ]
    },
    {
        categoria: 'Administrativo & Financeiro',
        icone: 'bi-briefcase',
        itens: [
            { id: 'FINANCEIRO_VIEW', label: 'Acessar Auditoria Financeira', icon: 'bi-file-earmark-ruled' },
            { id: 'CONTAS_MANAGE', label: 'Gerenciar Contas Pagar/Receber', icon: 'bi-bank' },
            { id: 'EQUIPE_VIEW', label: 'Visualizar Equipe e Cargos', icon: 'bi-person-badge' },
            { id: 'EQUIPE_MANAGE', label: 'Gerenciar Usuários e Permissões', icon: 'bi-people' }
        ]
    },
    {
        categoria: 'Configurações da Loja',
        icone: 'bi-gear',
        itens: [
            { id: 'CONFIG_APARENCIA', label: 'Aparência da Loja', icon: 'bi-palette' },
            { id: 'CONFIG_DOMINIO', label: 'Domínio Próprio', icon: 'bi-globe' },
            { id: 'CONFIG_UNIDADES', label: 'Unidades Físicas', icon: 'bi-shop-window' },
            { id: 'CONFIG_ENVIO', label: 'Regras de Envio', icon: 'bi-truck-flatbed' },
            { id: 'CONFIG_PIX', label: 'Desconto Pix', icon: 'bi-lightning-charge' },
            { id: 'CONFIG_EMAIL', label: 'Servidor de E-mail', icon: 'bi-envelope' }
        ]
    },
    {
        categoria: 'Atendimento & WhatsApp',
        icone: 'bi-whatsapp',
        itens: [
            { id: 'WHATSAPP_VIEW', label: 'Visualizar Conversas do WhatsApp', icon: 'bi-chat-left-dots' },
            { id: 'WHATSAPP_SEND', label: 'Enviar Mensagens no WhatsApp', icon: 'bi-send' },
            { id: 'WHATSAPP_MANAGE', label: 'Administrar Integração do WhatsApp', icon: 'bi-sliders' }
        ]
    },
    {
        categoria: 'Integrações & API',
        icone: 'bi-braces',
        itens: [
            { id: 'CONFIG_GATEWAYS', label: 'Configurar Gateways de Pagamento', icon: 'bi-credit-card' },
            { id: 'CONFIG_INTEGRATIONS', label: 'Gerenciar Chaves de API e Webhooks', icon: 'bi-code-slash' }
        ]
    }
];

const MODELOS_CARGO = [
    { id: 'caixa', nome: 'Caixa', icone: 'bi-pc-display', ajuda: 'Vende no caixa, faz sangria e cadastra cliente', ids: ['PDV_ACCESS', 'PDV_VENDAS', 'PDV_MESAS', 'PDV_SANGRIA_SUPRIMENTO', 'CLIENTES_MANAGE', 'PEDIDOS_VIEW'] },
    { id: 'garcom', nome: 'Garçom', icone: 'bi-cup-hot', ajuda: 'Abre e lança pedidos nas mesas', ids: ['PDV_MESAS', 'PDV_AGENDA', 'PEDIDOS_VIEW'] },
    { id: 'entregador', nome: 'Entregador', icone: 'bi-bicycle', ajuda: 'Usa o app do entregador', ids: ['DRIVER_APP_ACCESS', 'PEDIDOS_VIEW'] },
    { id: 'estoque', nome: 'Estoquista', icone: 'bi-boxes', ajuda: 'Cuida de produtos, estoque e fornecedores', ids: ['PRODUTOS_VIEW', 'PRODUTOS_MANAGE', 'ESTOQUE_MANAGE'] },
    { id: 'atendente', nome: 'Atendente', icone: 'bi-headset', ajuda: 'Pedidos online, clientes e WhatsApp', ids: ['PEDIDOS_VIEW', 'PEDIDOS_MANAGE', 'CLIENTES_MANAGE', 'WHATSAPP_VIEW', 'WHATSAPP_SEND', 'IFOOD_VIEW', 'IFOOD_SEND', 'ENTREGAS_MAPA_VIEW'] },
    { id: 'gerente', nome: 'Gerente', icone: 'bi-briefcase', ajuda: 'Tudo da operação, sem configurações da loja', ids: PERMISSOES_AGRUPADAS.flatMap(g => g.itens.map(i => i.id)).filter(id => !id.startsWith('CONFIG_') && !['EQUIPE_MANAGE', 'WHATSAPP_MANAGE', 'IFOOD_MANAGE', 'FISCAL_MANAGE'].includes(id)) }
];

const TODAS_PERMISSOES = PERMISSOES_AGRUPADAS.flatMap(grupo => grupo.itens.map(item => item.id));

const GerenciarCargos = () => {
    // ==============================================================
    // LÓGICA DE PERMISSÕES 100% BLINDADA
    // ==============================================================
    const rawUser = localStorage.getItem('adminInfo') || localStorage.getItem('tenant') || localStorage.getItem('user') || localStorage.getItem('usuario') || '{}';
    let dadosUser = {};
    try {
        dadosUser = JSON.parse(rawUser);
        if (dadosUser.user) dadosUser = { ...dadosUser, ...dadosUser.user };
    } catch (e) { }

    const roleUpper = String(dadosUser.role || '').toUpperCase();

    const isDono = !dadosUser.role ||
        roleUpper === 'PROPRIETÁRIO' ||
        roleUpper === 'DONO' ||
        roleUpper === 'ADMIN' ||
        dadosUser.isAdmin === true;

    let permissoesUsuario = [];
    if (Array.isArray(dadosUser.permissoes)) permissoesUsuario = dadosUser.permissoes;
    else if (dadosUser.cargo && Array.isArray(dadosUser.cargo.permissoes)) permissoesUsuario = dadosUser.cargo.permissoes;

    const podeVer = isDono || permissoesUsuario.includes('EQUIPE_VIEW') || permissoesUsuario.includes('EQUIPE_MANAGE');
    const podeEditar = isDono || permissoesUsuario.includes('EQUIPE_MANAGE');

    // ==============================================================
    // ESTADOS
    // ==============================================================
    const [cargos, setCargos] = useState([]);
    const [loading, setLoading] = useState(true);

    const [showModal, setShowModal] = useState(false);
    const [saving, setSaving] = useState(false);
    const [apagando, setApagando] = useState(null);
    const [aba, setAba] = useState(() => (new URLSearchParams(window.location.search).get('aba') === 'app-gestor' ? 'app' : 'painel'));
    const trocarAba = (nova) => {
        setAba(nova);
        const url = new URL(window.location.href);
        if (nova === 'app') url.searchParams.set('aba', 'app-gestor'); else url.searchParams.delete('aba');
        window.history.replaceState(null, '', url);
    };
    const [formData, setFormData] = useState({
        id_cargo: null,
        nome: '',
        descricao: '',
        permissoes: [],
        ativo: true
    });

    const fetchCargos = async () => {
        if (!podeVer) return;
        setLoading(true);
        try {
            const { data } = await api.get('/cargos');

            // 🟢 CRIA O CARGO "DONO" FAKE E JOGA NO TOPO DA LISTA
            const cargoDonoMaster = {
                id_cargo: 'master_dono',
                nome: 'Dono / Proprietário',
                descricao: 'Acesso total e irrestrito ao sistema.',
                permissoes: TODAS_PERMISSOES,
                ativo: true,
                _count: { funcionarios: '∞' }
            };

            setCargos([cargoDonoMaster, ...data]);
        } catch (error) {
            toast.error('Erro ao carregar os cargos.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCargos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleCreateClick = () => {
        if (!podeEditar) return;
        setFormData({ id_cargo: null, nome: '', descricao: '', permissoes: [], ativo: true });
        setShowModal(true);
    };

    const handleEditClick = (cargo) => {
        if (!podeEditar) return;
        if (cargo.id_cargo === 'master_dono') {
            toast.info('O cargo de Proprietário não pode ser modificado.');
            return;
        }

        setFormData({
            id_cargo: cargo.id_cargo,
            nome: cargo.nome,
            descricao: cargo.descricao || '',
            permissoes: cargo.permissoes || [],
            ativo: cargo.ativo
        });
        setShowModal(true);
    };

    const handleDeleteClick = async (id) => {
        if (!podeEditar) return;
        if (id === 'master_dono') return; 

        try {
            await api.delete(`/cargos/${id}`);
            toast.success('Cargo excluído com sucesso!');
            fetchCargos();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Erro ao excluir cargo.');
        }
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!podeEditar) return;
        
        setSaving(true);
        try {
            if (formData.id_cargo && formData.id_cargo !== 'master_dono') {
                await api.put(`/cargos/${formData.id_cargo}`, formData);
                toast.success('Cargo atualizado!');
            } else {
                await api.post('/cargos', formData);
                toast.success('Cargo criado com sucesso!');
            }
            setShowModal(false);
            fetchCargos();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Erro ao salvar cargo.');
        } finally {
            setSaving(false);
        }
    };

    // 🛑 BLOQUEIO PARA QUEM NÃO PODE VER A TELA
    if (!podeVer) {
        return (
            <div className="d-flex justify-content-center pt-5 mt-5">
                <div className="bg-danger bg-opacity-10 text-danger p-4 rounded-4 text-center border border-danger border-opacity-25 shadow-sm">
                    <i className="bi bi-shield-lock-fill display-4 mb-3 d-block"></i>
                    <h4 className="fw-bold">Acesso Negado</h4>
                    <p className="mb-0">Você não tem permissão para visualizar este setor.</p>
                </div>
            </div>
        );
    }

    const totalAcessos = TODAS_PERMISSOES.length;
    const resumoGrupos = (perms) => PERMISSOES_AGRUPADAS
        .map(g => ({ g, n: g.itens.filter(i => perms.includes(i.id)).length }))
        .filter(x => x.n > 0);

    return (
        <div className="az-cargos">
            <div className="az-cargos__topo">
                <div>
                    <h1 className="az-cargos__titulo">Cargos e permissões</h1>
                    <p className="az-cargos__sub">
                        {podeEditar
                            ? 'Cada cargo diz o que a pessoa pode ver e fazer na loja. Depois, em Usuários, você coloca cada funcionário num cargo.'
                            : 'Os cargos da equipe e o que cada um pode acessar.'}
                    </p>
                </div>
                <div className="d-flex gap-2">
                    <button type="button" className="btn btn-light" onClick={fetchCargos} disabled={loading} title="Atualizar" aria-label="Atualizar lista">
                        <i className={`bi bi-arrow-clockwise ${loading ? 'az-girando' : ''}`}></i>
                    </button>
                    {podeEditar && aba === 'painel' && (
                        <button type="button" className="btn btn-primary px-4" onClick={handleCreateClick}>
                            <i className="bi bi-plus-lg me-2"></i>Novo cargo
                        </button>
                    )}
                </div>
            </div>

            <div className="az-segment az-cargos__abas" role="tablist">
                <button type="button" role="tab" aria-selected={aba === 'painel'} className={aba === 'painel' ? 'on' : ''} onClick={() => trocarAba('painel')}>
                    <i className="bi bi-display"></i> Cargos do painel
                </button>
                <button type="button" role="tab" aria-selected={aba === 'app'} className={aba === 'app' ? 'on' : ''} onClick={() => trocarAba('app')}>
                    <i className="bi bi-phone"></i> App Gestor (celular)
                </button>
            </div>

            {aba === 'app' && !loading && <AppGestorPermissoes cargos={cargos} podeEditar={podeEditar} onSalvo={fetchCargos} />}

            {aba === 'painel' && (loading ? (
                <div className="az-cargos__carregando"><Spinner animation="border" /> Carregando cargos…</div>
            ) : (
                <div className="az-cargos__grade">
                    {cargos.map((cargo) => {
                        const isMaster = cargo.id_cargo === 'master_dono';
                        const perms = cargo.permissoes || [];
                        const n = isMaster ? totalAcessos : perms.filter(p => TODAS_PERMISSOES.includes(p)).length;
                        const pct = Math.round((n / totalAcessos) * 100);
                        const grupos = isMaster ? [] : resumoGrupos(perms);
                        return (
                            <article key={cargo.id_cargo} className={`az-cargo ${isMaster ? 'is-dono' : ''} ${cargo.ativo === false ? 'is-off' : ''}`}>
                                <div className="az-cargo__topo">
                                    <span className="az-cargo__icone"><i className={`bi ${isMaster ? 'bi-star-fill' : 'bi-person-badge'}`}></i></span>
                                    <div className="min-w-0 flex-grow-1">
                                        <h2 className="az-cargo__nome">{cargo.nome}</h2>
                                        <p className="az-cargo__desc">{cargo.descricao || 'Sem descrição'}</p>
                                    </div>
                                </div>

                                <div className="az-cargo__numeros">
                                    <span><i className="bi bi-people-fill"></i> {isMaster ? 'Dono da loja' : `${cargo._count?.funcionarios || 0} pessoa(s)`}</span>
                                    <span><i className="bi bi-key-fill"></i> {isMaster ? 'Acesso total' : `${n} de ${totalAcessos} acessos`}</span>
                                </div>
                                <div className="az-cargo__barra"><span style={{ width: `${pct}%` }}></span></div>

                                {!isMaster && (
                                    <div className="az-cargo__areas">
                                        {grupos.length === 0
                                            ? <span className="az-cargo__vazio">Nenhum acesso liberado ainda</span>
                                            : grupos.slice(0, 5).map(({ g, n: q }) => (
                                                <span key={g.categoria} className="az-cargo__area" title={`${q} de ${g.itens.length}`}>
                                                    <IconeGrupo icone={g.icone} nome={g.categoria} /> {g.categoria}
                                                </span>
                                            ))}
                                        {grupos.length > 5 && <span className="az-cargo__area">+{grupos.length - 5}</span>}
                                    </div>
                                )}

                                <div className="az-cargo__acoes">
                                    {isMaster ? (
                                        <span className="az-cargo__trava"><i className="bi bi-lock-fill"></i> Não pode ser alterado</span>
                                    ) : podeEditar ? (
                                        <>
                                            <button type="button" className="btn btn-light flex-grow-1" onClick={() => handleEditClick(cargo)}>
                                                <i className="bi bi-pencil me-2"></i>Editar acessos
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-light az-btn-excluir"
                                                onClick={() => setApagando(cargo)}
                                                disabled={cargo._count?.funcionarios > 0}
                                                title={cargo._count?.funcionarios > 0 ? 'Tire as pessoas deste cargo antes de apagar' : 'Apagar cargo'}
                                                aria-label="Apagar cargo"
                                            >
                                                <i className="bi bi-trash3"></i>
                                            </button>
                                        </>
                                    ) : null}
                                </div>
                            </article>
                        );
                    })}
                </div>
            ))}

            {/* Editor de cargo */}
            {podeEditar && (
                <Modal show={showModal} onHide={() => setShowModal(false)} centered backdrop="static" size="xl" fullscreen="md-down" scrollable dialogClassName="az-cargo-modal">
                    <Modal.Header closeButton>
                        <Modal.Title>{formData.id_cargo ? 'Editar cargo' : 'Novo cargo'}</Modal.Title>
                    </Modal.Header>
                    <form onSubmit={handleSave} className="az-cargo-form">
                        <Modal.Body className="az-cargo-editor">
                            <aside className="az-cargo-editor__lado">
                                <label className="az-cargo-editor__campo">
                                    <span>Nome do cargo</span>
                                    <input className="form-control" required value={formData.nome} onChange={(e) => setFormData({ ...formData, nome: e.target.value })} placeholder="Ex.: Caixa, Garçom, Gerente" />
                                </label>
                                <label className="az-cargo-editor__campo">
                                    <span>Descrição (opcional)</span>
                                    <textarea className="form-control" rows={3} value={formData.descricao} onChange={(e) => setFormData({ ...formData, descricao: e.target.value })} placeholder="O que essa pessoa faz na loja" />
                                </label>
                                <div className="az-cargo-editor__aviso">
                                    <i className="bi bi-info-circle"></i>
                                    O dono da loja já tem acesso a tudo. Os acessos aqui valem para quem estiver neste cargo.
                                </div>
                            </aside>
                            <div className="az-cargo-editor__acessos">
                                <PainelAcessos
                                    grupos={PERMISSOES_AGRUPADAS}
                                    marcados={formData.permissoes}
                                    onChange={(permissoes) => setFormData(prev => ({ ...prev, permissoes: [...new Set([...permissoes, ...prev.permissoes.filter(p => GESTOR_IDS.includes(p))])] }))}
                                    modelos={MODELOS_CARGO}
                                />
                            </div>
                        </Modal.Body>
                        <Modal.Footer>
                            <button type="button" className="btn btn-light" onClick={() => setShowModal(false)}>Cancelar</button>
                            <button type="submit" className="btn btn-primary px-4" disabled={saving}>
                                {saving && <Spinner size="sm" className="me-2" />}Salvar cargo
                            </button>
                        </Modal.Footer>
                    </form>
                </Modal>
            )}

            {/* Confirmar apagar */}
            <Modal show={!!apagando} onHide={() => setApagando(null)} centered>
                <Modal.Header closeButton className="bg-danger"><Modal.Title>Apagar cargo</Modal.Title></Modal.Header>
                <Modal.Body>Apagar o cargo <strong>{apagando?.nome}</strong>? Isso não pode ser desfeito.</Modal.Body>
                <Modal.Footer>
                    <button type="button" className="btn btn-light" onClick={() => setApagando(null)}>Cancelar</button>
                    <button type="button" className="btn btn-danger" onClick={() => { const id = apagando.id_cargo; setApagando(null); handleDeleteClick(id); }}>Apagar</button>
                </Modal.Footer>
            </Modal>
        </div>
    );
};

export default GerenciarCargos;
