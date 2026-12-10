from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

import db
import utils


class TestMogVibeCore(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        db.DB_PATH = Path(self.tmpdir.name) / "test.db"
        db.init_db()

    def tearDown(self) -> None:
        self.tmpdir.cleanup()

    def _create_user(
        self,
        uid: int,
        name: str = "Test",
        age: int = 23,
        gender: str = "m",
        look_for: str = "all",
        goal: str = "any",
        city: str = "Москва",
        bio: str = "Привет",
        topic: str = "romance",
    ) -> None:
        db.upsert_user(
            user_id=uid,
            username=f"user{uid}",
            name=name,
            age=age,
            gender=gender,
            look_for=look_for,
            goal=goal,
            city=city,
            bio=bio,
            photo_id=f"photo_{uid}",
            topic=topic,
        )

    def test_wal_and_extended_filtering(self) -> None:
        with db._connect() as conn:
            mode = conn.execute("PRAGMA journal_mode;").fetchone()[0]
            self.assertEqual(mode.lower(), "wal")

        self._create_user(1, age=24, gender="m", look_for="f", city="Москва")
        self._create_user(2, age=22, gender="f", look_for="m", city="Москва", topic="sport")
        self._create_user(3, age=26, gender="f", look_for="m", city="Питер", topic="creative")

        db.set_body_info(2, "170 см", "Стройное", weight_kg=55)
        db.set_zodiac(2, "Лев")
        db.set_habits(2, "Не курю · Не пью", smoking="Не курю", drinking="Не пью")
        db.set_verified(2, True)

        db.set_body_info(3, "162 см", "Обычное", weight_kg=52)
        db.set_zodiac(3, "Рыбы")
        db.set_habits(3, "Курю · Иногда", smoking="Курю", drinking="Иногда")

        db.update_filters(
            1,
            min_age=18,
            max_age=30,
            min_height=168,
            max_height=180,
            min_weight=50,
            max_weight=60,
            zodiac="Лев",
            smoking="Не курю",
            verified_only=True,
        )
        cand = db.get_next_candidate(1)
        self.assertIsNotNone(cand)
        self.assertEqual(cand["user_id"], 2)

        # Narrow height out -> no candidate
        db.update_filters(1, min_height=180, max_height=200)
        self.assertIsNone(db.get_next_candidate(1))

    def test_ranks_and_subscriptions(self) -> None:
        self._create_user(10, name="Алиса")
        self._create_user(20, name="Макс")
        db.save_like(10, 20, True)
        u20 = db.get_user(20)
        self.assertEqual(u20["likes_count"], 1)

        self.assertEqual(utils.get_rank_by_likes(0)[0], "spark")
        self.assertEqual(utils.get_rank_by_likes(35)[0], "magnet")
        self.assertEqual(utils.get_rank_by_likes(1600)[0], "legend")

        db.activate_subscription(10, "lite", days=30)
        self.assertEqual(db.get_swipe_limit(10), 100)
        db.activate_subscription(10, "premium", days=30)
        self.assertEqual(db.get_swipe_limit(10), 9999)

    def test_mutual_blind_reveal_and_end_chat(self) -> None:
        self._create_user(10, name="Алиса")
        self._create_user(20, name="Макс")

        self.assertIsNone(db.find_or_queue_blind(10, topic="night_vibe"))
        partner = db.find_or_queue_blind(20, topic="night_vibe")
        self.assertEqual(partner, 10)

        db.start_blind_session(10, 20, topic="night_vibe")
        self.assertTrue(db.is_blind_session(10, 20))
        self.assertEqual(db.request_blind_reveal(10, 20), "waiting")
        self.assertEqual(db.request_blind_reveal(20, 10), "both")
        self.assertFalse(db.is_blind_session(10, 20))

        ended_partner = db.end_chat_pair(10)
        self.assertEqual(ended_partner, 20)
        self.assertIsNone(db.get_active_chat(10))

    def test_payment_idempotency_and_referrals(self) -> None:
        self._create_user(1)
        self._create_user(2)
        self.assertTrue(db.record_payment(1, "chg_abc", "stars:sub_lite", 49, "XTR"))
        self.assertFalse(db.record_payment(1, "chg_abc", "stars:sub_lite", 49, "XTR"))
        self.assertFalse(db.apply_referral(1, 1))
        self.assertTrue(db.apply_referral(2, 1))
        self.assertEqual(db.get_swipe_limit(1), 40)

    def test_captions_escape_html(self) -> None:
        self._create_user(55, name="<b>Иван</b>", bio="A < B & C > D")
        u = db.get_user(55)
        goals = {"any": "🎲 Без разницы"}
        caption = utils.format_profile_caption(u, goals)
        self.assertIn("&lt;b&gt;Иван&lt;/b&gt;", caption)
        self.assertIn("A &lt; B &amp; C &gt; D", caption)
        self.assertIn("Ранг:", caption)


if __name__ == "__main__":
    unittest.main()
