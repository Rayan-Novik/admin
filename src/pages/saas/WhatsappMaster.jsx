import React, { useState, useEffect, useRef } from 'react';

import { Spinner, Button, Form } from 'react-bootstrap';

import { toast } from 'react-toastify';

import api from '../../services/api';


export const WhatsappMaster = () => {

    const [status, setStatus] = useState('LOADING'); 

    const [qrCode, setQrCode] = useState(null);

    const [pairingCode, setPairingCode] = useState(null); 

    const [isLoadingAction, setIsLoadingAction] = useState(false);

    

    const [loginMode, setLoginMode] = useState('qrcode'); 

    const [phoneNumber, setPhoneNumber] = useState('');

    

    const pollingInterval = useRef(null);


    const fetchStatus = async () => {

        try {

            const { data } = await api.get('/whatsapp/status');

            setStatus(data.status || 'DISCONNECTED');

            setQrCode(data.qrCode || null);

            setPairingCode(data.pairingCode || null); 

        } catch (error) {

            console.error("Erro ao buscar status:", error);

            setStatus('DISCONNECTED');

        }

    };


    const startPolling = () => {

        if (pollingInterval.current) clearInterval(pollingInterval.current);

        fetchStatus();

        pollingInterval.current = setInterval(fetchStatus, 3000); 

    };


    useEffect(() => {

        startPolling();

        return () => {

            if (pollingInterval.current) clearInterval(pollingInterval.current);

        };

    }, []);


    const handlePhoneChange = (e) => {

        let val = e.target.value.replace(/\D/g, '');

        if (val.length > 11) val = val.slice(0, 11);

        

        let formatted = val;

        if (val.length > 2 && val.length <= 7) {

            formatted = `(${val.slice(0, 2)}) ${val.slice(2)}`;

        } else if (val.length > 7) {

            formatted = `(${val.slice(0, 2)}) ${val.slice(2, 7)}-${val.slice(7)}`;

        }

        setPhoneNumber(formatted);

    };


    // 🟢 FUNÇÃO DE RECONECTAR (Tenta usar a sessão salva)

    const handleReconnect = async () => {

        setIsLoadingAction(true);

        toast.info('Tentando restaurar a sessão anterior...');

        try {

            // Chama a rota de conexão sem forçar a criação de um novo pareamento

            // (O seu backend deve estar preparado para ler a pasta auth_info se não receber parâmetros forçando novo QR)

            await api.post('/whatsapp/connect');

            

            setTimeout(() => {

                fetchStatus();

            }, 2500);

        } catch (error) {

            toast.error(error.response?.data?.message || 'Falha ao reconectar. Você precisará gerar um novo código.');

        } finally {

            setIsLoadingAction(false);

        }

    };


    // Função para gerar um código NOVO do zero (Apaga a sessão velha)

    const handleConnectNew = async (usePhone = false) => {

        const rawPhone = phoneNumber.replace(/\D/g, '');

        if (usePhone && rawPhone.length < 10) {

            toast.error('Digite um número de celular válido com DDD.');

            return;

        }


        if (!window.confirm('Isso irá criar uma nova conexão e pode desconectar o aparelho atual. Deseja continuar?')) {

            return;

        }


        setIsLoadingAction(true);

        try {

            // Se você quiser garantir que é uma conexão limpa, o ideal seria o backend 

            // limpar a pasta auth_info antes. Algumas APIs usam um parâmetro tipo { forceNew: true }

            const payload = usePhone ? { phone: rawPhone, forceNew: true } : { forceNew: true };

            await api.post('/whatsapp/connect', payload);

            

            if (usePhone) {

                toast.info('Solicitando código ao WhatsApp...', { autoClose: 2000 });

                setTimeout(() => {

                    fetchStatus();

                }, 2500); 

            } else {

                toast.info('Iniciando conexão. Aguarde o QR Code...');

                fetchStatus();

            }

            

        } catch (error) {

            toast.error(error.response?.data?.message || 'Erro ao conectar.');

        } finally {

            setIsLoadingAction(false);

        }

    };


    const handleDisconnect = async () => {

        if (!window.confirm('Tem certeza que deseja desconectar o WhatsApp? (Sua sessão será apagada)')) return;

        

        setIsLoadingAction(true);

        try {

            await api.post('/whatsapp/logout');

            toast.success('WhatsApp desconectado e sessão apagada!');

            setQrCode(null);

            setPairingCode(null);

            setStatus('DISCONNECTED');

        } catch (error) {

            toast.error('Erro ao desconectar.');

        } finally {

            setIsLoadingAction(false);

        }

    };


    const handleCancelScan = async () => {

        setIsLoadingAction(true);

        try {

            await api.post('/whatsapp/logout');

            setQrCode(null);

            setPairingCode(null);

            setStatus('DISCONNECTED');

        } catch (error) {} finally {

            setIsLoadingAction(false);

        }

    };


    if (status === 'LOADING') {

        return (

            <div className="container-fluid text-center mt-5">

                <Spinner animation="border" variant="primary" />

            </div>

        );

    }


    return (

        <div className="container-fluid mt-3 pb-5">

            <div className="mb-4">

                <h4 className="fw-bold mb-1">WhatsApp central</h4>

                <p className="text-muted mb-0">

                    Número de WhatsApp do sistema, usado para enviar recibos e avisos às lojas.

                </p>

            </div>


            <div className="az-saude-card text-center mx-auto py-5" style={{ maxWidth: '560px' }}>

                <div className="d-flex flex-column align-items-center">

                    

                    <div className="position-relative d-inline-block mb-4">

                        <div className={`rounded-circle d-flex align-items-center justify-content-center ${

                            status === 'CONNECTED' ? 'bg-success bg-opacity-10 text-success' : 

                            status.includes('WAITING') ? 'bg-warning bg-opacity-10 text-warning' : 

                            'icon-bg-disconnected'

                        }`} style={{ width: '72px', height: '72px' }}>

                            <i className="bi bi-whatsapp" style={{ fontSize: '32px' }}></i>

                        </div>

                        {status === 'CONNECTED' && (

                            <div className="position-absolute top-0 start-100 translate-middle p-2 bg-success border border-white rounded-circle border-3 pulse-animation"></div>

                        )}

                    </div>


                    <h5 className="fw-semibold mb-2">

                        {status === 'DISCONNECTED' && 'WhatsApp desconectado'}

                        {status === 'WAITING_FOR_SCAN' && 'Leia o QR Code no celular'}

                        {status === 'WAITING_FOR_CODE' && 'Digite o código no celular'}

                        {status === 'CONNECTED' && 'WhatsApp conectado'}

                    </h5>


                    {status === 'DISCONNECTED' && (

                        <div className="w-100 mt-4" style={{ maxWidth: '350px' }}>

                            

                            {/* 🟢 BOTÃO DE RECONECTAR (Tenta puxar a sessão salva) */}

                            <Button 

                                variant="primary"

                                className="w-100 mb-4 d-flex justify-content-center align-items-center gap-2"

                                onClick={handleReconnect}

                                disabled={isLoadingAction}

                            >

                                {isLoadingAction ? <Spinner as="span" animation="border" size="sm" /> : <i className="bi bi-arrow-clockwise"></i>}

                                Tentar reconectar

                            </Button>


                            <div className="position-relative mb-4">

                                <hr className="text-muted" />

                                <span className="position-absolute top-50 start-50 translate-middle px-2 small az-wa-sep">

                                    ou conecte de novo

                                </span>

                            </div>


                            <div className="btn-group az-inicio-periodo w-100 mb-3" role="group">

                                <button 

                                    className={`btn flex-grow-1 ${loginMode === 'qrcode' ? 'ativo' : ''}`}

                                    onClick={() => setLoginMode('qrcode')}

                                >

                                    QR Code

                                </button>

                                <button 

                                    className={`btn flex-grow-1 ${loginMode === 'phone' ? 'ativo' : ''}`}

                                    onClick={() => setLoginMode('phone')}

                                >

                                    Por número

                                </button>

                            </div>


                            {loginMode === 'qrcode' ? (

                                <Button 

                                    variant="light"

                                    className="w-100 d-flex justify-content-center align-items-center gap-2"

                                    onClick={() => handleConnectNew(false)}

                                    disabled={isLoadingAction}

                                >

                                    {isLoadingAction ? <Spinner as="span" animation="border" size="sm" /> : <i className="bi bi-qr-code-scan"></i>}

                                    Gerar QR Code

                                </Button>

                            ) : (

                                <div className="text-start">

                                    <label className="form-label">Número do WhatsApp</label>

                                    <Form.Control 

                                        type="tel" 

                                        placeholder="(92) 99999-9999" 

                                        className="mb-3"

                                        value={phoneNumber}

                                        onChange={handlePhoneChange}

                                        maxLength={15}

                                    />

                                    <Button 

                                        variant="light"

                                        className="w-100 d-flex justify-content-center align-items-center gap-2"

                                        onClick={() => handleConnectNew(true)}

                                        disabled={isLoadingAction || phoneNumber.replace(/\D/g, '').length < 10}

                                    >

                                        {isLoadingAction ? <Spinner as="span" animation="border" size="sm" /> : <i className="bi bi-phone"></i>}

                                        Receber código

                                    </Button>

                                </div>

                            )}

                        </div>

                    )}


                    {status === 'WAITING_FOR_SCAN' && qrCode && (

                        <div className="d-inline-block p-3 border rounded mb-4" style={{ background: '#fff' }}>

                            <img src={qrCode} alt="QR Code WhatsApp" className="img-fluid rounded" style={{ width: '220px', height: '220px', objectFit: 'contain' }} />

                        </div>

                    )}


                    {status === 'WAITING_FOR_CODE' && pairingCode && (

                        <div className="w-100 mb-4">

                            <p className="text-muted small mb-3 custom-instructions">

                                1. Abra o WhatsApp no seu celular<br/>

                                2. Vá em <strong>Aparelhos Conectados</strong> {">"} Vincular um Aparelho<br/>

                                3. Toque em <strong>"Vincular com número de telefone"</strong><br/>

                                4. Digite o código abaixo:

                            </p>

                            <div className="p-3 rounded border fw-bold" style={{ letterSpacing: '8px', fontSize: '28px', fontFamily: 'monospace', background: 'var(--az-surface-2)', borderColor: 'var(--az-border)' }}>

                                {pairingCode.toUpperCase()}

                            </div>

                        </div>

                    )}


                    {(status === 'WAITING_FOR_SCAN' || status === 'WAITING_FOR_CODE') && !qrCode && !pairingCode && (

                        <div className="d-flex flex-column align-items-center justify-content-center border rounded mb-4"  style={{ width: '246px', height: '246px' }}>

                            <Spinner animation="border" variant="primary" className="mb-2" />

                            <small className="text-muted">Gerando credenciais...</small>

                        </div>

                    )}


                    <div className="d-flex gap-3 mt-2">

                        {(status === 'WAITING_FOR_SCAN' || status === 'WAITING_FOR_CODE') && (

                            <Button 

                                variant="light"

                                className="px-4 d-flex align-items-center gap-2"

                                onClick={handleCancelScan}

                                disabled={isLoadingAction}

                            >

                                Cancelar

                            </Button>

                        )}


                        {status === 'CONNECTED' && (

                            <Button 

                                variant="light"

                                className="px-4 d-flex align-items-center gap-2 az-btn-excluir"

                                onClick={handleDisconnect}

                                disabled={isLoadingAction}

                            >

                                <i className="bi bi-plug"></i> Desconectar

                            </Button>

                        )}

                    </div>


                </div>

            </div>


            <style>{`

                @keyframes pulse-green {

                    0% { transform: translate(-50%, -50%) scale(0.95); box-shadow: 0 0 0 0 rgba(25, 135, 84, 0.7); }

                    70% { transform: translate(-50%, -50%) scale(1); box-shadow: 0 0 0 8px rgba(25, 135, 84, 0); }

                    100% { transform: translate(-50%, -50%) scale(0.95); box-shadow: 0 0 0 0 rgba(25, 135, 84, 0); }

                }

                .pulse-animation { animation: pulse-green 2s infinite; position: absolute; top: 0; left: 100%; }


                .icon-bg-disconnected { background: var(--az-surface-2); color: var(--az-text-2); }
                .az-wa-sep { background: var(--az-surface); color: var(--az-text-3); }

            `}</style>

        </div>

    );

};


export default WhatsappMaster;