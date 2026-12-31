import React from 'react';
import { useLocation } from 'react-router-dom';

/*
 * Tela por cima do painel quando o revendedor da loja está com a fatura da Azun
 * atrasada além do prazo. A loja só consegue falar com o revendedor ou sair.
 * "Minha Assinatura" continua aberta para ela ver o motivo.
 */
const RevendaBloqueada = ({ revenda, onLogout }) => {
    const location = useLocation();
    if (location.pathname === '/admin/minha-fatura') return null;
    const fone = String(revenda?.telefone || '').replace(/\D/g, '');

    return (
        <div className="az-revenda-bloqueio" role="alertdialog" aria-modal="true" aria-labelledby="az-revenda-bloqueio-titulo">
            <div className="az-fora-plano__card">
                <span className="az-fora-plano__icone"><i className="bi bi-shop" aria-hidden="true"></i><i className="bi bi-lock-fill az-fora-plano__cadeado" aria-hidden="true"></i></span>
                <h1 id="az-revenda-bloqueio-titulo" className="az-fora-plano__titulo">{revenda?.suspensa && !revenda?.bloqueado ? 'Acesso suspenso' : 'Acesso bloqueado'}</h1>
                <p className="az-fora-plano__texto">
                    {revenda?.suspensa && !revenda?.bloqueado
                        ? <>O seu revendedor, <strong>{revenda?.nome}</strong>, suspendeu o acesso ao painel. Fale com ele para regularizar. A sua loja virtual continua recebendo pedidos.</>
                        : <>Há uma pendência com o seu revendedor, <strong>{revenda?.nome}</strong>. Fale com ele para voltar a usar o painel. A sua loja virtual continua recebendo pedidos.</>}
                </p>
                <div className="az-fora-plano__botoes">
                    {fone && (
                        <a className="btn btn-primary px-4" href={`https://wa.me/55${fone}`} target="_blank" rel="noreferrer">
                            <i className="bi bi-whatsapp me-2"></i>Falar com o revendedor
                        </a>
                    )}
                    {onLogout && <button type="button" className="btn btn-light px-4" onClick={onLogout}>Sair</button>}
                </div>
            </div>
        </div>
    );
};

export default RevendaBloqueada;
