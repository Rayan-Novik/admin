import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Col, Form, Modal, Nav, Row, Spinner, Table } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { CtaButton, LightButton, RedButton } from '../../components/ui/buttons/CtaButton';

// NFS-e Padrão Nacional: notas de serviço emitidas pela Sefin Nacional (Receita Federal)

const SITUACAO = {
  AUTORIZADA: { texto: 'Autorizada', cor: 'success' },
  REJEITADA: { texto: 'Recusada', cor: 'danger' },
  CANCELADA: { texto: 'Cancelada', cor: 'secondary' },
  PROCESSANDO: { texto: 'Enviando', cor: 'info' },
  SEM_RESPOSTA: { texto: 'Sem resposta da Receita', cor: 'warning' },
  DESCARTADA: { texto: 'Descartada', cor: 'light' },
};

const REGIMES = [
  { v: 3, t: 'Simples Nacional (ME ou EPP)' },
  { v: 2, t: 'MEI' },
  { v: 1, t: 'Não sou do Simples (Lucro Presumido ou Real)' },
];
const APURACAO_SN = [
  { v: 1, t: 'Tudo pelo Simples, inclusive o ISS (o mais comum)' },
  { v: 2, t: 'Impostos federais pelo Simples, ISS pela prefeitura' },
  { v: 3, t: 'Tudo fora do Simples' },
];
const REGIME_ESPECIAL = [
  { v: 0, t: 'Nenhum (o mais comum)' },
  { v: 1, t: 'Ato cooperado (cooperativa)' },
  { v: 2, t: 'Estimativa' },
  { v: 3, t: 'Microempresa municipal' },
  { v: 4, t: 'Notário ou registrador' },
  { v: 5, t: 'Profissional autônomo' },
  { v: 6, t: 'Sociedade de profissionais' },
  { v: 9, t: 'Outros' },
];
const MOTIVO_CANCELAR = [
  { v: '1', t: 'Erro na emissão (valor, cliente ou serviço errado)' },
  { v: '2', t: 'O serviço não foi prestado' },
  { v: '9', t: 'Outro motivo' },
];

const so = (s) => String(s ?? '').replace(/\D/g, '');
const dinheiro = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const data = (d) => (d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '-');
const documento = (d) => {
  const x = so(d);
  if (x.length === 11) return x.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  if (x.length === 14) return x.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  return d || '';
};
const mensagemErro = (e, padrao) => e?.response?.data?.message || padrao;

const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Campo só para o código + botão "Lista" que abre a lista oficial com busca.
// Embaixo do campo aparece o que o código significa (ou o aviso de código desconhecido).
function CampoCodigo({ valor, lista, onChange, placeholder, tamanho, titulo, size }) {
  const [aberta, setAberta] = useState(false);
  const [busca, setBusca] = useState('');
  const achado = valor ? lista.find((i) => i.c === valor) : null;
  const resultado = useMemo(() => {
    const termos = semAcento(busca).split(/\s+/).filter(Boolean);
    const filtrada = termos.length
      ? lista.filter((i) => { const alvo = semAcento(`${i.c} ${i.item || ''} ${i.d}`); return termos.every((t) => alvo.includes(t) || so(alvo).includes(so(t)) && so(t)); })
      : lista;
    return filtrada.slice(0, 300);
  }, [busca, lista]);
  const escolher = (c) => { onChange(c); setAberta(false); setBusca(''); };
  return (
    <>
      <div className="d-flex gap-1">
        <Form.Control
          size={size}
          inputMode="numeric"
          maxLength={tamanho}
          value={valor || ''}
          placeholder={placeholder || `${tamanho} números`}
          onChange={(e) => onChange(so(e.target.value).slice(0, tamanho))}
          style={{ maxWidth: size === 'sm' ? 120 : 160 }}
        />
        <LightButton size={size} type="button" onClick={() => setAberta(true)} title="Escolher na lista oficial">
          <i className="bi bi-list-ul me-1" />Lista
        </LightButton>
      </div>
      {valor && (
        <div className={`small mt-1 ${achado ? 'text-muted' : 'text-danger'}`}>
          {achado ? achado.d : (valor.length === tamanho ? 'Código não está na lista oficial.' : `O código tem ${tamanho} números.`)}
        </div>
      )}
      <Modal show={aberta} onHide={() => setAberta(false)} size="lg" scrollable>
        <Modal.Header closeButton><Modal.Title>{titulo}</Modal.Title></Modal.Header>
        <Modal.Body>
          <Form.Control
            autoFocus
            className="mb-2"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Procure pelo nome ou pelo número. Ex.: manutenção, cabeleireiro, 1401"
          />
          <div className="small text-muted mb-2">
            {resultado.length >= 300 ? 'Mostrando os 300 primeiros. Digite mais para filtrar.' : `${resultado.length} código(s)`}
          </div>
          <div className="list-group">
            {resultado.map((i) => (
              <button
                key={i.c}
                type="button"
                className={`list-group-item list-group-item-action d-flex gap-3 ${i.c === valor ? 'active' : ''}`}
                onClick={() => escolher(i.c)}
              >
                <span className="fw-semibold text-nowrap" style={{ minWidth: 90 }}>{i.c}</span>
                <span className="small">{i.item ? <span className="text-muted me-1">item {i.item}</span> : null}{i.d}</span>
              </button>
            ))}
          </div>
        </Modal.Body>
      </Modal>
    </>
  );
}

export default function NotasServicoPage() {
  const [aba, setAba] = useState('notas');
  const [config, setConfig] = useState(null);
  const [tabelas, setTabelas] = useState({ servicos: [], nbs: [], indOp: [] });
  const [notas, setNotas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [filtro, setFiltro] = useState('');

  const carregarNotas = useCallback(async () => {
    try {
      const { data: r } = await api.get('/fiscal/nfse', { params: filtro ? { status: filtro } : {} });
      setNotas(r.notas || []);
    } catch (e) {
      toast.error(mensagemErro(e, 'Não foi possível carregar as notas de serviço.'));
    }
  }, [filtro]);

  useEffect(() => {
    (async () => {
      setCarregando(true);
      try {
        const [c, t] = await Promise.all([api.get('/fiscal/nfse/config'), api.get('/fiscal/nfse/tabelas')]);
        setConfig(c.data);
        setTabelas(t.data);
      } catch (e) {
        toast.error(mensagemErro(e, 'Não foi possível carregar a NFS-e.'));
      } finally {
        setCarregando(false);
      }
    })();
  }, []);

  useEffect(() => { carregarNotas(); }, [carregarNotas]);

  const pendencias = useMemo(() => {
    if (!config) return [];
    const p = [];
    if (!config.ativo) p.push('Ligue "Emitir NFS-e nesta loja" na aba Configurar.');
    if (!config.loja) p.push('Cadastre os Dados da Empresa em Configuração Fiscal.');
    else {
      if (!config.loja.certificado_validade) p.push('Envie o certificado digital A1 da loja em Configuração Fiscal.');
      else if (new Date(config.loja.certificado_validade) < new Date()) p.push('O certificado digital venceu. Envie um novo em Configuração Fiscal.');
      if (so(config.loja.codigo_municipio).length !== 7) p.push('Informe o código IBGE do município nos Dados da Empresa.');
    }
    if (config.op_simp_nac === 3 && (config.p_tot_trib_sn === null || config.p_tot_trib_sn === undefined)) p.push('Informe a alíquota do Simples Nacional na aba Configurar.');
    if (!config.c_trib_nac_padrao) p.push('Escolha o código do serviço padrão na aba Configurar (ou em cada serviço).');
    if (!config.c_ind_op_padrao) p.push('Escolha o tipo da operação do IBS/CBS na aba Configurar.');
    if (!config.c_nbs_padrao) p.push('Escolha o código NBS padrão na aba Configurar (ou em cada serviço).');
    return p;
  }, [config]);

  if (carregando) return <div className="p-5 text-center"><Spinner animation="border" /></div>;

  return (
    <div className="container-fluid py-3">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h4 className="mb-1"><i className="bi bi-receipt me-2" />Notas de Serviço (NFS-e)</h4>
          <div className="text-muted small">
            Emitidas no padrão nacional, direto na Receita Federal (Sefin Nacional). Manaus e as demais cidades usam este padrão desde 2026.
          </div>
        </div>
        {config && (
          <Badge bg={config.ambiente === 1 ? 'success' : 'warning'} text={config.ambiente === 1 ? undefined : 'dark'} className="p-2">
            <i className={`bi ${config.ambiente === 1 ? 'bi-shield-check' : 'bi-cone-striped'} me-1`} />
            {config.ambiente === 1 ? 'Produção: notas com valor fiscal' : 'Teste: notas sem valor fiscal'}
          </Badge>
        )}
      </div>

      {pendencias.length > 0 && (
        <Alert variant="warning">
          <div className="fw-semibold mb-1"><i className="bi bi-exclamation-triangle me-1" />Antes de emitir, falta:</div>
          <ul className="mb-0 ps-3">{pendencias.map((p) => <li key={p}>{p}</li>)}</ul>
        </Alert>
      )}

      <Nav variant="tabs" activeKey={aba} onSelect={(k) => setAba(k)} className="mb-3">
        <Nav.Item><Nav.Link eventKey="notas"><i className="bi bi-list-ul me-1" />Notas emitidas</Nav.Link></Nav.Item>
        <Nav.Item><Nav.Link eventKey="emitir"><i className="bi bi-file-earmark-plus me-1" />Emitir nota</Nav.Link></Nav.Item>
        <Nav.Item><Nav.Link eventKey="config"><i className="bi bi-gear me-1" />Configurar</Nav.Link></Nav.Item>
      </Nav>

      {aba === 'notas' && <ListaNotas notas={notas} filtro={filtro} setFiltro={setFiltro} recarregar={carregarNotas} />}
      {aba === 'emitir' && <EmitirNota tabelas={tabelas} config={config} bloqueada={pendencias.length > 0} irConfigurar={() => setAba('config')} aoEmitir={() => { carregarNotas(); setAba('notas'); }} />}
      {aba === 'config' && <Configurar config={config} setConfig={setConfig} tabelas={tabelas} />}
    </div>
  );
}

function ListaNotas({ notas, filtro, setFiltro, recarregar }) {
  const [ocupado, setOcupado] = useState(null);
  const [cancelar, setCancelar] = useState(null);
  const [motivo, setMotivo] = useState({ cMotivo: '1', xMotivo: '' });

  const acao = async (nota, caminho, sucesso) => {
    setOcupado(nota.id);
    try {
      const { data: n } = await api.post(`/fiscal/nfse/${nota.id}/${caminho}`);
      toast.info(sucesso(n));
      recarregar();
    } catch (e) {
      toast.error(mensagemErro(e, 'Não foi possível concluir.'));
    } finally {
      setOcupado(null);
    }
  };

  const baixar = async (nota, tipo) => {
    try {
      const r = await api.get(`/fiscal/nfse/${nota.id}/xml`, { params: tipo ? { tipo } : {}, responseType: 'blob' });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${nota.chave_acesso || nota.id_dps}${tipo === 'evento' ? '-cancelamento' : ''}.xml`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error('Não foi possível baixar o XML.');
    }
  };

  const confirmarCancelamento = async () => {
    if (motivo.xMotivo.trim().length < 15) return toast.warn('Escreva o motivo com pelo menos 15 letras.');
    setOcupado(cancelar.id);
    try {
      await api.post(`/fiscal/nfse/${cancelar.id}/cancelar`, motivo);
      toast.success('NFS-e cancelada na Receita.');
      setCancelar(null);
      recarregar();
    } catch (e) {
      toast.error(mensagemErro(e, 'Não foi possível cancelar.'));
    } finally {
      setOcupado(null);
    }
  };

  return (
    <>
      <div className="d-flex gap-2 align-items-center mb-2">
        <Form.Select style={{ maxWidth: 260 }} value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          <option value="">Todas as situações</option>
          {Object.entries(SITUACAO).map(([k, s]) => <option key={k} value={k}>{s.texto}</option>)}
        </Form.Select>
        <LightButton onClick={recarregar}><i className="bi bi-arrow-clockwise me-1" />Atualizar</LightButton>
      </div>

      {notas.length === 0 ? (
        <div className="text-center text-muted py-5">
          <i className="bi bi-receipt fs-1 d-block mb-2" />
          Nenhuma nota de serviço ainda. Emita na aba "Emitir nota" ou pelo botão "Gerar NFS-e" do pedido.
        </div>
      ) : (
        <div className="table-responsive">
          <Table hover size="sm" className="align-middle">
            <thead>
              <tr>
                <th>Data</th>
                <th>Número</th>
                <th>Cliente</th>
                <th>Serviço</th>
                <th className="text-end">Valor</th>
                <th>Situação</th>
                <th className="text-end">Ações</th>
              </tr>
            </thead>
            <tbody>
              {notas.map((n) => {
                const s = SITUACAO[n.status] || { texto: n.status, cor: 'secondary' };
                return (
                  <tr key={n.id}>
                    <td className="small">{data(n.data_emissao)}</td>
                    <td>
                      {n.numero_nfse ? <strong>NFS-e {n.numero_nfse}</strong> : <span className="text-muted">DPS {n.numero}</span>}
                      {n.ambiente === 2 && <Badge bg="warning" text="dark" className="ms-1">Teste</Badge>}
                      {n.id_pedido && <div className="small text-muted">Pedido {n.id_pedido}</div>}
                    </td>
                    <td className="small">
                      {n.tomador_nome || (n.tomador_doc ? '' : 'Cliente não identificado')}
                      {n.tomador_doc && <div className="text-muted">{documento(n.tomador_doc)}</div>}
                    </td>
                    <td className="small" style={{ maxWidth: 200 }}>
                      <div className="text-truncate" title={n.descricao}>{n.descricao}</div>
                      <div className="text-muted">Código {n.c_trib_nac}</div>
                    </td>
                    <td className="text-end">{dinheiro(n.valor_servicos)}</td>
                    <td>
                      <Badge bg={s.cor} text={s.cor === 'light' || s.cor === 'warning' ? 'dark' : undefined}>{s.texto}</Badge>
                      {['REJEITADA', 'SEM_RESPOSTA'].includes(n.status) && n.motivo && (
                        <div className="small text-danger mt-1" style={{ maxWidth: 300 }}>{n.motivo}</div>
                      )}
                    </td>
                    <td className="text-end">
                      <div className="d-flex flex-wrap justify-content-end gap-1">
                      {ocupado === n.id ? <Spinner size="sm" animation="border" /> : (
                        <>
                          {['AUTORIZADA', 'CANCELADA'].includes(n.status) && (
                            <LightButton size="sm" title="Baixar o XML da nota" onClick={() => baixar(n)}><i className="bi bi-filetype-xml" /></LightButton>
                          )}
                          {n.status === 'CANCELADA' && (
                            <LightButton size="sm" title="Baixar o XML do cancelamento" onClick={() => baixar(n, 'evento')}><i className="bi bi-file-earmark-x" /></LightButton>
                          )}
                          {['SEM_RESPOSTA', 'PROCESSANDO', 'AUTORIZADA'].includes(n.status) && (
                            <LightButton size="sm" title="Consultar na Receita" onClick={() => acao(n, 'consultar', (x) => `Situação: ${(SITUACAO[x.status] || {}).texto || x.status}`)}><i className="bi bi-arrow-repeat" /></LightButton>
                          )}
                          {n.status === 'SEM_RESPOSTA' && (
                            <LightButton size="sm" title="Descartar (a Receita não recebeu)" onClick={() => acao(n, 'descartar', (x) => (x.status === 'DESCARTADA' ? 'Nota descartada. Você pode emitir de novo.' : 'A Receita tinha a nota: ela foi autorizada.'))}><i className="bi bi-trash" /></LightButton>
                          )}
                          {n.status === 'AUTORIZADA' && (
                            <RedButton size="sm" title="Cancelar a nota" onClick={() => { setMotivo({ cMotivo: '1', xMotivo: '' }); setCancelar(n); }}><i className="bi bi-x-circle" /></RedButton>
                          )}
                        </>
                      )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </div>
      )}

      <Modal show={!!cancelar} onHide={() => setCancelar(null)} centered>
        <Modal.Header closeButton><Modal.Title>Cancelar NFS-e {cancelar?.numero_nfse}</Modal.Title></Modal.Header>
        <Modal.Body>
          <p className="small text-muted">
            O cancelamento vai para a Receita e não pode ser desfeito. Se o valor ou o cliente estavam errados, depois emita uma nota nova.
          </p>
          <Form.Group className="mb-2">
            <Form.Label>Motivo</Form.Label>
            <Form.Select value={motivo.cMotivo} onChange={(e) => setMotivo({ ...motivo, cMotivo: e.target.value })}>
              {MOTIVO_CANCELAR.map((m) => <option key={m.v} value={m.v}>{m.t}</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Group>
            <Form.Label>Explique em poucas palavras</Form.Label>
            <Form.Control as="textarea" rows={2} maxLength={255} value={motivo.xMotivo} onChange={(e) => setMotivo({ ...motivo, xMotivo: e.target.value })} placeholder="Ex.: valor do serviço digitado errado" />
            <Form.Text>{motivo.xMotivo.trim().length}/15 letras no mínimo</Form.Text>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <LightButton onClick={() => setCancelar(null)}>Voltar</LightButton>
          <RedButton onClick={confirmarCancelamento} disabled={!!ocupado}>Cancelar a nota</RedButton>
        </Modal.Footer>
      </Modal>
    </>
  );
}

function EmitirNota({ tabelas, config, aoEmitir, bloqueada, irConfigurar }) {
  const [modo, setModo] = useState('avulsa');
  const [idPedido, setIdPedido] = useState('');
  const [f, setF] = useState({
    documento: '', nome: '', email: '', c_trib_nac: config?.c_trib_nac_padrao || '', c_nbs: config?.c_nbs_padrao || '',
    descricao: config?.descricao_padrao || '', valor: '', desconto: '', iss_retido: false, aliquota_iss: config?.aliquota_iss ?? '',
  });
  const [previa, setPrevia] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const muda = (k) => (e) => { setPrevia(null); setF({ ...f, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }); };

  const corpo = () => (modo === 'pedido'
    ? { id_pedido: Number(idPedido) }
    : {
      tomador: so(f.documento) ? { documento: f.documento, nome: f.nome, email: f.email } : null,
      c_trib_nac: f.c_trib_nac, c_nbs: f.c_nbs, descricao: f.descricao,
      valor: Number(String(f.valor).replace(',', '.')), desconto: Number(String(f.desconto || 0).replace(',', '.')),
      iss_retido: f.iss_retido, aliquota_iss: f.iss_retido ? Number(String(f.aliquota_iss).replace(',', '.')) : undefined,
    });

  const conferir = async () => {
    setOcupado(true);
    try {
      const { data: r } = await api.post('/fiscal/nfse/previa', corpo());
      setPrevia(r);
    } catch (e) {
      setPrevia(null);
      toast.error(mensagemErro(e, 'A nota tem algum problema.'));
    } finally {
      setOcupado(false);
    }
  };

  const emitir = async () => {
    setOcupado(true);
    try {
      const { data: r } = await api.post('/fiscal/nfse/emitir', corpo());
      const n = r.nota;
      if (r.ja_existia) toast.info('Este pedido já tem uma NFS-e.');
      else if (n.status === 'AUTORIZADA') toast.success(`NFS-e ${n.numero_nfse || ''} autorizada pela Receita.`);
      else if (n.status === 'SEM_RESPOSTA') toast.warn(n.motivo);
      else toast.error(`A Receita recusou: ${n.motivo}`);
      aoEmitir();
    } catch (e) {
      toast.error(mensagemErro(e, 'Não foi possível emitir.'));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Row className="g-3">
      {bloqueada && (
        <Col xs={12}>
          <Alert variant="danger" className="mb-0">
            <i className="bi bi-lock me-1" />A emissão está bloqueada até a configuração ficar completa (veja o que falta no aviso acima).{' '}
            <button type="button" className="btn btn-link p-0 align-baseline" onClick={irConfigurar}>Ir para Configurar</button>
          </Alert>
        </Col>
      )}
      <Col lg={7}>
        <div className="d-flex gap-3 mb-3">
          <Form.Check type="radio" id="modo-avulsa" label="Digitar a nota" checked={modo === 'avulsa'} onChange={() => { setModo('avulsa'); setPrevia(null); }} />
          <Form.Check type="radio" id="modo-pedido" label="A partir de um pedido" checked={modo === 'pedido'} onChange={() => { setModo('pedido'); setPrevia(null); }} />
        </div>

        {modo === 'pedido' ? (
          <Form.Group>
            <Form.Label>Número do pedido</Form.Label>
            <Form.Control inputMode="numeric" value={idPedido} onChange={(e) => { setIdPedido(so(e.target.value)); setPrevia(null); }} placeholder="Ex.: 1234" />
            <Form.Text>Entram na nota só os itens cadastrados como "Serviço". O cliente sai com o CPF do cadastro, se tiver.</Form.Text>
          </Form.Group>
        ) : (
          <>
            <div className="fw-semibold mb-2">Cliente (opcional para pessoa física)</div>
            <Row className="g-2 mb-3">
              <Col md={4}><Form.Control placeholder="CPF ou CNPJ" value={f.documento} onChange={muda('documento')} /></Col>
              <Col md={4}><Form.Control placeholder="Nome ou razão social" value={f.nome} onChange={muda('nome')} /></Col>
              <Col md={4}><Form.Control placeholder="E-mail" type="email" value={f.email} onChange={muda('email')} /></Col>
            </Row>
            <div className="fw-semibold mb-2">Serviço</div>
            <Form.Group className="mb-2">
              <Form.Label className="small">Código do serviço (lista nacional)</Form.Label>
              <CampoCodigo valor={f.c_trib_nac} lista={tabelas.servicos} tamanho={6} titulo="Código do serviço (lista nacional)" onChange={muda('c_trib_nac')} />
            </Form.Group>
            <Form.Group className="mb-2">
              <Form.Label className="small">Código NBS</Form.Label>
              <CampoCodigo valor={f.c_nbs} lista={tabelas.nbs} tamanho={9} titulo="Código NBS" onChange={muda('c_nbs')} />
            </Form.Group>
            <Form.Group className="mb-2">
              <Form.Label className="small">Descrição que sai na nota</Form.Label>
              <Form.Control as="textarea" rows={3} maxLength={2000} value={f.descricao} onChange={muda('descricao')} />
            </Form.Group>
            <Row className="g-2 mb-2">
              <Col md={6}><Form.Label className="small">Valor do serviço (R$)</Form.Label><Form.Control inputMode="decimal" value={f.valor} onChange={muda('valor')} /></Col>
              <Col md={6}><Form.Label className="small">Desconto (R$)</Form.Label><Form.Control inputMode="decimal" value={f.desconto} onChange={muda('desconto')} /></Col>
            </Row>
            {config?.op_simp_nac !== 2 && (
              <Row className="g-2 align-items-end mb-2">
                <Col md={7}><Form.Check id="iss-retido" label="O cliente (empresa) vai reter o ISS" checked={f.iss_retido} onChange={muda('iss_retido')} /></Col>
                {f.iss_retido && <Col md={5}><Form.Label className="small">Alíquota do ISS (%)</Form.Label><Form.Control inputMode="decimal" value={f.aliquota_iss} onChange={muda('aliquota_iss')} /></Col>}
              </Row>
            )}
          </>
        )}

        <div className="d-flex gap-2 mt-3">
          <LightButton onClick={conferir} disabled={ocupado || bloqueada}><i className="bi bi-check2-square me-1" />Conferir</LightButton>
          <CtaButton onClick={emitir} disabled={ocupado || !previa || bloqueada}>{ocupado ? <Spinner size="sm" animation="border" /> : <><i className="bi bi-send me-1" />Emitir nota</>}</CtaButton>
        </div>
        {!previa && <div className="small text-muted mt-1">Clique em Conferir: a nota é checada com as regras da Receita antes de gastar um número.</div>}
      </Col>

      <Col lg={5}>
        {previa && (
          <div className="border rounded p-3">
            <div className="fw-semibold mb-2 text-success"><i className="bi bi-check-circle me-1" />Tudo certo para emitir</div>
            <dl className="row small mb-0">
              <dt className="col-5">Cliente</dt><dd className="col-7">{previa.resumo.tomador ? `${previa.resumo.tomador.nome || ''} ${documento(previa.resumo.tomador.documento)}` : 'Não identificado'}</dd>
              <dt className="col-5">Serviço</dt><dd className="col-7">{previa.resumo.servico.cTribNac} {previa.resumo.servico.cNBS ? `/ NBS ${previa.resumo.servico.cNBS}` : ''}</dd>
              <dt className="col-5">Descrição</dt><dd className="col-7">{previa.resumo.servico.xDescServ}</dd>
              <dt className="col-5">Valor</dt><dd className="col-7">{dinheiro(previa.resumo.valor)}{previa.resumo.desconto ? ` (desconto ${dinheiro(previa.resumo.desconto)})` : ''}</dd>
              {previa.resumo.aliquota_iss !== null && <><dt className="col-5">ISS retido</dt><dd className="col-7">{previa.resumo.aliquota_iss}%</dd></>}
              <dt className="col-5">IBS/CBS</dt><dd className="col-7">CST {previa.resumo.ibscbs.cst}, classificação {previa.resumo.ibscbs.cClassTrib}</dd>
              <dt className="col-5">Ambiente</dt><dd className="col-7">{previa.ambiente === 1 ? 'Produção (vale como nota)' : 'Teste (sem valor fiscal)'}</dd>
            </dl>
            {previa.leiaute_conferido === null && <div className="small text-muted mt-2">A conferência do leiaute não rodou neste servidor; a Receita confere no envio.</div>}
          </div>
        )}
      </Col>
    </Row>
  );
}

function Configurar({ config, setConfig, tabelas }) {
  const [f, setF] = useState(config);
  const [salvando, setSalvando] = useState(false);
  const [servicos, setServicos] = useState([]);
  const [salvandoServ, setSalvandoServ] = useState(null);

  useEffect(() => { setF(config); }, [config]);
  useEffect(() => {
    api.get('/fiscal/nfse/servicos').then((r) => setServicos(r.data)).catch(() => setServicos([]));
  }, []);

  const muda = (k) => (e) => setF({ ...f, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e });
  const indOp = useMemo(() => tabelas.indOp.map((i) => ({ c: i.c, d: `${i.tipo} (${i.local})` })), [tabelas.indOp]);

  const salvar = async () => {
    setSalvando(true);
    try {
      const { data: r } = await api.put('/fiscal/nfse/config', {
        ativo: f.ativo, serie: f.serie, op_simp_nac: Number(f.op_simp_nac), reg_ap_trib_sn: f.reg_ap_trib_sn ? Number(f.reg_ap_trib_sn) : null,
        reg_esp_trib: Number(f.reg_esp_trib), p_tot_trib_sn: f.p_tot_trib_sn === '' ? null : f.p_tot_trib_sn,
        aliquota_iss: f.aliquota_iss === '' ? null : f.aliquota_iss, c_trib_nac_padrao: f.c_trib_nac_padrao, c_nbs_padrao: f.c_nbs_padrao,
        c_ind_op_padrao: f.c_ind_op_padrao, cst_ibs_cbs_padrao: f.cst_ibs_cbs_padrao, cclass_trib_padrao: f.cclass_trib_padrao,
        descricao_padrao: f.descricao_padrao,
      });
      setConfig({ ...config, ...r });
      toast.success('Configuração da NFS-e salva.');
    } catch (e) {
      toast.error(mensagemErro(e, 'Não foi possível salvar.'));
    } finally {
      setSalvando(false);
    }
  };

  const salvarServico = async (s) => {
    setSalvandoServ(s.id_produto);
    try {
      await api.put(`/fiscal/nfse/servicos/${s.id_produto}`, {
        c_trib_nac: s.c_trib_nac, nbs: s.nbs, c_ind_op: s.c_ind_op, cst_ibs_cbs: s.cst_ibs_cbs, cClassTrib: s.cClassTrib, aliq_iss: s.aliq_iss,
      });
      toast.success(`${s.nome}: códigos salvos.`);
    } catch (e) {
      toast.error(mensagemErro(e, 'Não foi possível salvar o serviço.'));
    } finally {
      setSalvandoServ(null);
    }
  };
  const mudaServ = (id, k, v) => setServicos((lst) => lst.map((s) => (s.id_produto === id ? { ...s, [k]: v } : s)));

  if (!f) return null;
  return (
    <>
      <Row className="g-3">
        <Col lg={6}>
          <div className="border rounded p-3 h-100">
            <div className="fw-semibold mb-2"><i className="bi bi-building me-1" />Sua empresa</div>
            {config.loja && (
              <div className="small text-muted mb-2">
                CNPJ {documento(config.loja.cnpj)} - {config.loja.municipio} ({config.loja.codigo_municipio || 'sem código IBGE'})
                {config.loja.inscricao_municipal ? ` - Inscrição municipal ${config.loja.inscricao_municipal}` : ''}
              </div>
            )}
            <Form.Check type="switch" id="nfse-ativo" className="mb-2" label="Emitir NFS-e nesta loja" checked={!!f.ativo} onChange={muda('ativo')} />
            <Form.Group className="mb-2">
              <Form.Label className="small">Regime de impostos</Form.Label>
              <Form.Select value={f.op_simp_nac} onChange={muda('op_simp_nac')}>
                {REGIMES.map((r) => <option key={r.v} value={r.v}>{r.t}</option>)}
              </Form.Select>
            </Form.Group>
            {Number(f.op_simp_nac) === 3 && (
              <>
                <Form.Group className="mb-2">
                  <Form.Label className="small">Como o Simples recolhe os impostos</Form.Label>
                  <Form.Select value={f.reg_ap_trib_sn || 1} onChange={muda('reg_ap_trib_sn')}>
                    {APURACAO_SN.map((r) => <option key={r.v} value={r.v}>{r.t}</option>)}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-2">
                  <Form.Label className="small">Alíquota do Simples Nacional (%)</Form.Label>
                  <Form.Control inputMode="decimal" value={f.p_tot_trib_sn ?? ''} onChange={muda('p_tot_trib_sn')} placeholder="Ex.: 6.00" />
                  <Form.Text>A alíquota efetiva do mês, que o seu contador informa. Sai na nota como total aproximado de tributos.</Form.Text>
                </Form.Group>
              </>
            )}
            {Number(f.op_simp_nac) !== 2 && (
              <Form.Group className="mb-2">
                <Form.Label className="small">Regime especial do ISS</Form.Label>
                <Form.Select value={f.reg_esp_trib} onChange={muda('reg_esp_trib')}>
                  {REGIME_ESPECIAL.map((r) => <option key={r.v} value={r.v}>{r.t}</option>)}
                </Form.Select>
              </Form.Group>
            )}
            <Row className="g-2">
              <Col><Form.Label className="small">Série da DPS</Form.Label><Form.Control inputMode="numeric" value={f.serie} onChange={muda('serie')} /></Col>
              <Col><Form.Label className="small">Alíquota do ISS (%)</Form.Label><Form.Control inputMode="decimal" value={f.aliquota_iss ?? ''} onChange={muda('aliquota_iss')} placeholder="Ex.: 5.00" /></Col>
            </Row>
            <div className="small text-muted mt-1">
              Próximo número: teste {Number(f.ultimo_numero_homologacao || 0) + 1}, produção {Number(f.ultimo_numero_producao || 0) + 1}.
            </div>
          </div>
        </Col>
        <Col lg={6}>
          <div className="border rounded p-3 h-100">
            <div className="fw-semibold mb-2"><i className="bi bi-tags me-1" />Padrões da nota</div>
            <div className="small text-muted mb-2">Valem quando o serviço não tem códigos próprios (veja a lista abaixo).</div>
            <Form.Group className="mb-2">
              <Form.Label className="small">Código do serviço (lista nacional)</Form.Label>
              <CampoCodigo valor={f.c_trib_nac_padrao || ''} lista={tabelas.servicos} tamanho={6} titulo="Código do serviço (lista nacional)" onChange={muda('c_trib_nac_padrao')} />
            </Form.Group>
            <Form.Group className="mb-2">
              <Form.Label className="small">Código NBS</Form.Label>
              <CampoCodigo valor={f.c_nbs_padrao || ''} lista={tabelas.nbs} tamanho={9} titulo="Código NBS" onChange={muda('c_nbs_padrao')} />
            </Form.Group>
            <Form.Group className="mb-2">
              <Form.Label className="small">Tipo da operação (IBS/CBS)</Form.Label>
              <CampoCodigo valor={f.c_ind_op_padrao || ''} lista={indOp} tamanho={6} titulo="Tipo da operação (IBS/CBS)" onChange={muda('c_ind_op_padrao')} />
              <Form.Text>Ex.: salão ou oficina que atende no próprio local: "prestado fisicamente ... Estabelecimento do Prestador".</Form.Text>
            </Form.Group>
            <Row className="g-2 mb-2">
              <Col><Form.Label className="small">CST do IBS/CBS</Form.Label><Form.Control inputMode="numeric" maxLength={3} value={f.cst_ibs_cbs_padrao || ''} onChange={muda('cst_ibs_cbs_padrao')} /></Col>
              <Col><Form.Label className="small">Classificação (cClassTrib)</Form.Label><Form.Control inputMode="numeric" maxLength={6} value={f.cclass_trib_padrao || ''} onChange={muda('cclass_trib_padrao')} /></Col>
            </Row>
            <Form.Text className="d-block mb-2">O padrão 000 / 000001 é a tributação integral. Confirme com o seu contador.</Form.Text>
            <Form.Group>
              <Form.Label className="small">Texto fixo da descrição (opcional)</Form.Label>
              <Form.Control as="textarea" rows={2} maxLength={2000} value={f.descricao_padrao || ''} onChange={muda('descricao_padrao')} placeholder="Ex.: Serviços de manutenção" />
            </Form.Group>
          </div>
        </Col>
      </Row>
      <div className="mt-3"><CtaButton onClick={salvar} disabled={salvando}>{salvando ? <Spinner size="sm" animation="border" /> : 'Salvar configuração'}</CtaButton></div>

      <div className="fw-semibold mt-4 mb-2"><i className="bi bi-tools me-1" />Seus serviços</div>
      {servicos.length === 0 ? (
        <div className="small text-muted">
          Nenhum produto cadastrado como "Serviço". Em Produtos, mude o tipo do item para Serviço para ele entrar na NFS-e do pedido.
        </div>
      ) : (
        <div className="table-responsive">
          <Table size="sm" className="align-middle">
            <thead>
              <tr><th>Serviço</th><th style={{ minWidth: 220 }}>Código do serviço</th><th style={{ minWidth: 200 }}>NBS</th><th style={{ minWidth: 160 }}>Tipo da operação</th><th>ISS %</th><th /></tr>
            </thead>
            <tbody>
              {servicos.map((s) => (
                <tr key={s.id_produto}>
                  <td className="small">{s.nome}<div className="text-muted">{dinheiro(s.preco)}</div></td>
                  <td><CampoCodigo size="sm" valor={s.c_trib_nac || ''} lista={tabelas.servicos} tamanho={6} titulo="Código do serviço (lista nacional)" onChange={(v) => mudaServ(s.id_produto, 'c_trib_nac', v)} placeholder="Usa o padrão" /></td>
                  <td><CampoCodigo size="sm" valor={s.nbs || ''} lista={tabelas.nbs} tamanho={9} titulo="Código NBS" onChange={(v) => mudaServ(s.id_produto, 'nbs', v)} placeholder="Usa o padrão" /></td>
                  <td>
                    <CampoCodigo size="sm" valor={s.c_ind_op || ''} lista={indOp} tamanho={6} titulo="Tipo da operação (IBS/CBS)" placeholder="Usa o padrão" onChange={(v) => mudaServ(s.id_produto, 'c_ind_op', v)} />
                  </td>
                  <td style={{ width: 90 }}><Form.Control size="sm" inputMode="decimal" value={s.aliq_iss ?? ''} onChange={(e) => mudaServ(s.id_produto, 'aliq_iss', e.target.value)} /></td>
                  <td>
                    <LightButton size="sm" onClick={() => salvarServico(s)} disabled={salvandoServ === s.id_produto}>
                      {salvandoServ === s.id_produto ? <Spinner size="sm" animation="border" /> : 'Salvar'}
                    </LightButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
    </>
  );
}
