import React from 'react';
import { Form, InputGroup } from 'react-bootstrap';

export const SelectButton = ({
    value,
    onChange,
    icon,
    width = 'auto',
    className = '',
    disabled = false,
    children, // Aqui dentro vão entrar as <option>
    ...props
}) => {
    return (
        <InputGroup
            className={`overflow-hidden ${className}`}
            style={{
                width: width,
                minWidth: '140px', // Garante que o texto não esmague no mobile
                height: '44px',
                border: '1px solid var(--az-input-border)',
                borderRadius: 'var(--az-radius)',
                backgroundColor: 'var(--az-surface)',
                transition: 'border-color .15s ease, box-shadow .15s ease',
                flexWrap: 'nowrap',
                cursor: disabled ? 'not-allowed' : 'pointer'
            }}
            onFocus={(e) => {
                e.currentTarget.style.borderColor = 'var(--az-primary)';
                e.currentTarget.style.boxShadow = '0 0 0 1px var(--az-primary)';
            }}
            onBlur={(e) => {
                e.currentTarget.style.borderColor = 'var(--az-input-border)';
                e.currentTarget.style.boxShadow = 'none';
            }}
        >
            {/* Ícone opcional à esquerda */}
            {icon && (
                <InputGroup.Text
                    className="border-0 ps-3 pe-0 bg-transparent d-flex align-items-center"
                >
                    <i className={`bi ${icon}`} style={{ color: 'var(--az-text-2)', fontSize: 16 }}></i>
                </InputGroup.Text>
            )}
            
            <Form.Select
                value={value}
                onChange={onChange}
                disabled={disabled}
                className="border-0 shadow-none h-100 bg-transparent fw-medium"
                style={{
                    color: 'var(--az-text)',
                    fontSize: '14px',
                    cursor: disabled ? 'not-allowed' : 'pointer',
                    paddingLeft: icon ? '0.5rem' : '1rem'
                }}
                {...props}
            >
                {children}
            </Form.Select>
        </InputGroup>
    );
};