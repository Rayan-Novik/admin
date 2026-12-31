import React, { useState, useEffect, useMemo } from 'react';
import { Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { GRUPOS_MODULOS, MODULOS_PLANO, carregarModulosDaLoja } from '../../services/modulosLoja';
import { IconeGrupo } from '../../components/permissoes/PainelAcessos';

/*
 * Controle de módulos (Gestão SaaS)
 * Liga e desliga cada módulo para todas as lojas, como manutenção.
 * Mostra também em quais planos o módulo está e quantas lojas o usam.
 * O que cada plano inclui é editado em Gerenciar planos.
 */

const normalizar = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const FILTROS = [
    { id: 'todos', nome: 'Todos' },
    { id: 'ligados', nome: 'Ligados' },
    { id: 'manutencao', nome: 'Em manutenção' },
];

const ModulosPage = () => {
    const [desligados, setDesligados] = useState([]);        // módulos em manutenção (tela)
    const [desligadosSalvos, setDesligadosSalvos] = useState([]);
    const [mensagens, setMensagens] = useState({});
    const [mensagensSalvas, setMensagensSalvas] = useState({});
    const [planos, setPlanos] = useState([]);
    const [lojas, setLojas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [busca, setBusca] = useState('');
    const [filtro, setFiltro] = useState('todos');

    useEffect(() => {
        buscarTudo();
    }, []);

    const buscarTudo = async () => {
        try {
            setLoading(true);
            const [modulosRes, planosRes, lojasRes] = await Promise.allSettled([
                api.get(`/admin/modulos?_t=${Date.now()}`),
                api.get('/tenants/saas/planos'),
                api.get('/tenants/saas'),
            ]);
            if (modulosRes.status !== 'fulfilled') throw modulosRes.reason;

            const linhas = modulosRes.value.data || [];
            const off = linhas.filter(m => !m.ativo).map(m => m.modulo);
            const msgs = {};
            linhas.forEach(m => { msgs[m.modulo] = m.mensagem_erro || ''; });
            setDesligados(off); setDesligadosSalvos(off);
            setMensagens(msgs); setMensagensSalvas(msgs);

            if (planosRes.status === 'fulfilled') setPlanos(planosRes.value.data || []);
            if (lojasRes.status === 'fulfilled') setLojas((lojasRes.value.data || []).filter(l => l.id !== 1));
        } catch (error) {
            console.error('Erro ao buscar módulos', error);
            toast.error('Não foi possível carregar o status dos módulos.');
        } finally {
            setLoading(false);
        }
    };

    // Para cada módulo: planos que o incluem e quantas lojas o usam
    const uso = useMemo(() => {
        const incluiNoPlano = (plano, id) => !Array.isArray(plano?.modulos) || plano.modulos.includes(id);
        const planoPorNome = {};
        planos.forEach(p => { planoPorNome[normalizar(p.nome)] = p; });
        const resultado = {};
        MODULOS_PLANO.forEach(m => {
            const nosPlanos = planos.filter(p => incluiNoPlano(p, m.id));
            // Loja com plano desconhecido fica com tudo liberado (mesma regra do servidor)
            const lojasUsam = lojas.filter(l => {
                const plano = planoPorNome[normalizar(l.plano)];
                return !plano || incluiNoPlano(plano, m.id);
            });
            resultado[m.id] = { planos: nosPlanos, lojas: lojasUsam.length };
        });
        return resultado;
    }, [planos, lojas]);

    const alternar = (id) => setDesligados(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]);

    const mudou = useMemo(() => {
        const a = [...desligados].sort().join();
        const b = [...desligadosSalvos].sort().join();
        if (a !== b) return true;
        return desligados.some(id => (mensagens[id] || '') !== (mensagensSalvas[id] || ''));
    }, [desligados, desligadosSalvos, mensagens, mensagensSalvas]);

    const salvar = async () => {
        try {
            setSalvando(true);
            const payload = MODULOS_PLANO.map(m => ({
                modulo: m.id,
                ativo: !desligados.includes(m.id),
                mensagem_erro: desligados.includes(m.id) ? (mensagens[m.id] || null) : null,
            }));
            await api.put('/admin/modulos', { modulos: payload });
            setDesligadosSalvos(desligados);
            setMensagensSalvas(mensagens);
            await carregarModulosDaLoja().catch(() => {});
            toast.success('Módulos atualizados. As lojas veem a mudança em até 30 segundos.');
        } catch (error) {
            console.error('Erro ao salvar', error);
            toast.error('Erro ao salvar as configurações.');
        } finally {
            setSalvando(false);
        }
    };

    const termo = normalizar(busca.trim());
    const gruposVisiveis = GRUPOS_MODULOS
        .map(g => ({
            ...g,
            itens: g.itens.filter(i => {
                const off = desligados.includes(i.id);
                if (filtro === 'ligados' && off) return false;
                if (filtro === 'manutencao' && !off) return false;
                if (!termo) return true;
                return [g.categoria, i.label, i.ajuda].some(t => normalizar(t).includes(termo));
            })
        }))
        .filter(g => g.itens.length > 0);

    if (loading) {
        return (
            <div className="d-flex justify-content-center align-items-center h-100 mt-5">
                <Spinner animation="border" variant="primary" />
            </div>
        );
    }

    const total = MODULOS_PLANO.length;
    const emManutencao = desligados.length;
    const pct = Math.round(((total - emManutencao) / total) * 100);

    return (
        <div className="az-cargos az-controle-modulos">
            <div className="az-cargos__topo">
                <div>
                    <h1 className="az-cargos__titulo">Controle de módulos</h1>
                    <p className="az-cargos__sub">
                        Ligue ou desligue partes do sistema para todas as lojas, como manutenção. Quem abrir um módulo desligado vê a sua mensagem.
                        O que cada plano inclui fica em <Link to="/admin/saas/planos">Gerenciar planos</Link>.
                    </p>
                </div>
                <div className="d-flex align-items-center gap-2">
                    {mudou && <span className="az-modulos__pendente"><i className="bi bi-circle-fill"></i> Alterações não salvas</span>}
                    <button type="button" className="btn btn-primary px-4" onClick={salvar} disabled={salvando || !mudou}>
                        {salvando && <Spinner size="sm" className="me-2" />}Salvar alterações
                    </button>
                </div>
            </div>

            <div className="az-modulos-resumo">
                <div className="az-modulos-resumo__numero">
                    <span><strong>{total - emManutencao}</strong> de {total} módulos ligados</span>
                    <span className="az-acessos__progresso"><span style={{ width: `${pct}%` }}></span></span>
                </div>
                {emManutencao > 0
                    ? <span className="az-modulos-resumo__aviso"><i className="bi bi-cone-striped"></i> {emManutencao} em manutenção</span>
                    : <span className="az-modulos-resumo__ok"><i className="bi bi-check-circle-fill"></i> Tudo funcionando</span>}
                <span className="az-modulos-resumo__info"><i className="bi bi-shop"></i> {lojas.length} lojas · {planos.length} planos</span>
            </div>

            <div className="az-acessos__barra az-modulos__barra">
                <div className="az-acessos__busca">
                    <i className="bi bi-search" aria-hidden="true"></i>
                    <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procurar módulo (ex.: PDV, iFood, crediário)" aria-label="Procurar módulo" />
                </div>
                <div className="az-modulos__filtros" role="group" aria-label="Filtrar módulos">
                    {FILTROS.map(f => (
                        <button key={f.id} type="button" className={`az-modelo ${filtro === f.id ? 'is-on' : ''}`} onClick={() => setFiltro(f.id)}>
                            {f.nome}{f.id === 'manutencao' && emManutencao > 0 ? ` (${emManutencao})` : ''}
                        </button>
                    ))}
                </div>
            </div>

            {gruposVisiveis.length === 0 && (
                <div className="az-acessos__vazio">Nenhum módulo encontrado.</div>
            )}

            {gruposVisiveis.map(grupo => (
                <section key={grupo.categoria} className="az-modulos__grupo">
                    <h2 className="az-modulos__grupo-titulo">
                        <span className="az-acessos__grupo-icone"><IconeGrupo icone={grupo.icone} nome={grupo.categoria} /></span>
                        {grupo.categoria}
                    </h2>
                    <div className="az-modulos-grade">
                        {grupo.itens.map(modulo => {
                            const isAtivo = !desligados.includes(modulo.id);
                            const info = uso[modulo.id] || { planos: [], lojas: 0 };
                            const todosPlanos = planos.length > 0 && info.planos.length === planos.length;
                            return (
                                <article key={modulo.id} className={`az-modulo-card ${isAtivo ? 'is-on' : 'is-off'}`}>
                                    <button type="button" role="switch" aria-checked={isAtivo} className="az-modulo-card__topo" onClick={() => alternar(modulo.id)} aria-label={`Ligar ou desligar ${modulo.label}`}>
                                        <span className="az-modulo-card__icone"><i className={`bi ${modulo.icon}`}></i></span>
                                        <span className="az-modulo-card__texto">
                                            <span className="az-modulo-card__nome">{modulo.label}</span>
                                            <span className="az-modulo-card__status">{isAtivo ? 'Ligado' : 'Em manutenção'}</span>
                                        </span>
                                        <span className="az-chave" aria-hidden="true"><span className="az-chave__bola"></span></span>
                                    </button>
                                    <p className="az-modulo-card__desc">{modulo.ajuda}</p>
                                    <ul className="az-modulo-card__uso">
                                        <li title={info.planos.map(p => p.nome).join(', ')}>
                                            <i className="bi bi-tags"></i>
                                            {planos.length === 0 ? 'Planos não carregados'
                                                : todosPlanos ? 'Em todos os planos'
                                                : info.planos.length === 0 ? <span className="az-modulo-card__alerta">Em nenhum plano</span>
                                                : <>Planos: <strong>{info.planos.map(p => p.nome).join(', ')}</strong></>}
                                        </li>
                                        <li><i className="bi bi-shop"></i><strong>{info.lojas}</strong>&nbsp;{info.lojas === 1 ? 'loja usa' : 'lojas usam'}</li>
                                    </ul>
                                    {!isAtivo && (
                                        <label className="az-cargo-editor__campo mb-0">
                                            <span>Mensagem que as lojas vão ver</span>
                                            <input className="form-control" type="text" maxLength={255} placeholder="Ex.: Voltamos às 14h" value={mensagens[modulo.id] || ''} onChange={(e) => setMensagens(prev => ({ ...prev, [modulo.id]: e.target.value }))} />
                                        </label>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                </section>
            ))}
        </div>
    );
};

export default ModulosPage;
