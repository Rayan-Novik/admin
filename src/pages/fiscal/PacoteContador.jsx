import React, { useCallback, useEffect, useState } from 'react';
import { Spinner, Form } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { Download, RefreshCw, AlertTriangle, XCircle, CheckCircle2, CloudDownload, FileArchive } from 'lucide-react';
import api from '../../services/api';

// Exportar para o Contador: XMLs + resumo por CFOP do mês ou do ano, num ZIP.
// Todo o cálculo é feito no backend a partir dos XMLs autorizados (documento oficial).

const hoje = new Date();
const mesAnterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
const fmtMes = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const n2 = (v) => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const PacoteContador = () => {
    const [tipo, setTipo] = useState('MENSAL');
    const [mes, setMes] = useState(fmtMes(mesAnterior));
    const [ano, setAno] = useState(String(hoje.getMonth() === 0 ? hoje.getFullYear() - 1 : hoje.getFullYear()));
    const [teste, setTeste] = useState(false);
    const [resumo, setResumo] = useState(null);
    const [carregando, setCarregando] = useState(false);
    const [baixando, setBaixando] = useState(false);
    const [completando, setCompletando] = useState(null);

    const periodo = tipo === 'MENSAL' ? mes : ano;
    const ambiente = teste ? 2 : 1;

    const carregar = useCallback(async () => {
        if (!periodo) return;
        setCarregando(true);
        try {
            const { data } = await api.get(`/fiscal/contador/resumo?periodo=${periodo}&ambiente=${ambiente}`);
            setResumo(data);
        } catch (e) {
            setResumo(null);
            toast.error(e.response?.data?.error || 'Não foi possível montar o resumo.');
        } finally {
            setCarregando(false);
        }
    }, [periodo, ambiente]);

    useEffect(() => { carregar(); }, [carregar]);

    const buscarProtocolos = async () => {
        setCompletando({ feitas: 0, erros: [] });
        let erros = [];
        let feitas = 0;
        try {
            // A rota trata até 40 notas por vez; repete até terminar
            for (let i = 0; i < 50; i++) {
                const { data } = await api.post('/fiscal/contador/completar-xmls', { periodo, ambiente });
                feitas += data.processadas;
                erros = erros.concat(data.erros || []);
                setCompletando({ feitas, erros, restantes: data.restantes });
                if (!data.restantes || data.processadas === 0) break;
            }
            if (erros.length) toast.warn(`${erros.length} nota(s) não puderam ser completadas. Veja a lista.`);
            else toast.success('Protocolos buscados na SEFAZ.');
        } catch (e) {
            toast.error(e.response?.data?.error || 'Erro ao consultar a SEFAZ.');
        } finally {
            await carregar();
            setCompletando(c => (c ? { ...c, fim: true } : null));
        }
    };

    const baixar = async () => {
        setBaixando(true);
        try {
            const resp = await api.get(`/fiscal/contador/pacote?periodo=${periodo}&ambiente=${ambiente}`, { responseType: 'blob' });
            const disp = resp.headers?.['content-disposition'] || '';
            const nome = (disp.match(/filename="?([^"]+)"?/) || [])[1] || `contador-${periodo}.zip`;
            const url = URL.createObjectURL(resp.data);
            const a = document.createElement('a');
            a.href = url;
            a.download = nome;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 2000);
            toast.success('Pacote baixado.');
        } catch (e) {
            let msg = 'Erro ao gerar o pacote.';
            try { msg = JSON.parse(await e.response?.data?.text())?.error || msg; } catch { /* resposta não é JSON */ }
            toast.error(msg);
        } finally {
            setBaixando(false);
        }
    };

    const t = resumo?.totais;
    const faltaProtocolo = t && (t.xml_sem_protocolo > 0 || t.canceladas_sem_evento > 0);
    const erros = resumo?.problemas?.filter(p => p.nivel === 'erro') || [];
    const avisos = resumo?.problemas?.filter(p => p.nivel !== 'erro') || [];
    const anos = Array.from({ length: 6 }, (_, i) => String(hoje.getFullYear() - i));

    return (
        <div className="container-fluid mt-3 pb-5">
            <div className="mb-4">
                <h4 className="fw-bold mb-1">Exportar para o Contador</h4>
                <p className="text-muted mb-0">
                    Gera um arquivo .zip com os XMLs das notas do período e um resumo por CFOP, pronto para enviar ao seu contador.
                </p>
            </div>

            {/* Período */}
            <div className="az-saude-card mb-4">
                <div className="d-flex flex-wrap align-items-end gap-3">
                    <div>
                        <Form.Label className="small fw-semibold mb-1">Período</Form.Label>
                        <div className="btn-group d-flex" role="group">
                            <button type="button" className={`btn ${tipo === 'MENSAL' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setTipo('MENSAL')}>Mensal</button>
                            <button type="button" className={`btn ${tipo === 'ANUAL' ? 'btn-primary' : 'btn-outline-primary'}`} onClick={() => setTipo('ANUAL')}>Anual</button>
                        </div>
                    </div>
                    {tipo === 'MENSAL' ? (
                        <div>
                            <Form.Label className="small fw-semibold mb-1">Mês</Form.Label>
                            <Form.Control type="month" value={mes} max={fmtMes(hoje)} onChange={e => setMes(e.target.value)} style={{ width: 190 }} />
                        </div>
                    ) : (
                        <div>
                            <Form.Label className="small fw-semibold mb-1">Ano</Form.Label>
                            <Form.Select value={ano} onChange={e => setAno(e.target.value)} style={{ width: 140 }}>
                                {anos.map(a => <option key={a} value={a}>{a}</option>)}
                            </Form.Select>
                        </div>
                    )}
                    <Form.Check
                        type="switch"
                        id="pacote-teste"
                        className="mb-2"
                        label="Notas de teste (homologação)"
                        checked={teste}
                        onChange={e => setTeste(e.target.checked)}
                    />
                    <div className="ms-auto d-flex gap-2">
                        <button type="button" className="btn btn-outline-secondary" onClick={carregar} disabled={carregando} title="Atualizar">
                            <RefreshCw size={16} />
                        </button>
                        <button type="button" className="btn btn-primary" onClick={baixar} disabled={baixando || carregando || !resumo}>
                            {baixando ? <Spinner size="sm" animation="border" /> : <><Download size={16} className="me-2" />Baixar pacote (.zip)</>}
                        </button>
                    </div>
                </div>
                {teste && (
                    <div className="small mt-3 az-saude-aviso">
                        Você está vendo notas de <strong>teste</strong>, que não têm valor fiscal. Para o contador, desligue esta opção.
                    </div>
                )}
            </div>

            {carregando && !resumo ? (
                <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
            ) : resumo && (
                <>
                    {/* Totais */}
                    <div className="row g-3 mb-4">
                        {[
                            { rotulo: 'Vendas autorizadas', valor: brl(t.valor_vendas), sub: `${t.notas_autorizadas} nota(s)` },
                            { rotulo: 'Canceladas', valor: brl(t.valor_canceladas), sub: `${t.notas_canceladas} nota(s) — fora do faturamento` },
                            { rotulo: 'Compras importadas', valor: brl(t.valor_compras), sub: `${t.compras} nota(s) de fornecedor` },
                            { rotulo: 'Pontos a conferir', valor: String(resumo.problemas.length), sub: erros.length ? `${erros.length} grave(s)` : 'nenhum grave' }
                        ].map(c => (
                            <div className="col-6 col-lg-3" key={c.rotulo}>
                                <div className="az-saude-card h-100 py-3">
                                    <div className="small text-muted">{c.rotulo}</div>
                                    <div className="fs-4 fw-bold">{c.valor}</div>
                                    <div className="small text-muted">{c.sub}</div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Protocolos faltando */}
                    {faltaProtocolo && (
                        <div className="az-saude-item mb-3" style={{ borderLeftColor: 'var(--az-warning, #c27a00)' }}>
                            <CloudDownload size={20} style={{ color: 'var(--az-warning, #c27a00)', flexShrink: 0, marginTop: 2 }} />
                            <div className="flex-grow-1">
                                <div className="fw-semibold">
                                    {t.xml_sem_protocolo > 0 && `${t.xml_sem_protocolo} nota(s) salvas sem o protocolo da SEFAZ`}
                                    {t.xml_sem_protocolo > 0 && t.canceladas_sem_evento > 0 && ' e '}
                                    {t.canceladas_sem_evento > 0 && `${t.canceladas_sem_evento} cancelamento(s) sem o XML oficial`}
                                </div>
                                <div className="small text-muted mt-1">
                                    O contador precisa do XML com o protocolo de autorização. O sistema busca esses dados na SEFAZ pela chave de cada nota; nada é alterado na nota.
                                </div>
                                {completando && (
                                    <div className="small mt-2">
                                        {completando.fim ? 'Concluído: ' : 'Consultando... '}{completando.feitas} nota(s) consultadas
                                        {completando.erros?.length > 0 && (
                                            <ul className="mb-0 mt-1 text-danger">
                                                {completando.erros.slice(0, 5).map((e, i) => <li key={i}>{e.nota}: {e.erro}</li>)}
                                            </ul>
                                        )}
                                    </div>
                                )}
                            </div>
                            <button type="button" className="btn btn-primary btn-sm flex-shrink-0" onClick={buscarProtocolos} disabled={!!completando && !completando.fim}>
                                {completando && !completando.fim ? <Spinner size="sm" animation="border" /> : 'Buscar protocolos na SEFAZ'}
                            </button>
                        </div>
                    )}

                    {/* Problemas */}
                    {resumo.problemas.length > 0 && (
                        <div className="az-saude-card mb-4">
                            <h6 className="fw-bold mb-3">Pontos a conferir antes de enviar</h6>
                            <div className="d-flex flex-column gap-2">
                                {[...erros, ...avisos].slice(0, 30).map((p, i) => {
                                    const Icon = p.nivel === 'erro' ? XCircle : AlertTriangle;
                                    const cor = p.nivel === 'erro' ? 'var(--az-danger, #f23d4f)' : 'var(--az-warning, #c27a00)';
                                    return (
                                        <div key={i} className="d-flex gap-2 small align-items-start">
                                            <Icon size={16} style={{ color: cor, flexShrink: 0, marginTop: 2 }} />
                                            <div><strong>{p.nota}:</strong> {p.problema}</div>
                                        </div>
                                    );
                                })}
                                {resumo.problemas.length > 30 && <div className="small text-muted">...e mais {resumo.problemas.length - 30}. A lista completa vai no arquivo pendencias.csv.</div>}
                            </div>
                        </div>
                    )}

                    {/* Resumo por CFOP */}
                    <div className="az-saude-card mb-4">
                        <div className="d-flex align-items-center gap-2 mb-3">
                            <FileArchive size={18} />
                            <h6 className="fw-bold mb-0">Resumo por CFOP (notas autorizadas)</h6>
                        </div>
                        {resumo.por_cfop.length === 0 ? (
                            <div className="text-muted small d-flex align-items-center gap-2">
                                <CheckCircle2 size={16} /> Nenhuma nota autorizada neste período{teste ? '' : ' em produção'}.
                            </div>
                        ) : (
                            <div className="table-responsive">
                                <table className="table table-sm align-middle mb-0">
                                    <thead>
                                        <tr>
                                            <th>Modelo</th><th>CFOP</th><th>CST/CSOSN</th><th>IBS/CBS</th>
                                            <th className="text-end">Notas</th><th className="text-end">Valor produtos</th>
                                            <th className="text-end">Descontos</th><th className="text-end">ICMS</th><th className="text-end">ICMS ST</th>
                                            <th className="text-end">IBS</th><th className="text-end">CBS</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {resumo.por_cfop.map((g, i) => (
                                            <tr key={i}>
                                                <td>{g.modelo}</td><td className="font-monospace">{g.cfop}</td><td className="font-monospace">{g.cst}</td>
                                                <td className="font-monospace small">{g.cst_ibs_cbs ? `${g.cst_ibs_cbs} / ${g.cClassTrib}` : '—'}</td>
                                                <td className="text-end">{g.notas}</td><td className="text-end">{n2(g.vProd)}</td>
                                                <td className="text-end">{n2(g.vDesc)}</td><td className="text-end">{n2(g.vICMS)}</td><td className="text-end">{n2(g.vICMSST)}</td>
                                                <td className="text-end">{n2(g.vIBS)}</td><td className="text-end">{n2(g.vCBS)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                        {resumo.tipo === 'ANUAL' && resumo.por_mes.length > 0 && (
                            <div className="small text-muted mt-3">
                                Por mês: {resumo.por_mes.map(m => `${m.mes.slice(5)}/${m.mes.slice(0, 4)}: ${brl(m.valor)} (${m.qtd})`).join(' · ')}
                            </div>
                        )}
                    </div>

                    <div className="small text-muted">
                        O pacote traz: XMLs das notas autorizadas e canceladas (com protocolo), eventos de cancelamento e carta de correção,
                        XMLs das compras importadas, resumo por CFOP, lista de notas e de compras. Ele não substitui a apuração do contador (PGDAS-D, DEFIS ou SPED).
                    </div>
                </>
            )}
        </div>
    );
};

export default PacoteContador;
