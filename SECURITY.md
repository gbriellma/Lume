# Privacidade e segurança do Lume

O servidor foi projetado para uso individual em 127.0.0.1. Mantenha-o fora de redes públicas. Quem acessa o serviço local pode ler os projetos, salvar alterações e iniciar compilações.

## Antes de compartilhar

- Mantenha trabalhos pessoais em `projects/` ou no diretório local configurado. Tudo que vai em `templates/` pode ser publicado.
- A pasta `.latex-environment/` pode conter cópias de textos, PDFs, logs de compilação, configurações, caminhos e arquivos apagados. Não a compartilhe.
- A configuração MCP copiada pela interface inclui o caminho local e o nome do projeto. Remova essas informações de capturas de tela e relatórios públicos.
- Revise `git diff --cached` e execute `npm run check:public` antes de confirmar mudanças. A verificação inspeciona o índice do Git por nome e alguns padrões de credenciais. Faça também revisão manual de textos, imagens, metadados e identidade de autor configurada no Git.
- Para comunicar um problema de segurança, use um canal privado do mantenedor. Retire chaves e dados pessoais dos exemplos.

## Uso local

Prefira uma pasta exclusiva de projetos. Uma raiz personalizada disponibiliza ao servidor as subpastas permitidas. Faça cópias de segurança fora do repositório. O histórico do navegador, as preferências e as cópias de trabalho no disco não recebem criptografia adicional do Lume.

Use apenas projetos de origem confiável na compilação nativa. O servidor executa ferramentas no computador. Há um perfil Docker opcional para compilar em um ambiente mais restrito. Revise as propostas geradas antes de testar o PDF.

O assistente envia os dados selecionados ao provedor escolhido ao solicitar uma resposta. Confira o contexto e os anexos a cada consulta. As chaves de API fornecidas à interface ficam na sessão da página. O modo Codex depende da autenticação do cliente local. Os testes automatizados usam respostas controladas por padrão.
