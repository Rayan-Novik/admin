import React, { useEffect, useState } from 'react';
import { Alert, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { lerModulosAtivos } from '../../services/modulosLoja';

// Situação da nota de serviço (NFS-e) da loja, para telas fiscais como Tipos de Venda.
// Mostra se o plano inclui, se está ligada e o que falta antes de emitir.
export default function AvisoNotaServico() {
  const noPlano = lerModulosAtivos().includes('NFSE');
  const [config, setConfig] = useState(null);
  const [carregando, setCarregando] = useState(noPlano);

  useEffect(() => {
    if (!noPlano) return;
    api.get('/fiscal/nfse/config')
      .then((r) => setConfig(r.data))
      .catch(() => setConfig(null))
      .finally(() => setCarregando(false));
  }, [noPlano]);

  const explicacao = (
    <div className="small mt-1">
      Os Tipos de Venda valem só para produtos (NFC-e e NF-e). Itens cadastrados como <strong>Serviço</strong> não
      saem nessas notas: eles precisam de nota de serviço (NFS-e), que tem configuração própria.
    </div>
  );

  // Fora do plano: a nota de serviço não aparece para a loja
  if (!noPlano) return null;

  if (carregando) return <div className="mb-4 small text-muted"><Spinner size="sm" animation="border" className="me-2" />Conferindo a nota de serviço...</div>;

  const falta = [];
  if (!config) falta.push('Não foi possível ler a configuração da NFS-e.');
  else {
    if (!config.ativo) falta.push('A emissão está desligada.');
    if (!config.loja) falta.push('Faltam os Dados da Empresa em Configuração Fiscal.');
    else if (!config.loja.certificado_validade) falta.push('Falta o certificado digital A1.');
    else if (new Date(config.loja.certificado_validade) < new Date()) falta.push('O certificado digital venceu.');
    if (config.op_simp_nac === 3 && (config.p_tot_trib_sn === null || config.p_tot_trib_sn === undefined)) falta.push('Falta a alíquota do Simples Nacional.');
    if (!config.c_trib_nac_padrao) falta.push('Falta o código do serviço padrão.');
    if (!config.c_nbs_padrao) falta.push('Falta o código NBS padrão.');
    if (!config.c_ind_op_padrao) falta.push('Falta o tipo da operação do IBS/CBS.');
  }

  if (falta.length === 0) {
    return (
      <Alert variant="success" className="mb-4">
        <div className="fw-semibold"><i className="bi bi-check-circle me-1" />Nota de serviço (NFS-e) pronta para emitir</div>
        {explicacao}
        <div className="small mt-1">
          {config.ambiente === 1 ? 'Ambiente de produção: as notas valem.' : 'Ambiente de teste: as notas não têm valor fiscal.'}{' '}
          <Link to="/admin/notas-servico">Abrir Notas de Serviço</Link>
        </div>
      </Alert>
    );
  }

  return (
    <Alert variant="danger" className="mb-4">
      <div className="fw-semibold"><i className="bi bi-exclamation-octagon me-1" />Nota de serviço (NFS-e) bloqueada: ainda não está pronta</div>
      {explicacao}
      <ul className="small mb-1 mt-1 ps-3">{falta.map((f) => <li key={f}>{f}</li>)}</ul>
      <div className="small">
        Enquanto isso, o sistema não emite nota de serviço. <Link to="/admin/notas-servico">Configurar agora</Link>
      </div>
    </Alert>
  );
}
