//! Despacho: valida a solicitação e chama a operação.

use std::collections::BTreeMap;

use base64::Engine as _;
use base64::engine::general_purpose::STANDARD;
use desvtag_core::errors::CoreError;
use desvtag_core::validation::{Issue, Severity};
use serde_json::Value;

use crate::capabilities::engine_info;
use crate::request::{EngineRequest, Operation, PROTOCOL_VERSION};
use crate::response::{
    EngineError, EngineResponse, ErrorCode, OperationResult, Outcome, ProjectDecodeResult,
    ProjectEncodeResult,
};

fn error_response(
    task_id: Option<String>,
    code: ErrorCode,
    params: BTreeMap<String, String>,
) -> EngineResponse {
    EngineResponse {
        protocol_version: PROTOCOL_VERSION,
        task_id,
        outcome: Outcome::Error {
            error: EngineError {
                code,
                params,
                issues: Vec::new(),
            },
        },
    }
}

#[cfg(not(feature = "advanced"))]
fn feature_disabled() -> Outcome {
    failure(
        ErrorCode::InvalidInput,
        vec![Issue::new("engine.feature_disabled", Severity::Error)],
    )
}

/// Executa uma solicitação já tipada.
#[must_use]
pub fn handle_request(request: &EngineRequest) -> EngineResponse {
    if request.protocol_version != PROTOCOL_VERSION {
        return unsupported_version(
            Some(request.task_id.clone()),
            &request.protocol_version.to_string(),
        );
    }
    let outcome = match &request.operation {
        Operation::EngineInfo => Outcome::Ok {
            result: OperationResult::EngineInfo(engine_info()),
        },
        Operation::DescriptiveSummarize(req) => match desvtag_core::descriptive::summarize(req) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::DescriptiveSummarize(result),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        Operation::DesignRecommend(req) => Outcome::Ok {
            result: OperationResult::DesignRecommend(
                desvtag_core::designs::recommend::DesignOptions {
                    candidates: desvtag_core::designs::recommend::candidates(
                        req.factors as usize,
                        req.max_runs,
                    ),
                },
            ),
        },
        Operation::DesignCount(req) => match desvtag_core::designs::count_runs(req) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::DesignCount(result),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        Operation::DesignGenerate(req) => match desvtag_core::designs::generate(req) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::DesignGenerate(Box::new(result)),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        Operation::DesignCrdGenerate(req) => {
            match desvtag_core::designs::completely_randomized::generate(req) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::DesignCrdGenerate(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        #[cfg(feature = "advanced")]
        Operation::DesignRcbdGenerate(req) => {
            match desvtag_core::designs::randomized_block::generate(req) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::DesignRcbdGenerate(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        #[cfg(feature = "advanced")]
        Operation::DesignMixedGenerate(req) => {
            match desvtag_core::designs::mixed_levels::generate(req) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::DesignMixedGenerate(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        #[cfg(feature = "advanced")]
        Operation::DesignMixtureGenerate(req) => {
            match desvtag_core::designs::mixture::generate(req) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::DesignMixtureGenerate(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        #[cfg(feature = "advanced")]
        Operation::DesignOptimalAnalyze(req) => {
            match desvtag_core::designs::optimal::model::analyze(req) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::DesignOptimalAnalyze(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        #[cfg(feature = "advanced")]
        Operation::DesignOptimalVariance(req) => {
            match desvtag_core::designs::optimal::variance::prediction_variance(req) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::DesignOptimalVariance(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        #[cfg(feature = "advanced")]
        Operation::DesignOptimalGenerate(req) => {
            match desvtag_core::designs::optimal::generate(req) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::DesignOptimalGenerate(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        #[cfg(feature = "advanced")]
        Operation::ComparisonPaired(req) => match desvtag_core::comparisons::paired::compare(req) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::ComparisonPaired(Box::new(result)),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        #[cfg(feature = "advanced")]
        Operation::ModelNonlinear(req) => match desvtag_core::models::nonlinear::fit(req) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::ModelNonlinear(Box::new(result)),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        #[cfg(feature = "advanced")]
        Operation::PowerAnalyze(req) => match desvtag_core::power::analyze(req) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::PowerAnalyze(Box::new(result)),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        #[cfg(feature = "advanced")]
        Operation::ModelMixed(req) => match desvtag_core::models::mixed::fit(req) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::ModelMixed(Box::new(result)),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        #[cfg(feature = "advanced")]
        Operation::MixtureAnalyze(req) => match desvtag_core::models::mixture::analyze(req) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::MixtureAnalyze(Box::new(result)),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        #[cfg(not(feature = "advanced"))]
        Operation::DesignRcbdGenerate(_)
        | Operation::DesignMixedGenerate(_)
        | Operation::DesignMixtureGenerate(_)
        | Operation::DesignOptimalAnalyze(_)
        | Operation::DesignOptimalVariance(_)
        | Operation::DesignOptimalGenerate(_)
        | Operation::ComparisonPaired(_)
        | Operation::ModelNonlinear(_)
        | Operation::PowerAnalyze(_)
        | Operation::ModelMixed(_)
        | Operation::MixtureAnalyze(_) => feature_disabled(),
        Operation::DesignAnalyze(req) => {
            match desvtag_core::designs::analysis::analyze(req.as_ref()) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::DesignAnalyze(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        Operation::SurfaceAnalyze(req) => match desvtag_core::surface::analyze(req.as_ref()) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::SurfaceAnalyze(Box::new(result)),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        Operation::SurfaceGrid(req) => match desvtag_core::surface::compute_grid(req.as_ref()) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::SurfaceGrid(Box::new(result)),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        Operation::ExportXlsx(book) => match desvtag_project::xlsx_writer::write_xlsx(book) {
            Ok(bytes) => Outcome::Ok {
                result: OperationResult::ExportXlsx(ProjectEncodeResult {
                    size: bytes.len() as u64,
                    sha256: desvtag_project::integrity::sha256_hex(&bytes),
                    bytes_base64: STANDARD.encode(&bytes),
                }),
            },
            Err(issues) => failure(ErrorCode::InvalidInput, issues),
        },
        Operation::OptimizationRun(req) => {
            match desvtag_core::optimization::optimize(req.as_ref()) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::OptimizationRun(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        Operation::OptimizationEvaluate(req) => {
            match desvtag_core::optimization::evaluate_points(req.as_ref()) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::OptimizationEvaluate(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        Operation::ConfirmationCompare(req) => {
            match desvtag_core::optimization::compare_confirmation(req) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::ConfirmationCompare(result),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        Operation::OptimizationGrid(req) => {
            match desvtag_core::optimization::desirability_grid(req.as_ref()) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::OptimizationGrid(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        Operation::ComparisonOneWay(req) => match desvtag_core::comparisons::compare_one_way(req) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::ComparisonOneWay(Box::new(result)),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        #[cfg(feature = "advanced")]
        Operation::ComparisonProcedure(req) => {
            match desvtag_core::comparisons::procedures::compare(req) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::ComparisonProcedure(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        #[cfg(feature = "advanced")]
        Operation::AnovaFactorial(req) => {
            match desvtag_core::models::factorial_anova::analyze(req) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::AnovaFactorial(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        #[cfg(feature = "advanced")]
        Operation::AnovaFactorialGeometry(req) => {
            match desvtag_core::models::factorial_anova::diagnose(req) {
                Ok(result) => Outcome::Ok {
                    result: OperationResult::AnovaFactorialGeometry(Box::new(result)),
                },
                Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
            }
        }
        #[cfg(not(feature = "advanced"))]
        Operation::ComparisonProcedure(_)
        | Operation::AnovaFactorial(_)
        | Operation::AnovaFactorialGeometry(_) => feature_disabled(),
        Operation::SurfaceSelectModel(req) => match desvtag_core::surface::selection::select(req) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::SurfaceSelectModel(Box::new(result)),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        Operation::DesignSelectModel(req) => match desvtag_core::designs::selection::select(req) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::DesignSelectModel(Box::new(result)),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        Operation::DistributionEvaluate(req) => match desvtag_core::distributions::evaluate(req) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::DistributionEvaluate(result),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        Operation::ModelFitLinear(req) => match desvtag_core::models::fit_model(req.as_ref()) {
            Ok(result) => Outcome::Ok {
                result: OperationResult::ModelFitLinear(Box::new(result)),
            },
            Err(CoreError::InvalidInput(issues)) => failure(ErrorCode::InvalidInput, issues),
        },
        Operation::ProjectEncode(req) => match desvtag_project::archive::encode(&req.document) {
            Ok(bytes) => Outcome::Ok {
                result: OperationResult::ProjectEncode(ProjectEncodeResult {
                    size: bytes.len() as u64,
                    sha256: desvtag_project::integrity::sha256_hex(&bytes),
                    bytes_base64: STANDARD.encode(&bytes),
                }),
            },
            Err(issues) => failure(ErrorCode::InvalidProject, issues),
        },
        Operation::ProjectDecode(req) => {
            match decode_base64(&req.bytes_base64, "project.invalid_base64") {
                Err(issues) => failure(ErrorCode::InvalidProject, issues),
                Ok(bytes) => match desvtag_project::archive::decode(&bytes) {
                    Ok(decoded) => Outcome::Ok {
                        result: OperationResult::ProjectDecode(ProjectDecodeResult {
                            document: decoded.document,
                            migrated_from: decoded.migrated_from,
                            warnings: decoded.warnings,
                        }),
                    },
                    Err(issues) => failure(ErrorCode::InvalidProject, issues),
                },
            }
        }
        Operation::ImportXlsx(req) => {
            match decode_base64(&req.bytes_base64, "import.invalid_base64") {
                Err(issues) => failure(ErrorCode::InvalidImport, issues),
                Ok(bytes) => match desvtag_project::xlsx::read_xlsx(&bytes, req.sheet.as_deref()) {
                    Ok(sheet) => Outcome::Ok {
                        result: OperationResult::ImportXlsx(sheet),
                    },
                    Err(issues) => failure(ErrorCode::InvalidImport, issues),
                },
            }
        }
    };
    EngineResponse {
        protocol_version: PROTOCOL_VERSION,
        task_id: Some(request.task_id.clone()),
        outcome,
    }
}

fn failure(code: ErrorCode, issues: Vec<Issue>) -> Outcome {
    Outcome::Error {
        error: EngineError {
            code,
            params: BTreeMap::new(),
            issues,
        },
    }
}

fn decode_base64(text: &str, code: &str) -> Result<Vec<u8>, Vec<Issue>> {
    STANDARD
        .decode(text)
        .map_err(|_| vec![Issue::new(code, Severity::Error)])
}

fn unsupported_version(task_id: Option<String>, received: &str) -> EngineResponse {
    let params = BTreeMap::from([
        ("expected".to_string(), PROTOCOL_VERSION.to_string()),
        ("received".to_string(), received.to_string()),
    ]);
    error_response(task_id, ErrorCode::UnsupportedProtocolVersion, params)
}

/// Executa uma solicitação em JSON e devolve a resposta em JSON.
///
/// A versão do protocolo é verificada antes de interpretar a operação, de modo
/// que um cliente antigo ou novo recebe `unsupportedProtocolVersion` e não um
/// erro genérico de formato.
#[must_use]
pub fn handle_json(request_json: &str) -> String {
    let response = match serde_json::from_str::<Value>(request_json) {
        Err(_) => error_response(None, ErrorCode::InvalidRequest, BTreeMap::new()),
        Ok(value) => {
            let task_id = value
                .get("taskId")
                .and_then(Value::as_str)
                .map(str::to_owned);
            let version = value.get("protocolVersion").and_then(Value::as_u64);
            match version {
                Some(v) if v != u64::from(PROTOCOL_VERSION) => {
                    unsupported_version(task_id, &v.to_string())
                }
                _ => match serde_json::from_value::<EngineRequest>(value) {
                    Ok(request) => handle_request(&request),
                    Err(_) => error_response(task_id, ErrorCode::InvalidRequest, BTreeMap::new()),
                },
            }
        }
    };
    serde_json::to_string(&response).unwrap_or_else(|_| {
        // Serialização dos tipos do protocolo não falha; resposta mínima por segurança.
        format!("{{\"protocolVersion\":{PROTOCOL_VERSION},\"taskId\":null,\"outcome\":{{\"status\":\"error\",\"error\":{{\"code\":\"invalidRequest\",\"params\":{{}}}}}}}}")
    })
}
