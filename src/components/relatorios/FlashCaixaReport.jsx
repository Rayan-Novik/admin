import React, { useState, useEffect, useCallback } from 'react';
import { 
    Card, Table, Spinner, Row, Col, Form, Button, Badge, Alert, ProgressBar, Modal, Tabs, Tab 
} from 'react-bootstrap';
import { 
    FaCashRegister, FaPrint, FaFileExcel, FaFilter, FaClock, 
    FaUser, FaMoneyBillWave, FaArrowDown, FaArrowUp, FaCalendarAlt, FaReceipt,
    FaEye, FaCheckCircle, FaExclamationTriangle, FaInfoCircle
} from 'react-icons/fa';
import api from '../../services/api';
import { toast } from 'react-toastify';

const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

const formatDateHora = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleString('pt-BR');
};

const getLocalDateString = (date) => {
    const d = new Date(date);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().split('T')[0];
};

export const FlashCaixaReport = () => {
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState('');
    const [data, setData] = useState(null);
    const [opcoesFiltro, setOpcoesFiltro] = useState({ caixas: [], operadores: [] });

    // Estado do Modal de Detalhes da Sessão/Fechamento do Caixa
    const [modalSessaoOpen, setModalSessaoOpen] = useState(false);
    const [loadingDetalhes, setLoadingDetalhes] = useState(false);
    const [sessaoDetalhes, setSessaoDetalhes] = useState(null);

    const handleOpenDetalhesSessao = async (idCaixa) => {
        setLoadingDetalhes(true);
        setModalSessaoOpen(true);
        setSessaoDetalhes(null);
        try {
            let res;
            try {
                res = await api.get(`/admin/financial/caixa-detalhes/${idCaixa}`);
            } catch (e1) {
                res = await api.get(`/pdv/relatorio/${idCaixa}`);
            }
            setSessaoDetalhes(res.data);
        } catch (err) {
            console.error("Erro ao carregar detalhes do fechamento:", err);
            toast.error("Não foi possível carregar os detalhes desta sessão de caixa.");
            setModalSessaoOpen(false);
        } finally {
            setLoadingDetalhes(false);
        }
    };

    const handlePrintFechamentoModal = (detalhes) => {
        if (!detalhes) return toast.warning("Sem dados para imprimir o comprovante.");
        const info = detalhes.info || {};
        const fin = detalhes.financeiro || {};
        const formas = detalhes.formasPagamento || detalhes.detalhamento_pagamentos || [];
        const movs = detalhes.movimentacoes || [];

        const printWin = window.open('about:blank', 'PrintFechamento', 'width=380,height=700');
        const formasHtml = formas.map(f => `
            <div class="row-flex"><span>${f.metodo || f.forma}:</span><span>${formatCurrency(f.total)}</span></div>
        `).join('');

        const movsHtml = movs.map(m => `
            <div class="row-flex"><span>[${m.tipo}] ${m.motivo || ''}</span><span>${formatCurrency(m.valor)}</span></div>
        `).join('');

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Fechamento de Caixa #${info.id_caixa || info.id}</title>
                <style>
                    body { font-family: 'Courier New', Courier, monospace; font-size: 11px; line-height: 1.3; color: #000; margin: 0; padding: 10px; }
                    .text-center { text-align: center; }
                    .divider { border-bottom: 1px dashed #000; margin: 8px 0; }
                    .row-flex { display: flex; justify-content: space-between; margin-bottom: 3px; }
                    .bold { font-weight: bold; }
                    .title { font-size: 13px; font-weight: bold; margin-bottom: 4px; }
                </style>
            </head>
            <body>
                <div class="text-center">
                    <div class="title">EXTRATO DE FECHAMENTO DE CAIXA</div>
                    <div>${info.nome_caixa || ('Caixa #' + (info.numero_caixa || info.id_caixa || info.id))}</div>
                    <div>Operador: ${info.operador || 'Operador'}</div>
                    <div>Status: ${info.status || 'FECHADO'}</div>
                </div>
                <div class="divider"></div>
                <div>Abertura: ${formatDateHora(info.data_abertura || info.abertura)}</div>
                <div>Fechamento: ${info.data_fechamento || info.fechamento ? formatDateHora(info.data_fechamento || info.fechamento) : 'EM ABERTO'}</div>
                <div class="divider"></div>
                <div class="row-flex"><span>Fundo de Troco (Inicial):</span><span>${formatCurrency(fin.saldo_inicial)}</span></div>
                <div class="row-flex bold"><span>(+) Total de Vendas:</span><span>${formatCurrency(fin.total_vendas)} (${fin.qtd_vendas || 0} vds)</span></div>
                <div class="row-flex"><span>(+) Suprimentos:</span><span>${formatCurrency(fin.total_suprimentos)}</span></div>
                <div class="row-flex"><span>(-) Sangrias:</span><span>${formatCurrency(fin.total_sangrias)}</span></div>
                <div class="divider"></div>
                <div class="row-flex bold"><span>Saldo Final Sistema:</span><span>${formatCurrency(fin.saldo_sistema || fin.saldo_sistema_calculado)}</span></div>
                <div class="row-flex bold"><span>Saldo Informado:</span><span>${fin.saldo_final !== null && fin.saldo_final !== undefined ? formatCurrency(fin.saldo_final || fin.saldo_informado_fechamento) : 'NÃO INFORMADO'}</span></div>
                ${fin.diferenca !== null && fin.diferenca !== undefined ? `
                    <div class="row-flex bold" style="color: ${fin.diferenca < 0 ? 'red' : 'green'};">
                        <span>${fin.diferenca < 0 ? 'QUEBRA (FALTA):' : 'SOBRA DE CAIXA:'}</span>
                        <span>${formatCurrency(Math.abs(fin.diferenca))}</span>
                    </div>
                ` : ''}
                ${formas.length > 0 ? `
                    <div class="divider"></div>
                    <div class="bold text-center mb-1">VENDAS POR FORMA DE PAGAMENTO</div>
                    ${formasHtml}
                ` : ''}
                ${movs.length > 0 ? `
                    <div class="divider"></div>
                    <div class="bold text-center mb-1">MOVIMENTAÇÕES (SANGRIA / SUPRIMENTO)</div>
                    ${movsHtml}
                ` : ''}
                <div class="divider"></div>
                <div class="text-center" style="font-size: 9px;">
                    Emitido em: ${new Date().toLocaleString('pt-BR')}<br/>
                    Sistema de Gestão Azun PDV
                </div>
                <script>window.onload = function() { window.print(); window.close(); }</script>
            </body>
            </html>
        `;
        printWin.document.write(html);
        printWin.document.close();
    };

    const todayStr = getLocalDateString(new Date());

    const [filters, setFilters] = useState({
        startDate: todayStr,
        endDate: todayStr,
        startHour: '00:00',
        endHour: '23:59',
        id_caixa: 'TODOS',
        id_operador: 'TODOS'
    });

    const setPreset = (preset) => {
        const today = new Date();
        let start = new Date();
        let end = new Date();

        if (preset === 'hoje') {
            // hoje
        } else if (preset === 'ontem') {
            start.setDate(today.getDate() - 1);
            end.setDate(today.getDate() - 1);
        } else if (preset === '7dias') {
            start.setDate(today.getDate() - 7);
        } else if (preset === 'mes') {
            start.setDate(1);
        }

        setFilters(prev => ({
            ...prev,
            startDate: getLocalDateString(start),
            endDate: getLocalDateString(end)
        }));
    };

    const fetchReport = useCallback(async () => {
        setLoading(true);
        setErrorMsg('');
        try {
            const res = await api.get('/admin/financial/flash-caixa', {
                params: filters
            });
            setData(res.data);
            if (res.data?.opcoes) {
                setOpcoesFiltro(prev => ({
                    caixas: res.data.opcoes.caixas?.length > 0 ? res.data.opcoes.caixas : prev.caixas,
                    operadores: res.data.opcoes.operadores?.length > 0 ? res.data.opcoes.operadores : prev.operadores
                }));
            }
        } catch (err) {
            console.error("Erro Flash de Caixa:", err);
            if (err.response?.status === 403) {
                setErrorMsg('🔒 Acesso Negado: Permissão "FINANCEIRO_VIEW" necessária.');
            } else {
                setErrorMsg(err.response?.data?.message || 'Erro ao carregar o relatório Flash de Caixa.');
            }
        } finally {
            setLoading(false);
        }
    }, [filters]);

    useEffect(() => {
        fetchReport();
    }, [fetchReport]);

    const handleFilterSubmit = (e) => {
        e.preventDefault();
        fetchReport();
    };

    // 🟢 Exportação para Excel (CSV)
    const handleExportExcel = () => {
        if (!data || !data.vendas || data.vendas.length === 0) {
            return toast.warning("Não há vendas para exportar no período selecionado.");
        }

        let csv = "ID Pedido;Data e Hora;Caixa;Operador;Cliente;Metodo;Bruto (R$);Desconto (R$);Liquido (R$)\n";
        data.vendas.forEach(v => {
            csv += `${v.id_pedido};${formatDateHora(v.data)};${v.caixa_nome || ('Caixa #' + (v.id_caixa || 'PDV'))};"${v.operador || 'N/A'}";"${v.cliente || 'Consumidor'}";"${v.metodo || 'N/A'}";${Number(v.valor_bruto || 0).toFixed(2).replace('.', ',')};${Number(v.desconto || 0).toFixed(2).replace('.', ',')};${Number(v.valor_liquido || 0).toFixed(2).replace('.', ',')}\n`;
        });

        csv += `\nRESUMO GERAL\n`;
        csv += `Total Bruto;${data.resumo.totalVendasBruto.toFixed(2).replace('.', ',')}\n`;
        csv += `Total Descontos;${data.resumo.totalDescontos.toFixed(2).replace('.', ',')}\n`;
        csv += `Total Liquido;${data.resumo.totalVendasLiquido.toFixed(2).replace('.', ',')}\n`;
        csv += `Quantidade de Vendas;${data.resumo.quantidadeVendas}\n`;
        csv += `Ticket Medio;${data.resumo.ticketMedio.toFixed(2).replace('.', ',')}\n`;

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `flash_caixa_${filters.startDate}_a_${filters.endDate}.csv`;
        link.click();
    };

    // 🟢 Impressão A4 (Relatório Gerencial)
    const handlePrintA4 = () => {
        if (!data) return toast.warning("Sem dados para imprimir.");

        const printWin = window.open('about:blank', 'PrintFlashA4', 'width=950,height=800');
        const formasHtml = (data.formasPagamento || []).map(f => `
            <tr>
                <td>${f.forma}</td>
                <td style="text-align: center;">${f.quantidade}</td>
                <td style="text-align: right;">${formatCurrency(f.total)}</td>
                <td style="text-align: right;">${f.percentual.toFixed(1)}%</td>
            </tr>
        `).join('');

        const operadoresHtml = (data.vendasPorOperador || []).map(op => `
            <tr>
                <td>${op.nome}</td>
                <td style="text-align: center;">${op.quantidade}</td>
                <td style="text-align: right;">${formatCurrency(op.total)}</td>
                <td style="text-align: right;">${formatCurrency(op.ticketMedio)}</td>
            </tr>
        `).join('');

        const vendasHtml = (data.vendas || []).map(v => `
            <tr>
                <td>${formatDateHora(v.data)}</td>
                <td>#${v.id_pedido}</td>
                <td>${v.caixa_nome || ('Caixa #' + (v.id_caixa || 'PDV'))}</td>
                <td>${v.operador || 'N/A'}</td>
                <td>${v.metodo || 'N/A'}</td>
                <td style="text-align: right;">${formatCurrency(v.valor_bruto)}</td>
                <td style="text-align: right; color: #dc3545;">-${formatCurrency(v.desconto)}</td>
                <td style="text-align: right; font-weight: bold; color: #198754;">${formatCurrency(v.valor_liquido)}</td>
            </tr>
        `).join('');

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Relatório Flash de Caixa</title>
                <style>
                    body { font-family: Arial, sans-serif; font-size: 11px; color: #222; margin: 20px; }
                    .header { border-bottom: 2px solid #222; padding-bottom: 10px; margin-bottom: 15px; }
                    .header h2 { margin: 0; font-size: 18px; text-transform: uppercase; }
                    .header p { margin: 3px 0; color: #555; }
                    .kpis { display: flex; gap: 10px; margin-bottom: 20px; }
                    .kpi-box { flex: 1; border: 1px solid #ccc; padding: 10px; border-radius: 4px; background: #fbfbfb; }
                    .kpi-title { font-size: 10px; text-transform: uppercase; color: #666; font-weight: bold; }
                    .kpi-val { font-size: 15px; font-weight: bold; margin-top: 4px; }
                    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 11px; }
                    th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; }
                    th { background-color: #f2f2f2; font-weight: bold; }
                    .section-title { font-size: 12px; font-weight: bold; margin-bottom: 6px; text-transform: uppercase; border-left: 3px solid #0d6efd; padding-left: 6px; }
                </style>
            </head>
            <body>
                <div class="header">
                    <h2>Relatório Flash de Caixa</h2>
                    <p>Período: ${new Date(filters.startDate + 'T00:00:00').toLocaleDateString()} até ${new Date(filters.endDate + 'T00:00:00').toLocaleDateString()} (${filters.startHour} às ${filters.endHour})</p>
                    <p>Caixa: ${filters.id_caixa === 'TODOS' ? 'Todos os Caixas' : `Caixa #${filters.id_caixa}`} | Operador: ${filters.id_operador === 'TODOS' ? 'Todos os Operadores' : 'Filtrado'}</p>
                    <p>Emissão: ${new Date().toLocaleString('pt-BR')}</p>
                </div>

                <div class="kpis">
                    <div class="kpi-box">
                        <div class="kpi-title">Faturamento Bruto</div>
                        <div class="kpi-val" style="color: #0d6efd;">${formatCurrency(data.resumo.totalVendasBruto)}</div>
                    </div>
                    <div class="kpi-box">
                        <div class="kpi-title">Descontos</div>
                        <div class="kpi-val" style="color: #dc3545;">-${formatCurrency(data.resumo.totalDescontos)}</div>
                    </div>
                    <div class="kpi-box">
                        <div class="kpi-title">Faturamento Líquido</div>
                        <div class="kpi-val" style="color: #198754;">${formatCurrency(data.resumo.totalVendasLiquido)}</div>
                    </div>
                    <div class="kpi-box">
                        <div class="kpi-title">Qtd Vendas / Ticket Médio</div>
                        <div class="kpi-val">${data.resumo.quantidadeVendas} vds / ${formatCurrency(data.resumo.ticketMedio)}</div>
                    </div>
                    <div class="kpi-box">
                        <div class="kpi-title">Sangrias / Suprimentos</div>
                        <div class="kpi-val">-${formatCurrency(data.resumo.totalSangrias)} / +${formatCurrency(data.resumo.totalSuprimentos)}</div>
                    </div>
                </div>

                <div class="section-title">Consolidado por Meio de Pagamento</div>
                <table>
                    <thead>
                        <tr><th>Forma de Pagamento</th><th style="text-align: center;">Qtd Vendas</th><th style="text-align: right;">Total R$</th><th style="text-align: right;">% Partic.</th></tr>
                    </thead>
                    <tbody>${formasHtml}</tbody>
                </table>

                <div class="section-title">Consolidado por Operador de Caixa</div>
                <table>
                    <thead>
                        <tr><th>Operador</th><th style="text-align: center;">Qtd Vendas</th><th style="text-align: right;">Total R$</th><th style="text-align: right;">Ticket Médio</th></tr>
                    </thead>
                    <tbody>${operadoresHtml}</tbody>
                </table>

                <div class="section-title">Extrato Detalhado de Vendas</div>
                <table>
                    <thead>
                        <tr><th>Data/Hora</th><th>Pedido</th><th>Caixa</th><th>Operador</th><th>Forma</th><th style="text-align: right;">Bruto</th><th style="text-align: right;">Desc.</th><th style="text-align: right;">Líquido</th></tr>
                    </thead>
                    <tbody>${vendasHtml}</tbody>
                </table>
                <script>window.onload = function() { window.print(); window.close(); }</script>
            </body>
            </html>
        `;
        printWin.document.write(html);
        printWin.document.close();
    };

    // 🟢 Impressão Cupom Térmico (80mm)
    const handlePrintTermico = () => {
        if (!data) return toast.warning("Sem dados para imprimir.");

        const printWin = window.open('about:blank', 'PrintFlashTermico', 'width=380,height=700');
        const formasHtml = (data.formasPagamento || []).map(f => `
            <div class="row-flex">
                <span>${f.forma}:</span>
                <span>${formatCurrency(f.total)} (${f.quantidade})</span>
            </div>
        `).join('');

        const operadoresHtml = (data.vendasPorOperador || []).map(op => `
            <div class="row-flex">
                <span>${op.nome}:</span>
                <span>${formatCurrency(op.total)} (${op.quantidade})</span>
            </div>
        `).join('');

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Flash de Caixa (Térmico)</title>
                <style>
                    body { font-family: 'Courier New', Courier, monospace; font-size: 11px; line-height: 1.3; color: #000; margin: 0; padding: 10px; }
                    .text-center { text-align: center; }
                    .divider { border-bottom: 1px dashed #000; margin: 8px 0; }
                    .row-flex { display: flex; justify-content: space-between; margin-bottom: 3px; }
                    .bold { font-weight: bold; }
                    .title { font-size: 13px; font-weight: bold; margin-bottom: 4px; }
                </style>
            </head>
            <body>
                <div class="text-center">
                    <div class="title">RELATÓRIO FLASH DE CAIXA</div>
                    <div>Período: ${filters.startDate} a ${filters.endDate}</div>
                    <div>Horário: ${filters.startHour} às ${filters.endHour}</div>
                    <div>Caixa: ${filters.id_caixa === 'TODOS' ? 'TODOS' : '#' + filters.id_caixa}</div>
                </div>
                <div class="divider"></div>
                <div class="row-flex bold"><span>VENDAS BRUTAS:</span><span>${formatCurrency(data.resumo.totalVendasBruto)}</span></div>
                <div class="row-flex"><span>DESCONTOS:</span><span>-${formatCurrency(data.resumo.totalDescontos)}</span></div>
                <div class="row-flex bold"><span>TOTAL LÍQUIDO:</span><span>${formatCurrency(data.resumo.totalVendasLiquido)}</span></div>
                <div class="row-flex"><span>QTD VENDAS:</span><span>${data.resumo.quantidadeVendas}</span></div>
                <div class="row-flex"><span>TICKET MÉDIO:</span><span>${formatCurrency(data.resumo.ticketMedio)}</span></div>
                <div class="divider"></div>
                <div class="row-flex"><span>(+) SUPRIMENTOS:</span><span>${formatCurrency(data.resumo.totalSuprimentos)}</span></div>
                <div class="row-flex"><span>(-) SANGRIAS:</span><span>${formatCurrency(data.resumo.totalSangrias)}</span></div>
                <div class="divider"></div>
                <div class="bold text-center mb-1">FORMAS DE PAGAMENTO</div>
                ${formasHtml}
                <div class="divider"></div>
                <div class="bold text-center mb-1">VENDAS POR OPERADOR</div>
                ${operadoresHtml}
                <div class="divider"></div>
                <div class="text-center" style="font-size: 9px;">
                    Emitido em: ${new Date().toLocaleString('pt-BR')}<br/>
                    Sistema de Gestão Azun PDV
                </div>
                <script>window.onload = function() { window.print(); window.close(); }</script>
            </body>
            </html>
        `;
        printWin.document.write(html);
        printWin.document.close();
    };

    return (
        <div className="fade-in">
            {/* --- BARRA DE FILTROS SUPERIOR --- */}
            <Card className="border-0 shadow-sm rounded-4 mb-4 bg-white">
                <Card.Body className="p-4">
                    <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 pb-2 border-bottom gap-2">
                        <div className="d-flex align-items-center gap-2">
                            <FaCashRegister className="text-primary fs-4" />
                            <h5 className="fw-bold mb-0 text-dark">Filtros do Flash de Caixa</h5>
                        </div>
                        <div className="d-flex gap-2 flex-wrap">
                            <Button variant="outline-secondary" size="sm" onClick={() => setPreset('hoje')}>Hoje</Button>
                            <Button variant="outline-secondary" size="sm" onClick={() => setPreset('ontem')}>Ontem</Button>
                            <Button variant="outline-secondary" size="sm" onClick={() => setPreset('7dias')}>Últimos 7 dias</Button>
                            <Button variant="outline-secondary" size="sm" onClick={() => setPreset('mes')}>Este Mês</Button>
                        </div>
                    </div>

                    <Form onSubmit={handleFilterSubmit}>
                        <Row className="g-3 align-items-end">
                            <Col md={2} sm={6}>
                                <Form.Label className="small fw-bold text-muted mb-1"><FaCalendarAlt className="me-1"/> Data Inicial</Form.Label>
                                <Form.Control 
                                    type="date" 
                                    size="sm"
                                    value={filters.startDate}
                                    onChange={e => setFilters({...filters, startDate: e.target.value})}
                                    required
                                />
                            </Col>
                            <Col md={2} sm={6}>
                                <Form.Label className="small fw-bold text-muted mb-1"><FaCalendarAlt className="me-1"/> Data Final</Form.Label>
                                <Form.Control 
                                    type="date" 
                                    size="sm"
                                    value={filters.endDate}
                                    onChange={e => setFilters({...filters, endDate: e.target.value})}
                                    required
                                />
                            </Col>
                            <Col md={2} sm={6}>
                                <Form.Label className="small fw-bold text-muted mb-1"><FaClock className="me-1"/> Faixa de Horário</Form.Label>
                                <div className="d-flex align-items-center gap-1">
                                    <Form.Control 
                                        type="time" 
                                        size="sm"
                                        value={filters.startHour}
                                        onChange={e => setFilters({...filters, startHour: e.target.value})}
                                    />
                                    <span className="text-muted small">às</span>
                                    <Form.Control 
                                        type="time" 
                                        size="sm"
                                        value={filters.endHour}
                                        onChange={e => setFilters({...filters, endHour: e.target.value})}
                                    />
                                </div>
                            </Col>
                            <Col md={2} sm={6}>
                                <Form.Label className="small fw-bold text-muted mb-1"><FaCashRegister className="me-1"/> Caixa PDV</Form.Label>
                                <Form.Select 
                                    size="sm"
                                    value={filters.id_caixa}
                                    onChange={e => setFilters({...filters, id_caixa: e.target.value})}
                                >
                                    <option value="TODOS">Todos os Caixas</option>
                                    {(opcoesFiltro.caixas.length > 0 ? opcoesFiltro.caixas : data?.opcoes?.caixas || [])?.map(c => (
                                        <option key={c.numero_caixa || c.id_caixa || c.id} value={c.numero_caixa || c.id_caixa || c.id}>
                                            {c.nome || `Caixa ${c.numero_caixa || c.id_caixa || c.id}`}
                                        </option>
                                    ))}
                                </Form.Select>
                            </Col>
                            <Col md={2} sm={6}>
                                <Form.Label className="small fw-bold text-muted mb-1"><FaUser className="me-1"/> Operador</Form.Label>
                                <Form.Select 
                                    size="sm"
                                    value={filters.id_operador}
                                    onChange={e => setFilters({...filters, id_operador: e.target.value})}
                                >
                                    <option value="TODOS">Todos os Operadores</option>
                                    {(opcoesFiltro.operadores.length > 0 ? opcoesFiltro.operadores : data?.opcoes?.operadores || [])?.map(op => (
                                        <option key={op.id_funcionario || op.id} value={op.id_funcionario || op.id}>
                                            {op.nome}
                                        </option>
                                    ))}
                                </Form.Select>
                            </Col>
                            <Col md={2} sm={12} className="d-flex gap-2">
                                <Button type="submit" variant="primary" size="sm" className="w-100 fw-bold d-flex align-items-center justify-content-center gap-1">
                                    <FaFilter /> Filtrar
                                </Button>
                            </Col>
                        </Row>
                    </Form>
                </Card.Body>
            </Card>

            {errorMsg && (
                <Alert variant="danger" className="text-center rounded-4 fw-bold shadow-sm mb-4">
                    {errorMsg}
                </Alert>
            )}

            {loading ? (
                <div className="text-center py-5">
                    <Spinner animation="border" variant="primary" />
                    <p className="mt-2 text-muted">Carregando relatório flash de caixa...</p>
                </div>
            ) : data && (
                <>
                    {/* --- BOTÕES DE EXPORTAÇÃO E IMPRESSÃO --- */}
                    <div className="d-flex justify-content-end gap-2 mb-3">
                        <Button variant="outline-success" size="sm" className="rounded-pill shadow-sm bg-white" onClick={handleExportExcel}>
                            <FaFileExcel className="me-1"/> Exportar Excel
                        </Button>
                        <Button variant="dark" size="sm" className="rounded-pill shadow-sm" onClick={handlePrintA4}>
                            <FaPrint className="me-1"/> Imprimir A4
                        </Button>
                        <Button variant="outline-dark" size="sm" className="rounded-pill shadow-sm bg-white" onClick={handlePrintTermico}>
                            <FaReceipt className="me-1"/> Cupom Térmico (80mm)
                        </Button>
                    </div>

                    {/* --- CARDS RESUMO / KPIS --- */}
                    <Row className="g-3 mb-4">
                        <Col lg={3} md={6}>
                            <Card className="border-0 shadow-sm border-start border-4 border-primary h-100 bg-white">
                                <Card.Body>
                                    <small className="text-muted fw-bold text-uppercase d-block mb-1">Faturamento Bruto</small>
                                    <h4 className="fw-bold text-primary mb-1">{formatCurrency(data.resumo.totalVendasBruto)}</h4>
                                    <small className="text-muted">Total de itens vendidos</small>
                                </Card.Body>
                            </Card>
                        </Col>
                        <Col lg={3} md={6}>
                            <Card className="border-0 shadow-sm border-start border-4 border-danger h-100 bg-white">
                                <Card.Body>
                                    <small className="text-muted fw-bold text-uppercase d-block mb-1">Descontos / Cortesias</small>
                                    <h4 className="fw-bold text-danger mb-1">-{formatCurrency(data.resumo.totalDescontos)}</h4>
                                    <small className="text-muted">Descontos aplicados no PDV</small>
                                </Card.Body>
                            </Card>
                        </Col>
                        <Col lg={3} md={6}>
                            <Card className="border-0 shadow-sm border-start border-4 border-success h-100 bg-white">
                                <Card.Body>
                                    <small className="text-muted fw-bold text-uppercase d-block mb-1">Faturamento Líquido</small>
                                    <h4 className="fw-bold text-success mb-1">{formatCurrency(data.resumo.totalVendasLiquido)}</h4>
                                    <small className="text-muted">{data.resumo.quantidadeVendas} vendas aprovadas</small>
                                </Card.Body>
                            </Card>
                        </Col>
                        <Col lg={3} md={6}>
                            <Card className="border-0 shadow-sm border-start border-4 border-warning h-100 bg-white">
                                <Card.Body>
                                    <small className="text-muted fw-bold text-uppercase d-block mb-1">Ticket Médio</small>
                                    <h4 className="fw-bold text-dark mb-1">{formatCurrency(data.resumo.ticketMedio)}</h4>
                                    <div className="d-flex justify-content-between small text-muted mt-1">
                                        <span><FaArrowDown className="text-danger"/> Sangrias: {formatCurrency(data.resumo.totalSangrias)}</span>
                                        <span><FaArrowUp className="text-success"/> Suprim.: {formatCurrency(data.resumo.totalSuprimentos)}</span>
                                    </div>
                                </Card.Body>
                            </Card>
                        </Col>
                    </Row>

                    {/* --- QUADROS DE ANÁLISE: FORMAS DE PAGAMENTO E OPERADORES --- */}
                    <Row className="g-4 mb-4">
                        <Col md={6}>
                            <Card className="border-0 shadow-sm rounded-4 h-100 bg-white">
                                <Card.Header className="bg-transparent border-bottom pt-3 pb-2">
                                    <h6 className="fw-bold mb-0 text-dark d-flex align-items-center gap-2">
                                        <FaMoneyBillWave className="text-success"/> Formas de Pagamento
                                    </h6>
                                </Card.Header>
                                <Card.Body className="p-0">
                                    <div className="table-responsive">
                                        <Table hover className="align-middle mb-0">
                                            <thead className="bg-light small text-muted">
                                                <tr>
                                                    <th className="ps-3">Forma</th>
                                                    <th className="text-center">Qtd</th>
                                                    <th className="text-end">Total</th>
                                                    <th className="text-end pe-3" style={{width: '120px'}}>% Partic.</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {data.formasPagamento.length === 0 ? (
                                                    <tr><td colSpan="4" className="text-center py-4 text-muted">Nenhum pagamento registrado.</td></tr>
                                                ) : (
                                                    data.formasPagamento.map((f, idx) => (
                                                        <tr key={idx}>
                                                            <td className="ps-3 fw-bold text-dark">{f.forma}</td>
                                                            <td className="text-center">{f.quantidade}</td>
                                                            <td className="text-end fw-bold text-success">{formatCurrency(f.total)}</td>
                                                            <td className="text-end pe-3">
                                                                <div className="d-flex align-items-center justify-content-end gap-2">
                                                                    <span className="small fw-bold">{f.percentual.toFixed(1)}%</span>
                                                                    <ProgressBar now={f.percentual} style={{width: '50px', height: '6px'}} variant="success" />
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </Table>
                                    </div>
                                </Card.Body>
                            </Card>
                        </Col>

                        <Col md={6}>
                            <Card className="border-0 shadow-sm rounded-4 h-100 bg-white">
                                <Card.Header className="bg-transparent border-bottom pt-3 pb-2">
                                    <h6 className="fw-bold mb-0 text-dark d-flex align-items-center gap-2">
                                        <FaUser className="text-primary"/> Vendas por Operador de Caixa
                                    </h6>
                                </Card.Header>
                                <Card.Body className="p-0">
                                    <div className="table-responsive">
                                        <Table hover className="align-middle mb-0">
                                            <thead className="bg-light small text-muted">
                                                <tr>
                                                    <th className="ps-3">Operador</th>
                                                    <th className="text-center">Qtd</th>
                                                    <th className="text-end">Total</th>
                                                    <th className="text-end pe-3">Ticket Médio</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {data.vendasPorOperador.length === 0 ? (
                                                    <tr><td colSpan="4" className="text-center py-4 text-muted">Nenhum operador com vendas no período.</td></tr>
                                                ) : (
                                                    data.vendasPorOperador.map((op, idx) => (
                                                        <tr key={idx}>
                                                            <td className="ps-3 fw-bold text-dark">{op.nome}</td>
                                                            <td className="text-center">{op.quantidade}</td>
                                                            <td className="text-end fw-bold text-primary">{formatCurrency(op.total)}</td>
                                                            <td className="text-end pe-3">{formatCurrency(op.ticketMedio)}</td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </Table>
                                    </div>
                                </Card.Body>
                            </Card>
                        </Col>
                    </Row>

                    {/* --- SESSÕES DE CAIXA ENVOLVIDAS (ABERTURAS E FECHAMENTOS) --- */}
                    {data.caixasSessoes && data.caixasSessoes.length > 0 && (
                        <Card className="border-0 shadow-sm rounded-4 mb-4 bg-white">
                            <Card.Header className="bg-transparent border-bottom pt-3 pb-2 d-flex justify-content-between align-items-center">
                                <h6 className="fw-bold mb-0 text-dark d-flex align-items-center gap-2">
                                    <FaCashRegister className="text-info"/> Aberturas e Fechamentos de Caixa ({data.caixasSessoes.length} Turnos)
                                </h6>
                                <span className="small text-muted">Clique em qualquer turno para ver as vendas e movimentações detalhadas</span>
                            </Card.Header>
                            <Card.Body className="p-0">
                                <div className="table-responsive">
                                    <Table hover className="align-middle mb-0 small">
                                        <thead className="bg-light text-muted">
                                            <tr>
                                                <th className="ps-3">Caixa</th>
                                                <th>Turno</th>
                                                <th>Operador</th>
                                                <th>Abertura</th>
                                                <th>Fechamento</th>
                                                <th className="text-end">Fundo Inicial</th>
                                                <th className="text-end">Vendas Dinheiro</th>
                                                <th className="text-end">Vendas Outros</th>
                                                <th className="text-end">Sangrias</th>
                                                <th className="text-end">Suprimentos</th>
                                                <th className="text-end">Saldo Sistema</th>
                                                <th className="text-end">Saldo Fechado</th>
                                                <th className="text-end">Diferença</th>
                                                <th className="text-center">Status</th>
                                                <th className="text-center pe-3">Ações</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {data.caixasSessoes.map(s => {
                                                const diff = s.diferenca;
                                                return (
                                                    <tr 
                                                        key={s.id_caixa} 
                                                        onClick={() => handleOpenDetalhesSessao(s.id_caixa)}
                                                        style={{ cursor: 'pointer' }}
                                                        title="Clique para ver o extrato completo deste turno"
                                                    >
                                                        <td className="ps-3">
                                                            <Badge bg="primary" className="fw-bold px-2 py-1">
                                                                {s.nome_caixa || `Caixa ${s.numero_caixa || 1}`}
                                                            </Badge>
                                                        </td>
                                                        <td className="fw-bold text-dark">#{s.id_caixa}</td>
                                                        <td className="fw-semibold text-secondary">{s.operador}</td>
                                                        <td>{formatDateHora(s.data_abertura)}</td>
                                                        <td>{s.data_fechamento ? formatDateHora(s.data_fechamento) : <Badge bg="warning" text="dark">EM ABERTO</Badge>}</td>
                                                        <td className="text-end">{formatCurrency(s.saldo_inicial)}</td>
                                                        <td className="text-end text-success">{formatCurrency(s.vendas_dinheiro || s.total_entradas)}</td>
                                                        <td className="text-end text-primary">{formatCurrency(s.vendas_outros || 0)}</td>
                                                        <td className="text-end text-danger">{s.total_sangrias > 0 ? `-${formatCurrency(s.total_sangrias)}` : '-'}</td>
                                                        <td className="text-end text-info">{s.total_suprimentos > 0 ? `+${formatCurrency(s.total_suprimentos)}` : '-'}</td>
                                                        <td className="text-end fw-bold text-dark">{formatCurrency(s.saldo_sistema)}</td>
                                                        <td className="text-end fw-bold text-secondary">
                                                            {s.saldo_final !== null && s.saldo_final !== undefined ? formatCurrency(s.saldo_final) : '-'}
                                                        </td>
                                                        <td className="text-end">
                                                            {diff !== null && diff !== undefined ? (
                                                                <span className={`fw-bold small ${diff < 0 ? 'text-danger' : diff > 0 ? 'text-success' : 'text-muted'}`}>
                                                                    {diff > 0 ? `+${formatCurrency(diff)}` : diff < 0 ? `-${formatCurrency(Math.abs(diff))}` : 'R$ 0,00'}
                                                                </span>
                                                            ) : '-'}
                                                        </td>
                                                        <td className="text-center">
                                                            <Badge bg={s.status === 'ABERTO' ? 'warning' : 'success'} text={s.status === 'ABERTO' ? 'dark' : 'white'}>
                                                                {s.status}
                                                            </Badge>
                                                        </td>
                                                        <td className="text-center pe-3" onClick={e => e.stopPropagation()}>
                                                            <Button 
                                                                variant="outline-primary" 
                                                                size="sm" 
                                                                className="rounded-pill px-2 py-0 fw-bold d-inline-flex align-items-center gap-1"
                                                                onClick={() => handleOpenDetalhesSessao(s.id_caixa)}
                                                            >
                                                                <FaEye /> Extrato
                                                            </Button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </Table>
                                </div>
                            </Card.Body>
                        </Card>
                    )}

                    {/* --- EXTRATO DETALHADO DE TODAS AS VENDAS --- */}
                    <Card className="border-0 shadow-sm rounded-4 bg-white">
                        <Card.Header className="bg-transparent border-bottom pt-3 pb-2 d-flex justify-content-between align-items-center">
                            <h6 className="fw-bold mb-0 text-dark d-flex align-items-center gap-2">
                                <FaReceipt className="text-primary"/> Extrato Detalhado de Vendas ({data.vendas.length})
                            </h6>
                            <span className="small text-muted">Ordenado por data e hora decrescente</span>
                        </Card.Header>
                        <Card.Body className="p-0">
                            <div className="table-responsive">
                                <Table hover className="align-middle mb-0">
                                    <thead className="bg-light small text-muted text-uppercase">
                                        <tr>
                                            <th className="ps-3">Data / Hora</th>
                                            <th>Pedido</th>
                                            <th>Caixa</th>
                                            <th>Operador</th>
                                            <th>Cliente</th>
                                            <th>Forma de Pagto</th>
                                            <th className="text-end">Bruto</th>
                                            <th className="text-end">Desconto</th>
                                            <th className="text-end pe-3">Líquido</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.vendas.length === 0 ? (
                                            <tr><td colSpan="9" className="text-center py-5 text-muted">Nenhuma venda registrada com os filtros informados.</td></tr>
                                        ) : (
                                            data.vendas.map(v => (
                                                <tr key={v.id_pedido}>
                                                    <td className="ps-3 small text-muted">
                                                        {formatDateHora(v.data)}
                                                    </td>
                                                    <td>
                                                        <span className="fw-bold text-dark">#{v.id_pedido}</span>
                                                    </td>
                                                    <td>
                                                        <Badge bg="info">{v.caixa_nome || `Caixa #${v.id_caixa || 'PDV'}`}</Badge>
                                                    </td>
                                                    <td className="small text-dark">{v.operador || 'Não informado'}</td>
                                                    <td className="small text-dark">{v.cliente || 'Consumidor Final'}</td>
                                                    <td>
                                                        <Badge bg="light" text="dark" className="border shadow-sm">{v.metodo || 'PDV'}</Badge>
                                                    </td>
                                                    <td className="text-end small">{formatCurrency(v.valor_bruto)}</td>
                                                    <td className="text-end small text-danger">{v.desconto > 0 ? `-${formatCurrency(v.desconto)}` : '-'}</td>
                                                    <td className="text-end fw-bold text-success pe-3">{formatCurrency(v.valor_liquido)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </Table>
                            </div>
                        </Card.Body>
                    </Card>

                    {/* --- MODAL DE DETALHAMENTO COMPLETO DO TURNO / FECHAMENTO --- */}
                    <Modal 
                        show={modalSessaoOpen} 
                        onHide={() => setModalSessaoOpen(false)} 
                        size="xl" 
                        centered
                        backdrop="static"
                    >
                        <Modal.Header closeButton className="bg-light border-bottom">
                            <Modal.Title className="fw-bold d-flex align-items-center gap-2 fs-5">
                                <FaCashRegister className="text-primary" />
                                {sessaoDetalhes ? (
                                    <>
                                        Extrato do {sessaoDetalhes.info?.nome_caixa || `Caixa #${sessaoDetalhes.info?.numero_caixa || sessaoDetalhes.info?.id_caixa}`} 
                                        <Badge bg={sessaoDetalhes.info?.status === 'ABERTO' ? 'warning' : 'success'} text={sessaoDetalhes.info?.status === 'ABERTO' ? 'dark' : 'white'} className="ms-2">
                                            {sessaoDetalhes.info?.status}
                                        </Badge>
                                    </>
                                ) : "Carregando Extrato do Turno..."}
                            </Modal.Title>
                        </Modal.Header>
                        <Modal.Body className="p-4" style={{ backgroundColor: '#f8fafc' }}>
                            {loadingDetalhes ? (
                                <div className="text-center py-5">
                                    <Spinner animation="border" variant="primary" />
                                    <p className="mt-2 text-muted fw-bold">Carregando detalhes completos do fechamento do caixa...</p>
                                </div>
                            ) : sessaoDetalhes ? (
                                <>
                                    {/* CABEÇALHO DO TURNO */}
                                    <Card className="border-0 shadow-sm rounded-4 mb-4 bg-white">
                                        <Card.Body className="p-3">
                                            <Row className="g-3 align-items-center">
                                                <Col md={3}>
                                                    <small className="text-muted d-block fw-bold text-uppercase">Operador</small>
                                                    <span className="fw-bold text-dark fs-6 d-flex align-items-center gap-1">
                                                        <FaUser className="text-primary"/> {sessaoDetalhes.info?.operador || 'Operador'}
                                                    </span>
                                                </Col>
                                                <Col md={3}>
                                                    <small className="text-muted d-block fw-bold text-uppercase">Abertura</small>
                                                    <span className="fw-semibold text-dark small">
                                                        {formatDateHora(sessaoDetalhes.info?.data_abertura || sessaoDetalhes.info?.abertura)}
                                                    </span>
                                                </Col>
                                                <Col md={3}>
                                                    <small className="text-muted d-block fw-bold text-uppercase">Fechamento</small>
                                                    <span className="fw-semibold text-dark small">
                                                        {sessaoDetalhes.info?.data_fechamento || sessaoDetalhes.info?.fechamento ? formatDateHora(sessaoDetalhes.info?.data_fechamento || sessaoDetalhes.info?.fechamento) : <Badge bg="warning" text="dark">EM ABERTO</Badge>}
                                                    </span>
                                                </Col>
                                                <Col md={3}>
                                                    <small className="text-muted d-block fw-bold text-uppercase">Identificação</small>
                                                    <span className="badge bg-light text-dark border">
                                                        Turno #{sessaoDetalhes.info?.id_caixa || sessaoDetalhes.info?.id}
                                                    </span>
                                                </Col>
                                            </Row>
                                        </Card.Body>
                                    </Card>

                                    {/* CARDS RESUMO DO FECHAMENTO */}
                                    <Row className="g-3 mb-4">
                                        <Col md={2} sm={6}>
                                            <Card className="border-0 shadow-sm rounded-3 h-100 bg-white border-start border-4 border-info">
                                                <Card.Body className="p-3">
                                                    <small className="text-muted fw-bold d-block text-uppercase" style={{ fontSize: '10px' }}>Fundo Inicial</small>
                                                    <h6 className="fw-bold text-dark mb-0">{formatCurrency(sessaoDetalhes.financeiro?.saldo_inicial)}</h6>
                                                </Card.Body>
                                            </Card>
                                        </Col>
                                        <Col md={2} sm={6}>
                                            <Card className="border-0 shadow-sm rounded-3 h-100 bg-white border-start border-4 border-success">
                                                <Card.Body className="p-3">
                                                    <small className="text-muted fw-bold d-block text-uppercase" style={{ fontSize: '10px' }}>(+) Total Vendas</small>
                                                    <h6 className="fw-bold text-success mb-0">{formatCurrency(sessaoDetalhes.financeiro?.total_vendas)}</h6>
                                                    <small className="text-muted" style={{ fontSize: '10px' }}>{sessaoDetalhes.financeiro?.qtd_vendas || 0} vendas</small>
                                                </Card.Body>
                                            </Card>
                                        </Col>
                                        <Col md={2} sm={6}>
                                            <Card className="border-0 shadow-sm rounded-3 h-100 bg-white border-start border-4 border-danger">
                                                <Card.Body className="p-3">
                                                    <small className="text-muted fw-bold d-block text-uppercase" style={{ fontSize: '10px' }}>(-) Sangrias</small>
                                                    <h6 className="fw-bold text-danger mb-0">-{formatCurrency(sessaoDetalhes.financeiro?.total_sangrias)}</h6>
                                                </Card.Body>
                                            </Card>
                                        </Col>
                                        <Col md={2} sm={6}>
                                            <Card className="border-0 shadow-sm rounded-3 h-100 bg-white border-start border-4 border-primary">
                                                <Card.Body className="p-3">
                                                    <small className="text-muted fw-bold d-block text-uppercase" style={{ fontSize: '10px' }}>(+) Suprimentos</small>
                                                    <h6 className="fw-bold text-primary mb-0">+{formatCurrency(sessaoDetalhes.financeiro?.total_suprimentos)}</h6>
                                                </Card.Body>
                                            </Card>
                                        </Col>
                                        <Col md={2} sm={6}>
                                            <Card className="border-0 shadow-sm rounded-3 h-100 bg-white border-start border-4 border-dark">
                                                <Card.Body className="p-3">
                                                    <small className="text-muted fw-bold d-block text-uppercase" style={{ fontSize: '10px' }}>Saldo Sistema</small>
                                                    <h6 className="fw-bold text-dark mb-0">{formatCurrency(sessaoDetalhes.financeiro?.saldo_sistema || sessaoDetalhes.financeiro?.saldo_sistema_calculado)}</h6>
                                                </Card.Body>
                                            </Card>
                                        </Col>
                                        <Col md={2} sm={6}>
                                            <Card className="border-0 shadow-sm rounded-3 h-100 bg-white border-start border-4 border-warning">
                                                <Card.Body className="p-3">
                                                    <small className="text-muted fw-bold d-block text-uppercase" style={{ fontSize: '10px' }}>Saldo Informado</small>
                                                    <h6 className="fw-bold text-dark mb-0">
                                                        {sessaoDetalhes.financeiro?.saldo_final !== null && sessaoDetalhes.financeiro?.saldo_final !== undefined
                                                            ? formatCurrency(sessaoDetalhes.financeiro?.saldo_final || sessaoDetalhes.financeiro?.saldo_informado_fechamento)
                                                            : 'Em aberto'}
                                                    </h6>
                                                    {sessaoDetalhes.financeiro?.diferenca !== null && sessaoDetalhes.financeiro?.diferenca !== undefined && (
                                                        <small className={`fw-bold d-block ${sessaoDetalhes.financeiro.diferenca < 0 ? 'text-danger' : 'text-success'}`} style={{ fontSize: '10px' }}>
                                                            {sessaoDetalhes.financeiro.diferenca < 0 
                                                                ? `Falta ${formatCurrency(Math.abs(sessaoDetalhes.financeiro.diferenca))}` 
                                                                : `Sobra ${formatCurrency(sessaoDetalhes.financeiro.diferenca)}`}
                                                        </small>
                                                    )}
                                                </Card.Body>
                                            </Card>
                                        </Col>
                                    </Row>

                                    {/* ABAS COM DETALHAMENTO */}
                                    <Tabs defaultActiveKey="vendas" id="turno-detalhes-tabs" className="mb-3 border-bottom">
                                        {/* ABA VENDAS */}
                                        <Tab eventKey="vendas" title={`Vendas do Turno (${sessaoDetalhes.vendas?.length || 0})`}>
                                            <Card className="border-0 shadow-sm rounded-4 bg-white">
                                                <Card.Body className="p-0">
                                                    <div className="table-responsive" style={{ maxHeight: '350px', overflowY: 'auto' }}>
                                                        <Table hover className="align-middle mb-0 small">
                                                            <thead className="bg-light text-muted sticky-top">
                                                                <tr>
                                                                    <th className="ps-3">Hora</th>
                                                                    <th>Pedido</th>
                                                                    <th>Cliente</th>
                                                                    <th>Forma de Pagto</th>
                                                                    <th>Itens</th>
                                                                    <th className="text-end pe-3">Valor Líquido</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {(!sessaoDetalhes.vendas || sessaoDetalhes.vendas.length === 0) ? (
                                                                    <tr><td colSpan="6" className="text-center py-4 text-muted">Nenhuma venda registrada neste turno.</td></tr>
                                                                ) : (
                                                                    sessaoDetalhes.vendas.map((v, i) => (
                                                                        <tr key={i}>
                                                                            <td className="ps-3 text-muted">{v.hora || formatDateHora(v.data_pedido)}</td>
                                                                            <td className="fw-bold text-dark">#{v.id_pedido}</td>
                                                                            <td>{v.cliente || v.usuarios?.nome_completo || 'Consumidor Final'}</td>
                                                                            <td>
                                                                                <Badge bg="light" text="dark" className="border shadow-sm">
                                                                                    {v.metodo_pagamento || 'PDV'}
                                                                                </Badge>
                                                                            </td>
                                                                            <td className="text-muted text-truncate" style={{ maxWidth: '240px' }} title={v.itens_resumo}>
                                                                                {v.itens_resumo || 'Venda PDV'}
                                                                            </td>
                                                                            <td className="text-end fw-bold text-success pe-3">
                                                                                {formatCurrency(v.valor_total || v.preco_total)}
                                                                            </td>
                                                                        </tr>
                                                                    ))
                                                                )}
                                                            </tbody>
                                                        </Table>
                                                    </div>
                                                </Card.Body>
                                            </Card>
                                        </Tab>

                                        {/* ABA FORMAS DE PAGAMENTO */}
                                        <Tab eventKey="formas" title="Formas de Pagamento">
                                            <Card className="border-0 shadow-sm rounded-4 bg-white">
                                                <Card.Body className="p-0">
                                                    <div className="table-responsive">
                                                        <Table hover className="align-middle mb-0">
                                                            <thead className="bg-light small text-muted">
                                                                <tr>
                                                                    <th className="ps-3">Forma de Pagamento</th>
                                                                    <th className="text-center">Quantidade</th>
                                                                    <th className="text-end pe-3">Total Arrecadado</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {(!sessaoDetalhes.formasPagamento || sessaoDetalhes.formasPagamento.length === 0) ? (
                                                                    <tr><td colSpan="3" className="text-center py-4 text-muted">Nenhum pagamento registrado.</td></tr>
                                                                ) : (
                                                                    sessaoDetalhes.formasPagamento.map((f, i) => (
                                                                        <tr key={i}>
                                                                            <td className="ps-3 fw-bold text-dark">{f.metodo || f.forma}</td>
                                                                            <td className="text-center">{f.count || f.quantidade || 1}</td>
                                                                            <td className="text-end fw-bold text-success pe-3">{formatCurrency(f.total)}</td>
                                                                        </tr>
                                                                    ))
                                                                )}
                                                            </tbody>
                                                        </Table>
                                                    </div>
                                                </Card.Body>
                                            </Card>
                                        </Tab>

                                        {/* ABA MOVIMENTAÇÕES (SANGRIA / SUPRIMENTO) */}
                                        <Tab eventKey="movimentacoes" title={`Movimentações (${sessaoDetalhes.movimentacoes?.length || 0})`}>
                                            <Card className="border-0 shadow-sm rounded-4 bg-white">
                                                <Card.Body className="p-0">
                                                    <div className="table-responsive" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                                                        <Table hover className="align-middle mb-0 small">
                                                            <thead className="bg-light text-muted sticky-top">
                                                                <tr>
                                                                    <th className="ps-3">Horário</th>
                                                                    <th>Tipo</th>
                                                                    <th>Motivo / Descrição</th>
                                                                    <th className="text-end pe-3">Valor</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {(!sessaoDetalhes.movimentacoes || sessaoDetalhes.movimentacoes.length === 0) ? (
                                                                    <tr><td colSpan="4" className="text-center py-4 text-muted">Nenhuma movimentação de sangria ou suprimento registrada.</td></tr>
                                                                ) : (
                                                                    sessaoDetalhes.movimentacoes.map((m, i) => (
                                                                        <tr key={i}>
                                                                            <td className="ps-3 text-muted">{formatDateHora(m.data_hora)}</td>
                                                                            <td>
                                                                                <Badge bg={m.tipo === 'ENTRADA' ? 'info' : 'danger'}>
                                                                                    {m.tipo === 'ENTRADA' ? 'SUPRIMENTO' : 'SANGRIA'}
                                                                                </Badge>
                                                                            </td>
                                                                            <td>{m.motivo || '-'}</td>
                                                                            <td className={`text-end fw-bold pe-3 ${m.tipo === 'ENTRADA' ? 'text-info' : 'text-danger'}`}>
                                                                                {m.tipo === 'ENTRADA' ? '+' : '-'}{formatCurrency(m.valor)}
                                                                            </td>
                                                                        </tr>
                                                                    ))
                                                                )}
                                                            </tbody>
                                                        </Table>
                                                    </div>
                                                </Card.Body>
                                            </Card>
                                        </Tab>
                                    </Tabs>
                                </>
                            ) : null}
                        </Modal.Body>
                        <Modal.Footer className="bg-light border-top d-flex justify-content-between">
                            <Button 
                                variant="outline-dark" 
                                size="sm" 
                                className="rounded-pill shadow-sm d-flex align-items-center gap-1"
                                onClick={() => handlePrintFechamentoModal(sessaoDetalhes)}
                                disabled={!sessaoDetalhes}
                            >
                                <FaPrint /> Imprimir Fechamento (Cupom)
                            </Button>
                            <Button variant="secondary" size="sm" className="rounded-pill px-4" onClick={() => setModalSessaoOpen(false)}>
                                Fechar
                            </Button>
                        </Modal.Footer>
                    </Modal>
                </>
            )}
        </div>
    );
};
export default FlashCaixaReport;
