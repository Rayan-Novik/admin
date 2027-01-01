// Módulos do App Gestor (celular). Cada um é uma permissão GESTOR_* do cargo.
// "precisa": o que o servidor exige para o módulo funcionar; é ligado junto com o módulo.
// "tela": como aparece no app (aba de baixo, atalho do Início ou item de "Mais").

export const GESTOR_ACESSO = 'GESTOR_APP_ACCESS';

export const GESTOR_GRUPOS = [
    {
        titulo: 'Vender',
        modulos: [
            { id: 'GESTOR_MEUS_PEDIDOS', label: 'Pedidos do vendedor', icon: 'bi-cart-plus', ajuda: 'Criar pedido e editar os abertos', tela: 'Mais › Meus pedidos', precisa: ['PEDIDOS_CRIAR', 'PEDIDOS_EDITAR'],
                extras: [
                    { id: 'PEDIDOS_TODOS', label: 'Ver e editar os pedidos de todos os vendedores' },
                    { id: 'PEDIDOS_RECEBER', label: 'Marcar pedido como pago' },
                    { id: 'CLIENTES_MANAGE', label: 'Buscar e cadastrar clientes' },
                ] },
            { id: 'GESTOR_VENDER', label: 'Vender no balcão e usar o caixa', icon: 'bi-cash-stack', ajuda: 'Abrir e fechar caixa e venda direta', tela: 'Mais › Caixa', precisa: ['PDV_ACCESS'],
                extras: [{ id: 'PDV_SANGRIA_SUPRIMENTO', label: 'Fazer sangria e suprimento' }] },
            { id: 'GESTOR_MESAS', label: 'Mesas e comandas', icon: 'bi-grid-3x3-gap', tela: 'aba Mesas', precisa: ['PDV_ACCESS', 'PDV_MESAS'] },
            { id: 'GESTOR_VENDAS', label: 'Vendas do caixa', icon: 'bi-receipt-cutoff', ajuda: 'Histórico e reimpressão', tela: 'Mais › Vendas do caixa', precisa: ['PDV_ACCESS', 'PDV_VENDAS'],
                extras: [{ id: 'PDV_CANCELAR_CUPOM', label: 'Cancelar venda' }] },
            { id: 'GESTOR_NOTAS', label: 'Emitir nota fiscal e nota de serviço', icon: 'bi-file-earmark-text', ajuda: 'NF-e e NFS-e da venda, e NFS-e avulsa', tela: 'Mais › Nota de serviço', precisa: ['PDV_ACCESS', 'FISCAL_EMITIR'],
                extras: [{ id: 'FISCAL_CANCELAR', label: 'Cancelar nota' }] },
        ],
    },
    {
        titulo: 'Acompanhar a loja',
        modulos: [
            { id: 'GESTOR_RESUMO', label: 'Resumo de vendas da loja', icon: 'bi-graph-up', ajuda: 'Vendido hoje e últimas vendas, no Início', tela: 'Início', precisa: ['DASHBOARD_VIEW'] },
            { id: 'GESTOR_PEDIDOS_ONLINE', label: 'Pedidos online', icon: 'bi-bell', ajuda: 'Pedidos do site e delivery: aceitar e despachar', tela: 'aba Pedidos', precisa: ['PEDIDOS_VIEW', 'PEDIDOS_MANAGE'] },
            { id: 'GESTOR_ENTREGAS', label: 'Mapa das entregas', icon: 'bi-geo-alt', tela: 'Mais › Mapa', precisa: ['ENTREGAS_MAPA_VIEW'] },
            { id: 'GESTOR_EQUIPE', label: 'Equipe', icon: 'bi-people', tela: 'aba Equipe', precisa: ['EQUIPE_VIEW'] },
        ],
    },
    {
        titulo: 'Estoque',
        modulos: [
            { id: 'GESTOR_PRODUTOS', label: 'Produtos', icon: 'bi-box-seam', ajuda: 'Preço, custo, estoque e ativo', tela: 'Mais › Produtos', precisa: ['PRODUTOS_VIEW', 'PRODUTOS_MANAGE'] },
            { id: 'GESTOR_ESTOQUE', label: 'Entrada de nota do fornecedor', icon: 'bi-box-arrow-in-down', tela: 'Mais › Entrada de nota', precisa: ['ESTOQUE_MANAGE'] },
        ],
    },
];

export const GESTOR_MODULOS = GESTOR_GRUPOS.flatMap(g => g.modulos);
export const GESTOR_IDS = [GESTOR_ACESSO, ...GESTOR_MODULOS.map(m => m.id)];
const DEPENDE_DE = Object.fromEntries(GESTOR_MODULOS.map(m => [m.id, m.precisa]));

// Ligar um módulo do app liga também o que ele precisa no servidor (e a entrada no app)
export const comDependencias = (antes, depois) => {
    const novos = depois.filter(id => !antes.includes(id));
    const extra = novos.flatMap(id => (DEPENDE_DE[id] ? [...DEPENDE_DE[id], GESTOR_ACESSO] : []));
    return extra.length ? [...new Set([...depois, ...extra])] : depois;
};

// Modelos rápidos da aba do App Gestor
export const GESTOR_MODELOS = [
    { id: 'vendedor', nome: 'Vendedor', icone: 'bi-cart-plus', ajuda: 'Só os pedidos dele', ids: [GESTOR_ACESSO, 'GESTOR_MEUS_PEDIDOS', 'PEDIDOS_CRIAR', 'PEDIDOS_EDITAR', 'CLIENTES_MANAGE', 'PRODUTOS_VIEW'] },
    { id: 'caixa', nome: 'Caixa', icone: 'bi-cash-stack', ajuda: 'Vender, mesas e vendas do caixa', ids: [GESTOR_ACESSO, 'GESTOR_VENDER', 'GESTOR_MESAS', 'GESTOR_VENDAS', 'PDV_ACCESS', 'PDV_MESAS', 'PDV_VENDAS'] },
    { id: 'gestor', nome: 'Gestor', icone: 'bi-phone', ajuda: 'O app completo', ids: [GESTOR_ACESSO, ...GESTOR_MODULOS.flatMap(m => [m.id, ...m.precisa, ...(m.extras || []).map(e => e.id)])] },
];
