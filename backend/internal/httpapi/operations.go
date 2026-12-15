package httpapi

import (
	"context"
	"errors"
	"time"

	"github.com/neotmiravsego/ai-for-developers-project-386/backend/internal/api"
	"github.com/neotmiravsego/ai-for-developers-project-386/backend/internal/domain"
)

var errCatalogUnavailable = errors.New("meeting type catalog unavailable")

type operationHandler struct {
	meetingTypes domain.MeetingTypeRepository
	schedule     domain.Schedule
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
		responseItems = append(responseItems, transportMeetingType(item))
	}
	return api.ListMeetingTypes200JSONResponse{Items: responseItems}, nil
}

func (h *operationHandler) CreateMeetingType(ctx context.Context, request api.CreateMeetingTypeRequestObject) (api.CreateMeetingTypeResponseObject, error) {
	if h.meetingTypes == nil {
		return nil, errCatalogUnavailable
	}
	if request.Body == nil {
		return api.CreateMeetingType400JSONResponse(invalidJSONError()), nil
	}
	normalized, fields := domain.NormalizeMeetingType(domain.MeetingTypeInput{
		ID:              request.Body.Id,
		Name:            request.Body.Name,
		Description:     request.Body.Description,
		DurationMinutes: request.Body.DurationMinutes,
	}, h.schedule.WorkingDayMinutes())
	if len(fields) > 0 {
		return api.CreateMeetingType422JSONResponse(api.ApiError{
			Code:    api.ValidationFailed,
			Message: "Проверьте поля формы",
			Fields:  &fields,
		}), nil
	}

	normalized.CreatedAt = time.Now().UTC()
	if err := h.meetingTypes.CreateMeetingType(ctx, normalized); err != nil {
		if errors.Is(err, domain.ErrMeetingTypeExists) {
			return api.CreateMeetingType409JSONResponse(api.ApiError{
				Code:    api.MeetingTypeExists,
				Message: "Тип встречи с таким идентификатором уже существует",
			}), nil
		}
		return nil, err
	}
	return api.CreateMeetingType201JSONResponse(transportMeetingType(normalized)), nil
}

func transportMeetingType(item domain.MeetingType) api.MeetingType {
	return api.MeetingType{
		Id:              item.ID,
		Name:            item.Name,
		Description:     item.Description,
		DurationMinutes: item.DurationMinutes,
	}
}

var _ api.StrictServerInterface = (*operationHandler)(nil)
