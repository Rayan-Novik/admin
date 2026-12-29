import React, { useState, useEffect, useCallback } from 'react';
import { Row, Col, Card, Table, Form, Spinner, Alert, Modal, Button } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import api from '../../services/api';
import { toast } from 'react-toastify';
import PaginaPadrao from '../../components/ui/PaginaPadrao';
import { formatCurrency } from '../../components/financeiro/ContasModais';

const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
const erroDe = (e, padrao) => e?.response?.data?.message || padrao;
const NOTA_VAZIA = { tipo_contribuinte: 'NAO_CONTRIBUINTE', ie: '', cep: '', logradouro: '', numero: '', bairro: '', municipio: '', uf: '', codigo_municipio_ibge: '' };

// ---------- Ficha do cliente (dados, nota fiscal e crediário) ----------
const FichaCliente = ({ show, idCliente, onHide, onSalvo }) => {
    const novo = !idCliente;
    const [carregando, setCarregando] = useState(false);
    const [form, setForm] = useState({});
    const [usarNota, setUsarNota] = useState(false);
    const [nota, setNota] = useState(NOTA_VAZIA);
    const [cred, setCred] = useState({ ativo: false, existe: false, limite: '', dia_vencimento: '', bloqueado: false, motivo: '' });
    const [credResumo, setCredResumo] = useState(null);
    const [credPermitido, setCredPermitido] = useState(true);
    const [salvando, setSalvando] = useState(false);
    const [buscandoCep, setBuscandoCep] = useState(false);

    useEffect(() => {
        if (!show) return;
        setForm({ nome: '', cpf_cnpj: '', email: '', telefone: '' });
        setUsarNota(false); setNota(NOTA_VAZIA); setCredResumo(null);
        setCred({ ativo: false, existe: false, limite: '', dia_vencimento: '', bloqueado: false, motivo: '' });
        api.get('/admin/financial/crediario').then(r => {
            setCredPermitido(true);
            if (novo) setCred(c => ({ ...c, limite: r.data?.config?.limite_padrao || '' }));
        }).catch(() => setCredPermitido(false));
        if (novo) return;
        setCarregando(true);
        api.get(`/clientes/${idCliente}`).then(({ data }) => {
            setForm({ nome: data.nome, cpf_cnpj: data.cpf_cnpj, email: data.email, telefone: data.telefone });
            if (data.nota) { setUsarNota(true); setNota({ ...NOTA_VAZIA, ...data.nota }); }
            if (data.crediario) {
                setCredResumo(data.crediario);
                setCred({ ativo: true, existe: true, limite: data.crediario.limite, dia_vencimento: data.crediario.dia_vencimento ?? '', bloqueado: data.crediario.bloqueado, motivo: data.crediario.motivo_bloqueio || '' });
            }
        }).catch(err => { toast.error(erroDe(err, 'Não foi possível abrir o cliente.')); onHide(); })
            .finally(() => setCarregando(false));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show, idCliente]);

    const buscarCep = async () => {
        const cep = nota.cep.replace(/\D/g, '');
        if (cep.length !== 8) { toast.warn('Digite o CEP com 8 números.'); return; }
        setBuscandoCep(true);
        try {
            const { data } = await api.get(`/clientes/cep/${cep}`);
            setNota(n => ({ ...n, logradouro: data.logradouro || n.logradouro, bairro: data.bairro || n.bairro, municipio: data.cidade || n.municipio, uf: data.estado || n.uf, codigo_municipio_ibge: data.ibge || n.codigo_municipio_ibge }));
        } catch (err) { toast.error(erroDe(err, 'CEP não encontrado.')); }
        finally { setBuscandoCep(false); }
    };

    const salvar = async (e) => {
        e.preventDefault();
        if (cred.ativo && cred.bloqueado && !cred.motivo.trim()) { toast.warn('Informe o motivo do bloqueio do crediário.'); return; }
        setSalvando(true);
        try {
            const payload = { ...form, nota: usarNota ? nota : null };
            const { data } = novo ? await api.post('/clientes', payload) : await api.put(`/clientes/${idCliente}`, payload);
            const id = novo ? data.id_usuario : idCliente;
            // Crediário (só se a pessoa pode mexer no financeiro)
            if (credPermitido && cred.ativo) {
                if (!cred.existe) await api.post('/admin/financial/crediario/clientes', { id_usuario: id, limite: cred.limite || 0, dia_vencimento: cred.dia_vencimento });
                else await api.put(`/admin/financial/crediario/clientes/${id}`, { limite: cred.limite || 0, dia_vencimento: cred.dia_vencimento, motivo: 'Alterado na ficha do cliente' });
                const bloqueadoAntes = Boolean(credResumo?.bloqueado);
                if (cred.bloqueado !== bloqueadoAntes) await api.post(`/admin/financial/crediario/clientes/${id}/bloqueio`, { bloqueado: cred.bloqueado, motivo: cred.motivo });
            } else if (credPermitido && !cred.ativo && cred.existe) {
                await api.delete(`/admin/financial/crediario/clientes/${id}`);
            }
            toast.success(data.message || 'Cliente salvo.');
            onSalvo();
        } catch (err) { toast.error(erroDe(err, 'Não foi possível salvar o cliente.')); }
        finally { setSalvando(false); }
    };

    const setN = (k, v) => setNota({ ...nota, [k]: v });
    return (
        <Modal show={show} onHide={onHide} centered size="lg">
            <Modal.Header closeButton><Modal.Title>{novo ? 'Novo cliente' : `Cliente · ${form.nome || ''}`}</Modal.Title></Modal.Header>
            <Form onSubmit={salvar}>
                <Modal.Body>
                    {carregando ? <div className="text-center py-5"><Spinner /></div> : (
                        <>
                            <h6 className="az-ficha-titulo">Dados do cliente</h6>
                            <Row className="g-3 mb-4">
                                <Col md={6}><Form.Label className="small fw-semibold mb-1">Nome ou razão social</Form.Label><Form.Control value={form.nome || ''} onChange={e => setForm({ ...form, nome: e.target.value })} required /></Col>
                                <Col md={6}><Form.Label className="small fw-semibold mb-1">CPF ou CNPJ</Form.Label><Form.Control value={form.cpf_cnpj || ''} onChange={e => setForm({ ...form, cpf_cnpj: e.target.value })} placeholder="Opcional (obrigatório para nota)" /></Col>
                                <Col md={6}><Form.Label className="small fw-semibold mb-1">E-mail</Form.Label><Form.Control type="email" value={form.email || ''} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="Opcional" /></Col>
                                <Col md={6}><Form.Label className="small fw-semibold mb-1">Telefone / WhatsApp</Form.Label><Form.Control value={form.telefone || ''} onChange={e => setForm({ ...form, telefone: e.target.value })} placeholder="Opcional" /></Col>
                            </Row>

                            <div className="d-flex justify-content-between align-items-center az-ficha-titulo">
                                <h6 className="mb-0">Dados para nota fiscal</h6>
                                <Form.Check type="switch" id="usar-nota" label="Usar para emitir NF-e" checked={usarNota} onChange={e => setUsarNota(e.target.checked)} />
                            </div>
                            {usarNota ? (
                                <Row className="g-3 mb-4">
                                    <Col md={6}>
                                        <Form.Label className="small fw-semibold mb-1">Tipo</Form.Label>
                                        <Form.Select value={nota.tipo_contribuinte} onChange={e => setN('tipo_contribuinte', e.target.value)}>
                                            <option value="NAO_CONTRIBUINTE">Pessoa física / não contribuinte</option>
                                            <option value="CONTRIBUINTE">Empresa com IE (contribuinte)</option>
                                            <option value="ISENTO">Empresa isenta de IE</option>
                                        </Form.Select>
                                    </Col>
                                    <Col md={6}><Form.Label className="small fw-semibold mb-1">Inscrição estadual</Form.Label><Form.Control value={nota.ie} onChange={e => setN('ie', e.target.value)} placeholder={nota.tipo_contribuinte === 'CONTRIBUINTE' ? 'Obrigatória' : 'Opcional'} /></Col>
                                    <Col md={4}>
                                        <Form.Label className="small fw-semibold mb-1">CEP</Form.Label>
                                        <div className="d-flex gap-2">
                                            <Form.Control value={nota.cep} onChange={e => setN('cep', e.target.value)} onBlur={() => nota.cep.replace(/\D/g, '').length === 8 && !nota.codigo_municipio_ibge && buscarCep()} />
                                            <Button variant="outline-secondary" onClick={buscarCep} disabled={buscandoCep}>{buscandoCep ? <Spinner size="sm" /> : 'Buscar'}</Button>
                                        </div>
                                    </Col>
                                    <Col md={6}><Form.Label className="small fw-semibold mb-1">Endereço</Form.Label><Form.Control value={nota.logradouro} onChange={e => setN('logradouro', e.target.value)} /></Col>
                                    <Col md={2}><Form.Label className="small fw-semibold mb-1">Número</Form.Label><Form.Control value={nota.numero} onChange={e => setN('numero', e.target.value)} /></Col>
                                    <Col md={4}><Form.Label className="small fw-semibold mb-1">Bairro</Form.Label><Form.Control value={nota.bairro} onChange={e => setN('bairro', e.target.value)} /></Col>
                                    <Col md={4}><Form.Label className="small fw-semibold mb-1">Cidade</Form.Label><Form.Control value={nota.municipio} onChange={e => setN('municipio', e.target.value)} /></Col>
                                    <Col md={2}>
                                        <Form.Label className="small fw-semibold mb-1">UF</Form.Label>
                                        <Form.Select value={nota.uf} onChange={e => setN('uf', e.target.value)}><option value="">—</option>{UFS.map(u => <option key={u}>{u}</option>)}</Form.Select>
                                    </Col>
                                    <Col md={2}><Form.Label className="small fw-semibold mb-1">Cód. IBGE</Form.Label><Form.Control value={nota.codigo_municipio_ibge} onChange={e => setN('codigo_municipio_ibge', e.target.value)} placeholder="Vem do CEP" /></Col>
                                </Row>
                            ) : <p className="small text-muted mb-4">Ligue para o cliente aparecer em <strong>Emitir NF-e</strong>. Para cupom (NFC-e) basta o CPF.</p>}

                            <div className="d-flex justify-content-between align-items-center az-ficha-titulo">
                                <h6 className="mb-0">Crediário</h6>
                                {credPermitido && <Form.Check type="switch" id="usar-cred" label="Pode comprar no crediário" checked={cred.ativo} onChange={e => setCred({ ...cred, ativo: e.target.checked })} />}
                            </div>
                            {!credPermitido ? <p className="small text-muted mb-0">Seu acesso não permite mexer no crediário.</p> : cred.ativo ? (
                                <>
                                    {credResumo && (
                                        <div className="az-conta-resumo small mb-3">
                                            Deve <strong>{formatCurrency(credResumo.usado)}</strong> · disponível <strong>{formatCurrency(credResumo.disponivel)}</strong>
                                            {credResumo.parcelas_atrasadas > 0 && <span className="text-danger"> · {credResumo.parcelas_atrasadas} parcela(s) atrasada(s)</span>}
                                            {' · '}<Link to="/admin/crediario">ver extrato</Link>
                                        </div>
                                    )}
                                    <Row className="g-3">
                                        <Col md={4}><Form.Label className="small fw-semibold mb-1">Limite (R$)</Form.Label><Form.Control type="number" min="0" step="0.01" value={cred.limite} onChange={e => setCred({ ...cred, limite: e.target.value })} required /></Col>
                                        <Col md={4}><Form.Label className="small fw-semibold mb-1">Vencer sempre no dia</Form.Label><Form.Control type="number" min="1" max="28" value={cred.dia_vencimento} onChange={e => setCred({ ...cred, dia_vencimento: e.target.value })} placeholder="Prazo da finalizadora" /></Col>
                                        <Col md={4} className="d-flex align-items-end"><Form.Check type="switch" id="cred-bloq-ficha" label="Bloqueado" checked={cred.bloqueado} onChange={e => setCred({ ...cred, bloqueado: e.target.checked })} /></Col>
                                        {cred.bloqueado && <Col xs={12}><Form.Label className="small fw-semibold mb-1">Motivo do bloqueio</Form.Label><Form.Control value={cred.motivo} onChange={e => setCred({ ...cred, motivo: e.target.value })} /></Col>}
                                    </Row>
                                </>
                            ) : <p className="small text-muted mb-0">{cred.existe ? 'Ao salvar, o cliente sai do crediário (só é possível se não dever nada).' : 'Ligue para vender a prazo para este cliente, dentro de um limite.'}</p>}
                        </>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="outline-secondary" onClick={onHide}>Cancelar</Button>
                    <Button type="submit" disabled={salvando || carregando}>{salvando ? <Spinner size="sm" /> : 'Salvar cliente'}</Button>
                </Modal.Footer>
            </Form>
        </Modal>
    );
};

const ClientesPage = () => {
    const [dados, setDados] = useState(null);
    const [erro, setErro] = useState('');
    const [busca, setBusca] = useState('');
    const [filtro, setFiltro] = useState('TODOS');
    const [ficha, setFicha] = useState({ show: false, id: null });

    const carregar = useCallback(async (q = '') => {
        try {
            const { data } = await api.get('/clientes', { params: q ? { q } : {} });
            setDados(data); setErro('');
        } catch (err) {
            setErro(err.response?.status === 404 ? 'O backend ainda não tem o cadastro único de clientes. Reinicie o backend para usar esta tela.' : erroDe(err, 'Não foi possível carregar os clientes.'));
        }
    }, []);
    useEffect(() => { const t = setTimeout(() => carregar(busca.trim()), busca ? 350 : 0); return () => clearTimeout(t); }, [busca, carregar]);

    let linhas = dados?.clientes || [];
    if (filtro === 'NOTA') linhas = linhas.filter(c => c.nota);
    if (filtro === 'CREDIARIO') linhas = linhas.filter(c => c.crediario);
    if (filtro === 'DEVENDO') linhas = linhas.filter(c => c.crediario?.usado > 0);

    return (
        <PaginaPadrao
            titulo="Cadastro de clientes"
            descricao="Um cadastro só para a loja: os mesmos clientes do site, do PDV, do Novo pedido, do crediário e da nota fiscal."
            acao={<Button onClick={() => setFicha({ show: true, id: null })}><Plus size={16} className="me-1" />Novo cliente</Button>}
        >
            {erro && <Alert variant="warning">{erro}</Alert>}
            {dados && (
                <Row className="g-3 mb-3">
                    {[['Clientes', dados.totais.clientes], ['Com dados para NF-e', dados.totais.com_nota], ['No crediário', dados.totais.no_crediario]].map(([t, v]) => (
                        <Col xs={4} key={t}><Card className="az-contas-card h-100"><Card.Body><small className="text-muted d-block mb-1">{t}</small><span className="az-contas-valor">{v}</span></Card.Body></Card></Col>
                    ))}
                </Row>
            )}
            <Card className="az-contas-card">
                <Card.Header className="bg-transparent border-bottom-0 pt-3">
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <div className="az-inicio-periodo">
                            {[['TODOS', 'Todos'], ['NOTA', 'Com dados de nota'], ['CREDIARIO', 'Crediário'], ['DEVENDO', 'Devendo']].map(([id, nome]) => (
                                <button key={id} type="button" className={`btn btn-sm ${filtro === id ? 'ativo' : ''}`} onClick={() => setFiltro(id)}>{nome}</button>
                            ))}
                        </div>
                        <div className="position-relative" style={{ minWidth: 260 }}>
                            <Search size={15} className="position-absolute text-muted" style={{ left: 10, top: 10 }} />
                            <Form.Control size="sm" style={{ paddingLeft: 32 }} placeholder="Nome, e-mail, CPF/CNPJ ou telefone" value={busca} onChange={e => setBusca(e.target.value)} />
                        </div>
                    </div>
                </Card.Header>
                <Card.Body className="p-0">
                    {!dados && !erro ? <div className="text-center py-5"><Spinner /></div> : (
                        <Table responsive hover className="align-middle mb-0">
                            <thead><tr><th className="px-4">Cliente</th><th>CPF / CNPJ</th><th>Telefone</th><th>Nota fiscal</th><th>Crediário</th><th className="text-end px-4">Ações</th></tr></thead>
                            <tbody>
                                {linhas.length === 0 ? (
                                    <tr><td colSpan="6" className="text-center text-muted py-5">{busca ? 'Nenhum cliente encontrado.' : 'Nenhum cliente neste filtro.'}</td></tr>
                                ) : linhas.map(c => (
                                    <tr key={c.id_usuario} role="button" onClick={() => setFicha({ show: true, id: c.id_usuario })}>
                                        <td className="px-4"><strong>{c.nome}</strong><small className="d-block text-muted">{c.email || 'sem e-mail'}</small></td>
                                        <td className="small">{c.cpf_cnpj || <span className="text-muted">—</span>}</td>
                                        <td className="small">{c.telefone || <span className="text-muted">—</span>}</td>
                                        <td className="small">{c.nota ? `${c.nota.municipio}/${c.nota.uf}` : <span className="text-muted">—</span>}</td>
                                        <td className="small">
                                            {!c.crediario ? <span className="text-muted">—</span>
                                                : c.crediario.bloqueado ? <span className="az-conta-status st-cancelado">Bloqueado</span>
                                                    : <>{formatCurrency(c.crediario.disponivel)} <span className="text-muted">de {formatCurrency(c.crediario.limite)}</span>{c.crediario.parcelas_atrasadas > 0 && <span className="text-danger d-block">atrasado</span>}</>}
                                        </td>
                                        <td className="text-end px-4"><Button size="sm" variant="outline-secondary" onClick={(e) => { e.stopPropagation(); setFicha({ show: true, id: c.id_usuario }); }}>Editar</Button></td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    )}
                </Card.Body>
            </Card>
            <FichaCliente show={ficha.show} idCliente={ficha.id} onHide={() => setFicha({ show: false, id: null })} onSalvo={() => { setFicha({ show: false, id: null }); carregar(busca.trim()); }} />
        </PaginaPadrao>
    );
};

export default ClientesPage;
