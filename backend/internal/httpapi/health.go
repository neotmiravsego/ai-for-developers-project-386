package httpapi

import (
	"encoding/json"
	"log"
	"net/http"
)

// healthResponse is the payload of GET /api/health.
type healthResponse struct {
	Status string `json:"status"`
}

// handleHealth reports that the service is up.
func handleHealth(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(http.StatusOK)

	if err := json.NewEncoder(w).Encode(healthResponse{Status: "ok"}); err != nil {
		log.Printf("health: write response: %v", err)
	}
}
