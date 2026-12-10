export {
  ERROR_CODES,
  isErrorCode,
  isErrorEnvelope,
  type ErrorCode,
  type ErrorEnvelope,
} from './error-envelope.js';
export {
  isCapabilityReport,
  isMailpitCapabilities,
  isMailpitCompatibilityReason,
  isMailpitOpenApiStatus,
  isMailpitOperationMode,
  type CapabilityReport,
  type MailpitCapabilities,
  type MailpitCompatibilityReason,
  type MailpitOpenApiContract,
  type MailpitOpenApiStatus,
  type MailpitOperationMode,
} from './capabilities.js';
export {
  isDependencyReport,
  isHealthzReport,
  isReadinessReport,
  type DependencyReport,
  type HealthzReport,
  type MailpitReadinessReport,
  type ReadinessReport,
  type ReadinessStatus,
} from './health.js';
