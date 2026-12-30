// Conteúdo do portal "Aprenda a Azun". Gera site/aprender.html com gerar.cjs.
// quem: dono, caixa, garcom, entregador, estoque, fiscal
const K = (t) => `<kbd>${t}</kbd>`;

module.exports = [
  {
    id: 'comecar', titulo: 'Primeiros passos', icone: 'flag',
    resumo: 'Como o sistema se divide e o que configurar antes da primeira venda.',
    aulas: [
      {
        id: 'como-funciona', titulo: 'Como a Azun se divide', tempo: 3, quem: ['dono', 'caixa', 'garcom', 'entregador', 'estoque', 'fiscal'],
        onde: 'Visão geral',
        intro: 'A Azun é um sistema só, usado em quatro lugares. Tudo que você muda num lugar aparece nos outros.',
        passos: [
          '<strong>Painel</strong> (no navegador, em <em>admin.azun.com.br</em>): onde o dono cadastra produtos, equipe, preços, impostos e vê os relatórios.',
          '<strong>Caixa no computador</strong> (Windows): onde a venda do balcão acontece. Ele continua vendendo mesmo sem internet.',
          '<strong>Apps no celular</strong> (Android): <em>Comanda</em> para o garçom, <em>Entregador</em> para o motoboy e <em>Gestor</em> para o dono acompanhar a loja.',
          '<strong>Loja virtual</strong>: o site de pedidos da sua loja, que também cai no mesmo sistema.',
        ],
        dica: 'Comece pelo painel. Com produtos e equipe cadastrados, o caixa e os apps já funcionam.',
      },
      {
        id: 'dados-loja', titulo: 'Preencher os dados da loja', tempo: 3, quem: ['dono'],
        onde: 'Painel › Configurações › Dados da Loja',
        intro: 'Os dados da loja aparecem no cupom, na loja virtual e nos apps.',
        passos: [
          'Entre no painel com o seu usuário de dono.',
          'No menu da esquerda, abra <strong>Configurações › Dados da Loja</strong>.',
          'Preencha nome, endereço, telefone e horário de funcionamento.',
          'Clique em salvar.',
        ],
        dica: 'Se você tem mais de um endereço, cadastre cada um em <strong>Configurações › Unidades Físicas</strong>.',
      },
      {
        id: 'logo-cores', titulo: 'Colocar sua logo e suas cores', tempo: 2, quem: ['dono'],
        onde: 'Painel › Loja Virtual › Aparência e Cores',
        intro: 'A logo e as cores escolhidas aqui aparecem na loja virtual e nos apps Comanda, Entregador e Gestor.',
        passos: [
          'Abra <strong>Loja Virtual › Aparência e Cores</strong>.',
          'Envie a logo da loja. Uma imagem quadrada fica melhor.',
          'Escolha a cor principal e a cor dos botões. A prévia ao lado mostra como fica.',
          'Salve. Os apps pegam as cores novas na próxima vez que abrirem.',
        ],
        dica: 'Se a loja não tiver logo, os apps mostram as iniciais do nome da loja.',
      },
      {
        id: 'equipe', titulo: 'Cadastrar a equipe e o que cada um pode fazer', tempo: 4, quem: ['dono'],
        onde: 'Painel › Configurações › Usuários e Cargos e Permissões',
        intro: 'Cada pessoa entra com o próprio usuário. O cargo decide o que ela pode ver e mexer.',
        passos: [
          'Abra <strong>Configurações › Cargos e Permissões</strong> e crie os cargos da loja, por exemplo <em>Gerente</em>, <em>Caixa</em>, <em>Garçom</em> e <em>Entregador</em>.',
          'Em cada cargo, marque só o que a pessoa precisa. Um caixa não precisa ver o financeiro, por exemplo.',
          'Abra <strong>Configurações › Usuários</strong> e cadastre cada funcionário com nome, e-mail e senha.',
          'Escolha o cargo de cada um e salve.',
        ],
        cuidado: 'Não use o mesmo usuário para várias pessoas. Assim você sabe quem vendeu, quem cancelou e quem mexeu no caixa.',
      },
      {
        id: 'instalar-caixa', titulo: 'Instalar o caixa no computador', tempo: 5, quem: ['dono', 'caixa'],
        onde: 'Site › Downloads e Painel › Financeiro › Caixas do PDV',
        intro: 'Cada computador de caixa precisa de um cadastro no painel e de um token para se ligar à loja.',
        passos: [
          'No painel, abra <strong>Financeiro › Caixas do PDV</strong> e clique em <strong>Cadastrar Novo Terminal de Caixa</strong>.',
          'Dê um nome (por exemplo <em>Caixa 1</em>) e salve. O painel cria um <strong>Token de Conexão</strong> no formato <em>CX-XXXX-XXXX</em>.',
          'No computador do caixa, baixe o instalador na página <a href="/downloads">Downloads</a> e siga os passos da tela.',
          'Abra o Azun PDV, clique em <strong>Abrir Caixa</strong> e cole o token em <strong>Vincular Token do Caixa</strong>.',
          'Clique em <strong>Validar e Vincular Token</strong>. Pronto, o caixa já baixa os produtos e a equipe.',
        ],
        dica: 'Trocou de computador? No painel, use <strong>Desvincular PC</strong> ou <strong>Regerar Token</strong> e vincule de novo no computador novo.',
        cuidado: 'Em loja com nota fiscal, cada caixa usa uma série de NFC-e diferente (Caixa 1 usa série 1, Caixa 2 usa série 2). Não repita a série.',
      },
      {
        id: 'instalar-apps', titulo: 'Instalar os apps no celular', tempo: 3, quem: ['dono', 'garcom', 'entregador'],
        onde: 'Site › Downloads › Apps Android',
        intro: 'Os apps são para Android e não ficam na Play Store. Você baixa direto do site.',
        passos: [
          'No celular, abra <a href="/downloads#android">azuntecnologia.com.br/downloads</a>, ou aponte a câmera para o QR Code da página no computador.',
          'Baixe o app: <strong>Comanda</strong> (garçom), <strong>Entregador</strong> (motoboy) ou <strong>Gestor</strong> (dono).',
          'Toque no arquivo baixado e autorize a instalação quando o celular pedir.',
          'Abra o app e, em <strong>Identificar Loja &amp; Servidor</strong>, informe o número ou o nome da sua loja.',
          'Entre com o e-mail e a senha que o dono cadastrou para você.',
        ],
        dica: 'Se o celular bloquear a instalação, procure por <em>Instalar apps desconhecidos</em> nas configurações e libere para o navegador.',
      },
    ],
  },

  {
    id: 'produtos', titulo: 'Produtos e estoque', icone: 'package',
    resumo: 'Cadastrar o que você vende, montar adicionais e manter o estoque certo.',
    aulas: [
      {
        id: 'cadastrar-produto', titulo: 'Cadastrar um produto', tempo: 5, quem: ['dono', 'estoque'],
        onde: 'Painel › Produtos e Estoque › Produtos › novo produto',
        intro: 'Um produto bem cadastrado vende no caixa, na comanda, no iFood e na loja virtual ao mesmo tempo.',
        passos: [
          'Abra <strong>Produtos e Estoque › Produtos</strong> e clique para cadastrar um novo.',
          'Em <strong>O que você está cadastrando?</strong>, escolha: <em>Produto Físico</em> (revenda), <em>Misto</em> (feito na loja, como um lanche) ou <em>Matéria Prima</em> (só para uso interno).',
          'Preencha o <strong>Nome do Produto</strong>, a <strong>Categoria</strong> e o <strong>Código de Barras</strong>, se tiver.',
          'Informe o preço de venda e o custo. O sistema mostra a <strong>Margem de Lucro</strong> e o lucro previsto.',
          'Informe o estoque atual e o <strong>Alerta de Estoque Mínimo</strong>.',
          'Coloque a foto em <strong>Imagem Principal</strong> e salve.',
        ],
        dica: 'Use o código de barras da embalagem. Assim o caixa acha o produto só passando o leitor.',
      },
      {
        id: 'adicionais', titulo: 'Adicionais e opções (sabores, tamanhos, extras)', tempo: 4, quem: ['dono', 'estoque'],
        onde: 'Painel › Produtos › editar produto › Complementos',
        intro: 'Grupos de opções deixam o cliente escolher, por exemplo, o ponto da carne ou os extras do lanche.',
        passos: [
          'Abra o produto e vá até a parte de complementos (grupos de personalização).',
          'Crie um grupo, por exemplo <em>Adicionais</em>.',
          'Defina <strong>Mín. Opções</strong> e <strong>Máx. Opções</strong>. Com mínimo 1, o cliente é obrigado a escolher.',
          'Adicione os itens do grupo e o <strong>preço adicional</strong> de cada um (zero se for grátis).',
          'Se quiser, limite cada item com <strong>MÍN. DESTE ITEM</strong> e <strong>MÁX. DESTE ITEM</strong> (por exemplo, no máximo 2 de bacon).',
        ],
        dica: 'Os mesmos grupos aparecem no caixa, na comanda do garçom e na loja virtual.',
      },
      {
        id: 'receita', titulo: 'Receita e insumos (ficha técnica)', tempo: 4, quem: ['dono', 'estoque'],
        onde: 'Painel › Produtos › editar produto › Receita / Insumos',
        intro: 'Na ficha técnica você diz o que vai em cada produto. A cada venda, o sistema baixa os ingredientes do estoque.',
        passos: [
          'Cadastre os ingredientes como <em>Matéria Prima</em>, com a unidade em que você compra (quilo, litro, pacote).',
          'Abra o produto vendido (do tipo <em>Misto</em>) e vá em <strong>Receita / Insumos</strong>.',
          'Clique em <strong>Adicionar Ingrediente</strong>, escolha o insumo e a quantidade usada.',
          'Salve. O custo do produto passa a ser calculado pelos ingredientes.',
        ],
        dica: 'Faz produção antes de vender, como um bolo inteiro? Use <strong>Fabricar Item</strong> para baixar os ingredientes e somar o produto pronto ao estoque.',
      },
      {
        id: 'ajustar-estoque', titulo: 'Ajustar o estoque e ver o histórico', tempo: 3, quem: ['dono', 'estoque'],
        onde: 'Painel › Produtos › editar produto › Histórico Estoque',
        intro: 'Toda mudança de estoque fica registrada: venda, entrada de nota e ajuste manual.',
        passos: [
          'Abra o produto e altere a quantidade em estoque.',
          'O sistema pede para você <strong>justificar a alteração manual</strong>, por exemplo <em>Contagem do mês</em> ou <em>Produto quebrado</em>.',
          'Salve. Em <strong>Histórico Estoque</strong> você vê cada entrada e saída, com data e motivo.',
        ],
        dica: 'Pelo app Gestor você também ajusta estoque e preço direto do celular.',
      },
      {
        id: 'entrada-nota', titulo: 'Dar entrada na nota do fornecedor (XML)', tempo: 5, quem: ['dono', 'estoque', 'fiscal'],
        onde: 'Painel › Produtos e Estoque › Entrada de Notas (XML)',
        intro: 'Com o XML da nota de compra, o estoque e o custo dos produtos entram sozinhos, sem digitar item por item.',
        passos: [
          'Peça o arquivo XML da nota ao fornecedor (ele vem por e-mail junto com o PDF).',
          'Abra <strong>Entrada de Notas (XML)</strong> e envie o arquivo.',
          'Confira o fornecedor e os itens. Os produtos que o sistema já conhece vêm ligados sozinhos.',
          'Nos itens sem ligação, escolha qual produto seu é aquele item, ou marque para não lançar.',
          'Ajuste o <strong>fator de conversão</strong> quando a compra vem em caixa: uma caixa com 12 unidades tem fator 12.',
          'Clique para lançar. O estoque soma e o custo do produto é atualizado.',
        ],
        dica: 'Na próxima nota do mesmo fornecedor, o sistema lembra as ligações que você fez.',
        cuidado: 'Confira o fator antes de lançar. Fator errado multiplica o estoque errado.',
      },
      {
        id: 'fornecedores', titulo: 'Cadastrar fornecedores', tempo: 2, quem: ['dono', 'estoque'],
        onde: 'Painel › Produtos e Estoque › Fornecedores',
        intro: 'Com o fornecedor cadastrado, você sabe de quem compra cada produto e lança contas a pagar para ele.',
        passos: [
          'Abra <strong>Fornecedores</strong> e cadastre nome, CNPJ e contato.',
          'No produto, escolha o fornecedor.',
          'Quando você lança uma nota XML, o fornecedor da nota é cadastrado sozinho se ainda não existir.',
        ],
      },
    ],
  },

  {
    id: 'caixa', titulo: 'Caixa (PDV no computador)', icone: 'monitor',
    resumo: 'Abrir o caixa, vender, dar troco, sangria e fechar o turno.',
    aulas: [
      {
        id: 'abrir-caixa', titulo: 'Abrir o caixa', tempo: 2, quem: ['caixa', 'dono'],
        onde: 'Azun PDV › Abrir Caixa',
        intro: 'Todo turno começa abrindo o caixa com o dinheiro de troco que está na gaveta.',
        passos: [
          'Abra o Azun PDV e entre com o seu usuário.',
          'Clique em <strong>Abrir Caixa</strong>.',
          'Conte o dinheiro da gaveta e informe o <strong>Fundo de Troco (Saldo Inicial)</strong>.',
          'Confirme. O caixa está pronto para vender.',
        ],
        dica: 'Vai sair do caixa por um tempo? Aperte ' + K('F12') + ' para trocar de operador ou bloquear o caixa.',
      },
      {
        id: 'vender', titulo: 'Fazer uma venda', tempo: 4, quem: ['caixa'],
        onde: 'Azun PDV › aba Caixa / Venda',
        intro: 'A venda tem três partes: colocar os produtos, receber e entregar o cupom.',
        passos: [
          'Passe o código de barras no leitor. Sem leitor, aperte ' + K('F4') + ', digite o nome do produto e aperte ' + K('Enter') + '.',
          'Para mudar a quantidade, use os botões <strong>+</strong> e <strong>−</strong> do carrinho.',
          'Com tudo no carrinho, aperte ' + K('F2') + ' para ir ao pagamento.',
          'Escolha a forma de pagamento: dinheiro, Pix, crédito, débito ou outra. Em dinheiro, digite o valor recebido e o sistema mostra o troco.',
          'Pode dividir: parte no Pix e parte no cartão, por exemplo.',
          'Confirme com ' + K('Enter') + '. O cupom é impresso e o caixa já fica livre para a próxima venda.',
        ],
        dica: 'Errou um item? Remova pelo <strong>X</strong> do carrinho. Quer começar de novo? ' + K('F9') + ' limpa a venda.',
      },
      {
        id: 'cpf-cliente', titulo: 'CPF na nota e cliente da venda', tempo: 2, quem: ['caixa'],
        onde: 'Azun PDV › F3 e Ctrl+F3',
        intro: 'O CPF sai na nota fiscal. O cliente da venda serve para crediário (fiado) e histórico de compras.',
        passos: [
          'Antes de finalizar, aperte ' + K('F3') + ' e digite o CPF ou CNPJ que o cliente pediu na nota.',
          'Para vender no crediário ou receber uma parcela, aperte ' + K('Ctrl') + ' + ' + K('F3') + ' e busque o cliente.',
          'Continue a venda normalmente com ' + K('F2') + '.',
        ],
      },
      {
        id: 'sangria', titulo: 'Suprimento e sangria', tempo: 2, quem: ['caixa', 'dono'],
        onde: 'Azun PDV › F7 e F8',
        intro: 'Suprimento é dinheiro que entra na gaveta (mais troco). Sangria é dinheiro que sai (levar para o cofre, pagar algo).',
        passos: [
          'Para colocar dinheiro na gaveta, aperte ' + K('F7') + ' (Suprimento).',
          'Para tirar dinheiro da gaveta, aperte ' + K('F8') + ' (Sangria).',
          'Digite o valor e o motivo, por exemplo <em>Troco extra</em> ou <em>Pagamento do gás</em>, e confirme.',
        ],
        cuidado: 'Toda saída de dinheiro da gaveta tem que virar sangria. Senão, o caixa fecha faltando.',
      },
      {
        id: 'cancelar', titulo: 'Cancelar uma venda ou uma nota', tempo: 3, quem: ['caixa', 'dono', 'fiscal'],
        onde: 'Azun PDV › F9 e Ctrl+F9',
        intro: 'Antes de pagar, cancelar é só limpar o carrinho. Depois de pago, a nota tem que ser cancelada na SEFAZ.',
        passos: [
          'Venda ainda não paga: aperte ' + K('F9') + ' para limpar o carrinho.',
          'Venda já paga: aperte ' + K('Ctrl') + ' + ' + K('F9') + ' para abrir as vendas do dia.',
          'Ache a venda, escolha cancelar e escreva o motivo (a SEFAZ exige pelo menos 15 letras).',
          'O sistema cancela a NFC-e e devolve os produtos ao estoque.',
        ],
        cuidado: 'Na maioria dos estados, a NFC-e só pode ser cancelada até 30 minutos depois de emitida. Passou do prazo? Fale com o contador.',
      },
      {
        id: 'fechar-caixa', titulo: 'Fechar o caixa no fim do turno', tempo: 3, quem: ['caixa', 'dono'],
        onde: 'Azun PDV › Encerrar Turno (Fechar Caixa)',
        intro: 'No fechamento você conta a gaveta e o sistema compara com o que ele registrou.',
        passos: [
          'Clique em <strong>Encerrar Turno (Fechar Caixa)</strong>.',
          'Conte todo o dinheiro da gaveta e digite em <strong>Valor Contado no Fechamento</strong>.',
          'Confirme. O sistema imprime o relatório do turno com as vendas por forma de pagamento.',
          'O dono vê no painel (e no app Gestor) se o caixa bateu, sobrou ou faltou.',
        ],
        dica: 'Conte o dinheiro antes de olhar o valor do sistema. Assim a conferência é honesta.',
      },
      {
        id: 'sem-internet', titulo: 'Quando a internet cai', tempo: 2, quem: ['caixa', 'dono'],
        onde: 'Azun PDV › indicador no topo',
        intro: 'O caixa foi feito para não parar. Sem internet, ele continua vendendo e guarda tudo para enviar depois.',
        passos: [
          'Continue vendendo normalmente. O topo do caixa mostra <strong>Offline</strong> e quantas vendas estão na fila.',
          'As notas fiscais ficam guardadas e são enviadas à SEFAZ quando a internet volta.',
          'Quando a internet volta, o caixa envia a fila sozinho. O aviso <strong>Fila</strong> volta para zero.',
        ],
        cuidado: 'Não desinstale nem formate o computador com vendas na fila. Espere a fila zerar.',
      },
      {
        id: 'atalhos', titulo: 'Todas as teclas de atalho do caixa', tempo: 2, quem: ['caixa'],
        onde: 'Azun PDV › F1',
        intro: 'Com as teclas, a venda sai sem tirar a mão do teclado. Aperte F1 a qualquer hora para ver a lista.',
        tabela: [
          ['F1', 'Ajuda e lista de atalhos'],
          ['F2', 'Finalizar venda e ir ao pagamento'],
          ['F3', 'CPF ou CNPJ na nota'],
          ['Ctrl + F3', 'Cliente da venda, crediário e receber parcelas'],
          ['F4', 'Buscar produto ou usar o leitor'],
          ['F5', 'Mapa de mesas e salão'],
          ['F6', 'Agenda, entregas e despacho'],
          ['F7', 'Suprimento (entrada de troco)'],
          ['F8', 'Sangria (retirada de dinheiro)'],
          ['F9', 'Limpar a venda atual'],
          ['Ctrl + F9', 'Vendas do dia e cancelar NFC-e'],
          ['F10', 'Configurações, impressora e balança'],
          ['F11', 'Tela cheia'],
          ['F12', 'Trocar operador ou bloquear o caixa'],
        ],
        dica: 'As teclas podem ser trocadas em F1 › Configurar Teclas de Atalho.',
      },
      {
        id: 'caixa-navegador', titulo: 'Caixa pelo navegador', tempo: 2, quem: ['caixa', 'dono'],
        onde: 'Painel › Vendas › Frente de Caixa (PDV)',
        intro: 'Sem o caixa instalado, dá para vender pelo próprio painel, no navegador. Precisa de internet.',
        passos: [
          'Abra <strong>Vendas › Frente de Caixa (PDV)</strong>.',
          'Abra o turno e venda como no caixa do computador: ' + K('F4') + ' busca, ' + K('F2') + ' paga, ' + K('F3') + ' CPF.',
          'No navegador, ' + K('F6') + ' abre o histórico de vendas e ' + K('F10') + ' as configurações.',
        ],
        cuidado: 'Para a loja que não pode parar, use o caixa instalado. O do navegador para quando a internet cai.',
      },
    ],
  },

  {
    id: 'mesas', titulo: 'Mesas e comanda', icone: 'utensils',
    resumo: 'Salão, garçom no celular e fechamento da conta.',
    aulas: [
      {
        id: 'cadastrar-mesas', titulo: 'Cadastrar as mesas', tempo: 2, quem: ['dono'],
        onde: 'Painel › Configurações › Mesas',
        intro: 'Cada mesa cadastrada aparece no app do garçom e no mapa do salão do caixa.',
        passos: [
          'Abra <strong>Configurações › Mesas</strong>.',
          'Cadastre cada mesa com um nome ou número em <strong>Identificação</strong>.',
          'Clique em <strong>Salvar Mesa</strong>.',
          'Se quiser, gere o <strong>QR Code de autoatendimento</strong> da mesa e imprima para o cliente pedir pelo celular.',
        ],
      },
      {
        id: 'app-comanda', titulo: 'Lançar pedido pelo app Comanda', tempo: 4, quem: ['garcom'],
        onde: 'App Comanda › Mesas',
        intro: 'O garçom anota o pedido no celular e ele cai direto na cozinha e no caixa.',
        passos: [
          'Entre no app e toque em <strong>Entrar no Salão</strong>.',
          'Toque na mesa. Mesa livre abre uma comanda nova.',
          'Toque para adicionar itens e escolha os produtos no catálogo. Se o produto tiver adicionais, escolha as opções.',
          'Confira na revisão e envie. O pedido sai na impressora da cozinha.',
          'Para cliente sem mesa (balcão, viagem), use <strong>Comanda avulsa</strong>.',
        ],
        dica: 'Duas mesas juntas? Use <strong>Juntar mesas</strong> para virar uma conta só.',
      },
      {
        id: 'fechar-mesa', titulo: 'Fechar a conta da mesa', tempo: 3, quem: ['caixa', 'garcom'],
        onde: 'Azun PDV › F5 Mesas e Salão',
        intro: 'A conta da mesa é recebida no caixa, com todos os itens que o garçom lançou.',
        passos: [
          'No caixa, aperte ' + K('F5') + ' para abrir o mapa de mesas.',
          'Toque na mesa ocupada. Os itens dela vão para o carrinho.',
          'Receba com ' + K('F2') + ', como numa venda normal. Dá para dividir a conta em várias formas de pagamento.',
          'Ao confirmar, a mesa volta a ficar livre no app do garçom.',
        ],
      },
    ],
  },

  {
    id: 'entregas', titulo: 'Pedidos, iFood e entregas', icone: 'bike',
    resumo: 'Receber pedidos de todos os canais e despachar para o motoboy.',
    aulas: [
      {
        id: 'pedidos', titulo: 'Acompanhar os pedidos', tempo: 3, quem: ['dono', 'caixa'],
        onde: 'Painel › Vendas › Pedidos',
        intro: 'Pedidos da loja virtual, do iFood e do telefone ficam todos numa lista só.',
        passos: [
          'Abra <strong>Vendas › Pedidos</strong>. Os novos aparecem em cima.',
          'Abra o pedido para ver itens, endereço, forma de pagamento e observações.',
          'Mude o status conforme anda: em preparo, pronto, saiu para entrega, entregue.',
          'Pedido por telefone? Use <strong>Vendas › Novo pedido</strong> para lançar na mão.',
        ],
        dica: 'Pedido pago em dinheiro ou Pix na entrega só emite nota quando o pagamento é confirmado.',
      },
      {
        id: 'ifood', titulo: 'Pedidos do iFood', tempo: 2, quem: ['dono', 'caixa'],
        onde: 'Painel › Vendas › iFood',
        intro: 'Com o iFood ligado, os pedidos entram direto na Azun, sem digitar de novo.',
        passos: [
          'Abra <strong>Vendas › iFood</strong> e ligue a sua loja do iFood (a equipe Azun ajuda na primeira vez).',
          'Os pedidos do iFood passam a aparecer junto com os outros pedidos.',
          'O estoque baixa e a cozinha recebe o pedido como qualquer outro.',
        ],
      },
      {
        id: 'despachar', titulo: 'Despachar para o entregador', tempo: 3, quem: ['dono', 'caixa'],
        onde: 'Painel › Vendas › Mapa de Entregas e Azun PDV › F6',
        intro: 'O mapa mostra os pedidos para entregar e onde está cada motoboy, em tempo real.',
        passos: [
          'Abra <strong>Vendas › Mapa de Entregas</strong> (ou ' + K('F6') + ' no caixa).',
          'Veja os pedidos prontos e os entregadores livres.',
          'Atribua o pedido a um entregador, ou deixe na fila para o primeiro que pegar pelo app.',
          'Acompanhe no mapa até a entrega.',
        ],
      },
      {
        id: 'app-entregador', titulo: 'Usar o app Entregador', tempo: 4, quem: ['entregador'],
        onde: 'App Entregador',
        intro: 'O motoboy vê as entregas dele, a rota até o cliente e finaliza com o código do cliente.',
        passos: [
          'Entre no app. Em <strong>Fila</strong> ficam os pedidos esperando entregador; em <strong>Minhas</strong>, os seus.',
          'Pegue um pedido da fila, ou receba o que a loja mandou para você.',
          'Abra o mapa da rota e toque em <strong>Navegar até o cliente</strong>. O mapa vira 3D e mostra a próxima curva.',
          'Se preferir, abra a rota no Google Maps ou no Waze pelos botões do mapa.',
          'Na casa do cliente, peça o <strong>PIN de 4 números</strong> que ele recebeu e digite para finalizar a entrega.',
        ],
        dica: 'Deixe o GPS ligado durante a entrega. É assim que a loja vê você no mapa.',
      },
    ],
  },

  {
    id: 'financeiro', titulo: 'Financeiro', icone: 'wallet',
    resumo: 'Quanto vendeu, quanto lucrou, contas e fiado.',
    aulas: [
      {
        id: 'relatorios', titulo: 'Ver quanto a loja vendeu', tempo: 3, quem: ['dono'],
        onde: 'Painel › Financeiro › Relatórios de Vendas e Flash de Caixa',
        intro: 'Os relatórios mostram as vendas por dia, por produto e por forma de pagamento.',
        passos: [
          'Abra <strong>Financeiro › Relatórios de Vendas</strong> e escolha o período.',
          'Veja o total vendido, o ticket médio e os produtos que mais saem.',
          'Em <strong>Flash de Caixa</strong>, veja o resumo rápido do dia: quanto entrou em dinheiro, Pix e cartão.',
        ],
        dica: 'No celular, o app Gestor mostra o vendido de hoje logo na tela inicial.',
      },
      {
        id: 'conferir-caixas', titulo: 'Conferir os turnos de caixa', tempo: 2, quem: ['dono'],
        onde: 'Painel › Financeiro › Caixas do PDV',
        intro: 'Aqui você vê cada turno aberto e fechado, quem operou e se o dinheiro bateu.',
        passos: [
          'Abra <strong>Financeiro › Caixas do PDV</strong>.',
          'Veja os caixas cadastrados e o histórico de turnos.',
          'Compare o valor que o sistema esperava com o valor contado no fechamento.',
        ],
      },
      {
        id: 'contas', titulo: 'Contas a pagar e a receber', tempo: 4, quem: ['dono'],
        onde: 'Painel › Financeiro › Contas a Pagar e Receber',
        intro: 'Lance aluguel, fornecedores, salários e tudo que entra e sai, para saber o resultado do mês.',
        passos: [
          'Abra <strong>Contas a Pagar e Receber</strong>.',
          'Lance uma despesa ou receita com descrição, categoria, valor e vencimento.',
          'Quando pagar ou receber, dê baixa na conta.',
          'Acompanhe no topo: o que vence hoje, o que está vencido e o <strong>resultado do período</strong>.',
        ],
        dica: 'As vendas pagas no caixa entram sozinhas como receita. Você só lança o que é de fora.',
      },
      {
        id: 'crediario', titulo: 'Crediário (venda no fiado)', tempo: 4, quem: ['dono', 'caixa'],
        onde: 'Painel › Financeiro › Crediário e Azun PDV › Ctrl+F3',
        intro: 'O crediário deixa o cliente de confiança comprar agora e pagar depois, com limite e controle de parcelas.',
        passos: [
          'No painel, abra <strong>Crediário</strong> e escolha o cliente (ele precisa estar em <em>Cadastro de clientes</em>).',
          'Clique em <strong>Liberar crediário</strong> e defina o <strong>limite de crédito</strong>.',
          'Se quiser, defina juros ao mês, multa e dias de carência.',
          'No caixa, aperte ' + K('Ctrl') + ' + ' + K('F3') + ', escolha o cliente e finalize com a forma de pagamento crediário.',
          'Quando o cliente vier pagar, use ' + K('Ctrl') + ' + ' + K('F3') + ' de novo e receba as parcelas em aberto.',
        ],
        cuidado: 'Acima do limite, o sistema bloqueia a venda no fiado. Para mudar o limite, use <strong>Ajustar limite</strong> e escreva o motivo.',
      },
    ],
  },

  {
    id: 'fiscal', titulo: 'Notas fiscais', icone: 'receipt',
    resumo: 'Configurar a nota, emitir, cancelar e mandar tudo para o contador.',
    aulas: [
      {
        id: 'config-fiscal', titulo: 'Configurar a nota fiscal (NFC-e)', tempo: 5, quem: ['dono', 'fiscal'],
        onde: 'Painel › Fiscal › Configuração Fiscal',
        intro: 'Para emitir nota, o sistema precisa dos dados da empresa, do certificado digital e do código CSC da SEFAZ.',
        passos: [
          'Abra <strong>Fiscal › Configuração Fiscal</strong>.',
          'Preencha os dados da empresa: razão social, CNPJ, inscrição estadual, endereço e <strong>Regime Tributário</strong> (Simples Nacional, Lucro Presumido ou Lucro Real).',
          'Envie o certificado digital A1 (arquivo .pfx) e digite a <strong>Senha do Certificado</strong>.',
          'Informe o <strong>CSC</strong> e o <strong>ID Token CSC</strong>. O contador consegue esses dois no site da SEFAZ.',
          'Salve e faça uma venda de teste.',
        ],
        cuidado: 'O certificado A1 vence todo ano. Renove antes do vencimento, ou o caixa para de emitir nota.',
      },
      {
        id: 'impostos', titulo: 'Impostos dos produtos e tipos de venda', tempo: 4, quem: ['fiscal', 'dono'],
        onde: 'Painel › Fiscal › Impostos dos Produtos e Tipos de Venda',
        intro: 'Em vez de configurar imposto produto por produto, você cria regras e aplica em vários de uma vez.',
        passos: [
          'Em <strong>Impostos dos Produtos</strong>, crie as regras de ICMS, PIS, COFINS e IBS/CBS que o seu contador indicar.',
          'No cadastro de cada produto, escolha a regra e confira o NCM.',
          'Em <strong>Tipos de Venda</strong>, ajuste as operações (venda normal, para fora do estado, devolução).',
          'Use <strong>Consulta de Códigos</strong> para achar o NCM ou o CFOP certo.',
        ],
        dica: 'O sistema já está pronto para a reforma tributária, com os campos de IBS e CBS.',
      },
      {
        id: 'finalizadoras', titulo: 'Formas de pagamento e séries', tempo: 2, quem: ['fiscal', 'dono'],
        onde: 'Painel › Fiscal › Finalizadoras e Séries',
        intro: 'Finalizadoras são as formas de pagamento que aparecem no caixa. Séries são a numeração das notas.',
        passos: [
          'Em <strong>Finalizadoras</strong>, ative as formas que a loja aceita e ligue cada uma ao código da SEFAZ.',
          'Em <strong>Séries</strong>, confira que cada caixa usa uma série própria.',
        ],
      },
      {
        id: 'notas-emitidas', titulo: 'Consultar, reimprimir e cancelar notas', tempo: 3, quem: ['fiscal', 'dono', 'caixa'],
        onde: 'Painel › Fiscal › Notas Emitidas',
        intro: 'Toda nota emitida fica aqui, com o status da SEFAZ.',
        passos: [
          'Abra <strong>Notas Emitidas</strong> e filtre por data ou número.',
          'Abra a nota para ver o cupom, baixar o XML ou reimprimir.',
          'Para cancelar, use a opção de cancelamento e escreva o motivo.',
          'Nota de valor alto ou para empresa? Use <strong>Emitir NF-e</strong> (modelo 55).',
        ],
      },
      {
        id: 'contador', titulo: 'Mandar as notas para o contador', tempo: 2, quem: ['fiscal', 'dono'],
        onde: 'Painel › Fiscal › Exportar para o Contador',
        intro: 'Todo mês, o contador precisa dos XML das notas. Aqui sai tudo num arquivo só.',
        passos: [
          'Abra <strong>Exportar para o Contador</strong>.',
          'Escolha <strong>Mensal</strong> ou <strong>Anual</strong> e o período.',
          'Leia os <strong>pontos a conferir antes de enviar</strong>, se aparecerem.',
          'Clique em <strong>Baixar pacote (.zip)</strong> e mande o arquivo para o contador.',
        ],
      },
    ],
  },

  {
    id: 'gestor', titulo: 'App Gestor (o dono no celular)', icone: 'smartphone',
    resumo: 'Acompanhar a loja de longe e resolver o dia a dia pelo celular.',
    aulas: [
      {
        id: 'gestor-inicio', titulo: 'Acompanhar o dia pela tela Início', tempo: 2, quem: ['dono'],
        onde: 'App Gestor › Início',
        intro: 'A primeira tela mostra como a loja está agora. Os números se atualizam sozinhos a cada 30 segundos.',
        passos: [
          'Em <strong>Vendido hoje</strong>: total, número de vendas e ticket médio.',
          'Em <strong>Agora na loja</strong>: se o caixa está aberto, mesas ocupadas, pedidos novos e entregas na rua.',
          'Em <strong>Últimas vendas do caixa</strong>: as vendas mais recentes, com a forma de pagamento.',
          'Os botões grandes levam direto para vender, mesas, entrada de nota, produtos e equipe.',
        ],
      },
      {
        id: 'gestor-equipe', titulo: 'Acompanhar a equipe', tempo: 2, quem: ['dono'],
        onde: 'App Gestor › Equipe',
        intro: 'Veja quem está trabalhando e como está cada um.',
        passos: [
          '<strong>Caixas</strong>: quem está com o caixa aberto e, nos fechados hoje, se bateu, sobrou ou faltou.',
          '<strong>Atendentes</strong>: quanto cada um vendeu hoje e as mesas que ainda tem abertas.',
          '<strong>Entregadores</strong>: quem está na rua e quem está livre.',
          '<strong>Todos</strong>: a equipe cadastrada.',
        ],
      },
      {
        id: 'gestor-produtos', titulo: 'Mudar preço, estoque e nota pelo celular', tempo: 3, quem: ['dono', 'estoque'],
        onde: 'App Gestor › Mais › Produtos e Entrada de nota',
        intro: 'Dá para resolver o dia a dia do estoque sem ir ao computador.',
        passos: [
          'Em <strong>Produtos</strong>, busque o produto e toque nele para mudar nome, preço, custo, estoque ou tirar de venda.',
          'Use o filtro <strong>Estoque baixo</strong> para ver o que precisa comprar.',
          'Em <strong>Entrada de nota</strong>, escolha o XML do fornecedor no celular, ligue os itens e toque em <strong>Lançar nota no estoque</strong>.',
          'Precisa vender? <strong>Venda no balcão</strong> abre o catálogo direto.',
        ],
        dica: 'Produto novo, com foto e categoria, continua sendo cadastrado no painel.',
      },
    ],
  },

  {
    id: 'online', titulo: 'Loja virtual e atendimento', icone: 'store',
    resumo: 'Vender pela internet e atender pelo WhatsApp.',
    aulas: [
      {
        id: 'loja-virtual', titulo: 'Preparar a loja virtual', tempo: 4, quem: ['dono'],
        onde: 'Painel › Loja Virtual',
        intro: 'A loja virtual usa os mesmos produtos do caixa. Falta só ajustar entrega e pagamento.',
        passos: [
          'Em <strong>Aparência e Cores</strong>, coloque a logo, as cores e os banners.',
          'Em <strong>Frete e Entrega</strong>, defina o valor do frete, o frete grátis acima de um valor e se aceita retirada na loja.',
          'Em <strong>Desconto no Pix</strong>, dê um desconto para quem paga no Pix, se quiser.',
          'Em <strong>Integrações › Meios de Pagamento</strong>, ligue a conta que recebe os pagamentos online.',
          'Se tiver um endereço próprio (www.sualoja.com.br), configure em <strong>Domínio Próprio</strong>.',
        ],
      },
      {
        id: 'whatsapp', titulo: 'Atender pelo WhatsApp', tempo: 3, quem: ['dono'],
        onde: 'Painel › Atendimento',
        intro: 'As conversas do WhatsApp da loja ficam no painel, junto com os pedidos e os clientes.',
        passos: [
          'Em <strong>Atendimento › WhatsApp</strong>, responda os clientes pelo computador.',
          'Em <strong>Respostas Rápidas</strong>, salve as respostas que você manda toda hora (horário, cardápio, Pix).',
          'Em <strong>Kanban / CRM</strong>, organize os contatos por etapa, como <em>novo</em>, <em>negociando</em> e <em>cliente</em>.',
          'Em <strong>Campanhas</strong>, mande avisos e promoções para a sua lista de clientes.',
        ],
      },
    ],
  },
];
