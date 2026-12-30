import React, { useEffect, useRef, useState } from 'react';

/**
 * Páginas de ajuda que só abrem depois do login no painel:
 *  - "aprender": portal Aprenda a Azun (aulas do sistema)
 *  - "api": documentação da API para desenvolvedores
 *
 * O conteúdo é gerado por scripts/docs-painel/painel.cjs e carregado sob demanda
 * (fica num arquivo separado do resto do painel). Ele roda num iframe para manter
 * o visual do site sem misturar o CSS dele com o do painel.
 */
const CARREGAR = {
    aprender: () => import('./conteudo/aprender'),
    api: () => import('./conteudo/api'),
};

const TITULOS = {
    aprender: 'Aprenda a Azun',
    api: 'Documentação da API',
};

const DocsPainelPage = ({ qual = 'aprender' }) => {
    const [html, setHtml] = useState(null);
    const [erro, setErro] = useState(false);
    const [altura, setAltura] = useState('calc(100vh - 64px)');
    const caixaRef = useRef(null);

    useEffect(() => {
        let ativo = true;
        setHtml(null);
        setErro(false);
        (CARREGAR[qual] || CARREGAR.aprender)()
            .then((m) => { if (ativo) setHtml(m.default); })
            .catch(() => { if (ativo) setErro(true); });
        document.title = `${TITULOS[qual] || TITULOS.aprender} | Painel Azun`;
        return () => { ativo = false; };
    }, [qual]);

    // O iframe ocupa a tela toda abaixo da barra do painel
    useEffect(() => {
        const medir = () => {
            const el = caixaRef.current;
            if (!el) return;
            const topo = Math.max(0, el.getBoundingClientRect().top + window.scrollY);
            setAltura(`${Math.max(400, window.innerHeight - topo)}px`);
        };
        medir();
        window.addEventListener('resize', medir);
        return () => window.removeEventListener('resize', medir);
    }, [html]);

    return (
        <div ref={caixaRef} style={{ height: altura, display: 'flex', background: '#f7f1e3' }}>
            {erro && (
                <div className="p-5 text-center w-100">
                    <h4 className="fw-bold">Não foi possível abrir esta página.</h4>
                    <p>Verifique a internet e recarregue o painel.</p>
                </div>
            )}
            {!erro && !html && (
                <div className="d-flex align-items-center justify-content-center w-100">
                    <div className="spinner-border" role="status"><span className="visually-hidden">Carregando...</span></div>
                </div>
            )}
            {!erro && html && (
                <iframe
                    key={qual}
                    title={TITULOS[qual] || TITULOS.aprender}
                    srcDoc={html}
                    style={{ border: 0, width: '100%', height: '100%', display: 'block' }}
                />
            )}
        </div>
    );
};

export default DocsPainelPage;
