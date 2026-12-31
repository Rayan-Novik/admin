import React, { useMemo, useState } from 'react';

/*
 * Painel de acessos no visual do site.
 * Mostra os acessos em grupos, com busca, "marcar o grupo todo",
 * modelos prontos e um contador. Serve para cargos e para qualquer
 * lista de liga/desliga (ex.: módulos de um plano).
 *
 * grupos:  [{ categoria, icone, itens: [{ id, label, icon, ajuda? }] }]
 * marcados: array de ids ligados
 * onChange(novoArray)
 * modelos (opcional): [{ id, nome, icone, ajuda, ids: [...] }]
 * textos (opcional): troca as palavras da tela (ex.: "módulos" em vez de "acessos")
 */

const TEXTOS_PADRAO = {
    itens: 'acessos',
    busca: 'Procurar acesso (ex.: sangria, mesas, iFood)',
    buscaRotulo: 'Procurar acesso',
    vazio: 'Nenhum acesso com',
    dicaModelo: 'O modelo marca os acessos comuns dessa função. Depois é só ajustar.',
};

const normalizar = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const IconeGrupo = ({ icone, nome }) => (
    icone && icone.startsWith('/')
        ? <img src={icone} alt={nome} className="az-acessos__grupo-img" />
        : <i className={`bi ${icone || 'bi-grid'}`} aria-hidden="true"></i>
);

export const AcessoLinha = ({ id, label, icon, ajuda, ligado, onToggle, desabilitado }) => (
    <button
        type="button"
        role="switch"
        aria-checked={ligado}
        className={`az-acesso ${ligado ? 'is-on' : ''}`}
        onClick={() => !desabilitado && onToggle(id)}
        disabled={desabilitado}
    >
        <span className="az-acesso__icone"><i className={`bi ${icon || 'bi-dot'}`} aria-hidden="true"></i></span>
        <span className="az-acesso__texto">
            <span className="az-acesso__nome">{label}</span>
            {ajuda && <span className="az-acesso__ajuda">{ajuda}</span>}
        </span>
        <span className="az-chave" aria-hidden="true"><span className="az-chave__bola"></span></span>
    </button>
);

const PainelAcessos = ({ grupos, marcados, onChange, modelos = [], desabilitado = false, textos = {} }) => {
    const t = { ...TEXTOS_PADRAO, ...textos };
    const [busca, setBusca] = useState('');
    const [modeloAtivo, setModeloAtivo] = useState(null);

    const todos = useMemo(() => grupos.flatMap(g => g.itens.map(i => i.id)), [grupos]);
    const set = useMemo(() => new Set(marcados), [marcados]);
    const termo = normalizar(busca.trim());

    const gruposVisiveis = useMemo(() => {
        if (!termo) return grupos;
        return grupos
            .map(g => {
                const nomeBate = normalizar(g.categoria).includes(termo);
                const itens = nomeBate ? g.itens : g.itens.filter(i => normalizar(i.label).includes(termo) || normalizar(i.ajuda).includes(termo));
                return { ...g, itens };
            })
            .filter(g => g.itens.length > 0);
    }, [grupos, termo]);

    const alternar = (id) => {
        setModeloAtivo(null);
        onChange(set.has(id) ? marcados.filter(p => p !== id) : [...marcados, id]);
    };

    const alternarGrupo = (grupo) => {
        setModeloAtivo(null);
        const ids = grupo.itens.map(i => i.id);
        const tudoLigado = ids.every(id => set.has(id));
        if (tudoLigado) onChange(marcados.filter(p => !ids.includes(p)));
        else onChange([...new Set([...marcados, ...ids])]);
    };

    const aplicarModelo = (m) => {
        setModeloAtivo(m.id);
        onChange(m.ids.filter(id => todos.includes(id)));
    };

    const totalLigados = todos.filter(id => set.has(id)).length;
    const pct = todos.length ? Math.round((totalLigados / todos.length) * 100) : 0;

    return (
        <div className="az-acessos">
            {modelos.length > 0 && !desabilitado && (
                <div className="az-acessos__modelos">
                    <div className="az-acessos__rotulo">Começar de um modelo</div>
                    <div className="az-acessos__modelos-lista">
                        {modelos.map(m => (
                            <button
                                key={m.id}
                                type="button"
                                className={`az-modelo ${modeloAtivo === m.id ? 'is-on' : ''}`}
                                onClick={() => aplicarModelo(m)}
                                title={m.ajuda}
                            >
                                <i className={`bi ${m.icone}`} aria-hidden="true"></i>
                                <span>{m.nome}</span>
                            </button>
                        ))}
                    </div>
                    <div className="az-acessos__dica">{t.dicaModelo}</div>
                </div>
            )}

            <div className="az-acessos__barra">
                <div className="az-acessos__busca">
                    <i className="bi bi-search" aria-hidden="true"></i>
                    <input
                        type="search"
                        value={busca}
                        onChange={(e) => setBusca(e.target.value)}
                        placeholder={t.busca}
                        aria-label={t.buscaRotulo}
                    />
                </div>
                <div className="az-acessos__contador" aria-live="polite">
                    <strong>{totalLigados}</strong> de {todos.length} {t.itens}
                    <span className="az-acessos__progresso"><span style={{ width: `${pct}%` }}></span></span>
                </div>
                {!desabilitado && (
                    <div className="az-acessos__atalhos">
                        <button type="button" onClick={() => { setModeloAtivo(null); onChange([...todos]); }}>Marcar tudo</button>
                        <button type="button" onClick={() => { setModeloAtivo(null); onChange([]); }}>Limpar</button>
                    </div>
                )}
            </div>

            {gruposVisiveis.length === 0 && (
                <div className="az-acessos__vazio">{t.vazio} “{busca}”.</div>
            )}

            <div className="az-acessos__grupos">
                {gruposVisiveis.map((grupo) => {
                    const ids = grupo.itens.map(i => i.id);
                    const ligados = ids.filter(id => set.has(id)).length;
                    const estado = ligados === 0 ? 'nenhum' : ligados === ids.length ? 'todos' : 'alguns';
                    return (
                        <section key={grupo.categoria} className={`az-acessos__grupo is-${estado}`}>
                            <header className="az-acessos__grupo-topo">
                                <span className="az-acessos__grupo-icone"><IconeGrupo icone={grupo.icone} nome={grupo.categoria} /></span>
                                <span className="az-acessos__grupo-nome">{grupo.categoria}</span>
                                <span className="az-acessos__grupo-conta">{ligados}/{ids.length}</span>
                                {!desabilitado && (
                                    <button type="button" className="az-acessos__grupo-todos" onClick={() => alternarGrupo(grupo)}>
                                        {estado === 'todos' ? 'Tirar todos' : 'Todos'}
                                    </button>
                                )}
                            </header>
                            <div className="az-acessos__itens">
                                {grupo.itens.map(item => (
                                    <AcessoLinha key={item.id} {...item} ligado={set.has(item.id)} onToggle={alternar} desabilitado={desabilitado} />
                                ))}
                            </div>
                        </section>
                    );
                })}
            </div>
        </div>
    );
};

export default PainelAcessos;
