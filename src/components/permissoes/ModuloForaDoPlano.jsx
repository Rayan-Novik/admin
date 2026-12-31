import React from 'react';
import { useNavigate } from 'react-router-dom';
import { MODULOS_PLANO, nomeDoModulo, WHATSAPP_AZUN, lerRevendaDaLoja } from '../../services/modulosLoja';

/*
 * Tela mostrada quando a loja abre um módulo que o plano dela não inclui.
 * Oferece falar com a Azun pelo WhatsApp para incluir o módulo.
 */
const ModuloForaDoPlano = ({ modulo }) => {
    const navigate = useNavigate();
    const info = MODULOS_PLANO.find(m => m.id === modulo);
    const nome = nomeDoModulo(modulo);

    let loja = '';
    try { loja = JSON.parse(localStorage.getItem('adminInfo') || '{}').nome_fantasia || ''; } catch { /* sem nome */ }
    const texto = `Olá! Quero incluir o módulo ${nome} no plano da minha loja${loja ? ` (${loja})` : ''}.`;
    // Loja de revenda fala com o revendedor dela; as outras, com a Azun
    const revenda = lerRevendaDaLoja();
    const foneRevenda = String(revenda?.telefone || '').replace(/\D/g, '');
    const destino = revenda ? (foneRevenda ? `55${foneRevenda}` : null) : WHATSAPP_AZUN;
    const contato = revenda ? `o seu revendedor (${revenda.nome})` : 'a Azun';
    const linkWhats = destino ? `https://wa.me/${destino}?text=${encodeURIComponent(texto)}` : null;

    return (
        <div className="az-fora-plano">
            <div className="az-fora-plano__card">
                <span className="az-fora-plano__icone"><i className={`bi ${info?.icone || 'bi-lock'}`} aria-hidden="true"></i><i className="bi bi-lock-fill az-fora-plano__cadeado" aria-hidden="true"></i></span>
                <h1 className="az-fora-plano__titulo">Seu plano não inclui este módulo</h1>
                <p className="az-fora-plano__texto">
                    <strong>{nome}</strong>{info?.ajuda ? ` — ${info.ajuda.charAt(0).toLowerCase()}${info.ajuda.slice(1)}.` : '.'} Fale com {contato} para incluir no seu plano.
                </p>
                <div className="az-fora-plano__botoes">
                    {linkWhats && (
                        <a className="btn btn-primary px-4" href={linkWhats} target="_blank" rel="noreferrer">
                            <i className="bi bi-whatsapp me-2"></i>{revenda ? 'Falar com o revendedor' : 'Falar com a Azun'}
                        </a>
                    )}
                    <button type="button" className="btn btn-light px-4" onClick={() => navigate('/')}>
                        Voltar para o início
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ModuloForaDoPlano;
