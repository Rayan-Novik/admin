import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { MODULOS_PLANO, nomeDoModulo } from '../../services/modulosLoja';

/*
 * Gestão SaaS › Revendedores
 * O revendedor cobra a loja quanto quiser. A Azun cobra do revendedor, uma vez por mês,
 * o repasse de cada loja dele (preço de repasse do plano, nunca abaixo do mínimo, + adicionais).
 * Abas: Revendedores · Faturas do mês · Preços e regras
 */

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const hojeCompetencia = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const nomeCompetencia = (c) => {
    const [a, m] = String(c).split('-').map(Number);
    if (!a || !m) return c;
    const t = new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    return t.charAt(0).toUpperCase() + t.slice(1);
};
const dataBR = (d) => (d ? new Date(d).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '—');
const msgErro = (e, padrao) => e?.response?.data?.message || padrao;

const NOMES_ADICIONAL = { CAIXA_EXTRA: 'Caixa extra', USUARIO_EXTRA: 'Usuário extra' };
const nomeAdicional = (i) => (i.tipo === 'MODULO' ? `Módulo ${nomeDoModulo(i.codigo)}` : NOMES_ADICIONAL[i.tipo] || i.tipo);

const SITUACAO_CLASSE = { PAGA: 'is-ok', CANCELADA: 'is-neutro', ABERTA: 'is-neutro', VENCE_LOGO: 'is-aviso', ATRASADA: 'is-aviso', BLOQUEIO: 'is-perigo' };
const Situacao = ({ s }) => (s ? <span className={`az-rev-tag ${SITUACAO_CLASSE[s.codigo] || ''}`}>{s.texto}</span> : <span className="az-rev-tag is-neutro">Sem fatura</span>);

const ABAS = [
    { id: 'revendedores', nome: 'Revendedores', icone: 'bi-people' },
    { id: 'faturas', nome: 'Faturas do mês', icone: 'bi-receipt' },
    { id: 'regras', nome: 'Preços e regras', icone: 'bi-sliders' },
];

// ============================================================================
const RevendaPage = () => {
    const [aba, setAba] = useState('revendedores');
    const [competencia, setCompetencia] = useState(hojeCompetencia());
    const [abrirId, setAbrirId] = useState(null);

    return (
        <div className="az-cargos az-revenda">
            <div className="az-cargos__topo">
                <div>
                    <h1 className="az-cargos__titulo">Revendedores</h1>
                    <p className="az-cargos__sub">O revendedor cobra a loja quanto quiser. Todo mês a Azun cobra dele o repasse de cada loja: o preço de repasse do plano (nunca abaixo do mínimo) mais os adicionais.</p>
                </div>
                <label className="az-revenda__mes">
                    <span>Mês</span>
                    <input type="month" className="form-control" value={competencia} onChange={(e) => e.target.value && setCompetencia(e.target.value)} />
                </label>
            </div>

            <div className="az-revenda__abas" role="tablist">
                {ABAS.map(a => (
                    <button key={a.id} type="button" role="tab" aria-selected={aba === a.id} className={`az-modelo ${aba === a.id ? 'is-on' : ''}`} onClick={() => setAba(a.id)}>
                        <i className={`bi ${a.icone}`} aria-hidden="true"></i>{a.nome}
                    </button>
                ))}
            </div>

            {aba === 'revendedores' && <AbaRevendedores competencia={competencia} onAbrir={setAbrirId} />}
            {aba === 'faturas' && <AbaFaturas competencia={competencia} onAbrir={setAbrirId} />}
            {aba === 'regras' && <AbaRegras />}

            {abrirId && <PainelRevendedor id={abrirId} competencia={competencia} onFechar={() => setAbrirId(null)} />}
        </div>
    );
};

// ============================================================================
// ABA: REVENDEDORES
// ============================================================================
const AbaRevendedores = ({ competencia, onAbrir }) => {
    const [dados, setDados] = useState(null);
    const [novo, setNovo] = useState(false);
    const [versao, setVersao] = useState(0);

    useEffect(() => {
        let ativo = true;
        setDados(null);
        api.get(`/revenda/revendedores?competencia=${competencia}`)
            .then(({ data }) => { if (ativo) setDados(data.revendedores); })
            .catch((e) => { toast.error(msgErro(e, 'Não foi possível carregar os revendedores.')); if (ativo) setDados([]); });
        return () => { ativo = false; };
    }, [competencia, versao]);

    useEffect(() => {
        const atualizar = () => setVersao(v => v + 1);
        window.addEventListener('azun:revenda', atualizar);
        return () => window.removeEventListener('azun:revenda', atualizar);
    }, []);

    if (!dados) return <div className="text-center p-5"><Spinner animation="border" variant="primary" /></div>;

    const decidir = async (r, acao) => {
        try {
            await api.post(`/revenda/revendedores/${r.id}/${acao}`);
            toast.success(acao === 'aprovar' ? `${r.nome} aprovado. Já pode entrar no portal.` : 'Cadastro recusado.');
            setVersao(v => v + 1);
        } catch (e) { toast.error(msgErro(e, 'Não foi possível concluir.')); }
    };

    const pendentes = dados.filter(r => r.status === 'PENDENTE');
    const ativos = dados.filter(r => r.ativo && r.status === 'APROVADO');
    const totalLojas = ativos.reduce((s, r) => s + r.qtd_lojas, 0);
    const totalMes = ativos.reduce((s, r) => s + r.previa_total, 0);
    const bloqueados = dados.filter(r => r.bloqueado).length;

    return (
        <>
            <div className="az-revenda__resumo">
                <div className="az-revenda__numero"><strong>{ativos.length}</strong><span>revendedores ativos</span></div>
                <div className="az-revenda__numero"><strong>{totalLojas}</strong><span>lojas de revenda</span></div>
                <div className="az-revenda__numero"><strong>{brl(totalMes)}</strong><span>a receber em {nomeCompetencia(competencia).toLowerCase()}</span></div>
                {bloqueados > 0 && <div className="az-revenda__numero is-perigo"><strong>{bloqueados}</strong><span>bloqueado(s) por atraso</span></div>}
                <button type="button" className="btn btn-primary px-4 ms-auto" onClick={() => setNovo(true)}><i className="bi bi-plus-lg me-2"></i>Novo revendedor</button>
            </div>

            {pendentes.length > 0 && (
                <section className="az-rev-pendentes">
                    <h2><i className="bi bi-hourglass-split"></i> {pendentes.length === 1 ? '1 cadastro aguardando' : `${pendentes.length} cadastros aguardando`} aprovação</h2>
                    {pendentes.map(r => (
                        <div key={r.id} className="az-rev-pendente">
                            <div className="az-rev-pendente__info">
                                <strong>{r.nome}</strong>
                                <small>{[r.email, r.telefone, r.cidade, r.documento].filter(Boolean).join(' · ')}</small>
                                {r.apresentacao && <p>{r.apresentacao}</p>}
                            </div>
                            <div className="az-rev-pendente__acoes">
                                {r.telefone && <a className="btn btn-light btn-sm" href={`https://wa.me/55${r.telefone}`} target="_blank" rel="noreferrer"><i className="bi bi-whatsapp me-1"></i>Conversar</a>}
                                <button type="button" className="btn btn-light btn-sm az-btn-excluir" onClick={() => decidir(r, 'recusar')}>Recusar</button>
                                <button type="button" className="btn btn-primary btn-sm" onClick={() => decidir(r, 'aprovar')}><i className="bi bi-check2 me-1"></i>Aprovar</button>
                            </div>
                        </div>
                    ))}
                </section>
            )}

            {dados.length === 0 ? (
                <div className="az-revenda__vazio">
                    <i className="bi bi-people"></i>
                    <h2>Nenhum revendedor ainda</h2>
                    <p>Cadastre o primeiro revendedor e depois escolha as lojas dele.</p>
                    <button type="button" className="btn btn-primary px-4" onClick={() => setNovo(true)}>Cadastrar revendedor</button>
                </div>
            ) : (
                <div className="az-revenda__grade">
                    {dados.filter(r => r.status !== 'PENDENTE').map(r => (
                        <article key={r.id} className={`az-rev-card ${!r.ativo || r.status === 'RECUSADO' ? 'is-inativo' : ''} ${r.bloqueado ? 'is-bloqueado' : ''}`}>
                            <header className="az-rev-card__topo">
                                <span className="az-rev-card__avatar">{String(r.nome).trim().charAt(0).toUpperCase()}</span>
                                <span className="az-rev-card__nome">{r.nome}<small>{r.telefone || r.email || 'Sem contato'}</small></span>
                                {r.status === 'RECUSADO' && <span className="az-rev-tag is-neutro">Recusado</span>}
                                {r.status !== 'RECUSADO' && !r.ativo && <span className="az-rev-tag is-neutro">Inativo</span>}
                                {r.bloqueado && <span className="az-rev-tag is-perigo">Bloqueado</span>}
                            </header>
                            <ul className="az-rev-card__info">
                                <li><i className="bi bi-shop"></i><strong>{r.qtd_lojas}</strong>&nbsp;{r.qtd_lojas === 1 ? 'loja' : 'lojas'}{r.desconto > 0 && <span className="az-rev-tag is-ok ms-2">{r.desconto}% de desconto</span>}</li>
                                <li><i className="bi bi-cash-coin"></i>Este mês: <strong>&nbsp;{brl(r.previa_total)}</strong></li>
                                <li><i className="bi bi-receipt"></i><Situacao s={r.fatura?.situacao} /></li>
                            </ul>
                            <button type="button" className="btn btn-light w-100" onClick={() => onAbrir(r.id)}>Abrir<i className="bi bi-arrow-right ms-2"></i></button>
                        </article>
                    ))}
                </div>
            )}

            {novo && (
                <ModalDadosRevendedor
                    onFechar={() => setNovo(false)}
                    onSalvo={(r) => { setNovo(false); setVersao(v => v + 1); onAbrir(r.id); }}
                />
            )}
        </>
    );
};

// ============================================================================
// MODAL: DADOS DO REVENDEDOR (criar ou editar)
// ============================================================================
const ModalDadosRevendedor = ({ revendedor, onFechar, onSalvo }) => {
    const [f, setF] = useState(() => ({
        nome: revendedor?.nome || '', documento: revendedor?.documento || '', email: revendedor?.email || '',
        telefone: revendedor?.telefone || '', chave_pix: revendedor?.chave_pix || '', dia_vencimento: revendedor?.dia_vencimento || 10,
        ativo: revendedor ? revendedor.ativo : true, observacoes: revendedor?.observacoes || '',
    }));
    const [salvando, setSalvando] = useState(false);
    const mudar = (e) => setF(x => ({ ...x, [e.target.name]: e.target.value }));

    const salvar = async (e) => {
        e.preventDefault();
        setSalvando(true);
        try {
            const { data } = revendedor
                ? await api.put(`/revenda/revendedores/${revendedor.id}`, f)
                : await api.post('/revenda/revendedores', f);
            toast.success(revendedor ? 'Revendedor salvo.' : 'Revendedor cadastrado.');
            onSalvo(data);
        } catch (err) {
            toast.error(msgErro(err, 'Erro ao salvar o revendedor.'));
        } finally {
            setSalvando(false);
        }
    };

    return (
        <Modal show onHide={onFechar} centered size="lg" fullscreen="md-down" dialogClassName="az-cargo-modal">
            <Modal.Header closeButton><Modal.Title>{revendedor ? 'Editar revendedor' : 'Novo revendedor'}</Modal.Title></Modal.Header>
            <form onSubmit={salvar} className="az-cargo-form">
                <Modal.Body>
                    <div className="row g-3">
                        <div className="col-md-8"><label className="az-cargo-editor__campo mb-0"><span>Nome ou empresa</span><input className="form-control" name="nome" required value={f.nome} onChange={mudar} placeholder="Ex.: João Automação" /></label></div>
                        <div className="col-md-4"><label className="az-cargo-editor__campo mb-0"><span>CPF ou CNPJ</span><input className="form-control" name="documento" value={f.documento} onChange={mudar} inputMode="numeric" /></label></div>
                        <div className="col-md-6"><label className="az-cargo-editor__campo mb-0"><span>WhatsApp</span><input className="form-control" name="telefone" value={f.telefone} onChange={mudar} placeholder="92999998888" inputMode="tel" /></label></div>
                        <div className="col-md-6"><label className="az-cargo-editor__campo mb-0"><span>E-mail</span><input className="form-control" type="email" name="email" value={f.email} onChange={mudar} /></label></div>
                        <div className="col-md-8"><label className="az-cargo-editor__campo mb-0"><span>Chave Pix (para devoluções e acertos)</span><input className="form-control" name="chave_pix" value={f.chave_pix} onChange={mudar} /></label></div>
                        <div className="col-md-4"><label className="az-cargo-editor__campo mb-0"><span>Vencimento da fatura</span><div className="input-group"><span className="input-group-text">dia</span><input className="form-control" type="number" min="1" max="28" name="dia_vencimento" value={f.dia_vencimento} onChange={mudar} /></div></label></div>
                        <div className="col-12"><label className="az-cargo-editor__campo mb-0"><span>Observações (só você vê)</span><textarea className="form-control" rows={2} name="observacoes" value={f.observacoes} onChange={mudar} /></label></div>
                        {revendedor && (
                            <div className="col-12">
                                <button type="button" className={`az-acesso ${f.ativo ? 'is-on' : ''}`} role="switch" aria-checked={!!f.ativo} onClick={() => setF(x => ({ ...x, ativo: !x.ativo }))}>
                                    <span className="az-acesso__icone"><i className="bi bi-person-check"></i></span>
                                    <span className="az-acesso__texto"><span className="az-acesso__nome">Revendedor ativo</span><span className="az-acesso__ajuda">Desativado, não recebe fatura nova. As lojas continuam ligadas a ele.</span></span>
                                    <span className="az-chave" aria-hidden="true"><span className="az-chave__bola"></span></span>
                                </button>
                            </div>
                        )}
                    </div>
                </Modal.Body>
                <Modal.Footer>
                    <button type="button" className="btn btn-light" onClick={onFechar} disabled={salvando}>Cancelar</button>
                    <button type="submit" className="btn btn-primary px-4" disabled={salvando}>{salvando && <Spinner size="sm" className="me-2" />}Salvar</button>
                </Modal.Footer>
            </form>
        </Modal>
    );
};

// ============================================================================
// PAINEL DO REVENDEDOR: lojas, cálculo do mês e faturas
// ============================================================================
const PainelRevendedor = ({ id, competencia, onFechar }) => {
    const [dados, setDados] = useState(null);
    const [todasLojas, setTodasLojas] = useState([]);
    const [editarDados, setEditarDados] = useState(false);
    const [lojaAberta, setLojaAberta] = useState(null);
    const [adicionar, setAdicionar] = useState('');
    const [ocupado, setOcupado] = useState(false);

    const carregar = useCallback(async () => {
        try {
            const [d, l] = await Promise.all([
                api.get(`/revenda/revendedores/${id}?competencia=${competencia}`),
                api.get('/revenda/lojas'),
            ]);
            setDados(d.data);
            setTodasLojas(l.data);
        } catch (e) {
            toast.error(msgErro(e, 'Não foi possível abrir o revendedor.'));
            onFechar();
        }
    }, [id, competencia, onFechar]);

    useEffect(() => { carregar(); }, [carregar]);

    const avisarLista = () => window.dispatchEvent(new Event('azun:revenda'));

    const salvarLoja = async (idLoja, corpo, ok) => {
        setOcupado(true);
        try {
            await api.put(`/revenda/lojas/${idLoja}`, corpo);
            if (ok) toast.success(ok);
            await carregar();
            avisarLista();
        } catch (e) {
            toast.error(msgErro(e, 'Erro ao salvar a loja.'));
        } finally {
            setOcupado(false);
        }
    };

    const gerarFatura = async () => {
        setOcupado(true);
        try {
            const { data } = await api.post('/revenda/faturas/gerar', { competencia, id_revendedor: id });
            const r = data.resultado?.[0];
            toast[r?.motivo ? 'info' : 'success'](r?.motivo === 'já paga' ? 'A fatura deste mês já está paga.' : r?.motivo === 'sem lojas' ? 'Este revendedor não tem lojas ativas.' : 'Fatura do mês gerada.');
            await carregar();
            avisarLista();
        } catch (e) {
            toast.error(msgErro(e, 'Erro ao gerar a fatura.'));
        } finally {
            setOcupado(false);
        }
    };

    if (!dados) {
        return <Modal show onHide={onFechar} centered><Modal.Body className="text-center p-5"><Spinner animation="border" variant="primary" /></Modal.Body></Modal>;
    }

    const { revendedor: r, previa, lojas, faturas } = dados;
    const linhaDa = (idLoja) => previa.linhas.find(l => l.id_loja === idLoja);
    const livres = todasLojas.filter(l => !l.id_revendedor);
    const faturaDoMes = faturas.find(f => f.competencia === competencia);

    return (
        <Modal show onHide={onFechar} centered size="xl" fullscreen="lg-down" scrollable dialogClassName="az-cargo-modal">
            <Modal.Header closeButton>
                <Modal.Title>{r.nome}{r.bloqueado && <span className="az-rev-tag is-perigo ms-2 align-middle">Bloqueado</span>}{!r.ativo && <span className="az-rev-tag is-neutro ms-2 align-middle">Inativo</span>}</Modal.Title>
            </Modal.Header>
            <Modal.Body className="az-plano-editor">
                <section className="az-plano-editor__secao">
                    <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
                        <ul className="az-rev-dados">
                            <li><i className="bi bi-whatsapp"></i>{r.telefone ? <a href={`https://wa.me/55${r.telefone}`} target="_blank" rel="noreferrer">{r.telefone}</a> : '—'}</li>
                            <li><i className="bi bi-envelope"></i>{r.email || '—'}</li>
                            <li><i className="bi bi-person-vcard"></i>{r.documento || '—'}</li>
                            <li><i className="bi bi-calendar-event"></i>Vence todo dia {r.dia_vencimento}</li>
                            <li><i className="bi bi-qr-code"></i>{r.chave_pix || 'Sem chave Pix'}</li>
                        </ul>
                        <button type="button" className="btn btn-light" onClick={() => setEditarDados(true)}><i className="bi bi-pencil me-2"></i>Editar dados</button>
                    </div>
                    {r.observacoes && <p className="az-rev-obs">{r.observacoes}</p>}
                    {r.apresentacao && <p className="az-rev-obs"><strong>Apresentação no cadastro:</strong> {r.apresentacao}</p>}
                    <AcessoPortal r={r} onMudou={carregar} />
                </section>

                <section className="az-plano-editor__secao">
                    <h3 className="az-plano-editor__titulo"><span>1</span> Lojas deste revendedor</h3>
                    <div className="az-rev-adicionar">
                        <select className="form-select" value={adicionar} onChange={(e) => setAdicionar(e.target.value)} aria-label="Escolher loja para adicionar">
                            <option value="">Escolher uma loja sem revendedor…</option>
                            {livres.map(l => <option key={l.id} value={l.id}>{l.nome_fantasia} · {l.plano || 'sem plano'}{!l.ativo ? ' (inativa)' : ''}</option>)}
                        </select>
                        <button type="button" className="btn btn-primary" disabled={!adicionar || ocupado} onClick={() => { salvarLoja(adicionar, { id_revendedor: id }, 'Loja adicionada ao revendedor.'); setAdicionar(''); }}>
                            <i className="bi bi-plus-lg me-1"></i>Adicionar
                        </button>
                    </div>

                    {lojas.length === 0 ? (
                        <p className="text-muted mb-0 mt-3">Nenhuma loja ainda. Escolha acima as lojas que este revendedor vendeu.</p>
                    ) : (
                        <div className="az-rev-lojas">
                            {lojas.map(l => {
                                const linha = linhaDa(l.id);
                                return (
                                    <div key={l.id} className={`az-rev-loja ${!l.ativo ? 'is-inativa' : ''}`}>
                                        <div className="az-rev-loja__nome">
                                            <strong>{l.nome_fantasia}</strong>
                                            <small>{l.plano || 'Sem plano'}{l.revenda_preco_cliente !== null ? ` · ele cobra ${brl(l.revenda_preco_cliente)}` : ''}{!l.ativo ? ' · inativa (não cobra)' : ''}</small>
                                            {l.revenda_adicionais.modulos.length + l.revenda_adicionais.caixas_extra + l.revenda_adicionais.usuarios_extra > 0 && (
                                                <span className="az-rev-loja__extras">
                                                    {l.revenda_adicionais.modulos.map(m => <span key={m} className="az-plano-modulo">{nomeDoModulo(m)}</span>)}
                                                    {l.revenda_adicionais.caixas_extra > 0 && <span className="az-plano-modulo">+{l.revenda_adicionais.caixas_extra} caixa(s)</span>}
                                                    {l.revenda_adicionais.usuarios_extra > 0 && <span className="az-plano-modulo">+{l.revenda_adicionais.usuarios_extra} usuário(s)</span>}
                                                </span>
                                            )}
                                        </div>
                                        <div className="az-rev-loja__valor">
                                            {linha ? (linha.primeiro_mes_gratis ? <><strong>{brl(0)}</strong><small>1º mês grátis</small></> : <><strong>{brl(linha.total)}</strong><small>repasse no mês</small></>) : <small>—</small>}
                                        </div>
                                        <div className="az-rev-loja__acoes">
                                            <button type="button" className="btn btn-light btn-sm" onClick={() => setLojaAberta(l)}><i className="bi bi-sliders me-1"></i>Ajustar</button>
                                            <button type="button" className="btn btn-light btn-sm az-btn-excluir" title="Tirar do revendedor" disabled={ocupado} onClick={() => salvarLoja(l.id, { id_revendedor: null }, 'Loja tirada do revendedor.')}><i className="bi bi-x-lg"></i></button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                <section className="az-plano-editor__secao">
                    <h3 className="az-plano-editor__titulo"><span>2</span> Conta de {nomeCompetencia(competencia).toLowerCase()}</h3>
                    {previa.linhas.length === 0 ? <p className="text-muted mb-0">Sem lojas ativas neste mês.</p> : (
                        <div className="table-responsive">
                            <table className="table az-rev-tabela mb-0">
                                <thead><tr><th>Loja</th><th>Plano</th><th className="text-end">Repasse do plano</th><th>Adicionais</th><th className="text-end">Total</th></tr></thead>
                                <tbody>
                                    {previa.linhas.map(l => (
                                        <tr key={l.id_loja}>
                                            <td>{l.loja}{l.primeiro_mes_gratis && <span className="az-rev-tag is-ok ms-2">1º mês grátis</span>}</td>
                                            <td>{l.plano || '—'}</td>
                                            <td className="text-end">{brl(l.repasse_plano)}{l.desconto > 0 && <small className="d-block text-muted">{brl(l.repasse_cheio)} − {l.desconto}%</small>}</td>
                                            <td>{l.adicionais.length ? l.adicionais.map((i, k) => <small key={k} className="d-block">{nomeAdicional(i)}{i.qtd > 1 ? ` × ${i.qtd}` : ''}: {brl(i.total)}</small>) : <small className="text-muted">—</small>}</td>
                                            <td className="text-end fw-bold">{brl(l.total)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot><tr><td colSpan={4}>{previa.qtd_lojas} loja(s){previa.desconto > 0 ? ` · ${previa.desconto}% de desconto por volume` : ''}</td><td className="text-end fw-bold">{brl(previa.total)}</td></tr></tfoot>
                            </table>
                        </div>
                    )}
                    <div className="d-flex flex-wrap align-items-center gap-2 mt-3">
                        <button type="button" className="btn btn-primary" disabled={ocupado || previa.linhas.length === 0} onClick={gerarFatura}>
                            {ocupado && <Spinner size="sm" className="me-2" />}{faturaDoMes ? 'Atualizar a fatura do mês' : 'Gerar a fatura do mês'}
                        </button>
                        {faturaDoMes && <span className="text-muted small">Fatura atual: {brl(faturaDoMes.valor)} · <Situacao s={faturaDoMes.situacao} /></span>}
                    </div>
                </section>

                <section className="az-plano-editor__secao">
                    <h3 className="az-plano-editor__titulo"><span>3</span> Faturas</h3>
                    {faturas.length === 0 ? <p className="text-muted mb-0">Nenhuma fatura ainda.</p> : (
                        <ListaFaturas faturas={faturas.map(f => ({ ...f, revendedor: r }))} mostrarRevendedor={false} onMudou={() => { carregar(); avisarLista(); }} />
                    )}
                </section>
            </Modal.Body>

            {editarDados && <ModalDadosRevendedor revendedor={r} onFechar={() => setEditarDados(false)} onSalvo={() => { setEditarDados(false); carregar(); avisarLista(); }} />}
            {lojaAberta && <ModalLoja loja={lojaAberta} onFechar={() => setLojaAberta(null)} onSalvar={async (corpo) => { await salvarLoja(lojaAberta.id, corpo, 'Loja atualizada.'); setLojaAberta(null); }} />}
        </Modal>
    );
};

// ============================================================================
// ACESSO AO PORTAL DO REVENDEDOR: convite para criar a senha e link de indicação
// ============================================================================
const AcessoPortal = ({ r, onMudou }) => {
    const [gerando, setGerando] = useState(false);
    const [convite, setConvite] = useState(null);
    const copiar = async (t, ok) => { try { await navigator.clipboard.writeText(t); toast.success(ok); } catch { toast.info(t); } };

    const gerarConvite = async () => {
        setGerando(true);
        try {
            const { data } = await api.post(`/revenda/revendedores/${r.id}/convite`);
            setConvite(data.link);
            await copiar(data.link, 'Link do convite copiado. Vale por 7 dias.');
            onMudou?.();
        } catch (e) { toast.error(msgErro(e, 'Não foi possível gerar o convite.')); }
        finally { setGerando(false); }
    };

    const linkIndicacao = r.codigo ? `${window.location.origin}/register?ref=${r.codigo}` : null;
    const fone = String(r.telefone || '').replace(/\D/g, '');
    const textoConvite = convite && `Olá, ${r.nome}! Seu acesso ao Portal do Revendedor Azun está pronto. Crie sua senha por este link (vale 7 dias): ${convite}`;

    return (
        <div className="az-rev-portal">
            <div className="az-rev-portal__linha">
                <span><i className="bi bi-box-arrow-in-right me-1"></i>Portal: <strong>{r.status === 'PENDENTE' ? 'aguardando aprovação' : r.status === 'RECUSADO' ? 'recusado' : r.tem_senha ? 'com senha' : 'sem senha ainda'}</strong>{r.ultimo_acesso ? ` · último acesso ${new Date(r.ultimo_acesso).toLocaleDateString('pt-BR')}` : ''}</span>
                {r.status === 'APROVADO' && (
                    <button type="button" className="btn btn-light btn-sm" disabled={gerando || !r.email} title={!r.email ? 'Cadastre o e-mail: é o login dele' : ''} onClick={gerarConvite}>
                        {gerando ? <Spinner size="sm" /> : <><i className="bi bi-envelope-paper me-1"></i>{r.tem_senha ? 'Link para trocar a senha' : 'Gerar convite'}</>}
                    </button>
                )}
            </div>
            {convite && (
                <div className="az-rev-portal__linha">
                    <code className="az-rev-portal__link">{convite}</code>
                    {fone && <a className="btn btn-primary btn-sm" href={`https://wa.me/55${fone}?text=${encodeURIComponent(textoConvite)}`} target="_blank" rel="noreferrer"><i className="bi bi-whatsapp me-1"></i>Enviar</a>}
                </div>
            )}
            {linkIndicacao && (
                <div className="az-rev-portal__linha">
                    <span><i className="bi bi-link-45deg me-1"></i>Link de indicação (<strong>{r.codigo}</strong>):</span>
                    <code className="az-rev-portal__link">{linkIndicacao}</code>
                    <button type="button" className="btn btn-light btn-sm" onClick={() => copiar(linkIndicacao, 'Link de indicação copiado.')}><i className="bi bi-clipboard"></i></button>
                </div>
            )}
        </div>
    );
};

// ============================================================================
// MODAL: AJUSTAR A LOJA (preço que o revendedor cobra e adicionais)
// ============================================================================
const ModalLoja = ({ loja, onFechar, onSalvar }) => {
    const [preco, setPreco] = useState(loja.revenda_preco_cliente ?? '');
    const [a, setA] = useState(loja.revenda_adicionais);
    const [salvando, setSalvando] = useState(false);
    const alternar = (id) => setA(x => ({ ...x, modulos: x.modulos.includes(id) ? x.modulos.filter(m => m !== id) : [...x.modulos, id] }));

    const salvar = async () => {
        setSalvando(true);
        try { await onSalvar({ revenda_preco_cliente: preco === '' ? null : preco, adicionais: a }); } finally { setSalvando(false); }
    };

    return (
        <Modal show onHide={onFechar} centered size="lg" fullscreen="md-down" scrollable dialogClassName="az-cargo-modal">
            <Modal.Header closeButton><Modal.Title>{loja.nome_fantasia}</Modal.Title></Modal.Header>
            <Modal.Body className="az-plano-editor">
                <section className="az-plano-editor__secao">
                    <h3 className="az-plano-editor__titulo"><span>1</span> Quanto o revendedor cobra da loja</h3>
                    <div className="row g-3 align-items-end">
                        <div className="col-md-5">
                            <label className="az-cargo-editor__campo mb-0"><span>Mensalidade da loja (opcional)</span>
                                <div className="input-group"><span className="input-group-text">R$</span><input className="form-control" type="number" min="0" step="0.01" value={preco} onChange={(e) => setPreco(e.target.value)} placeholder="Ex.: 120,00" /></div>
                            </label>
                        </div>
                        <div className="col-md-7"><p className="text-muted small mb-1">Só para você acompanhar a margem dele. Não muda o que a Azun cobra.</p></div>
                    </div>
                </section>
                <section className="az-plano-editor__secao">
                    <h3 className="az-plano-editor__titulo"><span>2</span> Módulos avulsos</h3>
                    <p className="text-muted small">Libera para esta loja um módulo que o plano dela não tem. Cada um entra na fatura do revendedor.</p>
                    <div className="az-acessos__itens">
                        {MODULOS_PLANO.map(m => (
                            <button key={m.id} type="button" role="switch" aria-checked={a.modulos.includes(m.id)} className={`az-acesso ${a.modulos.includes(m.id) ? 'is-on' : ''}`} onClick={() => alternar(m.id)}>
                                <span className="az-acesso__icone"><i className={`bi ${m.icone}`}></i></span>
                                <span className="az-acesso__texto"><span className="az-acesso__nome">{m.nome}</span><span className="az-acesso__ajuda">{m.ajuda}</span></span>
                                <span className="az-chave" aria-hidden="true"><span className="az-chave__bola"></span></span>
                            </button>
                        ))}
                    </div>
                </section>
                <section className="az-plano-editor__secao">
                    <h3 className="az-plano-editor__titulo"><span>3</span> Extras</h3>
                    <div className="az-limites">
                        <label className="az-limite"><span className="az-limite__icone"><i className="bi bi-display"></i></span><span className="az-limite__nome">Caixas extras</span><input className="form-control" type="number" min="0" max="99" value={a.caixas_extra} onChange={(e) => setA(x => ({ ...x, caixas_extra: e.target.value }))} /></label>
                        <label className="az-limite"><span className="az-limite__icone"><i className="bi bi-people"></i></span><span className="az-limite__nome">Usuários extras</span><input className="form-control" type="number" min="0" max="999" value={a.usuarios_extra} onChange={(e) => setA(x => ({ ...x, usuarios_extra: e.target.value }))} /></label>
                    </div>
                    <p className="text-muted small mt-2 mb-0">Somam ao limite do plano da loja.</p>
                </section>
            </Modal.Body>
            <Modal.Footer>
                <button type="button" className="btn btn-light" onClick={onFechar} disabled={salvando}>Cancelar</button>
                <button type="button" className="btn btn-primary px-4" onClick={salvar} disabled={salvando}>{salvando && <Spinner size="sm" className="me-2" />}Salvar loja</button>
            </Modal.Footer>
        </Modal>
    );
};

// ============================================================================
// LISTA DE FATURAS (usada na aba e no painel do revendedor)
// ============================================================================
const ListaFaturas = ({ faturas, mostrarRevendedor = true, onMudou, onAbrir }) => {
    const [ocupado, setOcupado] = useState(null);
    const [confirmar, setConfirmar] = useState(null); // { fatura, acao }

    const acao = async (f, tipo, corpo) => {
        setOcupado(`${f.id}:${tipo}`);
        try {
            const { data } = await api.post(`/revenda/faturas/${f.id}/${tipo}`, corpo || {});
            if (tipo === 'cobrar') {
                if (data.pix_copia_cola) { await navigator.clipboard?.writeText(data.pix_copia_cola).catch(() => {}); toast.success('Pix gerado e copiado. Envie para o revendedor.'); }
                else toast.success('Cobrança gerada.');
            }
            if (tipo === 'pagar') toast.success('Fatura marcada como paga.');
            if (tipo === 'cancelar') toast.success('Fatura cancelada.');
            onMudou?.();
        } catch (e) {
            toast.error(msgErro(e, 'Não foi possível concluir.'));
        } finally {
            setOcupado(null);
        }
    };

    const copiar = async (texto) => {
        try { await navigator.clipboard.writeText(texto); toast.success('Pix copiado.'); } catch { toast.info(texto); }
    };

    const mensagemWhats = (f) => {
        const linhas = [`Olá, ${f.revendedor?.nome}! Sua fatura Azun de ${nomeCompetencia(f.competencia).toLowerCase()} ficou em ${brl(f.valor)}, com vencimento em ${dataBR(f.vencimento)}.`];
        if (f.pix_copia_cola) linhas.push('', 'Pix copia e cola:', f.pix_copia_cola);
        else if (f.url_pagamento) linhas.push('', `Pagar: ${f.url_pagamento}`);
        return `https://wa.me/55${String(f.revendedor?.telefone || '').replace(/\D/g, '')}?text=${encodeURIComponent(linhas.join('\n'))}`;
    };

    return (
        <div className="az-rev-faturas">
            {faturas.map(f => (
                <div key={f.id} className={`az-rev-fatura is-${String(f.status).toLowerCase()}`}>
                    <div className="az-rev-fatura__info">
                        <strong>{mostrarRevendedor ? f.revendedor?.nome : nomeCompetencia(f.competencia)}</strong>
                        <small>{f.itens?.qtd_lojas ?? f.itens?.linhas?.length ?? 0} loja(s) · vence {dataBR(f.vencimento)}{f.pago_em ? ` · paga em ${new Date(f.pago_em).toLocaleDateString('pt-BR')}` : ''}</small>
                    </div>
                    <div className="az-rev-fatura__valor"><strong>{brl(f.valor)}</strong><Situacao s={f.situacao} /></div>
                    <div className="az-rev-fatura__acoes">
                        {mostrarRevendedor && onAbrir && <button type="button" className="btn btn-light btn-sm" onClick={() => onAbrir(f.id_revendedor)}>Abrir</button>}
                        {f.status === 'PENDENTE' && (
                            <>
                                {f.pix_copia_cola
                                    ? <button type="button" className="btn btn-light btn-sm" onClick={() => copiar(f.pix_copia_cola)}><i className="bi bi-clipboard me-1"></i>Copiar Pix</button>
                                    : <button type="button" className="btn btn-light btn-sm" disabled={!!ocupado} onClick={() => acao(f, 'cobrar', { metodo: 'PIX' })}>{ocupado === `${f.id}:cobrar` ? <Spinner size="sm" /> : <><i className="bi bi-qr-code me-1"></i>Gerar Pix</>}</button>}
                                {f.revendedor?.telefone && <a className="btn btn-light btn-sm" href={mensagemWhats(f)} target="_blank" rel="noreferrer"><i className="bi bi-whatsapp me-1"></i>Enviar</a>}
                                <button type="button" className="btn btn-primary btn-sm" disabled={!!ocupado} onClick={() => setConfirmar({ fatura: f, acao: 'pagar' })}><i className="bi bi-check2 me-1"></i>Recebi</button>
                                <button type="button" className="btn btn-light btn-sm az-btn-excluir" title="Cancelar fatura" disabled={!!ocupado} onClick={() => setConfirmar({ fatura: f, acao: 'cancelar' })}><i className="bi bi-x-lg"></i></button>
                            </>
                        )}
                    </div>
                </div>
            ))}

            <Modal show={!!confirmar} onHide={() => setConfirmar(null)} centered>
                <Modal.Header closeButton><Modal.Title className="fs-5 fw-semibold">{confirmar?.acao === 'pagar' ? 'Marcar como paga' : 'Cancelar fatura'}</Modal.Title></Modal.Header>
                <Modal.Body>
                    {confirmar?.acao === 'pagar'
                        ? <>Confirmar que você recebeu <strong>{brl(confirmar?.fatura.valor)}</strong> de <strong>{confirmar?.fatura.revendedor?.nome}</strong>? Se as lojas dele estavam bloqueadas, voltam a funcionar.</>
                        : <>Cancelar a fatura de <strong>{brl(confirmar?.fatura.valor)}</strong> de <strong>{confirmar?.fatura.revendedor?.nome}</strong>? Ela deixa de contar para bloqueio.</>}
                </Modal.Body>
                <Modal.Footer>
                    <button type="button" className="btn btn-light" onClick={() => setConfirmar(null)}>Voltar</button>
                    <button type="button" className={`btn px-4 ${confirmar?.acao === 'pagar' ? 'btn-primary' : 'btn-danger'}`} onClick={() => { const c = confirmar; setConfirmar(null); acao(c.fatura, c.acao); }}>
                        {confirmar?.acao === 'pagar' ? 'Marcar como paga' : 'Cancelar fatura'}
                    </button>
                </Modal.Footer>
            </Modal>
        </div>
    );
};

// ============================================================================
// ABA: FATURAS DO MÊS
// ============================================================================
const AbaFaturas = ({ competencia, onAbrir }) => {
    const [dados, setDados] = useState(null);
    const [gerando, setGerando] = useState(false);

    const carregar = useCallback(() => {
        api.get(`/revenda/faturas?competencia=${competencia}`)
            .then(({ data }) => setDados(data))
            .catch((e) => { toast.error(msgErro(e, 'Não foi possível carregar as faturas.')); setDados({ faturas: [], resumo: { total: 0, pago: 0, aberto: 0 } }); });
    }, [competencia]);

    useEffect(() => { setDados(null); carregar(); }, [carregar]);
    useEffect(() => {
        window.addEventListener('azun:revenda', carregar);
        return () => window.removeEventListener('azun:revenda', carregar);
    }, [carregar]);

    const gerarTodas = async () => {
        setGerando(true);
        try {
            const { data } = await api.post('/revenda/faturas/gerar', { competencia });
            const feitas = data.resultado.filter(r => r.mudou).length;
            toast.success(feitas ? `${feitas} fatura(s) gerada(s) ou atualizada(s).` : 'Nada para gerar: sem lojas ou já pagas.');
            carregar();
        } catch (e) {
            toast.error(msgErro(e, 'Erro ao gerar as faturas.'));
        } finally {
            setGerando(false);
        }
    };

    if (!dados) return <div className="text-center p-5"><Spinner animation="border" variant="primary" /></div>;
    const { faturas, resumo } = dados;

    return (
        <>
            <div className="az-revenda__resumo">
                <div className="az-revenda__numero"><strong>{brl(resumo.total)}</strong><span>faturado em {nomeCompetencia(competencia).toLowerCase()}</span></div>
                <div className="az-revenda__numero is-ok"><strong>{brl(resumo.pago)}</strong><span>recebido</span></div>
                <div className="az-revenda__numero"><strong>{brl(resumo.aberto)}</strong><span>em aberto</span></div>
                <button type="button" className="btn btn-primary px-4 ms-auto" onClick={gerarTodas} disabled={gerando}>
                    {gerando && <Spinner size="sm" className="me-2" />}Gerar faturas do mês
                </button>
            </div>
            <p className="text-muted small">As faturas são geradas sozinhas todo dia 1. Use o botão para gerar agora ou atualizar depois de mudar lojas e adicionais (fatura paga não muda).</p>
            {faturas.length === 0
                ? <div className="az-revenda__vazio"><i className="bi bi-receipt"></i><h2>Nenhuma fatura em {nomeCompetencia(competencia).toLowerCase()}</h2><p>Gere as faturas para cobrar os revendedores deste mês.</p></div>
                : <ListaFaturas faturas={faturas} onMudou={carregar} onAbrir={onAbrir} />}
        </>
    );
};

// ============================================================================
// ABA: PREÇOS E REGRAS
// ============================================================================
const AbaRegras = () => {
    const [regras, setRegras] = useState(null);
    const [planos, setPlanos] = useState([]);
    const [salvando, setSalvando] = useState(false);

    useEffect(() => {
        api.get('/revenda/regras')
            .then(({ data }) => { setRegras(data.regras); setPlanos(data.planos.map(p => ({ ...p, preco_repasse: p.preco_repasse ?? '' }))); })
            .catch((e) => toast.error(msgErro(e, 'Não foi possível carregar as regras.')));
    }, []);

    const exemplo = useMemo(() => {
        if (!regras) return null;
        const p = planos.find(x => Number(x.preco_mensal) > 0) || planos[0];
        if (!p) return null;
        const base = p.preco_repasse === '' ? regras.valor_minimo : Number(p.preco_repasse);
        return { plano: p.nome, valor: Math.max(regras.valor_minimo, base), venda: Number(p.preco_mensal) };
    }, [regras, planos]);

    if (!regras) return <div className="text-center p-5"><Spinner animation="border" variant="primary" /></div>;

    const set = (k, v) => setRegras(r => ({ ...r, [k]: v }));
    const setAd = (k, v) => setRegras(r => ({ ...r, adicionais: { ...r.adicionais, [k]: v } }));
    const setFaixa = (i, k, v) => setRegras(r => ({ ...r, faixas: r.faixas.map((f, j) => (j === i ? { ...f, [k]: v } : f)) }));

    const salvar = async () => {
        setSalvando(true);
        try {
            const { data } = await api.put('/revenda/regras', { regras, planos: planos.map(p => ({ id: p.id, preco_repasse: p.preco_repasse })) });
            setRegras(data.regras);
            toast.success('Preços e regras salvos. Valem para as próximas faturas.');
        } catch (e) {
            toast.error(msgErro(e, 'Erro ao salvar.'));
        } finally {
            setSalvando(false);
        }
    };

    return (
        <div className="az-plano-editor az-revenda__regras">
            <section className="az-plano-editor__secao">
                <h3 className="az-plano-editor__titulo"><span>1</span> Repasse por plano</h3>
                <p className="text-muted small">Quanto você cobra do revendedor por loja, em cada plano. Vazio = valor mínimo.</p>
                <div className="row g-3">
                    <div className="col-md-4">
                        <label className="az-cargo-editor__campo mb-0"><span>Valor mínimo por loja</span>
                            <div className="input-group"><span className="input-group-text">R$</span><input className="form-control" type="number" min="0" step="0.01" value={regras.valor_minimo} onChange={(e) => set('valor_minimo', e.target.value)} /></div>
                        </label>
                    </div>
                </div>
                <div className="table-responsive mt-3">
                    <table className="table az-rev-tabela mb-0">
                        <thead><tr><th>Plano</th><th className="text-end">Preço no site</th><th style={{ width: 200 }}>Repasse por loja</th><th className="text-end">Margem do revendedor no preço do site</th></tr></thead>
                        <tbody>
                            {planos.map((p, i) => {
                                const repasse = Math.max(Number(regras.valor_minimo) || 0, p.preco_repasse === '' ? Number(regras.valor_minimo) || 0 : Number(p.preco_repasse));
                                const margem = Number(p.preco_mensal) - repasse;
                                return (
                                    <tr key={p.id}>
                                        <td>{p.nome}{!p.ativo && <span className="az-rev-tag is-neutro ms-2">Fora de venda</span>}</td>
                                        <td className="text-end">{brl(p.preco_mensal)}</td>
                                        <td><div className="input-group input-group-sm"><span className="input-group-text">R$</span><input className="form-control" type="number" min="0" step="0.01" placeholder={`${regras.valor_minimo} (mínimo)`} value={p.preco_repasse} onChange={(e) => setPlanos(ps => ps.map((x, j) => (j === i ? { ...x, preco_repasse: e.target.value } : x)))} /></div></td>
                                        <td className={`text-end ${margem < 0 ? 'text-danger fw-bold' : ''}`}>{Number(p.preco_mensal) > 0 ? brl(margem) : '—'}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
                {exemplo && <p className="az-rev-exemplo"><i className="bi bi-lightbulb"></i> Exemplo: uma loja no plano <strong>{exemplo.plano}</strong> custa ao revendedor <strong>{brl(exemplo.valor)}</strong> por mês. Se ele cobrar o preço do site ({brl(exemplo.venda)}), fica com {brl(exemplo.venda - exemplo.valor)}.</p>}
            </section>

            <section className="az-plano-editor__secao">
                <h3 className="az-plano-editor__titulo"><span>2</span> Adicionais</h3>
                <div className="az-limites">
                    <label className="az-limite"><span className="az-limite__icone"><i className="bi bi-puzzle"></i></span><span className="az-limite__nome">Módulo avulso (R$)</span><input className="form-control" type="number" min="0" step="0.01" value={regras.adicionais.modulo} onChange={(e) => setAd('modulo', e.target.value)} /></label>
                    <label className="az-limite"><span className="az-limite__icone"><i className="bi bi-display"></i></span><span className="az-limite__nome">Caixa extra (R$)</span><input className="form-control" type="number" min="0" step="0.01" value={regras.adicionais.caixa_extra} onChange={(e) => setAd('caixa_extra', e.target.value)} /></label>
                    <label className="az-limite"><span className="az-limite__icone"><i className="bi bi-person-plus"></i></span><span className="az-limite__nome">Usuário extra (R$)</span><input className="form-control" type="number" min="0" step="0.01" value={regras.adicionais.usuario_extra} onChange={(e) => setAd('usuario_extra', e.target.value)} /></label>
                </div>
                <details className="az-rev-detalhes">
                    <summary>Preço diferente para algum módulo</summary>
                    <div className="az-rev-precos-modulo">
                        {MODULOS_PLANO.map(m => (
                            <label key={m.id} className="az-rev-preco-modulo">
                                <span><i className={`bi ${m.icone}`}></i>{m.nome}</span>
                                <div className="input-group input-group-sm"><span className="input-group-text">R$</span>
                                    <input className="form-control" type="number" min="0" step="0.01" placeholder={String(regras.adicionais.modulo)} value={regras.precos_modulo[m.id] ?? ''} onChange={(e) => setRegras(r => { const pm = { ...r.precos_modulo }; if (e.target.value === '') delete pm[m.id]; else pm[m.id] = e.target.value; return { ...r, precos_modulo: pm }; })} />
                                </div>
                            </label>
                        ))}
                    </div>
                </details>
            </section>

            <section className="az-plano-editor__secao">
                <h3 className="az-plano-editor__titulo"><span>3</span> Desconto por volume</h3>
                <p className="text-muted small">Desconto no repasse do plano conforme o número de lojas ativas do revendedor. Nunca fica abaixo do valor mínimo.</p>
                <div className="az-rev-faixas">
                    {regras.faixas.map((f, i) => (
                        <div key={i} className="az-rev-faixa">
                            <span>A partir de</span>
                            <input className="form-control form-control-sm" type="number" min="1" value={f.min_lojas} onChange={(e) => setFaixa(i, 'min_lojas', e.target.value)} />
                            <span>lojas:</span>
                            <div className="input-group input-group-sm" style={{ width: 110 }}><input className="form-control" type="number" min="0" max="90" value={f.desconto} onChange={(e) => setFaixa(i, 'desconto', e.target.value)} /><span className="input-group-text">%</span></div>
                            <button type="button" className="btn btn-light btn-sm az-btn-excluir" title="Tirar faixa" onClick={() => set('faixas', regras.faixas.filter((_, j) => j !== i))}><i className="bi bi-x-lg"></i></button>
                        </div>
                    ))}
                    <button type="button" className="btn btn-light btn-sm" onClick={() => set('faixas', [...regras.faixas, { min_lojas: (Number(regras.faixas.at(-1)?.min_lojas) || 0) + 10, desconto: (Number(regras.faixas.at(-1)?.desconto) || 0) + 5 }])}><i className="bi bi-plus-lg me-1"></i>Adicionar faixa</button>
                </div>
            </section>

            <section className="az-plano-editor__secao">
                <h3 className="az-plano-editor__titulo"><span>4</span> Prazos</h3>
                <div className="az-limites">
                    <label className="az-limite"><span className="az-limite__icone"><i className="bi bi-bell"></i></span><span className="az-limite__nome">Avisar antes (dias)</span><input className="form-control" type="number" min="0" value={regras.dias_aviso} onChange={(e) => set('dias_aviso', e.target.value)} /></label>
                    <label className="az-limite"><span className="az-limite__icone"><i className="bi bi-lock"></i></span><span className="az-limite__nome">Bloquear após (dias)</span><input className="form-control" type="number" min="1" value={regras.dias_bloqueio} onChange={(e) => set('dias_bloqueio', e.target.value)} /></label>
                </div>
                <button type="button" className={`az-acesso mt-2 ${regras.primeiro_mes_gratis ? 'is-on' : ''}`} role="switch" aria-checked={!!regras.primeiro_mes_gratis} onClick={() => set('primeiro_mes_gratis', !regras.primeiro_mes_gratis)}>
                    <span className="az-acesso__icone"><i className="bi bi-gift"></i></span>
                    <span className="az-acesso__texto"><span className="az-acesso__nome">Primeiro mês grátis</span><span className="az-acesso__ajuda">Loja criada no mês da fatura não é cobrada (período de teste)</span></span>
                    <span className="az-chave" aria-hidden="true"><span className="az-chave__bola"></span></span>
                </button>
                <p className="text-muted small mt-2 mb-0">Com a fatura atrasada além do prazo, as lojas do revendedor perdem o acesso ao painel e aos módulos e veem “Fale com o seu revendedor”. A loja virtual continua vendendo.</p>
            </section>

            <section className="az-plano-editor__secao">
                <h3 className="az-plano-editor__titulo"><span>5</span> Planos montados pelo revendedor</h3>
                <p className="text-muted small">O revendedor pode montar planos próprios. Cada loja num plano dele custa o valor mínimo ({brl(regras.valor_minimo)}), que já inclui os módulos e limites abaixo. Cada módulo, caixa ou usuário além disso soma com o preço dos adicionais.</p>
                <div className="az-acessos__itens">
                    {MODULOS_PLANO.map(m => {
                        const on = (regras.base_modulos || []).includes(m.id);
                        return (
                            <button key={m.id} type="button" role="switch" aria-checked={on} className={`az-acesso ${on ? 'is-on' : ''}`}
                                onClick={() => set('base_modulos', on ? regras.base_modulos.filter(x => x !== m.id) : [...(regras.base_modulos || []), m.id])}>
                                <span className="az-acesso__icone"><i className={`bi ${m.icone}`}></i></span>
                                <span className="az-acesso__texto"><span className="az-acesso__nome">{m.nome}</span><span className="az-acesso__ajuda">{on ? 'Incluso na base' : `Soma ${brl(regras.precos_modulo[m.id] ?? regras.adicionais.modulo)}`}</span></span>
                                <span className="az-chave" aria-hidden="true"><span className="az-chave__bola"></span></span>
                            </button>
                        );
                    })}
                </div>
                <div className="az-limites mt-3">
                    <label className="az-limite"><span className="az-limite__icone"><i className="bi bi-display"></i></span><span className="az-limite__nome">Caixas inclusos</span><input className="form-control" type="number" min="0" value={regras.base_caixas} onChange={(e) => set('base_caixas', e.target.value)} /></label>
                    <label className="az-limite"><span className="az-limite__icone"><i className="bi bi-people"></i></span><span className="az-limite__nome">Usuários inclusos</span><input className="form-control" type="number" min="0" value={regras.base_usuarios} onChange={(e) => set('base_usuarios', e.target.value)} /></label>
                </div>
            </section>

            <div className="d-flex justify-content-end">
                <button type="button" className="btn btn-primary px-4" onClick={salvar} disabled={salvando}>{salvando && <Spinner size="sm" className="me-2" />}Salvar preços e regras</button>
            </div>
        </div>
    );
};

export default RevendaPage;
