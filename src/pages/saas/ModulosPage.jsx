import React, { useState, useEffect } from 'react';
import { Form, Button, Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';

// Lista fixa dos módulos que o sistema suporta
const MODULOS_DISPONIVEIS = [
    { 
        id: 'FISCAL', 
        nome: 'Módulo Fiscal', 
        icone: 'bi-receipt-cutoff text-primary', 
        descricao: 'Emissão de NFe, NFCe, notas de entrada e configurações tributárias.' 
    },
    { 
        id: 'PDV', 
        nome: 'Frente de Caixa (PDV)', 
        icone: 'bi-pc-display text-success', 
        descricao: 'Sistema de caixa balcão, controle de comandas e gerenciamento de mesas.' 
    },
    { 
        id: 'IFOOD', 
        nome: 'Integração iFood', 
        icone: 'bi-shop text-danger', 
        descricao: 'Sincronização automática de pedidos e catálogo com o iFood.' 
    }
];

const ModulosPage = () => {
    const [modulosAtivos, setModulosAtivos] = useState([]);
    const [mensagensErro, setMensagensErro] = useState({});
    const [loading, setLoading] = useState(true);
    const [salvando, setSalvando] = useState(false);

    useEffect(() => {
        buscarModulos();
    }, []);

    const buscarModulos = async () => {
        try {
            setLoading(true);
            // 🟢 O Date.now() impede que o navegador faça cache dessa rota!
            const { data } = await api.get(`/admin/modulos?_t=${Date.now()}`);
            
            const ativos = data.filter(m => m.ativo).map(m => m.modulo);
            setModulosAtivos(ativos);
            
            const msgs = {};
            data.forEach(m => { msgs[m.modulo] = m.mensagem_erro || ''; });
            setMensagensErro(msgs);
            
            localStorage.setItem('activeModules', JSON.stringify(ativos));
        } catch (error) {
            console.error('Erro ao buscar módulos', error);
            toast.error('Não foi possível carregar o status dos módulos.');
        } finally {
            setLoading(false);
        }
    };

    const handleToggle = (moduloId) => {
        setModulosAtivos(prev => 
            prev.includes(moduloId) 
                ? prev.filter(id => id !== moduloId) 
                : [...prev, moduloId]
        );
    };

    const handleMessageChange = (moduloId, text) => {
        setMensagensErro(prev => ({ ...prev, [moduloId]: text }));
    };

    const salvarConfiguracoes = async () => {
        try {
            setSalvando(true);
            
            // Prepara o payload para enviar ao backend
            const payload = MODULOS_DISPONIVEIS.map(mod => ({
                modulo: mod.id,
                ativo: modulosAtivos.includes(mod.id),
                mensagem_erro: mensagensErro[mod.id] || null
            }));

            await api.put('/admin/modulos', { modulos: payload });
            
            // Atualiza o frontend instantaneamente
            localStorage.setItem('activeModules', JSON.stringify(modulosAtivos));
            
            toast.success('Módulos atualizados com sucesso! A página será recarregada.');
            
            // Recarrega para aplicar as mudanças na Sidebar e Catraca
            setTimeout(() => window.location.reload(), 1500);

        } catch (error) {
            console.error('Erro ao salvar', error);
            toast.error('Erro ao salvar as configurações.');
        } finally {
            setSalvando(false);
        }
    };

    if (loading) {
        return (
            <div className="d-flex justify-content-center align-items-center h-100 mt-5">
                <Spinner animation="border" variant="primary" />
            </div>
        );
    }

    return (
        <div className="container-fluid mt-3 pb-5">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
                <div>
                    <h4 className="fw-bold mb-1">Controle de módulos</h4>
                    <p className="text-muted mb-0">Ligue ou desligue partes do sistema. Um módulo desligado mostra a mensagem de manutenção para as lojas.</p>
                </div>
                <Button variant="primary" onClick={salvarConfiguracoes} disabled={salvando} className="px-4">
                    {salvando ? <Spinner size="sm" className="me-2" /> : null}
                    Salvar alterações
                </Button>
            </div>

            <div className="az-modulos">
                {MODULOS_DISPONIVEIS.map((modulo) => {
                    const isAtivo = modulosAtivos.includes(modulo.id);
                    return (
                        <div key={modulo.id} className="az-saude-card az-modulo">
                            <div className="az-modulo-topo">
                                <span className={`az-forn-kpi-icone ${isAtivo ? '' : 'az-icone-aviso'}`}><i className={`bi ${modulo.icone}`}></i></span>
                                <div className="flex-grow-1 min-w-0">
                                    <div className="az-modulo-nome">{modulo.nome}</div>
                                    <span className={`az-status ${isAtivo ? 'az-status-ativa' : 'az-status-vencida'}`} style={{ fontSize: 12 }}>{isAtivo ? 'Ligado' : 'Em manutenção'}</span>
                                </div>
                                <Form.Check type="switch" id={`switch-${modulo.id}`} checked={isAtivo} onChange={() => handleToggle(modulo.id)} aria-label={`Ligar ou desligar ${modulo.nome}`} />
                            </div>
                            <p className="az-modulo-desc mb-0">{modulo.descricao}</p>
                            {!isAtivo && (
                                <Form.Group>
                                    <Form.Label className="small mb-1">Mensagem que as lojas vão ver</Form.Label>
                                    <Form.Control size="sm" type="text" placeholder="Ex.: Voltamos às 14h" value={mensagensErro[modulo.id] || ''} onChange={(e) => handleMessageChange(modulo.id, e.target.value)} />
                                </Form.Group>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default ModulosPage;