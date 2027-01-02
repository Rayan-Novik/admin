import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Form, Spinner, ProgressBar } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { Navigate, useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import PageContainer from '../../components/ui/PageContainer';

/*
 * Gestão SaaS > Marketing
 * Funil de vendas da Azun, contatos (importação CSV), disparos de WhatsApp
 * (número próprio de marketing, pelo Zapo) e posts no Facebook e Instagram.
 * Só a loja master vê.
 */

const BASE = '/saas-marketing';

const ETAPAS = [
    { id: 'NOVO', nome: 'Novo lead', icone: 'bi-person-plus', cor: 'anil' },
    { id: 'EM_CONVERSA', nome: 'Em conversa', icone: 'bi-chat-dots', cor: 'arara' },
    { id: 'DEMONSTRACAO', nome: 'Demonstração', icone: 'bi-display', cor: 'olho' },
    { id: 'PROPOSTA', nome: 'Proposta', icone: 'bi-file-earmark-text', cor: 'olho' },
    { id: 'FECHADO', nome: 'Fechado', icone: 'bi-trophy', cor: 'ok' },
    { id: 'PERDIDO', nome: 'Perdido', icone: 'bi-x-circle', cor: 'erro' },
];
const nomeEtapa = (id) => ETAPAS.find((e) => e.id === id)?.nome || id;

const ORIGENS = { IMPORTACAO: 'Lista importada', META: 'Anúncio Meta', WHATSAPP: 'WhatsApp', MANUAL: 'Cadastro manual' };
const ICONE_ORIGEM = { IMPORTACAO: 'bi-file-earmark-spreadsheet', META: 'bi-facebook', WHATSAPP: 'bi-whatsapp', MANUAL: 'bi-pencil' };

const STATUS_CAMPANHA = {
    RASCUNHO: { nome: 'Pronta para enviar', cls: 'papel' },
    AGENDADA: { nome: 'Agendada', cls: 'anil' },
    ENVIANDO: { nome: 'Enviando', cls: 'ok' },
    PAUSADA: { nome: 'Pausada', cls: 'olho' },
    CONCLUIDA: { nome: 'Concluída', cls: 'papel' },
};
const STATUS_POST = {
    RASCUNHO: { nome: 'Rascunho', cls: 'papel' },
    AGENDADO: { nome: 'Agendado', cls: 'anil' },
    PUBLICANDO: { nome: 'Publicando', cls: 'olho' },
    PUBLICADO: { nome: 'Publicado', cls: 'ok' },
    PARCIAL: { nome: 'Publicado em parte', cls: 'olho' },
    ERRO: { nome: 'Não publicou', cls: 'erro' },
};

const fone = (t) => {
    const d = String(t || '');
    const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
    return m ? `(${m[1]}) ${m[2]}-${m[3]}` : d;
};
const dataCurta = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
const deInput = (v) => (v ? new Date(v).toISOString() : null);
const msgErro = (e, padrao) => e?.response?.data?.message || padrao;

// Lê só o começo do CSV para mostrar a prévia antes de importar
const previaCsv = (texto) => {
    const linhas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
    if (!linhas.length) return null;
    const sep = (linhas[0].match(/;/g) || []).length >= (linhas[0].match(/,/g) || []).length ? ';' : ',';
    const cab = linhas[0].split(sep).map((s) => s.trim());
    return { cab, linhas: linhas.slice(1, 6).map((l) => l.split(sep).map((s) => s.trim())), total: linhas.length - 1 };
};

const Kpi = ({ icone, rotulo, valor }) => (
    <div className="az-forn-kpi">
        <span className="az-forn-kpi-icone"><i className={`bi ${icone}`}></i></span>
        <span><span className="az-forn-kpi-rotulo">{rotulo}</span><span className="az-forn-kpi-valor">{valor}</span></span>
    </div>
);

const Selo = ({ cls, children }) => <span className={`az-mkt-selo is-${cls}`}>{children}</span>;

// =============================================================================
// Funil (quadro com etapas)
// =============================================================================
const Funil = ({ etiquetas, abrirContato, versao }) => {
    const [colunas, setColunas] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [busca, setBusca] = useState('');
    const [etiqueta, setEtiqueta] = useState('');
    const arrastando = useRef(null);
    const [alvo, setAlvo] = useState(null);

    const carregar = useCallback(async () => {
        setCarregando(true);
        try {
            const { data } = await api.get(`${BASE}/funil`, { params: { busca: busca || undefined, etiqueta: etiqueta || undefined } });
            setColunas(data.colunas || []);
        } catch (e) { toast.error(msgErro(e, 'Não consegui carregar o funil.')); }
        setCarregando(false);
    }, [busca, etiqueta]);

    useEffect(() => { const t = setTimeout(carregar, 300); return () => clearTimeout(t); }, [carregar, versao]);

    const mover = async (contato, etapa) => {
        if (!contato || contato.etapa === etapa) return;
        setColunas((cols) => cols.map((c) => {
            if (c.etapa === contato.etapa) return { ...c, total: c.total - 1, itens: c.itens.filter((i) => i.id !== contato.id) };
            if (c.etapa === etapa) return { ...c, total: c.total + 1, itens: [{ ...contato, etapa }, ...c.itens] };
            return c;
        }));
        try { await api.patch(`${BASE}/contatos/${contato.id}`, { etapa }); } catch (e) { toast.error(msgErro(e, 'Não consegui mover.')); carregar(); }
    };

    return (
        <>
            <div className="az-mkt-filtros">
                <div className="az-mkt-busca"><i className="bi bi-search"></i><input className="form-control" placeholder="Buscar por nome, empresa ou número" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
                <Form.Select value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} style={{ maxWidth: 220 }}>
                    <option value="">Todas as etiquetas</option>
                    {etiquetas.map((t) => <option key={t} value={t}>{t}</option>)}
                </Form.Select>
                <span className="text-muted small ms-auto"><i className="bi bi-arrows-move me-1"></i>Arraste o cartão para mudar de etapa</span>
            </div>
            {carregando && !colunas.length ? <div className="text-center py-5"><Spinner /></div> : (
                <div className="az-mkt-quadro">
                    {ETAPAS.map((et) => {
                        const col = colunas.find((c) => c.etapa === et.id) || { total: 0, itens: [] };
                        return (
                            <div
                                key={et.id}
                                className={`az-mkt-coluna is-${et.cor} ${alvo === et.id ? 'is-alvo' : ''}`}
                                onDragOver={(e) => { e.preventDefault(); setAlvo(et.id); }}
                                onDragLeave={() => setAlvo((a) => (a === et.id ? null : a))}
                                onDrop={(e) => { e.preventDefault(); setAlvo(null); mover(arrastando.current, et.id); arrastando.current = null; }}
                            >
                                <div className="az-mkt-coluna__topo"><span><i className={`bi ${et.icone} me-1`}></i>{et.nome}</span><span className="az-mkt-coluna__n">{col.total}</span></div>
                                <div className="az-mkt-coluna__lista">
                                    {col.itens.map((c) => (
                                        <button
                                            type="button"
                                            key={c.id}
                                            draggable
                                            onDragStart={() => { arrastando.current = c; }}
                                            onClick={() => abrirContato(c)}
                                            className={`az-mkt-cartao ${c.optout ? 'is-optout' : ''}`}
                                        >
                                            <strong>{c.nome || fone(c.telefone)}</strong>
                                            {c.nome && <span className="az-mkt-cartao__fone">{fone(c.telefone)}</span>}
                                            {c.empresa && <span className="az-mkt-cartao__emp"><i className="bi bi-shop me-1"></i>{c.empresa}</span>}
                                            <span className="az-mkt-cartao__rodape">
                                                <span title={ORIGENS[c.origem]}><i className={`bi ${ICONE_ORIGEM[c.origem] || 'bi-dot'}`}></i></span>
                                                {c.optout && <span className="az-mkt-cartao__sair">Pediu para sair</span>}
                                                {c.ultima_interacao && <span className="ms-auto">{dataCurta(c.ultima_interacao)}</span>}
                                            </span>
                                        </button>
                                    ))}
                                    {col.total > col.itens.length && <span className="az-mkt-coluna__mais">+ {col.total - col.itens.length} na aba Contatos</span>}
                                    {!col.itens.length && <span className="az-mkt-coluna__vazio">Nenhum contato</span>}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </>
    );
};

// =============================================================================
// Contatos (importar CSV + lista)
// =============================================================================
const Contatos = ({ etiquetas, abrirContato, versao, aoMudar }) => {
    const [arquivo, setArquivo] = useState(null);
    const [previa, setPrevia] = useState(null);
    const [consent, setConsent] = useState(false);
    const [etiquetaImp, setEtiquetaImp] = useState('');
    const [importando, setImportando] = useState(false);
    const [resultado, setResultado] = useState(null);
    const inputRef = useRef(null);

    const [filtro, setFiltro] = useState({ busca: '', etapa: '', origem: '', optout: '', etiqueta: '' });
    const [pagina, setPagina] = useState(1);
    const [dados, setDados] = useState({ total: 0, itens: [], por: 50 });
    const [carregando, setCarregando] = useState(true);
    const [novo, setNovo] = useState(null);

    const carregar = useCallback(async () => {
        setCarregando(true);
        try {
            const params = Object.fromEntries(Object.entries({ ...filtro, pagina }).filter(([, v]) => v !== ''));
            const { data } = await api.get(`${BASE}/contatos`, { params });
            setDados(data);
        } catch (e) { toast.error(msgErro(e, 'Não consegui carregar os contatos.')); }
        setCarregando(false);
    }, [filtro, pagina]);
    useEffect(() => { const t = setTimeout(carregar, 300); return () => clearTimeout(t); }, [carregar, versao]);

    const escolher = (f) => {
        setResultado(null);
        setArquivo(f || null);
        setPrevia(null);
        if (!f) return;
        const r = new FileReader();
        r.onload = () => setPrevia(previaCsv(String(r.result || '')));
        r.readAsText(f, 'utf-8');
    };

    const importar = async () => {
        if (!arquivo || !consent) return;
        setImportando(true);
        try {
            const fd = new FormData();
            fd.append('arquivo', arquivo);
            fd.append('consentimento', 'true');
            if (etiquetaImp.trim()) fd.append('etiqueta', etiquetaImp.trim());
            const { data } = await api.post(`${BASE}/contatos/importar`, fd);
            setResultado(data);
            toast.success(`${data.novos} novos e ${data.atualizados} atualizados.`);
            setArquivo(null); setPrevia(null); setConsent(false); setEtiquetaImp('');
            if (inputRef.current) inputRef.current.value = '';
            aoMudar();
        } catch (e) { toast.error(msgErro(e, 'Não consegui importar.')); }
        setImportando(false);
    };

    const baixarModelo = async () => {
        try {
            const { data } = await api.get(`${BASE}/contatos/modelo.csv`, { responseType: 'blob' });
            const url = URL.createObjectURL(data);
            const a = document.createElement('a'); a.href = url; a.download = 'modelo-contatos.csv'; a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (_) { toast.error('Não consegui baixar o modelo.'); }
    };

    const salvarNovo = async () => {
        try {
            await api.post(`${BASE}/contatos`, novo);
            toast.success('Contato cadastrado.');
            setNovo(null); aoMudar();
        } catch (e) { toast.error(msgErro(e, 'Não consegui cadastrar.')); }
    };

    const paginas = Math.max(1, Math.ceil(dados.total / (dados.por || 50)));
    const mudar = (k, v) => { setPagina(1); setFiltro((f) => ({ ...f, [k]: v })); };

    return (
        <>
            <div className="az-mkt-bloco mb-4">
                <div className="az-mkt-bloco__titulo">
                    <h5><i className="bi bi-upload me-2"></i>Importar lista de contatos</h5>
                    <button type="button" className="btn btn-link btn-sm" onClick={baixarModelo}><i className="bi bi-download me-1"></i>Baixar modelo CSV</button>
                </div>
                <p className="text-muted small mb-3">
                    Arquivo CSV separado por ponto e vírgula, com as colunas: ID; Nome; Número; Email; CPF; Data Nascimento; Primeiro Nome; Último Nome; Empresa; Carteira; Etiquetas.
                    Só o Número é obrigatório. Números repetidos atualizam o contato que já existe.
                </p>
                <div className="az-mkt-import">
                    <input ref={inputRef} type="file" accept=".csv,text/csv" className="form-control" onChange={(e) => escolher(e.target.files?.[0])} />
                    <input className="form-control" placeholder="Etiqueta para esta lista (opcional)" value={etiquetaImp} onChange={(e) => setEtiquetaImp(e.target.value)} maxLength={60} />
                </div>
                {previa && (
                    <div className="az-mkt-previa">
                        <div className="small fw-bold mb-1">Prévia: {previa.total} {previa.total === 1 ? 'linha' : 'linhas'} no arquivo</div>
                        <div className="table-responsive">
                            <table className="table table-sm mb-0">
                                <thead><tr>{previa.cab.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>
                                <tbody>{previa.linhas.map((l, i) => <tr key={i}>{previa.cab.map((_, j) => <td key={j}>{l[j]}</td>)}</tr>)}</tbody>
                            </table>
                        </div>
                    </div>
                )}
                <Form.Check
                    className="mt-3"
                    id="mkt-consent"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    label="Confirmo que esses contatos autorizaram receber mensagens da Azun (LGPD). Quem responder SAIR é tirado da lista sozinho."
                />
                <button type="button" className="btn btn-primary mt-3" disabled={!arquivo || !consent || importando} onClick={importar}>
                    {importando ? <Spinner size="sm" className="me-2" /> : <i className="bi bi-check2 me-1"></i>}Importar contatos
                </button>
                {resultado && (
                    <div className="az-mkt-resultado mt-3">
                        <span><i className="bi bi-person-plus me-1"></i>{resultado.novos} novos</span>
                        <span><i className="bi bi-arrow-repeat me-1"></i>{resultado.atualizados} atualizados</span>
                        <span><i className="bi bi-slash-circle me-1"></i>{resultado.ignorados} ignorados</span>
                        {resultado.problemas?.length > 0 && (
                            <details className="w-100 mt-2">
                                <summary className="small">Ver linhas ignoradas</summary>
                                <ul className="small mb-0 mt-1">{resultado.problemas.map((p, i) => <li key={i}>Linha {p.linha}: {p.motivo}</li>)}</ul>
                            </details>
                        )}
                    </div>
                )}
            </div>

            <div className="az-mkt-filtros">
                <div className="az-mkt-busca"><i className="bi bi-search"></i><input className="form-control" placeholder="Buscar" value={filtro.busca} onChange={(e) => mudar('busca', e.target.value)} /></div>
                <Form.Select value={filtro.etapa} onChange={(e) => mudar('etapa', e.target.value)} style={{ maxWidth: 170 }}>
                    <option value="">Todas as etapas</option>
                    {ETAPAS.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
                </Form.Select>
                <Form.Select value={filtro.origem} onChange={(e) => mudar('origem', e.target.value)} style={{ maxWidth: 170 }}>
                    <option value="">Todas as origens</option>
                    {Object.entries(ORIGENS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Form.Select>
                <Form.Select value={filtro.etiqueta} onChange={(e) => mudar('etiqueta', e.target.value)} style={{ maxWidth: 170 }}>
                    <option value="">Todas as etiquetas</option>
                    {etiquetas.map((t) => <option key={t} value={t}>{t}</option>)}
                </Form.Select>
                <Form.Select value={filtro.optout} onChange={(e) => mudar('optout', e.target.value)} style={{ maxWidth: 190 }}>
                    <option value="">Todos</option>
                    <option value="false">Recebem mensagens</option>
                    <option value="true">Pediram para sair</option>
                </Form.Select>
                <button type="button" className="btn btn-outline-primary ms-auto" onClick={() => setNovo({ nome: '', telefone: '', empresa: '', etiquetas: '', etapa: 'NOVO' })}><i className="bi bi-plus-lg me-1"></i>Novo contato</button>
            </div>

            <div className="az-mkt-bloco p-0">
                {carregando ? <div className="text-center py-4"><Spinner /></div> : dados.itens.length === 0 ? (
                    <div className="text-center text-muted py-5">Nenhum contato. Importe uma lista acima.</div>
                ) : (
                    <div className="table-responsive">
                        <table className="table table-hover align-middle mb-0 az-mkt-tabela">
                            <thead><tr><th>Nome</th><th>WhatsApp</th><th>Empresa</th><th>Etapa</th><th>Origem</th><th>Etiquetas</th><th></th></tr></thead>
                            <tbody>
                                {dados.itens.map((c) => (
                                    <tr key={c.id} onClick={() => abrirContato(c)} style={{ cursor: 'pointer' }}>
                                        <td className="fw-semibold">{c.nome || '-'}</td>
                                        <td>{fone(c.telefone)}</td>
                                        <td>{c.empresa || '-'}</td>
                                        <td>{nomeEtapa(c.etapa)}</td>
                                        <td><i className={`bi ${ICONE_ORIGEM[c.origem]} me-1`}></i>{ORIGENS[c.origem]}</td>
                                        <td className="small">{c.etiquetas || ''}</td>
                                        <td>{c.optout && <Selo cls="erro">Saiu da lista</Selo>}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
            <div className="d-flex align-items-center gap-2 mt-3">
                <span className="text-muted small">{dados.total} contatos</span>
                <div className="ms-auto d-flex gap-2 align-items-center">
                    <button type="button" className="btn btn-outline-secondary btn-sm" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)}><i className="bi bi-chevron-left"></i></button>
                    <span className="small">Página {pagina} de {paginas}</span>
                    <button type="button" className="btn btn-outline-secondary btn-sm" disabled={pagina >= paginas} onClick={() => setPagina((p) => p + 1)}><i className="bi bi-chevron-right"></i></button>
                </div>
            </div>

            <Modal show={!!novo} onHide={() => setNovo(null)} centered>
                {novo && (
                    <>
                        <Modal.Header closeButton><Modal.Title>Novo contato</Modal.Title></Modal.Header>
                        <Modal.Body>
                            <Form.Label>WhatsApp (DDD + número)</Form.Label>
                            <Form.Control className="mb-2" value={novo.telefone} onChange={(e) => setNovo({ ...novo, telefone: e.target.value })} placeholder="(92) 99999-8888" />
                            <Form.Label>Nome</Form.Label>
                            <Form.Control className="mb-2" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
                            <Form.Label>Empresa</Form.Label>
                            <Form.Control className="mb-2" value={novo.empresa} onChange={(e) => setNovo({ ...novo, empresa: e.target.value })} />
                            <Form.Label>Etiquetas (separe por vírgula)</Form.Label>
                            <Form.Control className="mb-2" value={novo.etiquetas} onChange={(e) => setNovo({ ...novo, etiquetas: e.target.value })} />
                            <Form.Label>Etapa</Form.Label>
                            <Form.Select value={novo.etapa} onChange={(e) => setNovo({ ...novo, etapa: e.target.value })}>
                                {ETAPAS.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
                            </Form.Select>
                        </Modal.Body>
                        <Modal.Footer>
                            <button type="button" className="btn btn-light" onClick={() => setNovo(null)}>Cancelar</button>
                            <button type="button" className="btn btn-primary" onClick={salvarNovo}>Cadastrar</button>
                        </Modal.Footer>
                    </>
                )}
            </Modal>
        </>
    );
};

// =============================================================================
// Envio de imagem (JPG público no backend)
// =============================================================================
const EnviarImagem = ({ valor, aoMudar }) => {
    const [enviando, setEnviando] = useState(false);
    const enviar = async (f) => {
        if (!f) return;
        setEnviando(true);
        try {
            const fd = new FormData(); fd.append('imagem', f);
            const { data } = await api.post(`${BASE}/imagens`, fd);
            aoMudar(data.url);
        } catch (e) { toast.error(msgErro(e, 'Não consegui enviar a imagem.')); }
        setEnviando(false);
    };
    return (
        <div className="az-mkt-imagem">
            {valor ? (
                <div className="az-mkt-imagem__previa">
                    <img src={valor} alt="" />
                    <button type="button" className="btn btn-sm btn-light" onClick={() => aoMudar('')}><i className="bi bi-x-lg me-1"></i>Tirar imagem</button>
                </div>
            ) : (
                <label className="az-mkt-imagem__escolher">
                    {enviando ? <Spinner size="sm" /> : <i className="bi bi-image"></i>}
                    <span>{enviando ? 'Enviando...' : 'Escolher imagem (JPG ou PNG)'}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => enviar(e.target.files?.[0])} />
                </label>
            )}
        </div>
    );
};

// =============================================================================
// WhatsApp (Zapo) + campanhas
// =============================================================================
const CAMPANHA_VAZIA = { nome: '', mensagem: 'Oi {primeiro_nome}, tudo bem?\n\n', imagem_url: '', etapas: [], etiqueta: '', origem: '', intervalo_min_s: 20, intervalo_max_s: 60, limite_dia: 150, agendada_para: '' };

const WhatsApp = ({ etiquetas, aoMudar }) => {
    const [st, setSt] = useState(null);
    const [acao, setAcao] = useState(false);
    const [campanhas, setCampanhas] = useState([]);
    const [nova, setNova] = useState(null);
    const [previaTotal, setPreviaTotal] = useState(null);
    const [salvando, setSalvando] = useState(false);
    const [teste, setTeste] = useState('');
    const [envios, setEnvios] = useState(null);

    const carregarStatus = useCallback(async () => {
        try { const { data } = await api.get(`${BASE}/whatsapp/status`); setSt(data); } catch (_) {}
    }, []);
    const carregarCampanhas = useCallback(async () => {
        try { const { data } = await api.get(`${BASE}/campanhas`); setCampanhas(data); } catch (_) {}
    }, []);

    useEffect(() => {
        carregarStatus(); carregarCampanhas();
        const t = setInterval(() => { carregarStatus(); carregarCampanhas(); }, 4000);
        return () => clearInterval(t);
    }, [carregarStatus, carregarCampanhas]);

    const filtro = useMemo(() => (nova ? { etapas: nova.etapas, etiqueta: nova.etiqueta || undefined, origem: nova.origem || undefined } : null), [nova]);
    useEffect(() => {
        if (!filtro) return undefined;
        const t = setTimeout(async () => {
            try { const { data } = await api.post(`${BASE}/campanhas/previa`, { filtro }); setPreviaTotal(data.total); } catch (_) { setPreviaTotal(null); }
        }, 300);
        return () => clearTimeout(t);
    }, [filtro]);

    const conectar = async () => {
        setAcao(true);
        try { const { data } = await api.post(`${BASE}/whatsapp/conectar`); setSt((s) => ({ ...s, ...data })); } catch (e) { toast.error(msgErro(e, 'Não consegui conectar.')); }
        setAcao(false);
    };
    const desconectar = async (esquecer) => {
        if (esquecer && !window.confirm('Desligar este número do sistema? Para usar de novo, será preciso ler o QR Code.')) return;
        setAcao(true);
        try { const { data } = await api.post(`${BASE}/whatsapp/desconectar`, { esquecer }); setSt((s) => ({ ...s, ...data })); } catch (_) {}
        setAcao(false);
    };

    const enviarTeste = async () => {
        if (!teste.trim() || !nova?.mensagem.trim()) return;
        try {
            await api.post(`${BASE}/whatsapp/teste`, { telefone: teste, mensagem: nova.mensagem, imagem_url: nova.imagem_url || undefined });
            toast.success('Mensagem de teste enviada.');
        } catch (e) { toast.error(msgErro(e, 'Não consegui enviar o teste.')); }
    };

    const criar = async () => {
        setSalvando(true);
        try {
            await api.post(`${BASE}/campanhas`, { ...nova, filtro, agendada_para: deInput(nova.agendada_para) });
            toast.success('Campanha criada. Confira e clique em Enviar.');
            setNova(null); carregarCampanhas(); aoMudar();
        } catch (e) { toast.error(msgErro(e, 'Não consegui criar a campanha.')); }
        setSalvando(false);
    };

    const acaoCampanha = async (c, tipo) => {
        try {
            if (tipo === 'apagar') {
                if (!window.confirm(`Apagar a campanha "${c.nome}"?`)) return;
                await api.delete(`${BASE}/campanhas/${c.id}`);
            } else {
                await api.post(`${BASE}/campanhas/${c.id}/${tipo}`);
            }
            carregarCampanhas();
        } catch (e) { toast.error(msgErro(e, 'Não deu certo.')); }
    };

    const verEnvios = async (c) => {
        try { const { data } = await api.get(`${BASE}/campanhas/${c.id}/envios`); setEnvios({ campanha: c, itens: data }); } catch (_) {}
    };

    const inserir = (v) => setNova((n) => ({ ...n, mensagem: `${n.mensagem}${v}` }));
    const conectado = st?.status === 'conectado';

    return (
        <>
            <div className="az-mkt-grade">
                <div className="az-mkt-bloco">
                    <div className="az-mkt-bloco__titulo"><h5><i className="bi bi-whatsapp me-2"></i>Número de marketing</h5>
                        {st && <Selo cls={conectado ? 'ok' : st.status === 'aguardando_qr' ? 'olho' : 'erro'}>{conectado ? 'Conectado' : st.status === 'aguardando_qr' ? 'Esperando leitura do QR Code' : st.status === 'conectando' ? 'Conectando' : 'Desconectado'}</Selo>}
                    </div>
                    {conectado && <p className="mb-2">Número: <strong>{fone(st.numero)}</strong></p>}
                    {st?.status === 'aguardando_qr' && st.qr && (
                        <div className="az-mkt-qr">
                            <img src={st.qr} alt="QR Code do WhatsApp" />
                            <ol className="small mb-0">
                                <li>No celular do número de marketing, abra o WhatsApp.</li>
                                <li>Toque em Aparelhos conectados e depois em Conectar aparelho.</li>
                                <li>Aponte a câmera para este código.</li>
                            </ol>
                        </div>
                    )}
                    {st?.erro && <div className="alert alert-warning py-2 small">{st.erro}</div>}
                    <div className="d-flex gap-2 flex-wrap">
                        {!conectado && st?.status !== 'aguardando_qr' && st?.status !== 'conectando' && (
                            <button type="button" className="btn btn-success" disabled={acao} onClick={conectar}><i className="bi bi-qr-code me-1"></i>Conectar número</button>
                        )}
                        {(conectado || st?.status === 'aguardando_qr') && (
                            <button type="button" className="btn btn-outline-secondary" disabled={acao} onClick={() => desconectar(false)}><i className="bi bi-pause me-1"></i>Pausar conexão</button>
                        )}
                        {(conectado || st?.sessao_salva) && (
                            <button type="button" className="btn btn-outline-danger" disabled={acao} onClick={() => desconectar(true)}><i className="bi bi-box-arrow-right me-1"></i>Desligar número</button>
                        )}
                    </div>
                </div>
                <div className="az-mkt-bloco az-mkt-aviso">
                    <h6><i className="bi bi-shield-exclamation me-2"></i>Para não perder o número</h6>
                    <ul className="small mb-0">
                        <li>Use um número só para marketing, nunca o WhatsApp de atendimento das lojas.</li>
                        <li>O sistema envia uma mensagem por vez, com pausa de {20} a {60} segundos, das 8h às 20h.</li>
                        <li>Comece com poucos envios por dia (até 150) e aumente aos poucos.</li>
                        <li>Toda mensagem termina com "responda SAIR". Quem responde sai da lista na hora.</li>
                        <li>Mande só para quem conhece a Azun ou autorizou. Muitas denúncias bloqueiam o número.</li>
                    </ul>
                    {st && <p className="small mt-2 mb-0"><strong>{st.enviados_hoje}</strong> mensagens enviadas hoje. {st.dentro_do_horario ? 'Dentro do horário de envio.' : 'Fora do horário: os envios voltam às 8h.'}</p>}
                </div>
            </div>

            <div className="az-mkt-bloco__titulo mt-4 mb-2">
                <h5 className="mb-0"><i className="bi bi-send me-2"></i>Campanhas</h5>
                <button type="button" className="btn btn-primary" onClick={() => { setNova({ ...CAMPANHA_VAZIA }); setPreviaTotal(null); }}><i className="bi bi-plus-lg me-1"></i>Nova campanha</button>
            </div>
            {campanhas.length === 0 ? (
                <div className="az-mkt-bloco text-center text-muted py-4">Nenhuma campanha ainda.</div>
            ) : (
                <div className="az-mkt-campanhas">
                    {campanhas.map((c) => {
                        const s = STATUS_CAMPANHA[c.status] || { nome: c.status, cls: 'papel' };
                        const feitos = c.enviados + c.erros;
                        return (
                            <div key={c.id} className="az-mkt-bloco az-mkt-campanha">
                                <div className="d-flex align-items-start gap-2">
                                    <div className="flex-grow-1">
                                        <strong>{c.nome}</strong>
                                        <div className="small text-muted">{c.total} contatos · {c.intervalo_min_s} a {c.intervalo_max_s} s entre mensagens · até {c.limite_dia} por dia{c.agendada_para ? ` · começa ${dataCurta(c.agendada_para)}` : ''}</div>
                                    </div>
                                    <Selo cls={s.cls}>{s.nome}</Selo>
                                </div>
                                <p className="az-mkt-campanha__msg">{c.mensagem}</p>
                                <ProgressBar now={c.total ? (feitos / c.total) * 100 : 0} variant={c.erros ? 'warning' : 'success'} style={{ height: 8 }} />
                                <div className="small mt-1">{c.enviados} enviadas{c.erros ? `, ${c.erros} com erro` : ''} de {c.total}</div>
                                <div className="d-flex gap-2 mt-2 flex-wrap">
                                    {['RASCUNHO', 'PAUSADA'].includes(c.status) && <button type="button" className="btn btn-success btn-sm" onClick={() => acaoCampanha(c, 'iniciar')}><i className="bi bi-play-fill me-1"></i>{c.status === 'PAUSADA' ? 'Continuar' : 'Enviar'}</button>}
                                    {['ENVIANDO', 'AGENDADA'].includes(c.status) && <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => acaoCampanha(c, 'pausar')}><i className="bi bi-pause-fill me-1"></i>Pausar</button>}
                                    <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => verEnvios(c)}><i className="bi bi-list-check me-1"></i>Ver envios</button>
                                    {c.status !== 'ENVIANDO' && <button type="button" className="btn btn-outline-danger btn-sm ms-auto" onClick={() => acaoCampanha(c, 'apagar')}><i className="bi bi-trash"></i></button>}
                                </div>
                                {c.status === 'ENVIANDO' && !conectado && <div className="small text-danger mt-2"><i className="bi bi-exclamation-triangle me-1"></i>Parada: o WhatsApp de marketing está desconectado.</div>}
                            </div>
                        );
                    })}
                </div>
            )}

            <Modal show={!!nova} onHide={() => !salvando && setNova(null)} size="lg" centered scrollable>
                {nova && (
                    <>
                        <Modal.Header closeButton><Modal.Title>Nova campanha de WhatsApp</Modal.Title></Modal.Header>
                        <Modal.Body>
                            <Form.Label className="fw-bold">Nome da campanha</Form.Label>
                            <Form.Control className="mb-3" value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} placeholder="Ex.: Restaurantes de Manaus, janeiro" />

                            <Form.Label className="fw-bold">Para quem</Form.Label>
                            <div className="az-mkt-chips mb-2">
                                {ETAPAS.map((e) => {
                                    const on = nova.etapas.includes(e.id);
                                    return <button type="button" key={e.id} className={`az-mkt-chip ${on ? 'on' : ''}`} onClick={() => setNova({ ...nova, etapas: on ? nova.etapas.filter((x) => x !== e.id) : [...nova.etapas, e.id] })}>{e.nome}</button>;
                                })}
                            </div>
                            <div className="d-flex gap-2 mb-1 flex-wrap">
                                <Form.Select value={nova.etiqueta} onChange={(e) => setNova({ ...nova, etiqueta: e.target.value })} style={{ maxWidth: 240 }}>
                                    <option value="">Qualquer etiqueta</option>
                                    {etiquetas.map((t) => <option key={t} value={t}>{t}</option>)}
                                </Form.Select>
                                <Form.Select value={nova.origem} onChange={(e) => setNova({ ...nova, origem: e.target.value })} style={{ maxWidth: 240 }}>
                                    <option value="">Qualquer origem</option>
                                    {Object.entries(ORIGENS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                </Form.Select>
                            </div>
                            <p className="small text-muted mb-3">Sem etapa marcada, vai para todas. {previaTotal !== null && <strong className="text-dark">{previaTotal} contatos vão receber</strong>} (quem pediu para sair fica de fora).</p>

                            <Form.Label className="fw-bold">Mensagem</Form.Label>
                            <div className="d-flex gap-2 mb-1 flex-wrap">
                                <button type="button" className="btn btn-light btn-sm" onClick={() => inserir('{primeiro_nome}')}>+ Primeiro nome</button>
                                <button type="button" className="btn btn-light btn-sm" onClick={() => inserir('{nome}')}>+ Nome completo</button>
                                <button type="button" className="btn btn-light btn-sm" onClick={() => inserir('{empresa}')}>+ Empresa</button>
                            </div>
                            <Form.Control as="textarea" rows={6} value={nova.mensagem} onChange={(e) => setNova({ ...nova, mensagem: e.target.value })} maxLength={4000} />
                            <p className="small text-muted mt-1 mb-3">No fim de toda mensagem o sistema acrescenta: "Para não receber mais mensagens, responda SAIR."</p>

                            <Form.Label className="fw-bold">Imagem (opcional)</Form.Label>
                            <EnviarImagem valor={nova.imagem_url} aoMudar={(v) => setNova({ ...nova, imagem_url: v })} />

                            <div className="row g-2 mt-2">
                                <div className="col-6 col-md-3"><Form.Label className="small">Pausa mínima (s)</Form.Label><Form.Control type="number" min={15} value={nova.intervalo_min_s} onChange={(e) => setNova({ ...nova, intervalo_min_s: e.target.value })} /></div>
                                <div className="col-6 col-md-3"><Form.Label className="small">Pausa máxima (s)</Form.Label><Form.Control type="number" min={15} value={nova.intervalo_max_s} onChange={(e) => setNova({ ...nova, intervalo_max_s: e.target.value })} /></div>
                                <div className="col-6 col-md-3"><Form.Label className="small">Limite por dia</Form.Label><Form.Control type="number" min={1} max={1000} value={nova.limite_dia} onChange={(e) => setNova({ ...nova, limite_dia: e.target.value })} /></div>
                                <div className="col-6 col-md-3"><Form.Label className="small">Começar em (opcional)</Form.Label><Form.Control type="datetime-local" value={nova.agendada_para} onChange={(e) => setNova({ ...nova, agendada_para: e.target.value })} /></div>
                            </div>

                            <div className="az-mkt-teste mt-3">
                                <Form.Label className="small fw-bold mb-1">Mandar um teste antes (com nome de exemplo)</Form.Label>
                                <div className="d-flex gap-2">
                                    <Form.Control placeholder="Seu WhatsApp, com DDD" value={teste} onChange={(e) => setTeste(e.target.value)} />
                                    <button type="button" className="btn btn-outline-success text-nowrap" disabled={!conectado} onClick={enviarTeste}><i className="bi bi-send me-1"></i>Enviar teste</button>
                                </div>
                                {!conectado && <div className="small text-muted mt-1">Conecte o número de marketing para enviar o teste.</div>}
                            </div>
                        </Modal.Body>
                        <Modal.Footer>
                            <button type="button" className="btn btn-light" onClick={() => setNova(null)} disabled={salvando}>Cancelar</button>
                            <button type="button" className="btn btn-primary" onClick={criar} disabled={salvando || !nova.nome.trim() || !nova.mensagem.trim() || previaTotal === 0}>
                                {salvando && <Spinner size="sm" className="me-2" />}Criar campanha
                            </button>
                        </Modal.Footer>
                    </>
                )}
            </Modal>

            <Modal show={!!envios} onHide={() => setEnvios(null)} size="lg" centered scrollable>
                {envios && (
                    <>
                        <Modal.Header closeButton><Modal.Title>Envios: {envios.campanha.nome}</Modal.Title></Modal.Header>
                        <Modal.Body>
                            <table className="table table-sm">
                                <thead><tr><th>Contato</th><th>Situação</th><th>Quando</th></tr></thead>
                                <tbody>
                                    {envios.itens.map((e) => (
                                        <tr key={e.id}>
                                            <td>{e.contato?.nome || fone(e.contato?.telefone)}</td>
                                            <td>{{ PENDENTE: 'Na fila', ENVIADO: 'Enviada', ERRO: `Erro: ${e.erro || ''}`, PULADO: `Pulada: ${e.erro || ''}` }[e.status] || e.status}</td>
                                            <td className="small">{dataCurta(e.enviado_em)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {envios.itens.length >= 200 && <p className="small text-muted">Mostrando os 200 primeiros.</p>}
                        </Modal.Body>
                    </>
                )}
            </Modal>
        </>
    );
};

// =============================================================================
// Facebook e Instagram (Meta)
// =============================================================================
// =============================================================================
// Posts: gerar com IA e plano de publicações
// =============================================================================
const paraInput = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const diaSemana = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'sem data');

const GerarPostsIA = ({ aoMudar }) => {
    const [f, setF] = useState({ quantidade: 4, dias: 14, tema: '', agente: 'claude' });
    const [runner, setRunner] = useState(null);
    const [ultima, setUltima] = useState(null);
    const [enviando, setEnviando] = useState(false);
    const [verSaida, setVerSaida] = useState(false);
    const estavaRodando = useRef(false);
    const aoMudarRef = useRef(aoMudar);
    aoMudarRef.current = aoMudar;

    const carregar = useCallback(async () => {
        try {
            const { data } = await api.get(`${BASE}/ia/rodadas`);
            setRunner(data.runner);
            const r = data.rodadas.find((x) => x.tipo === 'posts') || null;
            setUltima(r);
            const rodando = r && ['PENDENTE', 'RODANDO'].includes(r.status);
            if (estavaRodando.current && !rodando) aoMudarRef.current();
            estavaRodando.current = !!rodando;
        } catch (_) { /* silencioso */ }
    }, []);
    useEffect(() => { carregar(); const t = setInterval(carregar, 8000); return () => clearInterval(t); }, [carregar]);

    const gerar = async () => {
        setEnviando(true);
        try {
            await api.post(`${BASE}/posts/gerar`, f);
            toast.success('Pedido enviado. A IA está montando os posts; eles aparecem no plano abaixo.');
            setF((x) => ({ ...x, tema: '' }));
            carregar();
        } catch (e) { toast.error(msgErro(e, 'Não consegui pedir os posts.')); }
        setEnviando(false);
    };
    const rodando = ultima && ['PENDENTE', 'RODANDO'].includes(ultima.status);
    const ST = { PENDENTE: ['Esperando o computador', 'olho'], RODANDO: ['Criando os posts', 'anil'], CONCLUIDA: ['Concluída', 'ok'], ERRO: ['Deu erro', 'erro'], CANCELADA: ['Cancelada', 'papel'] };

    return (
        <div className="az-mkt-bloco mb-3">
            <div className="az-mkt-bloco__titulo">
                <h5 className="mb-0"><i className="bi bi-stars me-2"></i>Gerar posts com IA</h5>
                {runner && <Selo cls={runner.ligado ? 'ok' : 'erro'}>{runner.ligado ? `Computador ligado: ${runner.computador || ''}` : 'Programa da IA desligado'}</Selo>}
            </div>
            <p className="small text-muted mb-2">A IA cria a imagem no visual da Azun, escreve a legenda e coloca cada post num dia do plano, sem repetir assunto.</p>
            {runner && !runner.ligado && (
                <div className="small az-mkt-aviso-ia mb-2">Para a IA trabalhar, deixe aberto no seu computador, na pasta www\www: <code>node "Motor de skills/bin/vendedor-ia.js"</code></div>
            )}
            <div className="row g-2 align-items-end">
                <div className="col-6 col-md-2"><Form.Label className="small mb-1">Quantos posts</Form.Label><Form.Control type="number" min={1} max={14} value={f.quantidade} onChange={(e) => setF({ ...f, quantidade: Number(e.target.value) })} /></div>
                <div className="col-6 col-md-2"><Form.Label className="small mb-1">Próximos dias</Form.Label><Form.Control type="number" min={1} max={60} value={f.dias} onChange={(e) => setF({ ...f, dias: Number(e.target.value) })} /></div>
                <div className="col-12 col-md-4"><Form.Label className="small mb-1">Tema ou pedido (opcional)</Form.Label><Form.Control maxLength={600} placeholder="Ex.: foco em restaurantes e delivery; lembrar da demonstração grátis" value={f.tema} onChange={(e) => setF({ ...f, tema: e.target.value })} /></div>
                <div className="col-6 col-md-2"><Form.Label className="small mb-1">IA</Form.Label>
                    <Form.Select value={f.agente} onChange={(e) => setF({ ...f, agente: e.target.value })}><option value="claude">Claude</option><option value="antigravity">Antigravity</option></Form.Select>
                </div>
                <div className="col-6 col-md-2">
                    <button type="button" className="btn btn-primary w-100" disabled={enviando || rodando || !runner?.ligado} onClick={gerar}>
                        {enviando || rodando ? <Spinner size="sm" className="me-1" /> : <i className="bi bi-magic me-1"></i>}Gerar posts
                    </button>
                </div>
            </div>
            {ultima && (
                <div className="az-mkt-rodada mt-3">
                    <div className="d-flex gap-2 align-items-center flex-wrap small">
                        <Selo cls={(ST[ultima.status] || [])[1] || 'papel'}>{(ST[ultima.status] || [ultima.status])[0]}</Selo>
                        <span className="text-muted">Último pedido: {dataCurta(ultima.pedido_em)} · {ultima.agente === 'claude' ? 'Claude' : 'Antigravity'}</span>
                        {(ultima.saida || ultima.erro) && <button type="button" className="btn btn-sm btn-link p-0" onClick={() => setVerSaida(!verSaida)}>{verSaida ? 'Esconder o relatório' : 'Ver o relatório'}</button>}
                    </div>
                    {ultima.erro && <div className="small text-danger mt-1">{ultima.erro}</div>}
                    {ultima.status === 'ERRO' && (
                        <button type="button" className="btn btn-sm btn-outline-primary mt-2" disabled={!runner?.ligado} onClick={async () => {
                            try { await api.post(`${BASE}/ia/rodadas/${ultima.id}/reenviar`); toast.success('Pedido reenviado.'); carregar(); } catch (e) { toast.error(msgErro(e, 'Não consegui reenviar.')); }
                        }}><i className="bi bi-arrow-repeat me-1"></i>Reenviar</button>
                    )}
                    {verSaida && ultima.saida && <pre className="az-mkt-rodada__saida mt-2">{ultima.saida}</pre>}
                </div>
            )}
        </div>
    );
};

const PlanoPosts = ({ versao, conectado, aoMudar }) => {
    const [dados, setDados] = useState(null);
    const [editando, setEditando] = useState(null);
    const [ocupado, setOcupado] = useState(null);

    const carregar = useCallback(async () => {
        try { const { data } = await api.get(`${BASE}/posts/plano`); setDados(data); } catch (e) { toast.error(msgErro(e, 'Não consegui carregar o plano.')); }
    }, []);
    useEffect(() => { carregar(); }, [carregar, versao]);

    const acao = async (id, fn, ok) => {
        setOcupado(id);
        try { await fn(); if (ok) toast.success(ok); await carregar(); aoMudar(); } catch (e) { toast.error(msgErro(e, 'Não deu certo.')); }
        setOcupado(null);
    };
    const mudarChave = (v) => {
        if (v && !window.confirm('Com a chave ligada, os posts que a IA criar entram agendados e saem sozinhos na data, sem você revisar. Ligar?')) return;
        acao('cfg', () => api.put(`${BASE}/posts/config`, { ia_publica: v }), v ? 'A IA agora agenda e publica sozinha.' : 'Os posts da IA voltam a esperar você.');
    };
    const salvarEdicao = () => acao(editando.id, async () => {
        await api.put(`${BASE}/posts/${editando.id}`, { legenda: editando.legenda, redes: editando.redes, agendado_para: deInput(editando.quando) });
        setEditando(null);
    }, 'Post atualizado.');
    const aprovarTodos = () => {
        const futuros = dados.itens.filter((p) => p.status === 'RASCUNHO' && p.agendado_para && new Date(p.agendado_para) > new Date());
        if (!futuros.length) return toast.info('Nenhum rascunho com data no futuro.');
        if (!window.confirm(`Agendar ${futuros.length} post(s)? Eles saem sozinhos nas datas do plano.`)) return;
        acao('todos', async () => { for (const p of futuros) await api.post(`${BASE}/posts/${p.id}/agendar`); }, 'Posts agendados.');
    };

    if (!dados) return <div className="text-center py-4"><Spinner /></div>;
    const { itens, config } = dados;
    const rascunhos = itens.filter((p) => p.status === 'RASCUNHO').length;

    return (
        <div className="az-mkt-bloco mb-4">
            <div className="az-mkt-bloco__titulo flex-wrap gap-2">
                <h5 className="mb-0"><i className="bi bi-calendar-week me-2"></i>Plano de publicações</h5>
                <div className="d-flex gap-2 align-items-center flex-wrap">
                    <div className={`az-mkt-envia ${config.ia_publica ? 'on' : ''}`}>
                        <Form.Check type="switch" id="posts-ia-publica" checked={config.ia_publica} disabled={ocupado === 'cfg'} onChange={(e) => mudarChave(e.target.checked)} label={<strong>IA publica sozinha</strong>} />
                    </div>
                    {rascunhos > 0 && <button type="button" className="btn btn-outline-primary btn-sm" disabled={ocupado === 'todos'} onClick={aprovarTodos}><i className="bi bi-calendar-check me-1"></i>Agendar todos os rascunhos</button>}
                </div>
            </div>
            <p className="small text-muted mb-3">
                {config.ia_publica
                    ? 'Ligado: os posts da IA já entram agendados e saem sozinhos na data. Você ainda pode mudar a ordem, editar ou voltar para rascunho.'
                    : 'Desligado: os posts da IA entram como rascunho. Mude a ordem com as setas, edite e clique em Agendar (sai sozinho na data) ou Publicar agora.'}
                {!conectado && ' A Meta ainda não está conectada: os posts só saem depois de conectar em Marketing › Facebook e Instagram.'}
            </p>
            {itens.length === 0 ? <div className="text-center text-muted py-3">Nenhum post no plano. Use "Gerar posts" ou "Novo post".</div> : (
                <div className="az-mkt-plano">
                    {itens.map((p, i) => {
                        const s = STATUS_POST[p.status] || { nome: p.status, cls: 'papel' };
                        const passou = p.agendado_para && new Date(p.agendado_para) < new Date();
                        return (
                            <div key={p.id} className={`az-mkt-plano__item ${p.status === 'AGENDADO' ? 'is-agendado' : ''}`}>
                                <div className="az-mkt-plano__ordem">
                                    <button type="button" className="btn btn-sm btn-light" title="Subir" disabled={i === 0 || !!ocupado} onClick={() => acao(p.id, () => api.post(`${BASE}/posts/trocar`, { a: p.id, b: itens[i - 1].id }))}><i className="bi bi-chevron-up"></i></button>
                                    <span className="fw-bold">{i + 1}</span>
                                    <button type="button" className="btn btn-sm btn-light" title="Descer" disabled={i === itens.length - 1 || !!ocupado} onClick={() => acao(p.id, () => api.post(`${BASE}/posts/trocar`, { a: p.id, b: itens[i + 1].id }))}><i className="bi bi-chevron-down"></i></button>
                                </div>
                                <img src={p.imagem_url} alt="" />
                                <div className="az-mkt-plano__info">
                                    <div className="d-flex gap-2 align-items-center flex-wrap mb-1">
                                        <Selo cls={s.cls}>{s.nome}</Selo>
                                        <span className={`small fw-bold ${passou ? 'text-danger' : ''}`}><i className="bi bi-clock me-1"></i>{diaSemana(p.agendado_para)}{passou ? ' (data passou)' : ''}</span>
                                        <span className="small text-muted">
                                            {String(p.redes).includes('facebook') && <i className="bi bi-facebook me-1"></i>}
                                            {String(p.redes).includes('instagram') && <i className="bi bi-instagram me-1"></i>}
                                            {p.origem && ['claude', 'antigravity'].includes(p.origem) ? `criado por ${p.origem === 'claude' ? 'Claude' : 'Antigravity'}` : ''}
                                        </span>
                                        {p.tema && <span className="az-mkt-chip">{p.tema}</span>}
                                    </div>
                                    <p className="small mb-2 az-mkt-post__legenda">{p.legenda}</p>
                                    <div className="d-flex gap-2 flex-wrap">
                                        {p.status === 'RASCUNHO'
                                            ? <button type="button" className="btn btn-sm btn-primary" disabled={!!ocupado || passou || !p.agendado_para} onClick={() => acao(p.id, () => api.post(`${BASE}/posts/${p.id}/agendar`), 'Agendado.')}><i className="bi bi-calendar-check me-1"></i>Agendar</button>
                                            : <button type="button" className="btn btn-sm btn-outline-secondary" disabled={!!ocupado} onClick={() => acao(p.id, () => api.post(`${BASE}/posts/${p.id}/desagendar`), 'Voltou para rascunho.')}><i className="bi bi-pause me-1"></i>Voltar para rascunho</button>}
                                        <button type="button" className="btn btn-sm btn-outline-primary" disabled={!!ocupado || !conectado} title={conectado ? '' : 'Conecte a Meta primeiro'} onClick={() => window.confirm('Publicar este post agora no Facebook e Instagram?') && acao(p.id, () => api.post(`${BASE}/posts/${p.id}/publicar`), 'Post enviado para as redes.')}><i className="bi bi-send me-1"></i>Publicar agora</button>
                                        <button type="button" className="btn btn-sm btn-light" disabled={!!ocupado} onClick={() => setEditando({ id: p.id, legenda: p.legenda, redes: String(p.redes).split(','), quando: paraInput(p.agendado_para), imagem: p.imagem_url })}><i className="bi bi-pencil me-1"></i>Editar</button>
                                        <button type="button" className="btn btn-sm btn-outline-danger ms-auto" disabled={!!ocupado} onClick={() => window.confirm('Apagar este post do plano?') && acao(p.id, () => api.delete(`${BASE}/posts/${p.id}`), 'Post apagado.')}><i className="bi bi-trash"></i></button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <Modal show={!!editando} onHide={() => setEditando(null)} size="lg" centered scrollable>
                {editando && (
                    <>
                        <Modal.Header closeButton><Modal.Title>Editar post</Modal.Title></Modal.Header>
                        <Modal.Body>
                            <div className="d-flex gap-3 flex-wrap">
                                <img src={editando.imagem} alt="" style={{ width: 220, border: '3px solid #0d1424' }} />
                                <div className="flex-grow-1">
                                    <Form.Label className="fw-bold">Data e hora</Form.Label>
                                    <Form.Control type="datetime-local" value={editando.quando} onChange={(e) => setEditando({ ...editando, quando: e.target.value })} style={{ maxWidth: 260 }} />
                                    <Form.Label className="fw-bold mt-3">Onde publicar</Form.Label>
                                    <div className="az-mkt-chips">
                                        {[['facebook', 'Facebook', 'bi-facebook'], ['instagram', 'Instagram', 'bi-instagram']].map(([id, nome, ic]) => {
                                            const on = editando.redes.includes(id);
                                            return <button type="button" key={id} className={`az-mkt-chip ${on ? 'on' : ''}`} onClick={() => setEditando({ ...editando, redes: on ? editando.redes.filter((r) => r !== id) : [...editando.redes, id] })}><i className={`bi ${ic} me-1`}></i>{nome}</button>;
                                        })}
                                    </div>
                                </div>
                            </div>
                            <Form.Label className="fw-bold mt-3">Legenda</Form.Label>
                            <Form.Control as="textarea" rows={8} maxLength={2200} value={editando.legenda} onChange={(e) => setEditando({ ...editando, legenda: e.target.value })} />
                            <div className="small text-muted text-end">{editando.legenda.length}/2200</div>
                        </Modal.Body>
                        <Modal.Footer>
                            <button type="button" className="btn btn-light" onClick={() => setEditando(null)}>Cancelar</button>
                            <button type="button" className="btn btn-primary" disabled={ocupado === editando.id || !editando.legenda.trim() || !editando.redes.length} onClick={salvarEdicao}>Salvar</button>
                        </Modal.Footer>
                    </>
                )}
            </Modal>
        </div>
    );
};

// parte = 'config' (conexão, fica em Marketing) ou 'posts' (página Posts)
const Meta = ({ parte = 'config' }) => {
    const [cfg, setCfg] = useState(null);
    const [form, setForm] = useState({ page_id: '', ig_user_id: '', token: '', app_secret: '' });
    const [testando, setTestando] = useState(false);
    const [posts, setPosts] = useState([]);
    const [novo, setNovo] = useState(null);
    const [publicando, setPublicando] = useState(false);
    const [versaoPlano, setVersaoPlano] = useState(0);

    const carregar = useCallback(async () => {
        try {
            const [{ data: c }, { data: p }] = await Promise.all([api.get(`${BASE}/meta/config`), api.get(`${BASE}/posts`)]);
            setCfg(c); setPosts(p);
            setForm((f) => ({ ...f, page_id: c.page_id, ig_user_id: c.ig_user_id }));
        } catch (e) { toast.error(msgErro(e, 'Não consegui carregar a Meta.')); }
    }, []);
    useEffect(() => { carregar(); }, [carregar]);

    const salvar = async () => {
        try {
            await api.put(`${BASE}/meta/config`, form);
            setForm((f) => ({ ...f, token: '', app_secret: '' }));
            toast.success('Configuração salva.');
            carregar();
        } catch (e) { toast.error(msgErro(e, 'Não consegui salvar.')); }
    };
    const testar = async () => {
        setTestando(true);
        try {
            const { data } = await api.post(`${BASE}/meta/testar`);
            toast.success(`Conectado na página ${data.pagina}${data.instagram ? ` e no Instagram ${data.instagram}` : ' (sem Instagram ligado)'}.`);
            carregar();
        } catch (e) { toast.error(msgErro(e, 'A Meta não aceitou.')); }
        setTestando(false);
    };
    const copiar = (t) => { navigator.clipboard?.writeText(t); toast.info('Copiado.'); };

    const publicar = async () => {
        setPublicando(true);
        try {
            const { data } = await api.post(`${BASE}/posts`, { ...novo, agendado_para: deInput(novo.agendado_para) });
            if (data.status === 'ERRO') toast.error(data.erro || 'Não publicou.');
            else if (data.status === 'AGENDADO') toast.success('Post agendado.');
            else toast.success(data.status === 'PARCIAL' ? 'Publicado em parte. Veja o aviso no post.' : 'Publicado.');
            setNovo(null); carregar(); setVersaoPlano((v) => v + 1);
        } catch (e) { toast.error(msgErro(e, 'Não consegui publicar.')); }
        setPublicando(false);
    };
    const republicar = async (p) => {
        try { await api.post(`${BASE}/posts/${p.id}/publicar`); carregar(); } catch (e) { toast.error(msgErro(e, 'Não publicou.')); }
    };
    const apagar = async (p) => {
        if (!window.confirm('Apagar este post da lista?')) return;
        try { const { data } = await api.delete(`${BASE}/posts/${p.id}`); if (data.aviso) toast.info(data.aviso); carregar(); } catch (e) { toast.error(msgErro(e, 'Não consegui apagar.')); }
    };

    if (!cfg) return <div className="text-center py-5"><Spinner /></div>;
    const conectado = cfg.tem_token && cfg.page_id;

    return (
        <>
            {parte === 'config' && <div className="az-mkt-grade">
                <div className="az-mkt-bloco">
                    <div className="az-mkt-bloco__titulo"><h5><i className="bi bi-meta me-2"></i>Conexão com a Meta</h5>
                        <Selo cls={conectado ? 'ok' : 'erro'}>{conectado ? (cfg.pagina_nome || 'Configurado') : 'Não conectado'}</Selo>
                    </div>
                    {cfg.ig_usuario && <p className="small mb-2"><i className="bi bi-instagram me-1"></i>Instagram: @{cfg.ig_usuario}</p>}
                    <div className="row g-2">
                        <div className="col-md-6"><Form.Label className="small">ID da Página do Facebook</Form.Label><Form.Control value={form.page_id} onChange={(e) => setForm({ ...form, page_id: e.target.value })} /></div>
                        <div className="col-md-6"><Form.Label className="small">ID do Instagram comercial (o teste preenche)</Form.Label><Form.Control value={form.ig_user_id} onChange={(e) => setForm({ ...form, ig_user_id: e.target.value })} /></div>
                        <div className="col-12"><Form.Label className="small">Token da Página {cfg.tem_token && <span className="text-success">(já salvo; preencha só para trocar)</span>}</Form.Label><Form.Control type="password" autoComplete="off" value={form.token} onChange={(e) => setForm({ ...form, token: e.target.value })} /></div>
                        <div className="col-12"><Form.Label className="small">Chave secreta do app (para receber leads) {cfg.tem_app_secret && <span className="text-success">(já salva)</span>}</Form.Label><Form.Control type="password" autoComplete="off" value={form.app_secret} onChange={(e) => setForm({ ...form, app_secret: e.target.value })} /></div>
                    </div>
                    <div className="d-flex gap-2 mt-3">
                        <button type="button" className="btn btn-primary" onClick={salvar}><i className="bi bi-save me-1"></i>Salvar</button>
                        <button type="button" className="btn btn-outline-primary" onClick={testar} disabled={testando || !cfg.tem_token}>{testando ? <Spinner size="sm" className="me-1" /> : <i className="bi bi-plug me-1"></i>}Testar conexão</button>
                    </div>
                </div>
                <div className="az-mkt-bloco az-mkt-aviso">
                    <h6><i className="bi bi-signpost-split me-2"></i>Como ligar (uma vez só)</h6>
                    <ol className="small mb-2">
                        <li>Em developers.facebook.com, crie um app do tipo Empresa e ligue ao seu Gerenciador de Negócios.</li>
                        <li>A Página do Facebook precisa estar ligada ao Instagram comercial da Azun.</li>
                        <li>Gere um token da Página com as permissões pages_manage_posts, pages_read_engagement, instagram_basic, instagram_content_publish e leads_retrieval. Use um token de longa duração.</li>
                        <li>Cole aqui o ID da Página, o token e a chave secreta do app, salve e clique em Testar conexão.</li>
                        <li>Para os leads dos anúncios entrarem no funil: no app, em Webhooks, assine o campo leadgen da Página com o endereço e a senha abaixo.</li>
                    </ol>
                    <div className="az-mkt-copiar"><span>Endereço do webhook</span><code>{cfg.webhook_url}</code><button type="button" className="btn btn-sm btn-light" onClick={() => copiar(cfg.webhook_url)}><i className="bi bi-clipboard"></i></button></div>
                    {cfg.verify_token && <div className="az-mkt-copiar"><span>Senha de verificação</span><code>{cfg.verify_token}</code><button type="button" className="btn btn-sm btn-light" onClick={() => copiar(cfg.verify_token)}><i className="bi bi-clipboard"></i></button></div>}
                </div>
            </div>}

            {parte === 'posts' && <>
            <GerarPostsIA aoMudar={() => setVersaoPlano((v) => v + 1)} />
            <PlanoPosts versao={versaoPlano} conectado={conectado} aoMudar={carregar} />
            <div className="az-mkt-bloco__titulo mb-2">
                <h5 className="mb-0"><i className="bi bi-images me-2"></i>Histórico de posts</h5>
                <button type="button" className="btn btn-primary" disabled={!conectado} onClick={() => setNovo({ legenda: '', imagem_url: '', redes: ['facebook', 'instagram'], agendado_para: '' })}><i className="bi bi-plus-lg me-1"></i>Novo post</button>
            </div>
            {!conectado && <p className="small text-muted">Conecte a Meta para publicar: <a href="/admin/saas/marketing?aba=meta">Marketing › Facebook e Instagram</a>.</p>}
            {posts.length === 0 ? <div className="az-mkt-bloco text-center text-muted py-4">Nenhum post ainda.</div> : (
                <div className="az-mkt-posts">
                    {posts.map((p) => {
                        const s = STATUS_POST[p.status] || { nome: p.status, cls: 'papel' };
                        return (
                            <div key={p.id} className="az-mkt-bloco az-mkt-post">
                                <img src={p.imagem_url} alt="" />
                                <div className="az-mkt-post__info">
                                    <div className="d-flex gap-2 align-items-center mb-1">
                                        <Selo cls={s.cls}>{s.nome}</Selo>
                                        <span className="small text-muted">
                                            {p.redes.includes('facebook') && <i className="bi bi-facebook me-1"></i>}
                                            {p.redes.includes('instagram') && <i className="bi bi-instagram me-1"></i>}
                                            {p.status === 'AGENDADO' ? `para ${dataCurta(p.agendado_para)}` : dataCurta(p.publicado_em || p.criado_em)}
                                        </span>
                                    </div>
                                    <p className="small mb-1 az-mkt-post__legenda">{p.legenda}</p>
                                    {p.erro && <p className="small text-danger mb-1">{p.erro}</p>}
                                    <div className="d-flex gap-2">
                                        {['ERRO', 'PARCIAL'].includes(p.status) && <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => republicar(p)}><i className="bi bi-arrow-repeat me-1"></i>Tentar de novo</button>}
                                        <button type="button" className="btn btn-sm btn-outline-danger ms-auto" onClick={() => apagar(p)}><i className="bi bi-trash"></i></button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
            </>}

            <Modal show={!!novo} onHide={() => !publicando && setNovo(null)} size="lg" centered scrollable>
                {novo && (
                    <>
                        <Modal.Header closeButton><Modal.Title>Novo post</Modal.Title></Modal.Header>
                        <Modal.Body>
                            <Form.Label className="fw-bold">Imagem</Form.Label>
                            <EnviarImagem valor={novo.imagem_url} aoMudar={(v) => setNovo({ ...novo, imagem_url: v })} />
                            <p className="small text-muted mt-1">Use os banners da campanha (1080x1080 para o feed). A imagem é salva em JPG, como o Instagram pede.</p>
                            <Form.Label className="fw-bold">Legenda</Form.Label>
                            <Form.Control as="textarea" rows={6} maxLength={2200} value={novo.legenda} onChange={(e) => setNovo({ ...novo, legenda: e.target.value })} />
                            <div className="small text-muted text-end">{novo.legenda.length}/2200</div>
                            <Form.Label className="fw-bold">Onde publicar</Form.Label>
                            <div className="az-mkt-chips mb-3">
                                {[['facebook', 'Facebook', 'bi-facebook'], ['instagram', 'Instagram', 'bi-instagram']].map(([id, nome, ic]) => {
                                    const on = novo.redes.includes(id);
                                    return <button type="button" key={id} className={`az-mkt-chip ${on ? 'on' : ''}`} onClick={() => setNovo({ ...novo, redes: on ? novo.redes.filter((r) => r !== id) : [...novo.redes, id] })}><i className={`bi ${ic} me-1`}></i>{nome}</button>;
                                })}
                            </div>
                            <Form.Label className="fw-bold">Quando</Form.Label>
                            <Form.Control type="datetime-local" value={novo.agendado_para} onChange={(e) => setNovo({ ...novo, agendado_para: e.target.value })} style={{ maxWidth: 260 }} />
                            <div className="small text-muted">Deixe vazio para publicar agora.</div>
                        </Modal.Body>
                        <Modal.Footer>
                            <button type="button" className="btn btn-light" onClick={() => setNovo(null)} disabled={publicando}>Cancelar</button>
                            <button type="button" className="btn btn-primary" onClick={publicar} disabled={publicando || !novo.imagem_url || !novo.legenda.trim() || !novo.redes.length}>
                                {publicando && <Spinner size="sm" className="me-2" />}{novo.agendado_para ? 'Agendar' : 'Publicar agora'}
                            </button>
                        </Modal.Footer>
                    </>
                )}
            </Modal>
        </>
    );
};

// =============================================================================
// Conversa do WhatsApp de marketing (guardada pelo backend)
// =============================================================================
// Arquivo recebido no WhatsApp (só abre com login: é baixado com o token)
const tamanhoLegivel = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const MidiaMsg = ({ midia, aoTranscrever }) => {
    const [url, setUrl] = useState(null);
    const [erro, setErro] = useState(false);
    const [transcrevendo, setTranscrevendo] = useState(false);
    const carregar = useCallback(async () => {
        try {
            const { data } = await api.get(`${BASE}/midias/${midia.chave}`, { responseType: 'blob' });
            const u = URL.createObjectURL(data);
            setUrl(u);
            return u;
        } catch (_) { setErro(true); return null; }
    }, [midia.chave]);
    useEffect(() => {
        if (midia.tipo !== 'documento') carregar();
    }, [carregar, midia.tipo]);
    useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
    const abrir = async () => { const u = url || await carregar(); if (u) window.open(u, '_blank', 'noopener'); };
    const transcrever = async () => {
        setTranscrevendo(true);
        try { await api.post(`${BASE}/midias/${midia.chave}/transcrever`); toast.success('Áudio transcrito.'); aoTranscrever?.(); } catch (e) { toast.error(msgErro(e, 'Não consegui transcrever.')); }
        setTranscrevendo(false);
    };
    if (erro) return <div className="small text-muted"><i className="bi bi-exclamation-circle me-1"></i>Arquivo indisponível.</div>;
    if (midia.tipo === 'imagem') {
        return url
            ? <button type="button" className="az-mkt-midia__img" onClick={abrir} title="Abrir a imagem"><img src={url} alt="Imagem recebida" /></button>
            : <Spinner size="sm" />;
    }
    if (midia.tipo === 'audio') {
        return (
            <div className="az-mkt-midia__audio">
                {url ? <audio controls preload="metadata" src={url} /> : <Spinner size="sm" />}
                {!midia.transcrito && <button type="button" className="btn btn-sm btn-link p-0" disabled={transcrevendo} onClick={transcrever}>{transcrevendo ? 'Transcrevendo...' : 'Transcrever'}</button>}
            </div>
        );
    }
    return (
        <button type="button" className="az-mkt-midia__doc" onClick={abrir}>
            <i className={`bi ${/pdf/.test(midia.mime) ? 'bi-file-earmark-pdf' : 'bi-file-earmark'} me-2`}></i>
            <span>{midia.nome || 'Documento'}</span><small>{tamanhoLegivel(midia.tamanho || 0)}</small>
        </button>
    );
};

const Conversa = ({ idContato, versao = 0 }) => {
    const [msgs, setMsgs] = useState(null);
    const [extra, setExtra] = useState(0);
    const fim = useRef(null);
    useEffect(() => {
        let vivo = true;
        api.get(`${BASE}/contatos/${idContato}/conversa`).then(({ data }) => { if (vivo) setMsgs(data); }).catch(() => { if (vivo) setMsgs([]); });
        return () => { vivo = false; };
    }, [idContato, versao, extra]);
    useEffect(() => { fim.current?.scrollIntoView({ block: 'nearest' }); }, [msgs]);
    if (msgs === null) return <div className="text-center py-2"><Spinner size="sm" /></div>;
    if (!msgs.length) return <div className="small text-muted">Ainda não há mensagens guardadas com este contato.</div>;
    return (
        <div className="az-mkt-conversa">
            {msgs.slice(-40).map((m) => (
                <div key={m.id} className={`az-mkt-msg ${m.direcao === 'ENTRADA' ? 'is-lead' : 'is-azun'}`}>
                    {m.midia && <MidiaMsg midia={m.midia} aoTranscrever={() => setExtra((x) => x + 1)} />}
                    <span className="az-mkt-msg__texto">{m.midia?.tipo === 'imagem' && m.texto === '[imagem]' ? '' : m.texto}</span>
                    <span className="az-mkt-msg__meta">{m.direcao === 'SAIDA' && m.autor ? `${m.autor} · ` : ''}{dataCurta(m.em)}</span>
                </div>
            ))}
            <div ref={fim} />
        </div>
    );
};

// =============================================================================
// Vendedores IA: respostas escritas pelo Claude e pelo Antigravity esperando aprovação
// =============================================================================
const NOME_AUTOR = { claude: 'Claude', antigravity: 'Antigravity', ia: 'IA' };
const STATUS_IA = {
    AGUARDANDO: { nome: 'Esperando você', cls: 'olho' },
    APROVADA: { nome: 'Na fila de envio', cls: 'anil' },
    ENVIANDO: { nome: 'Enviando', cls: 'anil' },
    ENVIADA: { nome: 'Enviada', cls: 'ok' },
    RECUSADA: { nome: 'Recusada', cls: 'papel' },
    ERRO: { nome: 'Não enviou', cls: 'erro' },
};

const STATUS_RODADA = {
    PENDENTE: { nome: 'Esperando o computador', cls: 'olho' },
    RODANDO: { nome: 'Trabalhando', cls: 'anil' },
    CONCLUIDA: { nome: 'Terminou', cls: 'ok' },
    ERRO: { nome: 'Deu erro', cls: 'erro' },
    CANCELADA: { nome: 'Cancelada', cls: 'papel' },
};
const NOME_AGENTE = { claude: 'Claude', antigravity: 'Antigravity' };

const RodarVendedorIA = ({ aoTerminar }) => {
    const [dados, setDados] = useState(null);
    const [tarefa, setTarefa] = useState('');
    const [pedindo, setPedindo] = useState(null);
    const [abertas, setAbertas] = useState({});
    const ultimoStatus = useRef({});
    const aoTerminarRef = useRef(aoTerminar);
    aoTerminarRef.current = aoTerminar;

    const carregar = useCallback(async () => {
        try {
            const { data } = await api.get(`${BASE}/ia/rodadas`);
            setDados({ ...data, rodadas: (data.rodadas || []).filter((r) => r.tipo !== 'assistente') });
            // Quando uma rodada termina, recarrega a fila de respostas
            let terminou = false;
            for (const r of data.rodadas) {
                const antes = ultimoStatus.current[r.id];
                if (antes && antes !== r.status && ['CONCLUIDA', 'ERRO'].includes(r.status)) terminou = true;
                ultimoStatus.current[r.id] = r.status;
            }
            if (terminou) aoTerminarRef.current();
        } catch (_) {}
    }, []);
    useEffect(() => { carregar(); const t = setInterval(carregar, 5000); return () => clearInterval(t); }, [carregar]);

    const rodar = async (agente) => {
        setPedindo(agente);
        try {
            await api.post(`${BASE}/ia/rodadas`, { agente, tarefa: tarefa.trim() || undefined });
            toast.success(`${NOME_AGENTE[agente]} vai começar em instantes.`);
            setTarefa(''); carregar();
        } catch (e) { toast.error(msgErro(e, 'Não consegui pedir a rodada.')); }
        setPedindo(null);
    };
    const cancelar = async (id) => {
        try { await api.post(`${BASE}/ia/rodadas/${id}/cancelar`); carregar(); } catch (e) { toast.error(msgErro(e, 'Não consegui cancelar.')); }
    };
    const reenviar = async (r, agente) => {
        try {
            await api.post(`${BASE}/ia/rodadas/${r.id}/reenviar`, { agente });
            toast.success(`${NOME_AGENTE[agente || r.agente]} vai tentar de novo em instantes.`);
            carregar();
        } catch (e) { toast.error(msgErro(e, 'Não consegui reenviar.')); }
    };

    const runner = dados?.runner;
    const ocupada = dados?.rodadas?.some((r) => ['PENDENTE', 'RODANDO'].includes(r.status));
    return (
        <div className="az-mkt-bloco mb-3">
            <div className="d-flex align-items-center gap-2 flex-wrap mb-2">
                <h6 className="fw-bold mb-0"><i className="bi bi-play-circle me-2"></i>Rodar o vendedor IA agora</h6>
                {runner && (runner.ligado
                    ? <Selo cls="ok">Computador ligado{runner.computador ? `: ${runner.computador}` : ''}</Selo>
                    : <Selo cls="erro">Programa desligado</Selo>)}
            </div>
            {runner && !runner.ligado && (
                <div className="small az-mkt-aviso-ia mb-2">
                    <i className="bi bi-terminal me-1"></i>
                    Para o botão funcionar, deixe o programa do vendedor IA aberto no seu computador. No terminal, na pasta do projeto (www\www), rode:
                    <code className="d-block mt-1">node "Motor de skills/bin/vendedor-ia.js"</code>
                </div>
            )}
            <Form.Control as="textarea" rows={2} maxLength={500} className="mb-2" placeholder='Pedido extra (opcional). Ex.: "Faça o acompanhamento de quem está parado na proposta."' value={tarefa} onChange={(e) => setTarefa(e.target.value)} />
            <div className="d-flex gap-2 flex-wrap">
                {['claude', 'antigravity'].map((a) => {
                    const tem = runner?.agentes?.includes(a);
                    return (
                        <button key={a} type="button" className="btn btn-primary" disabled={!runner?.ligado || !tem || ocupada || !!pedindo} onClick={() => rodar(a)} title={runner?.ligado && !tem ? 'Não encontrado no computador' : ''}>
                            {pedindo === a ? <Spinner size="sm" className="me-1" /> : <i className="bi bi-robot me-1"></i>}Rodar com {NOME_AGENTE[a]}
                        </button>
                    );
                })}
            </div>
            <p className="small text-muted mt-2 mb-0">A IA lê as conversas dos setores liberados, move o funil, anota e escreve respostas. Nada sai sem você aprovar aqui embaixo.</p>

            {dados?.rodadas?.length > 0 && (
                <div className="mt-3">
                    {dados.rodadas.slice(0, 5).map((r) => {
                        const st = STATUS_RODADA[r.status] || { nome: r.status, cls: 'papel' };
                        return (
                            <div key={r.id} className="az-mkt-rodada">
                                <div className="d-flex align-items-center gap-2 flex-wrap">
                                    <strong>{NOME_AGENTE[r.agente] || r.agente}</strong>
                                    <Selo cls={st.cls}>{r.status === 'RODANDO' && <Spinner size="sm" className="me-1" />}{st.nome}</Selo>
                                    <span className="small text-muted">{dataCurta(r.pedido_em)}{r.terminou_em ? ` até ${dataCurta(r.terminou_em)}` : ''}</span>
                                    {r.status === 'PENDENTE' && <button type="button" className="btn btn-link btn-sm p-0 ms-auto" onClick={() => cancelar(r.id)}>Cancelar</button>}
                                    {r.saida && <button type="button" className="btn btn-link btn-sm p-0 ms-auto" onClick={() => setAbertas((x) => ({ ...x, [r.id]: !x[r.id] }))}>{abertas[r.id] ? 'Esconder o relatório' : 'Ver o relatório'}</button>}
                                </div>
                                {r.tarefa && <div className="small text-muted">Pedido: {r.tarefa}</div>}
                                {r.erro && <div className="small text-danger">{r.erro}</div>}
                                {['ERRO', 'CANCELADA'].includes(r.status) && !r.reenviada_em && (
                                    <div className="d-flex gap-2 flex-wrap mt-1">
                                        <button type="button" className="btn btn-sm btn-outline-primary" disabled={ocupada || !runner?.ligado} onClick={() => reenviar(r)}><i className="bi bi-arrow-repeat me-1"></i>Reenviar</button>
                                        {(runner?.agentes || []).includes(r.agente === 'claude' ? 'antigravity' : 'claude') && (
                                            <button type="button" className="btn btn-sm btn-outline-secondary" disabled={ocupada || !runner?.ligado} onClick={() => reenviar(r, r.agente === 'claude' ? 'antigravity' : 'claude')}>Tentar com {NOME_AGENTE[r.agente === 'claude' ? 'antigravity' : 'claude']}</button>
                                        )}
                                    </div>
                                )}
                                {r.reenviada_em && <div className="small text-muted">Reenviada em {dataCurta(r.reenviada_em)}.</div>}
                                {abertas[r.id] && r.saida && <pre className="az-mkt-rodada__saida">{r.saida}</pre>}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

const ABORDAGEM_VAZIA = { telefone: '', nome: '', empresa: '', contexto: '', agente: 'claude' };
const NovaAbordagem = ({ aoCriar }) => {
    const [f, setF] = useState(ABORDAGEM_VAZIA);
    const [enviando, setEnviando] = useState(false);
    const [enviaSozinha, setEnviaSozinha] = useState(null);
    useEffect(() => {
        api.get(`${BASE}/atendimento/config`).then(({ data }) => setEnviaSozinha(!!data.setores.find((x) => x.id === 'COMERCIAL')?.ia_envia)).catch(() => {});
    }, []);
    const iniciar = async () => {
        setEnviando(true);
        try {
            const { data } = await api.post(`${BASE}/ia/abordagem`, f);
            toast.success(`${f.agente === 'claude' ? 'Claude' : 'Antigravity'} vai iniciar a conversa com ${data.contato.nome || fone(data.contato.telefone)}.`);
            setF(ABORDAGEM_VAZIA); aoCriar();
        } catch (e) { toast.error(msgErro(e, 'Não consegui iniciar a abordagem.')); }
        setEnviando(false);
    };
    return (
        <div className="az-mkt-bloco mb-3">
            <h6 className="fw-bold mb-1"><i className="bi bi-person-plus me-2"></i>Nova abordagem</h6>
            <p className="small text-muted mb-2">Informe um número e o que você sabe da pessoa. A IA se apresenta, explica o que é a Azun e começa a conversa de venda. As respostas seguintes continuam com ela.</p>
            <div className="row g-2">
                <div className="col-md-3"><Form.Control placeholder="WhatsApp com DDD *" value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} /></div>
                <div className="col-md-3"><Form.Control placeholder="Nome da pessoa" maxLength={150} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} /></div>
                <div className="col-md-3"><Form.Control placeholder="Loja ou ramo (ex.: padaria)" maxLength={150} value={f.empresa} onChange={(e) => setF({ ...f, empresa: e.target.value })} /></div>
                <div className="col-md-3">
                    <Form.Select value={f.agente} onChange={(e) => setF({ ...f, agente: e.target.value })}>
                        <option value="claude">Claude</option>
                        <option value="antigravity">Antigravity</option>
                    </Form.Select>
                </div>
                <div className="col-12">
                    <Form.Control as="textarea" rows={2} maxLength={800} placeholder='O que a IA deve saber (opcional). Ex.: "Dona de uma loja de roupas no centro, usa caderno, indicada pela Talia."' value={f.contexto} onChange={(e) => setF({ ...f, contexto: e.target.value })} />
                </div>
            </div>
            <div className="d-flex align-items-center gap-2 mt-2 flex-wrap">
                <button type="button" className="btn btn-primary" disabled={enviando || f.telefone.replace(/\D/g, '').length < 10} onClick={iniciar}>
                    {enviando ? <Spinner size="sm" className="me-1" /> : <i className="bi bi-send me-1"></i>}Iniciar abordagem
                </button>
                {enviaSozinha !== null && (
                    <span className={`small ${enviaSozinha ? 'text-danger' : 'text-muted'}`}>
                        <i className="bi bi-info-circle me-1"></i>
                        {enviaSozinha ? 'O Comercial está com envio sem aprovação: a primeira mensagem sai direto.' : 'A primeira mensagem vai esperar a sua aprovação aqui embaixo.'}
                    </span>
                )}
            </div>
        </div>
    );
};

const VendedoresIA = ({ aoMudar }) => {
    const [dados, setDados] = useState({ aguardando: 0, itens: [] });
    const [carregando, setCarregando] = useState(true);
    const [textos, setTextos] = useState({});
    const [abertos, setAbertos] = useState({});
    const [ocupado, setOcupado] = useState(null);
    const [filtro, setFiltro] = useState('AGUARDANDO');

    const carregar = useCallback(async () => {
        try {
            const { data } = await api.get(`${BASE}/ia/fila`, { params: { status: filtro || undefined } });
            setDados(data);
        } catch (e) { toast.error(msgErro(e, 'Não consegui carregar as respostas.')); }
        setCarregando(false);
    }, [filtro]);
    useEffect(() => { setCarregando(true); carregar(); const t = setInterval(carregar, 8000); return () => clearInterval(t); }, [carregar]);

    const decidir = async (item, aprovar) => {
        setOcupado(item.id);
        try {
            const texto = textos[item.id];
            await api.post(`${BASE}/ia/fila/${item.id}/${aprovar ? 'aprovar' : 'recusar'}`, aprovar && texto !== undefined ? { texto } : {});
            toast.success(aprovar ? 'Aprovada. Sai pelo WhatsApp de marketing em instantes.' : 'Resposta recusada.');
            carregar(); aoMudar();
        } catch (e) { toast.error(msgErro(e, 'Não deu certo.')); carregar(); }
        setOcupado(null);
    };

    return (
        <>
            <div className="az-mkt-grade mb-3">
                <div className="az-mkt-bloco">
                    <h5 className="fw-bold mb-2"><i className="bi bi-robot me-2"></i>Vendedores IA</h5>
                    <p className="small mb-0">
                        O Claude e o Antigravity leem o funil e as conversas pelo Motor de skills (skill <code>vendas</code>), movem os leads de etapa, anotam e escrevem as respostas.
                        Nenhuma mensagem sai sem você: aprove, edite ou recuse aqui.
                    </p>
                </div>
                <div className="az-mkt-bloco az-mkt-aviso">
                    <h6><i className="bi bi-terminal me-2"></i>Como pedir para a IA vender</h6>
                    <p className="small mb-1">Numa conversa com o Claude Code ou o Antigravity na pasta do projeto, peça por exemplo:</p>
                    <ul className="small mb-0">
                        <li>"Atenda os leads do marketing de hoje."</li>
                        <li>"Faça o acompanhamento de quem está parado na proposta."</li>
                        <li>"Leia a conversa do lead 12 e escreva a resposta."</li>
                    </ul>
                </div>
            </div>

            <RodarVendedorIA aoTerminar={() => { carregar(); aoMudar(); }} />
            <NovaAbordagem aoCriar={() => { carregar(); aoMudar(); }} />

            <div className="az-mkt-filtros">
                <div className="az-segment">
                    {[['AGUARDANDO', `Esperando você (${dados.aguardando})`], ['', 'Todas'], ['ENVIADA', 'Enviadas'], ['RECUSADA', 'Recusadas'], ['ERRO', 'Com erro']].map(([id, nome]) => (
                        <button type="button" key={id || 'todas'} className={filtro === id ? 'on' : ''} onClick={() => setFiltro(id)}>{nome}</button>
                    ))}
                </div>
            </div>

            {carregando ? <div className="text-center py-5"><Spinner /></div> : dados.itens.length === 0 ? (
                <div className="az-mkt-bloco text-center text-muted py-5">{filtro === 'AGUARDANDO' ? 'Nenhuma resposta esperando aprovação.' : 'Nada por aqui.'}</div>
            ) : (
                <div className="az-mkt-ia-lista">
                    {dados.itens.map((f) => {
                        const s = STATUS_IA[f.status] || { nome: f.status, cls: 'papel' };
                        const c = f.contato;
                        const pendente = f.status === 'AGUARDANDO';
                        return (
                            <div key={f.id} className="az-mkt-bloco az-mkt-ia">
                                <div className="d-flex align-items-start gap-2 flex-wrap">
                                    <div className="flex-grow-1">
                                        <strong>{c?.nome || fone(f.telefone)}</strong>
                                        <div className="small text-muted">{fone(f.telefone)}{c?.empresa ? ` · ${c.empresa}` : ''}{c ? ` · ${nomeEtapa(c.etapa)}` : ''}</div>
                                    </div>
                                    <span className="small text-muted"><i className="bi bi-robot me-1"></i>{NOME_AUTOR[f.autor] || f.autor} · {dataCurta(f.criado_em)}</span>
                                    <Selo cls={s.cls}>{s.nome}</Selo>
                                </div>
                                {c?.optout && <div className="small text-danger mt-1"><i className="bi bi-exclamation-triangle me-1"></i>Este contato pediu para sair. Recuse a resposta.</div>}
                                <button type="button" className="btn btn-link btn-sm px-0" onClick={() => setAbertos((a) => ({ ...a, [f.id]: !a[f.id] }))}>
                                    <i className={`bi ${abertos[f.id] ? 'bi-chevron-up' : 'bi-chevron-down'} me-1`}></i>{abertos[f.id] ? 'Esconder a conversa' : 'Ver a conversa'}
                                </button>
                                {abertos[f.id] && <Conversa idContato={f.id_contato} />}
                                {pendente ? (
                                    <>
                                        <Form.Label className="small fw-bold mt-2 mb-1">Resposta (pode editar antes de aprovar)</Form.Label>
                                        <Form.Control as="textarea" rows={4} maxLength={4000} value={textos[f.id] ?? f.texto} onChange={(e) => setTextos((t) => ({ ...t, [f.id]: e.target.value }))} />
                                        <div className="d-flex gap-2 mt-2">
                                            <button type="button" className="btn btn-success" disabled={ocupado === f.id || c?.optout || !(textos[f.id] ?? f.texto).trim()} onClick={() => decidir(f, true)}>
                                                {ocupado === f.id ? <Spinner size="sm" className="me-1" /> : <i className="bi bi-send-check me-1"></i>}Aprovar e enviar
                                            </button>
                                            <button type="button" className="btn btn-outline-secondary" disabled={ocupado === f.id} onClick={() => decidir(f, false)}><i className="bi bi-x-lg me-1"></i>Recusar</button>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <p className="az-mkt-campanha__msg mb-1">{f.texto}</p>
                                        <div className="small text-muted">
                                            {f.automatica && 'Enviada pela IA sem aprovação. '}
                                            {f.editado && 'Editada por você. '}
                                            {f.decidido_por && !f.automatica && `Decidido por ${f.decidido_por} em ${dataCurta(f.decidido_em)}. `}
                                            {f.enviado_em && f.status === 'ENVIADA' && `Enviada em ${dataCurta(f.enviado_em)}.`}
                                            {f.erro && <span className="text-danger">{f.erro}</span>}
                                        </div>
                                    </>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </>
    );
};

// =============================================================================
// Página
// =============================================================================
// =============================================================================
// Atendimento: canal / CRM por setores (bot de menu no WhatsApp de marketing)
// =============================================================================
const SETORES_UI = [
    { id: 'COMERCIAL', nome: 'Comercial', icone: 'bi-briefcase' },
    { id: 'SUPORTE', nome: 'Suporte', icone: 'bi-life-preserver' },
    { id: 'FINANCEIRO', nome: 'Financeiro', icone: 'bi-cash-coin' },
    { id: 'REVENDA', nome: 'Revenda', icone: 'bi-shop' },
];
const SITUACAO_UI = {
    MENU: { nome: 'No menu do bot', cls: 'papel' },
    AGUARDANDO: { nome: 'Esperando atendimento', cls: 'olho' },
    EM_ATENDIMENTO: { nome: 'Em atendimento', cls: 'anil' },
    ENCERRADO: { nome: 'Encerrado', cls: 'ok' },
};

const GroqConfig = () => {
    const [cfg, setCfg] = useState(null);
    const [chave, setChave] = useState('');
    const [ocupado, setOcupado] = useState(false);
    const carregar = useCallback(() => api.get(`${BASE}/midias/config`).then(({ data }) => setCfg(data)).catch(() => {}), []);
    useEffect(() => { carregar(); }, [carregar]);
    const salvar = async (extra = {}) => {
        setOcupado(true);
        try { const { data } = await api.put(`${BASE}/midias/config`, { transcrever: cfg.transcrever, modelo: cfg.modelo, groq_key: chave, ...extra }); setCfg((c) => ({ ...c, ...data })); setChave(''); toast.success('Transcrição salva.'); } catch (e) { toast.error(msgErro(e, 'Não consegui salvar.')); }
        setOcupado(false);
    };
    const testar = async () => {
        setOcupado(true);
        try { await api.post(`${BASE}/midias/testar-groq`); toast.success('O Groq aceitou a chave.'); } catch (e) { toast.error(msgErro(e, 'O Groq não aceitou.')); }
        setOcupado(false);
    };
    if (!cfg) return null;
    return (
        <div className="az-mkt-bloco az-mkt-setor-cfg mt-4">
            <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="fw-bold mb-0"><i className="bi bi-mic me-2"></i>Áudios, imagens e PDFs</h6>
                <Selo cls={cfg.tem_groq ? 'ok' : 'papel'}>{cfg.tem_groq ? 'Groq ligado' : 'Sem chave do Groq'}</Selo>
            </div>
            <p className="small text-muted mb-2">Imagens, áudios e PDFs que os clientes mandarem ficam guardados e aparecem na conversa. Os áudios são transcritos pelo Groq para você e os vendedores IA lerem. O áudio é enviado ao Groq só para transcrever.</p>
            <Form.Check type="switch" id="mkt-transcrever" className="mb-2" checked={cfg.transcrever} onChange={(e) => setCfg({ ...cfg, transcrever: e.target.checked })} label="Transcrever os áudios recebidos" />
            <div className="row g-2 align-items-end">
                <div className="col-md-6">
                    <Form.Label className="small mb-1">Chave da API do Groq {cfg.tem_groq && <span className="text-success">(já salva; preencha só para trocar)</span>}</Form.Label>
                    <Form.Control type="password" autoComplete="off" placeholder="gsk_..." value={chave} onChange={(e) => setChave(e.target.value)} />
                </div>
                <div className="col-md-3">
                    <Form.Label className="small mb-1">Modelo</Form.Label>
                    <Form.Select value={cfg.modelo} onChange={(e) => setCfg({ ...cfg, modelo: e.target.value })}>
                        {(cfg.modelos || []).map((m) => <option key={m} value={m}>{m === 'whisper-large-v3-turbo' ? 'Rápido (turbo)' : 'Mais preciso'}</option>)}
                    </Form.Select>
                </div>
                <div className="col-md-3 d-flex gap-2">
                    <button type="button" className="btn btn-primary btn-sm" disabled={ocupado} onClick={() => salvar()}>Salvar</button>
                    <button type="button" className="btn btn-outline-primary btn-sm" disabled={ocupado || !cfg.tem_groq} onClick={testar}>Testar</button>
                    {cfg.tem_groq && <button type="button" className="btn btn-outline-danger btn-sm" title="Apagar a chave" disabled={ocupado} onClick={() => window.confirm('Apagar a chave do Groq? Os áudios novos deixam de ser transcritos.') && salvar({ apagar_groq: true })}><i className="bi bi-trash"></i></button>}
                </div>
            </div>
            <p className="small text-muted mb-0 mt-2">Crie a chave em console.groq.com, em API Keys. Esta parte tem o próprio botão Salvar.</p>
        </div>
    );
};

const SetoresConfig = ({ show, onHide, aoSalvar }) => {
    const [cfg, setCfg] = useState(null);
    const [salvando, setSalvando] = useState(false);
    useEffect(() => {
        if (!show) return;
        setCfg(null);
        api.get(`${BASE}/atendimento/config`).then(({ data }) => setCfg(data)).catch((e) => toast.error(msgErro(e, 'Não consegui abrir a configuração.')));
    }, [show]);
    const mudarSetor = (id, campo, valor) => setCfg((c) => ({ ...c, setores: c.setores.map((s) => (s.id === id ? { ...s, [campo]: valor } : s)) }));
    const previa = useMemo(() => {
        if (!cfg) return '';
        const linhas = cfg.setores.filter((s) => s.ativo).map((s, i) => `${i + 1} - ${s.nome}${s.descricao ? `: ${s.descricao}` : ''}`);
        return `${cfg.saudacao}\n\n${linhas.join('\n')}\n\n${cfg.rodape_menu}`;
    }, [cfg]);
    const salvar = async () => {
        setSalvando(true);
        try { await api.put(`${BASE}/atendimento/config`, cfg); toast.success('Setores salvos.'); aoSalvar(); onHide(); } catch (e) { toast.error(msgErro(e, 'Não consegui salvar.')); }
        setSalvando(false);
    };
    return (
        <Modal show={show} onHide={onHide} size="lg" centered>
            <Modal.Header closeButton><Modal.Title>Setores e bot de atendimento</Modal.Title></Modal.Header>
            <Modal.Body>
                {!cfg ? <div className="text-center py-4"><Spinner /></div> : (
                    <>
                        <Form.Check type="switch" id="mkt-bot" className="mb-2 fw-bold" checked={cfg.bot_ativo} onChange={(e) => setCfg({ ...cfg, bot_ativo: e.target.checked })}
                            label="Bot de menu ligado (quem escreve escolhe o setor)" />
                        <Form.Check type="switch" id="mkt-camp" className="mb-3" checked={cfg.campanha_direto_comercial} onChange={(e) => setCfg({ ...cfg, campanha_direto_comercial: e.target.checked })}
                            label="Quem responde uma campanha dos últimos 7 dias vai direto para o Comercial, sem menu" />

                        <div className="row g-3">
                            <div className="col-md-7">
                                <Form.Label className="fw-bold">Mensagem de boas-vindas</Form.Label>
                                <Form.Control as="textarea" rows={2} maxLength={500} value={cfg.saudacao} onChange={(e) => setCfg({ ...cfg, saudacao: e.target.value })} />
                                <Form.Label className="mt-2">Linha depois das opções</Form.Label>
                                <Form.Control maxLength={200} value={cfg.rodape_menu} onChange={(e) => setCfg({ ...cfg, rodape_menu: e.target.value })} />
                                <Form.Label className="mt-2">Quando a pessoa responde algo que não é opção</Form.Label>
                                <Form.Control maxLength={300} value={cfg.nao_entendi} onChange={(e) => setCfg({ ...cfg, nao_entendi: e.target.value })} />
                                <Form.Label className="mt-2">Mensagem ao encerrar o atendimento (deixe vazio para não enviar)</Form.Label>
                                <Form.Control maxLength={500} value={cfg.encerramento} onChange={(e) => setCfg({ ...cfg, encerramento: e.target.value })} />
                            </div>
                            <div className="col-md-5">
                                <Form.Label className="fw-bold">Como o menu chega no WhatsApp</Form.Label>
                                <div className="az-mkt-conversa"><div className="az-mkt-msg is-azun"><span className="az-mkt-msg__texto">{previa}</span></div></div>
                            </div>
                        </div>

                        <div className="az-mkt-bloco az-mkt-setor-cfg mt-4">
                            <h6 className="fw-bold mb-2"><i className="bi bi-robot me-2"></i>IA automática</h6>
                            <Form.Check type="switch" id="mkt-ia-auto" className="mb-2" checked={cfg.ia_automatica} onChange={(e) => setCfg({ ...cfg, ia_automatica: e.target.checked })}
                                label="Rodar o vendedor IA sozinho quando chegar mensagem num setor com &quot;IA pode ver&quot;" />
                            <div className="row g-2 align-items-center">
                                <div className="col-auto small">IA:</div>
                                <div className="col-auto">
                                    <Form.Select size="sm" disabled={!cfg.ia_automatica} value={cfg.ia_agente} onChange={(e) => setCfg({ ...cfg, ia_agente: e.target.value })}>
                                        <option value="claude">Claude</option>
                                        <option value="antigravity">Antigravity</option>
                                    </Form.Select>
                                </div>
                                <div className="col-auto small">Esperar</div>
                                <div className="col-auto" style={{ width: 90 }}>
                                    <Form.Control size="sm" type="number" min={15} max={600} disabled={!cfg.ia_automatica} value={cfg.ia_espera_s} onChange={(e) => setCfg({ ...cfg, ia_espera_s: Number(e.target.value) })} />
                                </div>
                                <div className="col-auto small">segundos sem mensagem nova antes de responder</div>
                            </div>
                            <p className="small text-muted mb-0 mt-2">Precisa do programa do vendedor IA aberto no seu computador. Se uma pessoa assumir a conversa, a IA para de responder nela.</p>
                        </div>

                        <GroqConfig />

                        <h6 className="fw-bold mt-4 mb-2">Setores</h6>
                        {cfg.setores.map((s) => (
                            <div key={s.id} className={`az-mkt-bloco az-mkt-setor-cfg ${s.ativo ? '' : 'is-off'}`}>
                                <div className="d-flex align-items-center gap-3 flex-wrap mb-2">
                                    <strong><i className={`bi ${SETORES_UI.find((x) => x.id === s.id)?.icone} me-1`}></i>{s.id.charAt(0) + s.id.slice(1).toLowerCase()}</strong>
                                    <Form.Check type="switch" id={`set-at-${s.id}`} checked={s.ativo} onChange={(e) => mudarSetor(s.id, 'ativo', e.target.checked)} label="Aparece no menu" />
                                    <Form.Check type="switch" id={`set-ia-${s.id}`} checked={s.ia} disabled={!s.ativo} onChange={(e) => mudarSetor(s.id, 'ia', e.target.checked)}
                                        label={<span><i className="bi bi-robot me-1"></i>IA pode ver</span>} />
                                    <Form.Check type="switch" id={`set-fu-${s.id}`} checked={s.funil} onChange={(e) => mudarSetor(s.id, 'funil', e.target.checked)} label="Conta no funil de vendas" />
                                </div>
                                {s.ativo && s.ia && (
                                    <div className={`az-mkt-envia ${s.ia_envia ? 'on' : ''} mb-2`}>
                                        <Form.Check type="switch" id={`set-env-${s.id}`} checked={!!s.ia_envia} onChange={(e) => mudarSetor(s.id, 'ia_envia', e.target.checked)}
                                            label={<strong>IA envia a resposta sem a minha aprovação</strong>} />
                                        <div className="small">
                                            {s.ia_envia
                                                ? 'Ligado: as respostas da IA saem direto pelo WhatsApp. Depois de 2 respostas seguidas sem o cliente escrever, ela volta a esperar você. Confira o histórico na aba Vendedores IA.'
                                                : 'Desligado: cada resposta da IA espera você aprovar na aba Vendedores IA.'}
                                        </div>
                                    </div>
                                )}
                                <div className="row g-2">
                                    <div className="col-md-4"><Form.Control size="sm" maxLength={40} placeholder="Nome no menu" value={s.nome} onChange={(e) => mudarSetor(s.id, 'nome', e.target.value)} /></div>
                                    <div className="col-md-8"><Form.Control size="sm" maxLength={120} placeholder="Descrição curta no menu" value={s.descricao} onChange={(e) => mudarSetor(s.id, 'descricao', e.target.value)} /></div>
                                    <div className="col-12"><Form.Control size="sm" as="textarea" rows={2} maxLength={500} placeholder="Resposta do bot quando a pessoa escolhe este setor" value={s.mensagem} onChange={(e) => mudarSetor(s.id, 'mensagem', e.target.value)} /></div>
                                </div>
                            </div>
                        ))}
                        <p className="small text-muted mb-0 mt-2">
                            <i className="bi bi-info-circle me-1"></i>"IA pode ver": o Claude e o Antigravity (skill vendas) só enxergam as conversas dos setores marcados. As respostas deles continuam esperando a sua aprovação.
                        </p>
                    </>
                )}
            </Modal.Body>
            <Modal.Footer>
                <button type="button" className="btn btn-light" onClick={onHide}>Cancelar</button>
                <button type="button" className="btn btn-primary" disabled={!cfg || salvando} onClick={salvar}>{salvando && <Spinner size="sm" className="me-1" />}Salvar</button>
            </Modal.Footer>
        </Modal>
    );
};

const Atendimento = ({ abrirContato, aoMudar }) => {
    const [setor, setSetor] = useState('');
    const [situacao, setSituacao] = useState('ABERTAS');
    const [busca, setBusca] = useState('');
    const [dados, setDados] = useState({ itens: [], por_setor: {} });
    const [carregando, setCarregando] = useState(true);
    const [aberto, setAberto] = useState(null);
    const [texto, setTexto] = useState('');
    const [enviando, setEnviando] = useState(false);
    const [versaoConversa, setVersaoConversa] = useState(0);
    const [config, setConfig] = useState(false);
    const [cfgSetores, setCfgSetores] = useState([]);

    const carregarCfg = useCallback(() => api.get(`${BASE}/atendimento/config`).then(({ data }) => setCfgSetores(data.setores)).catch(() => {}), []);
    useEffect(() => { carregarCfg(); }, [carregarCfg]);

    const carregar = useCallback(async () => {
        try {
            const { data } = await api.get(`${BASE}/atendimento/conversas`, { params: { setor: setor || undefined, situacao, busca: busca || undefined } });
            setDados(data);
            setAberto((a) => (a ? data.itens.find((i) => i.id === a.id) || a : a));
        } catch (e) { toast.error(msgErro(e, 'Não consegui carregar as conversas.')); }
        setCarregando(false);
    }, [setor, situacao, busca]);
    useEffect(() => { setCarregando(true); const t0 = setTimeout(carregar, busca ? 350 : 0); const t = setInterval(() => { carregar(); setVersaoConversa((v) => v + 1); }, 6000); return () => { clearTimeout(t0); clearInterval(t); }; }, [carregar, busca]);

    const abrir = (c) => {
        setAberto(c); setTexto('');
        if (c.nao_lidas) api.post(`${BASE}/atendimento/${c.id}/lida`).then(carregar).catch(() => {});
    };
    const acao = async (caminho, corpo, ok) => {
        try {
            const { data } = await api.post(`${BASE}/atendimento/${aberto.id}/${caminho}`, corpo || {});
            if (data?.aviso) toast.warning(data.aviso); else if (ok) toast.success(ok);
            carregar(); setVersaoConversa((v) => v + 1); aoMudar();
            return true;
        } catch (e) { toast.error(msgErro(e, 'Não deu certo.')); return false; }
    };
    const responder = async () => {
        if (!texto.trim()) return;
        setEnviando(true);
        if (await acao('responder', { texto })) setTexto('');
        setEnviando(false);
    };
    const contagem = (id) => dados.por_setor?.[id] || { abertas: 0, nao_lidas: 0 };
    const nomeSetor = (id) => cfgSetores.find((s) => s.id === id)?.nome || SETORES_UI.find((s) => s.id === id)?.nome || 'Sem setor';
    const iaVe = (id) => cfgSetores.find((s) => s.id === id)?.ia;

    return (
        <>
            <div className="az-mkt-setores mb-3">
                {[{ id: '', nome: 'Todos', icone: 'bi-inboxes' }, ...SETORES_UI, { id: 'MENU', nome: 'No menu do bot', icone: 'bi-list-ol' }].map((s) => {
                    const n = s.id === '' ? Object.values(dados.por_setor || {}).reduce((t, x) => ({ abertas: t.abertas + x.abertas, nao_lidas: t.nao_lidas + x.nao_lidas }), { abertas: 0, nao_lidas: 0 }) : contagem(s.id);
                    const desligado = s.id && s.id !== 'MENU' && cfgSetores.length && !cfgSetores.find((x) => x.id === s.id)?.ativo;
                    const ativo = s.id === 'MENU' ? situacao === 'MENU' : setor === s.id && situacao !== 'MENU';
                    return (
                        <button type="button" key={s.id || 'todos'} className={`az-mkt-setor ${ativo ? 'on' : ''} ${desligado ? 'is-off' : ''}`}
                            onClick={() => { if (s.id === 'MENU') { setSetor(''); setSituacao('MENU'); } else { setSetor(s.id); if (situacao === 'MENU') setSituacao('ABERTAS'); } }}>
                            <i className={`bi ${s.icone}`}></i>
                            <span>{s.id && s.id !== 'MENU' ? nomeSetor(s.id) : s.nome}</span>
                            <strong>{n.abertas}</strong>
                            {n.nao_lidas > 0 && <span className="az-mkt-badge">{n.nao_lidas}</span>}
                            {s.id && iaVe(s.id) && <i className="bi bi-robot az-mkt-setor__ia" title="A IA vê este setor"></i>}
                        </button>
                    );
                })}
                <button type="button" className="btn btn-outline-secondary ms-auto" onClick={() => setConfig(true)}><i className="bi bi-gear me-1"></i>Setores e bot</button>
            </div>

            <div className="az-mkt-atend">
                <div className="az-mkt-atend__lista az-mkt-bloco">
                    <div className="d-flex gap-2 mb-2">
                        <Form.Control size="sm" placeholder="Buscar nome, empresa ou número" value={busca} onChange={(e) => setBusca(e.target.value)} />
                        <Form.Select size="sm" style={{ maxWidth: 150 }} value={situacao} onChange={(e) => setSituacao(e.target.value)}>
                            <option value="ABERTAS">Abertas</option>
                            <option value="AGUARDANDO">Esperando</option>
                            <option value="EM_ATENDIMENTO">Em atendimento</option>
                            <option value="MENU">No menu</option>
                            <option value="ENCERRADO">Encerradas</option>
                            <option value="TODAS">Todas</option>
                        </Form.Select>
                    </div>
                    {carregando ? <div className="text-center py-4"><Spinner size="sm" /></div> : dados.itens.length === 0 ? (
                        <div className="small text-muted text-center py-4">Nenhuma conversa aqui.</div>
                    ) : dados.itens.map((c) => {
                        const st = SITUACAO_UI[c.atendimento] || SITUACAO_UI.ENCERRADO;
                        return (
                            <button type="button" key={c.id} className={`az-mkt-atend__item ${aberto?.id === c.id ? 'on' : ''}`} onClick={() => abrir(c)}>
                                <div className="d-flex align-items-center gap-2">
                                    <strong className="text-truncate">{c.nome || fone(c.telefone)}</strong>
                                    {c.nao_lidas > 0 && <span className="az-mkt-badge">{c.nao_lidas}</span>}
                                    <span className="small text-muted ms-auto">{dataCurta(c.ultima_mensagem_em)}</span>
                                </div>
                                <div className="small text-muted text-truncate">{c.ultima_mensagem || '-'}</div>
                                <div className="d-flex gap-1 mt-1 flex-wrap">
                                    <Selo cls={st.cls}>{st.nome}</Selo>
                                    {c.setor && <span className="az-mkt-chip">{nomeSetor(c.setor)}</span>}
                                    {c.atendente && <span className="az-mkt-chip"><i className="bi bi-person me-1"></i>{c.atendente}</span>}
                                </div>
                            </button>
                        );
                    })}
                </div>

                <div className="az-mkt-atend__chat az-mkt-bloco">
                    {!aberto ? (
                        <div className="text-center text-muted py-5"><i className="bi bi-chat-left-text fs-2 d-block mb-2"></i>Escolha uma conversa.</div>
                    ) : (
                        <>
                            <div className="d-flex align-items-start gap-2 flex-wrap mb-2">
                                <div className="flex-grow-1">
                                    <strong>{aberto.nome || fone(aberto.telefone)}</strong>
                                    <div className="small text-muted">{fone(aberto.telefone)}{aberto.empresa ? ` · ${aberto.empresa}` : ''} · {nomeEtapa(aberto.etapa)}</div>
                                </div>
                                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => abrirContato({ ...aberto })} title="Ficha do contato"><i className="bi bi-person-lines-fill"></i></button>
                                {aberto.atendimento !== 'EM_ATENDIMENTO' && aberto.atendimento !== 'ENCERRADO' && (
                                    <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => acao('assumir', null, 'Você assumiu o atendimento.')}><i className="bi bi-hand-index me-1"></i>Assumir</button>
                                )}
                                <Form.Select size="sm" style={{ maxWidth: 170 }} value="" onChange={(e) => e.target.value && acao('transferir', { setor: e.target.value }, 'Conversa transferida.')}>
                                    <option value="">Transferir para...</option>
                                    {SETORES_UI.filter((s) => s.id !== aberto.setor).map((s) => <option key={s.id} value={s.id}>{nomeSetor(s.id)}</option>)}
                                </Form.Select>
                                {aberto.atendimento !== 'ENCERRADO' && (
                                    <button type="button" className="btn btn-sm btn-outline-success" onClick={() => window.confirm('Encerrar este atendimento?') && acao('encerrar', null, 'Atendimento encerrado.')}><i className="bi bi-check2-circle me-1"></i>Encerrar</button>
                                )}
                            </div>
                            {aberto.setor && iaVe(aberto.setor) && (
                                <div className="small az-mkt-aviso-ia mb-2"><i className="bi bi-robot me-1"></i>Setor liberado para a IA: o Claude e o Antigravity podem escrever respostas aqui, que esperam a sua aprovação na aba Vendedores IA.</div>
                            )}
                            <Conversa idContato={aberto.id} versao={versaoConversa} />
                            {aberto.optout ? (
                                <div className="small text-danger mt-2"><i className="bi bi-slash-circle me-1"></i>Este contato pediu para não receber mensagens.</div>
                            ) : (
                                <div className="d-flex gap-2 mt-2 align-items-end">
                                    <Form.Control as="textarea" rows={2} maxLength={4000} placeholder="Escreva a resposta (Ctrl+Enter envia)" value={texto}
                                        onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && e.ctrlKey) responder(); }} />
                                    <button type="button" className="btn btn-success" disabled={enviando || !texto.trim()} onClick={responder}>
                                        {enviando ? <Spinner size="sm" /> : <i className="bi bi-send"></i>}
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
            <SetoresConfig show={config} onHide={() => setConfig(false)} aoSalvar={() => { carregarCfg(); carregar(); }} />
        </>
    );
};

// App Azun SaaS no celular: pareamento por código (o login do dono é sessão única)
const AppCelular = () => {
    const [aparelhos, setAparelhos] = useState([]);
    const [codigo, setCodigo] = useState(null);
    const [agora, setAgora] = useState(Date.now());
    const carregar = useCallback(() => api.get(`${BASE}/app/aparelhos`).then(({ data }) => setAparelhos(data)).catch(() => {}), []);
    useEffect(() => { carregar(); }, [carregar]);
    useEffect(() => {
        if (!codigo) return undefined;
        const t = setInterval(() => { setAgora(Date.now()); carregar(); }, 3000);
        return () => clearInterval(t);
    }, [codigo, carregar]);
    const gerar = async () => {
        try { const { data } = await api.post(`${BASE}/app/codigo`); setCodigo(data); setAgora(Date.now()); } catch (e) { toast.error(msgErro(e, 'Não consegui gerar o código.')); }
    };
    const remover = async (a) => {
        if (!window.confirm(`Desconectar "${a.nome}"? O app nesse celular para de funcionar até parear de novo.`)) return;
        try { await api.delete(`${BASE}/app/aparelhos/${a.id}`); toast.success('Celular desconectado.'); carregar(); } catch (e) { toast.error(msgErro(e, 'Não consegui desconectar.')); }
    };
    const restante = codigo ? Math.max(0, Math.round((new Date(codigo.expira).getTime() - agora) / 1000)) : 0;
    return (
        <div className="row g-3">
            <div className="col-lg-6">
                <div className="az-mkt-bloco">
                    <h6 className="fw-bold mb-2"><i className="bi bi-phone me-2"></i>Conectar o app Azun SaaS</h6>
                    <p className="small text-muted">O app do celular tem o assistente de voz (Íris e Atlas), as conversas, o funil, a IA, os posts e as lojas. Ele entra com um código, sem a sua senha, e não derruba o seu login do painel.</p>
                    {codigo && restante > 0 ? (
                        <div className="text-center my-3">
                            <div className="small text-muted">Digite no app:</div>
                            <div style={{ fontSize: '2.6rem', fontWeight: 900, letterSpacing: '.3em' }}>{codigo.codigo}</div>
                            <div className="small text-muted">Vale por mais {Math.floor(restante / 60)}:{String(restante % 60).padStart(2, '0')}</div>
                        </div>
                    ) : (
                        <button type="button" className="btn btn-primary" onClick={gerar}><i className="bi bi-key me-1"></i>Gerar código</button>
                    )}
                </div>
            </div>
            <div className="col-lg-6">
                <div className="az-mkt-bloco">
                    <h6 className="fw-bold mb-2"><i className="bi bi-shield-lock me-2"></i>Celulares conectados</h6>
                    {!aparelhos.length && <div className="small text-muted">Nenhum celular conectado.</div>}
                    {aparelhos.map((a) => (
                        <div key={a.id} className="d-flex justify-content-between align-items-center py-2 border-bottom">
                            <div><div className="fw-bold">{a.nome}</div><div className="small text-muted">Conectado em {dataCurta(a.criado_em)} · usado {dataCurta(a.visto_em)}</div></div>
                            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => remover(a)}>Desconectar</button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

const ABAS = [
    { id: 'atendimento', nome: 'Atendimento', icone: 'bi-chat-square-text' },
    { id: 'funil', nome: 'Funil de vendas', icone: 'bi-kanban' },
    { id: 'contatos', nome: 'Contatos', icone: 'bi-people' },
    { id: 'whatsapp', nome: 'WhatsApp', icone: 'bi-whatsapp' },
    { id: 'meta', nome: 'Facebook e Instagram', icone: 'bi-instagram' },
    { id: 'posts', nome: 'Posts', icone: 'bi-images' },
    { id: 'ia', nome: 'Vendedores IA', icone: 'bi-robot' },
    { id: 'app', nome: 'App no celular', icone: 'bi-phone' },
];

// Três páginas separadas no menu: Atendimento (chat), Funil de vendas e Marketing
const SECOES = {
    atendimento: { titulo: 'Atendimento', descricao: 'Conversas do WhatsApp da Azun por setor: responda, transfira e encerre. O bot de menu separa Comercial, Suporte, Financeiro e Revenda.', abas: ['atendimento'], kpis: false },
    funil: { titulo: 'Funil de vendas', descricao: 'Arraste os leads entre as etapas, do primeiro contato ao fechamento.', abas: ['funil'], kpis: true },
    contatos: { titulo: 'Contatos', descricao: 'Todos os contatos do marketing: importe listas em CSV, filtre, edite e veja a conversa de cada um.', abas: ['contatos'], kpis: false },
    posts: { titulo: 'Posts', descricao: 'Publique e agende posts na Página do Facebook e no Instagram da Azun.', abas: ['posts'], kpis: false },
    marketing: { titulo: 'Marketing', descricao: 'Disparos de WhatsApp, conexão com o Facebook e Instagram e os vendedores IA.', abas: ['whatsapp', 'meta', 'ia', 'app'], kpis: true },
};
const ROTA_DA_ABA = { atendimento: '/admin/saas/atendimento', funil: '/admin/saas/funil', contatos: '/admin/saas/contatos', posts: '/admin/saas/posts' };

const MarketingPage = ({ secao = 'marketing' }) => {
    const [params, setParams] = useSearchParams();
    const cfgSecao = SECOES[secao] || SECOES.marketing;
    const abasDaSecao = ABAS.filter((a) => cfgSecao.abas.includes(a.id));
    const pedida = params.get('aba');
    const aba = cfgSecao.abas.includes(pedida) ? pedida : cfgSecao.abas[0];
    const [resumo, setResumo] = useState(null);
    const [etiquetas, setEtiquetas] = useState([]);
    const [versao, setVersao] = useState(0);
    const [contato, setContato] = useState(null);

    const carregarBase = useCallback(async () => {
        try {
            const [{ data: r }, { data: e }] = await Promise.all([api.get(`${BASE}/resumo`), api.get(`${BASE}/etiquetas`)]);
            setResumo(r); setEtiquetas(e);
        } catch (_) {}
    }, []);
    useEffect(() => { carregarBase(); }, [carregarBase, versao]);
    const aoMudar = () => setVersao((v) => v + 1);

    const salvarContato = async () => {
        try {
            await api.patch(`${BASE}/contatos/${contato.id}`, { etapa: contato.etapa, nome: contato.nome, email: contato.email, empresa: contato.empresa, etiquetas: contato.etiquetas, observacao: contato.observacao, optout: contato.optout });
            toast.success('Contato salvo.');
            setContato(null); aoMudar();
        } catch (e) { toast.error(msgErro(e, 'Não consegui salvar.')); }
    };
    const apagarContato = async () => {
        if (!window.confirm('Apagar este contato? Isso não pode ser desfeito.')) return;
        try { await api.delete(`${BASE}/contatos/${contato.id}`); setContato(null); aoMudar(); } catch (e) { toast.error(msgErro(e, 'Não consegui apagar.')); }
    };

    // Links antigos (/admin/saas/marketing?aba=atendimento) vão para a página nova
    if (secao === 'marketing' && ROTA_DA_ABA[pedida]) return <Navigate to={ROTA_DA_ABA[pedida]} replace />;

    const header = (
        <div>
            <h4 className="fw-bold mb-1">{cfgSecao.titulo}</h4>
            <p className="text-muted mb-3">{cfgSecao.descricao}</p>
            {abasDaSecao.length > 1 && <div className="az-segment">
                {abasDaSecao.map((a) => (
                    <button type="button" key={a.id} className={aba === a.id ? 'on' : ''} onClick={() => setParams({ aba: a.id })}><i className={`bi ${a.icone}`}></i>{a.nome}{a.id === 'ia' && resumo?.ia_aguardando ? <span className="az-mkt-badge">{resumo.ia_aguardando}</span> : null}{a.id === 'atendimento' && resumo?.nao_lidas ? <span className="az-mkt-badge">{resumo.nao_lidas}</span> : null}</button>
                ))}
            </div>}
        </div>
    );

    return (
        <PageContainer header={header}>
            {resumo && cfgSecao.kpis && (
                <div className="az-forn-kpis mb-4">
                    <Kpi icone="bi-people" rotulo="Contatos" valor={resumo.total} />
                    <Kpi icone="bi-chat-dots" rotulo="Em conversa" valor={resumo.etapas.EM_CONVERSA || 0} />
                    <Kpi icone="bi-trophy" rotulo="Fechados" valor={resumo.etapas.FECHADO || 0} />
                    <Kpi icone="bi-send" rotulo="Campanhas enviando" valor={resumo.campanhas_ativas} />
                    <Kpi icone="bi-robot" rotulo="Respostas da IA esperando você" valor={resumo.ia_aguardando || 0} />
                </div>
            )}

            {aba === 'atendimento' && <Atendimento abrirContato={setContato} aoMudar={aoMudar} />}
            {aba === 'funil' && <Funil etiquetas={etiquetas} abrirContato={setContato} versao={versao} />}
            {aba === 'contatos' && <Contatos etiquetas={etiquetas} abrirContato={setContato} versao={versao} aoMudar={aoMudar} />}
            {aba === 'whatsapp' && <WhatsApp etiquetas={etiquetas} aoMudar={aoMudar} />}
            {aba === 'meta' && <Meta parte="config" />}
            {aba === 'posts' && <Meta parte="posts" />}
            {aba === 'ia' && <VendedoresIA aoMudar={aoMudar} />}
            {aba === 'app' && <AppCelular />}

            <Modal show={!!contato} onHide={() => setContato(null)} centered>
                {contato && (
                    <>
                        <Modal.Header closeButton><Modal.Title>{contato.nome || fone(contato.telefone)}</Modal.Title></Modal.Header>
                        <Modal.Body>
                            <div className="d-flex gap-2 align-items-center mb-3 flex-wrap">
                                <span><i className="bi bi-whatsapp me-1"></i>{fone(contato.telefone)}</span>
                                <a className="btn btn-sm btn-outline-success" href={`https://wa.me/${contato.telefone}`} target="_blank" rel="noreferrer"><i className="bi bi-box-arrow-up-right me-1"></i>Abrir conversa</a>
                                <span className="small text-muted ms-auto"><i className={`bi ${ICONE_ORIGEM[contato.origem]} me-1`}></i>{ORIGENS[contato.origem]}</span>
                            </div>
                            <Form.Label>Etapa do funil</Form.Label>
                            <Form.Select className="mb-2" value={contato.etapa} onChange={(e) => setContato({ ...contato, etapa: e.target.value })}>
                                {ETAPAS.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
                            </Form.Select>
                            <Form.Label>Nome</Form.Label>
                            <Form.Control className="mb-2" value={contato.nome || ''} onChange={(e) => setContato({ ...contato, nome: e.target.value })} />
                            <div className="row g-2">
                                <div className="col-6"><Form.Label>E-mail</Form.Label><Form.Control value={contato.email || ''} onChange={(e) => setContato({ ...contato, email: e.target.value })} /></div>
                                <div className="col-6"><Form.Label>Empresa</Form.Label><Form.Control value={contato.empresa || ''} onChange={(e) => setContato({ ...contato, empresa: e.target.value })} /></div>
                            </div>
                            <Form.Label className="mt-2">Etiquetas</Form.Label>
                            <Form.Control className="mb-2" value={contato.etiquetas || ''} onChange={(e) => setContato({ ...contato, etiquetas: e.target.value })} />
                            <Form.Label>Anotações</Form.Label>
                            <Form.Control as="textarea" rows={3} value={contato.observacao || ''} onChange={(e) => setContato({ ...contato, observacao: e.target.value })} />
                            <Form.Label className="mt-3 fw-bold">Conversa no WhatsApp de marketing</Form.Label>
                            <Conversa idContato={contato.id} />
                            <Form.Check className="mt-3" id="mkt-optout" checked={!!contato.optout} onChange={(e) => setContato({ ...contato, optout: e.target.checked })} label="Não enviar mensagens para este contato (pediu para sair)" />
                            <div className="small text-muted mt-2">
                                {contato.carteira && <>Carteira: {contato.carteira} · </>}
                                {contato.tem_cpf && <>CPF guardado com criptografia · </>}
                                Cadastrado em {dataCurta(contato.criado_em)}
                            </div>
                        </Modal.Body>
                        <Modal.Footer>
                            <button type="button" className="btn btn-outline-danger me-auto" onClick={apagarContato}><i className="bi bi-trash"></i></button>
                            <button type="button" className="btn btn-light" onClick={() => setContato(null)}>Cancelar</button>
                            <button type="button" className="btn btn-primary" onClick={salvarContato}>Salvar</button>
                        </Modal.Footer>
                    </>
                )}
            </Modal>
        </PageContainer>
    );
};

export default MarketingPage;
