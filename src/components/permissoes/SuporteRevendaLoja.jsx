import React, { useCallback, useEffect, useState } from 'react';
import { Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';

/*
 * Em "Minha Assinatura" de uma loja de revenda: o dono autoriza (ou não) o revendedor
 * a entrar no painel para dar suporte, e vê cada acesso feito, com motivo e horário.
 */
const dataHora = (d) => (d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');

const deOnde = (o) => [o?.aparelho, o?.ip && `IP ${o.ip}`].filter(Boolean).join(' · ') || 'não informado';

// Uma linha do registro: quem, motivo, de onde pediu e de onde entrou, quando saiu e como, e o que mudou
export const RegistroAcesso = ({ a }) => {
    const [aberto, setAberto] = useState(false);
    return (
        <li className="az-suporte-loja__item">
            <div className="az-suporte-loja__topo">
                <span><strong>{a.quem}</strong><small className="d-block">{a.motivo || 'Sem motivo'}</small></span>
                <span className={`az-rev-tag ${a.aberto ? 'is-aviso' : 'is-neutro'}`}>{a.aberto ? 'Em andamento' : 'Encerrado'}</span>
            </div>
            <dl className="az-suporte-loja__dados">
                <div><dt>Pediu o acesso</dt><dd>{dataHora(a.pedido_em)}<small>{deOnde(a.pedido_de)}</small></dd></div>
                <div><dt>Entrou no painel</dt><dd>{a.entrou_em ? dataHora(a.entrou_em) : 'Não chegou a entrar'}{a.entrou_em && <small>{deOnde(a.entrou_de)}</small>}</dd></div>
                <div><dt>Saiu</dt><dd>{a.saiu_em ? dataHora(a.saiu_em) : `Pode ficar até ${dataHora(a.expira_em)}`}{a.como_saiu && <small>{a.como_saiu}</small>}</dd></div>
            </dl>
            {a.acoes.length > 0 ? (
                <>
                    <button type="button" className="btn btn-sm btn-link p-0" onClick={() => setAberto(v => !v)} aria-expanded={aberto}>
                        <i className={`bi ${aberto ? 'bi-chevron-up' : 'bi-chevron-down'} me-1`}></i>{a.acoes.length} {a.acoes.length === 1 ? 'mudança feita' : 'mudanças feitas'}
                    </button>
                    {aberto && (
                        <ol className="az-suporte-loja__acoes">
                            {a.acoes.map((x, i) => (
                                <li key={i}><span>{dataHora(x.quando).split(' ')[1]}</span> {x.o_que}{!x.deu_certo && <em> (não concluída)</em>}</li>
                            ))}
                        </ol>
                    )}
                </>
            ) : <small className="text-muted">Nenhuma mudança feita.</small>}
        </li>
    );
};

const SuporteRevendaLoja = () => {
    const [dados, setDados] = useState(null);
    const [salvando, setSalvando] = useState(false);

    const carregar = useCallback(() => {
        api.get('/minha-revenda').then(({ data }) => setDados(data)).catch(() => setDados({ revenda: null }));
    }, []);
    useEffect(() => { carregar(); }, [carregar]);

    if (!dados) return <div className="text-center py-3"><Spinner size="sm" /></div>;
    if (!dados.revenda) return null;

    const mudar = async (autorizado) => {
        setSalvando(true);
        try {
            await api.put('/minha-revenda/suporte', { autorizado });
            toast.success(autorizado ? 'O revendedor pode entrar para dar suporte.' : 'Acesso de suporte desligado. Acessos abertos foram encerrados.');
            carregar();
        } catch (e) {
            toast.error(e?.response?.data?.message || 'Não foi possível salvar.');
        } finally {
            setSalvando(false);
        }
    };

    const encerrar = async () => {
        try {
            const { data } = await api.post('/minha-revenda/suporte/encerrar');
            toast.success(data.encerrados ? 'Acessos encerrados.' : 'Não havia acesso aberto.');
            carregar();
        } catch (e) { toast.error(e?.response?.data?.message || 'Não foi possível encerrar.'); }
    };

    const abertos = dados.acessos.filter(a => a.aberto).length;

    return (
        <div className="az-suporte-loja">
            <button type="button" role="switch" aria-checked={dados.suporte_autorizado} disabled={salvando || dados.em_suporte_agora}
                className={`az-acesso ${dados.suporte_autorizado ? 'is-on' : ''}`} onClick={() => mudar(!dados.suporte_autorizado)}>
                <span className="az-acesso__icone"><i className="bi bi-headset"></i></span>
                <span className="az-acesso__texto">
                    <span className="az-acesso__nome">Permitir que {dados.revenda.nome} entre para dar suporte</span>
                    <span className="az-acesso__ajuda">Cada acesso dura até 2 horas, precisa de um motivo e aparece aqui embaixo. Desligue quando quiser.</span>
                </span>
                <span className="az-chave" aria-hidden="true"><span className="az-chave__bola"></span></span>
            </button>

            {dados.acessos.length > 0 && (
                <div className="mt-3">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                        <strong className="small text-uppercase">Registro dos acessos de suporte</strong>
                        {abertos > 0 && !dados.em_suporte_agora && <button type="button" className="btn btn-sm btn-light" onClick={encerrar}>Encerrar {abertos === 1 ? 'acesso aberto' : `${abertos} acessos abertos`}</button>}
                    </div>
                    <ul className="az-suporte-loja__lista">
                        {dados.acessos.map(a => <RegistroAcesso key={a.id} a={a} />)}
                    </ul>
                </div>
            )}
        </div>
    );
};

export default SuporteRevendaLoja;
