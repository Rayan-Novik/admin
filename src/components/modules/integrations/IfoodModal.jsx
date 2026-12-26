import React, { useEffect, useState } from 'react';
import { Modal, Button, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../../services/api';
import IfoodConexao from '../../ifood/IfoodConexao';

// Conexão com o iFood pelo app único da Azun (sem Client ID/Secret por loja)
const IfoodModal = ({ show, onHide, onUpdateSuccess, isConfigured }) => {
    const [status, setStatus] = useState(null);
    const [desconectando, setDesconectando] = useState(false);
    const [confirmar, setConfirmar] = useState(false);

    useEffect(() => {
        if (!show) return;
        setConfirmar(false);
        api.get('/ifood/status').then((r) => setStatus(r.data)).catch(() => setStatus({ connected: false, appDisponivel: false }));
    }, [show, isConfigured]);

    const desconectar = async () => {
        setDesconectando(true);
        try {
            await api.delete('/ifood/auth');
            toast.success('iFood desconectado.');
            onUpdateSuccess('Integração iFood removida.');
            onHide();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Erro ao desconectar.');
        } finally { setDesconectando(false); }
    };

    return (
        <Modal show={show} onHide={onHide} centered size="lg">
            <Modal.Header closeButton>
                <Modal.Title>iFood</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {!status ? (
                    <div className="text-center py-4"><Spinner /></div>
                ) : status.connected ? (
                    <div>
                        <span className="az-status az-status-ativa fs-6">Conectado{status.lojaNome ? ` · ${status.lojaNome}` : ''}</span>
                        <p className="text-muted small mt-2 mb-0">
                            Os pedidos do iFood chegam sozinhos em <b>Vendas → iFood</b>, a cada 30 segundos.
                            {status.tipo === 'CENTRALIZADO' && ' Esta loja usa a conexão antiga (credenciais próprias). Ela continua funcionando.'}
                        </p>
                        {status.erro && <div className="az-saude-aviso az-saude-aviso-erro mt-3"><i className="bi bi-exclamation-triangle"></i><div>{status.erro}</div></div>}
                        {confirmar && (
                            <div className="az-saude-aviso az-saude-aviso-erro mt-3">
                                <i className="bi bi-exclamation-triangle"></i>
                                <div>Ao desconectar, os pedidos do iFood deixam de chegar no painel. Os pedidos já recebidos continuam salvos.</div>
                            </div>
                        )}
                    </div>
                ) : (
                    <IfoodConexao status={status} onConectado={() => { onUpdateSuccess('iFood conectado.'); onHide(); }} />
                )}
            </Modal.Body>
            {status?.connected && (
                <Modal.Footer>
                    <Link to="/admin/ifood" className="btn btn-outline-primary me-auto" onClick={onHide}>Abrir iFood</Link>
                    {confirmar ? (
                        <>
                            <Button variant="outline-secondary" onClick={() => setConfirmar(false)} disabled={desconectando}>Voltar</Button>
                            <Button variant="danger" onClick={desconectar} disabled={desconectando}>
                                {desconectando ? <Spinner size="sm" /> : 'Desconectar mesmo assim'}
                            </Button>
                        </>
                    ) : (
                        <Button variant="outline-danger" onClick={() => setConfirmar(true)}>Desconectar</Button>
                    )}
                </Modal.Footer>
            )}
        </Modal>
    );
};

export default IfoodModal;
