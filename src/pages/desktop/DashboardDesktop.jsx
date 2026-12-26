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

const DashboardDesktop = ({
    dateRange, activeFilter, showFilterModal, setShowFilterModal, customDates, setCustomDates,
    storeUrl, copySuccess, handleCopyLink, handlePresetChange, applyCustomFilter,
    totalNotifications, totalNewOrders, totalUnreadWhatsapp, isMlEnabled, navigate
}) => {
    return (
        <div className="container-fluid mt-3 pb-5 az-inicio">
                {/* --- CABEÇALHO --- */}
                <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
                    <div>
                        <h4 className="fw-bold mb-1">Início</h4>
                        <p className="text-muted mb-0">Resumo da loja no período escolhido.</p>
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

                {/* --- PERÍODO --- */}
                <div className="btn-group az-inicio-periodo mb-4" role="group" aria-label="Período">
                    {[['hoje','Hoje'],['mes','Este mês'],['30d','30 dias'],['90d','90 dias'],['all','Tudo']].map(([id, nome]) => (
                        <button key={id} type="button" className={`btn ${activeFilter === id ? 'ativo' : ''}`} onClick={() => handlePresetChange(id)}>{nome}</button>
                    ))}
                    <button type="button" className={`btn ${activeFilter === 'custom' ? 'ativo' : ''}`} onClick={() => setShowFilterModal(true)}>
                        <i className="bi bi-calendar3 me-1"></i>
                        {activeFilter === 'custom' && dateRange?.startDate ? `${dateRange.startDate.split('-').reverse().join('/')} a ${dateRange.endDate.split('-').reverse().join('/')}` : 'Escolher datas'}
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

                {/* MODAL DE SELEÇÃO DE DATA */}
                <Modal show={showFilterModal} onHide={() => setShowFilterModal(false)} centered size="sm">
                    <Modal.Header closeButton>
                        <Modal.Title className="fs-6 fw-semibold">Escolher datas</Modal.Title>
                    </Modal.Header>
                    <Modal.Body>
                        <Form>
                            <Form.Group className="mb-3">
                                <Form.Label className="small">Início</Form.Label>
                                <Form.Control type="date" value={customDates.start} onChange={(e) => setCustomDates({...customDates, start: e.target.value})} />
                            </Form.Group>
                            <Form.Group>
                                <Form.Label className="small">Fim</Form.Label>
                                <Form.Control type="date" value={customDates.end} onChange={(e) => setCustomDates({...customDates, end: e.target.value})} />
                            </Form.Group>
                        </Form>
                    </Modal.Body>
                    <Modal.Footer>
                        <Button variant="light" onClick={() => setShowFilterModal(false)}>Cancelar</Button>
                        <Button variant="primary" onClick={applyCustomFilter} className="px-4">Aplicar</Button>
                    </Modal.Footer>
                </Modal>
        </div>
    );
};

export default DashboardDesktop;