package httpapi

import (
	"context"
	"errors"

	"github.com/neotmiravsego/ai-for-developers-project-386/backend/internal/api"
	"github.com/neotmiravsego/ai-for-developers-project-386/backend/internal/domain"
)

var errCatalogUnavailable = errors.New("meeting type catalog unavailable")

type operationHandler struct {
	meetingTypes domain.MeetingTypeRepository
}

func (h *operationHandler) GetHealth(_ context.Context, _ api.GetHealthRequestObject) (api.GetHealthResponseObject, error) {
	return api.GetHealth200JSONResponse{Status: api.Ok}, nil
}

func (h *operationHandler) ListMeetingTypes(ctx context.Context, _ api.ListMeetingTypesRequestObject) (api.ListMeetingTypesResponseObject, error) {
	if h.meetingTypes == nil {
		return nil, errCatalogUnavailable
	}
	items, err := h.meetingTypes.ListMeetingTypes(ctx)
	if err != nil {
		return nil, err
	}
	responseItems := make([]api.MeetingType, 0, len(items))
	for _, item := range items {
		responseItems = append(responseItems, api.MeetingType{
			Id:              item.ID,
			Name:            item.Name,
			Description:     item.Description,
			DurationMinutes: item.DurationMinutes,
		})
	}
	return api.ListMeetingTypes200JSONResponse{Items: responseItems}, nil
}

var _ api.StrictServerInterface = (*operationHandler)(nil)
