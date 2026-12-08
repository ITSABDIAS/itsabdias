"""Run after obtaining a Lovable test-user session; never prints credentials."""
import asyncio
import unittest
from pathlib import Path
from playwright.async_api import async_playwright
from lovable_playwright_defaults import signed_in_context


class SecurityAccessTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.playwright = await async_playwright().start()
        self.browser = await self.playwright.chromium.launch(headless=True)
        self.context = await signed_in_context(self.browser)
        self.page = await self.context.new_page()
        self.rest_base = None
        self.headers = None
        self.errors = []
        ready = asyncio.Event()
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))

        async def capture(request):
            if "/rest/v1/" in request.url:
                headers = await request.all_headers()
                if headers.get("authorization"):
                    self.rest_base = request.url.split("/rest/v1/")[0] + "/rest/v1/"
                    self.headers = {key: headers[key] for key in ("authorization", "apikey") if key in headers}
                    ready.set()

        self.page.on("request", capture)
        await self.page.goto("http://localhost:8080/profile", wait_until="networkidle")
        await self.page.get_by_role("button", name="Editar perfil", exact=True).wait_for()
        await asyncio.wait_for(ready.wait(), timeout=20)
        self.assertIsNotNone(self.rest_base, "Authenticated app requests must be observed")
        self.assertIsNotNone(self.headers)
        account = await self.context.request.get(self.rest_base.replace("/rest/v1/", "/auth/v1/user"), headers=self.headers)
        self.assertEqual(account.status, 200, "Test account must actually be signed in")
        self.user_id = (await account.json())["id"]

    async def asyncTearDown(self):
        await self.browser.close()
        await self.playwright.stop()

    async def rpc(self, name, data):
        return await self.context.request.post(self.rest_base + "rpc/" + name, headers=self.headers, data=data)

    async def test_private_access_and_academy(self):
        for name in ("is_plus", "is_premium"):
            own = await self.rpc(name, {"_user_id": self.user_id})
            self.assertEqual(own.status, 200, "Own membership remains accessible")
            self.assertIs(await own.json(), False, "A free test user must not gain paid access")
        stranger = "00000000-0000-4000-8000-000000000099"
        private_calls = [
            ("is_plus", {"_user_id": stranger}),
            ("is_premium", {"_user_id": stranger}),
            ("member_level", {"_uid": stranger}),
            ("cosmetic_allowed", {"_uid": stranger, "_id": "membership-plus-avatar", "_kind": "avatar"}),
            ("staff_program_progress", {"_user": stranger}),
            ("staff_exam_policy", {"_uid": stranger, "_exam_id": stranger}),
        ]
        for name, data in private_calls:
            with self.subTest(private_function=name):
                response = await self.rpc(name, data)
                self.assertIn(response.status, (401, 403), name + " must reject another user's identifier")

        for name, data in [
            ("academy_enroll", {"_course_id": stranger}),
            ("academy_start_lesson", {"_lesson_id": stranger}),
            ("academy_complete_lesson", {"_lesson_id": stranger, "_minutes": 999999}),
        ]:
            response = await self.rpc(name, data)
            self.assertIn(response.status, (401, 403), "Unavailable Academy content must be rejected")

        courses = await self.context.request.get(self.rest_base + "academy_lessons?select=id,course_id&limit=1", headers=self.headers)
        lessons = await courses.json()
        self.assertEqual(courses.status, 200)
        self.assertGreater(len(lessons), 0, "Verify Academy protection against a real published lesson")
        if lessons:
            lesson = lessons[0]
            for table, payload in [
                ("academy_lesson_progress", {"user_id": self.user_id, "course_id": lesson["course_id"], "lesson_id": lesson["id"]}),
                ("academy_enrollments", {"user_id": self.user_id, "course_id": lesson["course_id"], "progress_percent": 100}),
                ("academy_certificates", {"user_id": self.user_id, "course_id": lesson["course_id"], "code": "TEST-FORBIDDEN"}),
            ]:
                response = await self.context.request.post(self.rest_base + table, headers=self.headers, data=payload)
                self.assertIn(response.status, (401, 403), "Direct writes must not manufacture Academy progress")
            start = await self.rpc("academy_start_lesson", {"_lesson_id": lesson["id"]})
            self.assertEqual(start.status, 200)
            finish = await self.rpc("academy_complete_lesson", {"_lesson_id": lesson["id"], "_minutes": 999999})
            self.assertIn(finish.status, (401, 403), "Self-reported time must not skip the server study interval")

        announcements = await self.context.request.get(self.rest_base + "announcements?select=audience", headers=self.headers)
        self.assertEqual(announcements.status, 200)
        self.assertTrue(all(row["audience"] == "all" for row in await announcements.json()))
        self.assertEqual(self.errors, [], "Signed-in profile should have no runtime errors")
        screenshot = Path("/tmp/browser/security/profile.png")
        screenshot.parent.mkdir(parents=True, exist_ok=True)
        await self.page.screenshot(path=str(screenshot))


if __name__ == "__main__":
    unittest.main()