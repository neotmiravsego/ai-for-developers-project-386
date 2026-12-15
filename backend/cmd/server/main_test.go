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
