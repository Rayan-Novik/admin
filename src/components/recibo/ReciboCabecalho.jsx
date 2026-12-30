import React from 'react';

/*
 * Cabeçalho do cupom não fiscal (impressora térmica, preto e branco):
 * logo e nome da loja, e uma faixa preta com o tipo do comprovante.
 * O nome e a logo vêm do que o painel guarda da aparência da loja.
 */
const ReciboCabecalho = ({ titulo = 'CUPOM NÃO FISCAL', subtitulo = 'Sem valor fiscal' }) => {
    const nome = localStorage.getItem('adminStoreTitle') || localStorage.getItem('tenantSlug') || 'Loja';
    const logo = localStorage.getItem('adminStoreLogo');

    return (
        <div className="az-recibo__cabeca">
            {logo && <img className="az-recibo__logo" src={logo} alt="" />}
            <div className="az-recibo__loja">{nome}</div>
            <div className="az-recibo__faixa">{titulo}</div>
            {subtitulo && <div className="az-recibo__sub">{subtitulo}</div>}
        </div>
    );
};

export default ReciboCabecalho;
