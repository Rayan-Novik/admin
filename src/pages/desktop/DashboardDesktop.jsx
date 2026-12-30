import React from 'react';
import { Row, Col, Dropdown, Button, Modal, Form } from 'react-bootstrap';
import StatCards from '../../components/dashboard/StatCards';
import DetailedSalesChart from '../../components/dashboard/DetailedSalesChart'; 
import PaymentMethodsChart from '../../components/dashboard/PaymentMethodsChart'; 
import RecentOrders from '../../components/dashboard/RecentOrders';
import ProductAuditChart from '../../components/dashboard/ProductAuditChart'; 
import InventoryStatus from '../../components/dashboard/InventoryStatus';
import TopProductsChart from '../../components/dashboard/TopProductsChart';
import MostViewedProductsChart from '../../components/dashboard/MostViewedProductsChart';
import ReviewsSummary from '../../components/dashboard/ReviewsSummary';
import AnunciosInicio from '../../components/anuncios/AnunciosInicio';
import InicioAtalhos from '../../components/dashboard/InicioAtalhos';

const PERIODOS = [
    ['hoje', 'Hoje', 'bi-sun'],
    ['mes', 'Este mês', 'bi-calendar-month'],
    ['30d', 'Últimos 30 dias', 'bi-calendar3'],
    ['90d', 'Últimos 90 dias', 'bi-calendar-range'],
    ['all', 'Tudo', 'bi-infinity'],
];

const DashboardDesktop = ({
    dateRange, activeFilter, showFilterModal, setShowFilterModal, customDates, setCustomDates,
    storeUrl, copySuccess, handleCopyLink, handlePresetChange, applyCustomFilter,
    totalNotifications, totalNewOrders, totalUnreadWhatsapp, isMlEnabled, navigate,
    userName = ''
}) => {
    const hora = new Date().getHours();
    const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
    const primeiroNome = String(userName || '').trim().split(' ')[0];
    const dataBR = (s) => (s ? s.split('-').reverse().join('/') : '');
    const nomePeriodo = activeFilter === 'custom' && dateRange?.startDate
        ? `${dataBR(dateRange.startDate)} a ${dataBR(dateRange.endDate)}`
        : (PERIODOS.find(([id]) => id === activeFilter)?.[1] || 'Período');
    const hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    return (
        <div className="container-fluid mt-3 pb-5 az-inicio">
                {/* --- CABEÇALHO --- */}
                <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
                    <div className="az-inicio-ola">
                        <span className="az-inicio-ola__data">{hoje}</span>
                        <h4 className="fw-bold mb-1">{saudacao}{primeiroNome ? `, ${primeiroNome}` : ''}</h4>
                        <p className="text-muted mb-0">Veja como a loja está e comece pelo que precisa.</p>
                    </div>
                    <div className="d-flex align-items-center gap-2">
                        <button type="button" className="btn btn-light az-inicio-link" onClick={handleCopyLink} title="Copiar o link da loja">
                            <i className={`bi ${copySuccess ? 'bi-check2' : 'bi-link-45deg'} me-1`}></i>
                            {copySuccess ? 'Link copiado' : storeUrl.replace(/^https?:\/\//, '')}
                        </button>
                        <Dropdown align="end">
                            <Dropdown.Toggle as="button" bsPrefix="btn btn-light position-relative az-inicio-sino" title="Notificações">
                                <i className="bi bi-bell"></i>
                                {totalNotifications > 0 && (
                                    <span className="az-inicio-sino-num">{totalNotifications > 99 ? '99+' : totalNotifications}</span>
                                )}
                            </Dropdown.Toggle>
                            <Dropdown.Menu className="p-0 mt-1" style={{ width: 300 }}>
                                <div className="px-3 py-2 border-bottom fw-semibold" style={{ borderColor: 'var(--az-border)' }}>Notificações</div>
                                {totalNotifications === 0 ? (
                                    <div className="text-center p-4 small text-muted">
                                        <i className="bi bi-bell-slash fs-4 d-block mb-2"></i>
                                        Nenhuma notificação nova.
                                    </div>
                                ) : (
                                    <>
                                        {totalNewOrders > 0 && (
                                            <Dropdown.Item className="py-2 d-flex align-items-center gap-3" onClick={() => navigate('/orders')}>
                                                <span className="az-forn-kpi-icone"><i className="bi bi-bag"></i></span>
                                                <span><span className="d-block fw-semibold small">Novos pedidos</span><span className="d-block text-muted small">{totalNewOrders} aguardando</span></span>
                                            </Dropdown.Item>
                                        )}
                                        {totalUnreadWhatsapp > 0 && (
                                            <Dropdown.Item className="py-2 d-flex align-items-center gap-3" onClick={() => navigate('/admin/chat')}>
                                                <span className="az-forn-kpi-icone"><i className="bi bi-whatsapp"></i></span>
                                                <span><span className="d-block fw-semibold small">WhatsApp</span><span className="d-block text-muted small">{totalUnreadWhatsapp} cliente(s) esperando resposta</span></span>
                                            </Dropdown.Item>
                                        )}
                                    </>
                                )}
                            </Dropdown.Menu>
                        </Dropdown>
                    </div>
                </div>

                {/* AVISOS DA AZUN E ATALHOS */}
                <AnunciosInicio />
                <InicioAtalhos navigate={navigate} />

                {/* --- RESUMO: título da seção com o filtro de período ao lado --- */}
                <div className="az-inicio-secao">
                    <div>
                        <h5 className="az-inicio-secao__titulo">Resumo da loja</h5>
                        <span className="az-inicio-secao__sub">Vendas, caixa e estoque no período escolhido</span>
                    </div>
                    <button type="button" className="btn az-inicio-filtro__btn" onClick={() => setShowFilterModal(true)} title="Mudar o período">
                        <i className="bi bi-calendar3 me-2"></i>
                        {nomePeriodo}
                        <i className="bi bi-chevron-down ms-2"></i>
                    </button>
                </div>

                {/* GRÁFICOS */}
                <StatCards dateRange={dateRange} isMlEnabled={isMlEnabled} />
                <PaymentMethodsChart dateRange={dateRange} />

                <Row className="g-4 mb-4">
                    <Col lg={6}><DetailedSalesChart dateRange={dateRange} isMlEnabled={isMlEnabled} /></Col>
                    <Col lg={6}><div className="clean-card h-100"><RecentOrders dateRange={dateRange} isMlEnabled={isMlEnabled} /></div></Col>
                </Row>

                <Row className="g-4 mb-4">
                    <Col lg={4}><ProductAuditChart dateRange={dateRange} /></Col>
                    <Col lg={8}><InventoryStatus dateRange={dateRange} /></Col>
                </Row>

                <Row className="g-4 mb-4">
                    <Col lg={6}><div className="clean-card h-100"><TopProductsChart dateRange={dateRange} /></div></Col>
                    <Col lg={6}><div className="clean-card h-100"><MostViewedProductsChart dateRange={dateRange} /></div></Col>
                </Row>

                <Row className="g-4">
                    <Col xs={12}><div className="clean-card h-100"><ReviewsSummary dateRange={dateRange} /></div></Col>
                </Row>

                {/* POPUP DO FILTRO DE PERÍODO */}
                <Modal show={showFilterModal} onHide={() => setShowFilterModal(false)} centered>
                    <Modal.Header closeButton>
                        <Modal.Title>Filtrar período</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        <p className="small fw-semibold mb-2">Mostrar os números de:</p>
                        <div className="az-filtro-opcoes">
                            {PERIODOS.map(([id, nome, icone]) => (
                                <button
                                    key={id}
                                    type="button"
                                    className={`az-filtro-op ${activeFilter === id ? 'is-on' : ''}`}
                                    onClick={() => { handlePresetChange(id); setShowFilterModal(false); }}
                                >
                                    <i className={`bi ${icone}`}></i>{nome}
                                </button>
                            ))}
                        </div>

                        <p className="small fw-semibold mt-4 mb-2">Ou escolha as datas:</p>
                        <Form className="row g-2" onSubmit={(e) => { e.preventDefault(); applyCustomFilter(); }}>
                            <Form.Group className="col-6">
                                <Form.Label className="small">De</Form.Label>
                                <Form.Control type="date" value={customDates.start} onChange={(e) => setCustomDates({...customDates, start: e.target.value})} />
                            </Form.Group>
                            <Form.Group className="col-6">
                                <Form.Label className="small">Até</Form.Label>
                                <Form.Control type="date" value={customDates.end} onChange={(e) => setCustomDates({...customDates, end: e.target.value})} />
                            </Form.Group>
                        </Form>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="outline-dark" onClick={() => setShowFilterModal(false)}>Cancelar</Button>
                        <Button variant="warning" onClick={applyCustomFilter} disabled={!customDates.start || !customDates.end} className="px-4">Aplicar datas</Button>
                    </Modal.Footer>
                </Modal>
        </div>
    );
};

export default DashboardDesktop;