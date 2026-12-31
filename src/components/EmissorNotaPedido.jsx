import React, { useState } from 'react';
import api from '../services/api'; // Ajuste o caminho se necessário
import { lerModulosAtivos } from '../services/modulosLoja';

// 🟢 1. Importa o hook de permissões
import { usePermission } from '../hooks/usePermission'; 

export default function EmissorNotaPedido({ idPedido, notaInicial }) {
    // 🟢 2. Puxa a função que verifica os módulos
    const { isModuleActive } = usePermission(); 
    const isFiscalActive = isModuleActive('FISCAL'); // Checa se o Fiscal está ligado

    // Agora o estado é um Array. Aceita múltiplas notas pro mesmo pedido.
    const [notas, setNotas] = useState(
        notaInicial ? (Array.isArray(notaInicial) ? notaInicial : [notaInicial]) : []
    );
    const [loading, setLoading] = useState(false);
    const [erro, setErro] = useState('');

    // ==========================================
    // 🟢 3. SE O MÓDULO ESTIVER DESLIGADO, MOSTRA O AVISO E PARA POR AQUI
    // ==========================================
    if (!isFiscalActive) {
        return (
            <div className="card border-warning mb-4 shadow-sm">
                <div className="card-header bg-warning bg-opacity-10 text-warning-emphasis d-flex justify-content-between align-items-center">
                    <strong><i className="bi bi-tools me-2"></i>Módulo Fiscal</strong>
                    <span className="badge bg-warning text-dark">Em Manutenção</span>
                </div>
                <div className="card-body text-center py-4">
                    <p className="text-muted mb-0">
                        A emissão e o gerenciamento de documentos fiscais estão temporariamente desativados para melhorias no sistema. Tente novamente mais tarde.
                    </p>
                </div>
            </div>
        );
    }

    // ==========================================
    // SE ESTIVER ATIVO, CONTINUA O CÓDIGO NORMALMENTE
    // ==========================================

    const gerarRascunho = async (tipoNota) => {
        setLoading(true);
        setErro('');
        try {
            // ATUALIZADO: Aponta para a nova rota de saída
            const { data } = await api.post('/fiscal/saida/rascunho', {
                id_pedido: idPedido,
                tipo_nota: tipoNota
            });
            // Adiciona a nova nota na lista sem apagar as antigas
            setNotas(prev => [...prev, data.nota]);
        } catch (err) {
            setErro(err.response?.data?.message || 'Erro ao gerar rascunho.');
        } finally {
            setLoading(false);
        }
    };

    const emitirSefaz = async (notaAlvo) => {
        setLoading(true);
        setErro('');
        try {
            // MUDOU AQUI: Tiramos a palavra "simular" da rota!
            const { data } = await api.post(`/fiscal/saida/${notaAlvo.id_nota}/emitir`);
            
            setNotas(prev => prev.map(n => n.id_nota === notaAlvo.id_nota ? data.nota : n));
        } catch (err) {
            setErro(err.response?.data?.message || 'Erro ao emitir nota.');
        } finally {
            setLoading(false);
        }
    };

    const baixarPDF = (notaAlvo) => {
        if (notaAlvo.tipo_nota === 'NFCE') {
            window.open(`/admin/nfce/${notaAlvo.id_nota}`, '_blank');
        } else {
            window.open(`/admin/danfe/${notaAlvo.id_nota}`, '_blank');
        }
    };

    // ==========================================
    // LÓGICA DE EXIBIÇÃO DOS BOTÕES
    // ==========================================
    const tiposGerados = notas.map(n => n.tipo_nota);
    // Se gerou NFE ou NFCE, oculta os botões de produto
    const temNotaProduto = tiposGerados.includes('NFE') || tiposGerados.includes('NFCE');
    // Se gerou NFSE, oculta o botão de serviço
    const temNotaServico = tiposGerados.includes('NFSE');

    return (
        <div className="card border-secondary mb-4">
            <div className="card-header bg-light d-flex justify-content-between align-items-center">
                <strong>Módulo Fiscal</strong>
                <span className="badge bg-secondary">{notas.length} doc(s)</span>
            </div>
            <div className="card-body">
                {erro && <div className="alert alert-danger py-2">{erro}</div>}

                {/* SESSÃO 1: LISTA DE NOTAS JÁ GERADAS */}
                {notas.length > 0 && (
                    <div className="mb-4">
                        <h6 className="fw-bold text-muted border-bottom pb-2 mb-3">Documentos Fiscais do Pedido</h6>
                        {notas.map(nota => (
                            <div key={nota.id_nota} className="border rounded p-3 mb-3 bg-light shadow-sm">
                                <div className="d-flex justify-content-between align-items-start mb-2">
                                    <div>
                                        <p className="mb-1"><strong>Tipo:</strong> <span className="badge bg-secondary">{nota.tipo_nota}</span></p>
                                        <p className="mb-1"><strong>Número/Série:</strong> {nota.numero_nota} / {nota.serie}</p>
                                        {nota.chave_acesso && <p className="mb-1 text-break" style={{fontSize: '12px'}}><strong>Chave:</strong> {nota.chave_acesso}</p>}
                                    </div>
                                    <span className={`badge ${nota.status === 'AUTORIZADA' ? 'bg-success' : 'bg-warning text-dark'}`}>
                                        {nota.status}
                                    </span>
                                </div>
                                <p className="mb-2 text-muted small"><em>{nota.motivo_status}</em></p>

                                {nota.status === 'AUTORIZADA' && nota.tipo_nota === 'NFCE' && (() => {
                                    const dataEmissao = new Date(nota.data_autorizacao || nota.created_at || nota.updated_at);
                                    const elapsed = !isNaN(dataEmissao.getTime()) ? Math.floor((Date.now() - dataEmissao.getTime()) / 1000) : 999999;
                                    const cancelavel = elapsed < 1800;
                                    const min = Math.max(0, 30 - Math.floor(elapsed / 60));
                                    return (
                                        <div className="mb-3 p-2 rounded bg-white border small">
                                            <div className="d-flex justify-content-between align-items-center">
                                                <span className="text-secondary"><i className="bi bi-clock-history me-1 text-danger"></i> Prazo Cancelamento SEFAZ:</span>
                                                {cancelavel ? (
                                                    <span className="badge bg-danger bg-opacity-10 text-danger border border-danger border-opacity-25 font-monospace">
                                                        ⏱️ Restam ~{min} min (limite 30 min)
                                                    </span>
                                                ) : (
                                                    <span className="badge bg-light text-muted border">
                                                        Prazo de 30 min expirado
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })()}

                                <div className="d-flex gap-2">
                                    {nota.status === 'RASCUNHO' && (
                                        <button className="btn btn-success btn-sm w-100 fw-bold" onClick={() => emitirSefaz(nota)} disabled={loading}>
                                            {loading ? 'Transmitindo...' : 'Transmitir para SEFAZ'}
                                        </button>
                                    )}
                                    {nota.status === 'AUTORIZADA' && (
                                        <button className="btn btn-primary btn-sm w-100 fw-bold" onClick={() => baixarPDF(nota)}>
                                            📄 Baixar PDF ({nota.tipo_nota})
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* SESSÃO 2: BOTÕES PARA GERAR (Somente o que falta) */}
                {(!temNotaProduto || !temNotaServico) && (
                    <div>
                        <p className="text-muted small mb-2">
                            {notas.length === 0 ? "Este pedido ainda não possui documento fiscal." : "Gerar documentos adicionais para este pedido:"}
                        </p>
                        <div className="d-flex gap-2 flex-wrap">
                            
                            {/* Oculta ambos se já existir nota de Produto */}
                            {!temNotaProduto && (
                                <>
                                    <button className="btn btn-outline-primary btn-sm" onClick={() => gerarRascunho('NFCE')} disabled={loading}>
                                        Gerar NFC-e (Cupom)
                                    </button>
                                    <button className="btn btn-outline-secondary btn-sm" onClick={() => gerarRascunho('NFE')} disabled={loading}>
                                        Gerar NF-e (Produto)
                                    </button>
                                </>
                            )}
                            
                            {/* Oculta se já existir nota de Serviço */}
                            {/* NFS-e só aparece se o plano da loja inclui o módulo */}
                            {!temNotaServico && lerModulosAtivos().includes('NFSE') && (
                                <button className="btn btn-outline-info btn-sm" onClick={() => gerarRascunho('NFSE')} disabled={loading}>
                                    Gerar NFS-e (Serviço)
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}