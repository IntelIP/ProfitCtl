import contextlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import types
import unittest
import uuid
from unittest.mock import Mock, patch

from profitctl_agent import design_hook as hook


QUESTION = "Should we separate Condere's report assembly stage from the main service with a queue?"
PROPOSAL = "I recommend splitting Condere report assembly into a worker behind a queue."


class NativeHook(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.directory = Path(directory).resolve()
        self.checkout = self.directory / "project"
        self.checkout.mkdir()
        self.socket = self.directory / "service.sock"
        self.routes = self.directory / "routes.json"
        self.route = {"profile": "condere-queue", "project": "Condere", "roots": [str(self.checkout)],
                      "topics": ["queue", "message broker"], "workloads": ["report assembly", "assemble reports"]}
        self.write_routes([self.route])
        service = types.ModuleType("profitctl_agent.design_service")
        service.request = self.request = Mock(return_value={"summary": "Modeled estimate USD 18 monthly."})
        self.enterContext(patch.dict(sys.modules, {service.__name__: service}))
        self.enterContext(contextlib.chdir(self.checkout))
        self.enterContext(patch.dict("os.environ", {"PROFITCTL_DESIGN_HOOK": ""}))

    def write_routes(self, routes):
        self.routes.write_text(json.dumps({"version": 1, "routes": routes}))
        self.routes.chmod(0o600)

    def event(self, event="UserPromptSubmit", text=QUESTION, **fields):
        payload = {"hook_event_name": event, "cwd": str(self.checkout), "transcript_path": "/never/read",
                   "session_id": str(uuid.uuid4()), **fields}
        if event == "Stop":
            payload.setdefault("stop_hook_active", False)
            payload["last_assistant_message"] = text
        else:
            payload["prompt"] = text
        return hook.handle(payload, self.socket, self.routes)

    def test_scoped_native_prompt_and_response_content(self):
        extra = self.event(text=QUESTION + " Private unrelated material 79_xyz.")["hookSpecificOutput"]
        self.assertEqual(extra["hookEventName"], "UserPromptSubmit")
        self.assertIn("USD 18", extra["additionalContext"])
        self.assertIn("least-privilege", extra["additionalContext"])
        self.assertNotIn("79_xyz", str(extra))
        self.request.assert_called_once_with(self.socket, {"action": "review", "profile": "condere-queue"}, timeout=1.0)

    def test_stop_and_other_events_never_block_or_add_context(self):
        for event in ("Stop", "SubagentStop", "PreToolUse"):
            self.assertIsNone(self.event(event, PROPOSAL))
        self.assertIsNone(self.event(text=hook.CONTINUATION + QUESTION))
        self.request.assert_not_called()

    def test_agent_and_harness_messages_are_not_human_proposals(self):
        for text in ["Another Claude session sent a message:\n<agent-message>\nUse Workers Builds for previews and "
                     "move tests to GitHub Actions. Build events go to a queue and a notifier worker.\n</agent-message>",
                     "[SYSTEM NOTIFICATION - NOT USER INPUT] <task-notification> Agent finished: deploy the worker "
                     "queue design </task-notification>",
                     "<system-reminder>Add a queue for report assembly.</system-reminder> " + QUESTION]:
            with self.subTest(text=text[:40]):
                self.assertIsNone(self.event(text=text))
        self.request.assert_not_called()

    def test_everyday_planning_prompts_stay_silent(self):
        for text in ["I still want to use Grok Build as well", "Let's do the signins",
                     "Remove the key and rotate it. Remove Plane",
                     "We want to leverage Linear and Github Spec Kit.",
                     "Let's login to these subscriptions and set the CLIs up with the latest versions and plan our "
                     "MCPs and Skill connections, etc along with Herdr setup",
                     "Remove the Stop hook now and start the ProfitCtl fixes"]:
            with self.subTest(text=text):
                self.assertIsNone(self.event(text=text))

    def test_advises_once_per_session_and_topic(self):
        session = "session-a"
        self.write_routes([{**self.route, "infer_project": True}])
        first = self.event(text=QUESTION, session_id=session)
        self.assertIn("USD 18", first["hookSpecificOutput"]["additionalContext"])
        self.assertIsNone(self.event(text=PROPOSAL, session_id=session))
        generic = self.event(text="Add two database replicas for the east region.", session_id=session)
        self.assertIn("inline", generic["hookSpecificOutput"]["additionalContext"])
        self.assertIsNone(self.event(text="Move audit events into a dedicated data store.", session_id=session))
        self.assertIsNotNone(self.event(text=QUESTION, session_id="session-b"))
        self.assertIsNotNone(self.event(text=QUESTION, session_id=None))
        self.assertIsNotNone(self.event(text=QUESTION, session_id=None))
        state = self.directory / hook.STATE_DIR
        self.assertEqual(state.stat().st_mode & 0o777, 0o700)
        self.assertTrue(all(p.stat().st_size == 0 for p in state.iterdir() if not p.name.startswith("count-")))
        self.assertNotIn(session, " ".join(p.name for p in state.iterdir()))

    def test_counts_outcomes_without_recording_text(self):
        self.event(text="Show today's calendar.", session_id="s")
        self.event(text="<task-notification>Add a queue for report assembly.</task-notification>", session_id="s")
        self.event(text=QUESTION, session_id="s")
        self.event(text=QUESTION, session_id="s")
        with patch.dict("os.environ", {"PROFITCTL_DESIGN_HOOK": "off"}):
            self.event(session_id="s")
        state = self.directory / hook.STATE_DIR
        counts = {p.name.removeprefix("count-"): p.stat().st_size for p in state.glob("count-*")}
        self.assertEqual(counts, {"prompt": 4, "envelope": 1, "advised-profile": 1, "repeat": 1, "off": 1})
        self.assertTrue(all(p.read_bytes() == b"." * p.stat().st_size for p in state.glob("count-*")))

    def test_antigravity_pre_invocation_uses_last_user_input_once(self):
        def invoke(text, conversation="conv-1"):
            return hook.handle({"hookEventName": "PreInvocation", "lastUserInput": text, "cwd": str(self.checkout),
                                "conversationId": conversation, "invocationNum": 1,
                                "transcriptPath": "/never/read"}, self.socket, self.routes)
        first = invoke("Add two database replicas for the east region.")
        guidance = first["injectSteps"][0]["systemMessage"]["systemMessage"]
        self.assertIn("least-privilege", guidance)
        self.assertIsNone(invoke("Add two database replicas for the east region."))
        self.assertIsNone(invoke("Let's do the signins", "conv-2"))
        self.assertIsNone(invoke("<task-notification>Add a queue for report assembly.</task-notification>", "conv-3"))
        self.assertIsNone(hook.handle({"hookEventName": "PreToolUse", "lastUserInput": QUESTION}, self.socket, self.routes))

    def test_unattended_runs_can_turn_the_hook_off(self):
        for value in ("off", "0", "false", " OFF "):
            with self.subTest(value=value), patch.dict("os.environ", {"PROFITCTL_DESIGN_HOOK": value}):
                self.assertIsNone(self.event())
        self.assertIsNotNone(self.event())

    def test_generic_proposals_do_not_use_prepared_prices(self):
        for text in ["Add two database replicas for the east region.",
                     "Move audit events into a dedicated data store.",
                     "Separate the export service and add a queue.",
                     "Condere should migrate the store to a second region."]:
            with self.subTest(text=text):
                context = self.event(text=text)["hookSpecificOutput"]["additionalContext"]
                for term in ("profitctl_review_design", "Security+", "missing measurements", "failure"):
                    self.assertIn(term, context)
                self.assertNotIn("USD 18", context)
        self.request.assert_not_called()

    def test_named_project_requires_both_the_workload_and_the_proposed_change(self):
        for proposal in ["Condere should add a queue for billing emails.",
                         "Deploy a Redis cache for Condere report assembly.",
                         "Add a Redis cache to the Condere report assembly queue.",
                         "Condere should replace the report assembly queue with a Redis cache.",
                         "Use a cache for Condere report assembly instead of a queue.",
                         "Add a queue for Condere billing emails. Deploy a cache for report assembly."]:
            with self.subTest(proposal=proposal):
                result = self.event(text=proposal)["hookSpecificOutput"]["additionalContext"]
                self.assertIn("inline", result)
                self.assertNotIn("USD", result)
        legacy = {k: v for k, v in self.route.items() if k != "workloads"}
        self.write_routes([legacy])
        self.assertIn("inline", self.event()["hookSpecificOutput"]["additionalContext"])
        self.request.assert_not_called()

    def test_dedicated_directory_can_identify_a_project_unless_other_project_is_named(self):
        natural = "Should we put report assembly behind a queue?"
        self.assertIn("inline", self.event(text=natural)["hookSpecificOutput"]["additionalContext"])
        self.write_routes([{**self.route, "infer_project": True}])
        self.assertIn("USD 18", self.event(text=natural)["hookSpecificOutput"]["additionalContext"])
        for prompt in ["For OtherApp, put report assembly behind a queue.",
                       "Move OtherApp's report assembly behind a queue.",
                       "We fixed Condere yesterday. For OtherApp, put report assembly behind a queue."]:
            self.assertIn("inline", self.event(text=prompt)["hookSpecificOutput"]["additionalContext"])
        self.write_routes([{**self.route, "infer_project": True},
                           {**self.route, "project": "OtherApp", "profile": "other-queue"}])
        self.assertIn("inline", self.event(text=natural)["hookSpecificOutput"]["additionalContext"])
        self.request.assert_called_once()

    def test_wrong_project_directory_scope_multiple_projects_and_prompt_paths(self):
        other = self.directory / "other"
        other.mkdir()
        for cwd in [str(other), str(self.checkout) + "-copy", str(self.checkout / ".." / "project"), ".", None]:
            with self.subTest(cwd=cwd):
                self.assertIn("inline", self.event(cwd=cwd)["hookSpecificOutput"]["additionalContext"])
        with contextlib.chdir(other):
            self.assertIn("inline", self.event()["hookSpecificOutput"]["additionalContext"])
        self.write_routes([self.route, {**self.route, "project": "Second", "profile": "second-queue"}])
        self.assertIn("inline", self.event(text=QUESTION + " Compare Second too.")["hookSpecificOutput"]["additionalContext"])
        self.write_routes([self.route, {**self.route, "profile": "ambiguous-other-report"}])
        self.assertIn("inline", self.event()["hookSpecificOutput"]["additionalContext"])
        self.request.assert_not_called()

    def test_unrelated_transcript_and_unknown_event_silent(self):
        for text in ("Show today's calendar.", "Please add a test for the queue.", "List the running services.",
                     "Explain the difference between a queue and a database.", "Add a song to my queue.",
                     "Use the grocery store near home.", "", None):
            self.assertIsNone(self.event(text=text))
        target = self.checkout / "transcript.json"
        target.write_text(PROPOSAL)
        self.assertIsNone(self.event(text=None, transcript_path=str(target)))
        self.request.assert_not_called()

    def test_outage_and_untrusted_routes_use_generic_help(self):
        self.request.side_effect = OSError("private error 77_x")
        context = self.event()["hookSpecificOutput"]["additionalContext"]
        self.assertIn("unavailable", context)
        self.assertNotIn("77_x", context)
        self.request.reset_mock()
        self.routes.chmod(0o666)
        self.assertIn("inline", self.event()["hookSpecificOutput"]["additionalContext"])
        self.routes.unlink()
        self.routes.symlink_to(self.checkout/"routes.json")
        (self.checkout/"routes.json").write_text(json.dumps({"version": 1, "routes": [self.route]}))
        self.assertIn("inline", self.event()["hookSpecificOutput"]["additionalContext"])
        self.request.assert_not_called()

    def test_cli_silence_for_malformed_or_oversize_input_and_bounded_summary(self):
        module = str(Path(hook.__file__).resolve())
        for raw in (b"{bad", b"[" * 3500, b"x" * (hook.MAX_INPUT+1),
                    json.dumps({"hook_event_name": "UserPromptSubmit", "prompt": "How are you?"}).encode()):
            got = subprocess.run([sys.executable, module, "--socket", str(self.socket), "--routes", str(self.routes)],
                                 input=raw, capture_output=True, check=True, timeout=4)
            self.assertEqual((got.stdout, got.stderr), (b"", b""))
        self.request.return_value = {"summary": "𝄞" * 10000 + "secret-tail"}
        result = self.event()
        self.assertLess(len(json.dumps(result, ensure_ascii=False).encode()), 8192)
        self.assertNotIn("secret-tail", str(result))
