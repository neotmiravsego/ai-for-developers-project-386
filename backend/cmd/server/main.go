// Command server starts the Calendar HTTP backend.
package main

import (
	"log"
	"net/http"
	"os"

	"github.com/neotmiravsego/ai-for-developers-project-386/backend/internal/httpapi"
)

func main() {
	addr := ":" + port()

	log.Printf("backend listening on http://localhost%s", addr)
	if err := http.ListenAndServe(addr, httpapi.NewRouter()); err != nil {
		log.Fatalf("server error: %v", err)
	}
}

// port returns the listening port, defaulting to 8080.
func port() string {
	if p := os.Getenv("PORT"); p != "" {
		return p
	}
	return "8080"
}
