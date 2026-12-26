import React, { useCallback, useEffect, useState } from 'react';
import { Button, Form, Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';

const DIAS = [
    ['MONDAY', 'Segunda'], ['TUESDAY', 'Terça'], ['WEDNESDAY', 'Quarta'], ['THURSDAY', 'Quinta'],
    ['FRIDAY', 'Sexta'], ['SATURDAY', 'Sábado'], ['SUNDAY', 'Domingo']
];
const PAUSAS = [[15, '15 min'], [30, '30 min'], [60, '1 hora'], [120, '2 horas'], [240, '4 horas']];

const paraFim = (inicio, duracao) => {
    const [h, m] = inicio.slice(0, 5).split(':').map(Number);
    const fim = (h * 60 + m + Number(duracao)) % 1440;
    return `${String(Math.floor(fim / 60)).padStart(2, '0')}:${String(fim % 60).padStart(2, '0')}`;
};
const duracaoEntre = (ini, fim) => {
    const [h1, m1] = ini.split(':').map(Number); const [h2, m2] = fim.split(':').map(Number);
    let d = (h2 * 60 + m2) - (h1 * 60 + m1);
    if (d <= 0) d += 1440; // passa da meia-noite
    return d;
};

const IfoodLoja = () => {
    const [dados, setDados] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [grade, setGrade] = useState({});

    const carregar = useCallback(async () => {
        try {
            const { data } = await api.get('/ifood/loja');
            setDados(data);
            const g = {};
            DIAS.forEach(([d]) => { g[d] = { aberto: false, inicio: '08:00', fim: '18:00' }; });
            data.horarios.forEach((h) => { g[h.dia] = { aberto: true, inicio: h.inicio.slice(0, 5), fim: paraFim(h.inicio, h.duracao) }; });
            setGrade(g);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Não foi possível ler a loja no iFood.');
        } finally { setCarregando(false); }
    }, []);

    useEffect(() => { carregar(); }, [carregar]);

    const pausar = async (minutos) => {
        setSalvando(true);
        try {
            await api.post('/ifood/loja/pausas', { minutos, motivo: 'Pausa pelo painel Azun' });
            toast.success('Loja pausada no iFood.');
            await carregar();
        } catch (e) { toast.error(e.response?.data?.message || 'O iFood não aceitou a pausa.'); }
        finally { setSalvando(false); }
    };

    const encerrar = async (id) => {
        setSalvando(true);
        try {
            await api.delete(`/ifood/loja/pausas/${encodeURIComponent(id)}`);
            toast.success('Pausa encerrada.');
            await carregar();
        } catch (e) { toast.error(e.response?.data?.message || 'Não foi possível encerrar a pausa.'); }
        finally { setSalvando(false); }
    };

    const salvarHorarios = async () => {
        const turnos = DIAS.filter(([d]) => grade[d]?.aberto).map(([d]) => ({ dia: d, inicio: grade[d].inicio, duracao: duracaoEntre(grade[d].inicio, grade[d].fim) }));
        if (!turnos.length) return toast.warning('Marque pelo menos um dia aberto.');
        setSalvando(true);
        try {
            await api.put('/ifood/loja/horarios', { turnos });
            toast.success('Horários atualizados no iFood.');
            await carregar();
        } catch (e) { toast.error(e.response?.data?.message || 'O iFood não aceitou os horários.'); }
        finally { setSalvando(false); }
    };

    if (carregando) return <div className="text-center py-5"><Spinner /></div>;
    if (!dados) return null;

    const pausaAtiva = (dados.pausas || []).filter((p) => new Date(p.end) > new Date());

    return (
        <div className="row g-3">
            <div className="col-lg-5">
                <div className="az-saude-card h-100">
                    <div className="mb-2">
                        <span className={`az-status fs-6 ${dados.aberta ? 'az-status-ativa' : 'az-status-bloqueada'}`}>
                            {dados.aberta ? 'Loja aberta no iFood' : 'Loja fechada no iFood'}
                        </span>
                    </div>
                    {dados.erro && <div className="small text-danger mb-2">{dados.erro}</div>}
                    {dados.operacoes.map((o, k) => (
                        <div key={k} className="small mb-2">
                            <b>{o.operacao === 'DELIVERY' ? 'Entrega' : o.operacao === 'TAKEOUT' ? 'Retirada' : o.operacao}</b>: {o.titulo || (o.disponivel ? 'Disponível' : 'Indisponível')}
                            {o.detalhe && <div className="text-muted">{o.detalhe}</div>}
                            {o.validacoes.map((v, j) => <div key={j} className="text-muted">• {v.titulo || v.codigo}{v.detalhe ? ` — ${v.detalhe}` : ''}</div>)}
                        </div>
                    ))}

                    <hr />
                    {pausaAtiva.length > 0 ? (
                        pausaAtiva.map((p) => (
                            <div key={p.id} className="d-flex justify-content-between align-items-center gap-2">
                                <div className="small">Pausada até <b>{new Date(p.end).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</b></div>
                                <Button size="sm" disabled={salvando} onClick={() => encerrar(p.id)}>Reabrir agora</Button>
                            </div>
                        ))
                    ) : (
                        <>
                            <div className="small fw-semibold mb-2">Pausar a loja (ex.: cozinha cheia)</div>
                            <div className="d-flex flex-wrap gap-2">
                                {PAUSAS.map(([m, t]) => <Button key={m} size="sm" variant="outline-primary" disabled={salvando} onClick={() => pausar(m)}>{t}</Button>)}
                            </div>
                        </>
                    )}
                </div>
            </div>
            <div className="col-lg-7">
                <div className="az-saude-card h-100">
                    <h6 className="fw-bold mb-1">Horário de funcionamento no iFood</h6>
                    <p className="small text-muted">Um turno por dia. Se fechar depois da meia-noite, é só colocar o horário (ex.: 18:00 às 02:00).</p>
                    {DIAS.map(([d, nome]) => (
                        <div key={d} className="d-flex align-items-center gap-2 mb-2">
                            <Form.Check type="switch" id={`dia-${d}`} checked={!!grade[d]?.aberto} label={nome} style={{ minWidth: 110 }}
                                onChange={(e) => setGrade({ ...grade, [d]: { ...grade[d], aberto: e.target.checked } })} />
                            <Form.Control type="time" size="sm" style={{ maxWidth: 120 }} disabled={!grade[d]?.aberto} value={grade[d]?.inicio || ''}
                                onChange={(e) => setGrade({ ...grade, [d]: { ...grade[d], inicio: e.target.value } })} />
                            <span className="small text-muted">às</span>
                            <Form.Control type="time" size="sm" style={{ maxWidth: 120 }} disabled={!grade[d]?.aberto} value={grade[d]?.fim || ''}
                                onChange={(e) => setGrade({ ...grade, [d]: { ...grade[d], fim: e.target.value } })} />
                        </div>
                    ))}
                    <Button className="mt-2" disabled={salvando} onClick={salvarHorarios}>{salvando ? <Spinner size="sm" /> : 'Salvar horários'}</Button>
                </div>
            </div>
        </div>
    );
};

export default IfoodLoja;
