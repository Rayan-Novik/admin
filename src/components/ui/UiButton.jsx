import React from 'react';
import { Button, Spinner } from 'react-bootstrap';

// variant: 'primary' (cheio, cor principal) ou 'secondary' (fundo claro estilo Mercado Pago)
const UiButton = ({ children, variant = 'primary', loading = false, icon, className = '', ...props }) => {
    const isPrimary = variant === 'primary';
    const bsVariant = isPrimary ? 'primary' : 'outline-primary';

    return (
        <Button
            variant={bsVariant}
            className={`d-flex align-items-center justify-content-center gap-2 px-3 ${className}`}
            style={{ minHeight: 40 }}
            disabled={loading || props.disabled}
            {...props}
        >
            {loading ? (
                <Spinner size="sm" animation="border" />
            ) : (
                icon && <i className={icon}></i>
            )}
            {children}
        </Button>
    );
};

export default UiButton;
