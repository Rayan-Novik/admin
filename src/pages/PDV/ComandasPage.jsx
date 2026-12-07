import React, { useState, useEffect } from 'react';
import { Lock } from 'lucide-react';
import { Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { executePrintJobs } from '../../services/printerService';
import ComandaHeader from '../../components/comanda/ComandaHeader';
import ComandaBottomNav from '../../components/comanda/ComandaBottomNav';
import ComandaList from '../../components/comanda/ComandaList';
import ComandaDetalhe from '../../components/comanda/ComandaDetalhe';
import ProdutoCatalogo from '../../components/comanda/ProdutoCatalogo';
import RevisaoPedido from '../../components/comanda/RevisaoPedido';

export default function ComandasPage() {
  const [isCaixaAberto, setIsCaixaAberto] = useState(null);
  const [telaAtiva, setTelaAtiva] = useState('lista');
  const [loadingAcao, setLoadingAcao] = useState(false);

  const [mesaContexto, setMesaContexto] = useState(null);
  const [comandaAberta, setComandaAberta] = useState(null);
  const [carrinho, setCarrinho] = useState([]);

  useEffect(() => {
    const checarCaixa = async () => {
      try {
        const { data } = await api.get('/comandas/status-caixa');
        setIsCaixaAberto(data.isAberto);
      } catch (error) {
        setIsCaixaAberto(false);
      }
    };
    checarCaixa();
  }, []);

  // ==========================================================
  // 🖨️ MOTOR DE IMPRESSÃO (AZUNIMPRESSORA — SEM QZ TRAY)
  // ==========================================================
  const processarJobsImpressao = async (data, fallbackMsg) => {
    const jobs = data?.jobs || [];
    if (jobs.length === 0) return;

    const result = await executePrintJobs(jobs, {
      dedupeKey: data?.jobId || jobs[0]?.jobId,
      allowBrowserFallback: false,
      cloudAgentOnline: Boolean(data?.cloudAgentOnline)
    });

    if (result.handledByCloudService) {
      const nomes = jobs.map(j => j?.impressora?.nome).filter(Boolean).join(', ');
      toast.info(`🖨️ Enviado ao serviço AzunImpressora${nomes ? ` (${nomes})` : ''}`, { autoClose: 3500 });
      return;
    }

    if (result.skipped) return;

    if (result.errors.length > 0) {
      const msg = result.errors.map(e => `${e.printerName}: ${e.message}`).join(' | ');
      toast.warning(msg || fallbackMsg);
    } else if (result.printed.length > 0) {
      const nomes = result.printed.map(p => p.printerName).join(', ');
      toast.info(`🖨️ Impresso em: ${nomes}`, { autoClose: 3500 });
    }
  };

  const handleMesaLivre = (mesa) => {
    setMesaContexto(mesa);
    setComandaAberta(null);
    setCarrinho([]);
    setTelaAtiva('catalogo');
  };

  const handleMesaOcupada = (mesa, comanda) => {
    setMesaContexto(mesa);
    setComandaAberta(comanda);
    setCarrinho([]);
    setTelaAtiva('detalhe');
  };

  // 🟢 AÇÃO CENTRAL: Enviar para Cozinha
  const acaoEnviarCozinha = async () => {
    if (carrinho.length === 0) return toast.warning("O carrinho está vazio!");
    setLoadingAcao(true);
    try {
        let idPedidoAlvo = comandaAberta?.id_pedido;
        
        if (!idPedidoAlvo) {
            try {
                const { data } = await api.post('/comandas/abrir', { codigo_comanda: mesaContexto.nome, nome_cliente: '' });
                idPedidoAlvo = data.comanda.id_pedido;
                if (mesaContexto.status === 'RESERVADA') {
                    await api.put(`/mesas/${mesaContexto.id_mesa}`, { nome: mesaContexto.nome, status: 'OCUPADA' });
                }
            } catch (err) {
                if (err.response?.status === 400) {
                    const { data: comandasAtualizadas } = await api.get('/comandas');
                    const comandaCliente = comandasAtualizadas.find(c => c.codigo_comanda === mesaContexto.nome);
                    if (comandaCliente) {
                        idPedidoAlvo = comandaCliente.id_pedido;
                    } else {
                        throw err;
                    }
                } else {
                    throw err;
                }
            }
        }

        // 🟢 MÁGICA: Agora o garçom também envia os complementos pro banco!
        for (const item of carrinho) {
            await api.post(`/comandas/${idPedidoAlvo}/itens`, { 
              id_produto: item.produto.id_produto, 
              quantidade: item.quantidade,
              complementos: item.complementos || [] 
            });
        }

        const { data: printData } = await api.post(`/comandas/${idPedidoAlvo}/imprimir-cozinha`);
        await processarJobsImpressao(printData, "Pedido salvo, mas não foi possível imprimir na cozinha. Verifique se o AzunImpressora está ativo.");

        toast.success("Enviado para a cozinha!");
        if (window.navigator && window.navigator.vibrate) window.navigator.vibrate([50, 50, 50]);

        const { data: comandasFinais } = await api.get('/comandas');
        setCarrinho([]);
        setComandaAberta(comandasFinais.find(c => c.id_pedido === idPedidoAlvo));
        setTelaAtiva('detalhe');
    } catch (error) {
        toast.error(error.response?.data?.message || "Erro ao enviar pedido.");
    } finally {
        setLoadingAcao(false);
    }
  };

  // 🟢 AÇÃO CENTRAL: Pedir a Conta
  const acaoPedirConta = async () => {
    if (!window.confirm("Deseja imprimir a conta e fechar a mesa no caixa?")) return;
    setLoadingAcao(true);
    try {
        const { data: contaData } = await api.post(`/comandas/${comandaAberta.id_pedido}/solicitar-fechamento`);
        await processarJobsImpressao(contaData, "Conta solicitada, mas não foi possível imprimir no caixa. Verifique se o AzunImpressora está ativo.");
        toast.success("Conta solicitada no caixa!");
        setTelaAtiva('lista');
    } catch (error) {
        toast.error("Erro ao solicitar fechamento.");
    } finally {
        setLoadingAcao(false);
    }
};

  if (isCaixaAberto === null) return <div className="vh-100 d-flex justify-content-center align-items-center bg-light"><Spinner animation="border" variant="primary" /></div>;

  if (isCaixaAberto === false) {
    return (
      <div className="vh-100 d-flex flex-column justify-content-center align-items-center bg-light px-4 text-center">
        <div className="bg-danger-subtle p-4 rounded-circle mb-4 text-danger"><Lock size={64} strokeWidth={2} /></div>
        <h2 className="fw-black text-dark mb-2">Caixa Fechado</h2>
        <p className="text-secondary fw-medium mb-5">As comandas estão bloqueadas.<br />Solicite a abertura do caixa.</p>
        <button className="btn btn-primary fw-bold px-5 py-3 rounded-pill" onClick={() => window.location.reload()}>Tentar Novamente</button>
      </div>
    );
  }

  return (
    <div className="vh-100 d-flex flex-column bg-white">
      <ComandaHeader
        titulo={telaAtiva === 'lista' ? 'Mesas & Comandas' : telaAtiva === 'detalhe' ? `Mesa ${mesaContexto?.nome || ''}` : telaAtiva === 'revisao' ? `Revisão Mesa ${mesaContexto?.nome}` : 'Catálogo'}
        comandaAberta={comandaAberta}
      />

      <main className="flex-grow-1 overflow-auto bg-light pb-5 mb-5">
        {telaAtiva === 'lista' && <ComandaList aoClicarMesaLivre={handleMesaLivre} aoClicarMesaOcupada={handleMesaOcupada} />}
        {telaAtiva === 'detalhe' && <ComandaDetalhe comandaOriginal={comandaAberta} atualizarComandaBase={setComandaAberta} mesaContexto={mesaContexto} />}
        {telaAtiva === 'catalogo' && <ProdutoCatalogo carrinho={carrinho} setCarrinho={setCarrinho} />}
        {telaAtiva === 'revisao' && <RevisaoPedido carrinho={carrinho} setCarrinho={setCarrinho} aoVoltar={() => setTelaAtiva('catalogo')} />}
      </main>

      <ComandaBottomNav
        telaAtiva={telaAtiva}
        setTelaAtiva={setTelaAtiva}
        comandaSelecionada={comandaAberta}
        carrinho={carrinho}
        loadingAcao={loadingAcao}
        acaoRevisar={() => setTelaAtiva('revisao')}
        acaoEnviarCozinha={acaoEnviarCozinha}
        acaoAdicionarItem={() => setTelaAtiva('catalogo')}
        acaoPedirConta={acaoPedirConta}
      />
    </div>
  );
}