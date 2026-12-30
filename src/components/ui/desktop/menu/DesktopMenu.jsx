import React, { useState } from 'react';
import { Nav, OverlayTrigger, Tooltip, Badge } from 'react-bootstrap';
import { LinkContainer } from 'react-router-bootstrap';
import { useLocation } from 'react-router-dom';

// =============================================================================
// Menu lateral (desktop) — visual estilo Mercado Pago.
// Cores vêm do tema global (src/styles/theme-mp.css + cores da loja).
// =============================================================================
const DesktopMenu = ({
    filteredMenuGroups,
    isCollapsed,
    setIsCollapsed,
    openMenus,
    toggleMenu,
    isDarkMode,
    toggleTheme,
    onLogout,
    totalUnreadWhatsapp,
    totalNewOrders,
    hasNotificationPermission,
    requestNotificationPermissionManually
}) => {
    const location = useLocation();
    const [menuQuery, setMenuQuery] = useState('');

    // Busca no menu (ignora acentos e maiúsculas)
    const normalize = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const q = normalize(menuQuery.trim());
    const searchResults = q
        ? filteredMenuGroups.flatMap((g) => g.items
            .filter((i) => normalize(i.text).includes(q) || normalize(g.title).includes(q))
            .map((i) => ({ ...i, groupTitle: g.items.length > 1 ? g.title : null })))
        : [];

    // Item ativo: caminho igual, ou começa por ele, desde que nenhum item mais específico do menu também combine
    // (ex.: em /orders/novo fica ativo só "Novo pedido", não "Pedidos")
    const todosCaminhos = filteredMenuGroups.flatMap((g) => g.items.map((i) => i.to)).filter(Boolean);
    const isPathActive = (to) => {
        const p = location.pathname;
        if (to === '/') return p === '/';
        if (!p.startsWith(to)) return false;
        return !todosCaminhos.some((outro) => outro !== to && outro.startsWith(to) && p.startsWith(outro));
    };

    const NavItem = ({ to, icon, text, nested = false }) => {
        const isActive = isPathActive(to);
        const isWhatsappItem = to === '/admin/chat';
        const isOrdersItem = to === '/orders';
        const notifCount = isWhatsappItem ? totalUnreadWhatsapp : (isOrdersItem ? totalNewOrders : 0);

        const content = (
            <LinkContainer to={to}>
                <Nav.Link className={`az-nav-item ${nested ? 'nested' : ''} ${isCollapsed ? 'collapsed-item' : ''} ${isActive ? 'active' : ''}`}>
                    <i className={`${icon} az-nav-icon position-relative`}>
                        {isCollapsed && notifCount > 0 && <span className="az-nav-dot"></span>}
                    </i>
                    {!isCollapsed && <span className="az-nav-text text-truncate">{text}</span>}
                    {!isCollapsed && notifCount > 0 && (
                        <Badge bg="danger" pill className="ms-auto" style={{ fontSize: '0.65rem' }}>
                            {notifCount}
                        </Badge>
                    )}
                </Nav.Link>
            </LinkContainer>
        );

        if (isCollapsed) {
            return (
                <OverlayTrigger placement="right" overlay={<Tooltip className="saas-tooltip">{text}</Tooltip>}>
                    {content}
                </OverlayTrigger>
            );
        }
        return content;
    };

    const FooterButton = ({ icon, label, onClick, tone = 'neutral' }) => {
        const btn = (
            <button type="button" className={`az-nav-item az-footer-btn tone-${tone} ${isCollapsed ? 'collapsed-item' : ''}`} onClick={onClick}>
                <i className={`${icon} az-nav-icon`}></i>
                {!isCollapsed && <span className="az-nav-text">{label}</span>}
            </button>
        );
        if (isCollapsed) {
            return (
                <OverlayTrigger placement="right" overlay={<Tooltip className="saas-tooltip">{label}</Tooltip>}>
                    {btn}
                </OverlayTrigger>
            );
        }
        return btn;
    };

    return (
        <>
            <style>{`
                .az-sidebar {
                    background-color: var(--az-surface);
                    box-shadow: 1px 0 0 var(--az-border);
                    transition: width 0.25s cubic-bezier(0.4, 0, 0.2, 1);
                    z-index: 1000;
                }

                .az-sidebar-brand {
                    height: 56px;
                    border-bottom: 1px solid var(--az-border);
                    padding: 0 16px;
                    gap: 10px;
                }
                .az-sidebar-brand img { width: 36px; height: 36px; object-fit: contain; }
                .az-brand-name { font-weight: 700; font-size: 16px; color: var(--az-text); line-height: 1.1; }
                .az-brand-sub { font-size: 11px; color: var(--az-text-2); }

                .az-nav-scroll { scrollbar-width: none; -ms-overflow-style: none; }
                .az-nav-scroll::-webkit-scrollbar { display: none; }

                .az-nav-item {
                    position: relative;
                    display: flex !important;
                    align-items: center;
                    gap: 12px;
                    width: 100%;
                    min-height: 40px;
                    padding: 8px 12px !important;
                    margin: 1px 0;
                    border: 0;
                    border-radius: var(--az-radius);
                    background: transparent;
                    color: var(--az-text) !important;
                    font-size: 14px;
                    font-weight: 400;
                    text-align: left;
                    text-decoration: none;
                    cursor: pointer;
                    transition: background-color .15s ease, color .15s ease;
                }
                .az-nav-item:hover { background-color: var(--az-hover); }
                .az-nav-item.active {
                    background-color: var(--az-primary-soft);
                    color: var(--az-primary) !important;
                    font-weight: 600;
                }
                .az-nav-item.active::before {
                    content: "";
                    position: absolute;
                    left: -12px;
                    top: 8px;
                    bottom: 8px;
                    width: 4px;
                    border-radius: 0 4px 4px 0;
                    background: var(--az-primary);
                }
                .az-nav-item.nested { min-height: 36px; padding: 6px 12px 6px 44px !important; font-size: 13px; }
                .az-nav-item.nested .az-nav-icon { display: none; }
                .az-nav-item.collapsed-item { justify-content: center; padding: 10px 0 !important; gap: 0; }
                .az-nav-item.collapsed-item.active::before { left: -12px; }

                .az-nav-icon { font-size: 18px; width: 20px; min-width: 20px; text-align: center; line-height: 1; color: inherit; }
                .az-nav-item:not(.active) .az-nav-icon { color: var(--az-text-2); }
                .az-nav-text { flex: 1; min-width: 0; }

                .az-nav-dot {
                    position: absolute; top: -2px; right: -4px;
                    width: 8px; height: 8px; border-radius: 50%;
                    background: var(--az-danger); box-shadow: 0 0 0 2px var(--az-surface);
                }

                .az-group-header .az-chevron { font-size: 11px; color: var(--az-text-2); transition: transform .2s ease; }
                .az-group-header .az-chevron.open { transform: rotate(180deg); }
                .az-group-header.has-active { font-weight: 600; }
                .az-group-header.has-active .az-nav-icon { color: var(--az-primary); }

                .az-submenu { display: none; }
                .az-submenu.open { display: block; }

                .az-sidebar-footer { border-top: 1px solid var(--az-border); padding: 8px 12px 12px; }
                .az-footer-btn.tone-danger { color: var(--az-danger) !important; }
                .az-footer-btn.tone-danger .az-nav-icon { color: var(--az-danger) !important; }
                .az-footer-btn.tone-danger:hover { background-color: rgba(var(--az-danger-rgb), 0.08); }
                .az-footer-btn.tone-success { color: var(--az-success) !important; }
                .az-footer-btn.tone-success .az-nav-icon { color: var(--az-success) !important; }

                .az-menu-search { position: relative; margin: 12px 12px 4px; }
                .az-menu-search i.bi-search { position: absolute; left: 10px; top: 50%; transform: translateY(-50%); color: var(--az-text-2); font-size: 13px; pointer-events: none; }
                .az-menu-search input { width: 100%; height: 34px; border: 1px solid var(--az-input-border); border-radius: var(--az-radius); background: var(--az-surface); color: var(--az-text); font-size: 13px; padding: 0 28px 0 30px; outline: none; transition: border-color .15s, box-shadow .15s; }
                .az-menu-search input:focus { border-color: var(--az-primary); box-shadow: 0 0 0 1px var(--az-primary); }
                .az-menu-search .clear { position: absolute; right: 6px; top: 50%; transform: translateY(-50%); border: 0; background: transparent; color: var(--az-text-2); padding: 2px 4px; }
                .az-result-group { font-size: 11px; color: var(--az-text-2); margin-left: auto; padding-left: 8px; }
                .az-empty { font-size: 13px; color: var(--az-text-2); padding: 12px; text-align: center; }
                .saas-tooltip .tooltip-inner { background-color: var(--bg-tooltip); color: var(--text-tooltip); font-size: 12px; padding: 4px 8px; border-radius: 4px; }
                .saas-tooltip .tooltip-arrow::before { border-right-color: var(--bg-tooltip) !important; }
            `}</style>

            <aside
                className="az-sidebar d-none d-lg-flex flex-column vh-100 position-sticky top-0 flex-shrink-0"
                style={{ width: isCollapsed ? '72px' : '256px' }}
            >
                {/* Marca */}
                <div className={`az-sidebar-brand d-flex align-items-center ${isCollapsed ? 'justify-content-center px-0' : ''}`}>
                    <img src="/logologin.png" alt="Logo" />
                    {!isCollapsed && (
                        <div className="d-flex flex-column overflow-hidden">
                            <span className="az-brand-name text-truncate">Azun</span>
                            <span className="az-brand-sub">Painel de gestão</span>
                        </div>
                    )}
                </div>

                {/* Busca no menu */}
                {!isCollapsed && (
                    <div className="az-menu-search">
                        <i className="bi bi-search"></i>
                        <input
                            type="text"
                            placeholder="Buscar no menu..."
                            value={menuQuery}
                            onChange={(e) => setMenuQuery(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Escape') setMenuQuery(''); }}
                            aria-label="Buscar no menu"
                        />
                        {menuQuery && (
                            <button type="button" className="clear" onClick={() => setMenuQuery('')} aria-label="Limpar busca">
                                <i className="bi bi-x-lg" style={{ fontSize: 11 }}></i>
                            </button>
                        )}
                    </div>
                )}

                {/* Lista de menus */}
                <nav className="az-nav-scroll flex-grow-1 overflow-auto py-2 px-3">
                    {q && !isCollapsed && (
                        searchResults.length === 0
                            ? <div className="az-empty">Nada encontrado para "{menuQuery}"</div>
                            : searchResults.map((item) => (
                                <div key={item.to} onClick={() => setMenuQuery('')}>
                                    <NavItem {...item} />
                                </div>
                            ))
                    )}

                    {!(q && !isCollapsed) && filteredMenuGroups.map((group) => {
                        const hasActiveChild = group.items.some(item => isPathActive(item.to));

                        let groupNotifCount = 0;
                        if (group.id === 'atendimento') groupNotifCount = totalUnreadWhatsapp;
                        if (group.id === 'ecommerce') groupNotifCount = totalNewOrders;

                        if (group.items.length === 1) {
                            return <NavItem key={group.id} {...group.items[0]} />;
                        }

                        if (isCollapsed) {
                            return (
                                <OverlayTrigger key={group.id} placement="right" overlay={<Tooltip className="saas-tooltip">{group.title}</Tooltip>}>
                                    <button
                                        type="button"
                                        className={`az-nav-item collapsed-item ${hasActiveChild ? 'active' : ''}`}
                                        onClick={() => setIsCollapsed(false)}
                                    >
                                        <i className={`${group.icon} az-nav-icon position-relative`}>
                                            {groupNotifCount > 0 && <span className="az-nav-dot"></span>}
                                        </i>
                                    </button>
                                </OverlayTrigger>
                            );
                        }

                        const isOpen = !!openMenus[group.id];
                        return (
                            <div key={group.id}>
                                <button
                                    type="button"
                                    className={`az-nav-item az-group-header ${hasActiveChild ? 'has-active' : ''}`}
                                    onClick={() => toggleMenu(group.id)}
                                    aria-expanded={isOpen}
                                >
                                    <i className={`${group.icon} az-nav-icon`}></i>
                                    <span className="az-nav-text text-truncate">{group.title}</span>
                                    {groupNotifCount > 0 && !isOpen && (
                                        <Badge bg="danger" pill style={{ fontSize: '0.65rem' }}>{groupNotifCount}</Badge>
                                    )}
                                    <i className={`bi bi-chevron-down az-chevron ${isOpen ? 'open' : ''}`}></i>
                                </button>

                                <div className={`az-submenu ${isOpen ? 'open' : ''}`}>
                                    {group.items.map(item => <NavItem key={item.to} {...item} nested />)}
                                </div>
                            </div>
                        );
                    })}
                </nav>

                {/* Rodapé de ações */}
                <div className="az-sidebar-footer d-flex flex-column">
                    {!hasNotificationPermission && (
                        <FooterButton icon="bi bi-bell" label="Ativar alertas" onClick={requestNotificationPermissionManually} tone="success" />
                    )}
                    {toggleTheme && (
                        <FooterButton
                            icon={`bi ${isDarkMode ? 'bi-sun' : 'bi-moon-stars'}`}
                            label={isDarkMode ? 'Modo claro' : 'Modo escuro'}
                            onClick={toggleTheme}
                        />
                    )}
                    <FooterButton
                        icon={`bi bi-chevron-double-${isCollapsed ? 'right' : 'left'}`}
                        label={isCollapsed ? 'Expandir menu' : 'Recolher menu'}
                        onClick={() => setIsCollapsed(!isCollapsed)}
                    />
                    <FooterButton icon="bi bi-box-arrow-right" label="Sair da conta" onClick={onLogout} tone="danger" />
                </div>
            </aside>
        </>
    );
};

export default DesktopMenu;
