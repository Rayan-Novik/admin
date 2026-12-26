import React, { useCallback, useEffect, useState } from 'react';
import { Button, Form, Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';

const Estrelas = ({ nota }) => (
    <span className="az-ifood-estrelas">
        {[1, 2, 3, 4, 5].map((i) => <i key={i} className={`bi ${i <= Math.round(nota) ? 'bi-star-fill' : 'bi-star'}`}></i>)}
    </span>
);

const IfoodAvaliacoes = () => {
    const [pagina, setPagina] = useState(1);
    const [dados, setDados] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [respondendo, setRespondendo] = useState(null);
    const [texto, setTexto] = useState('');
    const [enviando, setEnviando] = useState(false);

    const carregar = useCallback(async () => {
        setCarregando(true);
        try {
            const { data } = await api.get('/ifood/avaliacoes', { params: { pagina } });
            setDados(data);
        } catch (e) { toast.error(e.response?.data?.message || 'Não foi possível carregar as avaliações.'); }
        finally { setCarregando(false); }
    }, [pagina]);

    useEffect(() => { carregar(); }, [carregar]);

    const responder = async (id) => {
        setEnviando(true);
        try {
            await api.post(`/ifood/avaliacoes/${encodeURIComponent(id)}/responder`, { texto });
            toast.success('Resposta publicada no iFood.');
            setRespondendo(null); setTexto('');
            carregar();
        } catch (e) { toast.error(e.response?.data?.message || 'Não foi possível enviar a resposta.'); }
        finally { setEnviando(false); }
    };

    if (carregando && !dados) return <div className="text-center py-5"><Spinner /></div>;
    if (!dados) return null;

    const nota = dados.resumo?.score ?? null;

    return (
        <div>
            <div className="az-forn-kpis mb-3" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                <div className="az-forn-kpi">
                    <span className="az-forn-kpi-icone"><i className="bi bi-star"></i></span>
                    <div><div className="az-forn-kpi-valor">{nota !== null ? Number(nota).toFixed(1) : '—'}</div><div className="az-forn-kpi-rotulo">Nota média</div></div>
                </div>
                <div className="az-forn-kpi">
                    <span className="az-forn-kpi-icone"><i className="bi bi-chat-square-text"></i></span>
                    <div><div className="az-forn-kpi-valor">{dados.resumo?.totalReviewsCount ?? dados.total}</div><div className="az-forn-kpi-rotulo">Avaliações</div></div>
                </div>
            </div>

            {dados.avaliacoes.length === 0 ? (
                <div className="az-saude-card text-center text-muted py-5">Nenhuma avaliação ainda.</div>
            ) : (
                <div className="d-grid gap-2">
                    {dados.avaliacoes.map((a) => (
                        <div key={a.id} className="az-saude-card">
                            <div className="d-flex justify-content-between align-items-start gap-2">
                                <div>
                                    <Estrelas nota={a.nota} /> <span className="small text-muted ms-1">{new Date(a.criadaEm).toLocaleDateString('pt-BR')}{a.pedido ? ` · pedido #${a.pedido}` : ''}</span>
                                    {a.comentario ? <div className="mt-1">{a.comentario}</div> : <div className="mt-1 text-muted small">Sem comentário.</div>}
                                </div>
                                {a.respostas.length === 0 && a.comentario && respondendo !== a.id && (
                                    <Button size="sm" variant="outline-primary" onClick={() => { setRespondendo(a.id); setTexto(''); }}>Responder</Button>
                                )}
                            </div>
                            {a.respostas.map((r, k) => (
                                <div key={k} className="az-ifood-resposta mt-2 small"><b>Sua resposta:</b> {r.text}</div>
                            ))}
                            {respondendo === a.id && (
                                <div className="mt-2">
                                    <Form.Control as="textarea" rows={2} maxLength={300} value={texto} onChange={(e) => setTexto(e.target.value)}
                                        placeholder="Escreva com educação. Não coloque telefone, links ou dados pessoais." />
                                    <div className="d-flex justify-content-between align-items-center mt-1">
                                        <small className="text-muted">{texto.length}/300 (mínimo 10)</small>
                                        <div className="d-flex gap-2">
                                            <Button size="sm" variant="outline-secondary" onClick={() => setRespondendo(null)}>Cancelar</Button>
                                            <Button size="sm" disabled={enviando || texto.trim().length < 10} onClick={() => responder(a.id)}>Publicar resposta</Button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {dados.totalPaginas > 1 && (
                <div className="d-flex justify-content-center align-items-center gap-2 mt-3">
                    <Button size="sm" variant="outline-secondary" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</Button>
                    <span className="small">Página {pagina} de {dados.totalPaginas}</span>
                    <Button size="sm" variant="outline-secondary" disabled={pagina >= dados.totalPaginas} onClick={() => setPagina(pagina + 1)}>Próxima</Button>
                </div>
            )}
        </div>
    );
};

export default IfoodAvaliacoes;
