import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_smart_rescheduling_missed_task_detection_and_slot_fitting():
    """
    Validates:
    - Missed task: Java DSA practice scheduled at 19:00 (7:00 PM).
    - Current time: 20:00 (8:00 PM).
    - Calendar event: Dinner from 20:00 to 21:00.
    - Result: detects missed task and proposes free slot 21:00-22:00 (9:00–10:00 PM).
    - Prompt matches:
      'You missed Java DSA practice.
       You have a free slot from 9:00–10:00 PM.
       Would you like me to move it there?'
    - Deadline preserved.
    - User confirmation required.
    """
    payload = {
        "currentUserTime": "2026-10-15T20:00:00.000Z",
        "timezone": "UTC",
        "tasks": [
            {
                "id": "task-java-dsa",
                "title": "Java DSA practice",
                "startTime": "19:00",
                "endTime": "20:00",
                "date": "2026-10-15",
                "status": "TODO",
                "priority": "HIGH",
                "estimatedMinutes": 60,
                "deadline": "2026-10-15T23:00:00.000Z",
            }
        ],
        "calendarEvents": [
            {
                "id": "event-dinner",
                "title": "Dinner with Family",
                "startTime": "20:00",
                "endTime": "21:00",
            }
        ],
    }

    response = client.post("/api/v1/planner/smart-reschedule", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()

    assert data["success"] is True
    assert data["missedTasksCount"] == 1
    assert len(data["proposals"]) == 1

    proposal = data["proposals"][0]
    assert proposal["taskId"] == "task-java-dsa"
    assert proposal["taskTitle"] == "Java DSA practice"
    assert proposal["originalTimeFormatted"] == "7:00 PM"
    assert "You missed Java DSA practice." in proposal["missedMessage"]

    # Slot must be 9:00–10:00 PM (21:00-22:00)
    rec_slot = proposal["recommendedSlot"]
    assert rec_slot["startTime"] == "21:00"
    assert rec_slot["endTime"] == "22:00"
    assert rec_slot["formattedSlot"] == "9:00–10:00 PM"

    # Message must match exact user format
    expected_message = (
        "You missed Java DSA practice.\n\n"
        "You have a free slot from 9:00–10:00 PM.\n\n"
        "Would you like me to move it there?"
    )
    assert proposal["proposalPrompt"] == expected_message

    # Safety constraints:
    assert proposal["deadlinePreserved"] is True
    assert proposal["requiresConfirmation"] is True


def test_smart_rescheduling_ask_ai():
    """
    Validates interactive Ask AI consultation for rescheduling.
    """
    payload = {
        "task": {
            "id": "task-java-dsa",
            "title": "Java DSA practice",
            "priority": "HIGH",
            "estimatedMinutes": 60,
        },
        "userQuestion": "Can I split this practice into two sessions?",
    }

    response = client.post("/api/v1/planner/smart-reschedule/ask-ai", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()

    assert data["success"] is True
    assert "split" in data["answer"].lower()
    assert data["recommendedAction"] in ("RESCHEDULE", "SKIP_TODAY")
    assert len(data["alternativeSuggestions"]) > 0
