import React, { useState } from 'react';
import { Collapse, OverlayTrigger, Tooltip, Button } from 'react-bootstrap';

/**
 * Dicionário de traduções e explicações em linguagem simples para o lojista
 */
export const FISCAL_DICTIONARY = {
    cfop: {
        '5102': 'Venda de mercadoria dentro do estado',
        '6102': 'Venda de mercadoria para fora do estado',
        '5405': 'Venda com Substituição Tributária (imposto já recolhido)',
        '6405': 'Venda interestadual com Substituição Tributária',
        '5929': 'Cupom fiscal emitido anteriormente pelo PDV',
        '5202': 'Devolução de compra para comercialização',
        '6202': 'Devolução interestadual de compra',
        '5949': 'Outra saída de mercadoria não especificada',
        '5101': 'Venda de produção própria do estabelecimento',
        '6101': 'Venda interestadual de produção própria'
    },
    csosn: {
        '102': 'Simples Nacional - Sem permissão de crédito (Venda padrão da maioria das lojas)',
        '101': 'Simples Nacional - Com permissão de crédito para o cliente',
        '500': 'Simples Nacional - ICMS cobrado antes por Substituição Tributária',
        '400': 'Simples Nacional - Não tributada pelo ICMS',
        '900': 'Simples Nacional - Outros casos específicos'
    },
    cst_icms: {
        '00': 'Tributada integralmente',
        '20': 'Com redução no valor do cálculo',
        '40': 'Isenta de ICMS',
        '41': 'Não tributada',
        '60': 'ICMS já recolhido por Substituição Tributária (ST)'
    },
    cst_ibs: {
        '000': 'Imposto cheio (Regra padrão da Reforma Tributária)',
        '010': 'Alíquotas uniformes nacionais',
        '200': 'Alíquota reduzida (Ex: Alimentos básicos, medicamentos, educação)',
        '410': 'Isento ou não tributado (Não paga IBS/CBS)',
        '510': 'Diferimento (O pagamento do imposto fica adiado)',
        '550': 'Suspensão de imposto',
        '620': 'Tributação monofásica (Combustíveis e derivados)',
        '800': 'Transferência de crédito',
        '810': 'Ajustes de Zona Franca de Manaus (ZFM)'
    },
    cClassTrib: {
        '000001': 'Regra Geral - Situações tributadas integralmente pelo IBS e CBS',
        '200003': 'Alimentação Humana - Vendas de produtos da cesta e alimentos (Anexo I)',
        '200004': 'Saúde - Dispositivos médicos e remédios',
        '200047': 'Bares e Restaurantes - Regime diferenciado de alimentação',
        '410001': 'Bonificações e amostras grátis sem cobrança',
        '410029': 'Operações acobertadas apenas pelo ICMS estadual'
    }
};

/**
 * Traduz um código fiscal para uma frase amigável
 */
export function getFiscalDescription(type, code) {
    if (!code) return '';
    const clean = String(code).trim();
    const group = FISCAL_DICTIONARY[type];
    if (group && group[clean]) {
        return group[clean];
    }
    return '';
}

/**
 * Ícone (i) com tooltip informativo em linguagem simples
 */
export const FriendlyFieldHelp = ({ text }) => {
    if (!text) return null;
    return (
        <OverlayTrigger
            placement="top"
            overlay={<Tooltip id={`tip-${Math.random()}`}>{text}</Tooltip>}
        >
            <span className="text-muted ms-1 cursor-pointer" style={{ cursor: 'help' }}>
                <i className="bi bi-info-circle text-primary opacity-75" style={{ fontSize: '13px' }}></i>
            </span>
        </OverlayTrigger>
    );
};

/**
 * Card do topo de cada tela explicando em 2 linhas o objetivo e o status
 */
export const ScreenHelpCard = ({
    title,
    description,
    statusText = 'Tudo certo: suas notas fiscais podem ser emitidas.',
    statusType = 'success', // 'success' | 'warning' | 'info'
    actionLabel,
    onAction,
    icon = 'bi-shield-check'
}) => {
    const cor = statusType === 'success' ? 'az-status-ativa' : statusType === 'warning' ? 'az-status-vencida' : '';
    // Topo da página no padrão do painel: título, explicação e situação
    return (
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
            <div style={{ maxWidth: 760 }}>
                <h4 className="fw-bold mb-1">{title}</h4>
                <p className="text-muted mb-1">{description}</p>
                {statusText && <span className={`az-status ${cor}`} style={{ fontSize: 13 }}>{statusText}</span>}
            </div>
            {actionLabel && onAction && (
                <Button variant="light" onClick={onAction} className="text-nowrap">{actionLabel}</Button>
            )}
        </div>
    );
};

/**
 * Bloco recolhível para configurações avançadas (para contador)
 */
export const CollapsibleAdvanced = ({
    title = 'Configurações avançadas (para o seu contador)',
    children,
    defaultOpen = false,
    icon = 'bi-sliders'
}) => {
    const [open, setOpen] = useState(defaultOpen);

    return (
        <div className="az-saude-card p-0 mb-4 overflow-hidden">
            <button
                type="button"
                className="w-100 d-flex align-items-center justify-content-between p-3 border-0 text-start" style={{ background: 'var(--az-surface-2)', color: 'var(--az-text)', cursor: 'pointer' }}
                onClick={() => setOpen(!open)}
            >
                <div className="d-flex align-items-center gap-2">
                    <i className={`bi ${icon} text-secondary`}></i>
                    <span className="fw-semibold small">{title}</span>
                    <span className="az-tag ms-1">Opcional</span>
                </div>
                <div className="d-flex align-items-center text-muted small">
                    <span className="me-2">{open ? 'Ocultar' : 'Mostrar campos contábeis'}</span>
                    <i className={`bi bi-chevron-${open ? 'up' : 'down'}`}></i>
                </div>
            </button>
            <Collapse in={open}>
                <div className="p-3 p-md-4 border-top">
                    <div className="az-saude-aviso small mb-3">
                        <i className="bi bi-info-circle me-2 text-primary"></i>
                        Estes campos já possuem valores padrão inteligentes calculados pelo sistema. Altere somente se orientado pela sua contabilidade.
                    </div>
                    {children}
                </div>
            </Collapse>
        </div>
    );
};

/**
 * Exibe um código com texto amigável em destaque e o código técnico pequeno ao lado
 */
export const HumanCodeDisplay = ({ code, type, showCode = true, fallbackText }) => {
    const desc = getFiscalDescription(type, code);
    return (
        <span className="d-inline-flex align-items-center flex-wrap gap-1">
            <span className="fw-semibold">{desc || fallbackText || code}</span>
            {showCode && code && (
                <span className="az-tag">
                    {type ? type.toUpperCase() : ''} {code}
                </span>
            )}
        </span>
    );
};

export default {
    FISCAL_DICTIONARY,
    getFiscalDescription,
    FriendlyFieldHelp,
    ScreenHelpCard,
    CollapsibleAdvanced,
    HumanCodeDisplay
};
