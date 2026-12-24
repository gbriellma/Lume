# Lume

Editor LaTeX local com código, edição visual, PDF sincronizado e ferramentas de revisão com IA. Cada projeto é uma pasta real. O endereço padrão é [http://127.0.0.1:4377/](http://127.0.0.1:4377/).

## Instalação

Use Node.js 22.12 ou superior com npm. Para compilar, instale uma distribuição TeX com latexmk, pdfLaTeX e SyncTeX disponíveis no PATH. XeLaTeX, LuaLaTeX, Tectonic, Biber, ChkTeX, latexindent, Ghostscript, Codex CLI e Docker são opcionais conforme o fluxo. A primeira instalação precisa de internet para obter os pacotes.

Para usar a versão pronta, entre no GitHub e abra uma [execução bem-sucedida da branch main](https://github.com/gbriellma/Lume/actions/workflows/checks.yml?query=branch%3Amain). Na seção **Artifacts**, baixe **Lume-runtime**. Extraia o arquivo e execute `npm ci` e `npm start` na pasta que contém `package.json`.

Para compilar a partir do código-fonte no Windows, macOS ou Linux, execute os comandos na pasta do Lume.

~~~sh
npm ci
npm run build
npm start
~~~

Em uma instalação limpa, a primeira execução cria **projects/** com um projeto de exemplo. Para usar outra pasta, configure a variável de ambiente **LUME_PROJECTS** no processo do servidor ou crie **.latex-environment/workspace.local.json**. Os caminhos relativos usam a raiz da aplicação como base. Cada subpasta permitida da raiz de projetos fica acessível ao servidor. Escolha um diretório exclusivo.

~~~json
{
  "projects": "projects",
  "templates": "templates"
}
~~~

O diretório **templates/** reúne exemplos para artigo, ABNT, IEEE, relatório, slides e uma demonstração ilustrada. Ao atualizar a instalação pelo código-fonte, execute novamente **npm ci** e **npm run build**, depois reinicie o servidor. Veja [Privacidade e segurança](../SECURITY.md) antes de compartilhar qualquer arquivo.

## Comece aqui

1. Com o servidor em execução, abra [o Lume](http://127.0.0.1:4377/) no navegador. Nas próximas sessões, basta executar `npm start` na pasta do aplicativo.
2. O exemplo **Análise espectral** é editável. Seus gráficos são ilustrações matemáticas. O autor e o texto são exemplos. Clique no nome do projeto para abrir outra pasta, criar um projeto a partir dos modelos locais, favoritar, duplicar ou importar ZIP.
3. Em **Automático • seguir a aba**, abra um arquivo com `\documentclass` e pressione **Ctrl + Enter**. No rodapé, **Auto** indica qual .tex vai gerar o PDF. Para sempre compilar uma raiz específica, use a seta ao lado de **Compilar** e escolha um arquivo. O rodapé muda para **Fixo**.
4. Os textos são salvos automaticamente. Para experimentar sem alterar os arquivos originais, duplique o projeto antes de editar. O histórico permite criar checkpoints, comparar versões de texto e restaurar arquivos. A lixeira fica no mesmo painel.
5. Para encerrar o serviço, aguarde o indicador **Salvo**, feche a página e pressione **Ctrl + C** no terminal do servidor. Fechar a aba mantém o serviço ativo.

## Trabalho com várias telas

Abra **Telas** na barra superior ou procure **Telas e janelas** na paleta de comandos. Separe um painel por clique. Mantenha a janela principal aberta. Ao trocar de projeto ou atualizar a janela principal, as janelas conectadas são encerradas.

| Painel | Uso |
| --- | --- |
| PDF | Acompanha a raiz e as compilações, com navegação para o código. |
| Editor visual | Permite editar enquanto a janela principal exibe o código do mesmo arquivo. |
| Assistente IA | Mantém a conversa e o rascunho ao mover o painel. |
| Biblioteca | Consulta imagens, artigos PDF e referências enquanto você escreve. |
| Compilação | Exibe estrutura, problemas e o log da raiz escolhida. |

Arraste as janelas para outros monitores. Os três botões ao lado de um painel separado posicionam a janela na metade esquerda, na tela inteira ou na metade direita. Quando o navegador oferecer **Detectar telas**, você pode autorizar a identificação de monitores e escolher o destino. Posição e tamanho estão sujeitos ao navegador e ao sistema operacional. Em navegadores que bloqueiam pop-ups, habilite-os apenas para o endereço local do Lume.

Para guardar uma disposição, dê um nome e use **Salvar**. O botão de reprodução tenta reabrir os painéis com os tamanhos e as posições salvas. Se o navegador bloquear várias aberturas no mesmo clique, separe os painéis restantes individualmente. Use **Reunir** numa janela ou **Reunir tudo** no painel de telas. As janelas conectadas compartilham o estado da sessão. Evite abrir duas sessões independentes para editar o mesmo projeto.

## Atalhos

| Ação | Padrão |
| --- | --- |
| Paleta de comandos e arquivos | Ctrl + K ou Ctrl + P |
| Compilar | Ctrl + Enter |
| Forçar salvamento | Ctrl + S |
| Busca no arquivo | Ctrl + F |
| Busca no projeto | Ctrl + Shift + F |
| Assistente | Ctrl + J |
| Concentração | Ctrl + I |
| Voltar | Esc |
| Conclusão de comandos | Ctrl + Espaço |
| Ir à definição de macro | F12 |
| Navegar do código ao PDF | Botão com seta na divisória ou Ctrl + duplo clique |
| Voltar do PDF ao código | Duplo clique na página sem rotação |

Configure atalhos, tema, idioma, minimapa, fonte, snippets e mapas de teclado em **Preferências**.

## Alternar entre documentos na mesma pasta

- No modo automático, cada documento independente conserva a própria prévia. Arquivos de seção procuram a raiz por meio de \input, \include, \subfile ou \import. O comentário **% !TeX root = ../main.tex** no início de uma seção identifica explicitamente a raiz. Se uma seção pertencer a mais de um documento, o Lume prefere a última raiz compatível.
- Ao trocar de documento durante uma compilação, pressione **Compilar** no novo arquivo para colocá-lo na fila. Há uma vaga de espera para o pedido mais recente. A resposta atrasada do primeiro arquivo não substitui a prévia do segundo.
- Se uma compilação falhar, uma faixa sobre a prévia identifica a última versão válida. Clique na faixa para abrir o log. Quando houver duas versões, use o menu de três pontos do PDF e escolha **Destacar diferenças**. A marcação por pixel inclui deslocamentos de texto e quebras de linha.

## Escrever no modo Visual

1. Abra um .tex e clique em **Visual**. Digite diretamente nos parágrafos. Use **Ctrl + B**, **Ctrl + I** e **Ctrl + U** para negrito, itálico e sublinhado. Nesse modo, use o botão de concentração para evitar o conflito com itálico.
2. O seletor de estilo muda o nível do título. As setas movem a seção com seu conteúdo entre seções irmãs. Na lista, **Enter** continua e um item vazio seguido de **Enter** encerra a lista.
3. Clique sobre o título para editar os metadados, ou no botão **Título e autores** se o documento tiver preâmbulo. A saída depende do modelo e de \maketitle. Use os botões de tabela, equação, figura e citação para inserir elementos.
4. Clique em uma equação, figura, tabela simples ou macro para editar o elemento. Em figuras, é possível ajustar o primeiro arquivo, a largura, a posição e legendas simples. Para casos complexos, abra o código LaTeX do elemento.
5. Selecione o trecho de interesse e clique na estrela **Editar com IA**. Use **Conferir envio** para confirmar a seleção, especialmente ao atravessar comandos ou parágrafos.
6. **Código** mostra todo o arquivo. O botão **Modo híbrido** mantém o código visível com parte da formatação. A visão Visual interpreta um subconjunto de LaTeX, preserva elementos desconhecidos em código e pode normalizar espaços e quebras de linha no parágrafo modificado. Use o PDF compilado para validar o resultado final.

### Inserção e edição no Visual

O botão **+** da barra do Visual abre equações com símbolos e matriz, citações, referências cruzadas, figuras, tabelas, notas de rodapé e código. No editor de tabela simples, clique numa célula para escolher a linha ou coluna. É possível colar planilhas, alterar o alinhamento, adicionar ou remover linhas e colunas, ordenar os dados e destacar o maior valor. Essas ações normalizam o tabular. Em material com regras especiais, confira o código resultante antes de salvar. A ordenação considera a primeira linha um cabeçalho.

O editor de metadados reconhece campos comuns do abnTeX2 além de title, author e date. A visualização de tabelas, fórmulas e títulos é aproximada. O compilador gera a saída definitiva.

## Artigos, figuras e dados

- **Estrutura** navega por seções e arquivos incluídos. O ícone de árvore acrescenta legendas e equações. A contagem de palavras é aproximada.
- **Bibliografia** pesquisa a biblioteca do projeto. Clique no título para editar o BibTeX. **Citar** insere a chave no cursor. O botão **Crossref** envia o título ou DOI pesquisado ao serviço externo. Revise os dados retornados.
- **Figuras** aceita arrastar uma imagem para o código e ajustar largura, posição, legenda e subfigura. Use graphicx e, para pares de imagens, subcaption. Renomear uma imagem oferece atualizar referências literais que usam seu caminho completo.
- **Imagens** permite ampliar, comparar, conferir metadados disponíveis, inspecionar RGBA, histograma e canais, cortar, girar, ajustar, desenhar setas e retângulos e salvar uma cópia PNG, JPEG ou WebP. Zoom de 100% corresponde a um pixel CSS por pixel da imagem. EPS requer conversão explícita com Ghostscript. O TIFF usa a primeira página. A edição em canvas tem limite de 35 megapixels. Confira perfil de cor, DPI e transparência após a conversão.
- **Tabela** recebe células coladas de planilhas ou arquivos CSV/TSV simples. Para gráficos estáticos, procure PGFPlots na paleta. O botão de equações oferece símbolos e prévia KaTeX. As bibliotecas KaTeX e TeX podem aceitar comandos diferentes.
- **Vincular dados experimentais** usa PGFPlots e PGFPlotstable. Importe o CSV ou TSV, com cabeçalho e ponto decimal. Selecione tabela, gráfico ou variável. Para uma variável, clique na célula, escolha o nome do comando e insira. Os vínculos são por posição. Confira a ordem das linhas após cada novo experimento. Atualize o arquivo no disco e compile. Se o CSV estiver aberto no editor, use **Recarregar do disco** antes de editá-lo novamente. O compilador lê os dados atualizados diretamente do arquivo. Não há execução de scripts do usuário.
- **Problemas e compilação** abre pelo rodapé. Inclui diagnóstico heurístico, execução manual do ChkTeX, log e duração. A formatação por latexindent oferece comparação antes de aplicar.

## Assistente e revisão

- Use a varinha **Reescrever no editor** no código ou no Visual. Confira o trecho destacado ou a linha atual. Escolha uma ação ou digite sua instrução. Veja os dados do envio, gere uma proposta e compare as alterações. **Aplicar e compilar** salva e inicia a compilação. O botão de desfazer do assistente recupera a última edição aprovada. Se a origem tiver mudado, faça uma nova seleção.
- Em **Contexto e permissões → Buscar trechos no projeto**, pesquise palavras ou conceitos. A classificação usa correspondência local de palavras nos títulos e parágrafos. Marque as passagens que devem acompanhar a próxima mensagem. Para enviar apenas trechos, escolha **Sem arquivos** antes de marcar as passagens, desative log e histórico, e confira **Conferir envio**. As passagens são de consulta e não autorizam alterações no arquivo.

- As respostas novas e salvas exibem títulos, listas, tabelas, equações e blocos de código com **Copiar**. Marque uma tarefa na conversa ou escolha **Adicionar à revisão** para copiar a lista para as pendências do projeto. A lista copiada passa a ser independente. **Expandir conversa** aumenta a área de leitura.
- **Ações** reúne revisão de escrita, tradução, continuação no cursor, revisão por pares, organização em arquivos, correção do log e comparação de artigos. **Consultar** e **Planejar** retornam texto. Após planejar, clique em **Preparar alterações**. **Editar** solicita propostas que só são aplicadas com sua aprovação. **Auto** aceita propostas conforme o pedido.
- Em **Contexto e permissões**, escolha o documento com as seções, o projeto, um trecho ou arquivos individuais. Desmarque **Editar** para usar um arquivo só como referência. Para permitir a criação de um novo arquivo, autorize o caminho completo antes do envio. Se a raiz mudar, confirme novamente os novos caminhos e PDFs.
- Para comparar artigos, carregue os PDFs no projeto, escolha **Comparar artigos** e indique as páginas. O texto é extraído localmente, até 60 páginas por PDF e 200 mil caracteres no total de PDFs, dentro do limite global do contexto. Os anexos de páginas são removidos após o envio bem-sucedido. PDFs digitalizados podem exigir OCR externo.
- Cartões de fonte levam ao arquivo ou à página em que o Lume encontrou o trecho transcrito. Essa checagem textual não valida as conclusões. Um alerta ao aceitar números ausentes do contexto pede conferência. Valores presentes em outro trecho também podem estar errados.
- Em **Testar no PDF**, use **Destacar diferenças** para comparar a última compilação com a proposta. Compile a versão atual antes do teste para incluir seus ajustes mais recentes. Aplique uma a uma ou em conjunto. Há um checkpoint antes da gravação. Desfazer uma criação move o arquivo para a lixeira.
- Em **Provedor e memória**, defina modelos por tarefa, instruções do projeto e tarifas opcionais. O consumo considera os tokens informados pelo provedor e a tarifa cadastrada. O limite local pode bloquear novas solicitações, mas uma resposta pode ultrapassá-lo. Não é um limite financeiro imposto pelo provedor.

## IA e privacidade

O provedor inicial é **ChatGPT via Codex CLI**. O programa usa a sessão local do Codex por meio de uma execução efêmera em modo de leitura. O Lume não pede a senha do ChatGPT nem copia cookies. Em caso de expiração, execute **codex login** no terminal e reinicie o serviço. Essa modalidade está sujeita às permissões e limites do plano. [Autenticação do Codex](https://developers.openai.com/codex/auth/) e [execução não interativa](https://developers.openai.com/codex/noninteractive/).

1. Selecione um trecho ou abra o **Assistente IA**. Antes de enviar, confira o seletor de contexto. O padrão é o arquivo ativo. **Projeto** inclui caminhos e textos suportados com limite de 220 mil caracteres de contexto, sem imagens e PDFs automáticos. O contexto de seleção envia o trecho selecionado. Use **Sem arquivos** para enviar apenas o pedido, as instruções e anexos opcionais.
2. Nas configurações do assistente, escolha provedor, modelo, instruções persistentes e inclusão das últimas três trocas. O log e o anexo de imagem são opcionais. O clipe aparece para PNG, JPEG e WebP com Codex. Para gerar uma legenda, anexe a figura e solicite uma descrição baseada no conteúdo visível.
3. Experimente pedir “Revise a introdução e proponha alterações mínimas sem alterar números, citações ou comandos”. Para revisão por tema, use **Revisão científica**. Confira as fontes, os dados e as fórmulas. As sugestões não constituem validação científica.
4. Uma proposta mostra texto anterior, texto novo e justificativa. **Testar no PDF** compila as mudanças pendentes em outra cópia e, se houver um PDF anterior, exibe os dois. Confira o código antes de compilar. Aceite individualmente ou em conjunto. Alterações ambíguas ou fora dos arquivos enviados são recusadas. É possível desfazer a última aplicação ou recorrer ao histórico.
5. OpenAI por chave, Claude, Gemini, DeepSeek, OpenRouter e Ollama exigem modelo e, quando aplicável, chave própria. A chave permanece no estado da página e segue ao servidor local apenas para fazer a solicitação. O uso de API tem [faturamento separado do ChatGPT](https://help.openai.com/en/articles/8156019). Ollama usa o endereço local padrão. Para manter uma consulta local, use um modelo local já instalado no Ollama e não acione serviços externos.

O editor, os arquivos, os recursos de interface e a compilação local funcionam sem internet com o servidor e as dependências instaladas. Conversas recentes, anotações, tarefas e preferências usam o armazenamento do navegador. Rascunhos pendentes usam IndexedDB. Uma falha ao salvar permite baixar a cópia local ou revisar a diferença antes de restaurar. Evite editar a mesma pasta simultaneamente em abas distintas. As versões no disco usam comparação de hashes para detectar conflitos. Os dados locais não têm criptografia adicional do Lume.

## Integração MCP

Em **Preferências → MCP**, copie a configuração já preenchida para o projeto atual. É um servidor stdio somente leitura. Ele expõe list_files, read_source, search_project, find_passages, document_outline e latest_build. Configure-o em um cliente MCP de confiança. O cliente recebe os textos que solicitar. Nenhum registro global ou acesso remoto é ativado.

Exemplo de configuração para um cliente que aceita JSON

~~~json
{
  "mcpServers": {
    "lume": {
      "command": "node",
      "args": ["/caminho/para/lume/server/mcp.mjs", "Análise espectral"]
    }
  }
}
~~~

## Compilação e arquivos

- O modo padrão usa TeX Live e latexmk com shell escape desabilitado e leitura automática de arquivos rc desativada. A compilação normal repete passadas e resolve bibliografia quando necessário. O modo rápido faz uma passada. Tectonic requer cache já instalado.
- O compilador recebe uma cópia dos arquivos permitidos. Projetos com arquivos fora da pasta, formatos não aceitos, hooks, shell escape, dependências de rede ou regras personalizadas de .latexmkrc podem precisar de adaptação. O último PDF correto permanece quando uma compilação falha.
- A pasta **Lume\.latex-environment** inclui cache, últimas compilações, PDFs, backups de texto e lixeira. O botão de limpeza recompila a raiz atual com uma nova cópia. Não apague essa pasta se precisar recuperar versões. As gravações criam histórico dos textos anteriores. Há até 100 entradas visíveis e 20 logs de compilação por projeto. Não há rotação automática dos backups de texto no disco.
- O ZIP de exportação reúne os arquivos de trabalho com extensões permitidas, sem diretórios ocultos, build, configurações de execução, backups ou lixeira. O PDF gerado é baixado à parte. Mantenha backup integral da pasta de origem. A edição de texto exige UTF-8, com limite de 5 MB por arquivo e 40 MB por projeto. O importador ZIP limita arquivos, quantidade e tamanho descompactado.
- O serviço escuta somente em 127.0.0.1. A instalação é pessoal, sem contas ou isolamento entre pessoas. Não exponha a porta à rede. A compilação local e as conversões de imagem são para fontes confiáveis. Uma cópia de trabalho não é um sandbox.

### Isolamento opcional

Há um perfil Docker opcional para pdfLaTeX, XeLaTeX e LuaLaTeX. Monte a imagem uma vez a partir da pasta Lume com Docker em modo de contêineres Linux.

~~~powershell
docker build -f Dockerfile.tex -t lume-tex:local .
~~~

Ative **Isolar em Docker** na seta de compilação. O serviço exige a imagem local, desliga a rede do contêiner, limita memória a 2 GB, CPU a dois núcleos e processos a 128, usa usuário sem privilégios e monta a cópia de trabalho para escrita. O limite de execução é de três minutos. O volume de trabalho não tem cota própria. Não há troca automática para compilação local em caso de erro no Docker. O perfil foi implementado, mas o daemon estava indisponível durante os testes.

## Desenvolvimento e verificação

A aplicação usa React, TypeScript, Vite, CodeMirror 6, PDF.js, KaTeX, ProseMirror, Node.js e Express. Os dados principais são as pastas do usuário. Não é necessário PostgreSQL, Redis ou uma conta na nuvem. A versão do Node usada nos testes foi 22.23.3. As versões e licenças declaradas das dependências constam no package-lock.json. O levantamento de licenças não substitui revisão antes da redistribuição.

~~~powershell
npm.cmd ci
npm.cmd run build
npm.cmd test
npm.cmd start
~~~

Instale o Chromium com **npx playwright install chromium**. Com o serviço já aberto, rode os testes adicionais em outro terminal na mesma pasta.

~~~powershell
node tests/extra.mjs
node tests/ui.mjs
node tests/data.mjs
node tests/switch.mjs
node tests/writer.mjs
node tests/markdown.mjs
node tests/agent-ui.mjs
node tests/windows.mjs
node tests/inline.mjs
~~~

Os testes usam pastas temporárias próprias e o Chromium do Playwright. Se necessário, defina `LUME_TEST_BROWSER` com o executável do Chromium e `LUME_TEST_URL` com o endereço do servidor de teste. O teste extra requer ChkTeX, Ghostscript e latexindent. O teste de aprovação de alterações usa uma resposta controlada. A conexão ChatGPT foi verificada separadamente com dados sintéticos.

## Preparação do repositório

O Git deve ser iniciado na pasta do aplicativo. Não use o diretório dos seus manuscritos como raiz do repositório. Configure exclusões locais em `.git/info/exclude` para projetos, configurações pessoais, versões, dependências, saídas e logs. Adicione ao índice apenas os arquivos que pretende publicar. Revise os arquivos no índice com **git diff --cached --stat**, **git diff --cached** e **npm run check:public**. A integração contínua repete a verificação dos arquivos versionados, constrói a interface e executa testes sem serviços externos de IA. O teste de integração real de IA exige habilitação explícita e usa uma frase de exemplo. O código do Lume é distribuído sob a [licença MIT](../LICENSE). As dependências preservam suas próprias licenças.

## Escopo atual

Esta versão é local e individual. Ainda faltam colaboração multiusuário, autenticação e permissões de equipe, sincronização em nuvem, operações Git visuais, interpretação visual integral de LaTeX, revisão sistemática completa e OCR, diagramação visual avançada, importação XLSX e DOCX, execução científica isolada, marketplace, limite financeiro garantido pelo provedor e as demais integrações externas do escopo amplo. Os recursos de diagnóstico e estrutura usam padrões de texto e não interpretam toda a linguagem TeX. A interface principal tem português e inglês, mas alguns diagnósticos e avisos permanecem no idioma de origem.
