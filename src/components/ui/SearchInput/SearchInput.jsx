import React, { useState } from 'react';
import { InputGroup, Form, Button } from 'react-bootstrap';

// Campo / barra de pesquisa no estilo Mercado Pago (borda fina, foco na cor principal)
export const CustomInput = ({
    value,
    onChange,
    placeholder = '',
    width = '100%',
    icon,
    type = 'text',
    className = '',
    required = false,
    ...props
}) => {
    const [showPassword, setShowPassword] = useState(false);
    const currentType = type === 'password' ? (showPassword ? 'text' : 'password') : type;

    return (
        <InputGroup className={`az-search overflow-hidden ${className}`} style={{ width, maxWidth: '100%' }}>
                {icon && (
                    <InputGroup.Text className="ps-3 pe-2 d-flex align-items-center">
                        <i className={`bi ${icon} az-search-icon`} style={{ color: 'var(--az-text-2)', fontSize: 16 }}></i>
                    </InputGroup.Text>
                )}

                <Form.Control
                    type={currentType}
                    placeholder={placeholder}
                    style={{ paddingLeft: icon ? 0 : '0.875rem' }}
                    value={value}
                    onChange={onChange}
                    required={required}
                    {...props}
                />

                {type === 'password' && (
                    <Button
                        variant="link"
                        className="border-0 text-decoration-none pe-3 d-flex align-items-center bg-transparent shadow-none"
                        onClick={() => setShowPassword(!showPassword)}
                        type="button"
                    >
                        <i
                            className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`}
                            style={{ color: 'var(--az-text-2)', fontSize: 16 }}
                        ></i>
                    </Button>
                )}
        </InputGroup>
    );
};
