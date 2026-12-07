import React, { useState, useEffect } from 'react';
import { Card, Row, Col, Badge, Button, Form, Spinner, Alert } from 'react-bootstrap';
import api from '../../../services/api';
import { toast } from 'react-toastify';

const SMART_TEF_SERVICE_URL = 'http://127.0.0.1:18458';
const SMART_TEF_DOWNLOAD_URL = 'https://backcore.azun.com.br/downloads/SmartTefService.exe';

const SmartPosPointSection = ({ isMercadoPagoConfigured }) => {
    const [loading, setLoading] = useState(false);
    const [statusInfo, setStatusInfo] = useState(null);
    const [devices, setDevices] = useState([]);
    const [mockDevices, setMockDevices] = useState([]);
    const [mpError, setMpError] = useState('');
    const [savingCaixaId, setSavingCaixaId] = useState(null);
    const [switchingDeviceId, setSwitchingDeviceId] = useState(null);
    const [tefServiceStatus, setTefServiceStatus] = useState({ checking: true, online: false, data: null });
    const [pairingCaixaId, setPairingCaixaId] = useState(null);

    const checkLocalSmartTefService = async () => {
        setTefServiceStatus(prev => ({ ...prev, checking: true }));
        try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 2000);
            const res = await fetch(`${SMART_TEF_SERVICE_URL}/health`, { signal: ctrl.signal });
            clearTimeout(timer);
            const data = await res.json().catch(() => null);
            setTefServiceStatus({ checking: false, online: Boolean(res.ok && data?.ok), data });
        } catch (_) {
            setTefServiceStatus({ checking: false, online: false, data: null });
        }
    };

    const handlePairLocalTefService = async (cx) => {
        if (!cx?.token_conexao) return;
        setPairingCaixaId(cx.id);
        try {
            const backendBase = (process.env.REACT_APP_API_URL || 'https://backcore.azun.com.br/api').replace(/\/api\/?$/i, '');
            const res = await fetch(`${SMART_TEF_SERVICE_URL}/api/tef/configure`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    backend_url: backendBase,
                    token_caixa: cx.token_conexao,
                    device_id: cx.pos_device_id || '',
                    store_name: cx.nome || ''
                })
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) {
                throw new Error(json.error || `HTTP ${res.status}`);
            }
            toast.success(`SmartTefService pareado com o caixa "${cx.nome}"!`);
            await checkLocalSmartTefService();
        } catch (err) {
            toast.error(err?.message || 'Instale e inicie o SmartTefService.exe neste computador primeiro.');
        } finally {
            setPairingCaixaId(null);
        }
    };

    const loadSmartPosData = async () => {
        setLoading(true);
        setMpError('');
        checkLocalSmartTefService();
        try {
            const [stRes, devRes] = await Promise.all([
                api.get('/pdv/pos/status').catch(() => ({ data: null })),
                api.get('/pdv/pos/devices').catch(() => ({ data: { mercadopago_devices: [], mock_devices: [] } }))
            ]);

            if (stRes.data) setStatusInfo(stRes.data);
            setDevices(devRes.data?.mercadopago_devices || []);
            setMockDevices(devRes.data?.mock_devices || []);
            if (devRes.data?.mercadopago_error) {
                setMpError(devRes.data.mercadopago_error);
            }
        } catch (err) {
            setMpError(err.response?.data?.error || 'Não foi possível consultar o módulo Smart POS.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadSmartPosData();
    }, [isMercadoPagoConfigured]);

    const handleToggleMode = async (deviceId, nextMode) => {
        setSwitchingDeviceId(deviceId);
        try {
            await api.post(`/pdv/pos/devices/${encodeURIComponent(deviceId)}/mode`, {
                operating_mode: nextMode
            });
            toast.success(`Maquininha ${deviceId} alterada para modo ${nextMode}!`);
            await loadSmartPosData();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Erro ao alterar modo da maquininha.');
        } finally {
            setSwitchingDeviceId(null);
        }
    };

    const handleBindCaixa = async (caixaId, deviceId) => {
        setSavingCaixaId(caixaId);
        try {
            await api.post('/pdv/pos/caixas/vincular-device', {
                caixa_id: caixaId,
                device_id: deviceId || null,
                provider: deviceId && deviceId.startsWith('MOCK_') ? 'MOCK_POINT' : 'MERCADOPAGO'
            });
            toast.success('Vínculo Smart POS do caixa salvo com sucesso!');
            await loadSmartPosData();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Erro ao vincular maquininha ao caixa.');
        } finally {
            setSavingCaixaId(null);
        }
    };

    const allDeviceOptions = [
        { id: '', label: 'PIX Real via API MP + Simulador Crédito/Débito (Sem maquininha física)' },
        ...devices.map(d => ({ id: d.id, label: `[POINT REAL] ${d.id} (${d.operating_mode})` })),
        ...mockDevices.map(d => ({ id: d.id, label: `[SIMULADOR] ${d.label}` }))
    ];

    return (
        <div className="mt-5">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <div>
                    <h6 className="fw-bold text-uppercase text-secondary mb-1 small ls-1">
                        SmartTEF &amp; Maquininhas Mercado Pago Point (via SmartTefService)
                    </h6>
                    <p className="text-muted small mb-0">
                        Usa automaticamente as credenciais do Mercado Pago conectadas acima. O serviço dedicado <strong>SmartTefService</strong> (<code>services.msc</code>) faz a ponte em tempo real com a API e o Webhook, independente do AzunService.
                    </p>
                </div>
                <div className="d-flex flex-wrap gap-2">
                    <a
                        href={SMART_TEF_DOWNLOAD_URL}
                        download="SmartTefService.exe"
                        className={`btn btn-sm rounded-pill px-3 fw-bold ${tefServiceStatus.online ? 'btn-outline-secondary' : 'btn-primary'}`}
                        title="Baixe e dê 2 cliques para instalar o serviço SmartTefService no services.msc"
                    >
                        <i className="bi bi-download me-1"></i>
                        {tefServiceStatus.online ? 'Reinstalar SmartTefService.exe' : 'Baixar SmartTefService.exe'}
                    </a>
                    <Button
                        variant="outline-primary"
                        size="sm"
                        className="rounded-pill px-3 bg-white fw-bold"
                        onClick={loadSmartPosData}
                        disabled={loading}
                    >
                        {loading ? <Spinner size="sm" animation="border" className="me-1" /> : <i className="bi bi-arrow-clockwise me-1"></i>}
                        Atualizar Maquininhas
                    </Button>
                </div>
            </div>

            <Card className="border-0 shadow-sm rounded-4">
                <Card.Body className="p-4">
                    <div className="p-3 rounded-3 bg-light border mb-4 d-flex flex-wrap justify-content-between align-items-center gap-2">
                        <div className="small">
                            <span className="fw-bold text-dark d-block">
                                Serviço Windows: SmartTefService {tefServiceStatus.data?.version ? `v${tefServiceStatus.data.version}` : ''} (services.msc)
                            </span>
                            <span className={tefServiceStatus.online ? 'text-success fw-semibold' : 'text-muted'}>
                                {tefServiceStatus.checking
                                    ? 'Verificando serviço local em 127.0.0.1:18458...'
                                    : tefServiceStatus.online
                                        ? `Ativo em 127.0.0.1:18458 • Realtime: ${tefServiceStatus.data?.realtime_mode || 'ONLINE'}${tefServiceStatus.data?.token_configured ? ' • Caixa pareado' : ' • Aguardando pareamento do caixa'}`
                                        : 'Não detectado neste PC — baixe o SmartTefService.exe acima e dê 2 cliques para registrar no services.msc.'}
                            </span>
                        </div>
                        <Badge bg={tefServiceStatus.online ? 'success' : 'secondary'} className="rounded-pill px-3 py-2">
                            {tefServiceStatus.online ? 'SmartTefService Online' : 'Offline neste PC'}
                        </Badge>
                    </div>

                    <Row className="g-4">
                        <Col lg={6}>
                            <div className="p-3 rounded-3 bg-light border h-100">
                                <div className="d-flex justify-content-between align-items-center mb-2">
                                    <span className="fw-bold text-dark small text-uppercase">Integração Mercado Pago (SmartTEF)</span>
                                    <Badge bg={statusInfo?.mercadopago_connected ? 'success' : (isMercadoPagoConfigured ? 'warning' : 'secondary')} className="rounded-pill px-3">
                                        {statusInfo?.mercadopago_connected ? 'Conectado' : (isMercadoPagoConfigured ? 'Chave Salva' : 'Desconectado')}
                                    </Badge>
                                </div>

                                {statusInfo?.mercadopago_account && (
                                    <div className="small text-muted mb-2">
                                        <div><strong>Conta MP:</strong> {statusInfo.mercadopago_account.nickname || statusInfo.mercadopago_account.email}</div>
                                        <div><strong>Ambiente:</strong> {statusInfo.mercadopago_environment}</div>
                                        <div><strong>Webhook Ativo:</strong> <code>{statusInfo.webhook_url}</code></div>
                                        <div><strong>Serviço Local Dedicado:</strong> <code>SmartTefService (127.0.0.1:18458 + SSE/Socket.IO)</code></div>
                                    </div>
                                )}

                                {mpError && (
                                    <Alert variant="warning" className="py-2 px-3 small mb-2">
                                        {mpError}
                                    </Alert>
                                )}

                                <hr className="my-3" />
                                <div className="fw-bold small text-dark mb-2">Maquininhas Point na Conta ({devices.length})</div>

                                {devices.length === 0 ? (
                                    <div className="text-muted small">
                                        Nenhuma maquininha Point física encontrada nesta conta ainda. O <strong>PIX Real</strong> já funciona via Gateway API e <strong>Crédito/Débito</strong> ficam preparados via Simulador até você parear sua Point.
                                    </div>
                                ) : (
                                    <div className="d-flex flex-column gap-2">
                                        {devices.map(d => {
                                            const isPdv = d.operating_mode === 'PDV';
                                            return (
                                                <div key={d.id} className="d-flex justify-content-between align-items-center bg-white border rounded-3 p-2 px-3">
                                                    <div>
                                                        <div className="fw-bold small text-dark">{d.id}</div>
                                                        <Badge bg={isPdv ? 'success' : 'warning'} text={isPdv ? 'white' : 'dark'} style={{ fontSize: '0.68rem' }}>
                                                            Modo {d.operating_mode}
                                                        </Badge>
                                                    </div>
                                                    <Button
                                                        size="sm"
                                                        variant={isPdv ? 'outline-warning' : 'success'}
                                                        className="rounded-pill px-3"
                                                        disabled={switchingDeviceId === d.id}
                                                        onClick={() => handleToggleMode(d.id, isPdv ? 'STANDALONE' : 'PDV')}
                                                    >
                                                        {switchingDeviceId === d.id ? '...' : (isPdv ? 'Mudar p/ STANDALONE' : 'Ativar Modo PDV')}
                                                    </Button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </Col>

                        <Col lg={6}>
                            <div className="p-3 rounded-3 bg-light border h-100">
                                <div className="fw-bold text-dark small text-uppercase mb-2">
                                    Vínculo por Caixa (PDV Desktop &amp; WebPDV)
                                </div>
                                <p className="text-muted small mb-3">
                                    Defina qual maquininha Point cada caixa deve acionar ao cobrar em PIX, Débito ou Crédito.
                                </p>

                                {(!statusInfo?.caixas || statusInfo.caixas.length === 0) ? (
                                    <div className="text-muted small">Nenhum caixa PDV cadastrado ainda.</div>
                                ) : (
                                    <div className="d-flex flex-column gap-2">
                                        {statusInfo.caixas.map(cx => (
                                            <div key={cx.id} className="bg-white border rounded-3 p-2 px-3">
                                                <div className="d-flex justify-content-between align-items-center mb-1 gap-2">
                                                    <strong className="small text-dark">{cx.nome}</strong>
                                                    <div className="d-flex align-items-center gap-2">
                                                        <code className="small text-muted">{cx.token_conexao}</code>
                                                        {tefServiceStatus.online && (
                                                            <Button
                                                                size="sm"
                                                                variant={tefServiceStatus.data?.token_caixa === cx.token_conexao ? 'success' : 'outline-primary'}
                                                                className="rounded-pill py-0 px-2"
                                                                style={{ fontSize: '0.7rem' }}
                                                                disabled={pairingCaixaId === cx.id}
                                                                onClick={() => handlePairLocalTefService(cx)}
                                                            >
                                                                {pairingCaixaId === cx.id ? '...' : (tefServiceStatus.data?.token_caixa === cx.token_conexao ? 'Pareado' : 'Parear PC')}
                                                            </Button>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="d-flex gap-2 align-items-center">
                                                    <Form.Select
                                                        size="sm"
                                                        value={cx.pos_device_id || ''}
                                                        disabled={savingCaixaId === cx.id}
                                                        onChange={(e) => handleBindCaixa(cx.id, e.target.value)}
                                                    >
                                                        {allDeviceOptions.map(opt => (
                                                            <option key={opt.id || 'none'} value={opt.id}>
                                                                {opt.label}
                                                            </option>
                                                        ))}
                                                    </Form.Select>
                                                    {savingCaixaId === cx.id && <Spinner size="sm" animation="border" />}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </Col>
                    </Row>
                </Card.Body>
            </Card>
        </div>
    );
};

export default SmartPosPointSection;
