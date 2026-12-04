# Spec: Trip Filtering, Keyword Search, and Pagination

## Feature
Add Region and Season filtering, keyword search, and paginated results to the public Trip List page and Trips API.

## User Story
As a user, I want to filter trips by region or season and search trip names or descriptions so that I can find trips that match my interests and browse the results in manageable pages.

## Route
Trip List Page:
- `/trips`

API Route:
- `/api/trips`

## Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| region | string | all | Optional exact-match region filter |
| season | string | all | Optional exact-match best-season filter |
| search | string | empty | Optional keyword matched against trip names or descriptions |
| page | number | 1 | The page of matching trips to return |
| limit | number | 10 | Number of trips returned per page, up to 100 |

### Example Request

```text
GET /api/trips?region=central&season=autumn&search=alpine&page=1&limit=10
```

## API Response

```json
{
  "items": [],
  "page": 1,
  "pageSize": 10,
  "totalItems": 0,
  "totalPages": 0
}
```

## Response Metadata

| Property | Description |
|----------|-------------|
| items | Trips matching the filters and keyword on the requested page |
| page | Current page number |
| pageSize | Maximum number of records returned |
| totalItems | Total number of trips matching the filters and keyword |
| totalPages | Total number of pages available for the matching trips |

## Validation Rules

- Missing or invalid page defaults to 1.
- Missing or invalid limit defaults to 10.
- Limit is capped at 100.
- Region and season filters use exact matches; `all` means no filter.
- Search text is trimmed and matched case-insensitively as literal text.
- A keyword matches when it appears in either the trip name or description.
- When multiple filters and a keyword are provided, all selected filters must match, and the keyword must match either the name or description.
- Pagination metadata is calculated from the filtered and searched results.
- The API returns only the requested page of matching trips.

## UI Requirements

The `/trips` page displays:

- Existing Region dropdown
- Existing Season dropdown
- Keyword search input
- Previous button
- Current page indicator
- Next button

Behavior:

- Changing Region or Season reloads results and returns to page 1.
- Entering or clearing a keyword reloads results and returns to page 1.
- Previous and Next load the corresponding page of matching results.
- Pagination controls reflect the current result set and are disabled when no further page is available.
- A message is displayed when no trips match the current criteria.

## Technical Implementation

### Backend

Updated:
- `src/controllers/trips.js`
- `src/routes/api-routes.js`

Uses:
- Existing paginated trip queries and count operation in `src/models/trips.js`

Added:
- Optional Region, Season, and keyword filters
- Case-insensitive literal keyword matching against trip names and descriptions
- Pagination defaults and a maximum page size
- OpenAPI documentation for the query parameters

### Frontend

Updated:
- `src/views/trips/list.ejs`
- `public/js/main.js`

Added:
- Keyword search input
- Requests to `/api/trips` with the current filters, keyword, page, and limit
- Result rendering and pagination updates after each response
- Protection against older search requests replacing results from the latest request

## Acceptance Criteria

- User can load the Trip List page.
- User can filter trips by Region, Season, or both.
- User can search case-insensitively in trip names and descriptions.
- Search terms are treated as literal text.
- Filters and keyword search can be combined.
- Changing filters or the keyword resets results to page 1.
- Results are displayed in pages of up to 10 trips by default.
- Previous and Next navigate the matching result pages.
- API returns pagination metadata based on the matching result set.
- Invalid pagination values use the documented defaults, and the limit does not exceed 100.
- ESLint passes with no errors.
