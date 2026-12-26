import React from 'react';
import { Form, Row, Col } from 'react-bootstrap';
import ImageUploader from '../../common/ImageUploader';

const ProductMedia = ({ formData, setFormData, subImages, setSubImages, podeEditar = true }) => {

    const handleSubImageUpload = (index, newUrl) => {
        if (!podeEditar) return; // Trava de segurança
        const newSub = [...subImages]; 
        newSub[index] = newUrl; 
        setSubImages(newSub);
    };

    const addField = () => {
        if (!podeEditar) return; // Trava de segurança
        if (subImages.length < 11) setSubImages([...subImages, '']);
    };

    const removeField = (index) => {
        if (!podeEditar) return; // Trava de segurança
        if (subImages.length > 1) setSubImages(subImages.filter((_, i) => i !== index));
    };

    return (
        <div className="az-media">
            
            {/* 🟢 CABEÇALHO DA SESSÃO PADRONIZADO */}
            <h6 className="text-uppercase fw-bold mb-3 ls-1" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                <i className="bi bi-images me-2"></i>Mídia e Galeria
            </h6>
            
            <Row className="g-4">
            <Col md={5} lg={4}>
            {/* 🟢 IMAGEM PRINCIPAL */}
            <Form.Group className="mb-4">
                <Form.Label className="az-field-label mb-1">Imagem Principal</Form.Label>
                <div 
                    className="az-main-img p-3 d-flex flex-column align-items-center rounded-3 flat-border" 
                    style={{ backgroundColor: 'var(--bg-sidebar, var(--az-surface-2))' }}
                >
                    <ImageUploader 
                        label="Principal" 
                        imageUrl={formData.imagem_url} 
                        onImageUpload={(url) => podeEditar && setFormData(prev => ({ ...prev, imagem_url: url }))} 
                        podeEditar={podeEditar} 
                    />
                </div>
            </Form.Group>
            </Col>

            {/* 🟢 GALERIA ADICIONAL */}
            <Col md={7} lg={8}>
            <Form.Group className="mb-3">
                <Form.Label className="az-field-label mb-1">Galeria Adicional</Form.Label>
                <Row className="g-3">
                    {subImages.map((url, index) => (
                        <Col key={index} xs={6} sm={4} lg={3}>
                            <div 
                                className="p-2 rounded-3 text-center h-100 d-flex flex-column justify-content-between flat-border" 
                                style={{ backgroundColor: 'var(--bg-sidebar, var(--az-surface-2))' }}
                            >
                                <ImageUploader 
                                    imageUrl={url} 
                                    onImageUpload={(u) => podeEditar && handleSubImageUpload(index, u)} 
                                    isSubImage 
                                    podeEditar={podeEditar} 
                                />
                                
                                {/* Botão Remover Limpo */}
                                {podeEditar && subImages.length > 1 && (
                                    <button 
                                        type="button"
                                        className="btn btn-link text-danger p-0 mt-2 text-decoration-none fw-bold hover-opacity" 
                                        onClick={() => removeField(index)}
                                        style={{ fontSize: '12px' }}
                                    >
                                        <i className="bi bi-trash3-fill me-1"></i>Remover
                                    </button>
                                )}
                            </div>
                        </Col>
                    ))}
                    
                    {/* Botão Adicionar Tracejado Flat */}
                    {podeEditar && subImages.length < 11 && (
                        <Col xs={6} sm={4} lg={3}>
                            <button 
                                type="button"
                                onClick={addField} 
                                className="w-100 h-100 d-flex flex-column justify-content-center align-items-center rounded-3 add-gallery-btn" 
                            >
                                <i className="bi bi-plus-circle fs-3 mb-1"></i>
                                <small className="fw-bold">Adicionar</small>
                            </button>
                        </Col>
                    )}
                </Row>
            </Form.Group>
            </Col>
            </Row>

            {/* ====== ESTILOS FLAT ====== */}
            <style>{`
                /* Borda universal suave */
                .flat-border { border: 1px solid var(--az-border); }
                .az-media .az-main-img .uploader-box { height: 240px !important; max-height: 240px !important; }
                .az-media .az-main-img .uploader-box img { max-height: 100%; object-fit: contain; }
                .az-media .az-main-img > label, .az-media .az-main-img label.text-uppercase { display: none !important; }
                .az-media .az-main-img > * { width: 100%; }

                /* Botão de adicionar imagem (Tracejado limpo) */
                .add-gallery-btn {
                    min-height: 120px;
                    background-color: transparent;
                    border: 1px dashed var(--az-input-border);
                    color: var(--text-secondary, var(--az-text-2));
                    transition: all 0.2s ease;
                }
                .add-gallery-btn:hover {
                    border-color: rgba(var(--az-primary-rgb), 0.5);
                    color: var(--az-primary);
                    background-color: rgba(var(--az-primary-rgb), 0.05);
                }

                /* Efeito suave no botão de remover */
                .hover-opacity {
                    opacity: 0.8;
                    transition: opacity 0.2s;
                }
                .hover-opacity:hover {
                    opacity: 1;
                }
            `}</style>
        </div>
    );
};

export default ProductMedia;