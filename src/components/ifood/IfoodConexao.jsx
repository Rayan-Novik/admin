import React, { useEffect, useState } from 'react';
import { Button, Form, Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';

// Conexão com o iFood pelo app único da Azun (3 passos simples)
const IfoodConexao = ({ status, onConectado }) => {
    const [vinculo, setVinculo] = useState(status?.vinculoPendente || null);
    const [codigo, setCodigo] = useState('');
    const [lojas, setLojas] = useState(null);
    const [carregando, setCarregando] = useState(false);

    useEffect(() => { setVinculo(status?.vinculoPendente || null); }, [status?.vinculoPendente]);

    const gerarCodigo = async () => {
        setCarregando(true);
        try {
            const { data } = await api.post('/ifood/vinculo/iniciar');
            setVinculo(data);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Não foi possível gerar o código.');
        } finally { setCarregando(false); }
    };

    const concluir = async (e) => {
        e.preventDefault();
        setCarregando(true);
        try {
            const { data } = await api.post('/ifood/vinculo/concluir', { codigo });
            if (data.conectado) {
                toast.success(`Loja "${data.loja.nome}" conectada ao iFood!`);
                onConectado?.();
            } else {
                setLojas(data.escolherLoja);
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Código não aceito.');
        } finally { setCarregando(false); }
    };

    const escolher = async (merchantId) => {
        setCarregando(true);
        try {
            const { data } = await api.post('/ifood/vinculo/loja', { merchantId });
            toast.success(`Loja "${data.loja.nome}" conectada ao iFood!`);
            onConectado?.();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Não foi possível conectar a loja.');
        } finally { setCarregando(false); }
    };

    if (status && !status.appDisponivel) {
        return (
            <div className="az-saude-aviso">
                <i className="bi bi-info-circle"></i>
                <div>A conexão com o iFood ainda não foi liberada neste servidor. Fale com o suporte da Azun.</div>
            </div>
        );
    }

    if (lojas) {
        return (
            <div>
                <p className="mb-2 fw-semibold">Sua conta do iFood tem mais de uma loja. Qual é esta?</p>
                <div className="d-grid gap-2">
                    {lojas.map((l) => (
                        <Button key={l.id} variant="outline-primary" className="text-start" disabled={carregando} onClick={() => escolher(l.id)}>
                            <div className="fw-semibold">{l.nome}</div>
                            <small className="text-muted">{l.razaoSocial}</small>
                        </Button>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="az-ifood-passos">
            <div className="az-ifood-passo">
                <span className="az-ifood-num">1</span>
                <div className="flex-grow-1">
                    <div className="fw-semibold">Gere o código de conexão</div>
                    {vinculo ? (
                        <div className="mt-2">
                            <div className="az-ifood-codigo">{vinculo.codigo}</div>
                            <small className="text-muted">Vale por 10 minutos.</small>
                        </div>
                    ) : (
                        <Button className="mt-2" onClick={gerarCodigo} disabled={carregando}>
                            {carregando ? <Spinner size="sm" /> : 'Gerar código'}
                        </Button>
                    )}
                </div>
            </div>
            <div className={`az-ifood-passo ${vinculo ? '' : 'opacity-50'}`}>
                <span className="az-ifood-num">2</span>
                <div className="flex-grow-1">
                    <div className="fw-semibold">Autorize no Portal do Parceiro iFood</div>
                    <small className="text-muted d-block">Entre com a conta da sua loja no iFood, confirme o código acima e copie o código de autorização que aparecer.</small>
                    {vinculo && (
                        <a className="btn btn-outline-primary btn-sm mt-2" href={vinculo.url} target="_blank" rel="noopener noreferrer">
                            Abrir Portal do Parceiro <i className="bi bi-box-arrow-up-right ms-1"></i>
                        </a>
                    )}
                </div>
            </div>
            <div className={`az-ifood-passo ${vinculo ? '' : 'opacity-50'}`}>
                <span className="az-ifood-num">3</span>
                <Form className="flex-grow-1" onSubmit={concluir}>
                    <div className="fw-semibold">Cole o código de autorização</div>
                    <div className="d-flex gap-2 mt-2">
                        <Form.Control value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="Código de autorização" disabled={!vinculo || carregando} />
                        <Button type="submit" disabled={!vinculo || carregando || codigo.trim().length < 4}>
                            {carregando ? <Spinner size="sm" /> : 'Conectar'}
                        </Button>
                    </div>
                    {vinculo && <Button variant="link" size="sm" className="px-0 mt-1" onClick={gerarCodigo} disabled={carregando}>Gerar outro código</Button>}
                </Form>
            </div>
        </div>
    );
};

export default IfoodConexao;
