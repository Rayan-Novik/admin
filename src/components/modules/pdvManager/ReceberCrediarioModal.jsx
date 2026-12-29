import React, { useEffect, useState } from 'react';
import { Modal, Button, Form, Spinner, Alert, Table } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../../services/api';

const reais = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Recebe parcelas do crediário no PDV web. O servidor quita as parcelas mais antigas primeiro.
// Em dinheiro, o valor entra no caixa aberto (idCaixa).
export default function ReceberCrediarioModal({ cliente, idCaixa, onClose, onRecebido }) {
    const [extrato, setExtrato] = useState(null);
    const [erro, setErro] = useState('');
    const [formas, setFormas] = useState([]);
    const [forma, setForma] = useState('');
    const [valor, setValor] = useState('');
    const [enviando, setEnviando] = useState(false);
    const [registro] = useState(() => `web-${cliente?.id_usuario}-${Date.now()}`);

    useEffect(() => {
        if (!cliente) return;
        setErro(''); setExtrato(null);
        api.get(`/pdv/clientes/${cliente.id_usuario}/crediario`)
            .then(({ data }) => { setExtrato(data); setValor(String(data.total_devido || '')); })
            .catch(e => setErro(e.response?.data?.message || 'Não foi possível consultar o crediário.'));
        api.get('/fiscal/formas-pagamento')
            .then(({ data }) => {
                const lista = (Array.isArray(data) ? data : []).filter(f => !f.fin_crediario);
                setFormas(lista);
                setForma((lista.find(f => String(f.codigo_sefaz) === '01') || lista[0])?.id || '');
            })
            .catch(() => setFormas([]));
    }, [cliente]);

    const receber = async () => {
        const v = Number(String(valor).replace(',', '.'));
        if (!(v > 0)) { setErro('Informe o valor recebido.'); return; }
        if (!forma) { setErro('Escolha a forma de pagamento.'); return; }
        setEnviando(true); setErro('');
        try {
            const { data } = await api.post('/pdv/crediario/receber', { id_usuario: cliente.id_usuario, valor: v, id_finalizadora: forma, registro_id: registro, id_caixa_pdv: idCaixa || undefined });
            toast.success(data.message || 'Recebido.');
            onRecebido?.(data.resumo);
            onClose();
        } catch (e) {
            setErro(e.response?.data?.message || 'Não foi possível receber.');
        } finally { setEnviando(false); }
    };

    return (
        <Modal show={Boolean(cliente)} onHide={onClose} centered size="lg" style={{ zIndex: 1070 }}>
            <Modal.Header closeButton><Modal.Title>Receber crediário · {cliente?.nome || cliente?.nome_completo}</Modal.Title></Modal.Header>
            <Modal.Body>
                {erro && <Alert variant="danger" className="py-2 small">{erro}</Alert>}
                {!extrato && !erro ? <div className="text-center py-4"><Spinner /></div> : extrato && (
                    <>
                        <p className="mb-2">Deve <strong>{reais(extrato.total_devido)}</strong> no total (com multa e juros de hoje).</p>
                        {extrato.parcelas.length > 0 && (
                            <Table size="sm" className="small mb-3">
                                <thead><tr><th>Vencimento</th><th className="text-end">Parcela</th><th className="text-end">Multa + juros</th><th className="text-end">Total hoje</th></tr></thead>
                                <tbody>
                                    {extrato.parcelas.map(p => (
                                        <tr key={p.id} className={p.dias_atraso > 0 ? 'text-danger' : ''}>
                                            <td>{new Date(p.vencimento).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}{p.dias_atraso > 0 ? ` (${p.dias_atraso} dia(s) atrasada)` : ''}</td>
                                            <td className="text-end">{reais(p.saldo)}</td>
                                            <td className="text-end">{reais(p.multa + p.juros)}</td>
                                            <td className="text-end fw-semibold">{reais(p.total)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        )}
                        <div className="row g-2">
                            <div className="col-md-6">
                                <Form.Label className="small fw-semibold mb-1">Valor recebido (R$)</Form.Label>
                                <Form.Control type="number" step="0.01" min="0" value={valor} onChange={e => setValor(e.target.value)} onKeyDown={e => e.key === 'Enter' && receber()} autoFocus />
                            </div>
                            <div className="col-md-6">
                                <Form.Label className="small fw-semibold mb-1">Forma de pagamento</Form.Label>
                                <Form.Select value={forma} onChange={e => setForma(e.target.value)}>
                                    {formas.map(f => <option key={f.id} value={f.id}>{f.descricao}</option>)}
                                </Form.Select>
                            </div>
                        </div>
                        <small className="text-muted d-block mt-2">As parcelas mais antigas são quitadas primeiro. Em dinheiro, o valor entra no caixa aberto.</small>
                    </>
                )}
            </Modal.Body>
            <Modal.Footer>
                <Button variant="outline-secondary" onClick={onClose}>Cancelar</Button>
                <Button onClick={receber} disabled={enviando || !extrato || !extrato.parcelas?.length}>{enviando ? <Spinner size="sm" /> : 'Receber'}</Button>
            </Modal.Footer>
        </Modal>
    );
}
