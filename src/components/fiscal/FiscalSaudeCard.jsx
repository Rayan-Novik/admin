import React, { useEffect, useState } from 'react';
import { Modal, Spinner, Form } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { CheckCircle2, AlertTriangle, XCircle, RefreshCw, Sparkles, ChevronDown, ChevronUp } from 'lucide-react';
import api from '../../services/api';

// "Posso vender?" — checagem simples para o comerciante.
// O backend (GET /fiscal/regras/diagnostico) diz o que pode dar errado na nota
// e o botão "Configuração recomendada" cria só o que falta, sem mexer no que existe.

const NIVEL = {
    erro: { Icon: XCircle, cor: 'var(--az-danger, #f23d4f)', fundo: 'rgba(242,61,79,0.08)', rotulo: 'Impede a venda' },
    aviso: { Icon: AlertTriangle, cor: 'var(--az-warning, #c27a00)', fundo: 'rgba(255,170,0,0.10)', rotulo: 'Atenção' },
    ok: { Icon: CheckCircle2, cor: 'var(--az-success, #00a650)', fundo: 'rgba(0,166,80,0.08)', rotulo: 'OK' }
};

const FiscalSaudeCard = ({ onAbrirAba, onConfigurado }) => {
    const navigate = useNavigate();
    const [diag, setDiag] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [mostrarOk, setMostrarOk] = useState(false);
    const [modal, setModal] = useState(false);
    const [aplicando, setAplicando] = useState(false);
    const [aliqIcms, setAliqIcms] = useState('');

    const carregar = async () => {
        setCarregando(true);
        try {
            const { data } = await api.get('/fiscal/regras/diagnostico');
            setDiag(data);
        } catch {
            setDiag(null);
        } finally {
            setCarregando(false);
        }
    };

    useEffect(() => { carregar(); }, []);

    const executarAcao = (acao) => {
        if (!acao) return;
        if (acao.link) return navigate(acao.link);
        if (acao.acao_local === 'configuracao-recomendada') return setModal(true);
        if (acao.acao_local?.startsWith('aba-')) {
            onAbrirAba?.(acao.acao_local.replace('aba-', ''));
            document.getElementById('regras-detalhadas')?.scrollIntoView({ behavior: 'smooth' });
        }
    };

    const aplicarRecomendada = async () => {
        setAplicando(true);
        try {
            const { data } = await api.post('/fiscal/regras/configuracao-recomendada', {
                aliquota_icms_interna: aliqIcms === '' ? undefined : Number(String(aliqIcms).replace(',', '.'))
            });
            if (data.criadas?.length) toast.success(`Pronto! ${data.criadas.length} regra(s) criada(s).`);
            else toast.info('Nada foi criado: sua loja já tinha essas regras.');
            (data.pendentes || []).filter(p => !p.startsWith('IBS/CBS de 2027')).forEach(p => toast.warn(p));
            setModal(false);
            await carregar();
            onConfigurado?.();
        } catch (e) {
            toast.error(e.response?.data?.error || 'Não foi possível aplicar a configuração.');
        } finally {
            setAplicando(false);
        }
    };

    if (carregando) {
        return (
            <div className="az-saude-card mb-4 d-flex align-items-center gap-2 text-muted">
                <Spinner animation="border" size="sm" /> Verificando se sua loja está pronta para emitir notas...
            </div>
        );
    }
    if (!diag) {
        return (
            <div className="az-saude-card mb-4 d-flex align-items-center justify-content-between">
                <span className="text-muted">Não foi possível verificar a configuração fiscal agora.</span>
                <button type="button" className="btn btn-outline-primary btn-sm" onClick={carregar}>Tentar de novo</button>
            </div>
        );
    }

    const problemas = diag.itens.filter(i => i.nivel !== 'ok');
    const oks = diag.itens.filter(i => i.nivel === 'ok');
    const temRecomendada = diag.itens.some(i => i.acao?.acao_local === 'configuracao-recomendada');
    const ehSimples = diag.regime === 'SIMPLES_NACIONAL';
    const cabecalho = diag.pode_vender
        ? (diag.resumo.avisos
            ? { ...NIVEL.aviso, titulo: 'Você pode vender', sub: `${diag.resumo.avisos} ponto(s) para ficar de olho.` }
            : { ...NIVEL.ok, titulo: 'Tudo certo para vender', sub: 'Suas notas fiscais estão configuradas.' })
        : { ...NIVEL.erro, titulo: `${diag.resumo.erros} problema(s) podem barrar suas notas`, sub: 'Resolva os itens em vermelho antes de vender com nota.' };

    const Linha = ({ item }) => {
        const n = NIVEL[item.nivel];
        return (
            <div className="az-saude-item" style={{ borderLeftColor: n.cor }}>
                <n.Icon size={20} style={{ color: n.cor, flexShrink: 0, marginTop: 2 }} />
                <div className="flex-grow-1 min-w-0">
                    <div className="fw-semibold">{item.titulo}</div>
                    {item.detalhe && <div className="small text-muted mt-1">{item.detalhe}</div>}
                    {item.amostra?.length > 0 && (
                        <div className="small mt-2 d-flex flex-wrap gap-1">
                            {item.amostra.map(p => (
                                <span key={p.id} className="az-saude-chip">{p.nome}{p.ncm ? ` · ${p.ncm}` : ' · sem NCM'}</span>
                            ))}
                        </div>
                    )}
                </div>
                {item.acao && (
                    <button
                        type="button"
                        className={`btn btn-sm flex-shrink-0 ${item.nivel === 'erro' ? 'btn-primary' : 'btn-outline-primary'}`}
                        onClick={() => executarAcao(item.acao)}
                    >
                        {item.acao.label}
                    </button>
                )}
            </div>
        );
    };

    return (
        <>
            <div className="az-saude-card mb-4">
                <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
                    <div className="az-saude-selo" style={{ background: cabecalho.fundo, color: cabecalho.cor }}>
                        <cabecalho.Icon size={26} />
                    </div>
                    <div className="flex-grow-1">
                        <div className="small text-muted">Posso vender com nota fiscal?</div>
                        <h5 className="fw-bold mb-0">{cabecalho.titulo}</h5>
                        <div className="small text-muted">
                            {cabecalho.sub}
                            {diag.regime_label && <> · Regime: <strong>{diag.regime_label}</strong></>}
                        </div>
                    </div>
                    <div className="d-flex gap-2">
                        {temRecomendada && (
                            <button type="button" className="btn btn-primary" onClick={() => setModal(true)}>
                                <Sparkles size={16} className="me-2" />Configuração recomendada
                            </button>
                        )}
                        <button type="button" className="btn btn-outline-secondary" onClick={carregar} title="Verificar de novo">
                            <RefreshCw size={16} />
                        </button>
                    </div>
                </div>

                <div className="d-flex flex-column gap-2">
                    {problemas.map(i => <Linha key={i.id} item={i} />)}
                </div>

                {oks.length > 0 && (
                    <>
                        <button type="button" className="btn btn-link btn-sm px-0 mt-2 text-decoration-none" onClick={() => setMostrarOk(v => !v)}>
                            {mostrarOk ? <ChevronUp size={16} /> : <ChevronDown size={16} />} {oks.length} item(ns) já estão certos
                        </button>
                        {mostrarOk && <div className="d-flex flex-column gap-2 mt-2">{oks.map(i => <Linha key={i.id} item={i} />)}</div>}
                    </>
                )}
            </div>

            <Modal show={modal} onHide={() => !aplicando && setModal(false)} centered>
                <Modal.Header closeButton className="az-modal-head-bs">
                    <Modal.Title className="fs-5 fw-bold">Configuração recomendada</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <p className="mb-2">
                        Vamos criar as regras básicas para o regime <strong>{diag.regime_label || 'da sua loja'}</strong>:
                    </p>
                    <ul className="small mb-3">
                        {ehSimples ? (
                            <>
                                <li><strong>ICMS:</strong> CSOSN 102 (o imposto já é pago no DAS, sem destaque na nota).</li>
                                <li><strong>PIS e COFINS:</strong> CST 49 (também pagos no DAS).</li>
                            </>
                        ) : (
                            <>
                                <li><strong>ICMS:</strong> CST 00 com a alíquota interna do seu estado (informe abaixo).</li>
                                <li><strong>PIS e COFINS:</strong> alíquotas padrão do {diag.regime_label}.</li>
                            </>
                        )}
                        <li><strong>Reforma Tributária:</strong> IBS 0,1% e CBS 0,9% (ano de teste 2026), válida até 31/12/2026.</li>
                    </ul>
                    {!ehSimples && (
                        <Form.Group className="mb-3">
                            <Form.Label className="small fw-semibold">Alíquota interna de ICMS do seu estado (%)</Form.Label>
                            <Form.Control
                                type="text"
                                inputMode="decimal"
                                placeholder="Ex.: 20"
                                value={aliqIcms}
                                onChange={e => setAliqIcms(e.target.value.replace(/[^\d.,]/g, ''))}
                            />
                            <Form.Text>Na dúvida, pergunte ao seu contador. Sem esse valor, o ICMS não é criado.</Form.Text>
                        </Form.Group>
                    )}
                    <div className="az-saude-aviso small">
                        <strong>Sem riscos:</strong> nenhuma regra que você já tem é alterada ou apagada; só é criado o que falta.
                        Mesmo assim, mostre ao seu contador. Produtos com tributação especial (bebidas, cigarros, combustíveis,
                        substituição tributária) precisam de regras próprias.
                    </div>
                </Modal.Body>
                <Modal.Footer>
                    <button type="button" className="btn btn-outline-secondary" onClick={() => setModal(false)} disabled={aplicando}>Cancelar</button>
                    <button type="button" className="btn btn-primary" onClick={aplicarRecomendada} disabled={aplicando}>
                        {aplicando ? <Spinner animation="border" size="sm" /> : 'Criar regras'}
                    </button>
                </Modal.Footer>
            </Modal>
        </>
    );
};

export default FiscalSaudeCard;
