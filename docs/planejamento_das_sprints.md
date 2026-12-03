# Planejamento das Sprints — Sistema de Planejamento e Organização Acadêmica

**Repositório:** [motavdd/BCC323-TPEng2](https://github.com/motavdd/BCC323-TPEng2)

## 1. Equipe e Papéis

| Integrante | Papel na Sprint 1 |
|------------|-------------------|
| César Augusto | Scrum Master/Desenvolvedor |
| Ciro Junio | Desenvolvedor |
| Jhonata | Desenvolvedor |
| Juliana Borges | Desenvolvedora |
| Luisa Notaro | Desenvolvedora  |
| Matheus Mota | Product Owner |
| Samara Paloma | Desenvolvedora |

---

## 2. Calendário e Milestones

| Sprint | Início | Fim | Objetivo | Milestone |
|--------|--------|-----|----------|-----------|
| **1** | 22/10/2026 | 04/11/2026 | Cadastro, autenticação e gerenciamento de disciplinas pelo coordenador | [Sprint 1](https://github.com/motavdd/BCC323-TPEng2/milestone/2) |
| **2** | 05/11/2026 | 18/11/2026 | Histórico de disciplinas concluídas, montagem de grade sem conflitos, progresso acadêmico e Visualização da Rotina semanal | [Sprint 2](https://github.com/motavdd/BCC323-TPEng2/milestone/3) |
| **3** | 19/11/2026 | 02/12/2026 | fórum de compartilhamento | [Sprint 3](https://github.com/motavdd/BCC323-TPEng2/milestone/4) |
| **4** | 03/12/2026 | 16/12/2026 | Testes e correções de bugs | [Sprint 4](https://github.com/motavdd/BCC323-TPEng2/milestone/5) |

**Todos os milestones:** <https://github.com/motavdd/BCC323-TPEng2/milestones>

---

## 3. Backlog por Sprint

### Sprint 1 — [Milestone 2]https://github.com/motavdd/BCC323-TPEng2/milestone/2)

| História | Tarefas | Responsável | Issue |
|----------|---------|-------------|-------|
| H01 | Criar formulário de autocadastro (campos: curso, período atual) | Luisa Notaro | #16 |
| H01 | Criar Interface de Login e Cadastro | Samara Paloma | #17 |
| H01 | Implementar validação dos campos de entrada | Jhonata | #18 |
| H01 | Testar fluxo completo de entrada e cadastro (testes de componente e e2e, correção da mensagem de senha errada) | Luisa Notaro | #21 |
| Geral | Conectar Frontend com o Backend | Matheus Mota | #20 |
| H01 | Criar interfaces e implementações de usuários (`Usuario`, `Aluno` e `Coordenador`) | César Augusto | #30 |
| H01 | Criar interface e classe concreta da classe central `AcademicSystem` | César Augusto | #32 |
| Geral | Configurar Doxygen e documentação | César Augusto | #33 |
| H04 | Implementar cadastro e gestão de turmas e horários | Ciro Junio | #34 |
| H04 | Implementar cadastro e edição de disciplinas na Matriz Curricular | Juliana Borges | #35 |
| H04 | Implementar Vínculo de Pré-requisitos entre disciplinas | Jhonata | #36 |

### Sprint 2 — [Milestone 2]https://github.com/motavdd/BCC323-TPEng2/milestone/3)

| História | Tarefas | Responsável | Issue |
|----------|---------|-------------|-------|
| H02 | Criar interface e implementação para histórico de disciplinas no Aluno | César Augusto | #69 |
| H02 | Criar testes unitários para registro de disciplinas e validação de pré-requisitos  | Juliana Borges | #70 |
| H02 | Criar tela de seleção e marcação de disciplinas já cursadas (FrontEnd)  | Matheus Mota | #71 |
| H03 | Criar filtro de status das disciplinas por aluno (Concluídas, Em Andamento e Disponíveis) | - | #72 |
| H05 | Backend - Criar estrutura/classe para representar a Proposta de Grade Horária do aluno | César Augusto | #75 |
| H05 | Integrar validação de pré-requisitos e vagas disponíveis na seleção de matérias | - | #77 |
| H05 | Teste - Criar bateria de testes unitários para montagem de grade| Juliana Borges | #78 |
| H05 | Frontend - Criar interface interativa de seleção de disciplinas com alerta visual de conflitos | Matheus Mota | #79 |
| H06 | Criar método de formatação/exportação dos horários da grade por dia da semana e turno (fora do Escopo) | - | #80 |
| H06 | Testes - Testar geração da estrutura semanal com diferentes combinações de horários | - | #81 |
| H06 | Frontend - Construir tabela/calendário visual semanal (Segunda a Sábado) com horários das aulas | - | #82 |
| H06 | Frontend - Adicionar opção de visualização detalhada (sala, professor, código da turma) ao clicar na aula | - | #83 |

### Sprint 3 — [Milestone 2]https://github.com/motavdd/BCC323-TPEng2/milestone/4)
| História | Tarefas | Responsável | Issue |
|----------|---------|-------------|-------|
| H03 | Testes - Validar cálculos de progresso e filtragem de status com casos de teste | Samara Paloma  | #73 |
| H03 | Frontend - Desenvolver componente de barra de progresso e listagem categorizada de disciplinas | Samara Paloma  | #74 |
| H04 | Manutenção na matriz curricular | César Augusto | #96 |
| H06 | Modificar para permitir salvar planejamento semanal | César Augusto | #97 |
| H07 | Criar Forum de publicação de proposta de grade (fora do Escopo) | - | #8 |
| H08 | Comentários nas publicações (Fora do Escopo) | - | #9 |
| H09 | Controle de privacidade nas publicações, permitir visualização apenas por permissão do usuário (Fora do Escopo) | - | #10 |

### Sprint 4 — [Milestone 2]https://github.com/motavdd/BCC323-TPEng2/milestone/5)
| História | Tarefas | Responsável | Issue |
|----------|---------|-------------|-------|
| Geral | Revisão de código e refatoração | Matheus Mota | #101 |
| Geral | Documentação | Matehus Mota | #102 |
| H02 | Aplicar regra de requisitos em Registro de Disciplinas concluídas | César Augusto | #104 |
| H03 | Permitir que alunos adicione disciplinas em andamento | - | #105 |
| H01 | Restringir cadastro ao domínio de email institucional | Matheus Mota | #106 |
| Geral | Relatório Do Projeto | Jhonata e César Augusto| #107 |
| H02 | Teste para validar aplicação da regra de requisitos em Registro de Disciplinas concluídas | Juliana Borges | #110 |
