# Spec: Trip List Pagination

## Feature
Add pagination support to the public Trip List page and Trips API.

## User Story
As a user, I want to browse trips in smaller result sets so that the page remains easy to navigate and can support larger numbers of trips in the future.

## Route
Trip List Page:
- `/trips`

API Route:
- `/api/trips`

## Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|----------|-------------|
| page | number | 1 | The page of trips to return |
| limit | number | 10 | Number of trips returned per page |

### Example Request

```text
GET /api/trips?page=1&limit=10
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
|-----------|-------------|
| items | The trips returned for the requested page |
| page | Current page number |
| pageSize | Maximum number of records returned |
| totalItems | Total matching trips |
| totalPages | Total number of pages available |

## Validation Rules

- Missing page defaults to 1.
- Missing limit defaults to 10.
- Pagination metadata is always returned with the response.
- The API returns only the requested page of records.

## UI Requirements

The `/trips` page displays:

- Previous button
- Current page indicator
- Next button

Example:

```text
Previous | Page 1 of 3 | Next
```

## Technical Implementation

### Backend

Updated:
- `src/controllers/trips.js`
- `src/models/trips.js`

Added:
- Pagination query parameters (`page`, `limit`)
- Pagination metadata (`page`, `pageSize`, `totalItems`, `totalPages`)
- Database result limiting using Mongoose `skip()` and `limit()`

### Frontend

Updated:
- `src/views/trips/list.ejs`
- `public/js/main.js`

Added:
- Pagination controls
- Pagination metadata display
- Requests to `/api/trips?page={page}&limit=10`

## Acceptance Criteria

- User can load the Trip List page.
- Trips are loaded from `/api/trips`.
- API supports page and limit query parameters.
- API returns pagination metadata.
- Trip page displays pagination controls.
- Current page information is displayed.
- Results are returned in sets of up to 10 trips per page.
- ESLint passes with no errors.