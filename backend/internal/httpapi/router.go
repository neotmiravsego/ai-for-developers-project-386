// Package httpapi contains the HTTP routes of the backend.
package httpapi

import (
	"net/http"

	"github.com/neotmiravsego/ai-for-developers-project-386/backend/internal/api"
	"github.com/neotmiravsego/ai-for-developers-project-386/backend/internal/domain"
)

// NewRouter builds the generated operation router and its HTTP contract wrapper.
func NewRouter(meetingTypes domain.MeetingTypeRepository, schedule domain.Schedule) http.Handler {
	operations := &operationHandler{meetingTypes: meetingTypes, schedule: schedule}
	strict := api.NewStrictHandlerWithOptions(operations, nil, api.StrictHTTPServerOptions{
		RequestErrorHandlerFunc:  handleRequestError,
		ResponseErrorHandlerFunc: handleResponseError,
	})
	mux := http.NewServeMux()
	generated := api.HandlerFromMux(strict, mux)
	return withHTTPContract(withJSONObjectBody(generated))
}
