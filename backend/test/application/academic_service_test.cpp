#include "application/AcademicService.hpp"
#include "../support/memory_academic_repository.hpp"
#include <cmath>
#include <iostream>
#include <functional>
#include <stdexcept>

using namespace bcc323;

namespace {
    void check(bool value, const char* message) { 
        if (!value) throw std::runtime_error(message); 
    }

    void expectError(int status, const std::function<void()>& action) {
        try { 
            action(); 
        } catch (const AppError& e) { 
            check(e.status == status, "status incorreto"); 
            return; 
        }
        throw std::runtime_error("Era esperado erro de aplicação");
    }

    AppError captureError(const std::function<void()>& action) {
        try {
            action();
        } catch (const AppError& e) {
            return e;
        }
        throw std::runtime_error("Era esperado erro de aplicação");
    }

    void testarHistoricoAcademico() {
        test::MemoryRepository repository;
        AcademicService service(repository);

        RequestContext aluno{"historico", ""};

        service.saveProfile(aluno, {"Aluno", "Computação", "", 1});

        // 1. Disciplina com pre-requisito pendente nao pode ser concluida
        const auto recusa = captureError([&] { service.setCompleted(aluno, "B", true); });

        check(recusa.status == 409 && recusa.code == "prerequisites_missing",
            "Conclusao sem pre-requisito deve ser recusada com 409");

        check(std::string(recusa.what()).find("Introdução (A)") != std::string::npos,
            "Mensagem deve nomear o pre-requisito pendente");

        check(repository.completed(aluno).empty(),
            "Conclusao recusada nao deve gravar no historico");

        check(service.summary(aluno).subjects.at("B").state == "blocked",
            "Disciplina recusada deve continuar bloqueada");

        // 2. Cumprido o pre-requisito, a conclusao e aceita
        auto result = service.setCompleted(aluno, "A", true);

        check(result.subjects.at("B").state == "available",
            "Concluir o pre-requisito deve liberar a disciplina seguinte");

        result = service.setCompleted(aluno, "B", true);

        check(result.completedCount == 2 && result.completedHours == 150,
            "Historico deve conter as duas disciplinas concluidas");

        check(result.subjects.at("B").state == "completed",
            "Disciplina com pre-requisito cumprido deve ser concluida");

        // 3. Consultar novamente o historico
        result = service.summary(aluno);

        check(result.completedCount == 2 &&
            result.subjects.at("B").state == "completed",
            "Conclusao deve ser preservada em nova consulta");

        // 4. Repetir a marcacao de disciplina ja concluida e idempotente
        check(service.setCompleted(aluno, "B", true).completedCount == 2,
            "Repetir a conclusao nao deve duplicar nem recusar");

        // 5. Remocao de disciplina ausente do historico
        result = service.setCompleted(aluno, "C", false);

        check(result.completedCount == 2,
            "Remover disciplina ausente deve preservar o historico");

        // 6. Registro de disciplina inexistente
        const auto historicoAnterior = repository.completed(aluno);

        expectError(404, [&] {
            service.setCompleted(aluno, "inexistente", true);
        });

        check(repository.completed(aluno) == historicoAnterior,
            "Registro invalido nao deve modificar o historico");

        // 7. Remocao das disciplinas concluidas
        result = service.setCompleted(aluno, "B", false);

        check(result.completedCount == 1 && result.subjects.at("B").state == "available",
            "Remover B deve manter A e deixar B disponivel");

        result = service.setCompleted(aluno, "A", false);

        check(result.completedCount == 0 && result.completedHours == 0,
            "Historico deve ficar vazio apos a remocao");

        check(result.subjects.at("B").state == "blocked",
            "Disciplina deve voltar a ficar bloqueada");
    }

    void testarHorasMinimasNaConclusao() {
        test::MemoryRepository repository;
        repository.catalog.subjects.push_back({"D", "Avançada", 60, 3, {}, true, false, "required", 100});
        AcademicService service(repository);
        RequestContext aluno{"horas", ""};
        service.saveProfile(aluno, {"Aluno", "Computação", "", 1});

        service.setCompleted(aluno, "A", true);

        // 60 h concluídas: abaixo das 100 h exigidas por D.
        const auto poucas = captureError([&] { service.setCompleted(aluno, "D", true); });
        check(poucas.status == 409 && poucas.code == "minimum_hours_missing",
            "Carga horaria minima nao atingida deve ser recusada");
        check(std::string(poucas.what()).find("100") != std::string::npos &&
              std::string(poucas.what()).find("60") != std::string::npos,
            "Mensagem deve citar as horas exigidas e as concluidas");
        check(service.summary(aluno).completed == std::vector<std::string>{"A"},
            "Recusa por horas nao grava no historico");

        // A (60 h) + B (90 h) = 150 h: D passa a poder ser concluída.
        service.setCompleted(aluno, "B", true);
        check(service.setCompleted(aluno, "D", true).subjects.at("D").state == "completed",
            "Com horas suficientes a disciplina pode ser concluida");
    }

    void checkCurriculumPublication() {
        test::MemoryRepository repository;
        repository.catalog.revision = "revision-1";
        repository.catalog.illustrative = true;
        AcademicService service(repository);
        const RequestContext coordinator{"coordinator", "", true};
        const RequestContext student{"student", "", true};
        service.saveProfile(student, {"Aluno", "Computação", "", 1});
        service.setCompleted(student, "C", true);

        auto first = repository.catalog.subjects.front();
        SubjectRecord elective{"NEW", "Eletiva", 60, 0, {first.id}, true, false, "elective", 120};
        auto cyclic = first;
        cyclic.prerequisites = {elective.id};
        expectError(403, [&] { service.publishCurriculum(student, "revision-1", {first, elective}); });
        expectError(409, [&] { service.publishCurriculum(coordinator, "stale", {first, elective}); });
        expectError(400, [&] { service.publishCurriculum(coordinator, "revision-1", {cyclic, elective}); });
        expectError(400, [&] { service.publishCurriculum(coordinator, "revision-1", {first, first}); });
        check(repository.catalog.illustrative, "falhas não publicam alterações");

        const auto saved = service.publishCurriculum(coordinator, "revision-1", {elective, first});
        check(!saved.illustrative && saved.subjects.front().kind == "elective", "publicação da matriz completa");
        check(service.summary(student).completed == std::vector<std::string>{"C"}, "publicação preserva conclusões");
        service.setCompleted(student, "C", false);
        const auto summary = service.setCompleted(student, first.id, true);
        check(summary.subjects.at("NEW").state == "blocked", "horas mínimas bloqueiam a eletiva");
        const auto horas = captureError([&] { service.setCompleted(student, "NEW", true); });
        check(horas.status == 409 && horas.code == "minimum_hours_missing", "horas mínimas impedem concluir a eletiva");
    }

    void checkScheduledChanges() {
        test::MemoryRepository repository;
        repository.terms = {
            {"2026-1", "2026-03-01", "2026-07-15"},
            {"2026-2", "2026-08-10", "2026-12-15"},
        };
        repository.catalog.offerings = {{"A-01", "A", "01", {{"Seg", "08:00", "10:00", "101"}}, 30, "Docente atual"}};
        const RequestContext coordinator{"coordinator", ""};
        const RequestContext student{"student", ""};
        AcademicService april(repository, "2026-04-01");
        april.saveProfile(student, {"Aluno", "Computação", "", 1});
        april.setCompleted(student, "A", true);
        repository.history["legacy"] = {"A"};
        const RequestContext legacy{"legacy", ""};
        april.saveProfile(legacy, {"Aluno", "Computação", "", 1});

        const ScheduledChange replacement{"2026-1", "2026-04-15", std::nullopt,
            OfferingRecord{"A-01", "", "", {{"Qua", "09:30", "11:00", "202"}}, 0, "Docente substituto"}};
        expectError(403, [&] { april.scheduleChange(student, "course", replacement); });
        expectError(403, [&] { april.scheduleChange(coordinator, "other-course", replacement); });
        auto past = replacement;
        past.effectiveDate = "2026-03-31";
        expectError(400, [&] { april.scheduleChange(coordinator, "course", past); });
        auto invalidDay = replacement;
        invalidDay.effectiveDate = "2026-04-31";
        expectError(400, [&] { april.scheduleChange(coordinator, "course", invalidDay); });
        april.scheduleChange(coordinator, "course", replacement);

        auto invalidMatrix = repository.catalog.subjects.front();
        invalidMatrix.prerequisites = {"B"};
        expectError(400, [&] { april.scheduleChange(coordinator, "course", {"2026-2", "", invalidMatrix, {}}); });
        auto renamed = repository.catalog.subjects.front();
        renamed.name = "Fundamentos";
        expectError(400, [&] { april.scheduleChange(coordinator, "course", {"2026-1", "", renamed, {}}); });
        check(april.scheduleChange(coordinator, "course", {"2026-2", "", renamed, {}}).effectiveDate == "2026-08-10",
              "mudança da matriz vigora no início do semestre");

        check(april.curriculum(student).offerings.front().professor == "Docente atual", "troca não antecipada");
        AcademicService afterLeave(repository, "2026-04-15");
        const auto offering = afterLeave.curriculum(student).offerings.front();
        check(offering.professor == "Docente substituto" && offering.times.front().room == "202"
              && offering.times.front().start == "09:30", "troca vigora na data agendada");
        auto immediate = replacement;
        immediate.effectiveDate.clear();
        immediate.offering->professor = "Docente imediato";
        immediate.offering->times.clear();
        check(afterLeave.scheduleChange(coordinator, "course", immediate).effectiveDate == "2026-04-15",
              "troca sem data vigora hoje");
        check(afterLeave.curriculum(student).offerings.front().times.front().room == "202",
              "troca apenas de docente preserva a sala agendada");
        check(afterLeave.curriculum(student).subjects.front().name == "Introdução", "matriz vigente preservada");
        check(afterLeave.planning(student).first.subjects.front().name == "Fundamentos",
              "planejamento usa a matriz do próximo semestre");

        AcademicService august(repository, "2026-08-10");
        check(august.curriculum(student).subjects.front().name == "Fundamentos", "novo semestre usa a matriz programada");
        check(august.summary(student).completedNames.at("A") == "Introdução", "nome do histórico preservado");
        check(august.setCompleted(student, "A", true).completedNames.at("A") == "Introdução",
              "repetir registro não troca o nome histórico");
        check(august.summary(legacy).completedNames.at("A") == "Introdução", "histórico legado usa a matriz original");
        check(august.summary(student).subjects.at("B").state == "available",
              "ID estável preserva validação de pré-requisito");
    }
    void testarDisciplinasEmAndamento() {
        test::MemoryRepository repository;
        AcademicService service(repository);
        RequestContext aluno{"cursando", ""}, outro{"outro", ""};
        service.saveProfile(aluno, {"Aluno", "Computação", "", 1});
        service.saveProfile(outro, {"Outro", "Computação", "", 1});

        // 1. Disciplina sem pré-requisito pode ser marcada como em andamento
        auto result = service.setInProgress(aluno, "A", true);
        check(result.subjects.at("A").state == "in_progress", "A deve ficar em andamento");
        check(result.inProgress == std::vector<std::string>{"A"}, "resumo lista as disciplinas em andamento");
        check(result.completedCount == 0 && result.completedHours == 0 && result.progress == 0,
              "em andamento não conta como concluída nem soma horas");
        check(result.subjects.at("B").state == "blocked", "cursar A não libera B");
        check(service.summary(aluno).subjects.at("A").state == "in_progress", "em andamento persiste");
        check(service.summary(outro).inProgress.empty(), "isolamento por UID");
        check(service.setInProgress(aluno, "A", true).inProgress.size() == 1, "PUT idempotente");

        // 2. Pré-requisito pendente impede cursar
        const auto recusa = captureError([&] { service.setInProgress(aluno, "B", true); });
        check(recusa.status == 409 && recusa.code == "prerequisites_missing",
              "B exige A concluída para ficar em andamento");
        check(repository.inProgress(aluno) == std::vector<std::string>{"A"}, "recusa não grava");

        // 3. Disciplina com requisitos em revisão continua em andamento
        check(service.setInProgress(aluno, "C", true).subjects.at("C").state == "in_progress",
              "em andamento prevalece sobre requisitos em revisão");
        service.setInProgress(aluno, "C", false);

        // 4. Concluir encerra o em andamento
        result = service.setCompleted(aluno, "A", true);
        check(result.subjects.at("A").state == "completed" && result.inProgress.empty(),
              "concluir remove a disciplina de em andamento");
        check(repository.inProgress(aluno).empty(), "conclusão apaga o registro de em andamento");
        check(result.subjects.at("B").state == "available", "A concluída libera B");

        // 5. Disciplina concluída não pode voltar a ficar em andamento
        const auto concluida = captureError([&] { service.setInProgress(aluno, "A", true); });
        check(concluida.status == 409 && concluida.code == "already_completed", "concluída não fica em andamento");

        // 6. Desmarcar em andamento volta a disciplina para disponível
        check(service.setInProgress(aluno, "B", true).subjects.at("B").state == "in_progress", "B em andamento");
        result = service.setInProgress(aluno, "B", false);
        check(result.subjects.at("B").state == "available" && result.inProgress.empty(), "desmarcar libera B");

        // 7. Falha de gravação e disciplina fora da matriz
        repository.failHistoryWrite = true;
        expectError(503, [&] { service.setInProgress(aluno, "B", true); });
        repository.failHistoryWrite = false;
        check(repository.inProgress(aluno).empty(), "falha não grava em andamento");
        expectError(404, [&] { service.setInProgress(aluno, "inexistente", true); });

        // 8. Disciplina arquivada sai do resumo, mas o registro salvo não é apagado
        service.setInProgress(aluno, "B", true);
        repository.catalog.subjects[1].archived = true;
        result = service.summary(aluno);
        check(result.inProgress.empty() && result.subjects.at("B").state == "archived",
              "arquivada não aparece em andamento");
        check(repository.inProgress(aluno) == std::vector<std::string>{"B"}, "registro arquivado preservado");
        expectError(404, [&] { service.setInProgress(aluno, "B", true); });
        check(service.setInProgress(aluno, "B", false).inProgress.empty(), "arquivada pode ser desmarcada");
    }
}

int main() {
    try {
        test::MemoryRepository repository;
        AcademicService service(repository);
        RequestContext first{"first", ""}, second{"second", ""};
        
        check(!service.profile(first), "perfil ausente");
        expectError(409, [&] { service.summary(first); });
        expectError(400, [&] { service.saveProfile(first, {"", "Computação", "", 0}); });
        expectError(400, [&] { service.saveProfile(first, {"Aluno", "Computação", "", 21}); });
        expectError(404, [&] { service.saveProfile(first, {"Aluno", "Curso inexistente", "", 1}); });
        check(!service.profile(first), "cadastro inválido não persiste perfil");
        
        service.saveProfile(first, {"Aluno", "Computação", "", 1});
        service.saveProfile(second, {"Outro", "Computação", "", 2});
        
        check(service.profile(first)->courseId == "course", "curso persistente");
        service.saveProfile(first, {"", "Computação", "course", 1, "001234", "2026-1"});
        expectError(400, [&] { service.saveProfile(first, {"", "Computação", "course", 1, "001234", "2026-3"}); });
        const auto updated = service.saveProfile(first, {"", "Computação", "course", 20});
        check(updated.period == 20 && updated.displayName == "Aluno",
              "edição aceita o último período e preserva o nome");
        check(updated.enrollmentNumber == "001234" && updated.entryTerm == "2026-1",
              "perfil preserva os dados acadêmicos omitidos na atualização");
        check(service.summary(first).subjects.at("B").state == "blocked", "requisito inicial");
        
        auto result = service.setCompleted(first, "A", true);
        check(result.completedHours == 60 && std::abs(result.progress - 100.0 / 3) < 0.001, "progresso do domínio");
        check(result.subjects.at("B").state == "available", "requisito liberado");
        check(result.subjects.at("C").state == "unknown", "requisito desconhecido");
        check(service.summary(second).completedCount == 0, "isolamento por UID");
        check(service.setCompleted(first, "A", true).completedCount == 1, "PUT idempotente");
        
        repository.failHistoryWrite = true;
        expectError(503, [&] { service.setCompleted(first, "B", true); });
        check(service.summary(first).completed == std::vector<std::string>{"A"},
              "gravação rejeitada preserva o histórico anterior");
        repository.failHistoryWrite = false;
        check(service.setCompleted(first, "B", true).completedCount == 2,
              "nova tentativa conclui a disciplina");
        check(service.setCompleted(first, "B", true).completedCount == 2,
              "repetição após recuperação não duplica a conclusão");
        result = service.setCompleted(first, "A", false);
        check(result.completedCount == 1 && result.subjects.at("B").state == "completed", "preservar demais conclusões");
        
        result = service.setCompleted(first, "B", false);
        check(result.completedHours == 0 && result.subjects.at("B").state == "blocked", "remoção atualiza elegibilidade");
        
        expectError(404, [&] { service.setCompleted(first, "missing", true); });
        repository.catalog.subjects[0].prerequisites = {"B"};
        expectError(503, [&] { service.summary(first); });
        checkScheduledChanges();
        checkCurriculumPublication();
        testarHistoricoAcademico();
        testarHorasMinimasNaConclusao();
        testarDisciplinasEmAndamento();
        check(repository.history[first.uid].empty(), "falha não grava histórico");

        std::cout << "PASS: perfil, progresso, elegibilidade, isolamento e persistência\n";
        return 0;
    } catch (const std::exception& e) { 
        std::cerr << e.what() << '\n'; 
        return 1; 
    }
}