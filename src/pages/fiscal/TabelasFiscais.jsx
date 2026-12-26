import React, { useState, useEffect } from 'react';
import { Row, Col, Form, Spinner, Badge, Alert, Card } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { CustomInput } from '../../components/ui/SearchInput/SearchInput';
import { CtaButton, RedButton } from '../../components/ui/buttons/CtaButton';
import { Plus, Trash2, Search, Database, CheckCircle, AlertTriangle } from 'lucide-react';
import { ScreenHelpCard, CollapsibleAdvanced, FriendlyFieldHelp, HumanCodeDisplay } from '../../components/fiscal/FiscalHelper';

const TabelasFiscais = () => {
    const [tabelaAtiva, setTabelaAtiva] = useState('cfop');
    const [dados, setDados] = useState([]);
    const [loading, setLoading] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [busca, setBusca] = useState('');

    // Validador de NCM em tempo real na RTC
    const [ncmParaValidar, setNcmParaValidar] = useState('22021000');
    const [validandoNcm, setValidandoNcm] = useState(false);
    const [ncmValidadoInfo, setNcmValidadoInfo] = useState(null);

    const initialForm = {
        codigo: '',
        descricao: '',
        tipo_operacao: 'SAIDA',
        aplicacao: 'INTERNA',
        aliquota_nacional: '',
        aliquota_importada: ''
    };

    const [formData, setFormData] = useState(initialForm);

    const flatSelectStyle = {
        height: '48px',
        border: '1px solid var(--az-border)',
        borderRadius: 'var(--az-radius-lg)',
        backgroundColor: 'var(--bg-sidebar, var(--az-surface-2))'
    };

    const tabs = [
        { id: 'cfop', label: 'CFOP (Operações de Venda)', type: 'cfop', icon: 'bi-arrow-left-right' },
        { id: 'ncm', label: 'NCM (Classificação de Produtos)', type: 'ncm', icon: 'bi-box-seam' },
        { id: 'cst-ibs-com-classificacoes', label: 'IBS / CBS (Reforma Tributária)', type: 'cst_ibs', icon: 'bi-cpu' },
        { id: 'csosn', label: 'CSOSN (Simples Nacional)', type: 'csosn', icon: 'bi-shop' },
        { id: 'cst', label: 'CST (Regime Normal ICMS)', type: 'cst_icms', icon: 'bi-building' },
        { id: 'cest', label: 'CEST (Substituição Tributária)', type: 'cest', icon: 'bi-shield-check' },
        { id: 'origem', label: 'Origem da Mercadoria', type: 'origem', icon: 'bi-globe' }
    ];

    const fetchDados = async () => {
        setLoading(true);
        try {
            const { data } = await api.get(`/fiscal/tabelas/${tabelaAtiva}`);
            setDados(Array.isArray(data) ? data : []);
        } catch {
            toast.error('Erro ao carregar registros da tabela fiscal.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setFormData(initialForm);
        setBusca('');
        fetchDados();
    }, [tabelaAtiva]);

    // Validação automática de NCM via RTC
    const validarNcmRTC = async (ncmInput) => {
        const limpo = String(ncmInput || '').replace(/\D/g, '');
        if (limpo.length < 8) {
            setNcmValidadoInfo(null);
            return;
        }
        setValidandoNcm(true);
        try {
            const res = await api.get(`/tabelas-fiscais/rtc/ncm/validar?ncm=${limpo}`);
            if (res.data?.ok) {
                setNcmValidadoInfo({
                    valido: res.data.valido,
                    mensagem: res.data.mensagem,
                    dados: res.data.data
                });
            } else {
                setNcmValidadoInfo({
                    valido: null,
                    mensagem: 'Calculadora RTC indisponível para consulta em tempo real.'
                });
            }
        } catch {
            setNcmValidadoInfo(null);
        } finally {
            setValidandoNcm(false);
        }
    };

    useEffect(() => {
        if (tabelaAtiva === 'ncm') {
            validarNcmRTC(ncmParaValidar);
        }
    }, [tabelaAtiva]);

    const handleSave = async (e) => {
        e.preventDefault();
        if (!formData.codigo || !formData.descricao) {
            return toast.warning('Preencha o código e a descrição.');
        }
        setSalvando(true);
        try {
            await api.post(`/fiscal/tabelas/${tabelaAtiva}`, formData);
            toast.success('Registro salvo com sucesso!');
            setFormData(initialForm);
            fetchDados();
        } catch (error) {
            toast.error(error.response?.data?.message || error.response?.data?.error || 'Erro ao salvar registro.');
        } finally {
            setSalvando(false);
        }
    };

    const handleDelete = async (id, codigo) => {
        const confirmMsg = `Deseja realmente excluir o código ${codigo}? Esta ação é apenas para ajustes solicitados pelo seu contador.`;
        if (!window.confirm(confirmMsg)) return;
        try {
            await api.delete(`/fiscal/tabelas/${tabelaAtiva}/${id}`);
            toast.success('Código removido com sucesso.');
            fetchDados();
        } catch (error) {
            toast.error(error.response?.data?.error || 'Erro ao remover registro.');
        }
    };

    // Busca sem diferenciar acento/maiúscula; no código ignora pontos e traços (1902.19.00 = 19021900)
    const normalizar = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const dadosFiltrados = dados.filter(item => {
        if (!busca) return true;
        const termo = normalizar(busca);
        const termoDigitos = busca.replace(/\D/g, '');
        return (
            normalizar(item.codigo).includes(termo) ||
            (termoDigitos.length >= 2 && String(item.codigo || '').includes(termoDigitos)) ||
            normalizar(item.descricao || item.descricao_reduzida).includes(termo)
        );
    });

    // Tabelas oficiais têm milhares de códigos (NCM ~10 mil): mostra em partes para a tela não travar
    const POR_PAGINA = 100;
    const [limiteVisivel, setLimiteVisivel] = useState(POR_PAGINA);
    useEffect(() => { setLimiteVisivel(POR_PAGINA); }, [busca, tabelaAtiva]);
    const dadosVisiveis = dadosFiltrados.slice(0, limiteVisivel);
    const totalOficiais = dados.filter(d => d.tenant_id === 'GLOBAL').length;
    const totalDaLoja = dados.length - totalOficiais;

    const abaAtualObj = tabs.find(t => t.id === tabelaAtiva);

    return (
        <div className="container-fluid mt-3 pb-5">
            {/* Card explicativo amigável no topo */}
            <ScreenHelpCard
                title="Consulta de Códigos Fiscais"
                description="Consulte e confira os códigos oficiais que o sistema usa automaticamente nas suas notas fiscais (CFOP, NCM, CST, IBS e CBS). As tabelas já vêm configuradas e prontas para o dia a dia da sua loja."
                statusText="Códigos oficiais da Receita Federal e SEFAZ carregados"
                statusType="success"
                icon="bi-search"
            />

            {/* Abas com ícones e rótulos amigáveis */}
            <div className="d-flex flex-wrap gap-2 mb-4 border-bottom pb-3">
                {tabs.map(t => (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() => setTabelaAtiva(t.id)}
                        className={`btn rounded-pill px-3 py-2 fw-semibold small d-flex align-items-center gap-2 ${
                            tabelaAtiva === t.id ? 'btn-primary shadow-sm' : 'btn-light text-secondary border'
                        }`}
                    >
                        <i className={`bi ${t.icon}`}></i>
                        {t.label}
                    </button>
                ))}
            </div>

            {/* Card especial de validação rápida de NCM na RTC oficial */}
            {tabelaAtiva === 'ncm' && (
                <Card className="border-0 shadow-sm rounded-4 mb-4 bg-light p-3 p-md-4">
                    <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-3">
                        <div>
                            <h6 className="fw-bold mb-1 text-dark">
                                <i className="bi bi-shield-check text-primary me-2"></i>
                                Validador de NCM em Tempo Real (Base Oficial Receita Federal)
                            </h6>
                            <span className="small text-muted">
                                Digite o código do seu produto para saber se o NCM é válido na Reforma Tributária e se paga Imposto Seletivo.
                            </span>
                        </div>
                        <div className="d-flex align-items-center gap-2" style={{ maxWidth: '280px' }}>
                            <Form.Control
                                type="text"
                                value={ncmParaValidar}
                                onChange={(e) => {
                                    setNcmParaValidar(e.target.value);
                                    validarNcmRTC(e.target.value);
                                }}
                                placeholder="Ex: 22021000"
                                maxLength={8}
                                className="rounded-3 shadow-none border"
                            />
                            {validandoNcm && <Spinner animation="border" size="sm" variant="primary" />}
                        </div>
                    </div>

                    {ncmValidadoInfo && (
                        <div>
                            {ncmValidadoInfo.valido === true ? (
                                <Alert variant="success" className="rounded-3 border-0 shadow-sm mb-0 p-3">
                                    <div className="d-flex align-items-start gap-2">
                                        <CheckCircle size={20} className="text-success mt-1" />
                                        <div>
                                            <strong className="d-block">
                                                NCM {ncmParaValidar} é VÁLIDO na base oficial da Receita Federal!
                                            </strong>
                                            <div className="small mt-1 text-dark">
                                                {ncmValidadoInfo.dados?.posicao || ncmValidadoInfo.dados?.capitulo || 'Classificação oficial localizada com sucesso.'}
                                            </div>
                                            <div className="d-flex gap-2 mt-2">
                                                <Badge bg={ncmValidadoInfo.dados?.tributadoPeloImpostoSeletivo ? 'danger' : 'secondary'} className="fw-normal">
                                                    {ncmValidadoInfo.dados?.tributadoPeloImpostoSeletivo
                                                        ? '⚠ Sujeito ao Imposto Seletivo'
                                                        : '✓ Isento de Imposto Seletivo'}
                                                </Badge>
                                                {ncmValidadoInfo.dados?.subitem && (
                                                    <span className="small text-muted">• Subitem: {ncmValidadoInfo.dados.subitem}</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </Alert>
                            ) : ncmValidadoInfo.valido === false ? (
                                <Alert variant="warning" className="rounded-3 border-0 shadow-sm mb-0 p-3">
                                    <div className="d-flex align-items-start gap-2">
                                        <AlertTriangle size={20} className="text-warning mt-1" />
                                        <div>
                                            <strong>Aviso: NCM {ncmParaValidar} não localizado na Receita Federal para a vigência atual.</strong>
                                            <p className="mb-0 small text-secondary">
                                                Confira o código na embalagem da mercadoria ou na nota de compra do fornecedor.
                                            </p>
                                        </div>
                                    </div>
                                </Alert>
                            ) : (
                                <Alert variant="light" className="rounded-3 border small mb-0 py-2">
                                    <i className="bi bi-info-circle me-1 text-secondary"></i> {ncmValidadoInfo.mensagem}
                                </Alert>
                            )}
                        </div>
                    )}
                </Card>
            )}

            {/* Cadastro Manual de Códigos Recolhido em "Configurações Avançadas" */}
            {tabelaAtiva !== 'cst-ibs-com-classificacoes' && (
                <CollapsibleAdvanced title={`Adicionar novo código em ${abaAtualObj?.label} (para contador)`}>
                    <Form onSubmit={handleSave}>
                        <Row className="g-3 align-items-end">
                            <Col md={3}>
                                <Form.Label className="small fw-semibold mb-1">
                                    Código Oficial:
                                    <FriendlyFieldHelp text="Código numérico regulamentado pela SEFAZ ou Receita Federal." />
                                </Form.Label>
                                <CustomInput
                                    value={formData.codigo}
                                    onChange={e => setFormData({ ...formData, codigo: e.target.value })}
                                    placeholder={tabelaAtiva === 'cfop' ? 'Ex: 5102' : 'Código'}
                                />
                            </Col>
                            <Col md={tabelaAtiva === 'cfop' || tabelaAtiva === 'ncm' ? 5 : 7}>
                                <Form.Label className="small fw-semibold mb-1">
                                    Descrição:
                                    <FriendlyFieldHelp text="Texto descritivo em linguagem clara para identificar a finalidade do código." />
                                </Form.Label>
                                <CustomInput
                                    value={formData.descricao}
                                    onChange={e => setFormData({ ...formData, descricao: e.target.value })}
                                    placeholder="Ex: Venda de mercadoria dentro do estado"
                                />
                            </Col>

                            {tabelaAtiva === 'cfop' && (
                                <>
                                    <Col md={2}>
                                        <Form.Label className="small fw-semibold mb-1">Operação</Form.Label>
                                        <Form.Select
                                            style={flatSelectStyle}
                                            value={formData.tipo_operacao}
                                            onChange={e => setFormData({ ...formData, tipo_operacao: e.target.value })}
                                        >
                                            <option value="SAIDA">Saída (Venda/Envio)</option>
                                            <option value="ENTRADA">Entrada (Compra/Devolução)</option>
                                        </Form.Select>
                                    </Col>
                                    <Col md={2}>
                                        <Form.Label className="small fw-semibold mb-1">Destino</Form.Label>
                                        <Form.Select
                                            style={flatSelectStyle}
                                            value={formData.aplicacao}
                                            onChange={e => setFormData({ ...formData, aplicacao: e.target.value })}
                                        >
                                            <option value="INTERNA">Dentro do Estado</option>
                                            <option value="INTERESTADUAL">Outro Estado</option>
                                            <option value="EXTERIOR">Exterior</option>
                                        </Form.Select>
                                    </Col>
                                </>
                            )}

                            {tabelaAtiva === 'ncm' && (
                                <>
                                    <Col md={2}>
                                        <Form.Label className="small fw-semibold mb-1">Alíq. Nac. (%)</Form.Label>
                                        <CustomInput
                                            type="number"
                                            step="0.01"
                                            value={formData.aliquota_nacional}
                                            onChange={e => setFormData({ ...formData, aliquota_nacional: e.target.value })}
                                            placeholder="0.00"
                                        />
                                    </Col>
                                    <Col md={2}>
                                        <Form.Label className="small fw-semibold mb-1">Alíq. Imp. (%)</Form.Label>
                                        <CustomInput
                                            type="number"
                                            step="0.01"
                                            value={formData.aliquota_importada}
                                            onChange={e => setFormData({ ...formData, aliquota_importada: e.target.value })}
                                            placeholder="0.00"
                                        />
                                    </Col>
                                </>
                            )}

                            <Col md={tabelaAtiva === 'cfop' || tabelaAtiva === 'ncm' ? 12 : 2} className="text-end">
                                <CtaButton type="submit" className="w-100" disabled={salvando}>
                                    <Plus size={16} className="me-1" /> {salvando ? 'Salvando...' : 'Salvar Código'}
                                </CtaButton>
                            </Col>
                        </Row>
                    </Form>
                </CollapsibleAdvanced>
            )}

            {/* Barra de Pesquisa rápida */}
            <div className="bg-white rounded-4 border p-3 shadow-sm mb-3 d-flex justify-content-between align-items-center">
                <div className="d-flex align-items-center gap-2 flex-grow-1" style={{ maxWidth: '420px' }}>
                    <Search size={18} className="text-muted" />
                    <input
                        type="text"
                        className="form-control border-0 bg-transparent shadow-none"
                        placeholder="Buscar por código ou descrição simples..."
                        value={busca}
                        onChange={e => setBusca(e.target.value)}
                    />
                </div>
                <Badge bg="primary" className="rounded-pill px-3 py-2 fw-normal">
                    {dadosFiltrados.length.toLocaleString('pt-BR')} {busca ? 'encontrados' : 'códigos'}
                </Badge>
                {!busca && totalOficiais > 0 && (
                    <span className="small text-muted ms-2">
                        {totalOficiais.toLocaleString('pt-BR')} da tabela oficial (todas as lojas) · {totalDaLoja.toLocaleString('pt-BR')} cadastrados pela loja
                    </span>
                )}
            </div>

            {/* Tabela de Consulta */}
            {loading ? (
                <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
            ) : (
                <div className="bg-white rounded-4 border p-0 overflow-hidden shadow-sm">
                    <table className="table table-hover mb-0 align-middle">
                        <thead className="bg-light">
                            <tr>
                                <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0" style={{ width: '180px' }}>CÓDIGO OFICIAL</th>
                                <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">SIGNIFICADO / DESCRIÇÃO</th>
                                <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">DETALHES</th>
                                <th className="py-3 px-4 text-end text-muted small fw-semibold border-bottom-0" style={{ width: '90px' }}>AÇÕES</th>
                            </tr>
                        </thead>
                        <tbody>
                            {dadosVisiveis.map(d => (
                                <tr key={d.id || d.codigo}>
                                    <td className="py-3 px-4">
                                        <span className="badge bg-light text-dark border font-monospace px-2 py-1 fs-6">
                                            {d.codigo}
                                        </span>
                                        {d.tenant_id === 'GLOBAL' && (
                                            <div className="mt-1">
                                                <Badge bg="success" className="fw-normal" title="Código da tabela oficial (Siscomex/CONFAZ), disponível para todas as lojas">
                                                    Tabela oficial
                                                </Badge>
                                            </div>
                                        )}
                                    </td>
                                    <td className="py-3 px-4">
                                        <HumanCodeDisplay code={d.codigo} type={abaAtualObj?.type} fallbackText={d.descricao} showCode={false} />
                                        {d.descricao && d.descricao !== d.codigo && (
                                            <div className="text-muted small mt-1">{d.descricao}</div>
                                        )}
                                    </td>
                                    <td className="py-3 px-4 small text-muted">
                                        {d.tipo_operacao && (
                                            <Badge bg={d.tipo_operacao === 'SAIDA' ? 'info' : 'warning'} text="dark" className="me-2">
                                                {d.tipo_operacao === 'SAIDA' ? 'Venda/Saída' : 'Entrada'} • {d.aplicacao === 'INTERNA' ? 'Dentro do Estado' : d.aplicacao}
                                            </Badge>
                                        )}
                                        {d.aliquota_nacional !== undefined && d.aliquota_nacional !== null && (
                                            <Badge bg="secondary" className="me-2">IBPT Nac: {Number(d.aliquota_nacional)}%</Badge>
                                        )}
                                        {Array.isArray(d.classificacoes) && (
                                            <div>
                                                <Badge bg="success" className="mb-1">{d.classificacoes.length} classificações cClassTrib vinculadas</Badge>
                                                <div className="text-muted" style={{ maxHeight: '90px', overflowY: 'auto', fontSize: '11px' }}>
                                                    {d.classificacoes.slice(0, 6).map(c => (
                                                        <div key={c.id}><code>{c.codigo}</code> - {c.descricao_reduzida || c.descricao}</div>
                                                    ))}
                                                    {d.classificacoes.length > 6 && <div>...e mais {d.classificacoes.length - 6} classificações</div>}
                                                </div>
                                            </div>
                                        )}
                                    </td>
                                    <td className="py-3 px-4 text-end">
                                        {tabelaAtiva !== 'cst-ibs-com-classificacoes' && d.tenant_id !== 'GLOBAL' && (
                                            <RedButton
                                                className="btn-sm px-2 bg-transparent text-danger border-0"
                                                onClick={() => handleDelete(d.id, d.codigo)}
                                                title="Excluir código"
                                            >
                                                <Trash2 size={16} />
                                            </RedButton>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {dadosFiltrados.length > limiteVisivel && (
                                <tr>
                                    <td colSpan="4" className="text-center py-3">
                                        <span className="small text-muted me-3">
                                            Mostrando {limiteVisivel.toLocaleString('pt-BR')} de {dadosFiltrados.length.toLocaleString('pt-BR')}. Use a busca para achar um código.
                                        </span>
                                        <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setLimiteVisivel(v => v + 500)}>
                                            Mostrar mais
                                        </button>
                                    </td>
                                </tr>
                            )}
                            {dadosFiltrados.length === 0 && (
                                <tr>
                                    <td colSpan="4" className="text-center py-5 text-muted">
                                        Nenhum código encontrado com o filtro informado.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default TabelasFiscais;
