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


Atualizacao da biblioteca local de icones:
- Secoes Fixados e Abertos agora tem rotulos, contagem, fundos diferentes e divisor reforcado, tambem no dock vertical. Um fixado aberto permanece em Fixados com indicador de execucao.
- O pacote inclui 43 desenhos Ionicons em 4 variantes locais Lucent (iOS, macOS, One UI e HyperOS), totalizando 172 SVGs. Sao variantes inspiradas, nao pacotes oficiais dos fabricantes. Nao ha downloads de icones em tempo de uso. Licenca MIT em LICENCA-Ionicons.txt.
- Selecione o estilo em Grupos e estilos de icones. Chrome, Edge, Firefox, Discord, Steam, WhatsApp, Slack, GitHub Desktop, Skype, Docker Desktop e Figma tem correspondencia automatica por executavel. Outros apps preservam seus icones. No menu de cada app, Escolher icone da biblioteca permite buscar e escolher qualquer desenho, usar Automatico ou restaurar Icone original do app.
- Categorias: clique no icone junto ao nome para abrir a biblioteca e buscar por tema. Automatico sugere pelo nome: Jogos, Trabalho, Estudos, Musica, Noticias, IA, etc. A escolha manual permanece ao renomear. Confira reinicio, desagrupamento e exclusao sem perda de conteudo.
