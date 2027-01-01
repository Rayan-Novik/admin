import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { usePermission } from '../hooks/usePermission';
import api from '../services/api';
import { lerModulosAtivos, carregarModulosDaLoja, EVENTO_MODULOS, lerRevendaDaLoja } from '../services/modulosLoja';
import RevendaBloqueada from './permissoes/RevendaBloqueada';
import { lerSuporteRevenda } from '../services/suporteRevenda';

// IMPORTA OS COMPONENTES VISUAIS SEPARADOS
import DesktopMenu from './ui/desktop/menu/DesktopMenu';
import MobileMenu from './ui/mobile/menu/MobileMenu';

// =============================================================================
// MENU LATERAL — organizado por TAREFA (o que a pessoa quer fazer)
// Sem itens repetidos. Rotas e permissões são as mesmas de antes.
// =============================================================================
export const MENU_GROUPS_CONFIG = [
    {
        title: "Início",
        id: "principal",
        items: [
            { to: "/", icon: "bi bi-house-door", text: "Início", permission: "DASHBOARD_VIEW" },
        ]
    },
    {
        title: "Vendas",
        icon: "bi bi-bag-check",
        id: "ecommerce",
        items: [
            { to: "/orders", icon: "bi bi-receipt", text: "Pedidos", permission: "PEDIDOS_VIEW" },
            { to: "/orders/novo", icon: "bi bi-plus-circle", text: "Novo pedido", permission: "PEDIDOS_MANAGE" },
            { to: "/admin/cadastro-clientes", icon: "bi bi-person-vcard", text: "Cadastro de clientes", permission: "CLIENTES_MANAGE" },
            { to: "/admin/pdv", icon: "bi bi-pc-display", text: "Frente de Caixa (PDV)", permission: "PDV_ACCESS", requiredModule: "PDV" },
            { to: "/admin/comandas", icon: "bi bi-phone-vibrate", text: "Comandas", permission: "PDV_ACCESS", requiredModule: "MESAS" },
            { to: "/admin/ifood", icon: "bi bi-shop", text: "iFood", permission: "IFOOD_VIEW", requiredModule: "IFOOD" },
            { to: "/admin/entregas", icon: "bi bi-geo-alt", text: "Mapa de Entregas", permission: "ENTREGAS_MAPA_VIEW", requiredModule: "ENTREGADOR" },
        ]
    },
    {
        title: "Produtos e Estoque",
        icon: "bi bi-box-seam",
        id: "produtos",
        items: [
            { to: "/products", icon: "bi bi-box-seam", text: "Produtos", permission: "PRODUTOS_VIEW" },
            { to: "/admin/suppliers", icon: "bi bi-truck", text: "Fornecedores", permission: "ESTOQUE_MANAGE", requiredModule: "FORNECEDORES" },
            { to: "/admin/notas-entrada", icon: "bi bi-box-arrow-in-down", text: "Entrada de Notas (XML)", permission: "ESTOQUE_MANAGE", requiredModule: "FISCAL" },
            { to: "/admin/reviews", icon: "bi bi-star", text: "Avaliações", permission: "PRODUTOS_VIEW" },
        ]
    },
    {
        title: "Financeiro",
        icon: "bi bi-wallet2",
        id: "financeiro",
        items: [
            { to: "/reports", icon: "bi bi-graph-up", text: "Relatórios de Vendas", permission: "FINANCEIRO_VIEW" },
            { to: "/admin/relatorios/flash-caixa", icon: "bi bi-lightning-charge", text: "Flash de Caixa", permission: "FINANCEIRO_VIEW" },
            { to: "/admin/caixas", icon: "bi bi-cash-stack", text: "Caixas do PDV", permission: "PDV_ACCESS", requiredModule: "PDV" },
            { to: "/admin/gestao-financeira", icon: "bi bi-cash-coin", text: "Contas a Pagar e Receber", permission: "CONTAS_MANAGE", requiredModule: "FINANCEIRO" },
            { to: "/admin/crediario", icon: "bi bi-person-vcard", text: "Crediário", permission: "CONTAS_MANAGE", requiredModule: "CREDIARIO" },
            { to: "/admin/financeiro", icon: "bi bi-file-earmark-ruled", text: "Auditoria Financeira", permission: "FINANCEIRO_VIEW" },
        ]
    },
    {
        title: "Atendimento",
        icon: "bi bi-chat-dots",
        id: "atendimento",
        items: [
            { to: "/admin/chat", icon: "bi bi-whatsapp", text: "WhatsApp", permission: "WHATSAPP_VIEW", requiredModule: "WHATSAPP" },
            { to: "/admin/respostas-rapidas", icon: "bi bi-lightning-charge", text: "Respostas Rápidas", permission: "WHATSAPP_VIEW", requiredModule: "WHATSAPP" },
            { to: "/admin/kanban", icon: "bi bi-kanban", text: "Kanban / CRM", permission: "PEDIDOS_VIEW", requiredModule: "CRM" },
            { to: "/admin/marketing", icon: "bi bi-megaphone", text: "Campanhas", permission: "MARKETING_VIEW", requiredModule: "MARKETING" },
        ]
    },
    {
        title: "Fiscal",
        icon: "bi bi-file-earmark-text",
        id: "Fiscal",
        requiredModule: "FISCAL",
        items: [
            { to: "/admin/notas-fiscais", icon: "bi bi-receipt-cutoff", text: "Notas Emitidas", permission: "FINANCEIRO_VIEW" },
            { to: "/admin/contador", icon: "bi bi-file-earmark-zip", text: "Exportar para o Contador", permission: "FINANCEIRO_VIEW" },
            { to: "/admin/nfe/emitir", icon: "bi bi-file-earmark-plus", text: "Emitir NF-e", permission: "FINANCEIRO_VIEW" },
            { to: "/admin/notas-servico", icon: "bi bi-receipt", text: "Notas de Serviço (NFS-e)", permission: "FINANCEIRO_VIEW", requiredModule: "NFSE" },
            { to: "/admin/cenarios-fiscais", icon: "bi bi-diagram-3", text: "Tipos de Venda", permission: "CONFIG_INTEGRATIONS" },
            { to: "/admin/regras-tributarias", icon: "bi bi-calculator", text: "Impostos dos Produtos", permission: "CONFIG_INTEGRATIONS" },
            { to: "/admin/tabelas-fiscais", icon: "bi bi-search", text: "Consulta de Códigos", permission: "CONFIG_INTEGRATIONS" },
            { to: "/admin/finalizadoras", icon: "bi bi-credit-card-2-front", text: "Finalizadoras", permission: "CONFIG_INTEGRATIONS" },
            { to: "/admin/series", icon: "bi bi-123", text: "Séries", permission: "CONFIG_INTEGRATIONS" },
            { to: "/admin/fiscal-avancado", icon: "bi bi-sliders", text: "Inutilização e webhooks", permission: "CONFIG_INTEGRATIONS" },
            { to: "/admin/config-fiscal", icon: "bi bi-building-gear", text: "Configuração Fiscal", permission: "CONFIG_INTEGRATIONS" },
        ]
    },
    {
        title: "Loja Virtual",
        icon: "bi bi-globe2",
        id: "loja_virtual",
        items: [
            { to: "/admin/customizer", icon: "bi bi-palette", text: "Aparência e Cores", permission: "CONFIG_APARENCIA" },
            { to: "/admin/domain", icon: "bi bi-globe", text: "Domínio Próprio", permission: "CONFIG_DOMINIO", requiredModule: "DOMINIO" },
            { to: "/admin/shipping", icon: "bi bi-truck-flatbed", text: "Frete e Entrega", permission: "CONFIG_ENVIO" },
            { to: "/admin/pix-discount", icon: "bi bi-percent", text: "Desconto no Pix", permission: "CONFIG_PIX" },
        ]
    },
    {
        title: "Integrações",
        icon: "bi bi-plug",
        id: "api_config",
        items: [
            { to: "/settings/gateways", icon: "bi bi-credit-card", text: "Meios de Pagamento", permission: "CONFIG_GATEWAYS" },
            { to: "/admin/api-keys", icon: "bi bi-code-slash", text: "Integrações", permission: "CONFIG_INTEGRATIONS" },
            { to: "/admin/public-api", icon: "bi bi-key", text: "Chaves de API", permission: "CONFIG_INTEGRATIONS", requiredModule: "API" },
            { to: "/admin/api-docs", icon: "bi bi-journal-code", text: "Documentação da API", permission: "CONFIG_INTEGRATIONS", requiredModule: "API" },
        ]
    },
    {
        title: "Ajuda",
        icon: "bi bi-mortarboard",
        id: "ajuda",
        items: [
            { to: "/admin/aprender", icon: "bi bi-mortarboard", text: "Aprenda a Azun" },
        ]
    },
    {
        title: "Configurações",
        icon: "bi bi-gear",
        id: "store_config",
        items: [
            { to: "/admin/perfil-loja", icon: "bi bi-shop", text: "Dados da Loja", permission: "CONFIG_UNIDADES" },
            { to: "/admin/stores", icon: "bi bi-shop-window", text: "Unidades Físicas", permission: "CONFIG_UNIDADES" },
            { to: "/admin/mesas", icon: "bi bi-layout-wtf", text: "Mesas", permission: "CONFIG_UNIDADES", requiredModule: "MESAS" },
            { to: "/admin/impressoras", icon: "bi bi-printer", text: "Impressoras", permission: "CONFIG_UNIDADES" },
            { to: "/admin/users", icon: "bi bi-people", text: "Usuários", permission: "EQUIPE_VIEW" },
            { to: "/admin/permissoes", icon: "bi bi-shield-lock", text: "Cargos e Permissões", permission: "EQUIPE_VIEW" },
            { to: "/admin/email-smtp", icon: "bi bi-envelope", text: "E-mail de Envio", permission: "CONFIG_EMAIL" },
            { to: "/admin/minha-fatura", icon: "bi bi-credit-card-2-front", text: "Minha Assinatura", permission: "FINANCEIRO_VIEW" },
        ]
    },
    {
        title: "Gestão SaaS (Master)",
        icon: "bi bi-hdd-network",
        id: "saas_master",
        items: [
            { to: "/admin/saas/tenants", icon: "bi bi-buildings", text: "Empresas Cadastradas" },
            { to: "/admin/saas/modulos", icon: "bi bi-puzzle", text: "Controle de Módulos" },
            { to: "/admin/saas/anuncios", icon: "bi bi-megaphone", text: "Anúncios no Início" },
            { to: "/admin/saas/atendimento", icon: "bi bi-chat-square-text", text: "Atendimento (chat)" },
            { to: "/admin/saas/funil", icon: "bi bi-kanban", text: "Funil de vendas" },
            { to: "/admin/saas/contatos", icon: "bi bi-people", text: "Contatos" },
            { to: "/admin/saas/posts", icon: "bi bi-images", text: "Posts" },
            { to: "/admin/saas/marketing", icon: "bi bi-megaphone", text: "Marketing" },
            { to: "/admin/saas/planos", icon: "bi bi-tags", text: "Gerenciar Planos" },
            { to: "/admin/saas/revendedores", icon: "bi bi-people", text: "Revendedores" },
            { to: "/admin/saas/faturamento", icon: "bi bi-pie-chart", text: "Faturamento Global" },
            { to: "/admin/saas/whatsapp", icon: "bi bi-whatsapp", text: "WhatsApp Central" },
        ]
    }
];

// Instância do áudio global
const notificationAudio = new Audio('/notificacao.mp3');

const Sidebar = ({ onLogout }) => {
    const [isCollapsed, setIsCollapsed] = useState(localStorage.getItem('sidebarCollapsed') === 'true');
    const [openMenus, setOpenMenus] = useState({});
    // O painel usa sempre o visual claro do site (styles/admin-site.css)
    const isDarkMode = false;

    const [totalUnreadWhatsapp, setTotalUnreadWhatsapp] = useState(0);
    const [totalNewOrders, setTotalNewOrders] = useState(0);
    const [hasNotificationPermission, setHasNotificationPermission] = useState(Notification.permission === 'granted');

    const prevWhatsappRef = useRef(0);
    const prevOrdersRef = useRef(0);

    const location = useLocation();
    const { can } = usePermission();

    const currentTenantId = localStorage.getItem('tenantId') || '1';
    const isMasterTenant = currentTenantId === '1';

    const adminInfo = JSON.parse(localStorage.getItem('adminInfo') || '{}');
    const roleUsuario = adminInfo.role || 'USER';
    const meuId = (adminInfo.id_usuario === 'DONO' || roleUsuario === 'ADMIN') ? 0 : Number(adminInfo.id_usuario || -1);

    // 🟢 Módulos que a loja pode usar agora: plano da loja + manutenção global (vem do servidor)
    const [activeModules, setActiveModules] = useState(lerModulosAtivos);
    const [revenda, setRevenda] = useState(lerRevendaDaLoja);
    const [suporte] = useState(lerSuporteRevenda);
    useEffect(() => {
        const atualizar = () => { setActiveModules(lerModulosAtivos()); setRevenda(lerRevendaDaLoja()); };
        window.addEventListener(EVENTO_MODULOS, atualizar);
        carregarModulosDaLoja().catch(() => { /* sem rede: mantém o que já estava salvo */ });
        return () => window.removeEventListener(EVENTO_MODULOS, atualizar);
    }, []);

    useEffect(() => {
        const unlockAudio = () => {
            notificationAudio.play().then(() => {
                notificationAudio.pause();
                notificationAudio.currentTime = 0;
            }).catch(() => { });
            document.removeEventListener('click', unlockAudio);
            document.removeEventListener('keydown', unlockAudio);
        };
        document.addEventListener('click', unlockAudio);
        document.addEventListener('keydown', unlockAudio);
        return () => {
            document.removeEventListener('click', unlockAudio);
            document.removeEventListener('keydown', unlockAudio);
        };
    }, []);

    const dispararNotificacao = (titulo, mensagem) => {
        try {
            notificationAudio.currentTime = 0;
            notificationAudio.play().catch(() => console.log('Áudio bloqueado pelo navegador.'));
        } catch (error) { }

        if (Notification.permission === 'granted') {
            new Notification(titulo, { body: mensagem, icon: '/logologin.svg' });
        }
    };

    useEffect(() => {
        const fetchCounters = async () => {
            try {
                if (can('CONFIG_INTEGRATIONS')) {
                    const { data } = await api.get('/whatsapp/chats');
                    let countZap = 0;
                    data.forEach(chat => {
                        if (chat.naoLidas > 0) {
                            const chatStatus = chat.status || 'atendimento';
                            const temDono = chat.responsavelId !== null && chat.responsavelId !== undefined;
                            const isPendente = chatStatus === 'pendentes' || (!temDono && chatStatus !== 'arquivados');
                            const isMeuAtendimento = chatStatus === 'atendimento' && temDono && Number(chat.responsavelId) === meuId;

                            if (isPendente || isMeuAtendimento) {
                                countZap++;
                            }
                        }
                    });

                    if (countZap > prevWhatsappRef.current && location.pathname !== '/admin/chat') {
                        dispararNotificacao("Nova Mensagem!", "Um cliente mandou mensagem no WhatsApp.");
                    }
                    prevWhatsappRef.current = countZap;
                    setTotalUnreadWhatsapp(countZap);
                }

                if (can('PEDIDOS_VIEW')) {
                    const { data: pedidosData } = await api.get('/pedidos/novos/count');
                    const novasOrders = pedidosData.count || 0;

                    if (location.pathname === '/orders') {
                        setTotalNewOrders(0);
                        prevOrdersRef.current = novasOrders;
                    } else {
                        if (novasOrders > prevOrdersRef.current) {
                            dispararNotificacao("Novo Pedido!", "Você recebeu um novo pedido na loja.");
                        }
                        prevOrdersRef.current = novasOrders;
                        setTotalNewOrders(novasOrders);
                    }
                }

            } catch (error) { }
        };

        fetchCounters();
        const interval = setInterval(fetchCounters, 15000);
        return () => clearInterval(interval);
    }, [can, meuId, location.pathname]);

    // 🟢 Filtragem inteligente dos menus
    const filteredMenuGroups = MENU_GROUPS_CONFIG
        .map(group => {
            // Esconde o menu SaaS se não for o dono principal
            if (group.id === 'saas_master' && !isMasterTenant) return null;

            // Esconde o grupo inteiro se o módulo estiver bloqueado
            if (group.requiredModule && !activeModules.includes(group.requiredModule)) {
                return null;
            }

            const visibleItems = group.items.filter(item => {
                // Esconde um botão específico se aquele recurso estiver bloqueado
                if (item.requiredModule && !activeModules.includes(item.requiredModule)) {
                    return false;
                }

                // Checa as permissões normais do usuário
                if (!item.permission) return true;
                return can(item.permission);
            });

            if (visibleItems.length > 0) return { ...group, items: visibleItems };
            return null;
        })
        .filter(Boolean);

    useEffect(() => {
        localStorage.setItem('sidebarCollapsed', isCollapsed);
    }, [isCollapsed]);

    useEffect(() => {
        if (isDarkMode) {
            document.body.classList.add('dark-mode');
            localStorage.setItem('themeMode', 'dark');
        } else {
            document.body.classList.remove('dark-mode');
            localStorage.setItem('themeMode', 'light');
        }
    }, [isDarkMode]);

    useEffect(() => {
        const newOpenMenus = {}; // só o grupo da página atual fica aberto
        filteredMenuGroups.forEach(group => {
            if (!group.items) return;
            const isActiveGroup = group.items.some(item => {
                if (item.to === '/') return location.pathname === '/';
                return location.pathname.startsWith(item.to);
            });
            if (isActiveGroup && !isCollapsed) newOpenMenus[group.id] = true;
        });
        setOpenMenus(newOpenMenus);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.pathname, isCollapsed]);

    const toggleMenu = (id) => {
        if (isCollapsed) return;
        // Acordeão: abrir um grupo fecha os outros (menu menos bagunçado)
        setOpenMenus(prev => ({ [id]: !prev[id] }));
    };

    const requestNotificationPermissionManually = () => {
        if ('Notification' in window) {
            Notification.requestPermission().then(permission => {
                if (permission === 'granted') {
                    setHasNotificationPermission(true);
                    dispararNotificacao("Pronto!", "Notificações ativadas com sucesso.");
                } else {
                    alert("Você bloqueou as notificações. Libere clicando no ícone de cadeado perto do endereço do site.");
                }
            });
        }
    };

    return (
        <>
            {/* 🤝 Revendedor com fatura atrasada: a loja fica bloqueada (a Azun nunca) */}
            {(revenda?.bloqueado || revenda?.suspensa) && !isMasterTenant && !suporte && <RevendaBloqueada revenda={revenda} onLogout={onLogout} />}
            {suporte && (
                <div className="az-modo-suporte" role="status">
                    <i className="bi bi-headset" aria-hidden="true"></i>
                    <span><strong>Modo suporte</strong> · {suporte.quem}{suporte.loja ? ` na loja ${suporte.loja}` : ''}. Tudo o que for feito aqui fica registrado para a loja.</span>
                    <button type="button" className="btn btn-sm btn-light" onClick={async () => {
                        try { await api.post('/minha-revenda/suporte/sair'); } catch { /* o acesso já pode ter terminado */ }
                        onLogout();
                    }}>Sair do suporte</button>
                </div>
            )}
            <DesktopMenu
                filteredMenuGroups={filteredMenuGroups}
                isCollapsed={isCollapsed}
                setIsCollapsed={setIsCollapsed}
                openMenus={openMenus}
                toggleMenu={toggleMenu}
                isDarkMode={isDarkMode}
                toggleTheme={null}
                onLogout={onLogout}
                totalUnreadWhatsapp={totalUnreadWhatsapp}
                totalNewOrders={totalNewOrders}
                hasNotificationPermission={hasNotificationPermission}
                requestNotificationPermissionManually={requestNotificationPermissionManually}
            />

            <MobileMenu
                filteredMenuGroups={filteredMenuGroups}
                totalNewOrders={totalNewOrders}
                totalUnreadWhatsapp={totalUnreadWhatsapp}
                isDarkMode={isDarkMode}
                toggleTheme={null}
                onLogout={onLogout}
                hasNotificationPermission={hasNotificationPermission}
                requestNotificationPermissionManually={requestNotificationPermissionManually}
            />
        </>
    );
};

export default Sidebar;