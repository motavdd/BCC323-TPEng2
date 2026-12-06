# Histórico escolar em PDF

Em **Histórico → Importar histórico PDF**, o aluno escolhe o PDF textual da UFOP,
confere a prévia e salva os registros. As tabelas são agrupadas por semestre,
com código, nome, carga horária/extensão, nota, faltas/aulas e situação. Notas
não informadas ficam como “—”; não são tratadas como zero. Reprovações,
trancamentos e tentativas posteriores ficam preservados. Os coeficientes são
os semestrais escritos no documento, sem recalcular um coeficiente oficial.

A leitura usa o PDF.js no navegador. Aceita até 10 MB, 30 páginas e 500 registros.
Não há OCR. Cabeçalho pessoal, CPF, filiação e arquivo original não são enviados
nem usados nos testes. A conta guarda apenas o JSON acadêmico em
`users/{uid}/transcripts/current`, com acesso restrito ao dono com e-mail confirmado.
O arquivo de teste é sintético e não contém dados reais de aluno.

**Atualizar planejamento** aproveita as aprovações/dispensas por código e respeita
os requisitos da API C++. A operação é incremental: não apaga conclusões
anteriores; informa componentes fora da matriz, pré-requisitos pendentes e falhas.
As tentativas importadas ficam preservadas mesmo quando não podem ser aplicadas
à matriz. Reaplicar ignora conclusões já existentes. Uma falha de gravação
interrompe a sequência e pede recarregamento antes de tentar novamente.

A tela de histórico é de consulta: não exibe caixas de seleção nem marcações
manuais. “CS” permanece como situação do documento e não altera automaticamente
as disciplinas em andamento do planejamento. Importar um novo PDF substitui a cópia acadêmica depois da
confirmação. Remover essa cópia mantém as marcações do planejamento.

Publique as regras de `firebase/firestore.rules` antes do frontend desta versão.
Não há alteração de contrato no backend. Este incremento parte da Develop revisada e é independente
do patch de recuperação de senha.

As importações usam botões que abrem o seletor de arquivos. O coeficiente geral
é lido do resumo do PDF, separadamente da média e dos coeficientes semestrais.
Se não estiver no documento, aparece “—”, sem cálculo estimado. Históricos
salvos antes desta versão continuam disponíveis; reimporte o PDF para preencher
o coeficiente geral.
