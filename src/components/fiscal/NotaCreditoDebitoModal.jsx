// Nota de crédito e de débito (Reforma Tributária): ajusta o valor de uma NF-e autorizada
// sem cancelar. Primeiro confere, depois emite.
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Form, Table, Alert, Spinner, Badge } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { MinusCircle, PlusCircle, CheckCircle, AlertTriangle, Info } from 'lucide-react';
import api from '../../services/api';
import { CtaButton, LightButton } from '../ui/buttons/CtaButton';

const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const NotaCreditoDebitoModal = ({ show, nota, onHide, onEmitida }) => {
    const [tipos, setTipos] = useState(null);
    const [natureza, setNatureza] = useState('CREDITO');
    const [codigo, setCodigo] = useState('04');
    const [motivo, setMotivo] = useState('');
    const [linhas, setLinhas] = useState({}); // numero_item -> { marcado, valor, quantidade }
    const [conferencia, setConferencia] = useState(null);
    const [ocupado, setOcupado] = useState(false);
    const [erro, setErro] = useState('');
    const [erroTipos, setErroTipos] = useState('');

    const itens = useMemo(() => (nota?.itens || []).slice().sort((a, b) => a.numero_item - b.numero_item), [nota]);

    useEffect(() => {
        if (!show) return;
        setNatureza('CREDITO'); setCodigo('04'); setMotivo(''); setConferencia(null); setErro('');
        setLinhas({});
        if (!tipos) {
            setErroTipos('');
            api.get('/fiscal/notas/credito-debito/tipos')
                .then(({ data }) => setTipos(data))
                .catch(() => setErroTipos('Não foi possível carregar os tipos de nota. Atualize a página; se continuar, fale com o suporte.'));
        }
    }, [show]); // eslint-disable-line react-hooks/exhaustive-deps

    const tipo = tipos?.tipos?.[natureza]?.[codigo];
    const modo = tipo?.modo;

    const trocarNatureza = (n) => {
        setNatureza(n);
        setCodigo(Object.keys(tipos?.tipos?.[n] || {})[0] || '04');
        setConferencia(null); setErro('');
    };

    const setLinha = (n, campo, valor) => {
        setLinhas((prev) => ({ ...prev, [n]: { ...(prev[n] || {}), [campo]: valor } }));
        setConferencia(null);
    };

    const montarItens = () => {
        if (modo === 'todos') return undefined;
        return itens
            .filter((i) => linhas[i.numero_item]?.marcado)
            .map((i) => modo === 'quantidade'
                ? { numero_item: i.numero_item, quantidade: Number(String(linhas[i.numero_item]?.quantidade || '').replace(',', '.')) }
                : { numero_item: i.numero_item, valor: Number(String(linhas[i.numero_item]?.valor || '').replace(',', '.')) });
    };

    const corpo = () => ({ nota_id: nota.id, natureza, codigo, motivo, itens: montarItens() });

    const conferir = async () => {
        setOcupado(true); setErro(''); setConferencia(null);
        try {
            const { data } = await api.post('/fiscal/notas/credito-debito/conferir', corpo());
            setConferencia(data);
        } catch (e) {
            setErro(e.response?.data?.error || 'Não foi possível conferir a nota.');
        } finally { setOcupado(false); }
    };

    const emitir = async () => {
        setOcupado(true); setErro('');
        try {
            const { data } = await api.post('/fiscal/notas/credito-debito', corpo());
            if (data.status === 'AUTORIZADA') {
                toast.success(`Nota de ${natureza === 'CREDITO' ? 'crédito' : 'débito'} nº ${data.numero} autorizada.`);
                onEmitida && onEmitida(data);
                onHide();
            } else {
                const o = data.orientacao;
                setErro(o ? `${o.o_que_houve} ${o.como_resolver}` : `A SEFAZ recusou: ${data.motivo || 'sem motivo informado'}`);
                onEmitida && onEmitida(data);
            }
        } catch (e) {
            setErro(e.response?.data?.error || 'Não foi possível emitir a nota.');
        } finally { setOcupado(false); }
    };

    if (!nota) return null;
    const lista = tipos?.tipos?.[natureza] || {};
    const soContador = tipos?.so_com_contador?.[natureza] || {};

    return (
        <Modal show={show} onHide={onHide} size="lg" centered scrollable>
            <Modal.Header closeButton className="border-0 pb-0">
                <Modal.Title className="fw-bold fs-5">Nota de crédito ou de débito</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <p className="small text-muted mb-3">
                    Ajusta o valor da NF-e nº {nota.numero} sem cancelar. A venda continua valendo; a nova nota sai para o mesmo cliente e leva só o IBS e a CBS.
                </p>

                {!tipos ? (erroTipos
                    ? <Alert variant="danger" className="small">{erroTipos}</Alert>
                    : <div className="text-center py-4"><Spinner /></div>) : (
                    <>
                        <div className="d-flex gap-2 mb-3">
                            <button type="button" className={`btn btn-sm ${natureza === 'CREDITO' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => trocarNatureza('CREDITO')}>
                                <MinusCircle size={14} className="me-1" /> Crédito (diminui o valor)
                            </button>
                            <button type="button" className={`btn btn-sm ${natureza === 'DEBITO' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => trocarNatureza('DEBITO')}>
                                <PlusCircle size={14} className="me-1" /> Débito (cobra a mais)
                            </button>
                        </div>

                        <div className="d-flex flex-column gap-2 mb-3">
                            {Object.entries(lista).map(([cod, t]) => (
                                <label key={cod} className={`border rounded-3 p-2 px-3 d-flex gap-2 align-items-start ${codigo === cod ? 'border-primary bg-primary-subtle' : ''}`} style={{ cursor: 'pointer' }}>
                                    <Form.Check type="radio" checked={codigo === cod} onChange={() => { setCodigo(cod); setConferencia(null); setErro(''); }} className="mt-1" />
                                    <div className="small">
                                        <div className="fw-semibold">{t.nome}</div>
                                        <div className="text-muted">{t.ajuda}</div>
                                    </div>
                                </label>
                            ))}
                            {Object.keys(soContador).length > 0 && (
                                <div className="small text-muted d-flex gap-2 align-items-start mt-1">
                                    <Info size={14} className="mt-1 flex-shrink-0" />
                                    <span>Outros tipos ({Object.values(soContador).join('; ')}) dependem do contador e não são emitidos por aqui.</span>
                                </div>
                            )}
                        </div>

                        {modo === 'todos' ? (
                            <Alert variant="light" className="small border">Entram todos os itens da nota, com o valor cheio ({brl(nota.valor_total_nota)}).</Alert>
                        ) : (
                            <Table size="sm" className="small align-middle mb-3">
                                <thead>
                                    <tr className="text-muted">
                                        <th style={{ width: 32 }}></th>
                                        <th>Item</th>
                                        <th className="text-end">Na nota</th>
                                        <th style={{ width: 150 }}>{modo === 'quantidade' ? 'Quantidade recusada' : (natureza === 'CREDITO' && codigo === '04' ? 'Valor a reduzir (R$)' : 'Valor (R$)')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {itens.map((i) => {
                                        const l = linhas[i.numero_item] || {};
                                        return (
                                            <tr key={i.numero_item}>
                                                <td><Form.Check checked={!!l.marcado} onChange={(e) => setLinha(i.numero_item, 'marcado', e.target.checked)} /></td>
                                                <td>{i.numero_item}. {i.descricao_produto}</td>
                                                <td className="text-end text-nowrap">{Number(i.quantidade)} x {brl(i.valor_unitario)}<div className="text-muted">{brl(Number(i.valor_total) - Number(i.valor_desconto || 0))}</div></td>
                                                <td>
                                                    <Form.Control size="sm" inputMode="decimal" disabled={!l.marcado}
                                                        value={modo === 'quantidade' ? (l.quantidade || '') : (l.valor || '')}
                                                        onChange={(e) => setLinha(i.numero_item, modo === 'quantidade' ? 'quantidade' : 'valor', e.target.value)} />
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </Table>
                        )}

                        <Form.Group className="mb-2">
                            <Form.Label className="small fw-semibold mb-1">Motivo (sai impresso na nota)</Form.Label>
                            <Form.Control as="textarea" rows={2} value={motivo} maxLength={500}
                                placeholder="Ex.: desconto de 10% combinado com o cliente depois da venda"
                                onChange={(e) => { setMotivo(e.target.value); setConferencia(null); }} />
                            <Form.Text className={motivo.trim().length < 15 ? 'text-danger' : 'text-muted'}>{motivo.trim().length} letras (mínimo 15)</Form.Text>
                        </Form.Group>

                        {erro && (
                            <Alert variant="danger" className="small d-flex gap-2 align-items-start mt-3">
                                <AlertTriangle size={16} className="mt-1 flex-shrink-0" /> <span>{erro}</span>
                            </Alert>
                        )}

                        {conferencia && (
                            <div className="border border-success rounded-3 p-3 mt-3 small">
                                <div className="fw-semibold d-flex align-items-center gap-2 mb-2 text-success">
                                    <CheckCircle size={16} /> Conferida: pronta para emitir
                                </div>
                                <div className="mb-2">
                                    Nota de {conferencia.natureza === 'CREDITO' ? 'crédito' : 'débito'} ({conferencia.codigo} - {conferencia.tipo}) para <b>{conferencia.cliente}</b>, referente à NF-e nº {conferencia.nota_original.numero}.
                                </div>
                                <Table size="sm" className="mb-2">
                                    <tbody>
                                        {conferencia.itens.map((i, k) => (
                                            <tr key={k}>
                                                <td>{i.descricao}</td>
                                                <td className="text-muted">CFOP {i.cfop}</td>
                                                <td className="text-end">{brl(i.valor)}</td>
                                                <td className="text-end text-muted">IBS {brl(i.ibs)} / CBS {brl(i.cbs)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </Table>
                                <div className="fw-bold">Total: {brl(conferencia.total)}</div>
                                {conferencia.avisos?.map((a, k) => (
                                    <div key={k} className="text-warning-emphasis mt-1 d-flex gap-1"><Badge bg="warning" text="dark">Atenção</Badge> {a}</div>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </Modal.Body>
            <Modal.Footer className="border-0 pt-0">
                <LightButton onClick={onHide} disabled={ocupado}>Fechar</LightButton>
                {!conferencia ? (
                    <CtaButton onClick={conferir} disabled={ocupado || !tipos || motivo.trim().length < 15}>
                        {ocupado ? <Spinner size="sm" /> : 'Conferir'}
                    </CtaButton>
                ) : (
                    <CtaButton onClick={emitir} disabled={ocupado}>
                        {ocupado ? <Spinner size="sm" /> : `Emitir nota de ${natureza === 'CREDITO' ? 'crédito' : 'débito'}`}
                    </CtaButton>
                )}
            </Modal.Footer>
        </Modal>
    );
};

export default NotaCreditoDebitoModal;
