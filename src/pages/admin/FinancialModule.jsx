import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Container, Row, Col, Card, Table, Form, Spinner, Alert } from 'react-bootstrap';
import { Plus, Search, AlertCircle, FileText, Store, Pencil, XCircle, User } from 'lucide-react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import {
    ContaFormModal, BaixaModal, DetalheContaModal, StatusConta,
    formatCurrency, formatDate
} from '../../components/financeiro/ContasModais';

const getLocalDateString = (date) => {
    const d = new Date(date);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().split('T')[0];
};

const getDaysDiff = (dateString) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateString);
    target.setMinutes(target.getMinutes() + target.getTimezoneOffset());
    return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
};

const ABAS = [
    { id: 'payables', label: 'Contas a pagar' },
    { id: 'receivables', label: 'Contas a receber' },
    { id: 'dre', label: 'Resultado (DRE)' }
];

const FILTROS_STATUS = [
    { id: 'TODOS', label: 'Todas' },
    { id: 'ABERTO', label: 'Em aberto' },
    { id: 'VENCIDO', label: 'Vencidas' },
    { id: 'PAGO', label: 'Pagas' },
    { id: 'CANCELADO', label: 'Canceladas' }
];

export default function FinancialModule() {
    const [activeTab, setActiveTab] = useState('payables');
    const [loading, setLoading] = useState(false);
    const [data, setData] = useState([]);
    const [dashboard, setDashboard] = useState(null);
    const [errorMsg, setErrorMsg] = useState('');
    const [dreData, setDreData] = useState(null);
    const [loadingDre, setLoadingDre] = useState(false);
    const [opcoes, setOpcoes] = useState(null);
    const [busca, setBusca] = useState('');

    const today = new Date();
    const [filters, setFilters] = useState({
        startDate: getLocalDateString(new Date(today.getFullYear(), today.getMonth(), 1)),
        endDate: getLocalDateString(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
        status: 'TODOS',
        origemCaixa: 'TODOS'
    });

    // Janelas
    const [formConta, setFormConta] = useState({ show: false, conta: null });
    const [baixaConta, setBaixaConta] = useState(null);
    const [detalheConta, setDetalheConta] = useState(null);

    const receber = activeTab === 'receivables';

    const carregarOpcoes = useCallback(async () => {
        try {
            const { data: d } = await api.get('/admin/financial/contas/opcoes');
            setOpcoes(d);
        } catch {
            setOpcoes(null);
        }
    }, []);

    const fetchDashboard = useCallback(async () => {
        try {
            const res = await api.get('/admin/financial/dashboard', {
                params: { startDate: filters.startDate, endDate: `${filters.endDate}T23:59:59` }
            });
            setDashboard(res.data);
        } catch (error) {
            if (error.response?.status === 403) setErrorMsg('Seu acesso não permite ver o financeiro.');
        }
    }, [filters.startDate, filters.endDate]);

    const fetchAccounts = useCallback(async () => {
        if (activeTab === 'dre') return;
        setLoading(true);
        try {
            const endpoint = activeTab === 'payables' ? '/admin/financial/payables' : '/admin/financial/receivables';
            const params = { startDate: filters.startDate, endDate: filters.endDate };
            if (filters.status !== 'TODOS') params.status = filters.status;
            const res = await api.get(endpoint, { params });
            const lista = Array.isArray(res.data) ? res.data : (res.data?.data || []);
            const fechada = (c) => c.status === 'PAGO' || c.status === 'CANCELADO';
            setData([...lista].sort((a, b) => {
                if (fechada(a) !== fechada(b)) return fechada(a) ? 1 : -1;
                return new Date(a.data_vencimento) - new Date(b.data_vencimento);
            }));
            setErrorMsg('');
        } catch (error) {
            setErrorMsg(error.response?.status === 403
                ? 'Seu acesso não tem a permissão "Contas a pagar e receber".'
                : `Não foi possível carregar as contas: ${error.response?.data?.message || error.message}`);
            setData([]);
        } finally {
            setLoading(false);
        }
    }, [activeTab, filters]);

    const fetchDre = useCallback(async () => {
        setLoadingDre(true);
        try {
            const res = await api.get('/admin/financial/dre', { params: { startDate: filters.startDate, endDate: filters.endDate } });
            setDreData(res.data);
        } catch {
            toast.error('Não foi possível carregar o resultado (DRE).');
        } finally {
            setLoadingDre(false);
        }
    }, [filters.startDate, filters.endDate]);

    useEffect(() => { carregarOpcoes(); }, [carregarOpcoes]);
    useEffect(() => {
        fetchDashboard();
        if (activeTab === 'dre') fetchDre(); else fetchAccounts();
    }, [fetchDashboard, fetchAccounts, fetchDre, activeTab]);

    const recarregar = () => { fetchAccounts(); fetchDashboard(); };

    // Filtro de origem (caixa) e busca na tela
    const linhas = useMemo(() => {
        let lista = data;
        if (receber && filters.origemCaixa === 'PAGO_CAIXA') lista = lista.filter(c => c.origem_caixa && (c.status === 'PAGO' || c.foi_pago_no_caixa));
        if (receber && filters.origemCaixa === 'PENDENTE_CAIXA') lista = lista.filter(c => c.origem_caixa && c.status !== 'PAGO');
        if (receber && filters.origemCaixa === 'OUTROS') lista = lista.filter(c => !c.origem_caixa);
        const q = busca.trim().toLowerCase();
        if (q) {
            lista = lista.filter(c => [c.descricao, c.fornecedor?.nome_loja, c.usuarios?.nome_completo, c.categoria?.nome]
                .some(v => String(v || '').toLowerCase().includes(q)));
        }
        return lista;
    }, [data, receber, filters.origemCaixa, busca]);

    const totais = useMemo(() => {
        let aberto = 0, vencido = 0, venceHoje = 0;
        data.forEach(c => {
            if (c.status === 'PAGO' || c.status === 'CANCELADO') return;
            const saldo = Number(c.saldo_restante || 0);
            aberto += saldo;
            const d = getDaysDiff(c.data_vencimento);
            if (d < 0) vencido += saldo;
            if (d === 0) venceHoje += saldo;
        });
        return { aberto, vencido, venceHoje };
    }, [data]);

    const cancelar = async (conta) => {
        if (!window.confirm(`Cancelar a conta "${conta.descricao}"? Ela deixa de contar nos totais.`)) return;
        try {
            const { data: d } = await api.post(`/admin/financial/${activeTab}/${conta.id}/cancel`);
            toast.success(d?.message || 'Conta cancelada.');
            recarregar();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Não foi possível cancelar.');
        }
    };

    const resumo = dashboard?.resumo;

    return (
        <Container fluid className="p-3 p-md-4 az-contas">
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-4">
                <div>
                    <h4 className="fw-bold mb-1">Contas a pagar e receber</h4>
                    <p className="text-muted mb-0 small">Lance as contas da loja, registre pagamentos e acompanhe o que está vencendo.</p>
                </div>
                {activeTab !== 'dre' && !errorMsg && (
                    <button type="button" className="btn btn-primary d-flex align-items-center gap-2" onClick={() => setFormConta({ show: true, conta: null })}>
                        <Plus size={18} /> {receber ? 'Nova conta a receber' : 'Nova conta a pagar'}
                    </button>
                )}
            </div>

            {!opcoes && !errorMsg && (
                <Alert variant="warning" className="small py-2">
                    O servidor ainda está com a versão antiga: cadastrar, editar, cancelar e estornar só funcionam depois de reiniciar o backend.
                </Alert>
            )}

            {errorMsg && (
                <Alert variant="danger" className="d-flex align-items-center gap-2">
                    <AlertCircle size={20} /> {errorMsg}
                </Alert>
            )}

            {!errorMsg && (
                <>
                    {resumo && (
                        <Row className="g-3 mb-4">
                            {[
                                { titulo: 'Entradas no período', valor: resumo.total_entradas, cls: 'pos' },
                                { titulo: 'Saídas no período', valor: resumo.total_saidas, cls: 'neg' },
                                { titulo: 'Saldo do período', valor: resumo.saldo_periodo, cls: resumo.saldo_periodo >= 0 ? 'pos' : 'neg' },
                                receber
                                    ? { titulo: 'A receber vencido', valor: resumo.a_receber_atrasado || 0, cls: (resumo.a_receber_atrasado || 0) > 0 ? 'alerta' : '' }
                                    : { titulo: 'A pagar vencido', valor: resumo.divida_atrasada, cls: resumo.divida_atrasada > 0 ? 'alerta' : '' }
                            ].map(c => (
                                <Col md={3} sm={6} key={c.titulo}>
                                    <Card className="az-contas-card h-100">
                                        <Card.Body>
                                            <small className="text-muted d-block mb-1">{c.titulo}</small>
                                            <span className={`az-contas-valor ${c.cls}`}>{formatCurrency(c.valor)}</span>
                                        </Card.Body>
                                    </Card>
                                </Col>
                            ))}
                        </Row>
                    )}

                    <Card className="az-contas-card">
                        <Card.Header className="bg-transparent border-bottom-0 pt-3">
                            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                                <div className="az-inicio-periodo">
                                    {ABAS.map(a => (
                                        <button key={a.id} type="button" className={`btn btn-sm ${activeTab === a.id ? 'ativo' : ''}`} onClick={() => setActiveTab(a.id)}>{a.label}</button>
                                    ))}
                                </div>
                                <div className="d-flex gap-2 align-items-center flex-wrap">
                                    <Form.Control type="date" size="sm" value={filters.startDate} onChange={e => setFilters({ ...filters, startDate: e.target.value })} style={{ width: 150 }} />
                                    <span className="text-muted small">até</span>
                                    <Form.Control type="date" size="sm" value={filters.endDate} onChange={e => setFilters({ ...filters, endDate: e.target.value })} style={{ width: 150 }} />
                                </div>
                            </div>
                            {activeTab !== 'dre' && (
                                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
                                    <div className="d-flex gap-2 flex-wrap">
                                        {FILTROS_STATUS.map(f => (
                                            <button key={f.id} type="button" className={`az-contas-chip ${filters.status === f.id ? 'active' : ''}`} onClick={() => setFilters({ ...filters, status: f.id })}>{f.label}</button>
                                        ))}
                                        {receber && (
                                            <Form.Select size="sm" style={{ maxWidth: 190 }} value={filters.origemCaixa} onChange={e => setFilters({ ...filters, origemCaixa: e.target.value })}>
                                                <option value="TODOS">Todas as origens</option>
                                                <option value="PAGO_CAIXA">Pagas no caixa</option>
                                                <option value="PENDENTE_CAIXA">A receber no caixa</option>
                                                <option value="OUTROS">Fora do caixa</option>
                                            </Form.Select>
                                        )}
                                    </div>
                                    <div className="position-relative" style={{ minWidth: 240 }}>
                                        <Search size={15} className="position-absolute text-muted" style={{ left: 10, top: 9 }} />
                                        <Form.Control size="sm" className="ps-4" placeholder={receber ? 'Buscar descrição, cliente…' : 'Buscar descrição, fornecedor…'} value={busca} onChange={e => setBusca(e.target.value)} />
                                    </div>
                                </div>
                            )}
                            {activeTab !== 'dre' && filters.status !== 'PAGO' && filters.status !== 'CANCELADO' && (totais.vencido > 0 || totais.venceHoje > 0) && (
                                <div className="small mt-3 d-flex gap-3 flex-wrap">
                                    {totais.vencido > 0 && <span className="text-danger">Vencido: <strong>{formatCurrency(totais.vencido)}</strong></span>}
                                    {totais.venceHoje > 0 && <span style={{ color: 'var(--az-warning)' }}>Vence hoje: <strong>{formatCurrency(totais.venceHoje)}</strong></span>}
                                    <span className="text-muted">Em aberto na lista: <strong>{formatCurrency(totais.aberto)}</strong></span>
                                </div>
                            )}
                        </Card.Header>

                        {activeTab === 'dre' ? (
                            loadingDre ? (
                                <div className="text-center py-5"><Spinner animation="border" size="sm" /></div>
                            ) : dreData ? (
                                <div className="table-responsive p-3">
                                    <Table hover className="align-middle mb-0">
                                        <thead>
                                            <tr>
                                                <th>Categoria</th>
                                                <th className="text-end">Receitas</th>
                                                <th className="text-end">Despesas</th>
                                                <th className="text-end">Resultado</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {dreData.detalhamento.length === 0 ? (
                                                <tr><td colSpan="4" className="text-center py-5 text-muted">Nenhuma conta paga ou recebida neste período.</td></tr>
                                            ) : dreData.detalhamento.map(item => (
                                                <tr key={item.id_categoria}>
                                                    <td>{item.categoria}</td>
                                                    <td className="text-end">{formatCurrency(item.receitas)}</td>
                                                    <td className="text-end">{formatCurrency(item.despesas)}</td>
                                                    <td className={`text-end fw-semibold ${item.saldo >= 0 ? '' : 'text-danger'}`}>{formatCurrency(item.saldo)}</td>
                                                </tr>
                                            ))}
                                            <tr className="az-contas-dre-total">
                                                <td className="fw-bold">Resultado do período</td>
                                                <td className="text-end fw-bold">{formatCurrency(dreData.resumo.receitaBruta)}</td>
                                                <td className="text-end fw-bold">{formatCurrency(dreData.resumo.totalDespesas)}</td>
                                                <td className={`text-end fw-bold ${dreData.resumo.lucroLiquido >= 0 ? 'text-success' : 'text-danger'}`}>
                                                    {formatCurrency(dreData.resumo.lucroLiquido)}
                                                    <small className="d-block fw-normal text-muted">Margem {dreData.resumo.margemLucro}</small>
                                                </td>
                                            </tr>
                                        </tbody>
                                    </Table>
                                </div>
                            ) : null
                        ) : (
                            <div className="table-responsive">
                                <Table hover className="align-middle mb-0">
                                    <thead>
                                        <tr>
                                            <th className="ps-4">Descrição</th>
                                            <th>Vencimento</th>
                                            <th>Parcela</th>
                                            <th className="text-end">Valor</th>
                                            <th className="text-end">Em aberto</th>
                                            <th>Situação</th>
                                            <th className="text-end pe-4">Ações</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {loading ? (
                                            <tr><td colSpan="7" className="text-center py-5"><Spinner animation="border" size="sm" /></td></tr>
                                        ) : linhas.length === 0 ? (
                                            <tr><td colSpan="7" className="text-center py-5 text-muted">
                                                Nenhuma conta {filters.status === 'VENCIDO' ? 'vencida' : 'encontrada'} com estes filtros.
                                                {filters.status === 'TODOS' && <small className="d-block mt-1">A lista mostra as contas em aberto e as pagas no período escolhido.</small>}
                                            </td></tr>
                                        ) : linhas.map(conta => {
                                            const aberta = conta.status !== 'PAGO' && conta.status !== 'CANCELADO';
                                            const dias = getDaysDiff(conta.data_vencimento);
                                            const status = conta.status_exibicao || (aberta && dias < 0 ? 'VENCIDO' : conta.status);
                                            const pago = Number(conta.valor_pago || conta.valor_recebido || 0) > 0;
                                            return (
                                                <tr key={conta.id} className={conta.status === 'CANCELADO' ? 'text-muted' : ''}>
                                                    <td className="ps-4">
                                                        <div className="fw-semibold">{conta.descricao}</div>
                                                        <div className="small text-muted d-flex gap-3 flex-wrap">
                                                            {conta.categoria?.nome && <span>{conta.categoria.nome}</span>}
                                                            {conta.fornecedor?.nome_loja && <span>{conta.fornecedor.nome_loja}</span>}
                                                            {receber && conta.usuarios?.nome_completo && <span><User size={12} className="me-1" />{conta.usuarios.nome_completo}</span>}
                                                            {receber && conta.origem_caixa && <span><Store size={12} className="me-1" />Caixa{conta.id_caixa_pdv ? ` #${conta.id_caixa_pdv}` : ''}{conta.operador_caixa ? ` · ${conta.operador_caixa}` : ''}</span>}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className={aberta && dias < 0 ? 'text-danger fw-semibold' : ''}>{formatDate(conta.data_vencimento)}</span>
                                                        {aberta && dias < 0 && <small className="d-block text-danger">há {Math.abs(dias)} dia(s)</small>}
                                                        {aberta && dias === 0 && <small className="d-block" style={{ color: 'var(--az-warning)' }}>vence hoje</small>}
                                                    </td>
                                                    <td>{conta.parcela_total > 1 ? `${conta.parcela_numero}/${conta.parcela_total}` : <span className="text-muted">—</span>}</td>
                                                    <td className="text-end">{formatCurrency(conta.valor_total)}</td>
                                                    <td className="text-end fw-semibold">{formatCurrency(conta.saldo_restante)}</td>
                                                    <td><StatusConta status={status} receber={receber} /></td>
                                                    <td className="text-end pe-4">
                                                        <div className="d-flex justify-content-end gap-1">
                                                            {aberta && (
                                                                <button type="button" className="btn btn-sm btn-primary" onClick={() => setBaixaConta(conta)}>
                                                                    {receber ? 'Receber' : 'Pagar'}
                                                                </button>
                                                            )}
                                                            <button type="button" className="btn btn-sm btn-outline-secondary" title="Detalhes e pagamentos" onClick={() => setDetalheConta(conta)}><FileText size={15} /></button>
                                                            {conta.status !== 'CANCELADO' && opcoes && (
                                                                <button type="button" className="btn btn-sm btn-outline-secondary" title="Editar" onClick={() => setFormConta({ show: true, conta })}><Pencil size={15} /></button>
                                                            )}
                                                            {aberta && !pago && !conta.id_pedido && opcoes && (
                                                                <button type="button" className="btn btn-sm btn-outline-danger" title="Cancelar conta" onClick={() => cancelar(conta)}><XCircle size={15} /></button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </Table>
                            </div>
                        )}
                    </Card>
                </>
            )}

            <ContaFormModal
                show={formConta.show} conta={formConta.conta} tipo={activeTab} opcoes={opcoes}
                onHide={() => setFormConta({ show: false, conta: null })}
                onSalvo={() => { setFormConta({ show: false, conta: null }); recarregar(); }}
            />
            <BaixaModal
                show={Boolean(baixaConta)} conta={baixaConta} tipo={activeTab} opcoes={opcoes}
                onHide={() => setBaixaConta(null)}
                onSalvo={() => { setBaixaConta(null); recarregar(); }}
            />
            <DetalheContaModal
                show={Boolean(detalheConta)} conta={detalheConta} tipo={activeTab}
                onHide={() => setDetalheConta(null)}
                onAlterado={recarregar}
            />
        </Container>
    );
}
