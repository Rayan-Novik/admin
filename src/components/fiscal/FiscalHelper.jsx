import React, { useState } from 'react';
import { Card, Badge, Collapse, OverlayTrigger, Tooltip, Button } from 'react-bootstrap';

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
    const isSuccess = statusType === 'success';
    const isWarning = statusType === 'warning';

    return (
        <Card className="border-0 shadow-sm rounded-4 mb-4 overflow-hidden" style={{
            background: isSuccess
                ? 'linear-gradient(135deg, #F0FDF4 0%, #FFFFFF 100%)'
                : isWarning
                ? 'linear-gradient(135deg, #FFFBEB 0%, #FFFFFF 100%)'
                : 'linear-gradient(135deg, #F0F9FF 0%, #FFFFFF 100%)',
            borderLeft: `5px solid ${isSuccess ? '#10B981' : isWarning ? '#F59E0B' : '#0EA5E9'}`
        }}>
            <Card.Body className="p-3 p-md-4">
                <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                    <div className="d-flex align-items-start gap-3">
                        <div className={`rounded-circle p-2 d-flex align-items-center justify-content-center text-${isSuccess ? 'success' : isWarning ? 'warning' : 'primary'}`}
                             style={{ backgroundColor: isSuccess ? 'rgba(16, 185, 129, 0.15)' : isWarning ? 'rgba(245, 158, 11, 0.15)' : 'rgba(14, 165, 233, 0.15)', minWidth: '42px', height: '42px' }}>
                            <i className={`bi ${icon} fs-5`}></i>
                        </div>
                        <div>
                            <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                                <h5 className="fw-bold mb-0 text-dark" style={{ fontSize: '17px' }}>{title}</h5>
                                <Badge bg={isSuccess ? 'success' : isWarning ? 'warning' : 'info'} className="fw-normal px-2 py-1" style={{ fontSize: '11px' }}>
                                    <i className={`bi ${isSuccess ? 'bi-check-circle-fill' : 'bi-exclamation-triangle-fill'} me-1`}></i>
                                    {statusText}
                                </Badge>
                            </div>
                            <p className="text-secondary mb-0 small" style={{ lineHeight: '1.4' }}>
                                {description}
                            </p>
                        </div>
                    </div>
                    {actionLabel && onAction && (
                        <Button
                            variant={isSuccess ? 'outline-success' : 'warning'}
                            size="sm"
                            className="rounded-3 px-3 py-2 fw-semibold text-nowrap align-self-md-center align-self-start"
                            onClick={onAction}
                        >
                            {actionLabel}
                        </Button>
                    )}
                </div>
            </Card.Body>
        </Card>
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
        <div className="border rounded-4 bg-white mb-4 overflow-hidden shadow-sm">
            <button
                type="button"
                className="w-100 d-flex align-items-center justify-content-between p-3 border-0 bg-light text-start"
                onClick={() => setOpen(!open)}
                style={{ cursor: 'pointer' }}
            >
                <div className="d-flex align-items-center gap-2">
                    <i className={`bi ${icon} text-secondary`}></i>
                    <span className="fw-semibold text-dark small">{title}</span>
                    <Badge bg="light" text="dark" className="border ms-1" style={{ fontSize: '10px' }}>Opcional</Badge>
                </div>
                <div className="d-flex align-items-center text-muted small">
                    <span className="me-2">{open ? 'Ocultar' : 'Mostrar campos contábeis'}</span>
                    <i className={`bi bi-chevron-${open ? 'up' : 'down'}`}></i>
                </div>
            </button>
            <Collapse in={open}>
                <div className="p-3 p-md-4 border-top">
                    <div className="alert alert-light border small text-muted mb-3 py-2 px-3 rounded-3">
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
            <span className="fw-semibold text-dark">{desc || fallbackText || code}</span>
            {showCode && code && (
                <span className="badge bg-light text-secondary border px-1 py-0" style={{ fontSize: '10px', letterSpacing: '0.3px' }}>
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
