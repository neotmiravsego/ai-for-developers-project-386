package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestRunRejectsInvalidScheduleBeforeOpeningDatabase(t *testing.T) {
	databasePath := filepath.Join(t.TempDir(), "calendar.db")
	t.Setenv("SCHEDULE_TZ", "Europe/Moscow")
	t.Setenv("WORK_START", "9:00")
	t.Setenv("WORK_END", "18:00")
	t.Setenv("WORK_DAYS", "mon,tue,wed,thu,fri")
	t.Setenv("DB_PATH", databasePath)

	err := run()
	if err == nil || !strings.Contains(err.Error(), "WORK_START") {
		t.Fatalf("run error = %v, want named WORK_START configuration error", err)
	}
	if _, statErr := os.Stat(databasePath); !os.IsNotExist(statErr) {
		t.Errorf("database path %q exists after invalid configuration; database must not be opened", databasePath)
	}
}

func TestRunRejectsEmptyDBPathWithoutOpeningDefaultDatabase(t *testing.T) {
	t.Chdir(t.TempDir())
	t.Setenv("SCHEDULE_TZ", "Europe/Moscow")
	t.Setenv("WORK_START", "09:00")
	t.Setenv("WORK_END", "18:00")
	t.Setenv("WORK_DAYS", "mon,tue,wed,thu,fri")
	t.Setenv("DB_PATH", "")
	t.Setenv("PORT", "bogus port")
	if err := run(); err == nil || !strings.Contains(err.Error(), "DB_PATH") || !strings.Contains(err.Error(), "empty") {
		t.Errorf("run error = %v, want DB_PATH and empty reason", err)
	}
	if _, err := os.Stat("data"); !os.IsNotExist(err) {
		t.Fatalf("default database directory must not be created: %v", err)
	}
}
