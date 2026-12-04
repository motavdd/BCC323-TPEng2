#include "http/academic_routes.hpp"
#include "http/AcademicJson.hpp"
#include "application/AcademicService.hpp"
#include "infrastructure/auth/RequestAuthenticator.hpp"
#include "infrastructure/auth/TokenVerifier.hpp"
#include "infrastructure/auth/FirebaseCertificateProvider.hpp"
#include "infrastructure/firestore/FirestoreRepository.hpp"
#ifdef DELETE
#undef DELETE
#endif

namespace {

    using Json = crow::json::wvalue;
    crow::response error(int status, const std::string& code, const std::string& message) {
        Json body; body["error"]["code"] = code; body["error"]["message"] = message;
        crow::response response(status, body); response.set_header("Cache-Control", "no-store"); return response;
    }

    template<class Action> crow::response handle(const crow::request& request, Action action, bool allowUnverified = false, std::size_t maxBody = 16384) {
        try {
            const auto context = bcc323::authenticate(request);
            if (!allowUnverified && !context.emailVerified) {
                return error(403, "unverified_email", "Confirme seu e-mail institucional para continuar.");
            }
            if (request.body.size() > maxBody){
                return error(413, "payload_too_large", "Dados demais.");
            } 
            bcc323::FirestoreRepository repository;
            bcc323::AcademicService service(repository);
            crow::response response(action(context, service));
            response.set_header("Cache-Control", "no-store"); return response;
        } catch (const bcc323::AppError& e) { 
            return error(e.status, e.code, e.what());
        } catch (const bcc323::InvalidToken&) { 
            return error(401, "unauthenticated", "Entre novamente para continuar.");
        } catch (const bcc323::CertificateUnavailable&) { 
            return error(503, "auth_unavailable", "Autenticação temporariamente indisponível.");
        } catch (const std::exception&) {
            CROW_LOG_ERROR << "Falha interna ao processar operação acadêmica";
            return error(500, "internal_error", "Não foi possível concluir a operação.");
        }
    }

    Json coordinatorJson(const bcc323::CourseRecord& catalog) {
        auto result = bcc323::toJson(catalog);
        result["revision"] = catalog.revision;
        return result;
    }
}
namespace bcc323 {
    void register_academic_routes(crow::SimpleApp& app) {
        CROW_ROUTE(app, "/api/me")([](const crow::request& request) {
            return handle(request, [](const RequestContext& context, AcademicService&) {
                Json body; body["uid"] = context.uid; return body;
            });
        });
        CROW_ROUTE(app, "/api/session")([](const crow::request& request) {
            return handle(request, [](const RequestContext& context, AcademicService& service) {
                Json body; body["uid"] = context.uid;
                const auto courseId = service.coordinatorCourse(context);
                if (courseId) {
                    body["coordinatorCourseId"] = *courseId;
                }
                return body;
            });
        });
        CROW_ROUTE(app, "/api/courses")([](const crow::request& request) {
            return handle(request, [](const RequestContext& context, AcademicService& service) {
                Json body; std::vector<Json> courses;
                for (const auto& c : service.courses(context)) {
                    Json item; item["id"] = c.id; item["name"] = c.name; item["illustrative"] = c.illustrative;
                    courses.push_back(std::move(item));
                }
                body["courses"] = std::move(courses); return body;
            });
        });
        CROW_ROUTE(app, "/api/profile").methods(crow::HTTPMethod::GET, crow::HTTPMethod::PUT)
        ([](const crow::request& request) {
            return handle(request, [&](const RequestContext& context, AcademicService& service) {
                Json body;
                if (request.method == crow::HTTPMethod::PUT){
                    body["profile"] = toJson(service.saveProfile(context, profileFromJson(crow::json::load(request.body))));
                } else {
                    const auto profile = service.profile(context);
                    if (profile){
                        body["profile"] = toJson(*profile);
                    } else {
                        body["profile"] = nullptr;
                    }
                }
                return body;
            }, true);
        });

        CROW_ROUTE(app, "/api/curriculum")([](const crow::request& request) {
            return handle(request, [](const RequestContext& context, AcademicService& service) { return toJson(service.curriculum(context)); });
        });

        CROW_ROUTE(app, "/api/courses/<string>/curriculum")
        ([](const crow::request& request, const std::string& course) {
            return handle(request, [&](const RequestContext& context, AcademicService& service) {
                const char* term = request.url_params.get("term");
                return toJson(service.courseAt(context, course, term ? term : ""));
            });
        });

        CROW_ROUTE(app, "/api/courses/<string>/schedule").methods(crow::HTTPMethod::POST)
        ([](const crow::request& request, const std::string& course) {
            return handle(request, [&](const RequestContext& context, AcademicService& service) {
                const auto change = service.scheduleChange(context, course, changeFromJson(crow::json::load(request.body)));
                Json result;
                result["term"] = change.term;
                result["effectiveDate"] = change.effectiveDate;
                return result;
            });
        });

        CROW_ROUTE(app, "/api/academic/summary")([](const crow::request& request) {
            return handle(request, [](const RequestContext& context, AcademicService& service) { return toJson(service.summary(context)); });
        });

        CROW_ROUTE(app, "/api/academic/planning")([](const crow::request& request) {
            return handle(request, [](const RequestContext& context, AcademicService& service) {
                const auto [catalog, summary] = service.planning(context);
                Json body;
                body["curriculum"] = toJson(catalog);
                body["summary"] = toJson(summary);
                return body;
            });
        });

        CROW_ROUTE(app, "/api/history")([](const crow::request& request) {
            return handle(request, [](const RequestContext& context, AcademicService& service) {
                const auto summary = service.summary(context);
                Json body;
                body["completed"] = summary.completed;
                body["unmappedCompleted"] = summary.unmappedCompleted;
                body["inProgress"] = summary.inProgress;
                body["completedNames"] = Json::object{};
                for (const auto& [id, name] : summary.completedNames) body["completedNames"][id] = name;
                return body;
            });
        });
        
        CROW_ROUTE(app, "/api/history/<string>").methods(crow::HTTPMethod::PUT, crow::HTTPMethod::DELETE)
        ([](const crow::request& request, const std::string& id) {
            return handle(request, [&](const RequestContext& context, AcademicService& service) {
                return toJson(service.setCompleted(context, id, request.method == crow::HTTPMethod::PUT));
            });
        });

        CROW_ROUTE(app, "/api/history/in-progress/<string>").methods(crow::HTTPMethod::PUT, crow::HTTPMethod::DELETE)
        ([](const crow::request& request, const std::string& id) {
            return handle(request, [&](const RequestContext& context, AcademicService& service) {
                return toJson(service.setInProgress(context, id, request.method == crow::HTTPMethod::PUT));
            });
        });

        CROW_ROUTE(app, "/api/coordinator/curriculum").methods(crow::HTTPMethod::GET, crow::HTTPMethod::PUT)
        ([](const crow::request& request) {
            return handle(request, [&](const RequestContext& context, AcademicService& service) {
                if (request.method == crow::HTTPMethod::GET) return coordinatorJson(service.coordinatorCatalog(context));
                const auto subjects = curriculumFromJson(crow::json::load(request.body));
                return coordinatorJson(service.publishCurriculum(context, request.get_header_value("If-Match"), subjects));
            }, false, 256 * 1024);
        });

        CROW_ROUTE(app, "/api/coordinator/subjects/<string>").methods(crow::HTTPMethod::PUT, crow::HTTPMethod::DELETE)
        ([](const crow::request& request, const std::string& id) {
            return handle(request, [&](const RequestContext& context, AcademicService& service) {
                std::optional<SubjectRecord> value;
                if (request.method == crow::HTTPMethod::PUT) {
                    value = subjectFromJson(id, crow::json::load(request.body));
                }
                return coordinatorJson(service.changeSubject(context, request.get_header_value("If-Match"), id, value));
            });
        });

        CROW_ROUTE(app, "/api/coordinator/offerings/<string>").methods(crow::HTTPMethod::PUT, crow::HTTPMethod::DELETE)
        ([](const crow::request& request, const std::string& id) {
            return handle(request, [&](const RequestContext& context, AcademicService& service) {
                std::optional<OfferingRecord> value;
                if (request.method == crow::HTTPMethod::PUT) {
                    value = offeringFromJson(id, crow::json::load(request.body));
                }
                return coordinatorJson(service.changeOffering(context, request.get_header_value("If-Match"), id, value));
            });
        });
    }
}
