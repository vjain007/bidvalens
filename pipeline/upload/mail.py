"""Real email for clarification letters, through AgentMail. Used only by the local program.

A letter goes to one address that the officer types, and always says that it is a test from invented companies.
Replies are read as plain text and shown to the officer. Their files are listed by name, never opened.
https://docs.agentmail.to/api-reference
"""

import json
import re
import urllib.error
import urllib.request
from datetime import UTC, datetime
from email.utils import parseaddr
from urllib.parse import quote, urlencode

from evaluate import adapter

URL = "https://api.agentmail.to/v0/inboxes/"
ADDRESS = re.compile(r"[^\s@<>,;:\"()\[\]\\]+@[^\s@<>,;:\"()\[\]\\]+\.[A-Za-z]{2,}")
NOTICE = (
    "THIS IS A TEST from BidVaLens, a demonstration of tender evaluation software. The buyer, the bidder and "
    "the tender below are invented. To see your answer appear in the demonstration, reply to this email, or write "
    "to {inbox} from this same address with {ref} in the subject."
)
REF = re.compile(r"(T\d|U[0-9a-f]{4})-B\d\d")  # a sample tender, or an uploaded one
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

    def send(self, to: str, subject: str, letter: str, ref: str) -> dict:
        to = to.strip()
        if not self.ready:
            raise ValueError("Email is not set up on this computer")
        if len(to) > 254 or not ADDRESS.fullmatch(to):
            raise ValueError("Type one full email address")
        if not letter.strip() or len(letter) > LONGEST:
            raise ValueError("The letter is empty or too long")
        if not REF.fullmatch(ref):
            raise ValueError("Unknown bid")
        at = datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")  # the service refuses +00:00
        subject = " ".join(subject.split())[:200]
        sent = self._call(
            "/messages/send",
            {
                "to": [to],
                "subject": f"[Test {ref}] {subject}",
                "text": f"{NOTICE.format(inbox=self.inbox, ref=ref)}\n\n{letter}",
            },
        )
        return {"to": to, "thread": sent["thread_id"], "ref": ref, "at": at, "inbox": self.inbox}

    def reply(self, thread: str, to: str = "", ref: str = "", at: str = "") -> dict | None:
        """The first message in the thread that we did not send, or a new email about the same letter."""
        if not re.fullmatch(r"[\w-]{1,100}", thread):
            raise ValueError("Unknown email thread")
        for m in self._call(f"/threads/{thread}").get("messages", []):
            sender = parseaddr(m.get("from") or "")[1]
            if sender.lower() != self.inbox.lower():
                return self._shown(m)
        return self._new(to, ref, at) if to and REF.fullmatch(ref) and at else None

    def _new(self, to: str, ref: str, at: str) -> dict | None:
        """A separate email counts only from the address we wrote to, after we wrote, with the letter's code."""
        query = urlencode(
            {"from": to, "subject": ref, "after": at, "ascending": "true", "limit": 20}
        )
        for m in self._call(f"/messages?{query}").get("messages", []):
            same = parseaddr(m.get("from") or "")[1].lower() == to.lower()
            if same and ref.lower() in (m.get("subject") or "").lower():
                return self._shown(self._call("/messages/" + quote(m["message_id"], safe="")))
        return None

    @staticmethod
    def _shown(m: dict) -> dict:
        text = (m.get("extracted_text") or m.get("text") or m.get("preview") or "").strip()
        return {
            "from": parseaddr(m.get("from") or "")[1],
            "at": m.get("timestamp") or "",
            "text": text[:LONGEST],
            "files": [str(a.get("filename") or "unnamed") for a in m.get("attachments") or []][:20],
        }
