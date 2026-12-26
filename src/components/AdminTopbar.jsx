import React, { useMemo } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Dropdown } from 'react-bootstrap';
import { MENU_GROUPS_CONFIG } from './Sidebar';

// Títulos extras para rotas que não aparecem no menu
const EXTRA_TITLES = [
    { to: '/admin/product/create', text: 'Novo produto', group: 'Produtos e Estoque' },
    { to: '/admin/product/', text: 'Editar produto', group: 'Produtos e Estoque' },
    { to: '/admin/order/', text: 'Detalhe do pedido', group: 'Vendas' },
    { to: '/admin/mercadolivre/order/', text: 'Pedido Mercado Livre', group: 'Vendas' },
    { to: '/admin/nfce/', text: 'NFC-e', group: 'Fiscal' },
    { to: '/admin/danfe/', text: 'DANFE', group: 'Fiscal' },
    { to: '/admin/auditoria-global', text: 'Auditoria global', group: 'Financeiro' },
    { to: '/settings/dashboard', text: 'Configurar dashboard', group: null },
];

const findTitle = (pathname) => {
    let best = null;
    MENU_GROUPS_CONFIG.forEach((group) => {
        group.items.forEach((item) => {
            const match = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
            if (match && (!best || item.to.length > best.to.length)) {
                best = { to: item.to, text: item.text, group: group.items.length > 1 ? group.title : null };
            }
        });
    });
    EXTRA_TITLES.forEach((item) => {
        if (pathname.startsWith(item.to) && (!best || item.to.length > best.to.length)) best = item;
    });
    return best || { text: 'Painel', group: null };
};

// Barra superior do painel (cor = "Cabeçalho (Topo)" do Customizer)
const AdminTopbar = ({ onLogout }) => {
    const location = useLocation();
    const { text, group } = useMemo(() => findTitle(location.pathname), [location.pathname]);

    const adminInfo = JSON.parse(localStorage.getItem('adminInfo') || '{}');
    const nome = adminInfo.nome_completo || adminInfo.nome || 'Administrador';
    const primeiroNome = String(nome).split(' ')[0];
    const inicial = primeiroNome.charAt(0).toUpperCase() || 'A';
    const storeTitle = localStorage.getItem('adminStoreTitle') || '';

    return (
        <header className="az-topbar d-none d-lg-flex align-items-center justify-content-between px-4">
            <div className="d-flex flex-column justify-content-center overflow-hidden">
                {group && <span className="az-topbar-sub text-truncate">{group}</span>}
                <span className="az-topbar-title text-truncate">{text}</span>
            </div>

            <div className="d-flex align-items-center gap-2">
                {storeTitle && (
                    <span className="az-topbar-sub d-none d-xl-inline me-2 text-truncate" style={{ maxWidth: 220 }}>
                        <i className="bi bi-shop me-1"></i>{storeTitle}
                    </span>
                )}

                <Dropdown align="end">
                    <Dropdown.Toggle as="button" className="az-topbar-btn w-auto px-2 gap-2 d-flex align-items-center rounded-pill border-0" bsPrefix="az-noarrow">
                        <span className="az-topbar-avatar">{inicial}</span>
                        <span className="fw-semibold d-none d-xl-inline" style={{ fontSize: 14 }}>{primeiroNome}</span>
                        <i className="bi bi-chevron-down" style={{ fontSize: 11 }}></i>
                    </Dropdown.Toggle>
                    <Dropdown.Menu className="mt-2">
                        <Dropdown.Header className="py-2">
                            <div className="fw-semibold" style={{ color: 'var(--az-text)' }}>{nome}</div>
                            <small>{adminInfo.role || 'Usuário'}</small>
                        </Dropdown.Header>
                        <Dropdown.Divider />
                        <Dropdown.Item as={Link} to="/admin/perfil-loja"><i className="bi bi-shop me-2"></i>Dados da loja</Dropdown.Item>
                        <Dropdown.Item as={Link} to="/admin/customizer"><i className="bi bi-palette me-2"></i>Aparência e cores</Dropdown.Item>
                        <Dropdown.Divider />
                        <Dropdown.Item as="button" onClick={onLogout} className="text-danger">
                            <i className="bi bi-box-arrow-right me-2"></i>Sair
                        </Dropdown.Item>
                    </Dropdown.Menu>
                </Dropdown>
            </div>
        </header>
    );
};

export default AdminTopbar;
