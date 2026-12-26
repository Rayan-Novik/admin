import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Button, Table, Form, Alert, Spinner } from 'react-bootstrap';
import api from '../../services/api';
import { toast } from 'react-toastify';

const normalizar = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const unidadeNota = (u) => String(u || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const fmtQtd = (n) => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
const brl = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Mesmo critério do servidor: embalagem de compra do produto, se a unidade da nota for a mesma
const fatorDoProduto = (produto, unidadeDaNota) => {
    if (produto?.unidade_compra && Number(produto.fator_compra) > 0 && unidadeNota(produto.unidade_compra) === unidadeNota(unidadeDaNota)) {
        return Number(produto.fator_compra);
    }
    return 1;
};

const ORIGEM = {
    vinculo: { texto: 'Lembrado', titulo: 'Você ligou este item a este produto numa nota anterior deste fornecedor' },
    ean: { texto: 'Código de barras', titulo: 'O código de barras da nota é igual ao do produto' },
    nome: { texto: 'Nome igual', titulo: 'O nome do item na nota é igual ao nome do produto' },
};

// Campo de busca de produto (nome ou código de barras)
function ProdutoBusca({ produtos, valor, onEscolher }) {
    const [aberto, setAberto] = useState(false);
    const [termo, setTermo] = useState('');
    const caixa = useRef(null);
    const escolhido = produtos.find(p => String(p.id_produto) === String(valor));

    useEffect(() => {
        const fechar = (e) => { if (caixa.current && !caixa.current.contains(e.target)) setAberto(false); };
        document.addEventListener('mousedown', fechar);
        return () => document.removeEventListener('mousedown', fechar);
    }, []);

    const lista = useMemo(() => {
        const t = normalizar(termo);
        const base = t
            ? produtos.filter(p => normalizar(p.nome).includes(t) || String(p.id_externo || '').includes(termo.trim()))
            : produtos;
        return base.slice(0, 30);
    }, [produtos, termo]);

    return (
        <div className="az-prod-busca" ref={caixa}>
            <button type="button" className={`az-prod-busca-campo ${escolhido ? '' : 'vazio'}`} onClick={() => { setAberto(a => !a); setTermo(''); }}>
                <span className="text-truncate">{escolhido ? escolhido.nome : 'Escolher produto...'}</span>
                {escolhido && <span className="az-prod-busca-un">{escolhido.unidade || 'UN'}</span>}
                <i className="bi bi-chevron-down"></i>
            </button>
            {aberto && (
                <div className="az-prod-busca-lista">
                    <Form.Control autoFocus size="sm" placeholder="Buscar por nome ou código de barras" value={termo} onChange={(e) => setTermo(e.target.value)} />
                    <div className="az-prod-busca-itens">
                        <button type="button" className="az-prod-busca-item text-muted" onClick={() => { onEscolher(null); setAberto(false); }}>
                            <i className="bi bi-slash-circle me-2"></i>Não lançar este item no estoque
                        </button>
                        {lista.map(p => (
                            <button type="button" key={p.id_produto} className={`az-prod-busca-item ${String(p.id_produto) === String(valor) ? 'ativo' : ''}`} onClick={() => { onEscolher(p); setAberto(false); }}>
                                <span className="text-truncate">{p.nome}</span>
                                <span className="small text-muted ms-2 flex-shrink-0">{p.unidade || 'UN'}{p.id_externo ? ` · ${p.id_externo}` : ''}</span>
                            </button>
                        ))}
                        {!lista.length && <div className="small text-muted p-2">Nenhum produto encontrado.</div>}
                    </div>
                </div>
            )}
        </div>
    );
}

export default function ImportadorXml() {
    const [file, setFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [dadosNota, setDadosNota] = useState(null);
    const [produtosSistema, setProdutosSistema] = useState([]);

    useEffect(() => {
        api.get('/produtos').then(res => setProdutosSistema(Array.isArray(res.data) ? res.data : (res.data?.produtos || []))).catch(console.error);
    }, []);

    const produtoPorId = useMemo(() => new Map(produtosSistema.map(p => [String(p.id_produto), p])), [produtosSistema]);

    const handleUpload = async (e) => {
        e.preventDefault();
        if (!file) return toast.warn('Selecione um arquivo XML.');
        setLoading(true);
        const formData = new FormData();
        formData.append('xml', file);
        try {
            const { data } = await api.post('/fiscal/entrada/importar', formData);
            // O servidor já sugere o produto e o fator de cada item
            const itens = data.itens.map(it => ({
                ...it,
                id_produto_vinculado: it.id_produto_vinculado ?? '',
                fator_conversao: it.fator_conversao ?? 1,
            }));
            setDadosNota({ ...data, itens });
            if (data.erros?.length) toast.error('Esta nota não pode ser lançada. Veja o motivo na tela.');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Erro ao ler o XML.');
        } finally {
            setLoading(false);
        }
    };

    const alterarItem = (index, mudancas) => {
        setDadosNota(d => ({ ...d, itens: d.itens.map((it, i) => (i === index ? { ...it, ...mudancas } : it)) }));
    };

    const escolherProduto = (index, produto) => {
        const item = dadosNota.itens[index];
        if (!produto) return alterarItem(index, { id_produto_vinculado: '', origem_vinculo: null, fator_conversao: 1 });
        alterarItem(index, {
            id_produto_vinculado: produto.id_produto,
            origem_vinculo: null,
            fator_conversao: fatorDoProduto(produto, item.unidade),
        });
    };

    const confirmarImportacao = async () => {
        setLoading(true);
        try {
            await api.post('/fiscal/entrada/confirmar', dadosNota);
            toast.success('Nota lançada e estoque atualizado.');
            setDadosNota(null);
            setFile(null);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Erro ao salvar a nota.');
        } finally {
            setLoading(false);
        }
    };

    const vinculados = dadosNota ? dadosNota.itens.filter(i => i.id_produto_vinculado).length : 0;

    return (
        <div className="container-fluid mt-3 pb-5">
            <div className="mb-4">
                <h4 className="fw-bold mb-1">Entrada de Notas (XML)</h4>
                <p className="text-muted mb-0">Lance a nota de compra do fornecedor: o estoque, o custo e o cadastro do fornecedor são atualizados a partir do XML.</p>
            </div>

            {!dadosNota ? (
                <div className="az-saude-card">
                    <Form onSubmit={handleUpload}>
                        <label className={`az-xml-drop ${file ? 'com-arquivo' : ''}`}>
                            <input type="file" accept=".xml" className="d-none" onChange={e => setFile(e.target.files[0])} />
                            <i className="bi bi-file-earmark-arrow-up"></i>
                            <span className="fw-semibold">{file ? file.name : 'Escolher o arquivo XML da nota'}</span>
                            <span className="small">{file ? 'Clique para trocar o arquivo' : 'Use o XML autorizado (procNFe) que o fornecedor enviou'}</span>
                        </label>
                        <div className="d-flex justify-content-end mt-3">
                            <Button type="submit" variant="primary" disabled={loading || !file} className="px-4">
                                {loading ? <Spinner size="sm" /> : 'Ler arquivo'}
                            </Button>
                        </div>
                    </Form>
                </div>
            ) : (
                <div className="az-saude-card p-0 overflow-visible">
                    <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 p-3 border-bottom" style={{ borderColor: 'var(--az-border)' }}>
                        <div>
                            <div className="fw-semibold fs-5">{dadosNota.fornecedor.nome_loja}</div>
                            <div className="small" style={{ color: 'var(--az-text-2)' }}>CNPJ {dadosNota.fornecedor.cnpj}{dadosNota.fornecedor.uf ? ` · ${dadosNota.fornecedor.cidade || ''}/${dadosNota.fornecedor.uf}` : ''}</div>
                            <div className="small" style={{ color: 'var(--az-text-2)' }}>{dadosNota.fornecedor.ja_cadastrado ? 'Fornecedor já cadastrado' : 'Fornecedor novo: será cadastrado em Fornecedores'}</div>
                        </div>
                        <div className="text-end">
                            <div className="small" style={{ color: 'var(--az-text-2)' }}>Nota {dadosNota.numero_nota} · série {dadosNota.serie}{dadosNota.data_emissao ? ` · ${new Date(dadosNota.data_emissao).toLocaleDateString('pt-BR')}` : ''}</div>
                            <div className="fs-4 fw-semibold">{brl(dadosNota.valor_total)}</div>
                        </div>
                    </div>

                    {dadosNota.erros?.length > 0 && (
                        <Alert variant="danger" className="m-3 mb-0 small border-0">
                            <strong>Esta nota não pode ser lançada:</strong>
                            <ul className="mb-0 mt-1">{dadosNota.erros.map((e, i) => <li key={i}>{e}</li>)}</ul>
                        </Alert>
                    )}
                    {dadosNota.avisos?.length > 0 && (
                        <Alert variant="info" className="m-3 mb-0 small border-0">
                            <ul className="mb-0 ps-3">{dadosNota.avisos.map((e, i) => <li key={i}>{e}</li>)}</ul>
                        </Alert>
                    )}

                    <div className="az-saude-aviso small m-3">
                        <strong>{vinculados} de {dadosNota.itens.length} itens ligados a produtos da loja.</strong>{' '}
                        Escolha o produto de cada item e confira quantas unidades vêm na embalagem. O sistema lembra essas escolhas para as próximas notas deste fornecedor.
                    </div>

                    <div className="table-responsive az-entrada-tabela-wrap">
                        <Table className="align-middle mb-0 az-forn-tabela">
                            <thead>
                                <tr>
                                    <th className="ps-3">Item da nota</th>
                                    <th className="text-center">Veio na nota</th>
                                    <th style={{ minWidth: 260 }}>Produto da loja</th>
                                    <th style={{ minWidth: 190 }}>Embalagem</th>
                                    <th className="text-center">Entra no estoque</th>
                                    <th className="text-end pe-3">Custo por unidade</th>
                                </tr>
                            </thead>
                            <tbody>
                                {dadosNota.itens.map((item, index) => {
                                    const produto = produtoPorId.get(String(item.id_produto_vinculado));
                                    const unVenda = produto?.unidade || item.unidade_venda || 'UN';
                                    const fator = Number(item.fator_conversao) > 0 ? Number(item.fator_conversao) : 1;
                                    const entrada = Number(item.quantidade) * fator;
                                    const custo = Number(item.valor_unitario) / fator;
                                    const origem = ORIGEM[item.origem_vinculo];

                                    return (
                                        <tr key={index} className={item.id_produto_vinculado ? '' : 'az-entrada-sem-vinculo'}>
                                            <td className="ps-3">
                                                <span className="fw-semibold d-block text-truncate" style={{ maxWidth: 240 }} title={item.nome}>{item.nome}</span>
                                                <small className="text-muted d-block">Cód. {item.codigo || '-'}{item.ean ? ` · EAN ${item.ean}` : ''}</small>
                                                <small className="text-muted d-block" title="CFOP do fornecedor → CFOP de entrada da loja">NCM {item.ncm || '-'} · CFOP {item.cfop_fornecedor} → <strong>{item.cfop}</strong></small>
                                            </td>
                                            <td className="text-center text-nowrap">
                                                <div className="fw-semibold">{fmtQtd(item.quantidade)} {item.unidade}</div>
                                                <small className="text-muted">{brl(item.valor_unitario)} / {item.unidade}</small>
                                            </td>
                                            <td>
                                                <ProdutoBusca produtos={produtosSistema} valor={item.id_produto_vinculado} onEscolher={(p) => escolherProduto(index, p)} />
                                                {origem && <span className="az-entrada-origem" title={origem.titulo}><i className="bi bi-magic me-1"></i>{origem.texto}</span>}
                                            </td>
                                            <td>
                                                {item.id_produto_vinculado ? (
                                                    <div className="az-entrada-fator">
                                                        <span>1 {item.unidade} =</span>
                                                        <Form.Control
                                                            type="number" size="sm" min="0" step="0.001"
                                                            value={item.fator_conversao}
                                                            onChange={(e) => alterarItem(index, { fator_conversao: e.target.value })}
                                                        />
                                                        <span>{unVenda}</span>
                                                    </div>
                                                ) : <span className="small text-muted">—</span>}
                                            </td>
                                            <td className="text-center fw-semibold text-nowrap" style={{ color: item.id_produto_vinculado ? 'var(--az-success)' : 'var(--az-text-3)' }}>
                                                {item.id_produto_vinculado ? `+${fmtQtd(entrada)} ${unVenda}` : 'Não entra'}
                                            </td>
                                            <td className="text-end pe-3 fw-semibold text-nowrap">
                                                {item.id_produto_vinculado ? `${brl(custo)} / ${unVenda}` : '—'}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </Table>
                    </div>

                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 border-top" style={{ borderColor: 'var(--az-border)' }}>
                        <span className="small" style={{ color: 'var(--az-text-2)' }}>
                            {vinculados < dadosNota.itens.length && `${dadosNota.itens.length - vinculados} item(ns) sem produto não entram no estoque, mas a nota fica registrada.`}
                        </span>
                        <div className="d-flex gap-2">
                            <Button variant="light" onClick={() => setDadosNota(null)} className="px-4">Cancelar</Button>
                            <Button variant="primary" onClick={confirmarImportacao} disabled={loading || dadosNota.pode_lancar === false} className="px-4">
                                {loading ? <Spinner size="sm" /> : 'Lançar nota e atualizar estoque'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
