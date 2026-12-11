# Lucent — teste real dos widgets

1. Extraia todo o ZIP em uma pasta local gravavel. Nao execute de dentro do ZIP.
2. Feche qualquer Lucent que ja esteja aberto pelo menu da bandeja.
3. Execute Iniciar-Teste.cmd. O Microsoft Edge WebView2 Runtime deve estar instalado.
4. O banco de dados fica em perfil-teste, separado do Lucent atual. O cache e o armazenamento do WebView ficam em %LOCALAPPDATA%\com.helrissonr.lucent.widgettest, com identificador diferente da instalacao habitual. Os caminhos reais de aplicativos do Windows permanecem disponiveis para a busca. A inicializacao automatica e a atualizacao estao desativadas nesta compilacao. O executavel direto exige o ambiente preparado pelo iniciador.
5. O perfil inicial usa portugues e mantem a barra nativa do Windows. Os widgets novos continuam opcionais no catalogo; adicione Noticias e Captura de camera IP por la.

Verifique:
- Storage: compare livre/total com o Explorador. Abra o monitor para conferir as unidades fixas.
- Busca: pesquise um app instalado, altere rapidamente o texto, apague, acrescente espacos e abra o resultado. Confira tambem um caminho de pasta.
- Dispositivos: confira Wi-Fi/Bluetooth. Alterar radios interrompe conexoes reais. Ejete somente uma unidade USB descartavel e sem arquivos abertos.
- Noticias: escolha Todos os seis temas e clique Atualizar. Tecnologia (Tecnoblog), Concursos (Noticias Concursos), IA (Olhar Digital), Carros (Motor1 Brasil), Motos (Motonline), Cinema e streaming (Olhar Digital). O tema escolhido fica salvo. A opcao JSON Feed personalizado continua disponivel; exige HTTPS/CORS. Os feeds de temas sao carregados diretamente pelo Lucent, manualmente, sem depender de CORS. Fontes podem ficar temporariamente indisponiveis; o widget mostra os resultados das demais. Confira sempre o edital oficial de concursos.
- Noticias expandido: clique no widget; confira a altura da area util no monitor atual. Clique numa manchete para abrir o leitor ao lado, com imagem da fonte quando disponivel ou ilustracao do tema. No botao de ajustes, altere transparencia, tamanho do texto e lado. O leitor extrai texto publico; fontes bloqueadas/redirecionadas ou sem artigo reconhecivel mantem o conteudo/resumo do feed e oferecem Abrir na fonte. Nao ha iframe, login ou contorno de paywall.
- Dock: fixe um aplicativo e abra outro nao fixado. Confira o divisor automatico, a marca de fixado e o indicador de execucao; o app fixado aberto nao deve duplicar. Confira tambem dock vertical e mais de um monitor.
- Grupos: clique direito no dock > Grupos e estilos de icones. Crie uma categoria, atribua apps pelo menu de cada icone e widgets pelo menu Categoria. Um app nao fixado e fixado no Lucent ao entrar num grupo. Abra a pasta; use clique direito no widget interno para desagrupar, redimensionar ou remover. Excluir a categoria devolve os membros ao dock; confira preservacao de notas/tarefas e temporizadores.
- Icones: confira Original, iOS, HyperOS, OneUI e macOS na galeria e a substituicao por app em seu menu. Sao acabamentos inspirados nos sistemas sobre a arte original, sem pacotes proprietarios. Reinicie e confira persistencia.
- Camera: use uma captura JPEG/PNG HTTPS com certificado valido e CORS, sem credenciais. Sem RTSP/ONVIF, audio, PTZ ou video ao vivo. Nao desative autenticacao nem exponha a camera publicamente para fazer o teste.
- Remova e adicione widgets; reinicie pelo iniciador e confirme que o layout de teste foi preservado.

Para encerrar: menu do Lucent na bandeja > Sair. Se alterar o modo da barra nativa durante o teste, o Lucent usa sua restauracao normal ao sair. Nao force o encerramento como procedimento habitual.

Nao e uma versao assinada ou um instalador. Nao ignore bloqueios de seguranca do Windows; registre a mensagem se ocorrer. Nenhum merge ou release foi realizado. Para voltar ao Lucent atual, feche o teste e abra sua instalacao habitual. A pasta perfil-teste pode ser removida depois de encerrar o aplicativo.

Ao relatar problemas, informe Windows 10/11 e versao, widget, passos, resultado esperado/observado. Nao envie credenciais, URLs privadas de cameras ou dados pessoais.


Atualizacao: conjuntos independentes e perfil preservado
- Removidos somente os textos/contagens Fixados e Abertos; continuam os fundos distintos, o divisor e os indicadores de execucao.
- A barra usa ajuste automatico pelo conteudo: cresce e diminui com apps/widgets, com rolagem quando chega ao limite do monitor. Aparencia > estilo da barra permite retornar explicitamente a largura total. A preferencia antiga fica armazenada; o novo modo automatico atende a solicitacao desta atualizacao.
- Os desenhos da bandeja diminuem para 16 px; a area de clique fica em 24 px.
- Foram removidas as quatro variantes geradas a partir do mesmo desenho. Agora ha colecoes independentes, copiadas dos arquivos dos autores: ColorfulOS (iOS, 37), WhiteSur (macOS, 29), Not OneUI Icons (86) e MonoIcon/Lawnicons (HyperOS monocromatico, 77). Total: 229 arquivos. Cada conjunto mostra sua cobertura. Sem arte correspondente, o app mantem seu icone original sem trocar fundo/formato. Categorias sem arte no conjunto usam simbolos Lucent; sua escolha salva permanece.
- HyperOS usa a biblioteca monocromatica distribuida pelo modulo MonoIcon, nao os icones coloridos stock. Colecoes stock encontradas sem permissao clara de redistribuicao nao foram copiadas. Nao se instala APK, modulo Android, root ou script de terceiros.
- Licencas, creditos, commits/fontes e o arquivo editavel dos assets estao em licencas. Os conjuntos mantem suas licencas individuais; o codigo do Lucent continua com sua licenca existente.
- Para atualizar preservando o perfil, extraia na mesma pasta e mantenha perfil-teste. Este iniciador tambem aceita perfil-local.txt, contendo um caminho absoluto para um perfil de teste JA existente. Se houver ponteiro invalido, ele para; nao cria outro perfil nem redefine dados. A entrega local preparada para este usuario ja aponta ao perfil ativo anterior. O ponteiro local nao e enviado ao GitHub nem contem os dados/configuracoes.
- Feche o Lucent normalmente e execute Iniciar-Teste.cmd. Nenhum processo e encerrado automaticamente. O banco atual nao e substituido pelo perfil-inicial.db. Nao remova a pasta do perfil anterior enquanto o ponteiro a utilizar.

## Contêineres independentes
Adicione Contêineres em Utilitários. Crie um grupo no gerenciador ou use o botão de monitor
para destacar um grupo antigo. Cada janela aceita arquivos e pastas em toda a superfície.
O botão + interno também aceita um caminho local. Clique para localizar no Explorador.
As referências são locais, sem mover ou apagar arquivos. Caminhos de rede e com % são recusados.
Escolha ordem de adição, categoria ou extensão. A classificação usa o nome dos itens adicionados,
sem varrer a área de trabalho. Arraste o cabeçalho e ajuste as bordas para posicionar e redimensionar.
O X do painel recolhe o grupo. Os painéis destacados voltam ao carregar o widget no dock.
Até 32 grupos de 256 referências e 1 MiB de metadados no total.
