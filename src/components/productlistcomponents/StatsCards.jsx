import React from 'react';
import { Button } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';

// Topo da lista de produtos no padrão do painel: título, botão e números do catálogo
const StatsCards = ({ stats }) => {
    const navigate = useNavigate();

    return (
        <div className="mb-4 px-3 px-lg-0">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3">
                <div>
                    <h4 className="fw-bold mb-1">Produtos</h4>
                    <p className="text-muted mb-0">Tudo o que a loja vende: preço, estoque e onde cada produto aparece.</p>
                </div>
                <Button variant="primary" className="px-4" onClick={() => navigate('/admin/product/create')}>
                    <i className="bi bi-plus-lg me-2"></i>Novo produto
                </Button>
            </div>
            <div className="az-forn-kpis az-prod-kpis">
                <div className="az-forn-kpi">
                    <span className="az-forn-kpi-icone"><i className="bi bi-box-seam"></i></span>
                    <span><span className="az-forn-kpi-rotulo">Produtos</span><span className="az-forn-kpi-valor">{stats.total}</span></span>
                </div>
                <div className="az-forn-kpi">
                    <span className="az-forn-kpi-icone az-icone-ok"><i className="bi bi-check2-circle"></i></span>
                    <span><span className="az-forn-kpi-rotulo">À venda</span><span className="az-forn-kpi-valor">{stats.ativos}</span></span>
                </div>
                <div className="az-forn-kpi">
                    <span className="az-forn-kpi-icone az-icone-aviso"><i className="bi bi-shop"></i></span>
                    <span><span className="az-forn-kpi-rotulo">No Mercado Livre</span><span className="az-forn-kpi-valor">{stats.noML}</span></span>
                </div>
            </div>
        </div>
    );
};

export default StatsCards;
