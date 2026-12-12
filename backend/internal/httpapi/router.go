// Package httpapi contains the HTTP routes of the backend.
package httpapi

import "net/http"

// NewRouter builds the router with all backend routes.
func NewRouter() *http.ServeMux {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", handleHealth)
	return mux
}
