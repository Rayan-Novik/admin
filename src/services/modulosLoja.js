import api from './api';

// Módulos que um plano pode incluir, em grupos (mesma lista do servidor: planoModulosService.js)
// Vendas, produtos, pedidos e loja virtual estão em todos os planos.
export const GRUPOS_MODULOS = [
    {
        categoria: 'Vendas no balcão', icone: 'bi-shop-window',
        itens: [
            { id: 'PDV', label: 'Frente de caixa (PDV)', icon: 'bi-pc-display', ajuda: 'Caixa no balcão, no computador e no navegador' },
            { id: 'MESAS', label: 'Mesas e comandas', icon: 'bi-layout-wtf', ajuda: 'Mapa de mesas e app de comandas do garçom' },
            { id: 'AUTOATENDIMENTO', label: 'Cardápio no QR Code', icon: 'bi-qr-code-scan', ajuda: 'O cliente pede e paga pelo celular, na mesa' },
        ]
    },
    {
        categoria: 'Delivery e canais', icone: 'bi-bicycle',
        itens: [
            { id: 'ENTREGADOR', label: 'Entregas e entregador', icon: 'bi-geo-alt', ajuda: 'Mapa de entregas e app do entregador no celular' },
            { id: 'IFOOD', label: 'iFood', icon: 'bi-shop', ajuda: 'Pedidos e cardápio sincronizados com o iFood' },
            { id: 'MERCADO_LIVRE', label: 'Mercado Livre', icon: 'bi-bag', ajuda: 'Produtos e vendas ligados ao Mercado Livre' },
            { id: 'AGENDA', label: 'Agendamentos', icon: 'bi-calendar-check', ajuda: 'Clientes marcam horário pelo site' },
        ]
    },
    {
        categoria: 'Fiscal e financeiro', icone: 'bi-cash-coin',
        itens: [
            { id: 'FISCAL', label: 'Fiscal', icon: 'bi-receipt-cutoff', ajuda: 'NF-e, NFC-e, impostos e exportação para o contador' },
            { id: 'NFSE', label: 'Nota de serviço (NFS-e)', icon: 'bi-receipt', ajuda: 'Notas de serviço no padrão nacional da Receita (precisa do Fiscal)' },
            { id: 'FINANCEIRO', label: 'Contas a pagar e receber', icon: 'bi-wallet2', ajuda: 'Contas, categorias e DRE da loja' },
            { id: 'CREDIARIO', label: 'Crediário', icon: 'bi-person-vcard', ajuda: 'Venda fiado com limite por cliente' },
        ]
    },
    {
        categoria: 'Estoque e compras', icone: 'bi-box-seam',
        itens: [
            { id: 'FORNECEDORES', label: 'Fornecedores e compras', icon: 'bi-truck', ajuda: 'Cadastro de fornecedores e notas de compra' },
        ]
    },
    {
        categoria: 'Atendimento e marketing', icone: 'bi-chat-dots',
        itens: [
            { id: 'WHATSAPP', label: 'WhatsApp', icon: 'bi-whatsapp', ajuda: 'Atendimento e respostas rápidas pelo WhatsApp' },
            { id: 'CRM', label: 'Kanban / CRM', icon: 'bi-kanban', ajuda: 'Funil de clientes e tarefas em quadros' },
            { id: 'MARKETING', label: 'Campanhas', icon: 'bi-megaphone', ajuda: 'Campanhas, catálogo do Facebook e anúncios' },
            { id: 'IA', label: 'Inteligência artificial', icon: 'bi-stars', ajuda: 'Gera fotos de produto com IA' },
        ]
    },
    {
        categoria: 'Site e integrações', icone: 'bi-plug',
        itens: [
            { id: 'DOMINIO', label: 'Domínio próprio', icon: 'bi-globe', ajuda: 'Loja virtual com o endereço da própria loja' },
            { id: 'API', label: 'API e webhooks', icon: 'bi-code-slash', ajuda: 'Chaves de API, webhooks e API pública' },
        ]
    },
];

export const MODULOS_PLANO = GRUPOS_MODULOS.flatMap(g => g.itens.map(i => ({ ...i, nome: i.label, icone: i.icon })));

// Modelos prontos para começar um plano
export const MODELOS_PLANO = [
    { id: 'essencial', nome: 'Essencial', icone: 'bi-bag-check', ajuda: 'Loja virtual com atendimento pelo WhatsApp', ids: ['WHATSAPP', 'ENTREGADOR'] },
    { id: 'restaurante', nome: 'Restaurante', icone: 'bi-cup-hot', ajuda: 'Balcão, mesas, delivery e iFood', ids: ['PDV', 'MESAS', 'AUTOATENDIMENTO', 'ENTREGADOR', 'IFOOD', 'FISCAL', 'WHATSAPP'] },
    { id: 'varejo', nome: 'Varejo', icone: 'bi-shop', ajuda: 'Loja física com caixa, fiscal e crediário', ids: ['PDV', 'FISCAL', 'FINANCEIRO', 'CREDIARIO', 'FORNECEDORES', 'MERCADO_LIVRE', 'WHATSAPP'] },
    { id: 'servicos', nome: 'Serviços', icone: 'bi-calendar-heart', ajuda: 'Clínicas e salões: agenda e relacionamento', ids: ['AGENDA', 'WHATSAPP', 'CRM', 'MARKETING', 'FINANCEIRO', 'FISCAL', 'NFSE'] },
    { id: 'completo', nome: 'Completo', icone: 'bi-stars', ajuda: 'Todos os módulos', ids: GRUPOS_MODULOS.flatMap(g => g.itens.map(i => i.id)) },
];

export const TODOS_MODULOS = MODULOS_PLANO.map(m => m.id);

export const nomeDoModulo = (id) => MODULOS_PLANO.find(m => m.id === id)?.nome || id;

export const WHATSAPP_AZUN = '5592988389730';

const lerLista = (chave, padrao) => {
    try {
        const valor = JSON.parse(localStorage.getItem(chave));
        return Array.isArray(valor) ? valor : padrao;
    } catch {
        return padrao;
    }
};

// Sem informação ainda: libera tudo (o servidor recusa o que não pode)
export const lerModulosAtivos = () => lerLista('activeModules', TODOS_MODULOS);
export const lerModulosForaDoPlano = () => lerLista('modulosForaDoPlano', []);

// Loja vendida por revendedor: { nome, telefone, bloqueado } (ou null)
export const lerRevendaDaLoja = () => {
    try { const r = JSON.parse(localStorage.getItem('revendaLoja')); return r && r.nome ? r : null; } catch { return null; }
};

export const EVENTO_MODULOS = 'azun:modulos';

// Busca no servidor o que a loja pode usar (plano + manutenção) e guarda no navegador
export const carregarModulosDaLoja = async () => {
    const { data } = await api.get(`/admin/modulos/ativos?_t=${Date.now()}`);
    localStorage.setItem('activeModules', JSON.stringify(data.ativos || []));
    localStorage.setItem('modulosForaDoPlano', JSON.stringify(data.foraDoPlano || []));
    if (data.revenda) localStorage.setItem('revendaLoja', JSON.stringify(data.revenda));
    else localStorage.removeItem('revendaLoja');
    window.dispatchEvent(new CustomEvent(EVENTO_MODULOS, { detail: data }));
    return data;
};
