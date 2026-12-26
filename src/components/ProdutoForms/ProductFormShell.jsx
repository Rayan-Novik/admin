import React from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Spinner } from 'react-bootstrap';

// =============================================================================
// Estrutura visual padrão (estilo Mercado Pago) para Cadastrar e Editar Produto.
// Só cuida da aparência: toda a lógica continua nos formulários.
// =============================================================================
const ProductFormShell = ({
    title,
    idLabel,
    subtitle,
    creationMode,
    onModeChange,
    modeDisabled = false,
    cancelTo = '/products',
    cancelLabel = 'Cancelar',
    topAlert,
    error,
    steps,
    currentStep,
    onStepClick,
    onPrev,
    onNext,
    onSubmit,
    submitLabel,
    submitting = false,
    canSubmit = true,
    headerSubmit = false,
    children,
}) => {
    const isLast = currentStep === steps.length - 1;

    const SubmitBtn = ({ className = '' }) => (
        <Button variant="primary" onClick={onSubmit} disabled={submitting} className={`d-inline-flex align-items-center gap-2 px-4 ${className}`} style={{ minHeight: 40 }}>
            {submitting ? <Spinner size="sm" animation="border" /> : <i className="bi bi-check2"></i>}
            {submitLabel}
        </Button>
    );

    return (
        <div className="az-pf">
            {/* Cabeçalho da página */}
            <div className="az-pf-header">
                <div className="az-pf-container d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
                    <div>
                        <Link to="/products" className="az-pf-back">
                            <i className="bi bi-chevron-left"></i> Produtos
                        </Link>
                        <div className="d-flex align-items-center gap-2 mt-1">
                            <h1 className="az-pf-title">{title}</h1>
                            {idLabel && <span className="az-pf-chip">{idLabel}</span>}
                        </div>
                        {subtitle && <p className="az-pf-sub">{subtitle}</p>}
                        <div className="mt-3">
                        {onModeChange && (
                            <div className="az-segment" role="group" aria-label="Tipo de cadastro">
                                <button type="button" className={creationMode === 'manual' ? 'on' : ''} disabled={modeDisabled} onClick={() => onModeChange('manual')}>
                                    <i className="bi bi-box"></i> Produto simples
                                </button>
                                <button type="button" className={creationMode === 'crafting' ? 'on' : ''} disabled={modeDisabled} onClick={() => onModeChange('crafting')}>
                                    <i className="bi bi-journal-text"></i> Com ficha técnica
                                </button>
                            </div>
                        )}
                        </div>
                    </div>

                    <div className="d-flex align-items-center gap-2 flex-shrink-0 align-self-md-start mt-md-4">
                        <Button as={Link} to={cancelTo} variant="outline-secondary" style={{ minHeight: 40 }} className="d-inline-flex align-items-center px-3">
                            {cancelLabel}
                        </Button>
                        {headerSubmit && canSubmit && <SubmitBtn />}
                    </div>
                </div>
            </div>

            <div className="az-pf-container py-4">
                {topAlert}
                {error && <Alert variant="danger" className="mb-4">{error}</Alert>}

                {/* Etapas */}
                <nav className="az-steps mb-4" aria-label="Etapas do cadastro">
                    {steps.map((step, index) => {
                        const state = index === currentStep ? 'current' : index < currentStep ? 'done' : '';
                        return (
                            <button
                                key={step.id}
                                type="button"
                                className={`az-step ${state}`}
                                onClick={() => onStepClick && onStepClick(index)}
                                aria-current={index === currentStep ? 'step' : undefined}
                            >
                                <span className="az-step-num">
                                    {index < currentStep ? <i className="bi bi-check-lg"></i> : index + 1}
                                </span>
                                <span className="az-step-label">{step.label}</span>
                            </button>
                        );
                    })}
                </nav>

                {/* Conteúdo da etapa */}
                <div className="az-pf-card">
                    {children}
                </div>

                {/* Rodapé de navegação */}
                <div className="az-pf-footer">
                    <Button variant="outline-secondary" onClick={onPrev} disabled={currentStep === 0} className="d-inline-flex align-items-center gap-2 px-3" style={{ minHeight: 40 }}>
                        <i className="bi bi-arrow-left"></i> Voltar
                    </Button>
                    <span className="az-pf-progress d-none d-sm-inline">Etapa {currentStep + 1} de {steps.length}</span>
                    {!isLast ? (
                        <Button variant="primary" onClick={onNext} className="d-inline-flex align-items-center gap-2 px-4" style={{ minHeight: 40 }}>
                            Continuar <i className="bi bi-arrow-right"></i>
                        </Button>
                    ) : (
                        canSubmit ? <SubmitBtn /> : <span />
                    )}
                </div>
            </div>
        </div>
    );
};

export default ProductFormShell;
