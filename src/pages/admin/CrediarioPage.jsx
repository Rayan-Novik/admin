import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Row, Col, Card, Table, Form, Spinner, Alert, Modal, Button } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import PaginaPadrao from '../../components/ui/PaginaPadrao';
import { formatCurrency, formatDate, BaixaModal, StatusConta } from '../../components/financeiro/ContasModais';

const BASE = '/admin/financial/crediario';
const erroDe = (e, padrao) => e?.response?.data?.message || padrao;
const NOMES_HIST = { CADASTRO: 'Crediário liberado', LIMITE: 'Limite alterado', BLOQUEIO: 'Bloqueado', DESBLOQUEIO: 'Desbloqueado', VENCIMENTO: 'Dia de vencimento' };

// Barra de uso do limite
const BarraLimite = ({ usado, limite }) => {
    const pct = limite > 0 ? Math.min(100, Math.round((usado / limite) * 100)) : (usado > 0 ? 100 : 0);
    return (
        <div className="az-cred-barra" title={`${pct}% do limite usado`}>
            <span className={pct >= 90 ? 'alto' : pct >= 60 ? 'medio' : ''} style={{ width: `${pct}%` }} />
        </div>
    );
};

const Situacao = ({ c }) => {
    if (c.bloqueado) return <span className="az-conta-status st-cancelado">Bloqueado</span>;
    if (c.parcelas_atrasadas > 0) return <span className="az-conta-status st-vencido">Atrasado · {c.maior_atraso_dias} dia(s)</span>;
    if (c.usado > c.limite) return <span className="az-conta-status st-vencido">Acima do limite</span>;
    return <span className="az-conta-status st-pago">Em dia</span>;
};

// ---------- Liberar crediário para um cliente ----------
const NovoClienteModal = ({ show, onHide, limitePadrao, onSalvo }) => {
    const [busca, setBusca] = useState('');
    const [clientes, setClientes] = useState([]);
    const [form, setForm] = useState({});
    const [salvando, setSalvando] = useState(false);

    useEffect(() => {
        if (show) { setBusca(''); setClientes([]); setForm({ id_usuario: '', nome: '', limite: limitePadrao || '', dia_vencimento: '', observacao: '' }); }
    }, [show, limitePadrao]);

    useEffect(() => {
        if (busca.trim().length < 2) { setClientes([]); return; }
        const t = setTimeout(async () => {
            try {
                const { data } = await api.get('/clientes', { params: { q: busca.trim() } });
                setClientes((data?.clientes || []).filter(c => !c.crediario).slice(0, 15).map(c => ({ id_usuario: c.id_usuario, nome_completo: c.nome, email: [c.cpf_cnpj, c.email].filter(Boolean).join(' · ') })));
            } catch { setClientes([]); }
        }, 300);
        return () => clearTimeout(t);
    }, [busca]);

    const salvar = async (e) => {
        e.preventDefault();
        if (!form.id_usuario) { toast.warn('Escolha o cliente.'); return; }
        setSalvando(true);
        try {
            const { data } = await api.post(`${BASE}/clientes`, { id_usuario: form.id_usuario, limite: form.limite || 0, dia_vencimento: form.dia_vencimento, observacao: form.observacao });
            toast.success(data.message);
            onSalvo();
        } catch (err) { toast.error(erroDe(err, 'Não foi possível liberar o crediário.')); }
        finally { setSalvando(false); }
    };

    return (
        <Modal show={show} onHide={onHide} centered>
            <Modal.Header closeButton><Modal.Title>Liberar crediário</Modal.Title></Modal.Header>
            <Form onSubmit={salvar}>
                <Modal.Body>
                    <Form.Label className="small fw-semibold mb-1">Cliente</Form.Label>
                    {form.id_usuario ? (
                        <div className="d-flex align-items-center justify-content-between az-conta-resumo mb-3">
                            <strong>{form.nome}</strong>
                            <Button variant="link" size="sm" onClick={() => setForm({ ...form, id_usuario: '', nome: '' })}>Trocar</Button>
                        </div>
                    ) : (
                        <div className="position-relative mb-3">
                            <Form.Control placeholder="Nome, CPF/CNPJ, e-mail ou telefone" value={busca} onChange={e => setBusca(e.target.value)} autoFocus />
                            {clientes.length > 0 && (
                                <div className="az-conta-sugestoes">
                                    {clientes.map(c => (
                                        <button type="button" key={c.id_usuario} onClick={() => { setForm({ ...form, id_usuario: c.id_usuario, nome: c.nome_completo }); setBusca(''); setClientes([]); }}>
                                            <strong>{c.nome_completo}</strong><small>{c.email}</small>
                                        </button>
                                    ))}
                                </div>
                            )}
                            <small className="text-muted">Busca no <Link to="/admin/cadastro-clientes">Cadastro de clientes</Link>. Cliente novo? Cadastre lá e ligue o crediário na própria ficha.</small>
                        </div>
                    )}
                    <Row className="g-3">
                        <Col sm={6}>
                            <Form.Label className="small fw-semibold mb-1">Limite de crédito (R$)</Form.Label>
                            <Form.Control type="number" min="0" step="0.01" value={form.limite} onChange={e => setForm({ ...form, limite: e.target.value })} required />
                        </Col>
                        <Col sm={6}>
                            <Form.Label className="small fw-semibold mb-1">Vencer sempre no dia</Form.Label>
                            <Form.Control type="number" min="1" max="28" placeholder="Prazo da finalizadora" value={form.dia_vencimento} onChange={e => setForm({ ...form, dia_vencimento: e.target.value })} />
                        </Col>
                        <Col xs={12}>
                            <Form.Label className="small fw-semibold mb-1">Observação</Form.Label>
                            <Form.Control as="textarea" rows={2} placeholder="Ex.: referência, onde trabalha, quem indicou" value={form.observacao} onChange={e => setForm({ ...form, observacao: e.target.value })} />
                        </Col>
                    </Row>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="outline-secondary" onClick={onHide}>Cancelar</Button>
                    <Button type="submit" disabled={salvando}>{salvando ? <Spinner size="sm" /> : 'Liberar crediário'}</Button>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

// ---------- Ajustar limite / dia / observação ----------
const AjusteModal = ({ cliente, onHide, onSalvo }) => {
    const [form, setForm] = useState({});
    const [salvando, setSalvando] = useState(false);
    useEffect(() => {
        if (cliente) setForm({ limite: cliente.limite, dia_vencimento: cliente.dia_vencimento ?? '', observacao: cliente.observacao || '', motivo: '' });
    }, [cliente]);
    if (!cliente) return null;
    const novo = Number(form.limite || 0);
    const salvar = async (e) => {
        e.preventDefault();
        setSalvando(true);
        try {
            const { data } = await api.put(`${BASE}/clientes/${cliente.id_usuario}`, form);
            toast.success(data.message);
            if (data.aviso) toast.warn(data.aviso, { autoClose: 8000 });
            onSalvo();
        } catch (err) { toast.error(erroDe(err, 'Não foi possível salvar.')); }
        finally { setSalvando(false); }
    };
    return (
        <Modal show onHide={onHide} centered>
            <Modal.Header closeButton><Modal.Title>Ajustar crediário · {cliente.nome}</Modal.Title></Modal.Header>
            <Form onSubmit={salvar}>
                <Modal.Body>
                    <div className="az-conta-resumo mb-3 small">
                        Deve hoje <strong>{formatCurrency(cliente.usado)}</strong> · limite atual <strong>{formatCurrency(cliente.limite)}</strong>
                    </div>
                    <Row className="g-3">
                        <Col sm={6}>
                            <Form.Label className="small fw-semibold mb-1">Novo limite (R$)</Form.Label>
                            <Form.Control type="number" min="0" step="0.01" value={form.limite} onChange={e => setForm({ ...form, limite: e.target.value })} required />
                            <small className="text-muted">Disponível ficará {formatCurrency(Math.max(0, novo - cliente.usado))}</small>
                        </Col>
                        <Col sm={6}>
                            <Form.Label className="small fw-semibold mb-1">Vencer sempre no dia</Form.Label>
                            <Form.Control type="number" min="1" max="28" placeholder="Prazo da finalizadora" value={form.dia_vencimento} onChange={e => setForm({ ...form, dia_vencimento: e.target.value })} />
                        </Col>
                        <Col xs={12}>
                            <Form.Label className="small fw-semibold mb-1">Motivo da mudança</Form.Label>
                            <Form.Control placeholder="Ex.: bom pagador, renda comprovada" value={form.motivo} onChange={e => setForm({ ...form, motivo: e.target.value })} />
                        </Col>
                        <Col xs={12}>
                            <Form.Label className="small fw-semibold mb-1">Observação</Form.Label>
                            <Form.Control as="textarea" rows={2} value={form.observacao} onChange={e => setForm({ ...form, observacao: e.target.value })} />
                        </Col>
                    </Row>
                    {novo < cliente.usado && <Alert variant="warning" className="small mt-3 mb-0">O cliente já deve mais que esse limite. Ele só volta a comprar no crediário depois de pagar a diferença.</Alert>}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="outline-secondary" onClick={onHide}>Cancelar</Button>
                    <Button type="submit" disabled={salvando}>{salvando ? <Spinner size="sm" /> : 'Salvar'}</Button>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

// ---------- Bloquear / desbloquear ----------
const BloqueioModal = ({ cliente, onHide, onSalvo }) => {
    const [motivo, setMotivo] = useState('');
    const [salvando, setSalvando] = useState(false);
    useEffect(() => { setMotivo(''); }, [cliente]);
    if (!cliente) return null;
    const bloquear = !cliente.bloqueado;
    const salvar = async (e) => {
        e.preventDefault();
        setSalvando(true);
        try {
            const { data } = await api.post(`${BASE}/clientes/${cliente.id_usuario}/bloqueio`, { bloqueado: bloquear, motivo });
            toast.success(data.message);
            onSalvo();
        } catch (err) { toast.error(erroDe(err, 'Não foi possível salvar.')); }
        finally { setSalvando(false); }
    };
    return (
        <Modal show onHide={onHide} centered>
            <Modal.Header closeButton><Modal.Title>{bloquear ? 'Bloquear' : 'Desbloquear'} · {cliente.nome}</Modal.Title></Modal.Header>
            <Form onSubmit={salvar}>
                <Modal.Body>
                    <p className="small text-muted">{bloquear ? 'O cliente não poderá comprar no crediário até ser desbloqueado. As parcelas que ele já deve continuam valendo.' : `Motivo do bloqueio: ${cliente.motivo_bloqueio || '—'}`}</p>
                    <Form.Label className="small fw-semibold mb-1">{bloquear ? 'Motivo (obrigatório)' : 'Motivo (opcional)'}</Form.Label>
                    <Form.Control value={motivo} onChange={e => setMotivo(e.target.value)} required={bloquear} placeholder={bloquear ? 'Ex.: cheque devolvido' : 'Ex.: acertou a dívida'} />
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="outline-secondary" onClick={onHide}>Cancelar</Button>
                    <Button type="submit" variant={bloquear ? 'danger' : 'primary'} disabled={salvando}>{salvando ? <Spinner size="sm" /> : (bloquear ? 'Bloquear' : 'Desbloquear')}</Button>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

// ---------- Extrato do cliente ----------
const ExtratoModal = ({ cliente, onHide, opcoes, onAlterado }) => {
    const [dados, setDados] = useState(null);
    const [receberConta, setReceberConta] = useState(null);
    const carregar = useCallback(async () => {
        if (!cliente) return;
        try { const { data } = await api.get(`${BASE}/clientes/${cliente.id_usuario}`); setDados(data); }
        catch (err) { toast.error(erroDe(err, 'Não foi possível abrir o extrato.')); }
    }, [cliente]);
    useEffect(() => { setDados(null); carregar(); }, [carregar]);
    if (!cliente) return null;
    const totalAtualizado = (dados?.abertas || []).reduce((a, c) => a + Number(c.valor_atualizado || 0), 0);
    return (
        <>
            <Modal show={!receberConta} onHide={onHide} centered size="lg">
                <Modal.Header closeButton><Modal.Title>Extrato do crediário · {cliente.nome}</Modal.Title></Modal.Header>
                <Modal.Body>
                    {!dados ? <div className="text-center py-4"><Spinner /></div> : (
                        <>
                            <Row className="g-2 mb-3">
                                {[['Limite', dados.resumo.limite], ['Deve', dados.resumo.usado], ['Disponível', dados.resumo.disponivel], ['Com juros e multa hoje', totalAtualizado]].map(([t, v]) => (
                                    <Col xs={6} md={3} key={t}><div className="az-conta-resumo"><small className="text-muted d-block">{t}</small><strong>{formatCurrency(v)}</strong></div></Col>
                                ))}
                            </Row>
                            <h6 className="fw-semibold">Parcelas em aberto</h6>
                            {dados.abertas.length === 0 ? <p className="text-muted small">Nada em aberto.</p> : (
                                <Table size="sm" responsive className="align-middle">
                                    <thead><tr><th>Vencimento</th><th>Descrição</th><th className="text-end">Falta</th><th className="text-end">Juros + multa</th><th className="text-end">Total hoje</th><th /></tr></thead>
                                    <tbody>
                                        {dados.abertas.map(c => (
                                            <tr key={c.id}>
                                                <td>{formatDate(c.data_vencimento)}{c.vencida && <small className="d-block text-danger">{c.dias_atraso} dia(s) de atraso</small>}</td>
                                                <td className="small">{c.descricao}</td>
                                                <td className="text-end">{formatCurrency(c.saldo_restante)}</td>
                                                <td className="text-end small">{c.juros_sugerido + c.multa_sugerida > 0 ? formatCurrency(c.juros_sugerido + c.multa_sugerida) : '—'}</td>
                                                <td className="text-end fw-semibold">{formatCurrency(c.valor_atualizado)}</td>
                                                <td className="text-end"><Button size="sm" onClick={() => setReceberConta(c)}>Receber</Button></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </Table>
                            )}
                            {dados.pagas.length > 0 && (
                                <>
                                    <h6 className="fw-semibold mt-3">Pagas recentemente</h6>
                                    <Table size="sm" responsive className="align-middle small">
                                        <tbody>
                                            {dados.pagas.map(c => (
                                                <tr key={c.id}><td>{formatDate(c.data_liquidacao)}</td><td>{c.descricao}</td><td className="text-end">{formatCurrency(c.valor_recebido || c.valor_total)}</td><td><StatusConta status={c.status} receber /></td></tr>
                                            ))}
                                        </tbody>
                                    </Table>
                                </>
                            )}
                            <h6 className="fw-semibold mt-3">Histórico</h6>
                            {dados.historico.length === 0 ? <p className="text-muted small mb-0">Sem alterações.</p> : (
                                <ul className="list-unstyled small mb-0 az-cred-hist">
                                    {dados.historico.map(h => (
                                        <li key={h.id}>
                                            <span className="text-muted">{new Date(h.criado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</span>{' '}
                                            <strong>{NOMES_HIST[h.tipo] || h.tipo}</strong>
                                            {h.tipo !== 'VENCIMENTO' && (h.valor_anterior !== null || h.valor_novo !== null) && <> · {h.valor_anterior !== null ? `${formatCurrency(h.valor_anterior)} → ` : ''}{h.valor_novo !== null ? formatCurrency(h.valor_novo) : ''}</>}
                                            {h.motivo && <span className="text-muted"> · {h.motivo}</span>}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </>
                    )}
                </Modal.Body>
            </Modal>
            <BaixaModal show={Boolean(receberConta)} onHide={() => setReceberConta(null)} tipo="receivables" conta={receberConta} opcoes={opcoes}
                onSalvo={() => { setReceberConta(null); carregar(); onAlterado(); }} />
        </>
    );
};

// ---------- Página ----------
const CrediarioPage = () => {
    const [dados, setDados] = useState(null);
    const [erro, setErro] = useState('');
    const [opcoes, setOpcoes] = useState(null);
    const [busca, setBusca] = useState('');
    const [filtro, setFiltro] = useState('TODOS');
    const [regras, setRegras] = useState(null);
    const [salvandoRegras, setSalvandoRegras] = useState(false);
    const [mostrarRegras, setMostrarRegras] = useState(false);
    const [novo, setNovo] = useState(false);
    const [ajuste, setAjuste] = useState(null);
    const [bloqueio, setBloqueio] = useState(null);
    const [extrato, setExtrato] = useState(null);

    const carregar = useCallback(async () => {
        try {
            const { data } = await api.get(BASE);
            setDados(data);
            setRegras(r => r || { ...data.config, bloquear: data.config.bloquear_atraso_dias !== null, bloquear_atraso_dias: data.config.bloquear_atraso_dias ?? 0 });
            setErro('');
        } catch (err) {
            setErro(err.response?.status === 404 ? 'O backend ainda não tem o crediário. Reinicie o backend para usar esta tela.' : erroDe(err, 'Não foi possível carregar o crediário.'));
        }
    }, []);
    useEffect(() => {
        carregar();
        api.get('/admin/financial/contas/opcoes').then(r => setOpcoes(r.data)).catch(() => setOpcoes(null));
    }, [carregar]);

    const linhas = useMemo(() => {
        let l = dados?.clientes || [];
        if (filtro === 'ATRASADOS') l = l.filter(c => c.parcelas_atrasadas > 0);
        if (filtro === 'BLOQUEADOS') l = l.filter(c => c.bloqueado);
        if (filtro === 'DEVENDO') l = l.filter(c => c.usado > 0);
        const q = busca.trim().toLowerCase();
        if (q) l = l.filter(c => `${c.nome} ${c.email || ''}`.toLowerCase().includes(q));
        return l;
    }, [dados, filtro, busca]);

    const salvarRegras = async (e) => {
        e.preventDefault();
        setSalvandoRegras(true);
        try {
            const { data } = await api.put(`${BASE}/config`, { ...regras, bloquear_atraso_dias: regras.bloquear ? regras.bloquear_atraso_dias : null });
            toast.success(data.message);
            carregar();
        } catch (err) { toast.error(erroDe(err, 'Não foi possível salvar as regras.')); }
        finally { setSalvandoRegras(false); }
    };

    const remover = async (c) => {
        if (!window.confirm(`Tirar ${c.nome} do crediário?`)) return;
        try { const { data } = await api.delete(`${BASE}/clientes/${c.id_usuario}`); toast.success(data.message); carregar(); }
        catch (err) { toast.error(erroDe(err, 'Não foi possível remover.')); }
    };

    const t = dados?.totais;
    return (
        <PaginaPadrao
            titulo="Crediário"
            descricao="Venda a prazo para clientes de confiança: defina o limite de cada um, acompanhe quem deve e receba as parcelas."
            acao={<Button onClick={() => setNovo(true)} disabled={!dados}><Plus size={16} className="me-1" />Liberar crediário</Button>}
        >
            {erro && <Alert variant="warning">{erro}</Alert>}
            {dados && dados.finalizadoras.length === 0 && (
                <Alert variant="warning" className="small">
                    Nenhuma finalizadora está marcada como crediário, então o caixa ainda não vende no crediário. Em <Link to="/admin/finalizadoras">Finalizadoras</Link>, edite (ou crie) a forma "Crediário", escolha <strong>Fica em aberto</strong> e ligue <strong>É crediário</strong>.
                </Alert>
            )}
            {dados && dados.finalizadoras.length > 0 && (
                <p className="small text-muted">Finalizadora(s) de crediário: {dados.finalizadoras.map(f => `${f.descricao} (${f.parcelas || 1}x)`).join(', ')}.</p>
            )}

            {t && (
                <Row className="g-3 mb-3">
                    {[
                        { titulo: 'Clientes no crediário', valor: t.clientes, moeda: false },
                        { titulo: 'Limite concedido', valor: t.limite },
                        { titulo: 'A receber', valor: t.usado },
                        { titulo: `Atrasado (${t.clientes_atrasados} cliente${t.clientes_atrasados === 1 ? '' : 's'})`, valor: t.atrasado, cls: t.atrasado > 0 ? 'alerta' : '' }
                    ].map(c => (
                        <Col xs={6} lg={3} key={c.titulo}>
                            <Card className="az-contas-card h-100"><Card.Body>
                                <small className="text-muted d-block mb-1">{c.titulo}</small>
                                <span className={`az-contas-valor ${c.cls || ''}`}>{c.moeda === false ? c.valor : formatCurrency(c.valor)}</span>
                            </Card.Body></Card>
                        </Col>
                    ))}
                </Row>
            )}

            {regras && (
                <Card className="az-contas-card mb-3">
                    <Card.Body>
                        <div className="d-flex justify-content-between align-items-center">
                            <div>
                                <strong>Regras do crediário</strong>
                                <small className="text-muted d-block">
                                    Limite padrão {formatCurrency(dados.config.limite_padrao)} · {dados.config.bloquear_atraso_dias !== null ? `bloqueia com atraso de mais de ${dados.config.bloquear_atraso_dias} dia(s)` : 'não bloqueia por atraso'} · multa {Number(dados.config.multa_percent).toLocaleString('pt-BR')}% · juros {Number(dados.config.juros_mes_percent).toLocaleString('pt-BR')}% ao mês
                                </small>
                            </div>
                            <Button variant="outline-secondary" size="sm" onClick={() => setMostrarRegras(v => !v)}>{mostrarRegras ? 'Fechar' : 'Editar regras'}</Button>
                        </div>
                        {mostrarRegras && (
                            <Form onSubmit={salvarRegras} className="mt-3">
                                <Row className="g-3">
                                    <Col sm={6} lg={3}>
                                        <Form.Label className="small fw-semibold mb-1">Limite padrão (R$)</Form.Label>
                                        <Form.Control type="number" min="0" step="0.01" value={regras.limite_padrao} onChange={e => setRegras({ ...regras, limite_padrao: e.target.value })} />
                                        <small className="text-muted">Para quem não tem limite próprio. 0 = só clientes liberados.</small>
                                    </Col>
                                    <Col sm={6} lg={3}>
                                        <Form.Check type="switch" id="cred-bloq" className="small fw-semibold mb-1" label="Bloquear quem está atrasado" checked={regras.bloquear} onChange={e => setRegras({ ...regras, bloquear: e.target.checked })} />
                                        {regras.bloquear && (
                                            <div className="d-flex align-items-center gap-2">
                                                <span className="small">há mais de</span>
                                                <Form.Control type="number" min="0" max="365" style={{ width: 80 }} value={regras.bloquear_atraso_dias} onChange={e => setRegras({ ...regras, bloquear_atraso_dias: e.target.value })} />
                                                <span className="small">dia(s)</span>
                                            </div>
                                        )}
                                    </Col>
                                    <Col xs={4} lg={2}>
                                        <Form.Label className="small fw-semibold mb-1">Multa (%)</Form.Label>
                                        <Form.Control type="number" min="0" max="20" step="0.01" value={regras.multa_percent} onChange={e => setRegras({ ...regras, multa_percent: e.target.value })} />
                                    </Col>
                                    <Col xs={4} lg={2}>
                                        <Form.Label className="small fw-semibold mb-1">Juros ao mês (%)</Form.Label>
                                        <Form.Control type="number" min="0" max="20" step="0.01" value={regras.juros_mes_percent} onChange={e => setRegras({ ...regras, juros_mes_percent: e.target.value })} />
                                    </Col>
                                    <Col xs={4} lg={2}>
                                        <Form.Label className="small fw-semibold mb-1">Carência (dias)</Form.Label>
                                        <Form.Control type="number" min="0" max="60" value={regras.carencia_dias} onChange={e => setRegras({ ...regras, carencia_dias: e.target.value })} />
                                    </Col>
                                </Row>
                                <small className="text-muted d-block mt-2">Multa e juros aparecem no extrato e já vêm preenchidos ao receber uma parcela atrasada. Você pode mudar ou zerar na hora.</small>
                                <div className="text-end mt-2"><Button type="submit" size="sm" disabled={salvandoRegras}>{salvandoRegras ? <Spinner size="sm" /> : 'Salvar regras'}</Button></div>
                            </Form>
                        )}
                    </Card.Body>
                </Card>
            )}

            <Card className="az-contas-card">
                <Card.Header className="bg-transparent border-bottom-0 pt-3">
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <div className="az-inicio-periodo">
                            {[['TODOS', 'Todos'], ['DEVENDO', 'Devendo'], ['ATRASADOS', 'Atrasados'], ['BLOQUEADOS', 'Bloqueados']].map(([id, nome]) => (
                                <button key={id} type="button" className={`btn btn-sm ${filtro === id ? 'ativo' : ''}`} onClick={() => setFiltro(id)}>{nome}</button>
                            ))}
                        </div>
                        <div className="position-relative" style={{ minWidth: 240 }}>
                            <Search size={15} className="position-absolute text-muted" style={{ left: 10, top: 10 }} />
                            <Form.Control size="sm" style={{ paddingLeft: 32 }} placeholder="Buscar cliente" value={busca} onChange={e => setBusca(e.target.value)} />
                        </div>
                    </div>
                </Card.Header>
                <Card.Body className="p-0">
                    {!dados && !erro ? <div className="text-center py-5"><Spinner /></div> : (
                        <Table responsive hover className="align-middle mb-0">
                            <thead>
                                <tr>
                                    <th className="px-4">Cliente</th>
                                    <th className="text-end">Limite</th>
                                    <th style={{ minWidth: 180 }}>Usado</th>
                                    <th className="text-end">Disponível</th>
                                    <th>Situação</th>
                                    <th className="text-end px-4">Ações</th>
                                </tr>
                            </thead>
                            <tbody>
                                {linhas.length === 0 ? (
                                    <tr><td colSpan="6" className="text-center text-muted py-5">{(dados?.clientes || []).length === 0 ? 'Nenhum cliente no crediário ainda. Clique em "Liberar crediário".' : 'Nenhum cliente neste filtro.'}</td></tr>
                                ) : linhas.map(c => (
                                    <tr key={c.id_usuario}>
                                        <td className="px-4">
                                            <strong>{c.nome}</strong>
                                            <small className="d-block text-muted">{c.email || ''}{c.dia_vencimento ? ` · vence todo dia ${c.dia_vencimento}` : ''}{!c.cadastrado ? ' · limite padrão' : ''}</small>
                                        </td>
                                        <td className="text-end">{formatCurrency(c.limite)}</td>
                                        <td><div className="d-flex align-items-center gap-2"><BarraLimite usado={c.usado} limite={c.limite} /><small>{formatCurrency(c.usado)}</small></div></td>
                                        <td className="text-end fw-semibold">{formatCurrency(c.disponivel)}</td>
                                        <td><Situacao c={c} /></td>
                                        <td className="text-end px-4 text-nowrap">
                                            <Button size="sm" variant="outline-primary" className="me-1" onClick={() => setExtrato(c)}>Extrato</Button>
                                            <Button size="sm" variant="outline-secondary" className="me-1" onClick={() => setAjuste(c)}>Ajustar limite</Button>
                                            <Button size="sm" variant={c.bloqueado ? 'outline-success' : 'outline-danger'} className="me-1" onClick={() => setBloqueio(c)}>{c.bloqueado ? 'Desbloquear' : 'Bloquear'}</Button>
                                            {c.cadastrado && c.usado === 0 && <Button size="sm" variant="link" className="text-muted" onClick={() => remover(c)}>Remover</Button>}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    )}
                </Card.Body>
            </Card>

            <NovoClienteModal show={novo} onHide={() => setNovo(false)} limitePadrao={dados?.config?.limite_padrao} onSalvo={() => { setNovo(false); carregar(); }} />
            <AjusteModal cliente={ajuste} onHide={() => setAjuste(null)} onSalvo={() => { setAjuste(null); carregar(); }} />
            <BloqueioModal cliente={bloqueio} onHide={() => setBloqueio(null)} onSalvo={() => { setBloqueio(null); carregar(); }} />
            <ExtratoModal cliente={extrato} onHide={() => setExtrato(null)} opcoes={opcoes} onAlterado={carregar} />
        </PaginaPadrao>
    );
};

export default CrediarioPage;
