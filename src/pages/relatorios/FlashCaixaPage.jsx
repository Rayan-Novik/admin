import React from 'react';
import { Container } from 'react-bootstrap';
import { FaCashRegister } from 'react-icons/fa';
import FlashCaixaReport from '../../components/relatorios/FlashCaixaReport';

const FlashCaixaPage = () => {
    return (
        <div style={{ backgroundColor: 'var(--bg-main, #f8fafc)', minHeight: '100vh', paddingBottom: '3rem', transition: 'background-color 0.2s ease' }}>
            <Container fluid="lg" className="pt-4">
                <div className="d-flex justify-content-between align-items-center mb-4">
                    <div>
                        <h4 className="fw-bold m-0 fs-3 d-flex align-items-center gap-3" style={{ color: 'var(--text-primary)' }}>
                            <div className="border shadow-sm rounded-circle d-flex align-items-center justify-content-center" style={{ width: '45px', height: '45px', backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-color)' }}>
                                <FaCashRegister className="text-primary fs-5" />
                            </div>
                            Relatório Flash de Caixa
                        </h4>
                        <p className="mt-2 mb-0 small" style={{ marginLeft: '60px', color: 'var(--text-secondary)' }}>
                            Consolidação de vendas PDV, operadores, formas de pagamento, sangrias e suprimentos.
                        </p>
                    </div>
                </div>

                <FlashCaixaReport />
            </Container>
        </div>
    );
};

export default FlashCaixaPage;
