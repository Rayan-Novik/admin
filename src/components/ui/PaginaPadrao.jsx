import React from 'react';

// Moldura padrão de página: título, explicação e ação opcional, no padrão do painel
const PaginaPadrao = ({ titulo, descricao, acao, children }) => (
    <div className="container-fluid mt-3 pb-5">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
            <div>
                <h4 className="fw-bold mb-1">{titulo}</h4>
                {descricao && <p className="text-muted mb-0">{descricao}</p>}
            </div>
            {acao}
        </div>
        {children}
    </div>
);

export default PaginaPadrao;
