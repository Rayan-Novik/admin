import React, { forwardRef } from 'react';
import { Button } from 'react-bootstrap';

export const CtaButton = forwardRef(({ 
  children, 
  color = 'var(--az-primary)',
  textColor, // cor do texto (padrão: contraste da cor principal, ou branco em cores próprias)
  disabled = false, 
  type = 'button', 
  fullWidth = false, 
  className = '',
  onClick,
  ...props 
}, ref) => {
  const isThemePrimary = color === 'var(--az-primary)' || String(color).toUpperCase() === '#0A84FF';
  const resolvedText = textColor || (isThemePrimary ? 'var(--az-on-primary)' : '#fff');

  const buttonStyle = {
    minHeight: 44,
    paddingLeft: 20,
    paddingRight: 20,
    borderRadius: 'var(--az-radius)',
    border: 0,
    backgroundColor: isThemePrimary ? 'var(--az-primary)' : color,
    color: resolvedText, // 2. Aplicamos a cor dinâmica aqui
    fontWeight: 600,
    fontSize: 14,
    transition: 'all .2s ease',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    textDecoration: 'none',
  };

  const classesFinais = `${fullWidth ? 'w-100' : ''} ${className}`.trim();

  return (
    <Button 
      ref={ref}
      type={type} 
      disabled={disabled} 
      className={classesFinais}
      style={buttonStyle}
      onClick={onClick}
      onMouseEnter={(e) => { 
        if (!disabled) {
          // 3. Mágica de UI: Se o botão for claro (texto não-branco), ele ESCURECE levemente no hover.
          // Se for botão de cor forte (texto branco), ele BRILHA no hover.
          e.currentTarget.style.filter = 'brightness(0.94)'; 
        }
      }}
      onMouseLeave={(e) => { 
        e.currentTarget.style.filter = 'none'; 
        e.currentTarget.style.transform = 'translateY(0)';
      }}
      {...props}
    >
      {children}
    </Button>
  );
});

// --- WRAPPERS DE CORES COM FORWARD REF ---

export const RedButton = forwardRef((props, ref) => {
  // Ação de remover: fundo vermelho claro e texto vermelho, para não chamar mais atenção que salvar
  return <CtaButton ref={ref} {...props} color="rgba(var(--az-danger-rgb), 0.1)" textColor="var(--az-danger)" />;
});

export const GreenButton = forwardRef((props, ref) => {
  // Ação principal (salvar/criar): segue a cor principal do tema, como no Mercado Pago
  return <CtaButton ref={ref} {...props} />;
});

export const YellowButton = forwardRef((props, ref) => {
  return <CtaButton ref={ref} {...props} color="#F59E0B" />;
});

export const LightButton = forwardRef((props, ref) => {
  return <CtaButton ref={ref} {...props} color="var(--az-primary-soft)" textColor="var(--az-primary)" />;
});