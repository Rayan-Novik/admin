import React, { useState, useEffect } from 'react';
import { Form, Alert, Spinner } from 'react-bootstrap';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
// Importando o novo componente universal (lembre-se de usar o nome que você exportou)
import { CustomInput } from '../components/ui/SearchInput/SearchInput'; 

/* =========================================================
   AraraCloud · LoginPage (Global)
   Estilo: minimalista moderno · azul ararinha · vibe ML 2026
   ========================================================= */

const LoginPage = ({ onLogin }) => {
  const [loginInput, setLoginInput] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Nota: Removemos o state 'showPassword' daqui, 
  // pois o CustomInput agora gerencia o olhinho da senha sozinho!

  const navigate = useNavigate();
  const APP_VERSION = '20260827.1';

  useEffect(() => {
    localStorage.removeItem('adminInfo');
    localStorage.removeItem('tenantId');
    localStorage.removeItem('tenantSlug');
  }, []);

  const submitHandler = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      console.log(`Enviando login global...`);
      let data;

      // TENTATIVA 1: Login como Proprietário (Dono da Loja)
      try {
        const responseAdmin = await api.post('/usuarios/admin-login', {
          email: loginInput,
          senha,
          tenant: 'default',
        });
        data = responseAdmin.data;
        console.log('Logado como Proprietário (DONO)');
      } catch (errAdmin) {
        if (errAdmin.response && errAdmin.response.status === 404) {
          console.log('Conta de proprietário não encontrada, tentando login como Staff...');
          const responseStaff = await api.post('/usuarios/staff-login', {
            email: loginInput,
            senha,
            tenant: 'default',
          });
          data = responseStaff.data;
          console.log(`Logado como Colaborador: ${data.role}`);
        } else {
          throw errAdmin;
        }
      }

      if (data && data.token) {
        localStorage.setItem('adminInfo', JSON.stringify(data));
        const discoveredSlug = data.tenantSlug || 'default';
        localStorage.setItem('tenantSlug', discoveredSlug);
        localStorage.setItem('tenantId', data.id_tenant);

        onLogin(data);

        // Acorda o WhatsApp em background
        try {
          api
            .post(
              '/whatsapp/connect',
              {},
              { headers: { Authorization: `Bearer ${data.token}` } },
            )
            .catch((err) =>
              console.log('WhatsApp startup background ignorado:', err?.response?.data?.message),
            );
        } catch (e) {
          console.log('Erro ao tentar acordar o WhatsApp no login.');
        }

        navigate(`/`);
      } else {
        setError('Acesso restrito a colaboradores e proprietários.');
      }
    } catch (err) {
      if (!err.response) {
        setError('Não foi possível conectar ao servidor. Verifique se o backend está online.');
      } else {
        setError(
          err.response?.data?.message ||
          'Credenciais inválidas. Verifique seu e-mail e senha.',
        );
      }
    } finally {
      setLoading(false);
    }
  };

  /* Visual do site: estilos em styles/admin-site.css (seção "Tela de login") */
  return (
    <div className="az-login">
      <section className="az-login__marca" aria-hidden="true">
        <div className="az-login__marca-topo">
          <img src="/images/ararinha-login.png" alt="" width="64" height="64" />
          <span className="az-login__nome">Azun</span>
        </div>
        <p className="az-login__selo">Painel de gestão</p>
        <h1 className="az-login__frase">
          O caixa que <span>não para.</span> A loja inteira num lugar só.
        </h1>
        <ul className="az-login__lista">
          <li><i className="bi bi-check2-square"></i> Vendas, mesas e entregas</li>
          <li><i className="bi bi-check2-square"></i> Estoque e entrada de nota</li>
          <li><i className="bi bi-check2-square"></i> Financeiro e nota fiscal</li>
        </ul>
      </section>

      <main className="az-login__lado">
        <div className="az-login__caixa">
          <div className="az-login__marca-celular">
            <img src="/images/ararinha-login.png" alt="" width="48" height="48" />
            <span className="az-login__nome">Azun</span>
          </div>

          <div className="az-login__cartao">
            <div className="az-login__faixa">
              <h2 className="az-login__titulo">Entrar no painel</h2>
              <p className="az-login__sub">Use o e-mail e a senha da sua conta.</p>
            </div>

            <div className="az-login__corpo">
              {error && (
                <Alert variant="danger" className="small mb-4" role="alert">
                  <i className="bi bi-exclamation-triangle-fill me-2"></i>
                  {error}
                </Alert>
              )}

              <Form onSubmit={submitHandler}>
                <Form.Group className="mb-3">
                  <Form.Label className="az-login__rotulo">E-mail</Form.Label>
                  <CustomInput
                    icon="bi-envelope"
                    type="email"
                    placeholder="voce@empresa.com"
                    value={loginInput}
                    onChange={(e) => setLoginInput(e.target.value)}
                    required
                    autoComplete="username"
                  />
                </Form.Group>

                <Form.Group className="mb-2">
                  <Form.Label className="az-login__rotulo">Senha</Form.Label>
                  <CustomInput
                    icon="bi-lock"
                    type="password"
                    placeholder="••••••••"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                </Form.Group>

                <div className="d-flex justify-content-end mb-4 mt-2">
                  <Link to="/esqueci-senha" className="az-login__link">
                    Esqueceu a senha?
                  </Link>
                </div>

                <button type="submit" className="btn btn-warning btn-lg w-100 az-login__entrar" disabled={loading}>
                  {loading ? (
                    <>
                      <Spinner as="span" animation="border" size="sm" className="me-2" />
                      Entrando...
                    </>
                  ) : (
                    <>
                      Entrar
                      <i className="bi bi-arrow-right ms-2 align-middle"></i>
                    </>
                  )}
                </button>

                <p className="az-login__criar">
                  Ainda não tem uma loja?{' '}
                  <Link to="/register" className="az-login__link">Criar conta grátis</Link>
                </p>
              </Form>
            </div>

            <div className="az-login__rodape">
              Versão {APP_VERSION}
            </div>
          </div>

          <p className="az-login__copy">
            © {new Date().getFullYear()} Azun Tecnologia · Feito em Manaus
          </p>
        </div>
      </main>
    </div>
  );
};

export default LoginPage;