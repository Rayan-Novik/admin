// Acesso de suporte do revendedor: o portal abre /suporte-revenda#t=...&tenant=...
// Antes do React montar, guarda a sessão de suporte e vai para o início do painel.
export const CHAVE_SUPORTE = 'suporteRevenda';

export const receberAcessoDeSuporte = () => {
    if (window.location.pathname !== '/suporte-revenda') return;
    const p = new URLSearchParams(window.location.hash.slice(1));
    const t = p.get('t');
    const tenant = p.get('tenant');
    if (t && /^\d+$/.test(tenant || '')) {
        const quem = (p.get('quem') || 'Revendedor').slice(0, 120);
        localStorage.setItem('adminInfo', JSON.stringify({
            id_usuario: 'DONO', nome_completo: `Suporte: ${quem}`, token: t, isAdmin: true, role: 'ADMIN',
            id_tenant: Number(tenant), tenantSlug: p.get('slug') || 'default', suporte_revenda: true,
        }));
        localStorage.setItem('tenantId', tenant);
        localStorage.setItem('tenantSlug', p.get('slug') || 'default');
        localStorage.setItem(CHAVE_SUPORTE, JSON.stringify({ quem, loja: (p.get('loja') || '').slice(0, 120), desde: new Date().toISOString() }));
        localStorage.removeItem('activeModules');
        localStorage.removeItem('modulosForaDoPlano');
    }
    window.history.replaceState(null, '', '/');
};

export const lerSuporteRevenda = () => {
    try {
        const info = JSON.parse(localStorage.getItem('adminInfo') || '{}');
        if (!info.suporte_revenda) return null;
        return JSON.parse(localStorage.getItem(CHAVE_SUPORTE) || '{}');
    } catch { return null; }
};
