import React, { useEffect, useState } from 'react';
import { Modal } from 'react-bootstrap';
import api from '../../services/api';
import AnuncioVisual from './AnuncioVisual';

/*
 * Anúncios da Gestão SaaS no Início do painel.
 * - "banner": faixas no topo
 * - "card": cartões lado a lado
 * - "popup": abre uma vez; ao fechar, não aparece de novo neste aparelho
 *   (volta a aparecer se o anúncio for editado)
 * Cada faixa e cartão pode ser escondido pelo X; o mesmo vale até o anúncio mudar.
 */
const CHAVE_VISTOS = 'az_anuncios_fechados';

const lerFechados = () => {
    try { return JSON.parse(localStorage.getItem(CHAVE_VISTOS) || '{}') || {}; } catch { return {}; }
};
const assinatura = (a) => `${a.id}@${a.atualizado_em || ''}`;

const AnunciosInicio = () => {
    const [anuncios, setAnuncios] = useState([]);
    const [fechados, setFechados] = useState(lerFechados);
    const [popupAberto, setPopupAberto] = useState(null);

    useEffect(() => {
        let vivo = true;
        api.get('/anuncios/ativos')
            .then(({ data }) => { if (vivo && Array.isArray(data)) setAnuncios(data); })
            .catch(() => { /* sem anúncios: o Início segue normal */ });
        return () => { vivo = false; };
    }, []);

    const visiveis = anuncios.filter(a => !fechados[assinatura(a)]);

    useEffect(() => {
        if (popupAberto) return;
        const proximo = visiveis.find(a => a.tipo === 'popup');
        if (proximo) setPopupAberto(proximo);
    }, [visiveis, popupAberto]);

    const fechar = (a) => {
        const novos = { ...lerFechados(), [assinatura(a)]: Date.now() };
        // guarda só os 200 mais recentes
        const enxuto = Object.fromEntries(Object.entries(novos).sort((x, y) => y[1] - x[1]).slice(0, 200));
        localStorage.setItem(CHAVE_VISTOS, JSON.stringify(enxuto));
        setFechados(enxuto);
    };

    const banners = visiveis.filter(a => a.tipo === 'banner');
    const cards = visiveis.filter(a => a.tipo === 'card');

    if (!banners.length && !cards.length && !popupAberto) return null;

    const botaoFechar = (a) => (
        <button type="button" className="az-anuncio__fechar" onClick={() => fechar(a)} title="Esconder este aviso" aria-label="Esconder este aviso">
            <i className="bi bi-x-lg"></i>
        </button>
    );

    return (
        <section className="az-anuncios" aria-label="Novidades da Azun">
            {banners.map(a => (
                <div key={a.id} className="az-anuncio-casca">
                    <AnuncioVisual anuncio={a} />
                    {botaoFechar(a)}
                </div>
            ))}

            {cards.length > 0 && (
                <div className="az-anuncios__cards">
                    {cards.map(a => (
                        <div key={a.id} className="az-anuncio-casca">
                            <AnuncioVisual anuncio={a} />
                            {botaoFechar(a)}
                        </div>
                    ))}
                </div>
            )}

            <Modal
                show={!!popupAberto}
                onHide={() => { fechar(popupAberto); setPopupAberto(null); }}
                centered
                dialogClassName="az-anuncio-modal"
            >
                {popupAberto && (
                    <>
                        <Modal.Header closeButton>
                            <Modal.Title>{popupAberto.etiqueta || 'Novidade'}</Modal.Title>
                        </Modal.Header>
                        <Modal.Body className="p-0">
                            <AnuncioVisual
                                anuncio={{ ...popupAberto, etiqueta: '' }}
                                onAcao={() => { fechar(popupAberto); setPopupAberto(null); }}
                            />
                        </Modal.Body>
                    </>
                )}
            </Modal>
        </section>
    );
};

export default AnunciosInicio;
