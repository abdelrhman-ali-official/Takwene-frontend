# DECISIONS.md

# AI-Assisted Development Decisions --- Takwene

## 1. What did AI generate for you, and what did you write or modify yourself?

AI assisted with generating backend and frontend code, components, and tests. I handled architecture decisions, reviewed the code, fixed bugs, and verified the final implementation.


## 2. What security issues did you find (or introduce) in the AI-generated code? How did you handle them?

- Prevented users from assigning themselves privileged roles during registration.
- Fixed an authentication issue where protected API endpoints returned 404 instead of 401.
- Enforced data integrity by preventing duplicate ISRCs and invalid track deletions.

## 3. One thing the AI got wrong that I had to fix. What was it and why?

I encountered more than one case where the generated implementation or
the AI's completion report did not accurately reflect the actual
backend/frontend behavior.

### Backend example: incorrect status-filter validation

During backend verification, I found that the Track list endpoint
accepted numeric enum values such as `status=1`, even though the
intended query contract used named status values. An explicitly empty
`status=` value was also being treated like an omitted filter and
returned `200 OK`.

The issue was caused by relying on enum parsing/binding behavior without
preserving whether the query parameter had actually been supplied.

I corrected the validation so that: - Omitted `status` remains a valid
request. - Supported named values such as `Draft`, `Submitted`, and
`Distributed` are accepted. - Numeric, unknown, and explicitly empty
status values return `400 Bad Request`.

I verified the behavior with API tests. This mattered because silently
accepting malformed filters can make clients believe a filter was
applied when it was not.

I also encountered an authentication-scheme mistake in an AI-generated
protected action: the default Identity cookie challenge caused an
unauthenticated API request to surface as `404` instead of `401`. I
corrected the action to explicitly use Bearer authentication and
verified both unauthenticated and JWT-authenticated requests.

### Frontend example: reported completion did not match the implementation

At one stage, an AI coding agent reported that requested frontend
functionality was complete, but reviewing the actual source code showed
that parts of the Artists management workflow and the Add Track workflow
were still missing.

I did not accept the completion report as proof. I checked the routes,
components, API calls, and user flows against the requirements, then
requested the missing implementation and verified it with tests and
browser checks.

These cases reinforced an important lesson: a successful build or an
AI-generated progress summary does not prove that a feature or API
contract is correct. The implementation must be inspected and tested
against the expected behavior.

------------------------------------------------------------------------


