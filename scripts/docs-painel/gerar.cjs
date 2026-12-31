// Gera site/aprender.html a partir de aulas.cjs.
// Uso: node gerar.cjs <pasta do site>
const fs = require('fs');
const path = require('path');
const modulos = require('./aulas.cjs');
const SITE = process.argv[2];
if (!SITE) { console.error('informe a pasta do site'); process.exit(1); }

const FUNCOES = [
  { id: 'dono', nome: 'Dono ou gerente', icone: 'crown', desc: 'Configura a loja, a equipe e acompanha o dinheiro.' },
  { id: 'caixa', nome: 'Caixa', icone: 'monitor', desc: 'Abre o caixa, vende, dá troco e fecha o turno.' },
  { id: 'garcom', nome: 'Garçom', icone: 'utensils', desc: 'Lança pedidos das mesas pelo celular.' },
  { id: 'entregador', nome: 'Entregador', icone: 'bike', desc: 'Pega entregas, segue a rota e finaliza com o PIN.' },
  { id: 'estoque', nome: 'Estoque e compras', icone: 'package', desc: 'Cadastra produtos e dá entrada nas notas.' },
  { id: 'fiscal', nome: 'Fiscal e contador', icone: 'receipt', desc: 'Configura a nota, os impostos e exporta os XML.' },
];

const esc = (s) => String(s).replace(/&(?!amp;|lt;|gt;|quot;|#)/g, '&amp;');
const strip = (s) => String(s).replace(/<[^>]+>/g, '');
const todas = [];
modulos.forEach((m) => m.aulas.forEach((a) => todas.push({ ...a, modulo: m })));
const total = todas.length;
const minutos = todas.reduce((s, a) => s + a.tempo, 0);
const contaFuncao = (f) => todas.filter((a) => a.quem.includes(f)).length;

let n = 0;
function aulaHTML(a, i) {
  n += 1;
  const prox = todas[i + 1];
  const quem = a.quem.length === FUNCOES.length
    ? '<span class="aula__quem">Para todos</span>'
    : a.quem.map((q) => `<span class="aula__quem">${FUNCOES.find((f) => f.id === q).nome}</span>`).join('');
  const passos = a.passos ? `<ol class="api-steps aula__passos">${a.passos.map((p) => `<li><span>${p}</span></li>`).join('')}</ol>` : '';
  // Tabela de teclas (atalhos do caixa) ou de texto (situação e o que fazer)
  const tabelaTexto = a.tabela && a.tabela.some(([k]) => k.length > 14);
  const tabela = a.tabela ? `<div class="aula__tabela${tabelaTexto ? ' aula__tabela--texto' : ''}" role="table" aria-label="${tabelaTexto ? 'Situação e o que usar' : 'Teclas de atalho do caixa'}">${a.tabela.map(([k, d]) =>
    `<div role="row"><span role="cell">${tabelaTexto ? `<strong>${k}</strong>` : k.split(' + ').map((x) => `<kbd>${x}</kbd>`).join(' + ')}</span><span role="cell">${d}</span></div>`).join('')}</div>` : '';
  const dica = a.dica ? `<p class="aula__nota aula__nota--dica"><i data-lucide="lightbulb" aria-hidden="true"></i><span><strong>Dica.</strong> ${a.dica}</span></p>` : '';
  const cuidado = a.cuidado ? `<p class="aula__nota aula__nota--cuidado"><i data-lucide="triangle-alert" aria-hidden="true"></i><span><strong>Cuidado.</strong> ${a.cuidado}</span></p>` : '';
  const proxLink = prox ? `<a class="link-arrow aula__prox" href="#${prox.id}">Próxima: ${esc(prox.titulo)} <span aria-hidden="true">→</span></a>` : '<a class="link-arrow aula__prox" href="#fim">Terminar <span aria-hidden="true">→</span></a>';
  return `
        <article class="aula" id="${a.id}" data-aula data-quem="${a.quem.join(' ')}" aria-labelledby="${a.id}-t">
          <header class="aula__head">
            <span class="aula__num" aria-hidden="true">${String(n).padStart(2, '0')}</span>
            <div>
              <h3 class="aula__titulo" id="${a.id}-t">${esc(a.titulo)}</h3>
              <p class="aula__meta"><span><i data-lucide="clock" aria-hidden="true"></i> ${a.tempo} min</span><span class="aula__onde"><i data-lucide="map-pin" aria-hidden="true"></i> ${esc(a.onde)}</span></p>
              <p class="aula__quems">${quem}</p>
            </div>
          </header>
          <p class="aula__intro">${a.intro}</p>
          ${passos}${tabela}${dica}${cuidado}
          <footer class="aula__pe">
            <button type="button" class="btn btn--paper btn--sm aula__feito" data-feito="${a.id}" aria-pressed="false"><i data-lucide="check" aria-hidden="true"></i> <span>Marcar como aprendida</span></button>
            ${proxLink}
          </footer>
        </article>`;
}

let idx = 0;
const secoes = modulos.map((m, mi) => {
  const aulas = m.aulas.map((a) => aulaHTML(a, idx++)).join('');
  return `
      <section class="modulo" id="${m.id}" data-modulo aria-labelledby="${m.id}-t">
        <div class="modulo__head">
          <span class="modulo__ic" aria-hidden="true"><i data-lucide="${m.icone}"></i></span>
          <div>
            <p class="meta">Parte ${mi + 1} de ${modulos.length} · ${m.aulas.length} aulas</p>
            <h2 class="modulo__titulo" id="${m.id}-t">${esc(m.titulo)}</h2>
            <p class="modulo__resumo">${esc(m.resumo)}</p>
          </div>
          <p class="modulo__prog" data-prog-modulo="${m.id}" aria-live="polite"></p>
        </div>${aulas}
      </section>`;
}).join('');

const lateral = modulos.map((m) => `
          <div data-side-modulo="${m.id}">
            <p class="api-side__h">${esc(m.titulo)}</p>
            <div class="api-side__group">${m.aulas.map((a) => `
              <a href="#${a.id}" class="sidebar-link" data-side-aula="${a.id}" data-quem="${a.quem.join(' ')}"><span class="aprender-check" aria-hidden="true"></span><span>${esc(a.titulo)}</span></a>`).join('')}
            </div>
          </div>`).join('');

const funcoes = FUNCOES.map((f) => `
          <button type="button" class="funcao" data-funcao="${f.id}" aria-pressed="false">
            <span class="funcao__ic" aria-hidden="true"><i data-lucide="${f.icone}"></i></span>
            <span class="funcao__nome">${f.nome}</span>
            <span class="funcao__desc">${f.desc}</span>
            <span class="funcao__conta"><span data-conta-funcao="${f.id}">0</span> de ${contaFuncao(f.id)} aulas</span>
            <span class="funcao__barra" aria-hidden="true"><span data-barra-funcao="${f.id}"></span></span>
          </button>`).join('');

const WA = 'https://wa.me/5592988389730?text=' + encodeURIComponent('Olá! Estou aprendendo a usar a Azun e tenho uma dúvida.');

const ld = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Início', item: 'https://azuntecnologia.com.br/' },
      { '@type': 'ListItem', position: 2, name: 'Aprender', item: 'https://azuntecnologia.com.br/aprender' },
    ] },
    { '@type': 'Course', name: 'Aprenda a Azun', description: 'Aulas curtas para usar o caixa, o painel e os apps da Azun.', inLanguage: 'pt-BR',
      provider: { '@type': 'Organization', name: 'Azun Tecnologia', url: 'https://azuntecnologia.com.br/' },
      hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'online', courseWorkload: `PT${minutos}M` } },
  ],
};

const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Aprenda a Azun | Aulas curtas do caixa, do painel e dos apps</title>
  <meta name="description" content="${total} aulas curtas, passo a passo, para usar o caixa, o painel, as mesas, as entregas, o financeiro e a nota fiscal da Azun. Escolha a sua função e comece.">
  <meta name="theme-color" content="#0084fb">
  <meta name="robots" content="index, follow">
  <meta name="author" content="Azun Tecnologia">
  <link rel="canonical" href="https://azuntecnologia.com.br/aprender">
  <link rel="icon" type="image/png" href="/assets/images/logo.png">
  <link rel="apple-touch-icon" href="/assets/images/logo.png">

  <meta property="og:type" content="website">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:site_name" content="Azun">
  <meta property="og:url" content="https://azuntecnologia.com.br/aprender">
  <meta property="og:title" content="Aprenda a Azun em aulas de poucos minutos">
  <meta property="og:description" content="Caixa, mesas, entregas, estoque, financeiro e nota fiscal, passo a passo.">
  <meta property="og:image" content="https://azuntecnologia.com.br/assets/images/logo.png">
  <meta name="twitter:card" content="summary">

  <script>document.documentElement.classList.add('js');</script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@700;800;900&family=Archivo:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&display=swap">
  <link rel="stylesheet" href="/assets/css/azun.css">
  <link rel="stylesheet" href="/assets/css/aprender.css">
  <script defer src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
  <script defer src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js"></script>
  <script defer src="https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js"></script>
  <script type="module" src="/assets/js/azun.js"></script>
  <script type="module" src="/assets/js/aprender.js"></script>

  <script type="application/ld+json">
  ${JSON.stringify(ld)}
  </script>
</head>
<body>
  <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>

  <!-- ===== Barra de topo + cabeçalho (igual nas outras páginas) ===== -->
  <div class="topbar">
    <div class="wrap">
      <a href="${WA}" target="_blank" rel="noopener">
        <i data-lucide="message-circle" aria-hidden="true" class="icon"></i>
        <span class="topbar__long">Dúvida numa aula? Chama no WhatsApp · (92) 98838-9730</span><span class="topbar__short">WhatsApp (92) 98838-9730</span>
      </a>
      <span class="topbar__place">Manaus - AM</span>
    </div>
  </div>
  <header class="site-header">
    <div class="wrap">
      <a class="brand" href="/" aria-label="Azun, página inicial">
        <img src="/assets/images/logo-96.png" width="40" height="40" alt="">
        <span>
          <span class="brand__name">Azun</span>
          <span class="brand__tag">Caixa e gestão para o comércio</span>
        </span>
      </a>
      <nav class="nav-main" aria-label="Principal">
        <ul>
          <li><a class="nav-link" href="/">Início</a></li>
          <li><a class="nav-link" href="/#dia-da-loja">Como funciona</a></li>
          <li><a class="nav-link" href="/#sistema">Apps</a></li>
          <li><a class="nav-link" href="/#planos">Planos</a></li>
          <li><a class="nav-link" href="/downloads">Downloads</a></li>
          <li><a class="nav-link" href="/aprender" aria-current="page">Aprender</a></li>
          <li><a class="nav-link" href="/api">API</a></li>
        </ul>
        <a class="btn btn--ink btn--sm nav-cta" href="${WA}" target="_blank" rel="noopener">
          <i data-lucide="message-circle" aria-hidden="true"></i> Chamar no WhatsApp
        </a>
      </nav>
      <button type="button" class="nav-toggle" id="nav-toggle" aria-controls="mobile-menu" aria-expanded="false" aria-label="Abrir menu">
        <span class="nav-toggle__bars" aria-hidden="true"><span></span></span>
        <span>Menu</span>
      </button>
    </div>
  </header>
  <nav class="mmenu" id="mobile-menu" aria-label="Menu do celular" hidden>
    <div class="mmenu__top">
      <span class="brand__name">Azun</span>
      <button type="button" class="mmenu__close">Fechar</button>
    </div>
    <ul>
      <li><a class="mmenu__link" href="/">Início <span aria-hidden="true">→</span></a></li>
      <li><a class="mmenu__link" href="/#dia-da-loja">Como funciona <span aria-hidden="true">→</span></a></li>
      <li><a class="mmenu__link" href="/#sistema">Apps <span aria-hidden="true">→</span></a></li>
      <li><a class="mmenu__link" href="/#planos">Planos <span aria-hidden="true">→</span></a></li>
      <li><a class="mmenu__link" href="/downloads">Downloads <span aria-hidden="true">→</span></a></li>
      <li><a class="mmenu__link" href="/aprender" aria-current="page">Aprender <span aria-hidden="true">→</span></a></li>
      <li><a class="mmenu__link" href="/api">API <span aria-hidden="true">→</span></a></li>
    </ul>
    <div class="mmenu__foot">
      <a class="btn btn--ink btn--lg" href="${WA}" target="_blank" rel="noopener">Chamar no WhatsApp</a>
      <a class="btn btn--olho btn--lg" href="/downloads">Baixar grátis</a>
    </div>
  </nav>

  <main id="conteudo" tabindex="-1">
    <!-- ===== HERO ===== -->
    <section class="api-hero aprender-hero surface-anil" data-hero aria-labelledby="ap-title">
      <div class="wrap">
        <div class="api-hero__inner">
          <div class="hero__stamp" data-hero-stamp>
            <span class="label">Aprenda a Azun</span>
            <span class="label label--paper">${total} aulas · cerca de ${minutos} minutos no total</span>
          </div>
          <h1 id="ap-title" class="display h-xl" data-kinetic>O sistema todo, <span class="hl">em aulas de 3 minutos.</span></h1>
          <p class="lead" data-hero-sub>Passo a passo, com o nome de cada botão. Escolha a sua função e siga só as aulas que você precisa. O que você marcar como aprendido fica salvo na sua conta, em qualquer computador ou celular.</p>
          <form class="aprender-busca" role="search" data-hero-cta onsubmit="return false">
            <label class="sr-only" for="ap-busca">Buscar uma aula</label>
            <i data-lucide="search" aria-hidden="true"></i>
            <input id="ap-busca" type="search" placeholder="O que você quer fazer? Ex.: sangria, cancelar nota, mesa" autocomplete="off">
          </form>
          <p class="aprender-busca__vazio" id="ap-vazio" role="status"></p>
        </div>
      </div>
    </section>

    <!-- ===== FUNÇÕES ===== -->
    <section class="aprender-funcoes" aria-labelledby="fn-title">
      <div class="wrap">
        <div class="aprender-funcoes__head">
          <h2 id="fn-title" class="display h-md">Comece pela sua função</h2>
          <p>Toque na sua função para ver só as aulas dela, na ordem certa.</p>
        </div>
        <div class="funcoes">${funcoes}
        </div>
        <div class="aprender-barra" aria-live="polite">
          <p class="aprender-barra__txt"><strong id="ap-filtro-nome">Todas as aulas</strong> · <span id="ap-feitas">0</span> de <span id="ap-total">${total}</span> aprendidas</p>
          <span class="aprender-barra__trilho" aria-hidden="true"><span id="ap-barra"></span></span>
          <div class="btn-row">
            <a class="btn btn--olho btn--sm" id="ap-continuar" href="#${todas[0].id}">Começar pela primeira aula</a>
            <button type="button" class="btn btn--paper btn--sm" id="ap-todas" hidden>Ver todas as aulas</button>
          </div>
        </div>
      </div>
    </section>

    <div class="wrap api-layout aprender-layout">
      <aside class="api-side" aria-label="Aulas">
        <button type="button" class="api-side__toggle" aria-expanded="false" aria-controls="ap-side-list">
          <span>Todas as aulas</span><i data-lucide="chevron-down" aria-hidden="true"></i>
        </button>
        <nav class="api-side__list" id="ap-side-list" aria-label="Partes e aulas">${lateral}
        </nav>
      </aside>

      <div class="aprender-doc">${secoes}
      </div>
    </div>

    <section class="aprender-fim surface-anil" id="fim" aria-labelledby="fim-title">
      <div class="wrap">
        <h2 id="fim-title" class="display h-lg">Travou em alguma parte? <span class="hl">A gente te mostra.</span></h2>
        <p class="lead">O atendimento é aqui de Manaus. Manda a dúvida pelo WhatsApp, com uma foto da tela se puder.</p>
        <div class="btn-row mt-3">
          <a class="btn btn--olho btn--lg" href="${WA}" target="_blank" rel="noopener"><i data-lucide="message-circle" aria-hidden="true"></i> Chamar no WhatsApp</a>
          <a class="btn btn--paper btn--lg" href="/downloads">Baixar o caixa e os apps</a>
        </div>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <p class="footer__word" data-footer-word aria-hidden="true"><span>A</span><span>Z</span><span>U</span><span>N</span></p>
    <div class="wrap">
      <div class="footer__grid">
        <div class="footer__about">
          <a class="brand" href="/" aria-label="Azun, página inicial"><img src="/assets/images/logo-96.png" width="40" height="40" alt="" loading="lazy"><span class="brand__name">Azun</span></a>
          <p>Sistema de caixa e gestão para o comércio. Feito em Manaus.</p>
          <p><a class="link-arrow" href="/">Voltar ao site <span aria-hidden="true">→</span></a></p>
        </div>
        <nav aria-label="Aprender">
          <p class="footer__title">Aprender</p>
          <ul class="footer__list">${modulos.slice(0, 6).map((m) => `
            <li><a href="#${m.id}">${esc(m.titulo)}</a></li>`).join('')}
          </ul>
        </nav>
        <nav aria-label="Baixar">
          <p class="footer__title">Baixar</p>
          <ul class="footer__list">
            <li><a href="/downloads">Downloads</a></li>
            <li><a href="/downloads#windows">Instalador do caixa</a></li>
            <li><a href="/downloads#android">Apps Android</a></li>
            <li><a href="/api">API para desenvolvedores</a></li>
          </ul>
        </nav>
        <nav aria-label="Empresa">
          <p class="footer__title">Empresa</p>
          <ul class="footer__list">
            <li><a href="https://admin.azun.com.br" target="_blank" rel="noopener">Acessar o painel</a></li>
            <li><a href="/#duvidas">Dúvidas frequentes</a></li>
          </ul>
        </nav>
        <div>
          <p class="footer__title">Contato</p>
          <ul class="footer__list">
            <li><a href="${WA}" target="_blank" rel="noopener">WhatsApp (92) 98838-9730</a></li>
            <li><span>Manaus - AM</span></li>
          </ul>
        </div>
      </div>
      <div class="footer__base">
        <p>© 2026 Azun Tecnologia. Todos os direitos reservados.</p>
        <p>Feito em Manaus para o comércio brasileiro.</p>
      </div>
    </div>
  </footer>

  <a class="fab" href="${WA}" target="_blank" rel="noopener" aria-label="Tirar dúvida pelo WhatsApp">
    <i data-lucide="message-circle" aria-hidden="true"></i><span class="fab__short">WhatsApp</span><span class="fab__long">Dúvida? Chama aqui.</span>
  </a>
</body>
</html>
`;
fs.writeFileSync(path.join(SITE, 'aprender.html'), html);
console.log('ok', total, 'aulas,', minutos, 'min,', modulos.length, 'partes');
