import React from 'react';
import { useNavigate } from 'react-router-dom';

/*
 * Um anúncio da Gestão SaaS, no visual do site.
 * tipo: "banner" (faixa larga), "card" (cartão) ou "popup" (conteúdo do popup).
 * Usado no Início das lojas e na pré-visualização do editor (preview = links não navegam).
 * O texto é mostrado como texto puro (quebras de linha mantidas), nunca como HTML.
 */
const AnuncioVisual = ({ anuncio, preview = false, onAcao }) => {
    const navigate = useNavigate();
    if (!anuncio) return null;

    const { tipo = 'card', cor = 'olho', titulo, texto, etiqueta, imagem_url, botoes = [] } = anuncio;

    const clicar = (e, botao) => {
        if (onAcao) onAcao(botao);
        if (preview) { e.preventDefault(); return; }
        if (botao.link.startsWith('/') && !botao.nova_aba) {
            e.preventDefault();
            navigate(botao.link);
        }
    };

    const acoes = botoes.filter(b => b.texto && b.link).length > 0 && (
        <div className="az-anuncio__acoes">
            {botoes.filter(b => b.texto && b.link).map((b, i) => {
                const externo = !b.link.startsWith('/') || b.nova_aba;
                return (
                    <a
                        key={i}
                        href={b.link}
                        className={`btn ${b.estilo === 'secundario' ? 'az-anuncio__btn2' : 'az-anuncio__btn1'}`}
                        onClick={(e) => clicar(e, b)}
                        {...(externo ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    >
                        {b.texto}
                        <i className={`bi ${externo ? 'bi-box-arrow-up-right' : 'bi-arrow-right'} ms-2`}></i>
                    </a>
                );
            })}
        </div>
    );

    return (
        <article className={`az-anuncio az-anuncio--${tipo} az-anuncio--${cor}`}>
            {imagem_url && (
                <div className="az-anuncio__img">
                    <img src={imagem_url} alt="" loading="lazy" />
                </div>
            )}
            <div className="az-anuncio__corpo">
                {etiqueta && <span className="az-anuncio__etiqueta">{etiqueta}</span>}
                {titulo && <h3 className="az-anuncio__titulo">{titulo}</h3>}
                {texto && <p className="az-anuncio__texto">{texto}</p>}
                {acoes}
            </div>
        </article>
    );
};

export default AnuncioVisual;
