import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Form, Modal, Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const hora = (d) => (d ? new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');

const STATUS = {
    PLACED: { txt: 'Novo — confirme', cor: 'warning' },
    CONFIRMED: { txt: 'Confirmado', cor: 'info' },
    PREPARATION_STARTED: { txt: 'Em preparo', cor: 'info' },
    READY_TO_PICKUP: { txt: 'Pronto', cor: 'success' },
    DISPATCHED: { txt: 'Saiu para entrega', cor: 'success' },
    CONCLUDED: { txt: 'Concluído', cor: 'muted' },
    CANCELLED: { txt: 'Cancelado', cor: 'danger' }
};
const TIPO = { DELIVERY: 'Entrega', TAKEOUT: 'Retirada', DINE_IN: 'No local', INDOOR: 'No local' };
const METODO = {
    CASH: 'Dinheiro', CREDIT: 'Crédito', DEBIT: 'Débito', MEAL_VOUCHER: 'Vale-refeição', FOOD_VOUCHER: 'Vale-alimentação',
    PIX: 'Pix', DIGITAL_WALLET: 'Carteira digital', GIFT_CARD: 'Vale-presente', OTHER: 'Outro'
};
const PATROCINIO = { IFOOD: 'iFood', MERCHANT: 'sua loja', EXTERNAL: 'parceiro', CHAIN: 'rede' };
const RECUSA_DISPUTA = [
    ['UNKNOWN_ISSUE', 'Não reconheço o problema'],
    ['INVENTORY_CHECK', 'O item estava disponível'],
    ['PRODUCT_QUALITY', 'O produto saiu correto'],
    ['DELIVERY_ON_TIME', 'O pedido saiu no prazo']
];

// Contagem regressiva (mm:ss) até uma data
const useFaltam = (ate) => {
    const [agora, setAgora] = useState(Date.now());
    useEffect(() => {
        if (!ate) return undefined;
        const t = setInterval(() => setAgora(Date.now()), 1000);
        return () => clearInterval(t);
    }, [ate]);
    if (!ate) return null;
    const ms = new Date(ate).getTime() - agora;
    if (ms <= 0) return '00:00';
    const s = Math.floor(ms / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

const Disputa = ({ pedido, onAtualizado }) => {
    const d = pedido.disputa;
    const faltam = useFaltam(d?.expiresAt);
    const [motivo, setMotivo] = useState('');
    const [enviando, setEnviando] = useState(false);
    const [valores, setValores] = useState({});
    if (!d || d.situacao !== 'ABERTA') return null;

    const enviar = async (corpo) => {
        setEnviando(true);
        try {
            const { data } = await api.post(`/ifood/pedidos/${pedido.orderId}/disputa`, corpo);
            toast.success('Resposta enviada ao iFood.');
            onAtualizado(data);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Não foi possível responder.');
        } finally { setEnviando(false); }
    };

    const acao = d.action === 'CANCELLATION' ? 'cancelar o pedido' : d.action === 'PARTIAL_CANCELLATION' ? 'cancelar parte do pedido' : 'receber reembolso';
    return (
        <div className="az-ifood-disputa">
            <div className="d-flex justify-content-between align-items-start gap-2">
                <div>
                    <div className="fw-bold"><i className="bi bi-chat-square-text me-1"></i>O cliente quer {acao}</div>
                    {d.message && <div className="small mt-1">“{d.message}”</div>}
                    <div className="small text-muted mt-1">
                        Se você não responder, o iFood vai {d.timeoutAction === 'ACCEPT_CANCELLATION' ? 'aceitar' : 'recusar'} automaticamente.
                    </div>
                </div>
                {faltam && <span className="az-ifood-timer">{faltam}</span>}
            </div>
            {(d.alternatives || []).length > 0 && (
                <div className="mt-2">
                    <div className="small fw-semibold mb-1">Fazer uma proposta:</div>
                    {d.alternatives.map((a) => (
                        <div key={a.id} className="d-flex gap-2 align-items-center mb-1">
                            {a.type === 'ADDITIONAL_TIME' ? (
                                <Form.Select size="sm" style={{ maxWidth: 160 }} value={valores[a.id] || ''} onChange={(e) => setValores({ ...valores, [a.id]: e.target.value })}>
                                    <option value="">Mais tempo…</option>
                                    {(a.metadata?.allowedsAdditionalTimeInMinutes || [10, 20, 30]).map((m) => <option key={m} value={m}>+{m} min</option>)}
                                </Form.Select>
                            ) : (
                                <Form.Control size="sm" type="number" min="0" step="0.01" style={{ maxWidth: 160 }} placeholder={a.type === 'REFUND' ? 'Reembolso R$' : 'Cupom R$'}
                                    value={valores[a.id] || ''} onChange={(e) => setValores({ ...valores, [a.id]: e.target.value })} />
                            )}
                            <Button size="sm" variant="outline-primary" disabled={enviando || !valores[a.id]}
                                onClick={() => enviar({ tipo: 'proposta', alternativaId: a.id, minutos: valores[a.id], valor: valores[a.id] })}>
                                Propor
                            </Button>
                        </div>
                    ))}
                </div>
            )}
            <div className="d-flex flex-wrap gap-2 mt-2">
                <Button size="sm" disabled={enviando} onClick={() => enviar({ tipo: 'aceitar', motivo: (d.acceptCancellationReasons || [])[0] })}>
                    Aceitar
                </Button>
                <Form.Select size="sm" style={{ maxWidth: 230 }} value={motivo} onChange={(e) => setMotivo(e.target.value)}>
                    <option value="">Motivo para recusar…</option>
                    {RECUSA_DISPUTA.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </Form.Select>
                <Button size="sm" variant="outline-danger" disabled={enviando || !motivo} onClick={() => enviar({ tipo: 'recusar', motivo })}>
                    Recusar
                </Button>
            </div>
        </div>
    );
};

const CartaoPedido = ({ pedido, onAtualizado, onCancelar }) => {
    const [acao, setAcao] = useState(null);
    const faltam = useFaltam(pedido.status === 'PLACED' ? pedido.confirmarAte : null);
    const st = STATUS[pedido.status] || { txt: pedido.status, cor: 'muted' };
    const ativo = !['CONCLUDED', 'CANCELLED'].includes(pedido.status);

    const executar = async (nome) => {
        setAcao(nome);
        try {
            const { data } = await api.post(`/ifood/pedidos/${pedido.orderId}/acao/${nome}`);
            onAtualizado(data);
        } catch (e) {
            toast.error(e.response?.data?.message || 'O iFood não aceitou a ação.');
        } finally { setAcao(null); }
    };

    const botoes = [];
    if (pedido.status === 'PLACED') botoes.push(['confirmar', 'Confirmar pedido', 'primary']);
    if (pedido.status === 'CONFIRMED') botoes.push(['preparar', 'Iniciar preparo', 'outline-primary']);
    if (['CONFIRMED', 'PREPARATION_STARTED'].includes(pedido.status)) botoes.push(['pronto', 'Pedido pronto', 'primary']);
    if (pedido.status === 'READY_TO_PICKUP' && pedido.tipo === 'DELIVERY' && pedido.entreguePor === 'MERCHANT') botoes.push(['despachar', 'Saiu para entrega', 'primary']);

    const end = pedido.endereco;
    const cancel = pedido.cancelamento;

    return (
        <div className={`az-ifood-pedido ${pedido.status === 'PLACED' ? 'az-ifood-pedido-novo' : ''}`}>
            <div className="d-flex justify-content-between align-items-start gap-2">
                <div>
                    <div className="d-flex align-items-center gap-2 flex-wrap">
                        <span className="fw-bold fs-5">#{pedido.numero}</span>
                        <span className={`az-tag az-tag-${st.cor}`}>{st.txt}</span>
                        <span className="az-tag">{TIPO[pedido.tipo] || pedido.tipo}</span>
                        {pedido.agendado && <span className="az-tag az-tag-info">Agendado {pedido.agendadoPara ? new Date(pedido.agendadoPara).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}</span>}
                        {pedido.teste && <span className="az-tag az-tag-warning">Teste</span>}
                    </div>
                    <div className="small text-muted mt-1">Recebido às {hora(pedido.criadoEm)}{pedido.logistica ? ` · ${pedido.logistica}` : ''}</div>
                </div>
                <div className="text-end">
                    <div className="fw-bold fs-5">{brl(pedido.total)}</div>
                    {faltam && <div className="az-ifood-timer" title="Tempo para confirmar antes do iFood cancelar">{faltam}</div>}
                </div>
            </div>

            <div className="az-ifood-grid mt-3">
                <div>
                    <div className="az-ifood-rotulo">Cliente</div>
                    <div className="fw-semibold">{pedido.cliente.nome}</div>
                    {pedido.cliente.telefone && <div className="small">{pedido.cliente.telefone}{pedido.cliente.localizador ? ` · código ${pedido.cliente.localizador}` : ''}</div>}
                    {pedido.cliente.documento && <div className="small">CPF/CNPJ na nota: <b>{pedido.cliente.documento}</b></div>}
                    {pedido.tipo === 'DELIVERY' && end && (
                        <div className="small mt-1">
                            {end.streetName}, {end.streetNumber}{end.complement ? ` — ${end.complement}` : ''}<br />
                            {end.neighborhood} · {end.city}{end.reference ? <><br />Ref.: {end.reference}</> : null}
                        </div>
                    )}
                    {pedido.observacaoEntrega && <div className="small mt-1"><i className="bi bi-chat-left-text me-1"></i>{pedido.observacaoEntrega}</div>}
                    {pedido.codigoColeta && <div className="small mt-1">Código de coleta: <b className="az-ifood-codigo-mini">{pedido.codigoColeta}</b></div>}
                    {pedido.tipo === 'DELIVERY' && <div className="small text-muted mt-1">{pedido.entreguePor === 'MERCHANT' ? 'Entrega feita pela sua loja' : 'Entregador do iFood'}</div>}
                </div>
                <div>
                    <div className="az-ifood-rotulo">Itens</div>
                    {pedido.itens.map((i, k) => (
                        <div key={k} className="small mb-1">
                            <div className="d-flex justify-content-between gap-2"><span><b>{i.quantidade}x</b> {i.nome}</span><span>{brl(i.total)}</span></div>
                            {i.complementos.map((c, j) => <div key={j} className="text-muted ps-3">+ {c.quantidade > 1 ? `${c.quantidade}x ` : ''}{c.nome}</div>)}
                            {i.observacao && <div className="ps-3 az-ifood-obs">Obs.: {i.observacao}</div>}
                        </div>
                    ))}
                </div>
                <div>
                    <div className="az-ifood-rotulo">Pagamento</div>
                    {pedido.pagamentos.map((p, k) => (
                        <div key={k} className="small">
                            {METODO[p.metodo] || p.metodo}{p.bandeira ? ` ${p.bandeira}` : ''}{p.carteira ? ` (${p.carteira})` : ''} — {brl(p.valor)}
                            <div className={p.tipo === 'OFFLINE' ? 'text-danger fw-semibold' : 'text-muted'}>
                                {p.tipo === 'OFFLINE' ? 'Cobrar na entrega' : 'Já pago no app'}
                                {p.trocoPara ? ` · levar troco para ${brl(p.trocoPara)} (${brl(p.trocoPara - p.valor)})` : ''}
                            </div>
                        </div>
                    ))}
                    {pedido.cupons.map((c, k) => (
                        <div key={k} className="small mt-1">
                            Desconto {brl(c.valor)} {c.alvo === 'DELIVERY_FEE' ? 'na entrega' : ''} — pago por {c.pagoPor.map((s) => `${PATROCINIO[s.quem] || s.quem} (${brl(s.valor)})`).join(' e ') || '—'}
                        </div>
                    ))}
                    {pedido.taxas.map((t, k) => <div key={k} className="small text-muted">{t.descricao}: {brl(t.valor)}</div>)}
                    {pedido.valores?.deliveryFee > 0 && <div className="small text-muted">Taxa de entrega: {brl(pedido.valores.deliveryFee)}</div>}
                </div>
            </div>

            {cancel && (
                <div className={`az-saude-aviso mt-3 ${cancel.situacao === 'RECUSADO' ? '' : 'az-saude-aviso-erro'}`}>
                    <i className="bi bi-x-octagon"></i>
                    <div>
                        {cancel.situacao === 'CANCELADO' && <>Pedido cancelado{cancel.motivo ? `: ${cancel.motivo}` : ''}.</>}
                        {cancel.situacao === 'SOLICITADO' && <>O cliente/iFood pediu o cancelamento{cancel.motivo ? `: ${cancel.motivo}` : ''}. Aguardando o iFood.</>}
                        {cancel.situacao === 'SOLICITADO_PELA_LOJA' && <>Você pediu o cancelamento. Aguardando confirmação do iFood.</>}
                        {cancel.situacao === 'RECUSADO' && <>O iFood recusou o cancelamento. Continue o pedido normalmente.</>}
                    </div>
                </div>
            )}

            <Disputa pedido={pedido} onAtualizado={onAtualizado} />

            {ativo && (
                <div className="d-flex flex-wrap gap-2 mt-3">
                    {botoes.map(([nome, txt, cor]) => (
                        <Button key={nome} variant={cor} disabled={!!acao} onClick={() => executar(nome)}>
                            {acao === nome ? <Spinner size="sm" /> : txt}
                        </Button>
                    ))}
                    {pedido.status !== 'DISPATCHED' && cancel?.situacao !== 'SOLICITADO_PELA_LOJA' && (
                        <Button variant="outline-danger" className="ms-auto" disabled={!!acao} onClick={() => onCancelar(pedido)}>Cancelar pedido</Button>
                    )}
                </div>
            )}
        </div>
    );
};

const IfoodPedidos = () => {
    const [filtro, setFiltro] = useState('ativos');
    const [pedidos, setPedidos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [buscando, setBuscando] = useState(false);
    const [cancelando, setCancelando] = useState(null);
    const [motivos, setMotivos] = useState([]);
    const [motivo, setMotivo] = useState('');
    const novosAntes = useRef(new Set());

    const carregar = useCallback(async (silencioso = false) => {
        if (!silencioso) setCarregando(true);
        try {
            const { data } = await api.get('/ifood/pedidos', { params: { filtro } });
            if (filtro === 'ativos') {
                const novos = data.filter((p) => p.status === 'PLACED' && !novosAntes.current.has(p.orderId));
                if (silencioso && novos.length) toast.info(`🛵 ${novos.length} pedido(s) novo(s) no iFood!`);
                novosAntes.current = new Set(data.filter((p) => p.status === 'PLACED').map((p) => p.orderId));
            }
            setPedidos(data);
        } catch (e) {
            if (!silencioso) toast.error(e.response?.data?.message || 'Não foi possível carregar os pedidos.');
        } finally { setCarregando(false); }
    }, [filtro]);

    useEffect(() => {
        carregar();
        const t = setInterval(() => carregar(true), 15000);
        return () => clearInterval(t);
    }, [carregar]);

    const buscarAgora = async () => {
        setBuscando(true);
        try { await api.post('/ifood/pedidos/sincronizar'); await carregar(true); } catch (e) { /* o ciclo automático continua */ }
        finally { setBuscando(false); }
    };

    const atualizar = (novo) => setPedidos((lista) => lista.map((p) => (p.orderId === novo.orderId ? novo : p)));

    const abrirCancelamento = async (pedido) => {
        setCancelando(pedido); setMotivo(''); setMotivos([]);
        try {
            const { data } = await api.get(`/ifood/pedidos/${pedido.orderId}/motivos-cancelamento`);
            setMotivos(data);
            if (!data.length) toast.warning('O iFood não permite cancelar este pedido agora.');
        } catch (e) { toast.error(e.response?.data?.message || 'Não foi possível buscar os motivos.'); }
    };

    const confirmarCancelamento = async () => {
        const m = motivos.find((x) => x.codigo === motivo);
        try {
            const { data } = await api.post(`/ifood/pedidos/${cancelando.orderId}/cancelar`, { codigo: motivo, descricao: m?.descricao });
            atualizar(data);
            toast.success('Cancelamento enviado ao iFood.');
            setCancelando(null);
        } catch (e) { toast.error(e.response?.data?.message || 'O iFood não aceitou o cancelamento.'); }
    };

    const contagem = useMemo(() => pedidos.filter((p) => p.status === 'PLACED').length, [pedidos]);

    return (
        <div>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div className="btn-group az-inicio-periodo" role="group">
                    {[['ativos', `Em andamento${contagem ? ` (${contagem} novo${contagem > 1 ? 's' : ''})` : ''}`], ['concluidos', 'Concluídos'], ['cancelados', 'Cancelados']].map(([v, t]) => (
                        <button key={v} type="button" className={`btn ${filtro === v ? 'ativo' : ''}`} onClick={() => setFiltro(v)}>{t}</button>
                    ))}
                </div>
                <Button variant="outline-primary" size="sm" onClick={buscarAgora} disabled={buscando}>
                    {buscando ? <Spinner size="sm" /> : <><i className="bi bi-arrow-repeat me-1"></i>Buscar pedidos agora</>}
                </Button>
            </div>

            {carregando ? (
                <div className="text-center py-5"><Spinner /></div>
            ) : pedidos.length === 0 ? (
                <div className="az-saude-card text-center text-muted py-5">
                    <i className="bi bi-receipt fs-2 d-block mb-2"></i>
                    {filtro === 'ativos' ? 'Nenhum pedido em andamento. Os novos aparecem aqui sozinhos.' : 'Nenhum pedido aqui.'}
                </div>
            ) : (
                <div className="d-grid gap-3">
                    {pedidos.map((p) => <CartaoPedido key={p.orderId} pedido={p} onAtualizado={atualizar} onCancelar={abrirCancelamento} />)}
                </div>
            )}

            <Modal show={!!cancelando} onHide={() => setCancelando(null)} centered>
                <Modal.Header closeButton><Modal.Title>Cancelar pedido #{cancelando?.numero}</Modal.Title></Modal.Header>
                <Modal.Body>
                    <p className="small text-muted">Escolha o motivo. Cancelamentos frequentes podem afetar sua loja no iFood.</p>
                    {motivos.length === 0 ? <Spinner size="sm" /> : (
                        <Form.Select value={motivo} onChange={(e) => setMotivo(e.target.value)}>
                            <option value="">Selecione o motivo…</option>
                            {motivos.map((m) => <option key={m.codigo} value={m.codigo}>{m.descricao}</option>)}
                        </Form.Select>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="outline-secondary" onClick={() => setCancelando(null)}>Voltar</Button>
                    <Button variant="danger" disabled={!motivo} onClick={confirmarCancelamento}>Cancelar pedido</Button>
                </Modal.Footer>
            </Modal>
        </div>
    );
};

export default IfoodPedidos;
