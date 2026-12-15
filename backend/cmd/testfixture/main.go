// Command testfixture resets an explicitly selected test database.
package main

import (
	"flag"
	"fmt"
	"log"

	"github.com/neotmiravsego/ai-for-developers-project-386/backend/internal/storage"
)

func main() {
	databasePath := flag.String("db", "", "path to the test SQLite database")
	fixture := flag.String("fixture", "empty", "fixture to load: empty or catalog")
	flag.Parse()
	if err := run(*databasePath, *fixture); err != nil {
		log.Fatalf("test fixture: %v", err)
	}
}

func run(databasePath string, fixture string) error {
	if databasePath == "" {
		return fmt.Errorf("db path is required")
	}
	if fixture != "empty" && fixture != "catalog" {
		return fmt.Errorf("unknown fixture %q", fixture)
	}
	db, err := storage.OpenSQLite(databasePath)
	if err != nil {
		return fmt.Errorf("open test database: %w", err)
	}
	defer func() {
		if err := db.Close(); err != nil {
			log.Printf("close test database: %v", err)
		}
	}()

	tx, err := db.Begin()
	if err != nil {
		return fmt.Errorf("begin fixture transaction: %w", err)
	}
	defer func() {
		_ = tx.Rollback()
	}()
	if _, err := tx.Exec(`DELETE FROM meeting_types`); err != nil {
		return fmt.Errorf("reset meeting types: %w", err)
	}
	if fixture == "catalog" {
		if _, err := tx.Exec(
			`INSERT INTO meeting_types (id, name, description, duration_minutes, created_at) VALUES ('intro', 'Знакомство', '', 30, '2026-01-01T10:00:00Z')`,
		); err != nil {
			return fmt.Errorf("insert catalog fixture: %w", err)
		}
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit fixture transaction: %w", err)
	}
	return nil
}
