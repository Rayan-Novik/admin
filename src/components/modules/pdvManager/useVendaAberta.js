import { useCallback, useEffect, useRef } from 'react';
import { toast } from 'react-toastify';
import api from '../../../services/api';

// Venda aberta compartilhada com o PDV de computador (exe).
// - Cada mudança no carrinho, cliente ou CPF vai para a nuvem depois de 1,2 s.
// - A cada 4 s confere a nuvem: se o exe mexeu na venda deste caixa, a tela passa a mostrar a venda de lá.
// - Ao escolher o caixa com o carrinho vazio, recupera a venda que estava aberta nele.

const montar = (cart, cliente, cpf) => ({
    itens: (cart || []).filter(i => i.id_produto).map(i => ({
        id_produto: String(i.id_produto),
        nome: i.nome || '',
        codigo_barras: i.codigo_barras || '',
        unidade: i.unidade || i.unidade_medida || 'UN',
        quantidade: Number(i.quantidade) || 0,
        preco: Number(i.preco) || 0,
        imagem_url: i.imagem_url || '',
        observacao: i.observacao || '',
        complementos: Array.isArray(i.complementos) ? i.complementos : []
    })),
    cliente: cliente?.id_usuario ? { id_usuario: cliente.id_usuario, nome: cliente.nome || cliente.nome_completo || '', cpf_cnpj: cliente.cpf_cnpj || cliente.cpf || '' } : null,
    cpf_nota: String(cpf || '').replace(/\D/g, ''),
    desconto: 0
});

// Compara só o que importa (a nuvem normaliza os números)
const chave = (d) => JSON.stringify({
    i: (d.itens || []).filter(i => !i.avulso).map(i => [String(i.id_produto), Number(i.quantidade), Number(i.preco)]),
    c: d.cliente?.id_usuario || 0,
    p: d.cpf_nota || ''
});

export default function useVendaAberta({ caixaId, cart, setCart, cliente, setCliente, cpf, setCpf, pausado }) {
    const versao = useRef(0);
    const conhecida = useRef(false);
    const pendente = useRef(null);
    const ultimaChave = useRef(null);
    const timer = useRef(null);
    const enviando = useRef(false);
    const pausadoRef = useRef(pausado);
    pausadoRef.current = pausado;
    const local = useRef({ cart, cliente, cpf });
    local.current = { cart, cliente, cpf };

    const aplicar = useCallback((d, avisar) => {
        const itens = (d.itens || []).filter(i => !i.avulso && i.id_produto);
        const avulsos = (d.itens || []).length - itens.length;
        ultimaChave.current = chave(d);
        setCart(itens.map(i => ({
            id_produto: Number(i.id_produto) || i.id_produto,
            nome: i.nome,
            codigo_barras: i.codigo_barras,
            preco: Number(i.preco),
            quantidade: Number(i.quantidade),
            imagem_url: i.imagem_url || null,
            observacao: i.observacao || '',
            complementos: i.complementos || []
        })));
        setCliente(d.cliente ? { id_usuario: d.cliente.id_usuario, nome: d.cliente.nome, nome_completo: d.cliente.nome, cpf: d.cliente.cpf_cnpj } : null);
        setCpf(d.cpf_nota || '');
        if (avisar) {
            toast.info(itens.length ? 'A venda deste caixa foi atualizada no PDV de computador.' : 'A venda aberta deste caixa foi finalizada ou limpa no PDV de computador.');
        } else if (itens.length) {
            toast.info(`Venda aberta neste caixa recuperada (${itens.length} item(ns)).`);
        }
        if (avulsos > 0) toast.warning(`${avulsos} item(ns) avulso(s) do PDV de computador não podem ser vendidos no web e ficaram de fora.`);
    }, [setCart, setCliente, setCpf]);

    const enviar = useCallback(async () => {
        if (!caixaId || !pendente.current || enviando.current || !conhecida.current) return;
        const dados = pendente.current;
        enviando.current = true;
        try {
            const { data } = await api.put(`/pdv/venda-aberta/${caixaId}`, { versao_base: versao.current, dados });
            versao.current = data.versao;
            ultimaChave.current = chave(dados);
            if (pendente.current === dados) pendente.current = null;
        } catch (e) {
            if (e.response?.status === 409 && e.response.data) {
                // O exe mudou a venda antes: vale a venda de lá
                versao.current = e.response.data.versao;
                pendente.current = null;
                if (!pausadoRef.current) aplicar(e.response.data, true);
            } else if (e.response?.status === 404) {
                pendente.current = null; // backend antigo ou caixa removido: não insiste
            }
        } finally {
            enviando.current = false;
        }
    }, [caixaId, aplicar]);

    // Mudou o carrinho/cliente/CPF aqui: agenda o envio
    useEffect(() => {
        if (!caixaId) return;
        const dados = montar(cart, cliente, cpf);
        if (chave(dados) === ultimaChave.current) return;
        pendente.current = dados;
        clearTimeout(timer.current);
        timer.current = setTimeout(enviar, 1200);
    }, [caixaId, cart, cliente, cpf, enviar]);

    // Conferência periódica
    useEffect(() => {
        if (!caixaId) return undefined;
        versao.current = 0; conhecida.current = false; pendente.current = null; ultimaChave.current = null;
        let parado = false;
        const conferir = async () => {
            if (parado || pausadoRef.current) return;
            if (pendente.current && conhecida.current) { await enviar(); return; }
            try {
                const { data } = await api.get(`/pdv/venda-aberta/${caixaId}`);
                if (parado) return;
                const primeira = !conhecida.current;
                conhecida.current = true;
                if (primeira) {
                    versao.current = data.versao;
                    const vazioAqui = !(local.current.cart || []).length;
                    if (vazioAqui && !data.vazia) aplicar(data, false);
                    else if (!vazioAqui) { pendente.current = montar(local.current.cart, local.current.cliente, local.current.cpf); enviar(); }
                    else ultimaChave.current = chave(data);
                    return;
                }
                if (data.versao > versao.current) {
                    versao.current = data.versao;
                    if (data.origem !== 'WEB') aplicar(data, true);
                }
            } catch { /* sem conexão ou backend antigo: tenta de novo depois */ }
        };
        conferir();
        const t = setInterval(conferir, 4000);
        return () => { parado = true; clearInterval(t); clearTimeout(timer.current); };
    }, [caixaId, aplicar, enviar]);
}
