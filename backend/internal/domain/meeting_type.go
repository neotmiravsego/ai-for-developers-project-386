// Package domain contains the calendar domain model.
package domain

import (
	"context"
	"time"
)

// MeetingType is a public booking option owned by the calendar owner.
type MeetingType struct {
	ID              string
	Name            string
	Description     string
	DurationMinutes int32
	CreatedAt       time.Time
}

// MeetingTypeRepository reads the meeting type catalog.
type MeetingTypeRepository interface {
	ListMeetingTypes(ctx context.Context) ([]MeetingType, error)
}
