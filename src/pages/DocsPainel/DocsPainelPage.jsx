import React, { useEffect, useRef, useState } from 'react';
import api from '../../services/api';

/**
 * Páginas de ajuda que só abrem depois do login no painel:
 *  - "aprender": portal Aprenda a Azun (aulas do sistema)
 *  - "api": documentação da API para desenvolvedores
 *
 * O conteúdo é gerado por scripts/docs-painel/painel.cjs e carregado sob demanda
 * (fica num arquivo separado do resto do painel). Ele roda num iframe para manter
 * o visual do site sem misturar o CSS dele com o do painel.
 *
 * No "aprender", o progresso (aulas marcadas e função escolhida) fica na conta da pessoa:
 * o painel busca em /aprender/progresso, entrega à página em window.__AZUN_PROGRESSO__
 * e grava de volta quando a página avisa (postMessage 'azun-aprender-progresso').
 */

// Deixa o JSON seguro para ir dentro de um <script>
const jsonNoScript = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c');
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
    const iframeRef = useRef(null);

    useEffect(() => {
        let ativo = true;
        setHtml(null);
        setErro(false);
        // Progresso da conta (só no aprender). Sem resposta, a página usa o que está no aparelho.
        const progresso = qual === 'aprender'
            ? api.get(`/aprender/progresso?_t=${Date.now()}`).then(r => r.data).catch(() => null)
            : Promise.resolve(null);
        Promise.all([(CARREGAR[qual] || CARREGAR.aprender)(), progresso])
            .then(([m, dados]) => {
                if (!ativo) return;
                let conteudo = m.default;
                if (dados) {
                    conteudo = conteudo.replace(/<head>/i, `<head>\n<script>window.__AZUN_PROGRESSO__ = ${jsonNoScript(dados)};</script>`);
                }
                setHtml(conteudo);
            })
            .catch(() => { if (ativo) setErro(true); });
        document.title = `${TITULOS[qual] || TITULOS.aprender} | Painel Azun`;
        return () => { ativo = false; };
    }, [qual]);

    // Grava na conta o que a pessoa marcar (espera 600 ms para juntar cliques seguidos)
    useEffect(() => {
        if (qual !== 'aprender') return undefined;
        let timer = null;
        let ultimo = null;
        const gravar = () => {
            if (!ultimo) return;
            const corpo = ultimo; ultimo = null;
            api.put('/aprender/progresso', corpo).catch(() => { /* fica no aparelho e tenta no próximo clique */ });
        };
        const aoReceber = (e) => {
            if (!iframeRef.current || e.source !== iframeRef.current.contentWindow) return;
            const d = e.data;
            if (!d || d.tipo !== 'azun-aprender-progresso' || !Array.isArray(d.feitas)) return;
            ultimo = { feitas: d.feitas, funcao: typeof d.funcao === 'string' ? d.funcao : '' };
            clearTimeout(timer);
            timer = setTimeout(gravar, 600);
        };
        window.addEventListener('message', aoReceber);
        return () => { window.removeEventListener('message', aoReceber); clearTimeout(timer); gravar(); };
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
                    ref={iframeRef}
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
