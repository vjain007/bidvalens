"""Real email for clarification letters, through AgentMail. Used only by the local program.

A letter goes to one address that the officer types, and always says that it is a test from invented companies.
Replies are read as plain text and shown to the officer. Their files are listed by name, never opened.
https://docs.agentmail.to/api-reference
"""

import json
import re
import urllib.error
import urllib.request
from email.utils import parseaddr
from urllib.parse import quote

from evaluate import adapter

URL = "https://api.agentmail.to/v0/inboxes/"
ADDRESS = re.compile(r"[^\s@<>,;:\"()\[\]\\]+@[^\s@<>,;:\"()\[\]\\]+\.[A-Za-z]{2,}")
NOTICE = (
    "THIS IS A TEST from BidVaLens, a demonstration of tender evaluation software. The buyer, the bidder and "
    "the tender below are invented. Reply to this email and your answer will appear in the demonstration."
)
LONGEST = 10_000


class Mail:
    def __init__(self, inbox=None, key=None):
        s = adapter.settings()
        self.inbox = inbox or s.get("AGENTMAIL_INBOX", "")
        self._key = key or s.get("AGENTMAIL_API_KEY", "")

    @property
    def ready(self) -> bool:
        return bool(self.inbox and self._key)

    def _call(self, path: str, body=None) -> dict:
        request = urllib.request.Request(
            URL + quote(self.inbox, safe="") + path,
            None if body is None else json.dumps(body).encode(),
            {
                "Authorization": f"Bearer {self._key}",
                "Content-Type": "application/json",
                "User-Agent": "bidvalens",
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                return json.load(response)
        except urllib.error.HTTPError as e:
            why = {
                401: "the key was refused",
                403: "sending to this address is not allowed",
                429: "the sending limit is reached; try again later",
            }.get(e.code, f"it answered with error {e.code}")
            raise ValueError(f"The email service did not do this: {why}") from None
        except OSError:
            raise ValueError("The email service could not be reached") from None

    def send(self, to: str, subject: str, letter: str) -> dict:
        to = to.strip()
        if not self.ready:
            raise ValueError("Email is not set up on this computer")
        if len(to) > 254 or not ADDRESS.fullmatch(to):
            raise ValueError("Type one full email address")
        if not letter.strip() or len(letter) > LONGEST:
            raise ValueError("The letter is empty or too long")
        subject = " ".join(subject.split())[:200]
        sent = self._call(
            "/messages/send",
            {"to": [to], "subject": f"[Test] {subject}", "text": f"{NOTICE}\n\n{letter}"},
        )
        return {"to": to, "thread": sent["thread_id"]}

    def reply(self, thread: str) -> dict | None:
        """The first message in the thread that we did not send, or None."""
        if not re.fullmatch(r"[\w-]{1,100}", thread):
            raise ValueError("Unknown email thread")
        for m in self._call(f"/threads/{thread}").get("messages", []):
            sender = parseaddr(m.get("from") or "")[1]
            if sender.lower() == self.inbox.lower():
                continue
            text = (m.get("extracted_text") or m.get("text") or m.get("preview") or "").strip()
            return {
                "from": sender,
                "at": m.get("timestamp") or "",
                "text": text[:LONGEST],
                "files": [str(a.get("filename") or "unnamed") for a in m.get("attachments") or []][
                    :20
                ],
            }
        return None
