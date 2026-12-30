// Gera o conteúdo das páginas "Aprenda a Azun" e "Documentação da API" do painel.
// As páginas saíram do site público e agora só abrem no painel, depois do login.
//
// Fontes (nesta pasta):
//   aulas.cjs + gerar.cjs  -> texto das aulas e o modelo da página Aprender
//   api.html               -> documentação da API (antigo site/api.html)
//   aprender.css/.js       -> estilo e comportamento do Aprender
// Estilo base do site: ../../../site/assets/css/azun.css e js/azun.js
//
// Uso (na pasta admin):  node scripts/docs-painel/painel.cjs
// Saída: src/pages/DocsPainel/conteudo/aprender.js e api.js
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const AQUI = __dirname;
const ADMIN = path.resolve(AQUI, '..', '..');
const SITE = path.resolve(ADMIN, '..', 'site');
const SAIDA = path.join(ADMIN, 'src', 'pages', 'DocsPainel', 'conteudo');
const SITE_URL = 'https://azuntecnologia.com.br';

const ler = (p) => fs.readFileSync(p, 'utf8');
const arquivos = {
  '/assets/css/azun.css': ler(path.join(SITE, 'assets', 'css', 'azun.css')),
  '/assets/js/azun.js': ler(path.join(SITE, 'assets', 'js', 'azun.js')),
  '/assets/css/aprender.css': ler(path.join(AQUI, 'aprender.css')),
  '/assets/js/aprender.js': ler(path.join(AQUI, 'aprender.js')),
};

// Página do Aprender, gerada a partir das aulas
execFileSync(process.execPath, [path.join(AQUI, 'gerar.cjs'), AQUI], { stdio: 'inherit' });

// Ajustes para a página rodar dentro do painel (iframe)
const AJUSTE = `<style>
  :root { --header-h: 0px; }
  html, body { background: var(--paper); }
  .aprender-layout .api-side, .api-layout .api-side { top: 16px; }
  .api-side { max-height: calc(100vh - 32px); }
</style>`;

const ANCORAS = `<script>
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    e.preventDefault();
    var id = decodeURIComponent(a.getAttribute('href').slice(1));
    var alvo = id ? document.getElementById(id) : null;
    if (alvo) {
      alvo.scrollIntoView({ block: 'start' });
      if (alvo.tabIndex < 0 && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(alvo.tagName)) { alvo.setAttribute('tabindex', '-1'); }
      alvo.focus({ preventScroll: true });
    } else if (!id) { window.scrollTo(0, 0); }
  }, true);
</script>`;

function paraPainel(html) {
  let h = html;
  // Inline do CSS e do JS do site (os arquivos têm hash no build do site)
  h = h.replace(/<link rel="stylesheet" href="(\/assets\/[^"]+\.css)">/g, (m, href) => {
    if (!arquivos[href]) throw new Error('CSS não encontrado: ' + href);
    return `<style>\n${arquivos[href]}\n</style>`;
  });
  h = h.replace(/<script type="module" src="(\/assets\/[^"]+\.js)"><\/script>/g, (m, src) => {
    if (!arquivos[src]) throw new Error('JS não encontrado: ' + src);
    return `<script type="module">\n${arquivos[src].replace(/<\/script/gi, '<\\/script')}\n</script>`;
  });
  // Tira o que é do site público: metadados, topo, menus, rodapé, botão flutuante, modal
  h = h.replace(/<link rel="(canonical|icon|apple-touch-icon)"[^>]*>\s*/g, '');
  h = h.replace(/<meta (name="(robots|author|twitter:card|description|theme-color)"|property="og:[^"]+")[^>]*>\s*/g, '');
  h = h.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/g, '');
  h = h.replace(/<a class="skip-link"[\s\S]*?<\/a>\s*/, '');
  h = h.replace(/<!-- ===== Barra de topo[\s\S]*?<\/nav>\s*(?=<main)/, '');
  h = h.replace(/<div class="topbar">[\s\S]*?<\/header>\s*<nav class="mmenu"[\s\S]*?<\/nav>\s*(?=<main)/, '');
  h = h.replace(/<footer class="site-footer">[\s\S]*?<\/footer>\s*/, '');
  h = h.replace(/<a class="fab"[\s\S]*?<\/a>\s*/, '');
  h = h.replace(/<!-- ===== Modal[\s\S]*?(?=<\/body>)/, '');
  h = h.replace(/<\/head>/, AJUSTE + '\n</head>');
  // Dentro do iframe (srcdoc), um link '#aula' navegaria para o endereço do painel.
  // Este script faz o link só rolar até a aula.
  h = h.replace(/<body([^>]*)>/, '<body$1>\n' + ANCORAS);
  // Links do site viram endereço completo e abrem em outra aba
  h = h.replace(/<a ([^>]*?)href="(\/(?!\/)[^"]*)"([^>]*)>/g, (m, a, href, b) => {
    const resto = (a + b).replace(/\s*target="[^"]*"/, '').replace(/\s*rel="[^"]*"/, '');
    return `<a ${resto.trim()} href="${SITE_URL}${href}" target="_blank" rel="noopener">`.replace(/<a\s+href/, '<a href');
  });
  // Links externos abrem fora do painel
  h = h.replace(/<a ([^>]*href="https?:[^"]*"[^>]*)>/g, (m, attrs) => (/target=/.test(attrs) ? m : `<a ${attrs} target="_blank" rel="noopener">`));
  const corpo = h.slice(h.indexOf('<body'));
  if (/<header class="site-header"|<div class="topbar"|<footer class="site-footer"/.test(corpo.replace(/<script[\s\S]*?<\/script>/g, ''))) throw new Error('sobrou topo ou rodapé do site');
  return h;
}

fs.mkdirSync(SAIDA, { recursive: true });
for (const [nome, fonte] of [['aprender', 'aprender.html'], ['api', 'api.html']]) {
  const html = paraPainel(ler(path.join(AQUI, fonte)));
  const js = '// Gerado por scripts/docs-painel/painel.cjs. Não edite à mão.\n' +
    '/* eslint-disable */\nconst html = ' + JSON.stringify(html) + ';\nexport default html;\n';
  fs.writeFileSync(path.join(SAIDA, nome + '.js'), js);
  console.log(nome + '.js', Math.round(js.length / 1024) + ' KB');
}
fs.unlinkSync(path.join(AQUI, 'aprender.html'));
