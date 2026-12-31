/* ==========================================================================
   AZUN — Portal "Aprenda a Azun": filtro por função, busca e progresso.
   Sem JS, todas as aulas ficam visíveis.
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var CHAVE_FEITAS = 'azun_aprender_feitas';
  var CHAVE_FUNCAO = 'azun_aprender_funcao';

  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }
  function ler(k, padrao) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } }
  function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* modo privado */ } }
  function normal(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  var aulas = $$('[data-aula]');
  if (!aulas.length) return;
  var modulos = $$('[data-modulo]');
  var linksLado = $$('[data-side-aula]');
  var botoesFuncao = $$('[data-funcao]');
  var busca = $('#ap-busca');
  var vazio = $('#ap-vazio');

  var CHAVE_MIGRADO = 'azun_aprender_migrado';

  /* Progresso da conta: o painel coloca em window.__AZUN_PROGRESSO__ antes de abrir a página.
     Sem ele (sem internet), usa o que está salvo neste aparelho. */
  var conta = window.__AZUN_PROGRESSO__ || null;
  var feitas, funcao;
  if (conta && conta.salvo) {
    feitas = conta.feitas; funcao = conta.funcao || '';
  } else if (conta) {
    /* Primeira vez com a conta: traz o que foi marcado neste aparelho, uma vez só
       (assim a próxima pessoa no mesmo computador começa do zero) */
    var migrar = !ler(CHAVE_MIGRADO, false);
    feitas = migrar ? ler(CHAVE_FEITAS, []) : [];
    funcao = migrar ? ler(CHAVE_FUNCAO, '') : '';
    gravar(CHAVE_MIGRADO, true);
  } else {
    feitas = ler(CHAVE_FEITAS, []); funcao = ler(CHAVE_FUNCAO, '');
  }
  if (!Array.isArray(feitas)) feitas = [];
  if (typeof funcao !== 'string') funcao = '';

  /* Salva neste aparelho e manda para o painel guardar na conta */
  function salvar() {
    gravar(CHAVE_FEITAS, feitas);
    gravar(CHAVE_FUNCAO, funcao);
    if (conta && window.parent && window.parent !== window) {
      try { window.parent.postMessage({ tipo: 'azun-aprender-progresso', feitas: feitas.slice(), funcao: funcao }, '*'); } catch (e) { /* sem painel */ }
    }
  }
  var params = new URLSearchParams(location.search);
  if (params.get('funcao')) funcao = params.get('funcao');
  if (funcao && !botoesFuncao.some(function (b) { return b.dataset.funcao === funcao; })) funcao = '';

  /* Texto da aula para a busca, sem o rodapé (que cita a próxima aula) */
  var textos = aulas.map(function (a) {
    var c = a.cloneNode(true), pe = c.querySelector('.aula__pe');
    if (pe) pe.remove();
    return normal(c.textContent);
  });
  var nomes = {};
  botoesFuncao.forEach(function (b) { nomes[b.dataset.funcao] = $('.funcao__nome', b).textContent; });

  function daFuncao(el) { return !funcao || (' ' + el.dataset.quem + ' ').indexOf(' ' + funcao + ' ') !== -1; }

  function aplicar() {
    var termo = normal(busca ? busca.value.trim() : '');
    var visiveis = 0;
    aulas.forEach(function (a, i) {
      var ok = daFuncao(a) && (!termo || textos[i].indexOf(termo) !== -1);
      a.hidden = !ok;
      if (ok) visiveis++;
    });
    modulos.forEach(function (m) { m.hidden = !$$('[data-aula]', m).some(function (a) { return !a.hidden; }); });
    linksLado.forEach(function (l) { l.hidden = $('#' + l.dataset.sideAula).hidden; });
    $$('[data-side-modulo]').forEach(function (g) { g.hidden = !$$('[data-side-aula]', g).some(function (l) { return !l.hidden; }); });
    if (vazio) {
      vazio.textContent = '';
      if (termo && !visiveis) vazio.textContent = 'Nenhuma aula fala de "' + busca.value.trim() + '". Tente outra palavra ou chame no WhatsApp.';
      else if (termo) {
        var prim = aulas.filter(function (a) { return !a.hidden; })[0];
        var a = doc.createElement('a');
        a.href = '#' + prim.id;
        a.textContent = (visiveis === 1 ? '1 aula encontrada' : visiveis + ' aulas encontradas') + ': ver agora →';
        vazio.appendChild(a);
      }
    }

    /* 'Próxima' aponta para a próxima aula visível */
    var vis = aulas.filter(function (a) { return !a.hidden; });
    vis.forEach(function (a, i) {
      var l = $('.aula__prox', a), prox = vis[i + 1];
      if (!l) return;
      if (prox) { l.href = '#' + prox.id; l.innerHTML = 'Próxima: ' + $('.aula__titulo', prox).innerHTML + ' <span aria-hidden="true">→</span>'; }
      else { l.href = '#fim'; l.innerHTML = 'Terminar <span aria-hidden="true">→</span>'; }
    });

    botoesFuncao.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.funcao === funcao)); });
    var todasBtn = $('#ap-todas');
    if (todasBtn) todasBtn.hidden = !funcao;
    var nome = $('#ap-filtro-nome');
    if (nome) nome.textContent = funcao ? 'Trilha: ' + nomes[funcao] : 'Todas as aulas';
    progresso();
  }

  function progresso() {
    var daTrilha = aulas.filter(daFuncao);
    var feitasTrilha = daTrilha.filter(function (a) { return feitas.indexOf(a.id) !== -1; });
    $('#ap-feitas').textContent = feitasTrilha.length;
    $('#ap-total').textContent = daTrilha.length;
    $('#ap-barra').style.width = (daTrilha.length ? (feitasTrilha.length / daTrilha.length) * 100 : 0) + '%';

    var prox = daTrilha.filter(function (a) { return feitas.indexOf(a.id) === -1; })[0];
    var cont = $('#ap-continuar');
    if (cont) {
      if (!prox) { cont.textContent = 'Tudo aprendido. Revisar do começo'; cont.href = '#' + (daTrilha[0] || aulas[0]).id; }
      else { cont.textContent = feitasTrilha.length ? 'Continuar: ' + $('.aula__titulo', prox).textContent : 'Começar pela primeira aula'; cont.href = '#' + prox.id; }
    }

    botoesFuncao.forEach(function (b) {
      var f = b.dataset.funcao;
      var lista = aulas.filter(function (a) { return (' ' + a.dataset.quem + ' ').indexOf(' ' + f + ' ') !== -1; });
      var ok = lista.filter(function (a) { return feitas.indexOf(a.id) !== -1; }).length;
      $('[data-conta-funcao="' + f + '"]').textContent = ok;
      $('[data-barra-funcao="' + f + '"]').style.width = (lista.length ? ok / lista.length * 100 : 0) + '%';
    });

    modulos.forEach(function (m) {
      var lista = $$('[data-aula]', m).filter(daFuncao);
      var ok = lista.filter(function (a) { return feitas.indexOf(a.id) !== -1; }).length;
      var p = $('[data-prog-modulo]', m);
      if (p) p.textContent = ok ? ok + ' de ' + lista.length + ' aprendidas' : '';
    });

    aulas.forEach(function (a) {
      var on = feitas.indexOf(a.id) !== -1;
      a.classList.toggle('is-feita', on);
      var b = $('[data-feito]', a);
      if (b) { b.setAttribute('aria-pressed', String(on)); $('span', b).textContent = on ? 'Aprendida' : 'Marcar como aprendida'; }
    });
    linksLado.forEach(function (l) { l.classList.toggle('is-feito', feitas.indexOf(l.dataset.sideAula) !== -1); });
  }

  botoesFuncao.forEach(function (b) {
    b.addEventListener('click', function () {
      funcao = funcao === b.dataset.funcao ? '' : b.dataset.funcao;
      salvar();
      aplicar();
      /* Leva a pessoa direto para as aulas da função escolhida */
      if (funcao) {
        var alvo = $('.aprender-layout') || $('.aprender-barra');
        if (alvo) alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  });
  var todasBtn = $('#ap-todas');
  if (todasBtn) todasBtn.addEventListener('click', function () { funcao = ''; salvar(); aplicar(); });

  $$('[data-feito]').forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.dataset.feito, i = feitas.indexOf(id);
      if (i === -1) feitas.push(id); else feitas.splice(i, 1);
      salvar();
      progresso();
    });
  });

  if (busca) {
    var t = 0;
    busca.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(function () {
        aplicar();
      }, 120);
    });
    busca.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        var prim = aulas.filter(function (a) { return !a.hidden; })[0];
        if (prim) prim.scrollIntoView({ block: 'start' });
      }
      if (e.key === 'Escape') { busca.value = ''; aplicar(); }
    });
  }

  aplicar();
  /* Conta sem progresso salvo ainda: grava o que veio deste aparelho */
  if (conta && !conta.salvo && feitas.length) salvar();
})();
