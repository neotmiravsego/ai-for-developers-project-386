// Package httpapi contains the HTTP routes of the backend.
package httpapi

import (
	"net/http"
	"time"

	"github.com/neotmiravsego/ai-for-developers-project-386/backend/internal/api"
	"github.com/neotmiravsego/ai-for-developers-project-386/backend/internal/domain"
)

// NewRouter builds the generated operation router and its HTTP contract wrapper.
func NewRouter(
	meetingTypes domain.MeetingTypeRepository,
	bookings domain.BookingRepository,
	schedule domain.Schedule,
	now func() time.Time,
) http.Handler {
	if now == nil {
		now = time.Now
	}
	operations := &operationHandler{
		meetingTypes: meetingTypes,
		bookings:     bookings,
		schedule:     schedule,
		now:          now,
	}
	strict := api.NewStrictHandlerWithOptions(operations, []api.StrictMiddlewareFunc{rejectMalformedPastQuery}, api.StrictHTTPServerOptions{
		RequestErrorHandlerFunc:  handleRequestError,
		ResponseErrorHandlerFunc: handleResponseError,
	})
	mux := http.NewServeMux()
	generated := api.HandlerWithOptions(strict, api.StdHTTPServerOptions{
		BaseRouter:       mux,
		ErrorHandlerFunc: handleQueryBindingError,
	})
	return withHTTPContract(withJSONObjectBody(generated))
}
