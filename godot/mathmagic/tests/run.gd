extends SceneTree
## Headless tests for MathMagic:
##   godot --headless --path godot/mathmagic -s res://tests/run.gd
## Math generation and checking, difficulty adaptation, save/load, and every level scene loading with its
## puzzles solvable. The full playthrough by a bot is tests/playthrough.gd.

var failed := 0
var passed := 0
var Math: Node
var Progress: Node
var Save: Node


func _initialize() -> void:
	Math = root.get_node("MathChallengeManager")
	Progress = root.get_node("ProgressManager")
	Save = root.get_node("SaveManager")
	Save.path = "user://test_save.json"
	for name in ["test_addition", "test_subtraction", "test_missing", "test_multiplication", "test_group_caps",
			"test_answer_checking", "test_choices_unique", "test_ranges", "test_difficulty_boundaries", "test_max_unknown", "test_text", "test_counting_layout", "test_adaptation",
			"test_weakest_skill", "test_worlds", "test_map", "test_stars", "test_shop", "test_outfits", "test_themes", "test_group_puzzles", "test_grid_bridge", "test_guardians", "test_new_skills_in_saves", "test_save_roundtrip", "test_save_invalid", "test_progress_sanitize",
			"test_levels_load", "test_translations", "test_heroes"]:
		var before := failed
		var finished = await call(name)
		if finished != true:
			failed += 1
			printerr("  %s stopped early (script error)" % name)
		if failed == before:
			passed += 1
			print("ok   ", name)
		else:
			print("FAIL ", name)
	DirAccess.remove_absolute(ProjectSettings.globalize_path("user://test_save.json"))
	print("%d passed, %d failed" % [passed, failed])
	quit(1 if failed else 0)


func check(ok: bool, what: String) -> void:
	if not ok:
		failed += 1
		printerr("  ", what)


func _rng(seed: int) -> RandomNumberGenerator:
	var r := RandomNumberGenerator.new()
	r.seed = seed
	return r


func _each(skill: String, fn: Callable) -> void:
	for d in range(1, ChallengeGenerator.MAX_DIFFICULTY + 1):
		var rng := _rng(d * 1000 + skill.length())
		for i in 300:
			fn.call(ChallengeGenerator.generate(skill, d, rng), d)


func test_addition():
	_each("add", func(c: MathChallenge, _d):
		check(c.op == MathChallenge.Op.ADD, "add op")
		check(c.a + c.b == c.answer and c.total == c.answer, "add %s" % c.solved_text()))
	return true


func test_subtraction():
	_each("sub", func(c: MathChallenge, _d):
		check(c.op == MathChallenge.Op.SUB, "sub op")
		check(c.a - c.b == c.answer, "sub %s" % c.solved_text())
		check(c.answer >= 1 and c.b >= 1, "sub keeps something and takes something: %s" % c.solved_text()))
	return true


func test_missing():
	_each("missing", func(c: MathChallenge, _d):
		check(c.op == MathChallenge.Op.MISSING, "missing op")
		check(c.a + c.answer == c.total and c.b == c.answer, "missing %s" % c.solved_text())
		check(c.answer >= 1, "missing part is at least one"))
	return true


## Equal groups: both skills stay inside MUL_LEVELS at every difficulty and the numbers agree with each other.
func test_multiplication():
	for skill in ["mul", "factor"]:
		_each(skill, func(c: MathChallenge, d: int):
			var r := ChallengeGenerator.mul_range_for(d)
			check(c.a >= r.groups[0] and c.a <= r.groups[1], "%s: groups in range at difficulty %d" % [c.question_text(), d])
			check(r.sizes.has(c.b), "%s: group size allowed at difficulty %d" % [c.question_text(), d])
			check(c.b <= 5 and c.total <= 45, "%s fits the dialog and the world" % c.question_text())
			check(c.total == c.a * c.b, "%s: total is groups times size" % c.question_text())
			check(c.answer == (c.total if skill == "mul" else c.a), "%s: the answer is what is asked" % c.question_text())
			check(c.skill == skill and c.difficulty == d and c.is_groups(), "skill and difficulty recorded"))
	var prev := 0
	for d in range(1, ChallengeGenerator.MAX_DIFFICULTY + 1):
		var m := ChallengeGenerator.mul_max_total(d)
		check(m >= prev, "products never shrink as difficulty grows (%d at %d)" % [m, d])
		prev = m
	check(ChallengeGenerator.mul_range_for(0) == ChallengeGenerator.mul_range_for(1), "below 1 clamps to 1")
	check(ChallengeGenerator.choices_for("mul", 4) == 4 and ChallengeGenerator.choices_for("add", 1) == 3, "buttons per skill")
	# the slips a child makes come first: one group too many or too few
	var c := ChallengeGenerator.generate("mul", 3, _rng(7))
	var near := [c.total + c.b, c.total - c.b]
	check(c.choices.has(near[0]) or c.choices.has(near[1]), "a neighbouring group is among the choices of %s" % c.question_text())
	return true


## A puzzle may cap the answer (stones in the pouch, batteries) and the number of groups (pedestals). The caps
## hold at every difficulty; when nothing fits, the question is the smallest one, 2 × 2.
func test_group_caps():
	var rng := _rng(11)
	for d in range(1, 6):
		for i in 100:
			for cap in [1, 2, 3, 5, 9]:
				var c := ChallengeGenerator.generate("mul", d, rng, {max_unknown = cap})
				check(c.total <= cap or (c.a == 2 and c.b == 2), "mul %s with %d stones" % [c.question_text(), cap])
				check(cap < 4 or c.total <= cap, "a cap of four or more is always kept: %s cap %d" % [c.question_text(), cap])
				var f := ChallengeGenerator.generate("factor", d, rng, {max_unknown = cap})
				check(f.a <= cap or (f.a == 2 and f.b == 2), "factor %s with %d batteries" % [f.question_text(), cap])
				check(f.total == f.a * f.b and f.answer == f.a, "still valid with a cap")
			for groups in [4, 5]:
				for skill in ["mul", "factor"]:
					var g := ChallengeGenerator.generate(skill, d, rng, {max_groups = groups})
					check(g.a <= groups, "%s: at most %d groups" % [g.question_text(), groups])
	return true


func test_answer_checking():
	for skill in ChallengeGenerator.SKILLS:
		_each(skill, func(c: MathChallenge, _d):
			check(c.is_correct(c.answer), "right answer accepted")
			for v in c.choices:
				if v != c.answer:
					check(not c.is_correct(v), "wrong answer %d rejected for %s" % [v, c.question_text()])
			check(not c.is_correct(c.answer + 1) and not c.is_correct(c.answer - 1), "near misses rejected"))
	return true


func test_choices_unique():
	for skill in ChallengeGenerator.SKILLS:
		_each(skill, func(c: MathChallenge, d: int):
			var seen := {}
			for v in c.choices:
				check(not seen.has(v), "duplicate choice %d in %s" % [v, c.question_text()])
				seen[v] = true
				check(v >= 0, "negative choice")
			check(c.choices.has(c.answer), "answer among the choices")
			check(c.choices.size() == ChallengeGenerator.choices_for(skill, d), "choice count at difficulty %d" % d))
	return true


func test_ranges():
	for skill in ["add", "sub", "missing"]:  # equal groups have their own table: test_multiplication
		_each(skill, func(c: MathChallenge, d: int):
			var r := ChallengeGenerator.range_for(d)
			for n in [c.a, c.b, c.total, c.answer]:
				check(n >= 0 and n <= r.max_total, "%s out of range at difficulty %d" % [c.question_text(), d])
			check(c.difficulty == d, "difficulty recorded"))
	return true


func test_difficulty_boundaries():
	check(ChallengeGenerator.range_for(0) == ChallengeGenerator.range_for(1), "below 1 clamps to 1")
	check(ChallengeGenerator.range_for(99) == ChallengeGenerator.range_for(ChallengeGenerator.MAX_DIFFICULTY), "above max clamps")
	var c := ChallengeGenerator.generate("add", 0, _rng(1))
	check(c.difficulty == 1 and c.total <= 5, "difficulty 0 behaves as 1")
	var prev := 0
	for d in range(1, ChallengeGenerator.MAX_DIFFICULTY + 1):
		var m: int = ChallengeGenerator.range_for(d).max_total
		check(m >= prev, "ranges never shrink as difficulty grows")
		prev = m
	Math.reset()
	check(Math.difficulty_for("add", 2, 3) == 2, "a puzzle's minimum applies")
	Math.learning.add.level = 5
	check(Math.difficulty_for("add", 1, 2) == 2, "a puzzle's maximum applies")
	Math.reset()
	return true


func test_max_unknown():
	var rng := _rng(5)
	for d in range(1, 6):
		for i in 200:
			for cap in [1, 2, 3, 5]:
				var c := ChallengeGenerator.generate("missing", d, rng, {max_unknown = cap})
				check(c.answer <= cap and c.answer >= 1, "bridge never asks for more than the pouch: %s cap %d" % [c.question_text(), cap])
				check(c.a + c.answer == c.total, "still valid with a cap")
	return true


func test_text():
	var c := MathChallenge.new()
	c.op = MathChallenge.Op.MISSING
	c.a = 4
	c.b = 3
	c.total = 7
	c.answer = 3
	check(c.question_text() == "4 + ? = 7", "missing text: " + c.question_text())
	check(c.solved_text() == "4 + 3 = 7", "missing solved text")
	c.op = MathChallenge.Op.SUB
	c.a = 7
	c.total = 7
	c.answer = 4
	check(c.question_text() == "7 − 3 = ?", "sub text")
	c.op = MathChallenge.Op.MUL
	c.a = 3
	c.b = 4
	c.total = 12
	c.answer = 12
	check(c.question_text() == "3 × 4 = ?", "mul text: " + c.question_text())
	check(c.solved_text() == "3 × 4 = 12", "mul solved text")
	c.op = MathChallenge.Op.FACTOR
	c.answer = 3
	check(c.question_text() == "? × 4 = 12", "factor text: " + c.question_text())
	check(c.solved_text() == "3 × 4 = 12", "factor solved text")
	return true


func _challenge(op: int, a: int, b: int) -> MathChallenge:
	var c := MathChallenge.new()
	c.op = op
	c.a = a
	c.b = b
	match op:
		MathChallenge.Op.SUB:
			c.total = a
			c.answer = a - b
		MathChallenge.Op.MUL:
			c.total = a * b
			c.answer = a * b
		MathChallenge.Op.FACTOR:
			c.total = a * b
			c.answer = a
		MathChallenge.Op.MISSING:
			c.total = a + b
			c.answer = b
		_:
			c.total = a + b
			c.answer = a + b
	return c


## What the dialog draws: stones to count. Equal groups are columns with the count by groups under them.
func test_counting_layout():
	var View = load("res://scripts/ui/counting_view.gd")
	var area := Vector2(300, 110)  # the smallest the dialog gives the view
	var Op := MathChallenge.Op
	# the old pictures keep their stones: a + b, a (b of them crossed), a and b empty spots
	var add: Dictionary = View.layout(_challenge(Op.ADD, 3, 4), true, area)
	check(add.stones.size() == 7 and add.columns == 0, "3 + 4 draws seven stones")
	check(add.stones.map(func(s): return s.label) == ["1", "2", "3", "4", "5", "6", "7"], "all of them counted")
	check(add.texts.size() == 1 and add.texts[0].text == "+", "with a plus between the piles")
	var sub: Dictionary = View.layout(_challenge(Op.SUB, 7, 3), true, area)
	check(sub.stones.size() == 7 and sub.stones.filter(func(s): return s.crossed).size() == 3, "7 − 3 crosses three of seven")
	check(sub.stones.filter(func(s): return s.label != "").size() == 4, "and counts the four that are left")
	var mis: Dictionary = View.layout(_challenge(Op.MISSING, 4, 3), true, area)
	check(mis.stones.size() == 7 and mis.stones.filter(func(s): return s.empty).size() == 3, "4 + ? = 7 has three empty spots")
	check(mis.stones.filter(func(s): return s.label != "").size() == 3, "and counts only those")
	check(View.layout(_challenge(Op.ADD, 3, 4), false, area).stones.all(func(s): return s.label == ""), "no numbers before the hint")

	# a × b: a clusters of b stones; with the hint, the count by groups under each cluster
	var mul: Dictionary = View.layout(_challenge(Op.MUL, 3, 4), true, area)
	check(mul.stones.size() == 12 and mul.columns == 3, "3 × 4 draws twelve stones in three groups")
	var per := {}
	var right_edge := {}
	var left_edge := {}
	for s in mul.stones:
		per[s.group] = per.get(s.group, 0) + 1
		right_edge[s.group] = maxf(right_edge.get(s.group, -INF), s.pos.x + s.r)
		left_edge[s.group] = minf(left_edge.get(s.group, INF), s.pos.x - s.r)
	check(per.size() == 3 and per.values() == [4, 4, 4], "four stones in each group")
	check(left_edge[1] - right_edge[0] > mul.stones[0].r * 0.8 and left_edge[2] - right_edge[1] > mul.stones[0].r * 0.8, "with a gap between the groups")
	var seen_at := {}
	for s in mul.stones:
		check(not seen_at.has(s.pos), "no two stones in one place")
		seen_at[s.pos] = true
	check(mul.texts.map(func(t): return t.text) == ["4", "8", "12"], "counted by fours: %s" % [mul.texts.map(func(t): return t.text)])
	check(mul.stones[0].color != mul.stones[4].color and mul.stones[0].color == mul.stones[8].color, "neighbouring groups differ in colour")
	check(View.layout(_challenge(Op.MUL, 3, 4), false, area).texts.is_empty(), "no numbers before the hint")
	# ? × b: the same columns, a question mark over them, then the columns numbered
	var fac: Dictionary = View.layout(_challenge(Op.FACTOR, 3, 4), false, area)
	check(fac.stones.size() == 12 and fac.columns == 3, "? × 4 = 12 draws twelve stones in three groups")
	check(fac.texts.size() == 1 and fac.texts[0].text == "?", "with a question mark")
	var fac_hint: Dictionary = View.layout(_challenge(Op.FACTOR, 3, 4), true, area)
	check(fac_hint.texts.map(func(t): return t.text) == ["1", "2", "3"], "the hint numbers the groups")
	check(fac.stones[0].pos == fac_hint.stones[0].pos, "the stones do not move when the hint comes on")
	# the biggest questions still fit the smallest view, with stones a child can see
	for pair in [[9, 5], [6, 5], [9, 2], [2, 2], [5, 4], [3, 3]]:
		for op in [Op.MUL, Op.FACTOR]:
			for hint in [false, true]:
				var d: Dictionary = View.layout(_challenge(op, pair[0], pair[1]), hint, area)
				if pair == [3, 3] and op == Op.MUL:  # in a wide view a small question gets big stones
					check(View.layout(_challenge(op, 3, 3), hint, Vector2(480, 110)).stones[0].r >= 14.0, "3 × 3: big stones in a wide view")
				check(d.stones.size() == pair[0] * pair[1], "%d × %d: every stone is drawn" % pair)
				for s in d.stones:
					check(s.r >= View.MIN_R, "%d × %d: stones are not too small" % pair)
					check(s.pos.x - s.r >= 0 and s.pos.x + s.r <= area.x and s.pos.y - s.r >= 0 and s.pos.y + s.r <= area.y,
						"%d × %d: a stone leaves the view at %s" % [pair[0], pair[1], s.pos])
				for t in d.texts:
					check(t.pos.y - t.size * 0.5 >= -1 and t.pos.y + t.size * 0.5 <= area.y + 1, "%d × %d: text leaves the view at %s (size %d)" % [pair[0], pair[1], t.pos, t.size])
	check(View.layout(null, true, area).stones.is_empty(), "no challenge, nothing to draw")
	return true


func test_adaptation():
	Math.reset()
	var c := ChallengeGenerator.generate("add", 1, _rng(2))
	for i in Math.UP_STREAK:
		Math.record(c, true)
	check(Math.learning.add.level == 2, "three right in a row: one step harder")
	Math.record(c, false)
	check(Math.learning.add.level == 2, "one miss changes nothing")
	Math.record(c, false)
	check(Math.learning.add.level == 1, "two misses in a row: one step easier")
	for i in 3:
		Math.record(c, false)
	check(Math.learning.add.level == 1, "never below 1")
	for i in 40:
		Math.record(c, true)
	check(Math.learning.add.level == ChallengeGenerator.MAX_DIFFICULTY, "never above the max")
	check(Math.learning.add.history.size() <= Math.HISTORY, "history is bounded")
	Math.reset()
	return true


func test_weakest_skill():
	Math.reset()
	var add := ChallengeGenerator.generate("add", 1, _rng(3))
	var sub := ChallengeGenerator.generate("sub", 1, _rng(3))
	for i in 4:
		Math.record(add, true)
		Math.record(sub, i % 2 == 0)
	check(Math.weakest_skill(["add", "sub"]) == "sub", "the skill with more misses is the weak one")
	var n := 0
	for i in 400:
		if Math.create("mixed").skill == "sub":
			n += 1
	check(n > 220, "mixed puzzles bring the weak skill back more often (%d of 400)" % n)
	Math.reset()
	return true


## Worlds: the catalog groups the levels, and "mixed" and the boss draw from the skills of the puzzle's world.
func test_worlds():
	check(LevelCatalog.WORLDS.size() == 2 and LevelCatalog.WORLDS[0].id == "addition", "two worlds, addition first")
	check(LevelCatalog.world_of(0).id == "addition" and LevelCatalog.world_of(4).id == "addition", "the first five levels are the Island of Addition")
	check(LevelCatalog.world_of(-1).id == "addition" and LevelCatalog.world_of(999).id == "addition", "outside the list: the first world")
	check(LevelCatalog.levels_of("addition").slice(0, 5) == [0, 1, 2, 3, 4], "levels of the first island in order")
	check(LevelCatalog.levels_of("nowhere").is_empty(), "an unknown world has no levels")
	check(LevelCatalog.is_last_of_world(4), "the Stone Guardian ends its island")
	check(not LevelCatalog.is_last_of_world(0) and not LevelCatalog.is_last_of_world(3), "the others do not")
	check(LevelCatalog.is_last_of_world(LevelCatalog.count() - 1), "the last level of the game ends its island")
	var seen := {}
	for l in LevelCatalog.LEVELS:
		check(LevelCatalog.world(l.world).id == l.world, "%s names a real world" % l.id)
		seen[l.world] = true
	for w in LevelCatalog.WORLDS:
		for sk in w.skills + w.mixed:
			check(ChallengeGenerator.SKILLS.has(sk), "%s: %s is a skill" % [w.id, sk])
	Math.reset()
	var mul := ChallengeGenerator.generate("mul", 1, _rng(3))
	var fac := ChallengeGenerator.generate("factor", 1, _rng(3))
	for i in 4:
		Math.record(mul, true)
		Math.record(fac, i % 2 == 0)
	var n := 0
	for i in 400:
		var c: MathChallenge = Math.create("mixed", 1, 5, {mixed = ["mul", "factor"]})
		check(c.is_groups(), "a mixed puzzle of the second world asks about groups: %s" % c.question_text())
		if c.skill == "factor":
			n += 1
	check(n > 220, "and brings the weak skill back more often (%d of 400)" % n)
	Math.reset()
	# a puzzle with no level around it (as in a test) belongs to the first world
	var gate: Node = load("res://scripts/gameplay/gate_puzzle.gd").new()  # loaded here: the autoloads exist by now
	gate.skill = "mixed"
	root.add_child(gate)
	await process_frame
	check(gate.world().id == "addition", "a puzzle on its own is of the first world")
	check(gate.challenge.skill in ["add", "sub"], "so its mixed question adds or takes away: %s" % gate.challenge.question_text())
	gate.queue_free()
	await process_frame
	return true


## The island map as data: both islands with their levels; the second is closed until the Stone Guardian is calm.
## An old save (version 1: five levels, three skills) opens it.
func test_map():
	Progress.reset()
	var rows: Array = Progress.map_rows()
	var worlds: Array = rows.filter(func(r): return r.kind == "world")
	var levels: Array = rows.filter(func(r): return r.kind == "level")
	check(worlds.map(func(w): return w.id) == ["addition", "multiplication"], "two islands on the map")
	check(levels.size() == 10 and levels.map(func(l): return l.index) == range(10), "ten levels in order")
	check(rows[0].kind == "world" and rows[6].kind == "world" and rows[6].id == "multiplication", "each island's levels under its title")
	check(worlds[0].open and not worlds[1].open and worlds[1].locked != "", "a new game: the second island is closed and says why")
	check(levels[0].open and not levels[1].open and not levels[5].open, "and only the first level is open")
	for i in 4:
		Progress.complete_level(i)
	check(not Progress.map_rows()[6].open, "four levels done: still closed")
	Progress.complete_level(4)
	rows = Progress.map_rows()
	check(rows[6].open and rows[7].open and rows[7].index == 5 and not rows[8].open, "the Stone Guardian opens the island and its first level")
	check(rows[5].completed and not rows[7].completed, "done and not done are told apart")
	check(LevelCatalog.world_of(Progress.next_level()).id == "multiplication", "Play goes on to the second island")
	for w in LevelCatalog.WORLDS:
		check(w.locked == "" or tr(w.locked) != "", "locked hint of %s" % w.id)
	# a save written before the second island existed
	var old := '{"version": 1, "progress": {"unlocked": 5, "completed": ["beach", "bridge", "garden", "windmill", "guardian"], "gems": {"beach": ["Gem1"]}, "settings": {"sfx": 0.8, "music": 0.5, "lang": "", "large_text": false, "hero": "mage"}}, "learning": {"add": {"level": 4, "history": [true, true], "streak": 2}, "sub": {"level": 3, "history": [], "streak": 0}, "missing": {"level": 2, "history": [false], "streak": -1}}}'
	var data: Dictionary = Save.parse(old)
	check(Save.last_error == "", "the old save is read")
	Progress.from_dict(data.get("progress"))
	Math.from_dict(data.get("learning"))
	check(Progress.unlocked == 6 and Progress.is_unlocked(5) and not Progress.is_unlocked(6), "an old save with the Guardian calmed opens level 6")
	check(Progress.completed.size() == 5 and Progress.gem_count("beach") == 1 and not Progress.all_completed(), "it keeps its levels and gems; the game is not finished any more")
	check(Math.learning.add.level == 4 and Math.learning.missing.streak == -1 and Math.learning.mul.level == 1, "and its learning; the new skills start fresh")
	Progress.reset()
	Math.reset()
	return true


## Stars: three for a level with no misses, two for one puzzle missed, else one; the best result stays.
func test_stars():
	Progress.reset()
	check(Progress.stars_of(0) == 0, "no stars before the level is finished")
	Progress.complete_level(0, 2)
	check(Progress.stars_of(0) == 2, "stars are kept")
	Progress.complete_level(0, 1)
	check(Progress.stars_of(0) == 2, "a worse replay takes nothing away")
	Progress.complete_level(0, 3)
	check(Progress.stars_of(0) == 3 and Progress.map_rows()[1].stars == 3, "a better one adds, and the map shows it")
	Progress.from_dict({completed = ["beach", "bridge", "garden"], stars = {beach = 2.0, bridge = 99, garden = "x", windmill = 3, nowhere = 3}})
	check(Progress.stars == {beach = 2, bridge = 3}, "a broken save's stars are tidied: %s" % Progress.stars)
	check(Progress.stars_of(2) == 1, "a level finished before there were stars has one")
	check(Progress.stars_of(3) == 0, "no stars without finishing")
	var lvl = load(LevelCatalog.get_level(2).scene).instantiate()
	root.add_child(lvl)
	await process_frame
	check(lvl.puzzles.size() == 3 and lvl.stars() == 3, "nothing missed: three stars")
	for i in 3:
		var p = lvl.puzzles[i]
		p._on_interact(lvl.player)
		p.submit_answer(p.challenge.answer + 1)
		check(p.missed, "a wrong answer is a miss")
		Math.close(false)
		p.dialog_closed(false)
		p._on_interact(lvl.player)  # "Later" and opening it again does not wipe the miss
		p.submit_answer(p.challenge.answer)
		check(p.missed, "closing the dialog does not hide it")
		check(lvl.stars() == [2, 1, 1][i], "%d missed: %d stars" % [i + 1, lvl.stars()])
		Math.close(false)
	lvl.queue_free()
	await process_frame
	Progress.reset()
	Math.reset()
	return true


## The shop: everything can be had for the gems in the game; gems are never spent twice or below zero; what is
## bought and worn survives saving, and a broken save cannot dress the hero in what is not owned.
func test_shop():
	Progress.reset()
	var ids: Array = ShopCatalog.ITEMS.map(func(i): return i.id)
	var slots: Array = ShopCatalog.SLOTS.map(func(s): return s.id)
	for i in ShopCatalog.ITEMS:
		check(ids.count(i.id) == 1 and slots.has(i.slot) and i.price > 0, "%s: one id, a real slot, a price" % i.id)
	check(ShopCatalog.price_of(ids) <= LevelCatalog.count() * Progress.GEMS_PER_LEVEL, "the gems in the game buy everything")
	check(ShopCatalog.item("nothing").is_empty() and ShopCatalog.price_of(["nothing"]) == 0, "unknown items are nothing")
	check(not Progress.buy("party") and Progress.owned.is_empty(), "no gems, no hat")
	for g in ["Gem1", "Gem2", "Gem3"]:
		Progress.collect_gem("beach", g)
	check(Progress.buy("party") and Progress.gems_to_spend() == 1 and Progress.is_worn("party"), "bought, paid and put on")
	check(not Progress.buy("party") and Progress.gems_to_spend() == 1, "not bought twice")
	check(not Progress.buy("wreath") and not Progress.buy("nothing"), "too expensive, unknown")
	check(Progress.gem_count("beach") == 3, "a level's gems still count as found")
	Progress.collect_gem("bridge", "Gem1")
	Progress.buy("wreath")
	check(Progress.worn == {hat = "wreath"} and Progress.owned == ["party", "wreath"], "a new hat takes the old one's place")
	Progress.toggle_worn("party")
	check(Progress.is_worn("party") and not Progress.is_worn("wreath"), "one hat at a time")
	Progress.toggle_worn("crown")
	check(Progress.worn == {hat = "party"}, "what is not owned cannot be worn")
	var before: Dictionary = Progress.to_dict()
	Progress.from_dict(JSON.parse_string(JSON.stringify(before)))
	check(JSON.stringify(Progress.to_dict()) == JSON.stringify(before), "the shop survives saving")
	Progress.toggle_worn("party")
	check(Progress.worn.is_empty(), "a second press takes it off")
	Progress.from_dict({owned = ["crown", "crown", 5, "nothing"], worn = {hat = "party", pet = "crown", cape = 3}})
	check(Progress.owned == ["crown"] and Progress.worn.is_empty() and Progress.gems_to_spend() == 0, "a broken save is tidied, the purse never below zero")
	Progress.from_dict({})
	check(Progress.owned.is_empty() and Progress.stars.is_empty(), "an old save has an empty wardrobe")
	Progress.reset()
	return true


## Every hero can wear everything, and every item for sale looks like something.
func test_outfits():
	for i in ShopCatalog.ITEMS:
		match i.slot:
			"hat":
				var h: Node = Outfit.make_hat(i.id)
				check(h != null and h.get_child_count() > 0, "%s is a hat" % i.id)
				if h: h.free()
			"cape":
				check(Outfit.CAPES.has(i.id), "%s is a cape" % i.id)
			"pet":
				var p: Node = Outfit.make_pet(i.id)
				check(p != null and p.get_child_count() > 0, "%s is a pet" % i.id)
				if p: p.free()
	check(Outfit.make_hat("") == null and Outfit.make_pet("nothing") == null, "nothing for an empty slot")
	for id in Art.hero_ids():
		var plain := Art.hero(id)
		Outfit.dress(plain, {})
		check(plain.find_children("ShopHat", "", true, false).is_empty(), "%s: no outfit, no change" % id)
		plain.free()
		var h := Art.hero(id)
		Outfit.dress(h, {hat = "crown", cape = "cape_red"})
		check(h.find_children("ShopHat", "BoneAttachment3D", true, false).size() == 1, "%s wears the hat on the head bone" % id)
		for m in h.find_children("*", "MeshInstance3D", true, false):
			check(not (Outfit.OWN_HATS.has(String(m.name)) and m.visible), "%s: the own hat is off" % id)
		var capes := h.find_children("*_Cape", "MeshInstance3D", true, false)
		check(capes.size() == 1 and capes[0].material_override != null and capes[0].material_override.albedo_color == Outfit.CAPES.cape_red, "%s has one red cape" % id)
		h.free()
	return true


## Island themes: every theme has every colour, the meadow is what the first island always was, and a level and
## its grounds take the theme of the level's world.
func test_themes():
	var Env = load("res://scripts/world/level_environment.gd")
	var keys: Array = Env.THEMES.meadow.keys()
	for name in Env.THEMES:
		check(Env.THEMES[name].keys() == keys, "theme %s has the same keys as the meadow" % name)
		for k in keys:
			check(Env.THEMES[name][k] is Color, "%s.%s is a colour" % [name, k])
	var m: Dictionary = Env.THEMES.meadow
	check(m.sky_top == Color("#4fa8f0") and m.sky_horizon == Color("#bfe6ff") and m.sky_bottom == Color("#2f7fb8"), "meadow sky as before")
	check(m.ambient == Color("#c9dcff") and m.sun == Color("#fff4dd") and m.water_tint == Color(0.55, 0.75, 1.0), "meadow light and sea as before")
	check(m.grass_tint == Color(0.62, 0.9, 0.55) and m.earth_top == Color(0.8, 0.84, 0.7) and m.earth_deep == Color(0.42, 0.52, 0.5), "meadow ground as before")
	check(Env.theme("nowhere") == m, "an unknown theme is the meadow")
	for w in LevelCatalog.WORLDS:
		check(Env.THEMES.has(w.theme), "world %s names a real theme" % w.id)
	var Ground = load("res://scripts/world/ground.gd")
	var alone: Node = Ground.new()
	root.add_child(alone)
	check(alone.look() == m, "a ground with no level is a meadow")
	alone.theme = "sunset"
	check(alone.look() == Env.THEMES.sunset, "its own theme wins")
	alone.queue_free()
	var lvl: Node = load("res://scripts/gameplay/level.gd").new()
	var g: Node = Ground.new()
	lvl.add_child(g)
	root.add_child(lvl)
	await process_frame
	check(lvl.theme_name() == "meadow" and g.look() == m, "a level of the first island and its ground are a meadow")
	lvl.queue_free()
	await process_frame
	return true


## A puzzle built on its own in the tree, as a level would build it.
func _puzzle(script: String, props: Dictionary) -> Node:
	var p: Node = load("res://scripts/gameplay/%s.gd" % script).new()  # loaded here: the autoloads exist by now
	for k in props:
		p.set(k, props[k])
	root.add_child(p)
	await process_frame
	return p


func _stones_on(pedestal: Node) -> int:
	var stone_mesh: Mesh = Art.counting_stone().mesh
	return pedestal.get_children().filter(func(n): return n is MeshInstance3D and n.mesh == stone_mesh).size()


## Gates and machines show equal groups: equal piles on pedestals, a meter of equal rows that starts dark.
func test_group_puzzles():
	Math.reset()
	for skill in ["mul", "factor"]:
		for d in [1, 3, 5]:
			for i in 6:
				var gate: Node = await _puzzle("gate_puzzle", {skill = skill, min_difficulty = d, max_difficulty = d})
				var c: MathChallenge = gate.challenge
				check(c.skill == skill and c.a <= gate.MAX_PILES, "%s gate: at most four piles (%s)" % [skill, c.question_text()])
				check(gate._pedestals.size() == c.a, "%s: one pedestal per group" % c.question_text())
				for ped in gate._pedestals:
					check(_stones_on(ped) == c.b, "%s: %d stones on every pedestal" % [c.question_text(), c.b])
				var xs: Array = gate._pedestals.map(func(p): return p.position.x)
				check(xs.max() <= -2.4 and xs.min() >= -2.5 - 3 * gate.PILE_STEP - 0.01, "%s: the piles stand before the gate" % c.question_text())
				check(tr(gate.prompt()) != "", "it has a prompt")
				gate.queue_free()
				await process_frame
				Math.learning[skill].level = d  # the machine's window is set below; keep the skill where the test wants it
				var m: Node = await _puzzle("energy_puzzle", {skill = "factor", min_difficulty = d, max_difficulty = d})
				var f: MathChallenge = m.challenge
				check(f.op == MathChallenge.Op.FACTOR and f.a <= m.MAX_BATTERIES, "machine: at most five batteries (%s)" % f.question_text())
				check(m._cells.size() == f.total and m._cols == f.b, "%s: %d rows of %d cells" % [f.question_text(), f.a, f.b])
				check(m.lit == 0, "%s: the meter starts dark" % f.question_text())
				m.state = m.State.ACTIVE
				m._show_wrong(1)
				check(m.lit == f.b, "one battery lights one row")
				m._show_wrong(f.a + 1)
				check(m.lit == f.total, "too many batteries cannot light more than there is")
				m._reset_wrong()
				check(m.lit == 0, "and a wrong try leaves it dark again")
				m.queue_free()
				await process_frame
	# the first island's machine is what it was: cells of a ten-frame, the first a of them glowing
	for i in 6:
		var m: Node = await _puzzle("energy_puzzle", {skill = "missing", min_difficulty = 2, max_difficulty = 2})
		var c: MathChallenge = m.challenge
		check(c.op == MathChallenge.Op.MISSING and m._cells.size() == c.total and m._cols == 5 and m.lit == c.a, "missing machine: %s" % c.question_text())
		m.state = m.State.ACTIVE
		m._show_wrong(1)
		check(m.lit == mini(c.a + 1, c.total), "one more cell for a wrong try of one")
		m.queue_free()
		await process_frame
	var plain: Node = await _puzzle("energy_puzzle", {})  # the default skill is "add", which the machine cannot show
	check(plain.challenge.op == MathChallenge.Op.MISSING, "a machine with no skill set asks for the missing part")
	plain.queue_free()
	# the first island's gates keep their pedestals: two piles for a + b, one for a − b
	var add: Node = await _puzzle("gate_puzzle", {skill = "add"})
	check(add._pedestals.size() == 2 and is_equal_approx(add._pedestals[0].position.x, -5.3) and is_equal_approx(add._pedestals[1].position.x, -2.5), "a + b: two piles where they were")
	add.queue_free()
	var sub: Node = await _puzzle("gate_puzzle", {skill = "sub"})
	check(sub._pedestals.size() == 1 and is_equal_approx(sub._pedestals[0].position.x, -3.9), "a − b: one pile where it was")
	sub.queue_free()
	await process_frame
	# wrong answers about groups talk about groups
	var g: Node = await _puzzle("gate_puzzle", {skill = "factor"})
	check(g._wrong_message(g.challenge.answer - 1) == "Almost! You need more groups." and g._wrong_message(g.challenge.answer + 1) == "Almost! That is too many groups.", "factor: more or fewer groups")
	g.queue_free()
	await process_frame
	Math.reset()
	return true


## The bridge of equal spans: a × b spots along it, a post between spans, never more stones than allowed, and it
## opens only with enough stones in the pouch. The plain bridge is what it was.
func test_grid_bridge():
	Math.reset()
	for d in [1, 2, 3]:
		Math.learning.mul.level = d
		for cap in [4, 6, 9]:
			for i in 5:
				var b: Node = await _puzzle("grid_bridge_puzzle", {min_difficulty = d, max_difficulty = d, max_missing = cap})
				var c: MathChallenge = b.challenge
				check(c.op == MathChallenge.Op.MUL and c.answer <= cap, "grid bridge asks for at most %d stones: %s" % [cap, c.question_text()])
				check(b._slots.size() == c.a * c.b, "%s: a spot for every stone" % c.question_text())
				check(b._dividers.size() == (c.a - 1) * 2, "%s: a post on each side between spans" % c.question_text())
				var xs: Array = b._slots.map(func(s): return s.position.x)
				var sorted := xs.duplicate()
				sorted.sort()
				check(xs == sorted and xs[0] > 0.0 and xs[-1] < b.gap, "%s: the spots lie along the bridge, inside the gap" % c.question_text())
				check(b._slots.all(func(s): return is_zero_approx(s.position.z)), "none of them across it")
				check(b._count_label(c.b - 1) == str(c.b) and b._count_label(c.total - 1) == str(c.total), "%s: counted by groups" % c.question_text())
				check(c.b == 1 or b._count_label(0) == "", "and not stone by stone")
				check(b._spot_color(0) != b._spot_color(c.b) and b._spot_color(0) == b._spot_color(c.b - 1), "neighbouring spans differ in colour")
				b.queue_free()
				await process_frame
	# inside a level: no stones, no bridge
	var lvl: Node = load("res://scripts/gameplay/level.gd").new()
	var bridge: Node = load("res://scripts/gameplay/grid_bridge_puzzle.gd").new()
	bridge.max_missing = 6
	lvl.add_child(bridge)
	root.add_child(lvl)
	await process_frame
	check(lvl.puzzles.has(bridge), "the level knows its grid bridge as a puzzle")
	bridge._on_interact(lvl.player)
	check(bridge.state == bridge.State.IDLE and not Math.is_active(), "with an empty pouch the bridge does not open")
	lvl.add_stones(bridge.challenge.answer - 1)
	bridge._on_interact(lvl.player)
	check(bridge.state == bridge.State.IDLE, "nor with one stone too few")
	lvl.add_stones(1)
	bridge._on_interact(lvl.player)
	check(bridge.state == bridge.State.ACTIVE and Math.is_active(), "with enough stones it does")
	Math.close(false)
	lvl.queue_free()
	await process_frame
	# the plain bridge: planks for what is there, spots for what is missing
	for i in 6:
		var p: Node = await _puzzle("bridge_puzzle", {min_difficulty = 2, max_difficulty = 2, max_missing = 4})
		var c: MathChallenge = p.challenge
		var decks: int = p.get_children().filter(func(n): return n.scene_file_path.ends_with("kenney_platformer/platform.glb")).size()
		check(c.op == MathChallenge.Op.MISSING and p._slots.size() == c.answer and decks == c.a, "plain bridge %s: %d planks, %d spots" % [c.question_text(), decks, p._slots.size()])
		check(p._count_label(0) == str(c.a + 1), "it counts on from what is there")
		p.queue_free()
		await process_frame
	Math.reset()
	return true


## The two guardians are one script with two entries of KINDS. The Stone Guardian's is what the script used to say
## in constants; the Crystal Guardian asks about equal groups and its rocks fall in equal groups with room between.
func test_guardians():
	var Guardian = load("res://scripts/bosses/stone_guardian.gd")
	var stone: Dictionary = Guardian.KINDS.stone
	check(stone.phase_text == ["Stone Guardian: shield", "Stone Guardian: stairs", "Stone Guardian: last spell", "Stone Guardian is calm"], "stone: HUD lines as before")
	check(stone.objectives[0] == "Dodge the attacks. Then touch the blue crystal!" and stone.objectives[2] == "Climb the stairs to the purple crystal!", "stone: objectives as before")
	check(stone.eye_colors == [Color("#5ee1ff"), Color("#ffb347"), Color("#ff5fd2")] and stone.rune_colors == [Color("#4cc9f0"), Color("#ff9f1c"), Color("#c77dff")], "stone: colours as before")
	check(stone.rune_prompts[0] == "Add to break the shield!" and stone.rune_skills == ["add", "sub", ""] and stone.rune_difficulty == [[2, 3], [2, 3], [2, 4]], "stone: crystals ask what they asked")
	check(stone.attacks == ["slam", "boulder", "rain"] and stone.rain.is_empty() and not stone.crystals, "stone: attacks as before")
	check(stone.lines.wake == "The Stone Guardian wakes up!" and stone.lines.calm == "The Stone Guardian is calm again. Thank you!", "stone: lines as before")
	for k in Guardian.KINDS:
		check(Guardian.KINDS[k].keys() == stone.keys(), "%s has every setting the stone guardian has" % k)
		for key in ["objectives", "eye_colors", "body_tints", "rune_colors", "rune_prompts", "rune_skills", "rune_difficulty", "attacks"]:
			check(Guardian.KINDS[k][key].size() == 3, "%s.%s: one per phase" % [k, key])
		check(Guardian.KINDS[k].phase_text.size() == 4 and Guardian.KINDS[k].lines.keys() == stone.lines.keys(), "%s: all the words" % k)
	# rocks: the old volley is up to three rocks, one of them under the mage
	var rng := _rng(21)
	var lo := 21.0
	var hi := 37.5
	for i in 200:
		var px := rng.randf_range(lo - 2.0, hi + 2.0)
		var xs: Array = Guardian.rain_xs(stone.rain, 2, px, lo, hi, rng)
		check(xs.size() >= 1 and xs.size() <= 3 and is_equal_approx(xs[0], clampf(px, lo, hi)), "stone rain: a rock under the mage")
		check(xs.all(func(x): return x >= lo and x <= hi), "stone rain stays in the arena")
		# the crystal volley: two equal groups (one over the mage), and a clear stretch of ground to stand on
		for p in 3:
			var c: Dictionary = Guardian.KINDS.crystal
			var cx: Array = Guardian.rain_xs(c.rain, p, px, lo, hi, rng)
			var size: int = c.rain.size[p]
			check(cx.size() == size or cx.size() == size * 2, "crystal rain: one or two groups of %d (%d rocks)" % [size, cx.size()])
			check(cx.all(func(x): return x >= lo - 0.01 and x <= hi + 0.01), "crystal rain stays in the arena")
			var pc := clampf(px, lo, hi)
			check(cx.any(func(x): return absf(x - pc) < Guardian.ROCK_R), "crystal rain: the mage has to move (%s at %.1f)" % [cx, pc])
			var sorted := cx.duplicate()
			sorted.sort()
			var free := maxf(sorted[0] - Guardian.ROCK_R - lo, hi - sorted[-1] - Guardian.ROCK_R)  # ground left or right of all rocks
			for j in range(1, sorted.size()):
				free = maxf(free, sorted[j] - sorted[j - 1] - 2.0 * Guardian.ROCK_R)
			check(free >= 2.0, "crystal rain leaves 2 m to stand on (%.1f for %s)" % [free, sorted])
	# in its level, the crystal guardian's crystals ask about equal groups, the last one what the child finds hardest
	Math.reset()
	var fac := ChallengeGenerator.generate("factor", 1, _rng(3))
	Math.record(fac, false)
	Math.record(fac, false)
	Math.record(fac, false)
	var lvl = load(LevelCatalog.get_level(LevelCatalog.index_of("crystal_guardian")).scene).instantiate()
	root.add_child(lvl)
	await process_frame
	var boss = lvl.find_children("*", "StoneGuardian", true, false)[0]
	check(boss.kind == "crystal" and boss.phase_text(0) == "Crystal Guardian: shield" and boss.phase_text(9) == "Crystal Guardian is calm", "the arena holds the Crystal Guardian")
	check(boss.runes[0].challenge.skill == "mul" and boss.runes[1].challenge.skill == "factor", "its first crystals ask mul, then factor")
	check(boss.runes[2].challenge.skill == "factor", "the last asks the weakest skill of this island (%s)" % boss.runes[2].challenge.skill)
	check(boss.runes[0].prompt() == "Count the groups to break the shield!" and boss.runes[0].color() == Color("#ff7ac8"), "with their own words and colours")
	check(boss.runes[0].objective == "Dodge the crystal rain. Then touch the pink crystal!", "and objectives")
	lvl.queue_free()
	await process_frame
	var old = load(LevelCatalog.get_level(LevelCatalog.index_of("guardian")).scene).instantiate()
	root.add_child(old)
	await process_frame
	var sg = old.find_children("*", "StoneGuardian", true, false)[0]
	check(sg.kind == "stone" and sg.runes[0].challenge.skill == "add" and sg.runes[1].challenge.skill == "sub", "the Stone Guardian asks add, then sub")
	check(sg.runes[2].challenge.skill in ["add", "sub", "missing"], "and its last crystal a skill of the first island")
	check(sg.phase_text(0) == "Stone Guardian: shield" and sg.runes[1].prompt() == "Take away to start the stone stairs!", "in its own words")
	old.queue_free()
	await process_frame
	Math.reset()
	return true


## The save: five skills now. An old save knows three; the new ones start at level 1. Junk is dropped.
func test_new_skills_in_saves():
	Math.reset()
	check(Math.learning.size() == 5 and Math.learning.has("mul") and Math.learning.has("factor"), "five skills are tracked")
	Math.from_dict({add = {level = 3, history = [true, false], streak = 1}, sub = {level = 2, history = [], streak = 0},
		missing = {level = 1, history = [], streak = 0}})
	check(Math.learning.add.level == 3 and Math.learning.sub.level == 2, "an old save keeps its three skills")
	check(Math.learning.mul.level == 1 and Math.learning.mul.history.is_empty() and Math.learning.factor.level == 1, "the new skills start fresh")
	Math.from_dict({mul = {level = 99, history = [true, "x", 3, false], streak = -9}, factor = "nonsense", cheat = {level = 5}})
	check(Math.learning.mul.level == ChallengeGenerator.MAX_DIFFICULTY and Math.learning.mul.history == [true, false], "a broken new skill is tidied")
	check(Math.learning.mul.streak == -Math.DOWN_STREAK and Math.learning.factor.level == 1, "its streak is clamped; nonsense starts fresh")
	check(not Math.learning.has("cheat"), "unknown skills are dropped")
	Math.record(ChallengeGenerator.generate("mul", 1, _rng(1)), true)
	check(Math.learning.mul.history.size() == 3, "answers to the new skills are recorded")
	Math.reset()
	return true


func test_save_roundtrip():
	Progress.reset()
	Math.reset()
	Progress.complete_level(0)
	Progress.complete_level(1)
	Progress.collect_gem("beach", "Gem1")
	Progress.collect_gem("beach", "Gem2")
	Progress.set_setting("music", 0.3)
	Progress.set_setting("lang", "ro")
	Math.record(ChallengeGenerator.generate("sub", 2, _rng(4)), false)
	Math.learning.add.level = 3
	check(Save.save_game(), "save written")
	var before: Dictionary = Save.snapshot()
	Progress.reset()
	Math.reset()
	Save.load_game()
	var after: Dictionary = Save.snapshot()
	check(JSON.stringify(before) == JSON.stringify(after), "what is loaded is what was saved\n%s\n%s" % [before, after])
	check(Progress.is_unlocked(2) and not Progress.is_unlocked(3), "unlocks survive")
	check(Progress.has_gem("beach", "Gem2") and Progress.gem_count("beach") == 2, "gems survive")
	check(Math.learning.add.level == 3 and Math.learning.sub.history == [false], "learning survives")
	check(is_equal_approx(Progress.settings.music, 0.3) and Progress.settings.lang == "ro", "settings survive")
	Progress.reset()
	Math.reset()
	return true


func test_save_invalid():
	for text in ["", "   ", "{not json", "[1,2,3]", "{\"version\": 99}", "{\"progress\": {}}", "null"]:
		var d: Dictionary = Save.parse(text)
		check(d.is_empty(), "invalid save %s gives defaults" % text)
		check(Save.last_error != "", "invalid save %s is reported" % text)
	var f := FileAccess.open(Save.path, FileAccess.WRITE)
	f.store_string("{ broken")
	f.close()
	Progress.complete_level(2)
	Save.load_game()
	check(Progress.unlocked == 1 and Progress.completed.is_empty(), "a broken file loads as a fresh game")
	DirAccess.remove_absolute(ProjectSettings.globalize_path(Save.path))
	Save.load_game()
	check(Progress.unlocked == 1, "a missing file loads as a fresh game")
	return true


func test_progress_sanitize():
	Progress.from_dict({unlocked = 99, completed = ["beach", "nowhere", 7, "beach"], gems = {beach = ["a", "a", "b", "c", "d"], nowhere = ["x"], bridge = "x"},
		settings = {sfx = 7, music = "loud", lang = "xx", large_text = 1}})
	check(Progress.unlocked == LevelCatalog.count(), "unlocked clamps to the number of levels")
	check(Progress.completed == ["beach"], "unknown and repeated levels dropped")
	check(Progress.gems.beach == ["a", "b", "c"], "gems unique and at most three")
	check(not Progress.gems.has("nowhere") and not Progress.gems.has("bridge"), "bad gem lists dropped")
	check(Progress.settings.sfx == 1.0 and Progress.settings.music == Progress.DEFAULT_SETTINGS.music, "settings clamped or defaulted")
	check(Progress.settings.lang == "" and Progress.settings.large_text == false, "bad settings fall back")
	Progress.from_dict({settings = {hero = "dragon"}})
	check(Progress.settings.hero == "mage", "an unknown hero falls back to the mage")
	Progress.from_dict({settings = {hero = "knight"}})
	check(Progress.settings.hero == "knight", "a known hero is kept")
	Progress.from_dict({completed = ["bridge"]})
	check(Progress.is_unlocked(2), "a finished level opens the next even if 'unlocked' was lost")
	Math.from_dict({add = {level = 9, history = [true, "x", false, true, true, true, true, true, true, true, true]}, sub = "bad"})
	check(Math.learning.add.level == ChallengeGenerator.MAX_DIFFICULTY, "learning level clamped")
	check(Math.learning.add.history.size() == Math.HISTORY and not Math.learning.add.history.has("x"), "learning history cleaned")
	check(Math.learning.sub.level == 1, "bad learning entry falls back")
	Progress.reset()
	Math.reset()
	return true


## Every level scene loads, has a spawn, a goal and its puzzles, and the camera limits make sense.
func test_levels_load():
	for i in LevelCatalog.count():
		var info: Dictionary = LevelCatalog.get_level(i)
		check(ResourceLoader.exists(info.scene), "%s exists" % info.scene)
		if not ResourceLoader.exists(info.scene):
			continue
		var lvl = load(info.scene).instantiate()
		root.add_child(lvl)
		await process_frame
		check(lvl.level_index == i, "%s has level_index %d" % [info.id, i])
		check(lvl.get_node_or_null("Spawn") != null, "%s has a spawn" % info.id)
		# an Array, not a PackedStringArray: that one came out empty in the exported build, and the card had no lines
		check(typeof(lvl.intro) == TYPE_ARRAY and lvl.intro.size() >= 1, "%s has its intro lines, as an Array" % info.id)
		check(not FileAccess.get_file_as_string(info.scene).contains("PackedStringArray"), "%s stores no PackedStringArray" % info.id)
		check(lvl.camera_min_x < lvl.camera_max_x, "%s camera limits" % info.id)
		check(lvl.player != null and lvl.camera != null, "%s spawns the mage and camera" % info.id)
		var gems: Array = lvl.find_children("*", "Pickup", true, false).filter(func(p): return p.kind == "gem")
		check(gems.size() == ProgressManager.GEMS_PER_LEVEL, "%s has %d gems" % [info.id, gems.size()])
		var has_goal: bool = lvl.find_children("*", "Goal", true, false).size() == 1
		var has_boss: bool = lvl.find_children("*", "StoneGuardian", true, false).size() == 1
		check(has_goal or has_boss, "%s has a way to finish" % info.id)
		for p in lvl.puzzles:
			check(p.challenge != null and p.challenge.choices.has(p.challenge.answer), "%s/%s has a valid challenge" % [info.id, p.name])
		# every bridge spends its stones, so the stones on the way must cover this bridge and all before it
		var need := 0
		for p in lvl.puzzles:
			if p.get("max_missing") != null:
				need += p.max_missing
				var have: int = lvl.find_children("*", "Pickup", true, false).filter(func(s): return s.kind == "stone" and s.global_position.x < p.global_position.x).size()
				check(have >= need, "%s/%s: %d stones on the way, the bridges up to here may need %d" % [info.id, p.name, have, need])
		check(lvl.theme_name() == LevelCatalog.world_of(i).theme, "%s wears its island's theme" % info.id)
		# A floating platform blocks the path under it: a stone under one may be out of reach (the bot got stuck on
		# one). The rule is for levels made since; the first island has one stone that sticks out from under a
		# platform (level 2) and is left as it is.
		for pf in lvl.find_children("*", "StaticBody3D", true, false).filter(func(n): return n.get("style") == "island" and info.world != "addition"):
			for st in lvl.find_children("*", "Pickup", true, false).filter(func(s): return s.kind == "stone"):
				var under: bool = absf(st.global_position.x - pf.global_position.x) < pf.length + 0.3 and st.global_position.y < pf.global_position.y - 0.5 and st.global_position.y > pf.global_position.y - 2.5
				check(not under, "%s/%s lies under the floating %s" % [info.id, st.name, pf.name])
		for n in lvl.find_children("*", "Node3D", true, false):
			if n.get_script() and n.get_script().resource_path.ends_with("world/prop.gd"):
				check(ResourceLoader.exists(Art.path(n.model)), "%s/%s: model %s exists" % [info.id, n.name, n.model])
		lvl.queue_free()
		await process_frame
	return true


## Every line a child reads in a level, the catalog or the boss fight has a Russian and a Romanian version.
func test_translations():
	var f := FileAccess.open("res://data/strings.csv", FileAccess.READ)
	var keys := {}
	f.get_csv_line()
	while not f.eof_reached():
		var row := f.get_csv_line()
		if row.size() >= 4 and row[0] != "":
			keys[row[0]] = true
			check(row[2] != "" and row[3] != "", "%s is translated" % row[0])
	var need: Array = ["Reach the flag!", "Great job!", "Every pile has the same. How many stones in all?",
		"How many equal piles are there?", "Each crystal lights one row. How many crystals?",
		"Almost! You need more groups.", "Almost! That is too many groups.",
		"Every span needs the same. How many stones in all?"]
	need.append_array(["Sail to the next island", "Shop", "With you", "Yours", "Buy", "Press a thing to try it on.",
		"Magic gems still to find: %d", "Play again", "Answer every question on the first try to get three stars."])
	for i in ShopCatalog.SLOTS:
		need.append(i.title)
	for i in ShopCatalog.ITEMS:
		need.append(i.name)
	for w in LevelCatalog.WORLDS:
		need.append(w.title)
		if w.locked != "":
			need.append(w.locked)
	for l in LevelCatalog.LEVELS:
		need.append_array([l.title, l.goal])
		var lvl = load(l.scene).instantiate()
		need.append_array(Array(lvl.intro))
		for n in lvl.find_children("*", "", true, false):
			if n.get("objective") is String:
				need.append(n.objective)
			if n.get_script() and n.get_script().resource_path.ends_with("sign_post.gd"):
				need.append(n.text)
		lvl.free()
	var kinds: Dictionary = load("res://scripts/bosses/stone_guardian.gd").KINDS
	for k in kinds:
		need.append_array(kinds[k].phase_text + kinds[k].objectives + kinds[k].rune_prompts + kinds[k].lines.values())
	for op in MathChallenge.Op.values():
		var c := MathChallenge.new()
		c.op = op
		need.append(c.hint_key())
	for k in need:
		check(keys.has(k), "missing translation for: %s" % k)
	return true


## Every hero builds with the shared rig and has every animation the player and the menu play.
func test_heroes():
	var actions: Dictionary = load("res://scripts/player/player.gd").ACTIONS
	var needed: Array = ["Idle_A", "Idle_B", "Running_A", "Jump_Start", "Jump_Idle"] + actions.values()
	for id in Art.hero_ids():
		var h := Art.hero(id)
		var ap: AnimationPlayer = h.get_node_or_null("AnimationPlayer")
		check(ap != null, "%s has an AnimationPlayer" % id)
		if ap:
			for a in needed:
				check(ap.has_animation(a), "%s can play %s" % [id, a])
			var track_ok := true
			var anim := ap.get_animation("Running_A")
			for t in anim.get_track_count():
				var path := String(anim.track_get_path(t)).split(":")[0]
				if h.get_node_or_null(path) == null:
					track_ok = false
			check(track_ok, "%s: the shared animations reach its skeleton" % id)
		check(Art.hero_info(id).name != "", "%s has a name" % id)
		h.free()
	check(Art.hero_info("nobody").id == "mage", "an unknown hero id gives the mage")
	return true
