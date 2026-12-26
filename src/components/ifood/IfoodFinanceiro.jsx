import React, { useCallback, useEffect, useState } from 'react';
import { Button, Form, Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const iso = (d) => d.toISOString().slice(0, 10);
const STATUS_VENDA = { CONCLUDED: 'Concluída', CANCELLED: 'Cancelada', CONFIRMED: 'Confirmada' };
const STATUS_REPASSE = { SUCCEED: 'Pago', PAID: 'Pago', PENDING: 'Previsto', SCHEDULED: 'Agendado', FAILED: 'Falhou' };

const IfoodFinanceiro = () => {
    const hoje = new Date();
    const [inicio, setInicio] = useState(iso(new Date(hoje.getTime() - 7 * 86400000)));
    const [fim, setFim] = useState(iso(hoje));
    const [dados, setDados] = useState(null);
    const [carregando, setCarregando] = useState(true);

    const carregar = useCallback(async () => {
        setCarregando(true);
        try {
            const { data } = await api.get('/ifood/financeiro', { params: { inicio, fim } });
            setDados(data);
        } catch (e) { toast.error(e.response?.data?.message || 'Não foi possível ler o financeiro do iFood.'); }
        finally { setCarregando(false); }
    }, [inicio, fim]);

    useEffect(() => { carregar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <div>
            <div className="d-flex flex-wrap align-items-end gap-2 mb-3">
                <Form.Group><Form.Label className="small mb-1">De</Form.Label><Form.Control type="date" size="sm" value={inicio} max={fim} onChange={(e) => setInicio(e.target.value)} /></Form.Group>
                <Form.Group><Form.Label className="small mb-1">Até</Form.Label><Form.Control type="date" size="sm" value={fim} min={inicio} onChange={(e) => setFim(e.target.value)} /></Form.Group>
                <Button size="sm" onClick={carregar} disabled={carregando}>{carregando ? <Spinner size="sm" /> : 'Ver período'}</Button>
            </div>

            {!dados ? <div className="text-center py-5"><Spinner /></div> : (
                <>
                    {dados.avisos.map((a, k) => <div key={k} className="az-saude-aviso mb-2"><i className="bi bi-info-circle"></i><div>{a}</div></div>)}
                    <div className="az-forn-kpis mb-3">
                        <div className="az-forn-kpi"><span className="az-forn-kpi-icone"><i className="bi bi-bag"></i></span><div><div className="az-forn-kpi-valor">{brl(dados.totais.vendasBrutas)}</div><div className="az-forn-kpi-rotulo">Vendas brutas</div></div></div>
                        <div className="az-forn-kpi"><span className="az-forn-kpi-icone"><i className="bi bi-wallet2"></i></span><div><div className="az-forn-kpi-valor">{brl(dados.totais.aReceber)}</div><div className="az-forn-kpi-rotulo">Líquido das vendas</div></div></div>
                        <div className="az-forn-kpi"><span className="az-forn-kpi-icone"><i className="bi bi-bank"></i></span><div><div className="az-forn-kpi-valor">{brl(dados.totais.repassado)}</div><div className="az-forn-kpi-rotulo">Repassado na conta</div></div></div>
                        <div className="az-forn-kpi"><span className="az-forn-kpi-icone"><i className="bi bi-receipt"></i></span><div><div className="az-forn-kpi-valor">{dados.vendas.length}</div><div className="az-forn-kpi-rotulo">Pedidos no período</div></div></div>
                    </div>

                    <div className="row g-3">
                        <div className="col-xl-7">
                            <div className="az-saude-card">
                                <h6 className="fw-bold mb-2">Vendas</h6>
                                {dados.vendas.length === 0 ? <div className="small text-muted">Nenhuma venda no período.</div> : (
                                    <div className="table-responsive">
                                        <table className="table az-forn-tabela mb-0">
                                            <thead><tr><th>Pedido</th><th>Data</th><th>Status</th><th className="text-end">Bruto</th><th className="text-end">Líquido</th></tr></thead>
                                            <tbody>
                                                {dados.vendas.map((v) => (
                                                    <tr key={v.id}>
                                                        <td>#{v.numero}</td>
                                                        <td>{new Date(v.data).toLocaleDateString('pt-BR')}</td>
                                                        <td>{STATUS_VENDA[v.status] || v.status}</td>
                                                        <td className="text-end">{brl(v.bruto)}</td>
                                                        <td className="text-end">{brl(v.saldo)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="col-xl-5">
                            <div className="az-saude-card">
                                <h6 className="fw-bold mb-2">Repasses do iFood</h6>
                                {dados.repasses.length === 0 ? <div className="small text-muted">Nenhum repasse com pagamento neste período.</div> : (
                                    dados.repasses.map((r) => (
                                        <div key={r.id} className="d-flex justify-content-between small py-2 border-bottom">
                                            <div>
                                                <div className="fw-semibold">{r.pagoEm ? new Date(`${r.pagoEm}T12:00:00`).toLocaleDateString('pt-BR') : '—'} · {STATUS_REPASSE[r.status] || r.status}</div>
                                                <div className="text-muted">Vendas de {r.periodo}{r.banco ? ` · ${r.banco}` : ''}</div>
                                            </div>
                                            <div className="fw-bold">{brl(r.valor)}</div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                    <p className="small text-muted mt-2">Valores informados pelo iFood. As taxas e o repasse final seguem o extrato oficial do Portal do Parceiro.</p>
                </>
            )}
        </div>
    );
};

export default IfoodFinanceiro;
