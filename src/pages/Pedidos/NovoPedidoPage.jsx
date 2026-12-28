import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Spinner, Form } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Search, Plus, Minus, Trash2, User, X, ShoppingBag } from 'lucide-react';
import api from '../../services/api';
import PaginaPadrao from '../../components/ui/PaginaPadrao';

// =============================================================================
// Novo pedido — o lojista monta um pedido na web em uma página só.
// Os valores mostrados aqui são uma prévia: o servidor recalcula tudo com os
// preços do banco antes de gravar.
// =============================================================================

const moeda = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const num = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const nomeVariacao = (v) => [v.cor, v.tamanho].filter(Boolean).join(' / ') || v.sku || `Variação ${v.id_variacao}`;

const FORMAS_PADRAO = [
    { codigo: 'DINHEIRO', nome: 'Dinheiro' },
    { codigo: 'PIX', nome: 'PIX' },
    { codigo: 'CARTAO_CREDITO', nome: 'Cartão de crédito' },
    { codigo: 'CARTAO_DEBITO', nome: 'Cartão de débito' },
    { codigo: 'DINHEIRO/CARTAO_ENTREGA', nome: 'Pagar na entrega' }
];

const ENDERECO_VAZIO = { cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', estado: '' };

const NovoPedidoPage = () => {
    const navigate = useNavigate();

    // ---------- dados da loja ----------
    const [produtos, setProdutos] = useState([]);
    const [config, setConfig] = useState(null);
    const [carregando, setCarregando] = useState(true);

    // ---------- pedido ----------
    const [busca, setBusca] = useState('');
    const [itens, setItens] = useState([]);              // { chave, produto, variacao, complementos:[{...,quantidade}], quantidade, observacao }
    const [cliente, setCliente] = useState(null);        // cliente cadastrado escolhido
    const [nomeCliente, setNomeCliente] = useState('');
    const [telefoneCliente, setTelefoneCliente] = useState('');
    const [envio, setEnvio] = useState('RETIRADA');
    const [endereco, setEndereco] = useState(ENDERECO_VAZIO);
    const [freteManual, setFreteManual] = useState('');
    const [pagamento, setPagamento] = useState('');
    const [pago, setPago] = useState(false);
    const [desconto, setDesconto] = useState('');
    const [observacao, setObservacao] = useState('');
    const [enviando, setEnviando] = useState(false);

    // ---------- busca de cliente ----------
    const [buscaCliente, setBuscaCliente] = useState('');
    const [resultadosCliente, setResultadosCliente] = useState([]);
    const [buscandoCliente, setBuscandoCliente] = useState(false);
    const [semPermissaoCliente, setSemPermissaoCliente] = useState(false);
    const timerCliente = useRef(null);

    // ---------- janela de opções (adicionais / variação) ----------
    const [produtoOpcoes, setProdutoOpcoes] = useState(null);
    const [escolhaVariacao, setEscolhaVariacao] = useState('');
    const [escolhaComps, setEscolhaComps] = useState({}); // id_complemento -> quantidade

    useEffect(() => {
        (async () => {
            const [p, c] = await Promise.allSettled([api.get('/produtos'), api.get('/pedidos/manual/config')]);
            if (p.status === 'fulfilled') {
                const lista = Array.isArray(p.value.data) ? p.value.data : p.value.data?.produtos || [];
                setProdutos(lista.filter(x => x.ativo !== false));
            } else {
                toast.error(p.reason?.response?.data?.message || 'Não foi possível carregar os produtos.');
            }
            if (c.status === 'fulfilled') {
                setConfig(c.value.data);
                if (c.value.data?.envio && !c.value.data.envio.retirada_ativa && c.value.data.envio.delivery_ativo) setEnvio('ENTREGA');
            } else {
                setConfig({ envio: null, formas_pagamento: FORMAS_PADRAO, servidorDesatualizado: true });
            }
            setCarregando(false);
        })();
    }, []);

    // ---------- produtos filtrados ----------
    const produtosFiltrados = useMemo(() => {
        const t = semAcento(busca).trim();
        const lista = t
            ? produtos.filter(p => semAcento(`${p.nome} ${p.codigo_barras || ''} ${p.id_externo || ''} ${p.categorias?.nome || ''}`).includes(t))
            : produtos;
        return lista.slice(0, 40);
    }, [busca, produtos]);

    // ---------- clientes ----------
    useEffect(() => {
        clearTimeout(timerCliente.current);
        const termo = buscaCliente.trim();
        if (termo.length < 3 || cliente) { setResultadosCliente([]); return undefined; }
        timerCliente.current = setTimeout(async () => {
            setBuscandoCliente(true);
            try {
                const { data } = await api.get(`/usuarios/search/${encodeURIComponent(termo)}`);
                setResultadosCliente((Array.isArray(data) ? data : []).slice(0, 8));
            } catch (e) {
                if (e.response?.status === 403) setSemPermissaoCliente(true);
                setResultadosCliente([]);
            } finally {
                setBuscandoCliente(false);
            }
        }, 400);
        return () => clearTimeout(timerCliente.current);
    }, [buscaCliente, cliente]);

    // ---------- itens ----------
    const precoItem = (it) => {
        const base = num(it.produto.preco) + num(it.variacao?.preco_adicional);
        const adic = it.complementos.reduce((s, c) => s + num(c.preco_adicional) * c.quantidade, 0);
        return base + adic;
    };

    const temOpcoes = (p) => (p.grupos_complemento || []).some(g => (g.complementos || []).length) ||
        (p.produto_variacoes || []).some(v => v.ativo !== false);

    const clicarProduto = (p) => {
        if (temOpcoes(p)) {
            setProdutoOpcoes(p);
            setEscolhaVariacao('');
            setEscolhaComps({});
            return;
        }
        adicionarItem(p, null, []);
    };

    const adicionarItem = (produto, variacao, complementos) => {
        setItens(prev => {
            const chave = `${produto.id_produto}|${variacao?.id_variacao || ''}|${complementos.map(c => `${c.id_complemento}x${c.quantidade}`).join(',')}`;
            const existe = prev.find(i => i.chave === chave);
            if (existe) return prev.map(i => i.chave === chave ? { ...i, quantidade: i.quantidade + 1 } : i);
            return [...prev, { chave, produto, variacao, complementos, quantidade: 1, observacao: '' }];
        });
    };

    const mudarQtd = (chave, delta) => setItens(prev => prev
        .map(i => i.chave === chave ? { ...i, quantidade: Math.max(0, i.quantidade + delta) } : i)
        .filter(i => i.quantidade > 0));

    // validação dos grupos na janela de opções
    const errosOpcoes = useMemo(() => {
        if (!produtoOpcoes) return [];
        const erros = [];
        const variacoes = (produtoOpcoes.produto_variacoes || []).filter(v => v.ativo !== false);
        if (variacoes.length && !escolhaVariacao) erros.push('Escolha a variação.');
        for (const g of produtoOpcoes.grupos_complemento || []) {
            const total = (g.complementos || []).reduce((s, c) => s + (escolhaComps[c.id_complemento] || 0), 0);
            if (total < Number(g.minimo || 0)) erros.push(`Escolha pelo menos ${g.minimo} em "${g.nome}".`);
            if (Number(g.maximo || 0) > 0 && total > Number(g.maximo)) erros.push(`Escolha no máximo ${g.maximo} em "${g.nome}".`);
        }
        return erros;
    }, [produtoOpcoes, escolhaVariacao, escolhaComps]);

    const mudarComp = (grupo, comp, delta) => {
        setEscolhaComps(prev => {
            const atual = prev[comp.id_complemento] || 0;
            let novo = Math.max(0, Math.min(Number(comp.maximo || 1), atual + delta));
            // grupo de escolha única: marcar um desmarca os outros
            if (Number(grupo.maximo) === 1 && delta > 0) {
                const limpo = { ...prev };
                (grupo.complementos || []).forEach(c => { limpo[c.id_complemento] = 0; });
                return { ...limpo, [comp.id_complemento]: 1 };
            }
            return { ...prev, [comp.id_complemento]: novo };
        });
    };

    const confirmarOpcoes = () => {
        if (errosOpcoes.length) return;
        const p = produtoOpcoes;
        const variacao = (p.produto_variacoes || []).find(v => String(v.id_variacao) === String(escolhaVariacao)) || null;
        const comps = [];
        for (const g of p.grupos_complemento || []) {
            for (const c of g.complementos || []) {
                const q = escolhaComps[c.id_complemento] || 0;
                if (q > 0) comps.push({ id_complemento: c.id_complemento, nome: c.produto_add?.nome || 'Adicional', preco_adicional: c.preco_adicional, quantidade: q });
            }
        }
        adicionarItem(p, variacao, comps);
        setProdutoOpcoes(null);
    };

    // ---------- totais (prévia) ----------
    const subtotal = itens.reduce((s, i) => s + precoItem(i) * i.quantidade, 0);
    const freteAuto = useMemo(() => {
        if (envio !== 'ENTREGA' || !config?.envio) return 0;
        const { custo_frete_local, frete_gratis_acima_de } = config.envio;
        return frete_gratis_acima_de > 0 && subtotal >= frete_gratis_acima_de ? 0 : num(custo_frete_local);
    }, [envio, config, subtotal]);
    const frete = envio === 'ENTREGA' ? (freteManual !== '' ? Math.max(0, num(freteManual)) : freteAuto) : 0;
    const descontoValor = Math.max(0, Math.min(num(desconto), subtotal));
    const total = Math.max(0, subtotal - descontoValor + frete);

    // ---------- enviar ----------
    const criarPedido = async () => {
        if (!itens.length) return toast.warn('Adicione pelo menos um produto.');
        if (envio === 'ENTREGA' && (!endereco.logradouro.trim() || !endereco.numero.trim() || !endereco.bairro.trim())) {
            return toast.warn('Para entrega, informe rua, número e bairro.');
        }
        setEnviando(true);
        try {
            const { data } = await api.post('/pedidos/manual', {
                id_cliente: cliente?.id_usuario || null,
                nome_cliente: cliente ? null : nomeCliente,
                telefone_cliente: cliente ? null : telefoneCliente,
                itens: itens.map(i => ({
                    id_produto: i.produto.id_produto,
                    id_variacao: i.variacao?.id_variacao || null,
                    quantidade: i.quantidade,
                    observacao: i.observacao || null,
                    complementos: i.complementos.map(c => ({ id_complemento: c.id_complemento, quantidade: c.quantidade }))
                })),
                metodo_envio: envio,
                endereco: envio === 'ENTREGA' ? endereco : undefined,
                preco_frete: envio === 'ENTREGA' && freteManual !== '' ? num(freteManual) : undefined,
                metodo_pagamento: pagamento,
                pago,
                desconto: descontoValor,
                observacao: observacao || null
            });
            const p = data.pedido;
            toast.success(`Pedido #${p.id_pedido} criado — ${moeda(p.preco_total)}${p.delivery_pin ? ` · PIN de entrega ${p.delivery_pin}` : ''}`, { autoClose: 7000 });
            navigate(`/admin/order/${p.id_pedido}`);
        } catch (e) {
            toast.error(e.response?.data?.message || 'Não foi possível criar o pedido.');
        } finally {
            setEnviando(false);
        }
    };

    const formas = useMemo(() => config?.formas_pagamento || [], [config]);
    useEffect(() => {
        if (formas.length && !formas.some(f => f.codigo === pagamento)) setPagamento(formas[0].codigo);
    }, [formas, pagamento]);

    return (
        <PaginaPadrao
            titulo="Novo pedido"
            descricao="Monte o pedido do cliente: escolha os produtos, entrega ou retirada e a finalizadora."
            acao={<button type="button" className="btn btn-outline-secondary" onClick={() => navigate('/orders')}>Voltar para pedidos</button>}
        >
            {config?.servidorDesatualizado && (
                <div className="alert alert-warning py-2 mb-3">
                    O servidor ainda não tem a função de pedido manual. Reinicie ou atualize o backend para conseguir criar pedidos por aqui.
                </div>
            )}
            <div className="az-novo-pedido">
                {/* ================= PRODUTOS ================= */}
                <div className="card az-np-produtos">
                    <div className="card-body">
                        <div className="az-np-busca">
                            <Search size={16} />
                            <input
                                className="form-control"
                                placeholder="Buscar produto por nome, código ou categoria"
                                value={busca}
                                onChange={e => setBusca(e.target.value)}
                                autoFocus
                            />
                        </div>

                        {carregando ? (
                            <div className="text-center py-5"><Spinner size="sm" /> <span className="ms-2 text-muted">Carregando produtos…</span></div>
                        ) : produtosFiltrados.length === 0 ? (
                            <p className="text-muted text-center py-5 mb-0">Nenhum produto encontrado.</p>
                        ) : (
                            <div className="az-np-grade">
                                {produtosFiltrados.map(p => (
                                    <button type="button" key={p.id_produto} className="az-np-produto" onClick={() => clicarProduto(p)}>
                                        <div className="az-np-foto">
                                            {p.imagem_url ? <img src={p.imagem_url} alt="" loading="lazy" /> : <ShoppingBag size={22} />}
                                        </div>
                                        <div className="az-np-info">
                                            <span className="az-np-nome">{p.nome}</span>
                                            <span className="az-np-preco">{moeda(p.preco)}</span>
                                            <span className={`az-np-estoque ${num(p.estoque) <= 0 ? 'zerado' : ''}`}>
                                                {num(p.estoque) <= 0 ? 'Sem estoque' : `Estoque: ${num(p.estoque)}`}
                                                {temOpcoes(p) ? ' · com opções' : ''}
                                            </span>
                                        </div>
                                        <Plus size={18} className="az-np-mais" />
                                    </button>
                                ))}
                            </div>
                        )}
                        {!carregando && produtos.length > 40 && produtosFiltrados.length === 40 && (
                            <p className="text-muted small text-center mt-3 mb-0">Mostrando 40 produtos. Use a busca para achar os outros.</p>
                        )}
                    </div>
                </div>

                {/* ================= RESUMO ================= */}
                <div className="az-np-resumo">
                    {/* Cliente */}
                    <div className="card">
                        <div className="card-body">
                            <h6 className="az-np-titulo">Cliente</h6>
                            {cliente ? (
                                <div className="az-np-cliente-escolhido">
                                    <span className="az-sync-icone"><User size={16} /></span>
                                    <div className="flex-grow-1">
                                        <div className="fw-semibold">{cliente.nome_completo}</div>
                                        <small className="text-muted">{cliente.email}</small>
                                    </div>
                                    <button type="button" className="btn btn-sm btn-link text-muted" onClick={() => { setCliente(null); setBuscaCliente(''); }} title="Trocar cliente"><X size={16} /></button>
                                </div>
                            ) : (
                                <>
                                    {!semPermissaoCliente && (
                                        <div className="position-relative mb-2">
                                            <input className="form-control" placeholder="Buscar cliente cadastrado (nome, e-mail ou CPF)" value={buscaCliente} onChange={e => setBuscaCliente(e.target.value)} />
                                            {buscandoCliente && <Spinner size="sm" className="az-np-spinner" />}
                                            {resultadosCliente.length > 0 && (
                                                <div className="az-np-sugestoes">
                                                    {resultadosCliente.map(u => (
                                                        <button type="button" key={u.id_usuario} onClick={() => { setCliente(u); setResultadosCliente([]); }}>
                                                            <span className="fw-semibold">{u.nome_completo}</span>
                                                            <small className="text-muted">{u.email}</small>
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    <small className="text-muted d-block mb-2">{semPermissaoCliente ? 'Informe o nome do cliente:' : 'Ou, sem cadastro:'}</small>
                                    <div className="d-flex gap-2">
                                        <input className="form-control" placeholder="Nome" value={nomeCliente} onChange={e => setNomeCliente(e.target.value)} />
                                        <input className="form-control" placeholder="Telefone" value={telefoneCliente} onChange={e => setTelefoneCliente(e.target.value)} style={{ maxWidth: 150 }} />
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Itens */}
                    <div className="card">
                        <div className="card-body">
                            <h6 className="az-np-titulo">Itens {itens.length > 0 && <span className="text-muted fw-normal">({itens.reduce((s, i) => s + i.quantidade, 0)})</span>}</h6>
                            {itens.length === 0 ? (
                                <p className="text-muted small mb-0">Clique nos produtos ao lado para adicionar.</p>
                            ) : itens.map(i => (
                                <div key={i.chave} className="az-np-item">
                                    <div className="d-flex justify-content-between gap-2">
                                        <div className="flex-grow-1">
                                            <div className="fw-semibold">{i.produto.nome}{i.variacao ? ` · ${nomeVariacao(i.variacao)}` : ''}</div>
                                            {i.complementos.map(c => (
                                                <small key={c.id_complemento} className="d-block text-muted">+ {c.quantidade}x {c.nome}{num(c.preco_adicional) > 0 ? ` (${moeda(c.preco_adicional)})` : ''}</small>
                                            ))}
                                        </div>
                                        <span className="fw-semibold text-nowrap">{moeda(precoItem(i) * i.quantidade)}</span>
                                    </div>
                                    <div className="d-flex align-items-center gap-2 mt-2">
                                        <div className="az-np-qtd">
                                            <button type="button" onClick={() => mudarQtd(i.chave, -1)} aria-label="Diminuir">{i.quantidade === 1 ? <Trash2 size={14} /> : <Minus size={14} />}</button>
                                            <span>{i.quantidade}</span>
                                            <button type="button" onClick={() => mudarQtd(i.chave, 1)} aria-label="Aumentar"><Plus size={14} /></button>
                                        </div>
                                        <input
                                            className="form-control form-control-sm"
                                            placeholder="Observação (ex.: sem cebola)"
                                            value={i.observacao}
                                            onChange={e => setItens(prev => prev.map(x => x.chave === i.chave ? { ...x, observacao: e.target.value } : x))}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Entrega */}
                    <div className="card">
                        <div className="card-body">
                            <h6 className="az-np-titulo">Entrega</h6>
                            <div className="btn-group w-100 az-inicio-periodo mb-2">
                                <button type="button" className={`btn ${envio === 'RETIRADA' ? 'ativo' : ''}`} onClick={() => setEnvio('RETIRADA')}>Retirada na loja</button>
                                <button type="button" className={`btn ${envio === 'ENTREGA' ? 'ativo' : ''}`} onClick={() => setEnvio('ENTREGA')}>Entrega</button>
                            </div>
                            {envio === 'RETIRADA' && config?.envio && !config.envio.retirada_ativa && (
                                <small className="text-muted d-block">A retirada está desligada no site, mas você pode registrar por aqui.</small>
                            )}
                            {envio === 'ENTREGA' && (
                                <div className="az-np-endereco">
                                    <input className="form-control" placeholder="Rua" value={endereco.logradouro} onChange={e => setEndereco({ ...endereco, logradouro: e.target.value })} />
                                    <div className="d-flex gap-2">
                                        <input className="form-control" placeholder="Número" value={endereco.numero} onChange={e => setEndereco({ ...endereco, numero: e.target.value })} style={{ maxWidth: 110 }} />
                                        <input className="form-control" placeholder="Bairro" value={endereco.bairro} onChange={e => setEndereco({ ...endereco, bairro: e.target.value })} />
                                    </div>
                                    <input className="form-control" placeholder="Complemento / referência (opcional)" value={endereco.complemento} onChange={e => setEndereco({ ...endereco, complemento: e.target.value })} />
                                    <div className="d-flex gap-2">
                                        <input className="form-control" placeholder="Cidade" value={endereco.cidade} onChange={e => setEndereco({ ...endereco, cidade: e.target.value })} />
                                        <input className="form-control" placeholder="UF" maxLength={2} value={endereco.estado} onChange={e => setEndereco({ ...endereco, estado: e.target.value.toUpperCase() })} style={{ maxWidth: 70 }} />
                                        <input className="form-control" placeholder="CEP" value={endereco.cep} onChange={e => setEndereco({ ...endereco, cep: e.target.value })} style={{ maxWidth: 120 }} />
                                    </div>
                                    <div>
                                        <label className="form-label small mb-1">Frete</label>
                                        <input
                                            className="form-control"
                                            inputMode="decimal"
                                            placeholder={`Automático: ${moeda(freteAuto)}`}
                                            value={freteManual}
                                            onChange={e => setFreteManual(e.target.value)}
                                        />
                                        <small className="text-muted">
                                            {freteManual !== '' ? 'Valor digitado por você.' : config?.envio?.frete_gratis_acima_de > 0
                                                ? `Regra da loja: ${moeda(config.envio.custo_frete_local)}, grátis acima de ${moeda(config.envio.frete_gratis_acima_de)}.`
                                                : 'Regra de frete da loja.'}
                                        </small>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Finalizadora e total */}
                    <div className="card">
                        <div className="card-body">
                            <h6 className="az-np-titulo">Finalizadora</h6>
                            <select className="form-select mb-2" value={pagamento} onChange={e => setPagamento(e.target.value)} aria-label="Finalizadora">
                                {formas.map(f => <option key={f.codigo} value={f.codigo}>{f.nome}</option>)}
                            </select>
                            <Form.Check
                                type="switch"
                                id="np-pago"
                                label="O cliente já pagou"
                                checked={pago}
                                onChange={e => setPago(e.target.checked)}
                                className="mb-2"
                            />
                            <div className="d-flex gap-2 mb-3">
                                <div className="flex-grow-1">
                                    <label className="form-label small mb-1">Desconto (R$)</label>
                                    <input className="form-control" inputMode="decimal" placeholder="0,00" value={desconto} onChange={e => setDesconto(e.target.value)} />
                                </div>
                            </div>
                            <textarea className="form-control mb-3" rows={2} placeholder="Observação do pedido (opcional)" value={observacao} onChange={e => setObservacao(e.target.value)} />

                            <div className="az-np-totais">
                                <div><span>Produtos</span><span>{moeda(subtotal)}</span></div>
                                {descontoValor > 0 && <div><span>Desconto</span><span>− {moeda(descontoValor)}</span></div>}
                                {envio === 'ENTREGA' && <div><span>Frete</span><span>{freteManual === '' && !config?.envio ? 'Calculado ao criar' : frete > 0 ? moeda(frete) : 'Grátis'}</span></div>}
                                <div className="az-np-total"><span>Total</span><span>{moeda(total)}</span></div>
                            </div>

                            <button type="button" className="btn btn-primary w-100 mt-3" disabled={enviando || !itens.length} onClick={criarPedido}>
                                {enviando ? <Spinner size="sm" /> : `Criar pedido · ${moeda(total)}`}
                            </button>
                            <small className="text-muted d-block mt-2">
                                A nota fiscal não é emitida aqui. Se precisar, emita pelo pedido depois que o pagamento estiver confirmado.
                            </small>
                        </div>
                    </div>
                </div>
            </div>

            {/* ================= OPÇÕES DO PRODUTO ================= */}
            <Modal show={!!produtoOpcoes} onHide={() => setProdutoOpcoes(null)} centered>
                {produtoOpcoes && (
                    <>
                        <Modal.Header closeButton>
                            <Modal.Title>{produtoOpcoes.nome}</Modal.Title>
                        </Modal.Header>
                        <Modal.Body>
                            {(produtoOpcoes.produto_variacoes || []).filter(v => v.ativo !== false).length > 0 && (
                                <div className="mb-3">
                                    <label className="form-label fw-semibold">Variação</label>
                                    <select className="form-select" value={escolhaVariacao} onChange={e => setEscolhaVariacao(e.target.value)}>
                                        <option value="">Escolha…</option>
                                        {produtoOpcoes.produto_variacoes.filter(v => v.ativo !== false).map(v => (
                                            <option key={v.id_variacao} value={v.id_variacao}>
                                                {nomeVariacao(v)}{num(v.preco_adicional) > 0 ? ` (+ ${moeda(v.preco_adicional)})` : ''}{num(v.estoque) <= 0 ? ' · sem estoque' : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                            {(produtoOpcoes.grupos_complemento || []).map(g => (
                                <div key={g.id_grupo} className="mb-3">
                                    <div className="d-flex justify-content-between align-items-baseline mb-1">
                                        <span className="fw-semibold">{g.nome}</span>
                                        <small className="text-muted">
                                            {Number(g.minimo) > 0 ? `Obrigatório · ` : 'Opcional · '}
                                            {Number(g.maximo) === 1 ? 'escolha 1' : `até ${g.maximo}`}
                                        </small>
                                    </div>
                                    {(g.complementos || []).map(c => {
                                        const q = escolhaComps[c.id_complemento] || 0;
                                        return (
                                            <div key={c.id_complemento} className={`az-np-opcao ${q ? 'marcada' : ''}`}>
                                                <div className="flex-grow-1">
                                                    <div>{c.produto_add?.nome || 'Adicional'}</div>
                                                    <small className="text-muted">{num(c.preco_adicional) > 0 ? `+ ${moeda(c.preco_adicional)}` : 'Sem custo'}</small>
                                                </div>
                                                {Number(c.maximo || 1) > 1 ? (
                                                    <div className="az-np-qtd">
                                                        <button type="button" onClick={() => mudarComp(g, c, -1)} disabled={!q}><Minus size={14} /></button>
                                                        <span>{q}</span>
                                                        <button type="button" onClick={() => mudarComp(g, c, 1)}><Plus size={14} /></button>
                                                    </div>
                                                ) : (
                                                    <Form.Check
                                                        type={Number(g.maximo) === 1 ? 'radio' : 'checkbox'}
                                                        name={`grupo-${g.id_grupo}`}
                                                        checked={q > 0}
                                                        onChange={() => mudarComp(g, c, q ? -1 : 1)}
                                                        aria-label={c.produto_add?.nome}
                                                    />
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ))}
                            {errosOpcoes.length > 0 && <small className="text-muted d-block">{errosOpcoes[0]}</small>}
                        </Modal.Body>
                        <Modal.Footer>
                            <button type="button" className="btn btn-outline-secondary" onClick={() => setProdutoOpcoes(null)}>Cancelar</button>
                            <button type="button" className="btn btn-primary" disabled={errosOpcoes.length > 0} onClick={confirmarOpcoes}>Adicionar ao pedido</button>
                        </Modal.Footer>
                    </>
                )}
            </Modal>
        </PaginaPadrao>
    );
};

export default NovoPedidoPage;
