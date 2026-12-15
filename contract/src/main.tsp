import "@typespec/http";
import "@typespec/openapi";
import "@typespec/openapi3";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

@service(#{ title: "Calendar API" })
namespace Calendar;

model HealthStatus {
  status: "ok";
}

model MeetingType {
  @minLength(1)
  @maxLength(64)
  @pattern("^[a-z0-9]+(?:-[a-z0-9]+)*$")
  id: string;

  @minLength(1)
  @maxLength(80)
  name: string;

  @maxLength(500)
  description: string;

  @minValue(15)
  @maxValue(480)
  durationMinutes: int32;
}

model MeetingTypeList {
  items: MeetingType[];
}

enum ApiErrorCode {
  invalidJson: "invalid_json",
  invalidQuery: "invalid_query",
  invalidCursor: "invalid_cursor",
  notFound: "not_found",
  meetingTypeNotFound: "meeting_type_not_found",
  methodNotAllowed: "method_not_allowed",
  meetingTypeExists: "meeting_type_exists",
  slotTaken: "slot_taken",
  validationFailed: "validation_failed",
  internalError: "internal_error",
}

model ApiError {
  code: ApiErrorCode;
  message: string;
  fields?: Record<string>;
}

model InternalErrorResponse {
  @statusCode statusCode: 500;
  @body error: ApiError;
}

@tag("Health")
@route("/api/health")
@operationId("getHealth")
@get
op getHealth(): HealthStatus | InternalErrorResponse;

@tag("MeetingTypes")
@route("/api/meeting-types")
@operationId("listMeetingTypes")
@get
op listMeetingTypes(): MeetingTypeList | InternalErrorResponse;
