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
- Noticias: use JSON Feed 1/1.1 HTTPS sem credenciais/parametros, com CORS permitido; clique Atualizar. RSS/Atom nao e suportado.
- Camera: use uma captura JPEG/PNG HTTPS com certificado valido e CORS, sem credenciais. Sem RTSP/ONVIF, audio, PTZ ou video ao vivo. Nao desative autenticacao nem exponha a camera publicamente para fazer o teste.
- Remova e adicione widgets; reinicie pelo iniciador e confirme que o layout de teste foi preservado.

Para encerrar: menu do Lucent na bandeja > Sair. Se alterar o modo da barra nativa durante o teste, o Lucent usa sua restauracao normal ao sair. Nao force o encerramento como procedimento habitual.

Nao e uma versao assinada ou um instalador. Nao ignore bloqueios de seguranca do Windows; registre a mensagem se ocorrer. Nenhum merge ou release foi realizado. Para voltar ao Lucent atual, feche o teste e abra sua instalacao habitual. A pasta perfil-teste pode ser removida depois de encerrar o aplicativo.

Ao relatar problemas, informe Windows 10/11 e versao, widget, passos, resultado esperado/observado. Nao envie credenciais, URLs privadas de cameras ou dados pessoais.
