import React, { useEffect, useMemo, useState } from 'react';
import { Spinner } from 'react-bootstrap';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { AcessoLinha } from './PainelAcessos';
import { GESTOR_ACESSO, GESTOR_GRUPOS, GESTOR_IDS, GESTOR_MODULOS, GESTOR_MODELOS, comDependencias } from './appGestorModulos';

// Aba "App Gestor (celular)" em Permissões: o que cada cargo vê e faz no app do celular.
// O dono sempre vê tudo. Salva no próprio cargo (as mesmas permissões do painel).

const iguais = (a, b) => a.length === b.length && a.every(x => b.includes(x));

function CargoApp({ cargo, podeEditar, onSalvo }) {
    const original = useMemo(() => cargo.permissoes || [], [cargo.permissoes]);
    const [perms, setPerms] = useState(original);
    const [salvando, setSalvando] = useState(false);
    useEffect(() => { setPerms(original); }, [original]);

    const tem = (id) => perms.includes(id);
    const entra = tem(GESTOR_ACESSO);
    const mudou = !iguais(perms, original);
    const ligados = GESTOR_MODULOS.filter(m => tem(m.id));

    const alternar = (id) => {
        if (!podeEditar) return;
        setPerms(prev => (prev.includes(id) ? prev.filter(p => p !== id) : comDependencias(prev, [...prev, id])));
    };
    const alternarEntrada = () => {
        if (!podeEditar) return;
        // Tirar a entrada tira também os módulos do app (o resto do cargo fica como está)
        setPerms(prev => (prev.includes(GESTOR_ACESSO) ? prev.filter(p => !GESTOR_IDS.includes(p)) : [...prev, GESTOR_ACESSO]));
    };
    const aplicarModelo = (m) => {
        if (!podeEditar) return;
        setPerms(prev => [...new Set([...prev.filter(p => !GESTOR_IDS.includes(p)), ...m.ids])]);
    };

    const salvar = async () => {
        setSalvando(true);
        try {
            await api.put(`/cargos/${cargo.id_cargo}`, { nome: cargo.nome, descricao: cargo.descricao, ativo: cargo.ativo, permissoes: perms });
            toast.success(`App Gestor do cargo "${cargo.nome}" salvo. Vale quando a pessoa abrir o app de novo.`);
            onSalvo();
        } catch (e) {
            toast.error(e.response?.data?.message || 'Não foi possível salvar.');
        } finally {
            setSalvando(false);
        }
    };

    return (
        <article className={`az-cargo az-appg ${entra ? 'is-on' : ''}`}>
            <header className="az-appg__topo">
                <span className="az-cargo__icone"><i className="bi bi-person-badge"></i></span>
                <div className="min-w-0 flex-grow-1">
                    <h2 className="az-cargo__nome">{cargo.nome}</h2>
                    <p className="az-cargo__desc">{cargo._count?.funcionarios || 0} pessoa(s) neste cargo</p>
                </div>
                <span className={`az-appg__selo ${entra ? 'is-on' : ''}`}>
                    <i className={`bi ${entra ? 'bi-phone' : 'bi-phone-vibrate'}`}></i>
                    {entra ? `Usa o app · ${ligados.length} módulo(s)` : 'Não usa o app'}
                </span>
            </header>

            <AcessoLinha
                id={GESTOR_ACESSO}
                label="Pode entrar no App Gestor"
                icon="bi-phone"
                ajuda={entra ? 'Ligue abaixo só o que este cargo pode usar no celular.' : 'Desligado: a pessoa não consegue entrar no app.'}
                ligado={entra}
                onToggle={alternarEntrada}
                desabilitado={!podeEditar}
            />

            {entra && (
                <>
                    {podeEditar && (
                        <div className="az-appg__modelos">
                            <span>Começar por um modelo:</span>
                            {GESTOR_MODELOS.map(m => (
                                <button key={m.id} type="button" className="btn btn-sm btn-light" onClick={() => aplicarModelo(m)} title={m.ajuda}>
                                    <i className={`bi ${m.icone} me-1`}></i>{m.nome}
                                </button>
                            ))}
                        </div>
                    )}

                    {GESTOR_GRUPOS.map(g => (
                        <section key={g.titulo} className="az-appg__grupo">
                            <h3>{g.titulo}</h3>
                            {g.modulos.map(m => (
                                <div key={m.id}>
                                    <AcessoLinha id={m.id} label={m.label} icon={m.icon} ajuda={m.ajuda} ligado={tem(m.id)} onToggle={alternar} desabilitado={!podeEditar} />
                                    {tem(m.id) && (m.extras || []).length > 0 && (
                                        <div className="az-appg__extras">
                                            {m.extras.map(x => (
                                                <label key={x.id} className="form-check">
                                                    <input type="checkbox" className="form-check-input" checked={tem(x.id)} disabled={!podeEditar} onChange={() => alternar(x.id)} />
                                                    <span className="form-check-label">{x.label}</span>
                                                </label>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </section>
                    ))}

                    <div className="az-appg__previa">
                        <strong><i className="bi bi-eye me-1"></i>No celular aparece:</strong>{' '}
                        {ligados.length ? ligados.map(m => m.tela).join(' · ') : 'só a tela de Início, sem nada para fazer. Ligue pelo menos um módulo.'}
                    </div>
                </>
            )}

            {podeEditar && mudou && (
                <div className="az-appg__salvar">
                    <button type="button" className="btn btn-light" onClick={() => setPerms(original)} disabled={salvando}>Desfazer</button>
                    <button type="button" className="btn btn-primary px-4" onClick={salvar} disabled={salvando}>
                        {salvando && <Spinner size="sm" className="me-2" />}Salvar
                    </button>
                </div>
            )}
        </article>
    );
}

export default function AppGestorPermissoes({ cargos, podeEditar, onSalvo }) {
    const lista = cargos.filter(c => c.id_cargo !== 'master_dono');
    const usam = lista.filter(c => (c.permissoes || []).includes(GESTOR_ACESSO)).length;

    return (
        <div className="az-appg-pagina">
            <div className="az-appg__intro">
                <i className="bi bi-phone"></i>
                <div>
                    <strong>O que cada cargo vê no App Gestor (o aplicativo do celular)</strong>
                    <p>
                        O dono sempre vê tudo. Para os outros, ligue a entrada no app e só os módulos que o cargo pode usar: o que estiver desligado
                        não aparece no celular. Hoje {usam} de {lista.length} cargo(s) usam o app. A mudança vale quando a pessoa abrir o app de novo.
                    </p>
                </div>
            </div>
            {lista.length === 0 ? (
                <p className="text-muted">Nenhum cargo criado ainda. Crie um cargo na aba "Cargos do painel".</p>
            ) : (
                <div className="az-appg__lista">
                    {lista.map(c => <CargoApp key={c.id_cargo} cargo={c} podeEditar={podeEditar} onSalvo={onSalvo} />)}
                </div>
            )}
        </div>
    );
}
