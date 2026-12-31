import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, useLocation } from 'react-router-dom';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import io from 'socket.io-client';
import api from './services/api';
import { executePrintJobs, pairLocalPrintServiceWithCloud } from './services/printerService';

// 🚀 AQUI ESTÁ A MÁGICA: Importando as rotas do novo arquivo
import AppRoutes from './routes'; 

import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
// 🎨 Tema global estilo Mercado Pago (precisa vir DEPOIS do Bootstrap)
import './styles/theme-mp.css';
import './styles/admin-site.css';
import { loadAdminTheme } from './theme/adminTheme';

// Remove sufixo /api para o Socket.IO conectar no namespace raiz "/" (evita Invalid namespace)
const SOCKET_URL = (process.env.REACT_APP_API_URL || 'http://localhost:5000').replace(/\/api\/?$/i, '');

const MobileFixStyles = () => (
    <style type="text/css">{`
        @media (max-width: 991px) {
            .main-content-mobile-fix {
                padding-bottom: 90px !important;
            }
        }
    `}</style>
);

const StoreUrlManager = () => {
    const location = useLocation();

    useEffect(() => {
        const searchParams = new URLSearchParams(location.search);
        const storeFromUrl = searchParams.get('store');

        if (storeFromUrl) {
            localStorage.setItem('tenantSlug', storeFromUrl);
        }
    }, [location]);

    return null;
};

function App() {
    const [adminInfo, setAdminInfo] = useState(null);
    const [loading, setLoading] = useState(true);

    const [notifications, setNotifications] = useState(() => {
        const savedNotifs = localStorage.getItem('notifications');
        return savedNotifs ? JSON.parse(savedNotifs) : [];
    });

    // 🎨 Aplica as cores da loja (Customizer) no painel
    useEffect(() => {
        loadAdminTheme();
    }, [adminInfo]);

    useEffect(() => {
        const storedAdminInfo = localStorage.getItem('adminInfo');
        if (storedAdminInfo) {
            setAdminInfo(JSON.parse(storedAdminInfo));
        }
        setLoading(false);
    }, []);

    useEffect(() => {
        localStorage.setItem('notifications', JSON.stringify(notifications));
    }, [notifications]);

    useEffect(() => {
        if (!adminInfo) return;

        // Pareamento automático e silencioso do serviço Windows AzunImpressora (funciona com o navegador fechado!)
        pairLocalPrintServiceWithCloud(api).catch(() => {});

        const socket = io(SOCKET_URL);
        socket.on('connect', () => console.log('🟢 Socket conectado:', socket.id));

        socket.on('novo_pedido', (pedido) => {
            const myTenantId = adminInfo?.id_tenant || localStorage.getItem('tenantId');
            if (pedido?.id_tenant && myTenantId && Number(pedido.id_tenant) !== Number(myTenantId)) {
                return;
            }
            setNotifications(prev => [pedido, ...prev]);
            const audio = new Audio('/sounds/notification.mp3');
            audio.play().catch(e => console.log("Som bloqueado"));

            toast.success(
                <div>
                    <strong>💰 Novo Pedido #{pedido.id}!</strong><br />
                    Cliente: {pedido.cliente}<br />
                    Total: R$ {parseFloat(pedido.total).toFixed(2)}
                </div>,
                { position: "top-right", autoClose: 8000 }
            );
        });

        // 🖨️ CENTRAL DE IMPRESSÃO EM TEMPO REAL (Cozinha, Bar, Caixa, Delivery via AzunImpressora)
        socket.on('NOVA_IMPRESSAO', async (payload) => {
            if (!payload || !Array.isArray(payload.jobs) || payload.jobs.length === 0) return;

            const myTenantId = adminInfo?.id_tenant || localStorage.getItem('tenantId');
            if (payload.id_tenant && myTenantId && Number(payload.id_tenant) !== Number(myTenantId)) {
                return;
            }

            try {
                const dedupeKey = payload.jobId || payload.jobs[0]?.jobId || `sock-${Date.now()}`;
                const result = await executePrintJobs(payload.jobs, {
                    dedupeKey,
                    allowBrowserFallback: false,
                    cloudAgentOnline: Boolean(payload.cloudAgentOnline),
                    tenantId: myTenantId
                });

                if (result.skipped) return;

                if (result.printed.length > 0) {
                    const nomes = result.printed.map(p => p.printerName).join(', ');
                    toast.info(`🖨️ Impresso em: ${nomes}`, { position: "bottom-right", autoClose: 3500 });
                }
                if (result.errors.length > 0) {
                    const msg = result.errors.map(e => `${e.printerName}: ${e.message}`).join(' | ');
                    toast.warning(`Falha na impressão: ${msg}`, { position: "top-right", autoClose: 7000 });
                }
            } catch (err) {
                console.error('Erro ao processar NOVA_IMPRESSAO:', err);
            }
        });

        return () => socket.disconnect();
    }, [adminInfo]);

    const handleLogin = (info) => {
        localStorage.setItem('adminInfo', JSON.stringify(info));
        setAdminInfo(info);
    };

    const handleLogout = () => {
        localStorage.removeItem('adminInfo');
        localStorage.removeItem('tenantId');
        localStorage.removeItem('tenantSlug');
        localStorage.removeItem('suporteRevenda');
        
        setAdminInfo(null);
        window.location.href = '/login';
    };

    if (loading) return <div className="d-flex justify-content-center align-items-center vh-100">Carregando...</div>;

    return (
        <Router>
            <StoreUrlManager />
            <MobileFixStyles />
            <ToastContainer />
            
            {/* 🟢 Rotas totalmente liberadas, sem o PermissionProvider */}
            <AppRoutes 
                adminInfo={adminInfo}
                handleLogin={handleLogin}
                handleLogout={handleLogout}
                notifications={notifications}
                onClearNotifications={() => setNotifications([])}
            />
            
        </Router>
    );
}

export default App;