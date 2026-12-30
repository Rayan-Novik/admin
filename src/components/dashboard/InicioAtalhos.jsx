import React from 'react';
import { usePermission } from '../../hooks/usePermission';

/*
 * Atalhos do Início: as tarefas mais comuns da loja num toque.
 * Mostra só o que o usuário tem permissão de abrir.
 */
const ATALHOS = [
    { to: '/admin/pdv', icone: 'bi-pc-display', nome: 'Frente de caixa', permissao: 'PDV_ACCESS', destaque: true },
    { to: '/orders/novo', icone: 'bi-plus-circle', nome: 'Novo pedido', permissao: 'PEDIDOS_MANAGE' },
    { to: '/orders', icone: 'bi-bag-check', nome: 'Pedidos', permissao: 'PEDIDOS_VIEW' },
    { to: '/products', icone: 'bi-box-seam', nome: 'Produtos', permissao: 'PRODUTOS_VIEW' },
    { to: '/admin/notas-entrada', icone: 'bi-box-arrow-in-down', nome: 'Entrada de nota', permissao: 'ESTOQUE_MANAGE', modulo: 'FISCAL' },
    { to: '/admin/cadastro-clientes', icone: 'bi-person-vcard', nome: 'Clientes', permissao: 'CLIENTES_MANAGE' },
    { to: '/admin/gestao-financeira', icone: 'bi-cash-coin', nome: 'Contas', permissao: 'CONTAS_MANAGE' },
    { to: '/admin/aprender', icone: 'bi-mortarboard', nome: 'Aprenda a usar' },
];

const InicioAtalhos = ({ navigate }) => {
    const { can, isModuleActive } = usePermission();
    const visiveis = ATALHOS.filter(a => (!a.permissao || can(a.permissao)) && isModuleActive(a.modulo)).slice(0, 8);
    if (!visiveis.length) return null;

    return (
        <nav className="az-atalhos-bloco" aria-label="Atalhos">
            <div className="az-inicio-secao">
                <div>
                    <h5 className="az-inicio-secao__titulo">Atalhos</h5>
                    <span className="az-inicio-secao__sub">Vá direto para o que você mais usa</span>
                </div>
            </div>
            <div className="az-atalhos">
            {visiveis.map(a => (
                <button
                    key={a.to}
                    type="button"
                    className={`az-atalho ${a.destaque ? 'is-destaque' : ''}`}
                    onClick={() => navigate(a.to)}
                >
                    <span className="az-atalho__icone"><i className={`bi ${a.icone}`}></i></span>
                    <span className="az-atalho__nome">{a.nome}</span>
                </button>
            ))}
            </div>
        </nav>
    );
};

export default InicioAtalhos;
