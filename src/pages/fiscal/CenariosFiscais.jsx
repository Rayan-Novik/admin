import React, { useState, useEffect } from 'react';
import { Row, Col, Form, Modal, Spinner, Badge, Card } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { CustomInput } from '../../components/ui/SearchInput/SearchInput';
import { CtaButton, LightButton, RedButton } from '../../components/ui/buttons/CtaButton';
import { Plus, Edit, Trash2, ShoppingBag, Truck, Building2, RotateCcw, CheckCircle2, HelpCircle, Wrench } from 'lucide-react';
import { lerModulosAtivos } from '../../services/modulosLoja';
import {
    ScreenHelpCard,
    HumanCodeDisplay,
    FriendlyFieldHelp
} from '../../components/fiscal/FiscalHelper';
import AvisoNotaServico from '../../components/fiscal/AvisoNotaServico';

const PRESET_CENARIOS = [
    {
        icon: ShoppingBag,
        titulo: 'Venda no Balcão',
        subtitulo: 'A mais comum: cliente compra e retira na loja',
        operacao: 'Venda Presencial Balcão',
        documento: 'NFC-e',
        modelo: '65',
        finalidade: 1,
        cfop_padrao: '5102',
        movimenta_estoque: true,
        gera_financeiro: true,
        badgeColor: 'success'
    },
    {
        icon: Truck,
        titulo: 'Venda com Entrega (Delivery)',
        subtitulo: 'Pedido entregue ao cliente dentro do mesmo estado',
        operacao: 'Venda Entrega / Delivery',
        documento: 'NFC-e',
        modelo: '65',
        finalidade: 1,
        cfop_padrao: '5102',
        movimenta_estoque: true,
        gera_financeiro: true,
        badgeColor: 'primary'
    },
    {
        icon: Building2,
        titulo: 'Venda com NF-e (qualquer estado)',
        subtitulo: 'Para empresas ou clientes de qualquer lugar: o CFOP muda sozinho pelo endereço',
        operacao: 'Venda com NF-e',
        documento: 'NF-e',
        modelo: '55',
        finalidade: 1,
        cfop_padrao: '5102',
        movimenta_estoque: true,
        gera_financeiro: true,
        badgeColor: 'info'
    },
    {
        icon: RotateCcw,
        titulo: 'Devolução de Mercadoria',
        subtitulo: 'Devolver produtos recebidos ou cancelar entrada',
        operacao: 'Devolução de Compra',
        documento: 'NF-e',
        modelo: '55',
        finalidade: 4,
        cfop_padrao: '5202',
        movimenta_estoque: true,
        gera_financeiro: true,
        badgeColor: 'warning'
    }
];

// Serviço: sai em nota de serviço (NFS-e). Só aparece se o plano da loja inclui o módulo NFSE.
const PRESET_SERVICO = {
    icon: Wrench,
    titulo: 'Prestação de Serviço',
    subtitulo: 'Serviços saem em nota de serviço (NFS-e), pela tela Notas de Serviço',
    operacao: 'Prestação de Serviço',
    documento: 'NFS-e',
    modelo: 'SE',
    finalidade: 1,
    cfop_padrao: '',
    movimenta_estoque: false,
    gera_financeiro: true,
    badgeColor: 'secondary'
};
const ehServico = (c) => c?.documento === 'NFS-e' || String(c?.modelo) === 'SE';

// Mesma correspondência do backend (cfopPorDestino.js), para mostrar na lista sem chamar a API
const ESPECIAIS = { '5101': ['6101', '6107'], '5102': ['6102', '6108'], '5405': ['6404', '6404'], '5403': ['6403', '6403'] };
const so4 = (v) => { const d = String(v || '').replace(/\D/g, ''); return d.length === 4 ? d : ''; };
const paraInterno = (c) => ({ '6': '5', '7': '5', '2': '1', '3': '1' }[c[0]] ? { '6': '5', '7': '5', '2': '1', '3': '1' }[c[0]] + c.slice(1) : c);
const grupo = (c, dest) => {
    const saida = ['5', '6', '7'].includes(c[0]);
    return ({ INTER: saida ? '6' : '2', EX: saida ? '7' : '3' })[dest] + c.slice(1);
};
export const cfopsDoTipo = (cen) => {
    const base = paraInterno(so4(cen?.cfop_padrao) || '5102');
    const esp = ESPECIAIS[base];
    return {
        interno: base,
        interestadual: so4(cen?.cfop_interestadual) || (esp ? esp[0] : grupo(base, 'INTER')),
        interestadual_nao_contrib: so4(cen?.cfop_interestadual_nao_contrib) || (esp ? esp[1] : grupo(base, 'INTER')),
        exterior: so4(cen?.cfop_exterior) || grupo(base, 'EX')
    };
};

const CenariosFiscais = () => {
    const temNfse = lerModulosAtivos().includes('NFSE');
    const presets = temNfse ? [...PRESET_CENARIOS, PRESET_SERVICO] : PRESET_CENARIOS;
    const [cenarios, setCenarios] = useState([]);
    const [loading, setLoading] = useState(true);
    
    const [modalOpen, setModalOpen] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [formData, setFormData] = useState({
        id: '',
        operacao: '',
        documento: 'NFC-e',
        finalidade: 1,
        modelo: '65',
        cfop_padrao: '5102',
        movimenta_estoque: true,
        gera_financeiro: true
    });

    // Descrições oficiais dos CFOPs sugeridos para o CFOP interno digitado
    const [sugestao, setSugestao] = useState(null);
    useEffect(() => {
        if (!modalOpen) return;
        const cfop = so4(formData.cfop_padrao);
        if (!cfop) { setSugestao(null); return; }
        const t = setTimeout(async () => {
            try {
                const { data } = await api.get(`/fiscal/cenarios/sugestao-cfop?cfop=${cfop}`);
                setSugestao(data);
            } catch { setSugestao(null); }
        }, 300);
        return () => clearTimeout(t);
    }, [formData.cfop_padrao, modalOpen]);

    const fetchCenarios = async () => {
        try {
            setLoading(true);
            const { data } = await api.get('/fiscal/cenarios');
            setCenarios(Array.isArray(data) ? data : []);
        } catch (error) {
            toast.error('Erro ao carregar tipos de venda.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCenarios();
    }, []);

    const handleOpenModal = (cenario = null) => {
        if (cenario) {
            setFormData({
                ...cenario,
                cfop_interestadual: cenario.cfop_interestadual || '',
                cfop_interestadual_nao_contrib: cenario.cfop_interestadual_nao_contrib || '',
                cfop_exterior: cenario.cfop_exterior || ''
            });
        } else {
            setFormData({
                id: '',
                operacao: '',
                documento: 'NFC-e',
                finalidade: 1,
                modelo: '65',
                cfop_padrao: '5102',
                movimenta_estoque: true,
                gera_financeiro: true
            });
        }
        setModalOpen(true);
    };

    const handleApplyPreset = (preset) => {
        setFormData({
            id: '',
            operacao: preset.operacao,
            documento: preset.documento,
            modelo: preset.modelo,
            finalidade: preset.finalidade,
            cfop_padrao: preset.cfop_padrao,
            movimenta_estoque: preset.movimenta_estoque,
            gera_financeiro: preset.gera_financeiro
        });
        setModalOpen(true);
    };

    const handleSave = async () => {
        if (!formData.operacao || (!ehServico(formData) && !formData.cfop_padrao)) {
            return toast.warning(ehServico(formData) ? 'Preencha o nome da operação.' : 'Preencha o nome da operação e o código CFOP.');
        }
        setSalvando(true);
        try {
            const payload = { ...formData, finalidade: Number(formData.finalidade) };
            if (formData.id) {
                await api.put(`/fiscal/cenarios/${formData.id}`, payload);
                toast.success('Tipo de venda atualizado com sucesso!');
            } else {
                await api.post('/fiscal/cenarios', payload);
                toast.success('Novo tipo de venda criado!');
            }
            setModalOpen(false);
            fetchCenarios();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Erro ao salvar tipo de venda.');
        } finally {
            setSalvando(false);
        }
    };

    const handleDelete = async (id, nome) => {
        if (!window.confirm(`Tem certeza que deseja remover "${nome || 'este cenário'}"? Ele não aparecerá mais no seu PDV.`)) return;
        try {
            await api.delete(`/fiscal/cenarios/${id}`);
            toast.success('Tipo de venda removido.');
            fetchCenarios();
        } catch (error) {
            toast.error('Erro ao excluir tipo de venda.');
        }
    };

    const flatSelectStyle = {
        height: '48px',
        border: '1px solid var(--az-border)',
        borderRadius: 'var(--az-radius-lg)',
        backgroundColor: 'var(--bg-sidebar, var(--az-surface-2))'
    };

    return (
        <div className="container-fluid mt-4 pb-5">
            {/* Top Hero Card Explicativo */}
            <ScreenHelpCard
                title="Tipos de Venda"
                description="Defina como o seu caixa registra cada operação comercial: se emite Cupom Fiscal (NFC-e) para o consumidor ou Nota Grande (NF-e) para empresas e entregas interestaduais."
                status="ok"
                statusText="Operações configuradas para o PDV"
                actionLabel="Novo Tipo de Venda"
                onAction={() => handleOpenModal()}
            />

            {/* Nota de serviço: os Tipos de Venda não cobrem serviços */}
            <AvisoNotaServico />

            {/* Presets Rápidos para o Dono da Loja */}
            <div className="mb-4">
                <div className="d-flex align-items-center justify-content-between mb-3">
                    <h6 className="fw-bold mb-0 text-dark">
                        Modelos Recomendados para o Comércio
                    </h6>
                    <small className="text-muted">Clique em um modelo para cadastrar rapidamente no PDV</small>
                </div>
                <Row className="g-3">
                    {presets.map((preset, idx) => {
                        const Icon = preset.icon;
                        return (
                            <Col md={6} lg={3} key={idx}>
                                <Card
                                    className="border rounded-4 p-3 h-100 shadow-sm transition-all hover-shadow bg-white"
                                    style={{ cursor: 'pointer' }}
                                    onClick={() => handleApplyPreset(preset)}
                                >
                                    <div className="d-flex align-items-center gap-2 mb-2">
                                        <div className={`p-2 rounded-3 bg-${preset.badgeColor} bg-opacity-10 text-${preset.badgeColor}`}>
                                            <Icon size={18} />
                                        </div>
                                        <Badge bg={preset.badgeColor} className="bg-opacity-15 text-dark fw-bold">
                                            {preset.documento}
                                        </Badge>
                                    </div>
                                    <h6 className="fw-bold mb-1 fs-6">{preset.titulo}</h6>
                                    <p className="small text-muted mb-3 flex-grow-1">{preset.subtitulo}</p>
                                    <div className="d-flex justify-content-between align-items-center border-top pt-2">
                                        <span className="small text-muted">{ehServico(preset) ? 'Sem CFOP' : `CFOP ${preset.cfop_padrao}`}</span>
                                        <span className="text-primary small fw-semibold">Usar Modelo →</span>
                                    </div>
                                </Card>
                            </Col>
                        );
                    })}
                </Row>
            </div>

            {/* Cabeçalho da Lista */}
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">Tipos de Venda Ativos no Sistema</h5>
                <CtaButton onClick={() => handleOpenModal()}>
                    <Plus size={18} className="me-1.5" /> Novo Tipo de Venda
                </CtaButton>
            </div>

            {/* Tabela de Cenários */}
            {loading ? (
                <div className="text-center py-5"><Spinner animation="border" variant="primary" /></div>
            ) : (
                <div className="bg-white rounded-4 border p-0 overflow-hidden shadow-sm">
                    <table className="table table-hover mb-0 align-middle">
                        <thead className="bg-light">
                            <tr>
                                <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">NOME NO PDV</th>
                                <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">TIPO DE NOTA</th>
                                <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0">CÓDIGO FISCAL (CFOP)</th>
                                <th className="py-3 px-4 text-muted small fw-semibold border-bottom-0 text-center">AUTOMAÇÕES</th>
                                <th className="py-3 px-4 text-end text-muted small fw-semibold border-bottom-0">AÇÕES</th>
                            </tr>
                        </thead>
                        <tbody>
                            {cenarios.map(cen => (
                                <tr key={cen.id}>
                                    <td className="py-3 px-4">
                                        <span className="fw-bold text-dark d-block">{cen.operacao}</span>
                                        {cen.finalidade === 4 && (
                                            <span className="badge bg-warning text-dark mt-1">Finalidade: Devolução</span>
                                        )}
                                    </td>
                                    <td className="py-3 px-4">
                                        <div className="d-flex align-items-center gap-1.5">
                                            <Badge
                                                bg={ehServico(cen) ? 'secondary' : cen.modelo === '55' ? 'primary' : 'info'}
                                                className="bg-opacity-15 text-dark fw-bold"
                                            >
                                                {ehServico(cen) ? 'Nota de Serviço (NFS-e)' : cen.modelo === '65' ? 'Cupom Fiscal (NFC-e)' : 'Nota Grande (NF-e)'}
                                            </Badge>
                                            {!ehServico(cen) && <span className="text-muted small">(Mod {cen.modelo})</span>}
                                        </div>
                                    </td>
                                    <td className="py-3 px-4">
                                        {ehServico(cen) ? (
                                            <div className="small text-muted">Sem CFOP. Emitida pela tela <strong>Notas de Serviço (NFS-e)</strong>.</div>
                                        ) : (<>
                                        <HumanCodeDisplay code={cfopsDoTipo(cen).interno} type="cfop" badgeBg="secondary" />
                                        {cen.modelo === '55' ? (() => {
                                            const c = cfopsDoTipo(cen);
                                            return (
                                                <div className="small text-muted mt-1">
                                                    Outro estado: <strong>{c.interestadual}</strong> (empresa) / <strong>{c.interestadual_nao_contrib}</strong> (consumidor) · Exterior: <strong>{c.exterior}</strong>
                                                </div>
                                            );
                                        })() : (
                                            <div className="small text-muted mt-1">Cupom: sempre dentro do estado</div>
                                        )}
                                        </>)}
                                    </td>
                                    <td className="py-3 px-4 text-center">
                                        <div className="d-flex justify-content-center gap-1.5">
                                            {cen.movimenta_estoque ? (
                                                <Badge bg="success" className="bg-opacity-10 text-success border border-success border-opacity-25">
                                                    Baixa Estoque
                                                </Badge>
                                            ) : (
                                                <Badge bg="secondary" className="bg-opacity-10 text-secondary border">
                                                    Não Baixa
                                                </Badge>
                                            )}
                                            {cen.gera_financeiro ? (
                                                <Badge bg="warning" className="bg-opacity-15 text-dark border border-warning border-opacity-25">
                                                    Contas a Receber
                                                </Badge>
                                            ) : (
                                                <Badge bg="secondary" className="bg-opacity-10 text-secondary border">
                                                    Sem Financeiro
                                                </Badge>
                                            )}
                                        </div>
                                    </td>
                                    <td className="py-3 px-4 text-end">
                                        <LightButton className="btn-sm me-2 px-2" onClick={() => handleOpenModal(cen)}>
                                            <Edit size={16} />
                                        </LightButton>
                                        <RedButton
                                            className="btn-sm px-2 bg-transparent text-danger border-0"
                                            onClick={() => handleDelete(cen.id, cen.operacao)}
                                        >
                                            <Trash2 size={16} />
                                        </RedButton>
                                    </td>
                                </tr>
                            ))}
                            {cenarios.length === 0 && (
                                <tr>
                                    <td colSpan="5" className="text-center py-5 text-muted">
                                        Nenhum tipo de venda configurado. Escolha um dos modelos recomendados acima para começar.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Modal de Cadastro / Edição com Linguagem Acessível */}
            <Modal show={modalOpen} onHide={() => setModalOpen(false)} centered size="lg">
                <Modal.Header closeButton className="border-0 pb-0">
                    <Modal.Title className="fw-bold fs-5">
                        {formData.id ? 'Editar Tipo de Venda' : 'Configurar Novo Tipo de Venda'}
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body className="pt-2">
                    <Row className="g-3">
                        <Col md={12}>
                            <Form.Label className="small fw-semibold mb-1">
                                Nome da Operação (como o vendedor vê no caixa)
                                <FriendlyFieldHelp text="Exemplo: Venda Balcão, Entrega Moto, Atacado PJ..." />
                            </Form.Label>
                            <CustomInput
                                value={formData.operacao}
                                onChange={(e) => setFormData({ ...formData, operacao: e.target.value })}
                                placeholder="Ex: Venda no Balcão NFC-e"
                            />
                        </Col>
                        <Col md={6}>
                            <Form.Label className="small fw-semibold mb-1">
                                Tipo de Documento Emitido
                                <FriendlyFieldHelp text="NFC-e é o cupom do consumidor na hora. NF-e é a nota fiscal com dados completos do comprador." />
                            </Form.Label>
                            <Form.Select
                                style={flatSelectStyle}
                                value={formData.documento}
                                disabled={!!formData.id && ehServico(formData)}
                                onChange={(e) => setFormData({
                                    ...formData,
                                    documento: e.target.value,
                                    modelo: e.target.value === 'NF-e' ? '55' : e.target.value === 'NFS-e' ? 'SE' : '65',
                                    ...(e.target.value === 'NFS-e' ? { cfop_padrao: '', finalidade: 1, movimenta_estoque: false } : {}),
                                    ...(e.target.value !== 'NFS-e' && !formData.cfop_padrao ? { cfop_padrao: '5102' } : {})
                                })}
                            >
                                <option value="NFC-e">NFC-e — Cupom Fiscal (Consumidor no Balcão)</option>
                                <option value="NF-e">NF-e — Nota Fiscal Grande (Empresas / Entregas)</option>
                                {(temNfse || ehServico(formData)) && <option value="NFS-e">NFS-e — Nota de Serviço</option>}
                            </Form.Select>
                        </Col>
                        {ehServico(formData) ? (
                            <Col md={6}>
                                <div className="az-cfop-destino small text-muted h-100">
                                    Serviço não usa CFOP nem baixa estoque. A nota sai pela tela <strong>Fiscal › Notas de Serviço (NFS-e)</strong>, com os códigos de serviço configurados lá.
                                </div>
                            </Col>
                        ) : (<>
                        <Col md={6}>
                            <Form.Label className="small fw-semibold mb-1">
                                CFOP para venda dentro do estado
                                <FriendlyFieldHelp text="5102 = venda de mercadoria comprada para revender. 5101 = venda de produção própria. 5202 = devolução. Para outros estados o sistema troca sozinho (veja abaixo)." />
                            </Form.Label>
                            <CustomInput
                                value={formData.cfop_padrao}
                                onChange={(e) => setFormData({ ...formData, cfop_padrao: e.target.value })}
                                placeholder="Ex: 5102"
                            />
                        </Col>
                        {formData.modelo === '55' ? (
                            <Col md={12}>
                                <div className="az-cfop-destino">
                                    <div className="fw-semibold mb-1">O CFOP muda sozinho conforme o endereço do cliente</div>
                                    <div className="small text-muted mb-3">
                                        Deixe em branco para usar o automático. Só troque se o seu contador pedir.
                                    </div>
                                    {(() => {
                                        const c = cfopsDoTipo({ cfop_padrao: formData.cfop_padrao });
                                        const linhas = [
                                            { rotulo: 'Cliente no mesmo estado', valor: c.interno, chave: 'interno', fixo: true },
                                            { rotulo: 'Outro estado — empresa com Inscrição Estadual', valor: c.interestadual, chave: 'interestadual', campo: 'cfop_interestadual' },
                                            { rotulo: 'Outro estado — consumidor final (sem IE)', valor: c.interestadual_nao_contrib, chave: 'interestadual_nao_contrib', campo: 'cfop_interestadual_nao_contrib' },
                                            { rotulo: 'Cliente no exterior', valor: c.exterior, chave: 'exterior', campo: 'cfop_exterior' }
                                        ];
                                        return linhas.map(l => {
                                            const proprio = l.campo ? so4(formData[l.campo]) : '';
                                            const desc = !proprio ? sugestao?.[l.chave]?.descricao : null;
                                            return (
                                                <div key={l.chave} className="az-cfop-linha">
                                                    <div className="flex-grow-1 min-w-0">
                                                        <div className="small fw-semibold">{l.rotulo}</div>
                                                        {desc && <div className="small text-muted text-truncate" title={desc}>{desc}</div>}
                                                    </div>
                                                    {l.fixo ? (
                                                        <span className="az-cfop-fixo">{l.valor || '—'}</span>
                                                    ) : (
                                                        <Form.Control
                                                            className="az-cfop-input"
                                                            inputMode="numeric"
                                                            maxLength={5}
                                                            placeholder={l.valor}
                                                            value={formData[l.campo] || ''}
                                                            onChange={(e) => setFormData({ ...formData, [l.campo]: e.target.value.replace(/[^\d.]/g, '') })}
                                                        />
                                                    )}
                                                </div>
                                            );
                                        });
                                    })()}
                                    <div className="small text-muted mt-2">
                                        Produtos com ICMS já retido por substituição tributária (CST 60 / CSOSN 500) saem automaticamente com 5405 no estado e 6404 para fora.
                                    </div>
                                </div>
                            </Col>
                        ) : (
                            <Col md={12}>
                                <div className="az-cfop-destino small text-muted">
                                    O cupom fiscal (NFC-e) é sempre uma venda presencial dentro do estado, então usa só o CFOP acima.
                                    Para vender para outro estado, use um tipo de venda com NF-e.
                                </div>
                            </Col>
                        )}

                        <Col md={12}>
                            <Form.Label className="small fw-semibold mb-1">
                                Finalidade da Nota
                            </Form.Label>
                            <Form.Select
                                style={flatSelectStyle}
                                value={formData.finalidade}
                                onChange={(e) => setFormData({ ...formData, finalidade: e.target.value })}
                            >
                                <option value={1}>1 — Venda Normal (Uso diário para clientes)</option>
                                <option value={2}>2 — Nota Complementar (Para ajustar valor ou imposto de nota anterior)</option>
                                <option value={3}>3 — Nota de Ajuste (Transferências ou correções)</option>
                                <option value={4}>4 — Devolução de Mercadoria (Devolver itens comprados)</option>
                            </Form.Select>
                        </Col>

                        <Col md={6}>
                            <div className="p-3 border rounded-4 d-flex justify-content-between align-items-center bg-light">
                                <div>
                                    <span className="fw-semibold small d-block">Baixar Estoque Automaticamente?</span>
                                    <small className="text-muted">Diminui a quantidade das mercadorias vendidas</small>
                                </div>
                                <Form.Check
                                    type="switch"
                                    checked={formData.movimenta_estoque}
                                    onChange={(e) => setFormData({ ...formData, movimenta_estoque: e.target.checked })}
                                    className="fs-5 m-0"
                                />
                            </div>
                        </Col>
                        </>)}
                        <Col md={6}>
                            <div className="p-3 border rounded-4 d-flex justify-content-between align-items-center bg-light">
                                <div>
                                    <span className="fw-semibold small d-block">Lançar no Financeiro?</span>
                                    <small className="text-muted">Cria lançamento no contas a receber da loja</small>
                                </div>
                                <Form.Check
                                    type="switch"
                                    checked={formData.gera_financeiro}
                                    onChange={(e) => setFormData({ ...formData, gera_financeiro: e.target.checked })}
                                    className="fs-5 m-0"
                                />
                            </div>
                        </Col>
                    </Row>
                </Modal.Body>
                <Modal.Footer className="border-0 pt-0">
                    <LightButton onClick={() => setModalOpen(false)}>Cancelar</LightButton>
                    <CtaButton onClick={handleSave} disabled={salvando}>
                        {salvando ? <Spinner size="sm" /> : 'Salvar Tipo de Venda'}
                    </CtaButton>
                </Modal.Footer>
            </Modal>
        </div>
    );
};

export default CenariosFiscais;
