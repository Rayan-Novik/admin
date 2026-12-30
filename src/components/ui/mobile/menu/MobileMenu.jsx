import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Badge } from 'react-bootstrap';

const MobileMenu = ({ 
    filteredMenuGroups = [], 
    totalNewOrders, 
    totalUnreadWhatsapp,
    isDarkMode,
    toggleTheme,
    onLogout,
    hasNotificationPermission,
    requestNotificationPermissionManually
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false); // 🟢 Controla a expansão dos quadradinhos
    
    const navigate = useNavigate();
    const location = useLocation();

    // Bloqueia o scroll do body quando o menu estiver aberto
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
            // Recolhe o menu automaticamente ao fechar a tela
            setTimeout(() => setIsExpanded(false), 300);
        }
        return () => { document.body.style.overflow = 'unset'; };
    }, [isOpen]);

    const toggleMenu = () => setIsOpen(!isOpen);

    const handleNavigation = (path) => {
        setIsOpen(false);
        navigate(path);
    };

    // 🟢 Função que lida com o clique em QUALQUER botão do grid
    const handleGridClick = (item) => {
        if (item.action === 'EXPAND') {
            setIsExpanded(true);
        } else if (item.action === 'COLLAPSE') {
            setIsExpanded(false);
        } else if (item.action === 'NOTIFICATIONS') {
            requestNotificationPermissionManually && requestNotificationPermissionManually();
        } else if (item.action === 'THEME') {
            toggleTheme && toggleTheme();
        } else if (item.action === 'LOGOUT') {
            onLogout && onLogout();
        } else if (item.action === 'COPY_URL') {
            // Apenas evita erro, a lógica do copy-link já está no dashboard
        } else if (item.to) {
            handleNavigation(item.to);
        }
    };

    // 🟢 QUADRADINHOS FIXOS INICIAIS
    const baseQuickItems = [
        { name: 'Copiar link', action: 'COPY_URL', icon: 'bi-link-45deg' },
        { name: 'Dados', to: '/admin/perfil-loja', icon: 'bi-person-vcard' },
        { name: 'Unidade', to: '/admin/stores', icon: 'bi-shop-window' },
        { name: 'Caixa', to: '/admin/financeiro', icon: 'bi-cash-coin' },
        { name: 'PDV', to: '/admin/pdv', icon: 'bi-pc-display' },
        { name: 'Comandas', to: '/admin/comandas', icon: 'bi-phone-vibrate' },
        { name: 'Mesas', to: '/admin/mesas', icon: 'bi-layout-wtf' },
        { name: 'Produtos', to: '/products', icon: 'bi-box-seam' },
        { name: 'Pedidos', to: '/orders', icon: 'bi-cart2' },
        { name: 'Fornecedores', to: '/admin/suppliers', icon: 'bi-truck' },
        { name: 'Aparência', to: '/admin/customizer', icon: 'bi-palette' },
        { name: 'Gateways', to: '/settings/gateways', icon: 'bi-credit-card' },
        { name: 'Usuários', to: '/admin/users', icon: 'bi-people' },
        { name: 'Permissões', to: '/admin/permissoes', icon: 'bi-shield-lock' },
        { name: 'WhatsApp', to: '/admin/chat', icon: 'bi-whatsapp', badge: totalUnreadWhatsapp },
    ];

    // Puxa as permissões do Sidebar para mostrar só o que o usuário pode ver
    const allowedPaths = new Set();
    filteredMenuGroups.forEach(g => g.items.forEach(i => allowedPaths.add(i.to)));

    // Filtra os atalhos fixos baseados na permissão
    const quickItems = baseQuickItems.filter(item => item.action === 'COPY_URL' || allowedPaths.has(item.to));
    const quickItemPaths = new Set(quickItems.map(i => i.to));
    
    // 🟢 QUADRADINHOS EXTRAS (Pegos dinamicamente das permissões do Sidebar)
    const extraItems = [];
    filteredMenuGroups.forEach(g => {
        g.items.forEach(i => {
            if (!quickItemPaths.has(i.to)) {
                // Encurtando nomes longos para caber no quadradinho
                let shortName = i.text;
                if (shortName === "Frente de Caixa (PDV)") shortName = "PDV";
                if (shortName === "Contas Pagar/Receber") shortName = "Contas a Pagar";
                if (shortName === "Auditoria Financeira") shortName = "Auditoria";
                if (shortName === "Configuração Fiscal") shortName = "Fiscal";
                if (shortName === "Respostas Rápidas") shortName = "Msg Rápidas";
                if (shortName === "Empresas Cadastradas") shortName = "Empresas";
                if (shortName === "Faturamento Global") shortName = "Fat. Global";
                if (shortName === "WhatsApp Central") shortName = "Whats Central";
                if (shortName === "Regras de Envio") shortName = "Entregas";
                if (shortName === "Desconto Pix") shortName = "Desc. Pix";
                if (shortName === "Servidor de E-mail") shortName = "E-mail";
                if (shortName === "Chaves de API") shortName = "API Keys";
                if (shortName === "Minha Assinatura") shortName = "Assinatura";
                if (shortName === "Domínio Próprio") shortName = "Domínio";
                
                extraItems.push({ name: shortName, to: i.to, icon: i.icon });
            }
        });
    });

    // 🟢 QUADRADINHOS DE CONFIGURAÇÃO DO SISTEMA
    const systemItems = [];
    if (!hasNotificationPermission) {
        systemItems.push({ name: 'Alertas', action: 'NOTIFICATIONS', icon: 'bi-bell-fill', colorClass: 'text-success', bgClass: 'bg-success bg-opacity-10' });
    }
    if (toggleTheme) systemItems.push({ name: 'Tema', action: 'THEME', icon: isDarkMode ? 'bi-sun-fill' : 'bi-moon-stars-fill', colorClass: 'text-warning', bgClass: 'bg-warning bg-opacity-10' });
    systemItems.push({ name: 'Sair', action: 'LOGOUT', icon: 'bi-box-arrow-right', colorClass: 'text-danger', bgClass: 'bg-danger bg-opacity-10' });

    // 🟢 DEFINE O QUE VAI RENDERIZAR NA TELA BASEADO SE ESTÁ EXPANDIDO OU NÃO
    let currentGrid = [...quickItems];
    if (!isExpanded) {
        currentGrid.push({ name: 'Outros', action: 'EXPAND', icon: 'bi-grid-3x3-gap' });
    } else {
        currentGrid = [...currentGrid, ...extraItems, ...systemItems];
        currentGrid.push({ name: 'Recolher', action: 'COLLAPSE', icon: 'bi-chevron-up', colorClass: 'text-secondary', bgClass: 'bg-secondary bg-opacity-10' });
    }

    return (
        <>
            <style>{`
                /* Esconde o menu mobile em telas grandes */
                @media (min-width: 992px) {
                    .mobile-menu-wrapper { display: none !important; }
                }

                .mobile-menu-wrapper { font-family: sans-serif; }

                /* TELA BRANCA QUE SOBE (BOTTOM SHEET) */
                .mobile-sheet {
                    position: fixed;
                    bottom: 0; left: 0; width: 100%;
                    background-color: var(--az-surface);
                    z-index: 1040;
                    border-top-left-radius: 16px;
                    border-top-right-radius: 16px;
                    transform: translateY(100%);
                    transition: transform 0.4s cubic-bezier(0.33, 1, 0.68, 1);
                    padding: 8px 16px calc(84px + env(safe-area-inset-bottom)) 16px;
                    max-height: 85vh;
                    overflow-y: auto;
                    box-shadow: var(--az-shadow-lg);
                }

                .mobile-sheet.open { transform: translateY(0); }

                /* SETA PARA BAIXO E PUXADOR */
                .sheet-handle {
                    display: flex; justify-content: center; align-items: center;
                    margin-bottom: 12px; cursor: pointer;
                    color: var(--az-text-3); font-size: 26px;
                }
                .sheet-handle:active { color: var(--text-primary, #666); }

                /* GRID DE ÍCONES FLUIDO */
                .grid-menu {
                    display: grid;
                    grid-template-columns: repeat(4, 1fr);
                    gap: 18px 8px;
                    margin-bottom: 24px;
                }

                .grid-item {
                    display: flex; flex-direction: column; align-items: center;
                    cursor: pointer; position: relative;
                }

                .grid-icon-box {
                    width: 52px; height: 52px;
                    background-color: var(--az-primary-soft);
                    border-radius: 50%; margin-bottom: 6px;
                    display: flex; align-items: center; justify-content: center;
                    color: var(--az-primary); font-size: 22px;
                    transition: background-color 0.2s;
                }
                
                .grid-item:active .grid-icon-box { filter: brightness(0.9); }
                
                .grid-item span { 
                    font-size: 12px; font-weight: 500; 
                    color: var(--az-text); 
                    text-align: center;
                    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; 
                    max-width: 100%; padding: 0 4px;
                }

                /* BANNER DE INFORMAÇÕES */
                .info-banner-title { font-weight: bold; font-size: 14px; margin-bottom: 10px; color: var(--az-text); }
                .info-banner-box { width: 100%; height: 100px; background-color: var(--az-primary); border-radius: var(--az-radius-lg); }

                /* BARRA DE NAVEGAÇÃO INFERIOR (estilo Mercado Pago: ícone + nome) */
                .az-tabbar {
                    position: fixed; bottom: 0; left: 0; right: 0;
                    z-index: 1050;
                    display: grid; grid-template-columns: repeat(5, 1fr);
                    background: var(--az-surface);
                    border-top: 1px solid var(--az-border);
                    box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.06);
                    padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
                }
                .az-tab {
                    background: none; border: 0;
                    display: flex; flex-direction: column; align-items: center; gap: 2px;
                    padding: 4px 0;
                    color: var(--az-text-2);
                    font-family: var(--az-font);
                    font-size: 11px; font-weight: 500;
                    position: relative;
                    -webkit-tap-highlight-color: transparent;
                }
                .az-tab .bi { font-size: 22px; line-height: 1; }
                .az-tab.active { color: var(--az-primary); font-weight: 600; }
                .az-tab.active::before {
                    content: ""; position: absolute; top: -7px; left: 30%; right: 30%;
                    height: 3px; border-radius: 0 0 3px 3px; background: var(--az-primary);
                }
                .az-tab-ponto {
                    position: absolute; top: 2px; left: calc(50% + 8px);
                    min-width: 16px; height: 16px; padding: 0 4px;
                    border-radius: 8px; background: var(--az-danger); color: #fff;
                    font-size: 10px; font-weight: 700; line-height: 16px; text-align: center;
                    border: 2px solid var(--az-surface); box-sizing: content-box;
                }
                .az-tab-menu-icone {
                    width: 30px; height: 30px; border-radius: 50%;
                    display: flex; align-items: center; justify-content: center;
                    background: var(--az-primary); color: var(--az-on-primary);
                    margin-top: -4px;
                }
                .az-tab-menu-icone .bi { font-size: 15px; }
                .az-tab.aberto .az-tab-menu-icone { background: var(--az-text); color: var(--az-surface); }
                .az-tab.aberto { color: var(--az-text); }

            `}</style>

            <div className="mobile-menu-wrapper d-block d-lg-none">
                
                {/* BOTTOM SHEET (MENU BRANCO QUE SOBE) */}
                <div className={`mobile-sheet ${isOpen ? 'open' : ''}`}>
                    
                    {/* PUXADOR / BOTÃO DE FECHAR */}
                    <div className="sheet-handle" onClick={toggleMenu}>
                        <i className="bi bi-chevron-compact-down"></i>
                    </div>

                    {/* RENDERIZA O GRID ATUAL DE QUADRADINHOS */}
                    <div className="grid-menu">
                        {currentGrid.map((item, index) => (
                            <div key={index} className="grid-item" onClick={() => handleGridClick(item)}>
                                <div className={`grid-icon-box ${item.bgClass || ''} ${item.colorClass || ''}`}>
                                    <i className={`bi ${item.icon}`}></i>
                                    {item.badge > 0 && (
                                        <Badge bg="danger" pill className="position-absolute top-0 end-0 translate-middle">
                                            {item.badge}
                                        </Badge>
                                    )}
                                </div>
                                <span>{item.name}</span>
                            </div>
                        ))}
                    </div>

                </div>

                {/* BARRA INFERIOR FIXA */}
                <nav className="az-tabbar" aria-label="Navegação principal">
                    <button type="button" className={`az-tab ${location.pathname === '/' ? 'active' : ''}`} onClick={() => handleNavigation('/')}>
                        <i className="bi bi-house-door"></i>Início
                    </button>
                    <button type="button" className={`az-tab ${location.pathname.startsWith('/orders') ? 'active' : ''}`} onClick={() => handleNavigation('/orders')}>
                        <i className="bi bi-bag"></i>Pedidos
                        {totalNewOrders > 0 && <span className="az-tab-ponto">{totalNewOrders > 99 ? '99+' : totalNewOrders}</span>}
                    </button>
                    <button type="button" className={`az-tab ${isOpen ? 'aberto' : ''}`} onClick={toggleMenu} aria-expanded={isOpen}>
                        <span className="az-tab-menu-icone"><i className={isOpen ? 'bi bi-x-lg' : 'bi bi-grid-fill'}></i></span>
                        {isOpen ? 'Fechar' : 'Menu'}
                    </button>
                    <button type="button" className={`az-tab ${location.pathname === '/admin/comandas' ? 'active' : ''}`} onClick={() => handleNavigation('/admin/comandas')}>
                        <i className="bi bi-receipt"></i>Comandas
                    </button>
                    <button type="button" className={`az-tab ${location.pathname === '/admin/pdv' ? 'active' : ''}`} onClick={() => handleNavigation('/admin/pdv')}>
                        <i className="bi bi-shop"></i>PDV
                    </button>
                </nav>
            </div>
        </>
    );
};

export default MobileMenu;