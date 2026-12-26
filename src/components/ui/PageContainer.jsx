import React from 'react';

// Contêiner de página estilo Mercado Pago: cabeçalho branco + conteúdo no fundo cinza
const PageContainer = ({ header, children }) => {
    return (
        <div className="az-page w-100 min-vh-100 d-flex flex-column m-0 p-0">
            {header && (
                <div className="az-page-header px-4 py-3 m-0">
                    {header}
                </div>
            )}

            <div className="az-page-body flex-grow-1 px-4 py-4 w-100">
                {children}
            </div>
        </div>
    );
};

export default PageContainer;
