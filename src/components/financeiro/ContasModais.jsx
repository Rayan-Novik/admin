// Janelas da tela Contas a Pagar e Receber: nova/editar conta, pagar/receber e detalhes
import React, { useEffect, useState } from 'react';
import { Row, Col, Form, Modal, Spinner, InputGroup, Table } from 'react-bootstrap';
import api from '../../services/api';
import { toast } from 'react-toastify';

export const formatCurrency = (value) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);

export const formatDate = (dateString) => {
    if (!dateString) return '-';
    const d = new Date(dateString);
    d.setMinutes(d.getMinutes() + d.getTimezoneOffset());
    return d.toLocaleDateString('pt-BR');
};

export const hojeYmd = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().split('T')[0];
};

const ymdDe = (dateString) => (dateString ? String(dateString).split('T')[0] : hojeYmd());
const erroDe = (e, padrao) => e?.response?.data?.message || e?.response?.data?.error || padrao;

export const NOMES_STATUS = {
    PENDENTE: 'Em aberto', PARCIALMENTE_PAGO: 'Pago em parte', PAGO: 'Pago',
    VENCIDO: 'Vencida', CANCELADO: 'Cancelada'
};
export const StatusConta = ({ status, receber }) => {
    const nome = status === 'PAGO' && receber ? 'Recebido' : (NOMES_STATUS[status] || status || '—');
    return <span className={`az-conta-status st-${String(status || '').toLowerCase()}`}>{nome}</span>;
};

const FORMAS_FIXAS = [
    { value: 'PIX', label: 'PIX' }, { value: 'DINHEIRO', label: 'Dinheiro' }, { value: 'BOLETO', label: 'Boleto' },
    { value: 'CARTAO_CREDITO', label: 'Cartão de crédito' }, { value: 'CARTAO_DEBITO', label: 'Cartão de débito' },
    { value: 'TRANSFERENCIA', label: 'Transferência' }, { value: 'OUTRO', label: 'Outro' }
];

// -----------------------------------------------------------------------------
// Nova conta / editar conta
// -----------------------------------------------------------------------------
export const ContaFormModal = ({ show, onHide, tipo, conta, opcoes, onSalvo }) => {
    const receber = tipo === 'receivables';
    const editando = Boolean(conta?.id);
    const vazio = { descricao: '', valor_total: '', data_vencimento: hojeYmd(), parcelas: 1, id_categoria: '', id_fornecedor: '', id_usuario: '', cliente_nome: '' };
    const [form, setForm] = useState(vazio);
    const [salvando, setSalvando] = useState(false);
    const [busca, setBusca] = useState('');
    const [clientes, setClientes] = useState([]);

    useEffect(() => {
        if (!show) return;
        setBusca(''); setClientes([]);
        setForm(conta?.id ? {
            descricao: conta.descricao || '', valor_total: Number(conta.valor_total || 0),
            data_vencimento: ymdDe(conta.data_vencimento), parcelas: 1,
            id_categoria: conta.id_categoria || '', id_fornecedor: conta.id_fornecedor || '',
            id_usuario: conta.id_usuario || '', cliente_nome: conta.usuarios?.nome_completo || ''
        } : vazio);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show, conta]);

    useEffect(() => {
        if (!receber || busca.trim().length < 2) { setClientes([]); return; }
        const t = setTimeout(async () => {
            try {
                const { data } = await api.get('/admin/financial/contas/clientes', { params: { q: busca.trim() } });
                setClientes(Array.isArray(data) ? data : []);
            } catch { setClientes([]); }
        }, 300);
        return () => clearTimeout(t);
    }, [busca, receber]);

    const pago = Number(conta?.valor_pago || conta?.valor_recebido || 0) > 0;
    const doPedido = Boolean(conta?.id_pedido);
    const categorias = (opcoes?.categorias || []).filter(c => c.tipo === (receber ? 'RECEITA' : 'DESPESA'));

    const salvar = async (e) => {
        e.preventDefault();
        setSalvando(true);
        try {
            const base = `/admin/financial/${tipo}`;
            const payload = {
                descricao: form.descricao, data_vencimento: form.data_vencimento,
                id_categoria: form.id_categoria || null
            };
            if (!(editando && (pago || doPedido))) payload.valor_total = Number(form.valor_total);
            if (receber) { if (!doPedido) payload.id_usuario = form.id_usuario || null; }
            else payload.id_fornecedor = form.id_fornecedor || null;

            const { data } = editando
                ? await api.put(`${base}/${conta.id}`, payload)
                : await api.post(base, { ...payload, parcelas: Number(form.parcelas) || 1 });
            toast.success(data?.message || 'Conta salva.');
            onSalvo();
        } catch (err) {
            toast.error(erroDe(err, 'Não foi possível salvar a conta.'));
        } finally {
            setSalvando(false);
        }
    };

    return (
        <Modal show={show} onHide={onHide} centered>
            <Modal.Header closeButton>
                <Modal.Title>{editando ? 'Editar conta' : (receber ? 'Nova conta a receber' : 'Nova conta a pagar')}</Modal.Title>
            </Modal.Header>
            <Form onSubmit={salvar}>
                <Modal.Body>
                    {!opcoes && (
                        <div className="alert alert-warning small py-2">
                            O servidor ainda está com a versão antiga. Reinicie o backend para cadastrar contas.
                        </div>
                    )}
                    <Form.Group className="mb-3">
                        <Form.Label>Descrição</Form.Label>
                        <Form.Control required value={form.descricao} placeholder={receber ? 'Ex.: Venda fiada — João' : 'Ex.: Aluguel da loja'}
                            onChange={e => setForm({ ...form, descricao: e.target.value })} />
                    </Form.Group>
                    <Row className="g-3 mb-3">
                        <Col sm={editando ? 6 : 4}>
                            <Form.Label>Valor {editando ? '' : 'total'}</Form.Label>
                            <InputGroup>
                                <InputGroup.Text>R$</InputGroup.Text>
                                <Form.Control required type="number" step="0.01" min="0.01" value={form.valor_total}
                                    disabled={editando && (pago || doPedido)}
                                    onChange={e => setForm({ ...form, valor_total: e.target.value })} />
                            </InputGroup>
                        </Col>
                        <Col sm={editando ? 6 : 4}>
                            <Form.Label>{editando || Number(form.parcelas) <= 1 ? 'Vencimento' : '1º vencimento'}</Form.Label>
                            <Form.Control required type="date" value={form.data_vencimento}
                                onChange={e => setForm({ ...form, data_vencimento: e.target.value })} />
                        </Col>
                        {!editando && (
                            <Col sm={4}>
                                <Form.Label>Parcelas</Form.Label>
                                <Form.Control type="number" min="1" max="60" value={form.parcelas}
                                    onChange={e => setForm({ ...form, parcelas: e.target.value })} />
                            </Col>
                        )}
                    </Row>
                    {editando && (pago || doPedido) && (
                        <small className="d-block text-muted mb-3">
                            {doPedido ? 'O valor vem do pedido e não pode ser mudado aqui.' : 'O valor não pode ser mudado porque já tem pagamento. Estorne o pagamento antes.'}
                        </small>
                    )}
                    {!editando && Number(form.parcelas) > 1 && Number(form.valor_total) > 0 && (
                        <small className="d-block text-muted mb-3">
                            {form.parcelas}x de {formatCurrency(Number(form.valor_total) / Number(form.parcelas))}, uma a cada 30 dias.
                        </small>
                    )}
                    <Row className="g-3">
                        <Col sm={6}>
                            <Form.Label>Categoria</Form.Label>
                            <Form.Select value={form.id_categoria} onChange={e => setForm({ ...form, id_categoria: e.target.value })}>
                                <option value="">Sem categoria</option>
                                {categorias.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                            </Form.Select>
                        </Col>
                        <Col sm={6}>
                            {receber ? (
                                <>
                                    <Form.Label>Cliente</Form.Label>
                                    {form.id_usuario ? (
                                        <div className="d-flex align-items-center gap-2">
                                            <span className="form-control text-truncate">{form.cliente_nome || `Cliente #${form.id_usuario}`}</span>
                                            {!doPedido && (
                                                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm({ ...form, id_usuario: '', cliente_nome: '' })}>Trocar</button>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="position-relative">
                                            <Form.Control placeholder="Buscar pelo nome ou e-mail" value={busca} onChange={e => setBusca(e.target.value)} />
                                            {clientes.length > 0 && (
                                                <div className="az-conta-sugestoes">
                                                    {clientes.map(c => (
                                                        <button type="button" key={c.id_usuario} onClick={() => { setForm({ ...form, id_usuario: c.id_usuario, cliente_nome: c.nome_completo }); setBusca(''); setClientes([]); }}>
                                                            <strong>{c.nome_completo}</strong><small>{c.email}</small>
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </>
                            ) : (
                                <>
                                    <Form.Label>Fornecedor</Form.Label>
                                    <Form.Select value={form.id_fornecedor} onChange={e => setForm({ ...form, id_fornecedor: e.target.value })}>
                                        <option value="">Sem fornecedor</option>
                                        {(opcoes?.fornecedores || []).map(f => <option key={f.id_fornecedor} value={f.id_fornecedor}>{f.nome_loja}</option>)}
                                    </Form.Select>
                                </>
                            )}
                        </Col>
                    </Row>
                </Modal.Body>
                <Modal.Footer>
                    <button type="button" className="btn btn-outline-secondary" onClick={onHide}>Cancelar</button>
                    <button type="submit" className="btn btn-primary" disabled={salvando || !opcoes}>
                        {salvando ? <Spinner size="sm" /> : (editando ? 'Salvar alterações' : 'Criar conta')}
                    </button>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

// -----------------------------------------------------------------------------
// Pagar / receber
// -----------------------------------------------------------------------------
export const BaixaModal = ({ show, onHide, tipo, conta, opcoes, onSalvo }) => {
    const receber = tipo === 'receivables';
    const finalizadoras = opcoes?.finalizadoras || [];
    const [form, setForm] = useState({});
    const [salvando, setSalvando] = useState(false);

    useEffect(() => {
        if (!show || !conta) return;
        const pix = finalizadoras.find(f => f.codigo_sefaz === '17') || finalizadoras[0];
        setForm({
            valor: Number(conta.saldo_restante || 0), data_baixa: hojeYmd(),
            id_finalizadora: pix?.id || '', forma_pagamento: 'PIX',
            juros: Number(conta.juros_sugerido || 0), multa: Number(conta.multa_sugerida || 0), desconto: 0, observacao: ''
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show, conta]);

    if (!conta) return null;
    const total = Number(form.valor || 0) + Number(form.juros || 0) + Number(form.multa || 0) - Number(form.desconto || 0);

    const salvar = async (e) => {
        e.preventDefault();
        setSalvando(true);
        try {
            const payload = {
                valor: Number(form.valor), data_baixa: form.data_baixa,
                juros: Number(form.juros || 0), multa: Number(form.multa || 0), desconto: Number(form.desconto || 0),
                observacao: form.observacao
            };
            if (finalizadoras.length) payload.id_finalizadora = form.id_finalizadora;
            else payload.forma_pagamento = form.forma_pagamento;
            const acao = receber ? 'receive' : 'pay';
            const { data } = await api.post(`/admin/financial/${tipo}/${conta.id}/${acao}`, payload);
            toast.success(data?.message || 'Pagamento registrado.');
            onSalvo();
        } catch (err) {
            toast.error(erroDe(err, 'Não foi possível registrar o pagamento.'));
        } finally {
            setSalvando(false);
        }
    };

    const num = (k) => (
        <Form.Control type="number" step="0.01" min="0" value={form[k] ?? 0} onChange={e => setForm({ ...form, [k]: e.target.value })} />
    );

    return (
        <Modal show={show} onHide={onHide} centered>
            <Modal.Header closeButton>
                <Modal.Title>{receber ? 'Receber conta' : 'Pagar conta'}</Modal.Title>
            </Modal.Header>
            <Form onSubmit={salvar}>
                <Modal.Body>
                    <div className="az-conta-resumo mb-3">
                        <strong>{conta.descricao}</strong>
                        <div className="d-flex justify-content-between small text-muted mt-1">
                            <span>Vencimento {formatDate(conta.data_vencimento)}</span>
                            <span>Em aberto <strong className="text-body">{formatCurrency(conta.saldo_restante)}</strong></span>
                        </div>
                    </div>
                    <Row className="g-3 mb-3">
                        <Col sm={6}>
                            <Form.Label>Valor {receber ? 'recebido' : 'pago'}</Form.Label>
                            <InputGroup>
                                <InputGroup.Text>R$</InputGroup.Text>
                                <Form.Control required type="number" step="0.01" min="0.01" max={Number(conta.saldo_restante || 0)} value={form.valor ?? ''}
                                    onChange={e => setForm({ ...form, valor: e.target.value })} />
                            </InputGroup>
                            <small className="text-muted">Menos que o total deixa o resto em aberto.</small>
                        </Col>
                        <Col sm={6}>
                            <Form.Label>Data</Form.Label>
                            <Form.Control required type="date" value={form.data_baixa || ''} onChange={e => setForm({ ...form, data_baixa: e.target.value })} />
                        </Col>
                    </Row>
                    <Form.Group className="mb-3">
                        <Form.Label>Finalizadora</Form.Label>
                        {finalizadoras.length ? (
                            <Form.Select value={form.id_finalizadora || ''} onChange={e => setForm({ ...form, id_finalizadora: e.target.value })}>
                                {finalizadoras.map(f => <option key={f.id} value={f.id}>{f.descricao}</option>)}
                            </Form.Select>
                        ) : (
                            <Form.Select value={form.forma_pagamento || 'PIX'} onChange={e => setForm({ ...form, forma_pagamento: e.target.value })}>
                                {FORMAS_FIXAS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                            </Form.Select>
                        )}
                    </Form.Group>
                    <Row className="g-3 mb-3">
                        <Col xs={4}><Form.Label>Juros</Form.Label>{num('juros')}</Col>
                        <Col xs={4}><Form.Label>Multa</Form.Label>{num('multa')}</Col>
                        <Col xs={4}><Form.Label>Desconto</Form.Label>{num('desconto')}</Col>
                    </Row>
                    <Form.Group className="mb-3">
                        <Form.Label>Observação</Form.Label>
                        <Form.Control as="textarea" rows={2} value={form.observacao || ''} onChange={e => setForm({ ...form, observacao: e.target.value })} />
                    </Form.Group>
                    <div className="d-flex justify-content-between align-items-center az-conta-total">
                        <span>Total {receber ? 'recebido' : 'pago'} agora</span>
                        <strong>{formatCurrency(total)}</strong>
                    </div>
                </Modal.Body>
                <Modal.Footer>
                    <button type="button" className="btn btn-outline-secondary" onClick={onHide}>Cancelar</button>
                    <button type="submit" className="btn btn-primary" disabled={salvando}>
                        {salvando ? <Spinner size="sm" /> : (receber ? 'Confirmar recebimento' : 'Confirmar pagamento')}
                    </button>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

// -----------------------------------------------------------------------------
// Detalhes da conta, com histórico de pagamentos e estorno
// -----------------------------------------------------------------------------
const NOMES_FORMA = { PIX: 'PIX', DINHEIRO: 'Dinheiro', BOLETO: 'Boleto', CARTAO_CREDITO: 'Cartão de crédito', CARTAO_DEBITO: 'Cartão de débito', TRANSFERENCIA: 'Transferência', OUTRO: 'Outro' };

export const DetalheContaModal = ({ show, onHide, tipo, conta, onAlterado }) => {
    const receber = tipo === 'receivables';
    const [dados, setDados] = useState(null);
    const [carregando, setCarregando] = useState(false);
    const [estornando, setEstornando] = useState(null);

    const carregar = async () => {
        if (!conta) return;
        setCarregando(true);
        try {
            const { data } = await api.get(`/admin/financial/${tipo}/${conta.id}`);
            setDados({ ...conta, ...data });
        } catch {
            setDados(conta);
            toast.error('Não foi possível carregar os detalhes.');
        } finally {
            setCarregando(false);
        }
    };

    useEffect(() => {
        if (show) { setDados(conta); carregar(); }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show, conta]);

    const estornar = async (baixa) => {
        if (!window.confirm(`Estornar o ${receber ? 'recebimento' : 'pagamento'} de ${formatCurrency(baixa.valor)}? A conta volta a ficar em aberto.`)) return;
        setEstornando(baixa.id);
        try {
            const { data } = await api.post(`/admin/financial/contas/baixas/${baixa.id}/estornar`, {});
            toast.success(data?.message || 'Estornado.');
            await carregar();
            onAlterado();
        } catch (err) {
            toast.error(erroDe(err, 'Não foi possível estornar.'));
        } finally {
            setEstornando(null);
        }
    };

    if (!dados) return null;
    const baixas = [...(dados.baixas || dados.financeiro_baixas || [])].sort((a, b) => new Date(a.data_baixa) - new Date(b.data_baixa));

    return (
        <Modal show={show} onHide={onHide} size="lg" centered>
            <Modal.Header closeButton><Modal.Title>Detalhes da conta</Modal.Title></Modal.Header>
            <Modal.Body>
                <div className="az-conta-resumo mb-3">
                    <div className="d-flex justify-content-between align-items-start gap-2">
                        <strong>{dados.descricao}</strong>
                        <StatusConta status={dados.status_exibicao || dados.status} receber={receber} />
                    </div>
                    <Row className="small text-muted g-2 mt-1">
                        <Col sm={4}>Vencimento <strong className="text-body d-block">{formatDate(dados.data_vencimento)}</strong></Col>
                        <Col sm={4}>Valor <strong className="text-body d-block">{formatCurrency(dados.valor_total)}</strong></Col>
                        <Col sm={4}>Em aberto <strong className="text-body d-block">{formatCurrency(dados.saldo_restante)}</strong></Col>
                        {dados.categoria?.nome && <Col sm={4}>Categoria <strong className="text-body d-block">{dados.categoria.nome}</strong></Col>}
                        {dados.fornecedor?.nome_loja && <Col sm={4}>Fornecedor <strong className="text-body d-block">{dados.fornecedor.nome_loja}</strong></Col>}
                        {dados.usuarios?.nome_completo && <Col sm={4}>Cliente <strong className="text-body d-block">{dados.usuarios.nome_completo}</strong></Col>}
                        {dados.id_pedido && <Col sm={4}>Pedido <strong className="text-body d-block">#{dados.id_pedido}</strong></Col>}
                        {dados.parcela_total > 1 && <Col sm={4}>Parcela <strong className="text-body d-block">{dados.parcela_numero} de {dados.parcela_total}</strong></Col>}
                    </Row>
                </div>

                <h6 className="fw-semibold mb-2">{receber ? 'Recebimentos' : 'Pagamentos'}</h6>
                {carregando ? (
                    <div className="text-center py-4"><Spinner size="sm" /></div>
                ) : baixas.length === 0 ? (
                    <p className="small text-muted mb-0">
                        {dados.status === 'PAGO' ? 'Esta conta já nasceu paga (venda paga na hora), sem pagamento lançado aqui.' : 'Nenhum pagamento lançado ainda.'}
                    </p>
                ) : (
                    <Table size="sm" responsive className="small align-middle mb-0">
                        <thead>
                            <tr><th>Data</th><th>Forma</th><th className="text-end">Valor</th><th className="text-end">Juros/multa</th><th className="text-end">Desconto</th><th className="text-end">Total</th><th></th></tr>
                        </thead>
                        <tbody>
                            {baixas.map(b => {
                                const estorno = Number(b.valor) < 0;
                                const estornada = String(b.observacao || '').startsWith('[ESTORNADA');
                                return (
                                    <tr key={b.id} className={estorno || estornada ? 'text-muted' : ''}>
                                        <td>{new Date(b.data_baixa).toLocaleDateString('pt-BR')}</td>
                                        <td>
                                            {NOMES_FORMA[b.forma_pagamento] || b.forma_pagamento}
                                            {b.observacao && <small className="d-block text-muted text-truncate" style={{ maxWidth: 220 }} title={b.observacao}>{b.observacao}</small>}
                                        </td>
                                        <td className="text-end">{formatCurrency(b.valor)}</td>
                                        <td className="text-end">{formatCurrency(Number(b.juros || 0) + Number(b.multa || 0))}</td>
                                        <td className="text-end">{formatCurrency(b.desconto)}</td>
                                        <td className="text-end fw-semibold">{formatCurrency(b.valor_total_movimento)}</td>
                                        <td className="text-end">
                                            {estorno ? <span className="az-conta-status st-cancelado">Estorno</span>
                                                : estornada ? <span className="az-conta-status st-cancelado">Estornado</span>
                                                : b.id_transacao ? <small className="text-muted" title="Veio do pagamento do pedido">Pedido</small>
                                                : (
                                                    <button type="button" className="btn btn-sm btn-outline-secondary" disabled={estornando === b.id} onClick={() => estornar(b)}>
                                                        {estornando === b.id ? <Spinner size="sm" /> : 'Estornar'}
                                                    </button>
                                                )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </Table>
                )}
            </Modal.Body>
        </Modal>
    );
};
