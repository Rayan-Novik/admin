import React, { forwardRef } from 'react';
import { Button } from 'react-bootstrap';

export const SquareButton = forwardRef(({ 
  children, 
  color = 'var(--az-primary)', // Cor padrão: cor principal do tema
  textColor,
  solid = false, // true: fundo cheio na cor principal (ação de adicionar)
  disabled = false, 
  type = 'button', 
  size = 36, // Tamanho padrão (36x36 pixels)
  radius = 'var(--az-radius)', // Arredondamento padrão das bordas
  className = '',
  onClick,
  ...props 
}, ref) => {
  const isThemePrimary = color === 'var(--az-primary)' || String(color).toUpperCase() === '#0A84FF';
  // Padrão Mercado Pago: botão de ícone suave (fundo claro e ícone na cor principal)
  const resolvedText = textColor || (isThemePrimary ? (solid ? 'var(--az-on-primary)' : 'var(--az-primary)') : '#fff');

  const buttonStyle = {
    minWidth: size, // quadrado com só ícone; cresce se tiver texto
    height: size,
    borderRadius: radius,
    border: 0,
    backgroundColor: isThemePrimary ? (solid ? 'var(--az-primary)' : 'var(--az-primary-soft)') : color,
    color: resolvedText,
    transition: 'all .2s ease',
    // Flexbox para centralizar o ícone no meio exato do quadrado
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0 10px', // ícone sozinho continua quadrado; texto não fica esmagado
    gap: 6,
    whiteSpace: 'nowrap',
    textDecoration: 'none',
    flexShrink: 0 // Evita que o botão amasse se estiver num flexbox apertado
  };

  return (
    <Button 
      ref={ref}
      type={type} 
      disabled={disabled} 
      className={className}
      style={buttonStyle}
      onClick={onClick}
      onMouseEnter={(e) => { 
        if (!disabled) {
          e.currentTarget.style.filter = 'brightness(0.94)'; 
        }
      }}
      onMouseLeave={(e) => { 
        e.currentTarget.style.filter = 'none'; 
      }}
      {...props}
    >
      {children}
    </Button>
  );
});

// --- WRAPPERS DE CORES COM FORWARD REF ---

// Ideal para botão de deletar/lixeira
export const RedSquareButton = forwardRef((props, ref) => {
  // Ação destrutiva discreta (padrão Mercado Pago): fundo vermelho claro, ícone vermelho
  return <SquareButton ref={ref} {...props} color="rgba(242, 61, 79, 0.1)" textColor="var(--az-danger)" />;
});

// Ideal para botão de confirmar/adicionar
export const GreenSquareButton = forwardRef((props, ref) => {
  // Adicionar/confirmar: cor principal do tema (padrão Mercado Pago)
  return <SquareButton ref={ref} solid {...props} />;
});

// Ideal para botão de editar/aviso
export const YellowSquareButton = forwardRef((props, ref) => {
  return <SquareButton ref={ref} {...props} color="#F59E0B" />;
});

export const LightSquareButton = forwardRef((props, ref) => {
  return <SquareButton ref={ref} {...props} color="var(--az-primary-soft)" textColor="var(--az-primary)" />;
});