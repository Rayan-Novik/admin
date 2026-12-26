import React, { useState, useEffect, useCallback } from 'react';
import { Row, Col, Spinner, Modal, Table } from 'react-bootstrap';
import api from '../../services/api';
import io from 'socket.io-client';
import { toast } from 'react-toastify';

const SOCKET_URL = process.env.REACT_APP_API_URL;

const formatDateParam = (date) => {
    if (!date) return '';
    if (typeof date === 'string' && date.match(/^\d{4}-\d{2}-\d{2}$/)) return date;
    const d = new Date(date);
    return d.toISOString().split('T')[0];
};

const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

const formatDateHora = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleString('pt-BR');
};


// Adicionado o parâmetro isMobile e children
const StatCards = ({ dateRange, isMobile = false, children }) => {
    const [kpis, setKpis] = useState(null);
    const [loading, setLoading] = useState(true);

    const [showSalesModal, setShowSalesModal] = useState(false);
    const [salesDetails, setSalesDetails] = useState([]);
    const [loadingSales, setLoadingSales] = useState(false);

    const fetchData = useCallback(async (isAutoUpdate = false) => {
        if (!dateRange?.startDate || !dateRange?.endDate) {
            setLoading(false);
            return;
        }
        
        if (!isAutoUpdate) setLoading(true);

        const params = { 
            startDate: formatDateParam(dateRange.startDate), 
            endDate: `${formatDateParam(dateRange.endDate)}T23:59:59` 
        };

        try {
            const kpiResponse = await api.get(`/dashboard/kpis`, { params });
            setKpis(kpiResponse.data);
        } catch (err) {
            console.error("❌ Erro ao buscar KPIs no dashboard:", err);
        } finally {
            if (!isAutoUpdate) setLoading(false);
        }
    }, [dateRange]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    useEffect(() => {
        const socket = io(SOCKET_URL);
        socket.on('novo_pedido', (data) => {
            if (data.status === 'PAGO' || data.status === 'approved') fetchData(true);
        });
        socket.on('venda_pdv_realizada', () => fetchData(true));
        socket.on('pagamento_confirmado', () => fetchData(true));
        return () => socket.disconnect();
    }, [fetchData]);

    const handleOpenSalesDetails = async () => {
        setShowSalesModal(true);
        setLoadingSales(true);
        try {
            const params = { 
                startDate: formatDateParam(dateRange.startDate), 
                endDate: `${formatDateParam(dateRange.endDate)}T23:59:59` 
            };
            const res = await api.get('/dashboard/sales-details', { params });
            setSalesDetails(res.data);
        } catch (err) {
            toast.error("Erro ao carregar o extrato de vendas.");
        } finally {
            setLoadingSales(false);
        }
    };

    if (loading) {
        return <div className="text-center my-4"><Spinner animation="border" variant="secondary" size="sm" /></div>;
    }

    const faturamentoBruto = Number(kpis?.faturamentoTotal || 0);
    const totalPedidos = Number(kpis?.pedidosTotais || 0);
    const ticketMedio = totalPedidos > 0 ? (faturamentoBruto / totalPedidos) : 0;
    const liquidoReal = faturamentoBruto - Number(kpis?.taxasTotais || 0);
    const somaExtrato = salesDetails.reduce((acc, item) => acc + item.total, 0);

    /* ====== RENDERIZAÇÃO EXCLUSIVA PARA O MOBILE ====== */
    if (isMobile) {
        return (
            <>
                {/* Saldo do período — estilo Mercado Pago */}
                <div className="az-dash-saldo" onClick={handleOpenSalesDetails} role="button">
                    <div className="az-dash-saldo-rotulo">Faturamento bruto</div>
                    <div className="az-dash-saldo-valor">{formatCurrency(faturamentoBruto)}</div>
                    <div className="az-dash-saldo-link">Ver extrato <i className="bi bi-chevron-right"></i></div>
                </div>

                <div className="az-dash-corpo">
                    <div className="az-dash-kpis">
                        <div className="az-dash-kpi">
                            <span className="az-dash-kpi-icone"><i className="bi bi-receipt"></i></span>
                            <div className="az-dash-kpi-rotulo">Vendas</div>
                            <div className="az-dash-kpi-valor">{totalPedidos}</div>
                        </div>
                        <div className="az-dash-kpi">
                            <span className="az-dash-kpi-icone"><i className="bi bi-graph-up"></i></span>
                            <div className="az-dash-kpi-rotulo">Ticket médio</div>
                            <div className="az-dash-kpi-valor">{formatCurrency(ticketMedio)}</div>
                        </div>
                        <div className="az-dash-kpi az-dash-kpi-largo">
                            <span className="az-dash-kpi-icone az-dash-kpi-icone-ok"><i className="bi bi-wallet2"></i></span>
                            <div>
                                <div className="az-dash-kpi-rotulo">Líquido em caixa</div>
                                <div className="az-dash-kpi-valor">{formatCurrency(liquidoReal)}</div>
                            </div>
                            <div className="az-dash-kpi-nota">já sem as taxas</div>
                        </div>
                    </div>

                    {/* Restante dos gráficos repassados pelo DashboardMobile */}
                    {children}
                </div>

                {/* Modal renderizado oculto */}
                <Modal show={showSalesModal} onHide={() => setShowSalesModal(false)} size="lg" centered>
                    <Modal.Header closeButton>
                        <Modal.Title className="h5 fw-semibold">
                            Extrato das vendas
                        </Modal.Title>
                    </Modal.Header>
                    <Modal.Body className="p-0">
                        {loadingSales ? (
                            <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
                        ) : salesDetails.length === 0 ? (
                            <div className="text-center py-5 text-muted">Nenhum produto vendido neste período.</div>
                        ) : (
                            <div className="table-responsive" style={{ maxHeight: '500px', overflowY: 'auto' }}>
                                <Table hover className="mb-0 align-middle az-forn-tabela">
                                    <thead className="sticky-top" style={{ zIndex: 1 }}>
                                        <tr>
                                            <th className="ps-3">Data / Hora</th>
                                            <th>Pedido</th>
                                            <th>Produto</th>
                                            <th className="text-center">Qtd</th>
                                            <th className="text-end pe-3">Valor Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {salesDetails.map((item, index) => (
                                            <tr key={index}>
                                                <td className="small text-muted ps-3">{formatDateHora(item.data)}</td>
                                                <td className="small fw-bold text-secondary">#{item.id_pedido}</td>
                                                <td className="fw-medium">{item.produto}</td>
                                                <td className="text-center">{item.quantidade}x</td>
                                                <td className="text-end fw-semibold pe-3">{formatCurrency(item.total)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </Table>
                            </div>
                        )}
                    </Modal.Body>
                    <Modal.Footer className="d-flex justify-content-between">
                        <div className="text-muted small">Total de {salesDetails.length} itens vendidos</div>
                        <div>
                            <span className="text-muted small me-2">Soma:</span>
                            <span className="fs-5 fw-semibold">{formatCurrency(somaExtrato)}</span>
                        </div>
                    </Modal.Footer>
                </Modal>
            </>
        );
    }

    /* ====== RENDERIZAÇÃO ORIGINAL E INTACTA PARA O PC (DESKTOP) ====== */
    return (
        <div className="mb-4">
            <div className="az-inicio-kpis">
                <button type="button" className="az-forn-kpi az-inicio-kpi-destaque" onClick={handleOpenSalesDetails} title="Ver extrato das vendas">
                    <span className="az-forn-kpi-icone"><i className="bi bi-cash-stack"></i></span>
                    <span className="text-start">
                        <span className="az-forn-kpi-rotulo">Faturamento bruto</span>
                        <span className="az-forn-kpi-valor">{formatCurrency(faturamentoBruto)}</span>
                        <span className="az-inicio-kpi-link">Ver extrato ›</span>
                    </span>
                </button>
                <div className="az-forn-kpi">
                    <span className="az-forn-kpi-icone"><i className="bi bi-receipt"></i></span>
                    <span><span className="az-forn-kpi-rotulo">Vendas</span><span className="az-forn-kpi-valor">{totalPedidos}</span></span>
                </div>
                <div className="az-forn-kpi">
                    <span className="az-forn-kpi-icone"><i className="bi bi-graph-up"></i></span>
                    <span><span className="az-forn-kpi-rotulo">Ticket médio</span><span className="az-forn-kpi-valor">{formatCurrency(ticketMedio)}</span></span>
                </div>
                <div className="az-forn-kpi">
                    <span className="az-forn-kpi-icone"><i className="bi bi-wallet2"></i></span>
                    <span><span className="az-forn-kpi-rotulo">Líquido em caixa</span><span className="az-forn-kpi-valor">{formatCurrency(liquidoReal)}</span><span className="az-inicio-kpi-nota">já sem as taxas</span></span>
                </div>
                <div className="az-forn-kpi">
                    <span className="az-forn-kpi-icone az-icone-alerta"><i className="bi bi-exclamation-triangle"></i></span>
                    <span><span className="az-forn-kpi-rotulo">Estoque para repor</span><span className="az-forn-kpi-valor">{kpis?.estoqueBaixo || 0}</span></span>
                </div>
                <div className="az-forn-kpi">
                    <span className="az-forn-kpi-icone az-icone-ok"><i className="bi bi-box-seam"></i></span>
                    <span><span className="az-forn-kpi-rotulo">Estoque saudável</span><span className="az-forn-kpi-valor">{kpis?.estoqueNormal || 0}</span></span>
                </div>
            </div>

            {/* MODAL DE CONFERÊNCIA DE VENDAS */}
            <Modal show={showSalesModal} onHide={() => setShowSalesModal(false)} size="lg" centered>
                <Modal.Header closeButton>
                    <Modal.Title className="h5 fw-semibold">
                        Extrato das vendas
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body className="p-0">
                    {loadingSales ? (
                        <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
                    ) : salesDetails.length === 0 ? (
                        <div className="text-center py-5 text-muted">Nenhum produto vendido neste período.</div>
                    ) : (
                        <div className="table-responsive" style={{ maxHeight: '500px', overflowY: 'auto' }}>
                            <Table hover className="mb-0 align-middle az-forn-tabela">
                                <thead className="sticky-top" style={{ zIndex: 1 }}>
                                    <tr>
                                        <th className="ps-3">Data / Hora</th>
                                        <th>Pedido</th>
                                        <th>Produto</th>
                                        <th className="text-center">Qtd</th>
                                        <th className="text-end pe-3">Valor Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {salesDetails.map((item, index) => (
                                        <tr key={index}>
                                            <td className="small text-muted ps-3">{formatDateHora(item.data)}</td>
                                            <td className="small fw-bold text-secondary">#{item.id_pedido}</td>
                                            <td className="fw-medium">{item.produto}</td>
                                            <td className="text-center">{item.quantidade}x</td>
                                            <td className="text-end fw-semibold pe-3">{formatCurrency(item.total)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </Table>
                        </div>
                    )}
                </Modal.Body>
                <Modal.Footer className="d-flex justify-content-between">
                    <div className="text-muted small">Total de {salesDetails.length} itens vendidos</div>
                    <div>
                        <span className="text-muted small me-2">Soma:</span>
                        <span className="fs-5 fw-semibold">{formatCurrency(somaExtrato)}</span>
                    </div>
                </Modal.Footer>
            </Modal>

            <style>{`
                .shadow-hover:hover {
                    box-shadow: 0 0.5rem 1rem rgba(0, 0, 0, 0.15) !important;
                    transform: translateY(-2px);
                }
            `}</style>
        </div>
    );
};

export default StatCards;