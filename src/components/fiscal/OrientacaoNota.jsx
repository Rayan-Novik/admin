// Orientação para o lojista errar menos e cancelar menos:
// - AntesDeCancelar: prazo do cancelamento e o que usar no lugar de cancelar
// - ComoResolver: o que quer dizer a recusa da SEFAZ e como resolver
// - ResumoErros: as recusas mais comuns dos últimos 30 dias
import React, { useEffect, useState } from 'react';
import { Alert, Badge, Collapse, Spinner } from 'react-bootstrap';
import { AlertTriangle, ChevronDown, ChevronUp, Clock, Edit3, CornerUpLeft, MinusCircle, Lightbulb } from 'lucide-react';
import api from '../../services/api';

const fmtTempo = (min) => {
    if (min === null || min === undefined) return '-';
    if (min < 60) return `${min} min`;
    if (min >= 48 * 60) return `${Math.floor(min / 1440)} dias`;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h} h ${m} min` : `${h} h`;
};

export const useOpcoesNota = (notaId) => {
    const [dados, setDados] = useState(null);
    const [carregando, setCarregando] = useState(false);
    useEffect(() => {
        if (!notaId) { setDados(null); return; }
        let vivo = true;
        setCarregando(true);
        api.get(`/fiscal/notas/${notaId}/opcoes`)
            .then(({ data }) => { if (vivo) setDados(data); })
            .catch(() => { if (vivo) setDados(null); })
            .finally(() => { if (vivo) setCarregando(false); });
        return () => { vivo = false; };
    }, [notaId]);
    return { dados, carregando };
};

export const AntesDeCancelar = ({ notaId, onUsarCce, onUsarCredito }) => {
    const { dados, carregando } = useOpcoesNota(notaId);
    if (carregando) return <div className="small text-muted mb-3"><Spinner size="sm" className="me-2" />Conferindo o prazo...</div>;
    if (!dados) return null;
    const p = dados.prazo_cancelamento;
    const ehNfce = String(dados.modelo) === '65';
    return (
        <div className="mb-3">
            {p && (
                <Alert variant={p.dentro ? 'light' : 'danger'} className="small py-2 mb-2 d-flex align-items-start gap-2 border">
                    <Clock size={16} className="mt-1 flex-shrink-0" />
                    <div>
                        {p.dentro
                            ? <>Autorizada há <b>{fmtTempo(p.passados_minutos)}</b>. Prazo comum para cancelar: <b>{fmtTempo(p.limite_minutos)}</b> (faltam {fmtTempo(p.restante_minutos)}).</>
                            : <>Autorizada há <b>{fmtTempo(p.passados_minutos)}</b>: passou do prazo comum de <b>{fmtTempo(p.limite_minutos)}</b>. A SEFAZ deve recusar o cancelamento.</>}
                        {ehNfce && <div className="text-muted mt-1">Para NFC-e o prazo pode variar por estado. Na dúvida, confirme com o contador.</div>}
                    </div>
                </Alert>
            )}
            {dados.notas_ligadas?.length > 0 && (
                <Alert variant="warning" className="small py-2 mb-2">
                    Esta nota já tem {dados.notas_ligadas.length} nota(s) de crédito ou débito ligada(s). Cancelar a original pode deixar essas notas sem sentido.
                </Alert>
            )}
            <div className="border rounded-3 p-3 bg-light">
                <div className="fw-semibold small mb-2 d-flex align-items-center gap-2">
                    <Lightbulb size={16} className="text-primary" /> Antes de cancelar, veja se dá para corrigir
                </div>
                <ul className="small mb-2 ps-3">
                    <li className="mb-1"><b>Errou o nome, endereço, descrição ou CFOP?</b> Use a Carta de Correção. Ela não corrige {dados.cce_nao_corrige?.join('; ')}.</li>
                    <li className="mb-1"><b>Deu desconto depois, cobrou a mais ou o cliente recusou na entrega?</b> Use a nota de crédito: a venda continua valendo e só o valor é ajustado.</li>
                    <li className="mb-1"><b>O cliente devolveu a mercadoria?</b> Faça a nota de devolução.</li>
                    <li><b>Cancele só</b> se a venda não aconteceu ou a nota saiu por engano.</li>
                </ul>
                <div className="d-flex flex-wrap gap-2">
                    {dados.pode_cce && onUsarCce && (
                        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={onUsarCce}>
                            <Edit3 size={14} className="me-1" /> Usar Carta de Correção
                        </button>
                    )}
                    {dados.pode_credito_debito && onUsarCredito && (
                        <button type="button" className="btn btn-sm btn-outline-primary" onClick={onUsarCredito}>
                            <MinusCircle size={14} className="me-1" /> Fazer nota de crédito
                        </button>
                    )}
                    {!dados.pode_credito_debito && String(dados.modelo) === '65' && (
                        <span className="small text-muted d-flex align-items-center gap-1"><CornerUpLeft size={14} /> NFC-e não tem nota de crédito: cancele no prazo ou faça a devolução.</span>
                    )}
                </div>
            </div>
        </div>
    );
};

export const ComoResolver = ({ notaId }) => {
    const { dados, carregando } = useOpcoesNota(notaId);
    if (carregando) return <div className="small text-muted"><Spinner size="sm" className="me-2" />Carregando...</div>;
    const o = dados?.orientacao;
    if (!o) return <p className="small text-muted mb-0">Esta nota não tem recusa da SEFAZ para explicar.</p>;
    return (
        <div className="small">
            <div className="mb-2"><Badge bg="danger" className="me-2">Código {o.codigo}</Badge>{o.o_que_houve}</div>
            <div className="border rounded-3 p-3 bg-light">
                <div className="fw-semibold mb-1">Como resolver</div>
                <div>{o.como_resolver}</div>
            </div>
        </div>
    );
};

export const ResumoErros = () => {
    const [dados, setDados] = useState(null);
    const [aberto, setAberto] = useState(false);
    useEffect(() => {
        api.get('/fiscal/notas/resumo-erros').then(({ data }) => setDados(data)).catch(() => setDados(null));
    }, []);
    if (!dados || !dados.total) return null;
    const top = dados.erros.slice(0, 5);
    return (
        <div className="border border-warning-subtle rounded-4 bg-warning-subtle p-3 mb-3">
            <button type="button" className="btn btn-link p-0 text-dark text-decoration-none w-100 d-flex align-items-center justify-content-between" onClick={() => setAberto(!aberto)}>
                <span className="fw-semibold d-flex align-items-center gap-2">
                    <AlertTriangle size={18} className="text-warning" />
                    {dados.total} nota(s) recusada(s) pela SEFAZ nos últimos 30 dias. Veja como evitar.
                </span>
                {aberto ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            <Collapse in={aberto}>
                <div>
                    <div className="mt-3 d-flex flex-column gap-2">
                        {top.map((e, i) => (
                            <div key={i} className="bg-white rounded-3 p-2 px-3 border small">
                                <div className="d-flex justify-content-between gap-2">
                                    <span className="fw-semibold">{e.orientacao?.o_que_houve}</span>
                                    <Badge bg="secondary" className="align-self-start">{e.quantidade}x</Badge>
                                </div>
                                <div className="text-muted mt-1">{e.orientacao?.como_resolver}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </Collapse>
        </div>
    );
};
