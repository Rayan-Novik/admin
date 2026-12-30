import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Form, Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';
import PageContainer from '../../components/ui/PageContainer';
import AnuncioVisual from '../../components/anuncios/AnuncioVisual';

/*
 * Gestão SaaS > Anúncios no Início
 * A Azun escreve avisos e propagandas que aparecem no Início do painel das lojas:
 * faixa (banner), cartão ou popup, com botões, imagem, cor e público por plano.
 */

const TIPOS = [
    { id: 'banner', nome: 'Faixa', icone: 'bi-layout-text-window', ajuda: 'Faixa larga no topo do Início.' },
    { id: 'card', nome: 'Cartão', icone: 'bi-card-text', ajuda: 'Cartão ao lado dos outros, abaixo das faixas.' },
    { id: 'popup', nome: 'Popup', icone: 'bi-window-stack', ajuda: 'Abre por cima quando a loja entra no Início. Aparece uma vez.' },
];
const CORES = [
    { id: 'olho', nome: 'Amarelo' },
    { id: 'arara', nome: 'Azul arara' },
    { id: 'anil', nome: 'Azul anil' },
    { id: 'papel', nome: 'Papel' },
    { id: 'ok', nome: 'Verde' },
    { id: 'erro', nome: 'Vermelho' },
];
const ATALHOS_LINK = [
    { link: '/admin/minha-fatura', nome: 'Minha assinatura' },
    { link: '/admin/aprender', nome: 'Aprenda a Azun' },
    { link: '/admin/pdv', nome: 'Frente de caixa' },
    { link: '/orders/novo', nome: 'Novo pedido' },
];

const ANIMACOES = [
    { id: 'nenhuma', nome: 'Sem animação', icone: 'bi-dash-circle', ajuda: 'O anúncio aparece parado.' },
    { id: 'palavras', nome: 'Palavras subindo', icone: 'bi-text-paragraph', ajuda: 'Cada palavra do título sobe por baixo, uma depois da outra (como no topo do site).' },
    { id: 'carimbo', nome: 'Carimbo', icone: 'bi-patch-check', ajuda: 'A etiqueta cai girando como um carimbo e o resto aparece em seguida.' },
    { id: 'lado', nome: 'Entra de lado', icone: 'bi-arrow-right-square', ajuda: 'O título desliza da esquerda e o texto vem atrás.' },
    { id: 'subir', nome: 'Sobe suave', icone: 'bi-arrow-up-square', ajuda: 'O anúncio inteiro aparece subindo devagar.' },
    { id: 'quique', nome: 'Pulo', icone: 'bi-lightning-charge', ajuda: 'O título cresce com um pulinho elástico. Bom para promoções.' },
    { id: 'letreiro', nome: 'Letreiro', icone: 'bi-arrow-left-right', ajuda: 'O título corre sem parar, como a faixa do site. Para quando o mouse passa por cima.' },
];

const VAZIO = {
    tipo: 'card', cor: 'olho', etiqueta: '', titulo: '', texto: '', imagem_url: '',
    botoes: [], planos: [], inicio: '', fim: '', ativo: true, ordem: 0, animacao: 'nenhuma',
};

// ISO -> valor de <input type="datetime-local"> no fuso do navegador
const paraInput = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const deInput = (v) => (v ? new Date(v).toISOString() : null);
const dataCurta = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');

const situacao = (a) => {
    const agora = Date.now();
    if (!a.ativo) return { id: 'off', nome: 'Desligado' };
    if (a.inicio && new Date(a.inicio).getTime() > agora) return { id: 'agendado', nome: `Começa ${dataCurta(a.inicio)}` };
    if (a.fim && new Date(a.fim).getTime() < agora) return { id: 'fim', nome: 'Encerrado' };
    return { id: 'no-ar', nome: 'No ar' };
};

const AnunciosPage = () => {
    const [lista, setLista] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [planos, setPlanos] = useState([]);
    const [editando, setEditando] = useState(null); // objeto do formulário
    const [salvando, setSalvando] = useState(false);
    const [apagando, setApagando] = useState(null);
    const [rever, setRever] = useState(0); // muda para tocar a animação da prévia de novo

    const carregar = async () => {
        setCarregando(true);
        try {
            const { data } = await api.get('/anuncios/saas');
            setLista(Array.isArray(data) ? data : []);
        } catch (e) {
            toast.error(e.response?.status === 404
                ? 'O servidor ainda não tem a parte de anúncios. Reinicie ou publique o backend.'
                : (e.response?.data?.message || 'Não foi possível carregar os anúncios.'));
        } finally {
            setCarregando(false);
        }
    };

    useEffect(() => {
        carregar();
        api.get('/tenants/saas/planos')
            .then(({ data }) => setPlanos((Array.isArray(data) ? data : []).map(p => p.nome).filter(Boolean)))
            .catch(() => setPlanos([]));
    }, []);

    const abrirNovo = () => setEditando({ ...VAZIO, botoes: [{ texto: 'Saiba mais', link: '', estilo: 'primario', nova_aba: false }] });
    const abrirEdicao = (a) => setEditando({ ...VAZIO, ...a, inicio: paraInput(a.inicio), fim: paraInput(a.fim), botoes: a.botoes || [], planos: a.planos || [] });

    const campo = (nome, valor) => setEditando(f => ({ ...f, [nome]: valor }));
    const campoBotao = (i, nome, valor) => setEditando(f => ({ ...f, botoes: f.botoes.map((b, j) => (j === i ? { ...b, [nome]: valor } : b)) }));
    const addBotao = () => setEditando(f => ({ ...f, botoes: [...f.botoes, { texto: '', link: '', estilo: f.botoes.length ? 'secundario' : 'primario', nova_aba: false }].slice(0, 3) }));
    const tirarBotao = (i) => setEditando(f => ({ ...f, botoes: f.botoes.filter((_, j) => j !== i) }));
    const marcarPlano = (nome) => setEditando(f => {
        const p = nome.toUpperCase();
        return { ...f, planos: f.planos.includes(p) ? f.planos.filter(x => x !== p) : [...f.planos, p] };
    });

    const linkValido = (l) => !l || /^(https?:\/\/|mailto:|tel:)/i.test(l) || (l.startsWith('/') && !l.startsWith('//'));
    const botaoComProblema = editando?.botoes.find(b => (b.texto && !b.link) || (!b.texto && b.link) || !linkValido(b.link));

    const salvar = async () => {
        if (!editando.titulo.trim() && !editando.texto.trim()) { toast.warn('Escreva um título ou um texto.'); return; }
        if (botaoComProblema) { toast.warn('Confira os botões: cada um precisa de texto e de um link que comece com https:// ou /.'); return; }
        if (editando.imagem_url && !/^https?:\/\//i.test(editando.imagem_url) && !editando.imagem_url.startsWith('/')) {
            toast.warn('O link da imagem precisa começar com https://'); return;
        }
        setSalvando(true);
        const corpo = { ...editando, inicio: deInput(editando.inicio), fim: deInput(editando.fim) };
        try {
            if (editando.id) await api.put(`/anuncios/saas/${editando.id}`, corpo);
            else await api.post('/anuncios/saas', corpo);
            toast.success(editando.id ? 'Anúncio atualizado.' : 'Anúncio criado.');
            setEditando(null);
            carregar();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Não foi possível salvar.');
        } finally {
            setSalvando(false);
        }
    };

    const alternar = async (a) => {
        try {
            await api.put(`/anuncios/saas/${a.id}`, { ...a, ativo: !a.ativo });
            toast.success(a.ativo ? 'Anúncio desligado.' : 'Anúncio ligado.');
            carregar();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Não foi possível mudar.');
        }
    };

    const confirmarApagar = async () => {
        try {
            await api.delete(`/anuncios/saas/${apagando.id}`);
            toast.success('Anúncio apagado.');
            setApagando(null);
            carregar();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Não foi possível apagar.');
        }
    };

    const noAr = useMemo(() => lista.filter(a => situacao(a).id === 'no-ar').length, [lista]);

    const header = (
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
            <div>
                <h4 className="fw-bold mb-1">Anúncios no Início</h4>
                <p className="text-muted mb-0">Avisos e propagandas da Azun que aparecem no Início do painel das lojas.</p>
            </div>
            <button type="button" className="btn btn-primary" onClick={abrirNovo}>
                <i className="bi bi-plus-lg me-1"></i> Novo anúncio
            </button>
        </div>
    );

    return (
        <PageContainer header={header}>
            <div className="az-forn-kpis mb-4">
                <div className="az-forn-kpi"><span className="az-forn-kpi-icone"><i className="bi bi-megaphone"></i></span><span><span className="az-forn-kpi-rotulo">Anúncios</span><span className="az-forn-kpi-valor">{lista.length}</span></span></div>
                <div className="az-forn-kpi"><span className="az-forn-kpi-icone"><i className="bi bi-broadcast"></i></span><span><span className="az-forn-kpi-rotulo">No ar agora</span><span className="az-forn-kpi-valor">{noAr}</span></span></div>
                <div className="az-forn-kpi"><span className="az-forn-kpi-icone"><i className="bi bi-window-stack"></i></span><span><span className="az-forn-kpi-rotulo">Popups</span><span className="az-forn-kpi-valor">{lista.filter(a => a.tipo === 'popup').length}</span></span></div>
            </div>

            {carregando ? (
                <div className="text-center py-5"><Spinner /></div>
            ) : lista.length === 0 ? (
                <div className="az-anuncios-vazio">
                    <i className="bi bi-megaphone"></i>
                    <h5>Nenhum anúncio ainda</h5>
                    <p>Crie uma faixa, um cartão ou um popup. Ele aparece no Início de todas as lojas, ou só das lojas de alguns planos.</p>
                    <button type="button" className="btn btn-warning btn-lg" onClick={abrirNovo}>Criar o primeiro anúncio</button>
                </div>
            ) : (
                <div className="az-anuncios-lista">
                    {lista.map(a => {
                        const s = situacao(a);
                        const tipo = TIPOS.find(t => t.id === a.tipo);
                        return (
                            <div key={a.id} className="az-anuncios-item">
                                <div className="az-anuncios-item__topo">
                                    <span className="az-anuncios-tipo"><i className={`bi ${tipo?.icone}`}></i> {tipo?.nome}</span>
                                    <span className={`az-anuncios-situacao is-${s.id}`}>{s.nome}</span>
                                </div>
                                <div className="az-anuncios-item__previa">
                                    <AnuncioVisual anuncio={a} preview />
                                </div>
                                <div className="az-anuncios-item__info">
                                    <span><i className="bi bi-people me-1"></i>{a.planos?.length ? `Planos: ${a.planos.join(', ')}` : 'Todas as lojas'}</span>
                                    {a.fim && <span><i className="bi bi-calendar-x me-1"></i>Até {dataCurta(a.fim)}</span>}
                                </div>
                                <div className="az-anuncios-item__acoes">
                                    <button type="button" className="btn btn-primary btn-sm" onClick={() => abrirEdicao(a)}><i className="bi bi-pencil me-1"></i>Editar</button>
                                    <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => alternar(a)}>
                                        <i className={`bi ${a.ativo ? 'bi-pause-fill' : 'bi-play-fill'} me-1`}></i>{a.ativo ? 'Desligar' : 'Ligar'}
                                    </button>
                                    <button type="button" className="btn btn-outline-danger btn-sm ms-auto" onClick={() => setApagando(a)} title="Apagar"><i className="bi bi-trash"></i></button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* ================= EDITOR ================= */}
            <Modal show={!!editando} onHide={() => !salvando && setEditando(null)} size="xl" centered scrollable>
                {editando && (
                    <>
                        <Modal.Header closeButton>
                            <Modal.Title>{editando.id ? 'Editar anúncio' : 'Novo anúncio'}</Modal.Title>
                        </Modal.Header>
                        <Modal.Body>
                            <div className="az-anuncio-editor">
                                <div className="az-anuncio-editor__form">
                                    <Form.Label className="fw-bold">Formato</Form.Label>
                                    <div className="az-anuncio-escolha mb-1">
                                        {TIPOS.map(t => (
                                            <button key={t.id} type="button" className={`az-anuncio-escolha__op ${editando.tipo === t.id ? 'is-on' : ''}`} onClick={() => campo('tipo', t.id)}>
                                                <i className={`bi ${t.icone}`}></i>{t.nome}
                                            </button>
                                        ))}
                                    </div>
                                    <p className="small text-muted mb-3">{TIPOS.find(t => t.id === editando.tipo)?.ajuda}</p>

                                    <Form.Label className="fw-bold">Cor</Form.Label>
                                    <div className="az-anuncio-cores mb-3">
                                        {CORES.map(c => (
                                            <button key={c.id} type="button" title={c.nome} aria-label={c.nome}
                                                className={`az-anuncio-cor az-anuncio-cor--${c.id} ${editando.cor === c.id ? 'is-on' : ''}`}
                                                onClick={() => campo('cor', c.id)} />
                                        ))}
                                    </div>

                                    <Form.Label className="fw-bold">Animação do texto</Form.Label>
                                    <div className="az-anuncio-anims">
                                        {ANIMACOES.map(a => (
                                            <button key={a.id} type="button" className={`az-anuncio-anim ${(editando.animacao || 'nenhuma') === a.id ? 'is-on' : ''}`}
                                                onClick={() => { campo('animacao', a.id); setRever(r => r + 1); }}>
                                                <i className={`bi ${a.icone}`}></i>{a.nome}
                                            </button>
                                        ))}
                                    </div>
                                    <p className="small text-muted mt-1 mb-3">{ANIMACOES.find(a => a.id === (editando.animacao || 'nenhuma'))?.ajuda} Quem desativa animações no aparelho vê o anúncio parado.</p>

                                    <div className="row g-2">
                                        <div className="col-sm-4">
                                            <Form.Label className="fw-bold">Etiqueta</Form.Label>
                                            <Form.Control value={editando.etiqueta} maxLength={30} placeholder="Novidade" onChange={e => campo('etiqueta', e.target.value)} />
                                        </div>
                                        <div className="col-sm-8">
                                            <Form.Label className="fw-bold">Título</Form.Label>
                                            <Form.Control value={editando.titulo} maxLength={120} placeholder="Ex.: Integração com o iFood chegou" onChange={e => campo('titulo', e.target.value)} />
                                        </div>
                                    </div>

                                    <Form.Label className="fw-bold mt-3">Texto</Form.Label>
                                    <Form.Control as="textarea" rows={3} value={editando.texto} maxLength={1200} placeholder="Explique em poucas linhas. Pode pular linha." onChange={e => campo('texto', e.target.value)} />
                                    <div className="small text-muted text-end">{editando.texto.length}/1200</div>

                                    <Form.Label className="fw-bold mt-2">Imagem (opcional)</Form.Label>
                                    <Form.Control value={editando.imagem_url} placeholder="https://… link de uma imagem" onChange={e => campo('imagem_url', e.target.value)} />

                                    <div className="d-flex align-items-center justify-content-between mt-3 mb-2">
                                        <Form.Label className="fw-bold m-0">Botões ({editando.botoes.length}/3)</Form.Label>
                                        <button type="button" className="btn btn-outline-dark btn-sm" disabled={editando.botoes.length >= 3} onClick={addBotao}>
                                            <i className="bi bi-plus-lg me-1"></i>Botão
                                        </button>
                                    </div>
                                    {editando.botoes.map((b, i) => (
                                        <div key={i} className="az-anuncio-botao-ed">
                                            <div className="row g-2">
                                                <div className="col-sm-5">
                                                    <Form.Control size="sm" value={b.texto} maxLength={40} placeholder="Texto do botão" onChange={e => campoBotao(i, 'texto', e.target.value)} />
                                                </div>
                                                <div className="col-sm-7">
                                                    <Form.Control size="sm" list="az-anuncio-links" value={b.link} placeholder="https://… ou /admin/…"
                                                        isInvalid={!linkValido(b.link)} onChange={e => campoBotao(i, 'link', e.target.value.trim())} />
                                                </div>
                                            </div>
                                            <div className="d-flex flex-wrap align-items-center gap-3 mt-2">
                                                <Form.Select size="sm" style={{ maxWidth: 170 }} value={b.estilo} onChange={e => campoBotao(i, 'estilo', e.target.value)}>
                                                    <option value="primario">Botão cheio</option>
                                                    <option value="secundario">Botão vazado</option>
                                                </Form.Select>
                                                <Form.Check type="switch" id={`nova-aba-${i}`} label="Abrir em nova aba" checked={!!b.nova_aba} onChange={e => campoBotao(i, 'nova_aba', e.target.checked)} />
                                                <button type="button" className="btn btn-outline-danger btn-sm ms-auto" onClick={() => tirarBotao(i)} title="Tirar botão"><i className="bi bi-trash"></i></button>
                                            </div>
                                        </div>
                                    ))}
                                    <datalist id="az-anuncio-links">
                                        {ATALHOS_LINK.map(l => <option key={l.link} value={l.link}>{l.nome}</option>)}
                                    </datalist>

                                    <Form.Label className="fw-bold mt-3">Quem vê</Form.Label>
                                    <div className="az-anuncio-planos">
                                        <button type="button" className={`az-anuncio-chip ${editando.planos.length === 0 ? 'is-on' : ''}`} onClick={() => campo('planos', [])}>Todas as lojas</button>
                                        {planos.map(p => (
                                            <button key={p} type="button" className={`az-anuncio-chip ${editando.planos.includes(p.toUpperCase()) ? 'is-on' : ''}`} onClick={() => marcarPlano(p)}>{p}</button>
                                        ))}
                                    </div>
                                    <p className="small text-muted mt-1 mb-3">Marque planos para mostrar só para as lojas deles.</p>

                                    <div className="row g-2">
                                        <div className="col-sm-6">
                                            <Form.Label className="fw-bold">Começa em (opcional)</Form.Label>
                                            <Form.Control type="datetime-local" value={editando.inicio} onChange={e => campo('inicio', e.target.value)} />
                                        </div>
                                        <div className="col-sm-6">
                                            <Form.Label className="fw-bold">Termina em (opcional)</Form.Label>
                                            <Form.Control type="datetime-local" value={editando.fim} onChange={e => campo('fim', e.target.value)} />
                                        </div>
                                    </div>

                                    <div className="d-flex flex-wrap align-items-center gap-4 mt-3">
                                        <Form.Check type="switch" id="anuncio-ativo" label="No ar" checked={editando.ativo} onChange={e => campo('ativo', e.target.checked)} />
                                        <div className="d-flex align-items-center gap-2">
                                            <Form.Label className="fw-bold m-0">Ordem</Form.Label>
                                            <Form.Control type="number" style={{ width: 90 }} value={editando.ordem} onChange={e => campo('ordem', e.target.value)} />
                                        </div>
                                    </div>
                                </div>

                                <div className="az-anuncio-editor__previa">
                                    <div className="az-anuncio-editor__rotulo">
                                        <span><i className="bi bi-eye me-1"></i>Como a loja vai ver</span>
                                        {(editando.animacao || 'nenhuma') !== 'nenhuma' && (
                                            <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => setRever(r => r + 1)}>
                                                <i className="bi bi-arrow-repeat me-1"></i>Ver de novo
                                            </button>
                                        )}
                                    </div>
                                    {editando.tipo === 'popup' ? (
                                        <div className="az-anuncio-previa-popup">
                                            <div className="az-anuncio-previa-popup__head">
                                                <span>{editando.etiqueta || 'Novidade'}</span><i className="bi bi-x-lg"></i>
                                            </div>
                                            <AnuncioVisual key={rever} anuncio={{ ...editando, etiqueta: '' }} preview />
                                        </div>
                                    ) : (
                                        <AnuncioVisual key={rever} anuncio={editando} preview />
                                    )}
                                </div>
                            </div>
                        </Modal.Body>
                        <Modal.Footer>
                            <button type="button" className="btn btn-outline-dark" onClick={() => setEditando(null)} disabled={salvando}>Cancelar</button>
                            <button type="button" className="btn btn-warning" onClick={salvar} disabled={salvando}>
                                {salvando ? <Spinner size="sm" /> : (editando.id ? 'Salvar mudanças' : 'Publicar anúncio')}
                            </button>
                        </Modal.Footer>
                    </>
                )}
            </Modal>

            {/* ================= APAGAR ================= */}
            <Modal show={!!apagando} onHide={() => setApagando(null)} centered>
                <Modal.Header closeButton className="bg-danger">
                    <Modal.Title>Apagar anúncio</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    O anúncio <strong>{apagando?.titulo || 'sem título'}</strong> sai do Início de todas as lojas. Isso não tem volta.
                </Modal.Body>
                <Modal.Footer>
                    <button type="button" className="btn btn-outline-dark" onClick={() => setApagando(null)}>Cancelar</button>
                    <button type="button" className="btn btn-danger" onClick={confirmarApagar}>Apagar</button>
                </Modal.Footer>
            </Modal>
        </PageContainer>
    );
};

export default AnunciosPage;
