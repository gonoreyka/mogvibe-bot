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
        db.update_user_field(55, "mood_status", "Ищу <кофе> & кино")
        db.update_user_field(55, "card_frame", "holo")
        u = db.get_user(55)
        goals = {"any": "🎲 Без разницы"}
        caption = utils.format_profile_caption(u, goals)
        self.assertIn("&lt;b&gt;Иван&lt;/b&gt;", caption)
        self.assertIn("A &lt; B &amp; C &gt; D", caption)
        self.assertIn("Ищу &lt;кофе&gt; &amp; кино", caption)
        self.assertIn("Голограмма", caption)
        self.assertIn("Ранг:", caption)

    def test_wheel_rooms_gifts_and_blind_modes(self) -> None:
        self._create_user(100, name="Кира")
        self._create_user(200, name="Артём")

        # Free user gets 1 daily spin
        left, limit = db.get_wheel_spins_status(100)
        self.assertEqual((left, limit), (1, 1))
        res1 = db.spin_daily_wheel(100)
        self.assertIsNotNone(res1)
        self.assertEqual(res1["spins_left"], 0)
        self.assertIsNone(db.spin_daily_wheel(100))

        # Upgrading to Lite grants 2 spins/day (1 remaining after 1 used)
        db.activate_subscription(100, "lite", days=30)
        left_lite, max_lite = db.get_wheel_spins_status(100)
        self.assertEqual((left_lite, max_lite), (1, 2))

        # Free user in Anonymous Room gets 5 messages/day
        for i in range(5):
            r = db.post_anon_room_message(200, "night_vibe", f"Привет #{i}")
            self.assertTrue(r["ok"])
            self.assertFalse(r["is_vip"])
        blocked = db.post_anon_room_message(200, "night_vibe", "Шестое сообщение")
        self.assertFalse(blocked["ok"])

        # Premium user gets VIP flag and unlimited room messages
        db.activate_subscription(100, "premium", days=30)
        vip_post = db.post_anon_room_message(100, "night_vibe", "Всем ночного вайба!")
        self.assertTrue(vip_post["ok"])
        self.assertTrue(vip_post["is_vip"])
        msgs = db.get_anon_room_messages("night_vibe", limit=10)
        self.assertEqual(len(msgs), 6)

        # Match pixel gift records message and boosts partner likes_count
        before_likes = db.get_user(200)["likes_count"] or 0
        db.send_match_gift(100, 200, "dragon", "🐉 Золотой дракон", 8)
        after_likes = db.get_user(200)["likes_count"] or 0
        self.assertEqual(after_likes, before_likes + 8)

        # Blind mode Truth or Dare persistence & tier checks
        db.start_blind_session(100, 200, topic="romance", mode="truth_or_dare")
        self.assertEqual(db.get_blind_session_mode(100, 200), "truth_or_dare")
        self.assertFalse(utils.can_use_tier("free", "lite"))
        self.assertTrue(utils.can_use_tier("plus", "lite"))
        self.assertTrue(utils.can_use_tier("premium", "premium"))

    def test_posts_anon_likes_and_mini_games(self) -> None:
        self._create_user(301, name="Алина")
        self._create_user(302, name="Макс")

        # Default balance is 0 stars; after topping up 50 stars, sending a 10-star anonymous like deducts 10 stars
        self.assertEqual(db.get_stars_balance(301), 0)
        db.add_stars_balance(301, 50)
        db.add_stars_balance(302, 50)
        res = db.send_anon_like_with_stars(301, 302)
        self.assertTrue(res["ok"])
        self.assertEqual(res["balance"], 40)
        self.assertEqual(db.get_stars_balance(301), 40)

        # Create post and send both normal and 10-star anonymous likes
        post_id = db.create_post(301, "romance", "Иду пить фильтр-кофе на закате!")
        posts = db.get_recent_posts(limit=5)
        self.assertEqual(len(posts), 1)
        self.assertEqual(posts[0]["id"], post_id)

        like_res = db.like_post(302, post_id, anonymous=False)
        self.assertTrue(like_res["ok"])
        self.assertTrue(like_res["matched"])  # 301 already anon-liked 302

        anon_post_res = db.like_post(302, post_id, anonymous=True)
        self.assertTrue(anon_post_res["ok"])
        self.assertEqual(anon_post_res["balance"], 40)

        # Mini-game rewards capped at 3 per day
        for _ in range(3):
            g = db.claim_mini_game_reward(301, score=16)
            self.assertTrue(g["awarded"])
        fourth = db.claim_mini_game_reward(301, score=16)
        self.assertFalse(fourth["awarded"])

    def test_numerology_teleport_games_leaderboard_and_mystery_gifts(self) -> None:
        self._create_user(401, name="Артём", city="Москва", gender="m", look_for="f")
        self._create_user(402, name="Милана", city="Сочи", gender="f", look_for="m")
        self._create_user(403, name="Полина", city="Казань", gender="f", look_for="m")

        # Pythagorean Numerology (including master number 11)
        self.assertEqual(utils.calculate_life_path_number("1999-11-11"), 5)
        self.assertEqual(utils.calculate_life_path_number("2000-02-07"), 11)
        num = utils.compute_numerology_compatibility("2000-02-07", "2001-07-19")
        self.assertGreaterEqual(num["score"], 60)
        self.assertLessEqual(num["score"], 99)

        # City Teleport filter finds user in Сочи even though searcher lives in Москва
        db.update_filters(401, search_city="Сочи", max_distance_km=50)
        cand = db.get_next_candidate(401)
        self.assertIsNotNone(cand)
        self.assertEqual(cand["user_id"], 402)

        # Mini-game Co-Op Leaderboard
        self.assertTrue(db.record_game_score(401, "coop_duel", 28, partner_name="Милана"))
        self.assertFalse(db.record_game_score(401, "coop_duel", 20, partner_name="Милана"))
        self.assertTrue(db.record_game_score(402, "coop_duel", 34, partner_name="Артём"))
        top = db.get_game_leaderboard("coop_duel", limit=5)
        self.assertEqual(top[0]["user_id"], 402)
        self.assertEqual(top[0]["score"], 34)

        # Hidden Telegram Star Gift Relay + Unboxing
        db.add_stars_balance(401, 50)
        sent = db.send_special_gift_record(
            sender_id=401,
            recipient_id=402,
            gift_id="tg_bear",
            gift_name="🧸 Плюшевый Мишка",
            likes_boost=4,
            stars_cost=25,
            is_hidden=True,
            is_tg_relay=True,
            note="Встретимся у моря!",
        )
        self.assertTrue(sent["ok"])
        self.assertEqual(sent["balance"], 25)
        unboxed = db.unbox_gift_record(402, sent["gift_record_id"])
        self.assertIsNotNone(unboxed)
        self.assertEqual(unboxed["sender_name"], "Артём")
        self.assertEqual(unboxed["note"], "Встретимся у моря!")


if __name__ == "__main__":
    unittest.main()
